/**
 * Subsequence fuzzy matcher.
 * Matches if characters in `pattern` appear in `target` in the same sequence.
 * Case-insensitive. Whitespace trimmed.
 */
export function fuzzyMatch(pattern: string, target: string): boolean {
  const p = pattern.toLowerCase().trim();
  if (!p) return true;
  const t = target.toLowerCase();

  let pi = 0;
  for (let ti = 0; ti < t.length && pi < p.length; ti++) {
    if (t[ti] === p[pi]) {
      pi++;
    }
  }
  return pi === p.length;
}

/**
 * Multi-field fuzzy search: matches if pattern matches any field or keywords.
 */
export function matchesCommandItem(
  pattern: string,
  title: string,
  category: string,
  keywords?: string
): boolean {
  if (!pattern.trim()) return true;
  const fullText = `${title} ${category} ${keywords || ""}`;
  return fuzzyMatch(pattern, fullText);
}

