import { describe, expect, it, vi } from 'vitest'
import { fetchAllPaintings, fetchArtwork, fetchMatchingIds, fetchPaintings } from './api'

function stubFetch() {
  const fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ info: { total: 0 }, data: [] }), { status: 200 }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function requestedParams(fetchMock: ReturnType<typeof stubFetch>): URLSearchParams {
  const [url] = fetchMock.mock.calls[0] as unknown as [string]
  return new URL(url).searchParams
}

describe('fetchPaintings', () => {
  it('sends the trimmed query as q', async () => {
    const fetchMock = stubFetch()
    await fetchPaintings(0, '  copley ')
    expect(requestedParams(fetchMock).get('q')).toBe('copley')
  })

  it.each(['', '   '])('omits q for the query %j', async (query) => {
    const fetchMock = stubFetch()
    await fetchPaintings(0, query)
    expect(requestedParams(fetchMock).has('q')).toBe(false)
  })
})

// A fake API with `total` records; returns pages by `skip` and `limit`.
function stubPagedApi(total: number) {
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const params = new URL(String(input)).searchParams
    const skip = Number(params.get('skip'))
    const limit = Number(params.get('limit'))
    const data = Array.from({ length: Math.max(0, Math.min(limit, total - skip)) }, (_, i) => ({
      id: skip + i,
      title: `Painting ${skip + i}`,
    }))
    return new Response(JSON.stringify({ info: { total }, data }), { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function requestedSkips(fetchMock: ReturnType<typeof stubPagedApi>): string[] {
  return fetchMock.mock.calls.map(([input]) => new URL(String(input)).searchParams.get('skip') ?? '')
}

describe('fetchAllPaintings', () => {
  it('loads every page of 1000 records', async () => {
    const fetchMock = stubPagedApi(2500)
    const paintings = await fetchAllPaintings()
    expect(paintings).toHaveLength(2500)
    expect(requestedSkips(fetchMock)).toEqual(['0', '1000', '2000'])
  })

  it('stops after a short first page', async () => {
    const fetchMock = stubPagedApi(10)
    expect(await fetchAllPaintings()).toHaveLength(10)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('fetchMatchingIds', () => {
  it('asks only for ids with the trimmed query and returns all of them', async () => {
    const fetchMock = stubPagedApi(1200)
    const ids = await fetchMatchingIds(' copley ')
    expect(ids.size).toBe(1200)
    const params = new URL(String(fetchMock.mock.calls[0][0])).searchParams
    expect(params.get('q')).toBe('copley')
    expect(params.get('fields')).toBe('id')
  })
})

describe('requestAllPages via fetchAllPaintings', () => {
  it('cancels the other pages when one page fails', async () => {
    const signals: AbortSignal[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request, init?: RequestInit) => {
        const skip = Number(new URL(String(input)).searchParams.get('skip'))
        if (skip === 0) {
          const data = Array.from({ length: 1000 }, (_, i) => ({ id: i, title: `P${i}` }))
          return Promise.resolve(
            new Response(JSON.stringify({ info: { total: 3500 }, data }), { status: 200 }),
          )
        }
        if (skip === 1000) return Promise.resolve(new Response('', { status: 500 }))
        const signal = init?.signal as AbortSignal
        signals.push(signal)
        // Never answers; ends only when aborted.
        return new Promise<Response>((_, reject) =>
          signal.addEventListener('abort', () => reject(signal.reason)),
        )
      }),
    )

    await expect(fetchAllPaintings()).rejects.toThrow('код 500')
    expect(signals).toHaveLength(2)
    expect(signals.every((signal) => signal.aborted)).toBe(true)
  })
})

describe('fetchArtwork', () => {
  it('requests one record by id with the detail fields', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ data: { id: 7, title: 'Seven' } }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const record = await fetchArtwork(7)

    expect(record).toEqual({ id: 7, title: 'Seven' })
    const [input] = fetchMock.mock.calls[0] as unknown as [string]
    const url = new URL(input)
    expect(url.pathname).toBe('/api/artworks/7')
    expect(url.searchParams.get('fields')?.split(',')).toEqual(
      expect.arrayContaining(['title', 'technique', 'description', 'did_you_know', 'url']),
    )
  })

  it('reports a missing record', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })))
    await expect(fetchArtwork(999)).rejects.toThrow('Сервер відповів помилкою (код 404).')
  })

  it('rejects a body without data', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })))
    await expect(fetchArtwork(1)).rejects.toThrow('Сервер повернув дані в неочікуваному форматі.')
  })
})
