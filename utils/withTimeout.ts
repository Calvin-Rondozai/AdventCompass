// Resolves/rejects with `promise`, or rejects after `ms` if it hasn't settled. Used to
// keep a stalled database call from hanging a UI transition (splash/onboarding) forever.
export function withTimeout<T>(promise: Promise<T>, ms: number, label = 'Operation timed out'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(label));
    }, ms);
    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}
