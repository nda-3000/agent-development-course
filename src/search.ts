import type { Artwork } from './api'

// True when every word of `query` is part of the title, an artist or the date,
// case-insensitive. "copl" matches "John Singleton Copley".
export function matchesQuery(artwork: Artwork, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const text = [
    artwork.title,
    artwork.creation_date ?? '',
    ...(artwork.creators ?? []).map((creator) => creator.description ?? ''),
  ]
    .join(' ')
    .toLowerCase()
  return words.every((word) => text.includes(word))
}

// Search results from the index, in this order:
// 1. `pinnedIds`: cards already on screen from API pages, so they do not move.
// 2. Paintings the API `q` matched, in API order, so the best whole-word
//    matches come first.
// 3. Partial-word matches from the index, in index order.
// The API joins words with AND (checked: "monet" 12, "water" 199,
// "monet water" 3), so its matches also contain every word of the query.
export function mergeResults(
  index: Artwork[],
  query: string,
  apiIds?: Set<number>,
  pinnedIds: number[] = [],
): Artwork[] {
  const byId = new Map(index.map((artwork) => [artwork.id, artwork]))
  const added = new Set<number>()
  const results: Artwork[] = []
  const add = (artwork: Artwork | undefined) => {
    if (!artwork || added.has(artwork.id)) return
    added.add(artwork.id)
    results.push(artwork)
  }
  for (const id of pinnedIds) add(byId.get(id))
  for (const id of apiIds ?? []) add(byId.get(id))
  for (const artwork of index) {
    if (matchesQuery(artwork, query)) add(artwork)
  }
  return results
}
