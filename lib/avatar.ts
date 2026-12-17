/** Pastel avatar tints (light background, dark text, AA contrast); a name always gets the same one. */
export const avatarTints = [
  "bg-red-100 text-red-800",
  "bg-emerald-100 text-emerald-800",
  "bg-orange-100 text-orange-800",
  "bg-violet-100 text-violet-800",
  "bg-sky-100 text-sky-800",
  "bg-amber-100 text-amber-900",
] as const;

/**
 * Two-letter initials (first and last word, or the first two letters of a one-word name) and a tint picked by a
 * stable hash of the name. Accented letters are kept, in either Unicode form.
 */
export function avatar(name: string): { initials: string; tint: (typeof avatarTints)[number] } {
  const normalized = name.normalize("NFC").trim();
  const words = normalized.split(/\s+/);
  const letters =
    words.length > 1 ? [Array.from(words[0])[0], Array.from(words[words.length - 1])[0]] : Array.from(words[0]).slice(0, 2);
  let hash = 0;
  for (const char of normalized.toLowerCase()) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return { initials: letters.join("").toUpperCase(), tint: avatarTints[hash % avatarTints.length] };
}
