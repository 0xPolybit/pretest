//! Runs one child process with a time limit, an output limit and peak-memory tracking,
//! and takes down everything it started when it ends.

use std::{
    io::{self, Read, Write},
    process::{Command, ExitStatus, Stdio},
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering::Relaxed},
    },
    thread,
    time::{Duration, Instant},
};

#[derive(Clone, Copy)]
pub struct Limits {
    pub time: Duration,
    pub output: usize,
}

#[derive(PartialEq, Debug)]
pub enum End {
    Exited(ExitStatus),
    TimedOut,
    TooMuchOutput,
    Cancelled,
}

pub struct Finished {
    pub end: End,
    pub stdout: String,
    pub stderr: String,
    pub time: Duration,
    pub memory_kb: u64,
}

/// Reads until end of stream or `cap`, where it raises `overflow` and stops.
fn drain(mut pipe: impl Read + Send + 'static, cap: usize, overflow: Arc<AtomicBool>) -> thread::JoinHandle<Vec<u8>> {
    thread::spawn(move || {
        let mut bytes = Vec::new();
        let _ = pipe.by_ref().take(cap as u64 + 1).read_to_end(&mut bytes);
        if bytes.len() > cap {
            bytes.truncate(cap);
            overflow.store(true, Relaxed);
        }
        bytes
    })
}

pub fn execute(mut command: Command, input: &str, limits: Limits, cancel: &AtomicBool) -> io::Result<Finished> {
    command.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
    os::prepare(&mut command);
    let start = Instant::now();
    let mut child = command.spawn()?;
    let mut group = os::Group::new(&child)?;

    let overflow = Arc::new(AtomicBool::new(false));
    let stdout = drain(child.stdout.take().unwrap(), limits.output, overflow.clone());
    let stderr = drain(child.stderr.take().unwrap(), limits.output, overflow.clone());
    let mut stdin = child.stdin.take().unwrap();
    let input = input.to_owned();
    // On its own thread: big inputs fill the pipe, and a program may exit without reading them.
    thread::spawn(move || stdin.write_all(input.as_bytes()));

    let end = loop {
        if let Some(status) = group.try_wait(&mut child)? {
            break End::Exited(status);
        }
        if cancel.load(Relaxed) {
            break End::Cancelled;
        }
        if overflow.load(Relaxed) {
            break End::TooMuchOutput;
        }
        if start.elapsed() >= limits.time {
            break End::TimedOut;
        }
        thread::sleep(Duration::from_millis(2));
    };
    let time = start.elapsed();
    // Also after a normal exit: a leftover grandchild would keep the pipes open.
    group.kill();
    let memory_kb = group.finish(&mut child)?;
    let stdout = String::from_utf8_lossy(&stdout.join().unwrap()).into_owned();
    let stderr = String::from_utf8_lossy(&stderr.join().unwrap()).into_owned();
    // The program can exit before its last chunk of output is counted.
    let end = match end {
        End::Exited(_) if overflow.load(Relaxed) => End::TooMuchOutput,
        end => end,
    };
    Ok(Finished { end, stdout, stderr, time, memory_kb })
}

#[cfg(windows)]
mod os {
    use std::{
        io, mem,
        os::windows::{io::{AsRawHandle, FromRawHandle, OwnedHandle}, process::CommandExt},
        process::{Child, Command, ExitStatus},
        ptr,
    };

    use windows_sys::Win32::System::{JobObjects::*, Threading::CREATE_NO_WINDOW};

    pub fn prepare(command: &mut Command) {
        command.creation_flags(CREATE_NO_WINDOW);
    }

    /// A job object: it covers every descendant and dies with its handle.
    pub struct Group(OwnedHandle);

    impl Group {
        // shortcut: a child spawned in the microseconds before assignment escapes the job,
        // start suspended if a toolchain ever does that.
        pub fn new(child: &Child) -> io::Result<Self> {
            unsafe {
                let handle = CreateJobObjectW(ptr::null(), ptr::null());
                if handle.is_null() {
                    return Err(io::Error::last_os_error());
                }
                let group = Self(OwnedHandle::from_raw_handle(handle));
                let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = mem::zeroed();
                // Dying quietly on a crash skips the Windows error dialog, which would stall the run.
                info.BasicLimitInformation.LimitFlags =
                    JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE | JOB_OBJECT_LIMIT_DIE_ON_UNHANDLED_EXCEPTION;
                let size = mem::size_of_val(&info) as u32;
                let configured =
                    SetInformationJobObject(handle, JobObjectExtendedLimitInformation, (&raw const info).cast(), size);
                if configured == 0 {
                    return Err(io::Error::last_os_error());
                }
                // Fails when the program has already exited, which is fine.
                AssignProcessToJobObject(handle, child.as_raw_handle());
                Ok(group)
            }
        }

        pub fn try_wait(&mut self, child: &mut Child) -> io::Result<Option<ExitStatus>> {
            child.try_wait()
        }

        pub fn kill(&self) {
            unsafe { TerminateJobObject(self.0.as_raw_handle(), 1) };
        }

        /// Peak memory in KB of the largest process in the group.
        pub fn finish(&self, child: &mut Child) -> io::Result<u64> {
            let _ = child.kill();
            child.wait()?;
            unsafe {
                let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = mem::zeroed();
                let size = mem::size_of_val(&info) as u32;
                QueryInformationJobObject(
                    self.0.as_raw_handle(),
                    JobObjectExtendedLimitInformation,
                    (&raw mut info).cast(),
                    size,
                    ptr::null_mut(),
                );
                Ok(info.PeakProcessMemoryUsed as u64 / 1024)
            }
        }
    }
}

#[cfg(unix)]
mod os {
    use std::{
        io, mem,
        os::unix::process::{CommandExt, ExitStatusExt},
        process::{Child, Command, ExitStatus},
    };

    pub fn prepare(command: &mut Command) {
        command.process_group(0);
    }

    /// The child leads its own process group. It is reaped with `wait4`, which reports peak memory.
    pub struct Group {
        pid: i32,
        memory_kb: Option<u64>,
    }

    impl Group {
        pub fn new(child: &Child) -> io::Result<Self> {
            Ok(Self { pid: child.id() as i32, memory_kb: None })
        }

        fn wait(&mut self, options: i32) -> io::Result<Option<ExitStatus>> {
            unsafe {
                let mut status = 0;
                let mut usage: libc::rusage = mem::zeroed();
                match libc::wait4(self.pid, &mut status, options, &mut usage) {
                    0 => Ok(None),
                    -1 => Err(io::Error::last_os_error()),
                    _ => {
                        let unit = if cfg!(target_os = "macos") { 1024 } else { 1 };
                        self.memory_kb = Some(usage.ru_maxrss as u64 / unit);
                        Ok(Some(ExitStatus::from_raw(status)))
                    }
                }
            }
        }

        pub fn try_wait(&mut self, _: &mut Child) -> io::Result<Option<ExitStatus>> {
            self.wait(libc::WNOHANG)
        }

        pub fn kill(&self) {
            unsafe { libc::kill(-self.pid, libc::SIGKILL) };
        }

        pub fn finish(&mut self, _: &mut Child) -> io::Result<u64> {
            if self.memory_kb.is_none() {
                self.wait(0)?;
            }
            Ok(self.memory_kb.unwrap_or(0))
        }
    }
}
