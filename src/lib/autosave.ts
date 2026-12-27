type Write = () => Promise<void>;

/** Start immediately. While a write is in flight, only the newest edit needs another write. */
export function createAutosave(onError: (error: unknown) => void) {
  let pending: Write | undefined;
  let active: Promise<void> | undefined;

  async function drain() {
    try {
      while (pending) {
        const write = pending;
        try {
          await write();
        } catch (error) {
          if (pending === write) throw error;
          continue;
        }
        if (pending === write) pending = undefined;
      }
    } finally {
      active = undefined;
    }
  }

  function flush() {
    if (pending && !active) active = drain();
    return active ?? Promise.resolve();
  }

  function schedule(write: Write) {
    pending = write;
    if (!active) void flush().catch(onError);
  }

  return { schedule, flush };
}
