/** Serialize native writes without queueing obsolete slider positions. */
export function latestValueWriter(write: (value: number) => Promise<void>) {
  let next: number | undefined;
  let writing = false;
  return (value: number) => {
    next = value;
    if (writing) return;
    writing = true;
    void (async () => {
      try {
        while (next !== undefined) {
          const pending = next;
          next = undefined;
          try { await write(pending); } catch { /* Continue with a newer value after a failed write. */ }
        }
      } finally { writing = false; }
    })();
  };
}
