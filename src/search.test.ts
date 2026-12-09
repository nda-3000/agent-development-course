import { describe, expect, it } from 'vitest'
import type { Artwork } from './api'
import { matchesQuery, mergeResults } from './search'

const artwork: Artwork = {
  id: 1,
  title: 'Nathaniel Hurd',
  creation_date: 'c. 1765',
  creators: [{ description: 'John Singleton Copley (American, 1738–1815)' }],
  images: null,
}

describe('matchesQuery', () => {
  it.each(['copl', 'COPLEY', 'thaniel', '1765', 'nath  copl', ''])('matches %j', (query) => {
    expect(matchesQuery(artwork, query)).toBe(true)
  })

  it.each(['monet', 'copl monet', 'zzqxw'])('does not match %j', (query) => {
    expect(matchesQuery(artwork, query)).toBe(false)
  })
})

describe('mergeResults', () => {
  const painting = (id: number, title: string): Artwork => ({
    id,
    title,
    creation_date: null,
    creators: [],
    images: null,
  })
  const index = [painting(1, 'Harbor'), painting(2, 'Harbour view'), painting(3, 'Forest')]

  it('puts API matches first in API order, then index matches', () => {
    const result = mergeResults(index, 'harb', new Set([3, 2]))
    expect(result.map((artwork) => artwork.id)).toEqual([3, 2, 1])
  })

  it('uses only index matches without API ids', () => {
    expect(mergeResults(index, 'harb').map((artwork) => artwork.id)).toEqual([1, 2])
  })

  it('keeps pinned cards first, then API matches, then index matches', () => {
    const result = mergeResults(index, 'harb', new Set([3, 2]), [2])
    expect(result.map((artwork) => artwork.id)).toEqual([2, 3, 1])
  })

  it('ignores API ids that are not in the index', () => {
    expect(mergeResults(index, 'zzz', new Set([99])).map((artwork) => artwork.id)).toEqual([])
  })
})
