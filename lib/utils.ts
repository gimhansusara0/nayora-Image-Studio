/** Tiny classname joiner — no dep on clsx. */
export function cn(...args: (string | undefined | null | false | 0)[]): string {
  return args.filter(Boolean).join(" ");
}
