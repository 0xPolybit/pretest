use std::{
    sync::atomic::{AtomicBool, Ordering},
    time::Duration,
};

use tauri::{AppHandle, State};
use tauri_plugin_updater::{Update, UpdaterExt};
use tauri_plugin_window_state::AppHandleExt;

use crate::{Res, WINDOW_STATE, text};

#[derive(Default)]
pub struct InstallState(AtomicBool);

#[tauri::command]
pub fn can_install_update() -> bool {
    if cfg!(all(target_os = "windows", target_arch = "x86_64")) {
        return true;
    }
    cfg!(all(target_os = "linux", target_arch = "x86_64"))
        && (is_arch() || std::path::Path::new("/etc/debian_version").is_file())
        && std::env::current_exe().is_ok_and(|exe| exe == std::path::Path::new("/usr/bin/pretest"))
}

fn is_arch() -> bool {
    std::path::Path::new("/etc/arch-release").is_file()
}

async fn check(app: &AppHandle) -> Res<Option<Update>> {
    let mut builder = app.updater_builder();
    if cfg!(target_os = "linux") && !is_arch() {
        builder = builder.target("linux-x86_64-debian");
    }
    builder
        .timeout(Duration::from_secs(90))
        .build().map_err(text)?
        .check().await.map_err(text)
}

#[tauri::command]
pub async fn check_update(app: AppHandle) -> Res<Option<String>> {
    if !can_install_update() {
        return Ok(None);
    }
    Ok(check(&app).await?.map(|update| update.version))
}

#[tauri::command]
pub async fn install_update(app: AppHandle, installing: State<'_, InstallState>, version: String) -> Res<()> {
    if !can_install_update() || installing.0.swap(true, Ordering::AcqRel) {
        return Err("Pretest cannot start another update from this installation.".into());
    }
    let result = install(&app, &version).await;
    installing.0.store(false, Ordering::Release);
    result
}

async fn install(app: &AppHandle, version: &str) -> Res<()> {
    let update = check(app).await?.filter(|update| update.version == version)
        .ok_or("The release changed. Check for updates again.")?;
    let bytes = update.download(|_, _| {}, || {}).await.map_err(text)?;
    app.save_window_state(WINDOW_STATE).map_err(text)?;

    #[cfg(target_os = "windows")]
    {
        update.install(bytes).map_err(text)
    }

    #[cfg(target_os = "linux")]
    {
        tauri::async_runtime::spawn_blocking(move || install_linux(&bytes)).await.map_err(text)??;
        app.request_restart();
        Ok(())
    }

    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        drop(bytes);
        Err("This installation uses manual updates.".into())
    }
}

#[cfg(target_os = "linux")]
fn install_linux(bytes: &[u8]) -> Res<()> {
    use std::io::Write;
    let (suffix, manager, args): (_, _, &[&str]) = if is_arch() {
        (".pkg.tar.zst", "/usr/bin/pacman", &["-U", "--noconfirm", "--"])
    } else {
        (".deb", "/usr/bin/apt-get", &["install", "--yes", "--"])
    };
    // The updater has already authenticated these bytes against Pretest's release key.
    let mut package = tempfile::Builder::new().prefix("pretest-").suffix(suffix)
        .tempfile().map_err(text)?;
    package.write_all(bytes).map_err(text)?;
    package.as_file().sync_all().map_err(text)?;
    let output = std::process::Command::new("/usr/bin/pkexec")
        .arg(manager)
        .args(args)
        .arg(package.path())
        .output().map_err(text)?;
    if output.status.success() {
        Ok(())
    } else {
        let error = String::from_utf8_lossy(&output.stderr);
        Err(format!("The package manager could not install the update. {}", error.trim()))
    }
}
