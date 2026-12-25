/**
 * Turn free text into a prefix-matching tsquery for the 'simple' config,
 * e.g. `"real time" coll` -> `real:* & time:* & coll:*`.
 *
 * We build the query ourselves instead of using websearch_to_tsquery because
 * search-as-you-type needs prefix matches, and we strip every tsquery operator
 * so user input can never produce a syntax error.
 */
export function toPrefixQuery(input: string): string | null {
  const terms = input
    .toLowerCase()
    .normalize("NFKC")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 0)
    .slice(0, 8)
  if (terms.length === 0) return null
  return terms.map((t) => `${t}:*`).join(" & ")
}
