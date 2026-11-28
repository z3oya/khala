/** Last segment of a filesystem path, accepting both Windows and POSIX separators. */
export function pathLeaf(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, "");
  const segment = trimmed.split(/[\\/]/).pop() ?? "";
  return segment || path;
}
