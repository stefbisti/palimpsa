/**
 * Waits for the work until the signal aborts, then fails with `message`. The
 * work itself goes on, so it must also be told to stop, or be harmless.
 */
export function waitFor<T>(
  work: Promise<T>,
  signal: AbortSignal,
  message: string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const giveUp = () => {
      reject(new Error(message));
    };
    if (signal.aborted) giveUp();
    signal.addEventListener("abort", giveUp, { once: true });
    work.then(resolve, reject).finally(() => {
      signal.removeEventListener("abort", giveUp);
    });
  });
}
