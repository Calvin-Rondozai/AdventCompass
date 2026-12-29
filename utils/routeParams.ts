// Route params arrive percent-encoded from some navigation paths; a malformed
// encoding (e.g. a literal "%" in a deep link) must not throw during render.
export function safeDecodeParam(value: string | null | undefined): string {
  if (!value) return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
