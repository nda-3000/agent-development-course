import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Artwork } from './api'

type FakeArtwork = Artwork & { description?: string }

function painting(id: number, title: string, artist: string, description = ''): FakeArtwork {
  return {
    id,
    title,
    creation_date: '1800',
    creators: [{ description: artist }],
    images: null,
    description,
  }
}

const ARTWORKS: FakeArtwork[] = [
  painting(1, 'Nathaniel Hurd', 'John Singleton Copley (American, 1738–1815)'),
  painting(2, 'Catherine Greene', 'John Singleton Copley (American, 1738–1815)'),
  painting(3, 'Water Lilies', 'Claude Monet (French, 1840–1926)', 'A pond in Giverny'),
]

type Mode = 'ok' | 'error' | 'error-once' | 'hold'

interface FakeOptions {
  // Index requests (limit=1000 with card fields).
  index?: Mode
  // Requests for ids of whole-word matches (fields=id).
  ids?: Mode
  // Order of `q` results: the real API does not use the index order.
  reverseSearchOrder?: boolean
  // Return ids in another order than catalog pages, as the real API may do.
  shuffleIds?: boolean
  // Catalog pages after the first one ("load more").
  morePages?: Mode
}

// A fake API. Like the real one, `q` matches whole words in the title, the
// artist or the description, and joins words with AND. "hold" requests wait
// for `release`.
function stubApi(artworks: FakeArtwork[] = ARTWORKS, options: FakeOptions = {}) {
  const gate = () => {
    let resolve = () => {}
    const promise = new Promise<void>((done) => (resolve = done))
    return { promise, resolve }
  }
  const gates = { index: gate(), ids: gate(), morePages: gate() }
  const failed = new Set<string>()

  const fetchMock = vi.fn(async (input: string | URL | Request, _init?: RequestInit) => {
    const params = new URL(String(input)).searchParams
    const kind =
      params.get('fields') === 'id'
        ? 'ids'
        : params.get('limit') === '1000'
          ? 'index'
          : params.get('skip') === '0'
            ? 'page'
            : 'morePages'
    if (kind !== 'page') {
      const mode = options[kind] ?? 'ok'
      if (mode === 'hold') await gates[kind].promise
      if (mode === 'error' || (mode === 'error-once' && !failed.has(kind))) {
        failed.add(kind)
        return new Response('', { status: 500 })
      }
    }

    const q = params.get('q')?.toLowerCase().split(/\s+/)
    let matches = q
      ? artworks.filter((artwork) => {
          const words = `${artwork.title} ${artwork.creators[0]?.description} ${artwork.description}`
            .toLowerCase()
            .split(/[^\p{L}\p{N}]+/u)
          return q.every((word) => words.includes(word))
        })
      : artworks
    if (q && options.reverseSearchOrder) matches = [...matches].reverse()
    if (kind === 'ids' && options.shuffleIds) matches = [...matches.slice(1), matches[0]]
    const skip = Number(params.get('skip') ?? 0)
    const limit = Number(params.get('limit') ?? 1000)
    const page = matches
      .slice(skip, skip + limit)
      .map(({ description: _description, ...artwork }) =>
        kind === 'ids' ? { id: artwork.id } : artwork,
      )
    return new Response(JSON.stringify({ info: { total: matches.length }, data: page }), {
      status: 200,
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return {
    fetchMock,
    releaseIndex: () => gates.index.resolve(),
    releaseIds: () => gates.ids.resolve(),
    releaseMorePages: () => gates.morePages.resolve(),
  }
}

// `q` of the requests for catalog pages (24 cards), not the index or ids.
function catalogQueries(fetchMock: ReturnType<typeof stubApi>['fetchMock']): (string | null)[] {
  return fetchMock.mock.calls
    .map(([input]) => new URL(String(input)).searchParams)
    .filter((params) => params.get('limit') === '24')
    .map((params) => params.get('q'))
}

function cardTitles(): string[] {
  return screen
    .queryAllByTestId('artwork-card')
    .map((card) => card.querySelector('h2')?.textContent ?? '')
}

const indexHint = () => screen.queryByText(/пошук знаходить лише цілі слова/)
const search = () => screen.getByLabelText('Пошук')
const moreButton = () => screen.queryByRole('button', { name: 'Завантажити ще' })
const landscapes = (count: number) =>
  Array.from({ length: count }, (_, i) => painting(i + 1, `Landscape ${i + 1}`, 'Anon'))

async function renderWithIndex() {
  render(<App />)
  await waitFor(() => expect(indexHint()).not.toBeInTheDocument())
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

describe('catalog search', () => {
  it('loads the full catalog without q when there is no query', async () => {
    const { fetchMock } = stubApi()
    await renderWithIndex()

    await waitFor(() => expect(cardTitles()).toHaveLength(3))
    expect(catalogQueries(fetchMock)).toEqual([null])
    expect(screen.getByLabelText('Пошук')).toHaveValue('')
  })

  it('finds paintings by part of a word', async () => {
    stubApi()
    await renderWithIndex()

    await userEvent.type(screen.getByLabelText('Пошук'), 'copl')

    await waitFor(() => expect(cardTitles()).toEqual(['Nathaniel Hurd', 'Catherine Greene']))
    expect(window.location.search).toBe('?q=copl')
  })

  it('matches parts of several words, case-insensitive', async () => {
    stubApi()
    await renderWithIndex()

    await userEvent.type(screen.getByLabelText('Пошук'), 'NATH cop')

    await waitFor(() => expect(cardTitles()).toEqual(['Nathaniel Hurd']))
  })

  it('adds whole-word matches the API finds in other fields', async () => {
    stubApi()
    await renderWithIndex()

    await userEvent.type(screen.getByLabelText('Пошук'), 'pond')

    await waitFor(() => expect(cardTitles()).toEqual(['Water Lilies']))
  })

  it('shows a message when nothing is found', async () => {
    stubApi()
    await renderWithIndex()

    await userEvent.type(screen.getByLabelText('Пошук'), 'zzqxw')

    expect(await screen.findByText('За запитом «zzqxw» нічого не знайдено.')).toBeInTheDocument()
    expect(cardTitles()).toHaveLength(0)
  })

  it('shows the full catalog again and removes q when the field is cleared', async () => {
    window.history.replaceState(null, '', '/?q=mon')
    stubApi()
    await renderWithIndex()
    await waitFor(() => expect(cardTitles()).toEqual(['Water Lilies']))

    await userEvent.clear(screen.getByLabelText('Пошук'))

    await waitFor(() => expect(cardTitles()).toHaveLength(3))
    expect(window.location.search).toBe('')
  })

  it('starts with the query from ?q= in the address', async () => {
    window.history.replaceState(null, '', '/?q=copl')
    stubApi()
    await renderWithIndex()

    expect(screen.getByLabelText('Пошук')).toHaveValue('copl')
    await waitFor(() => expect(cardTitles()).toEqual(['Nathaniel Hurd', 'Catherine Greene']))
  })

  it('shows 24 results first and the rest after "Завантажити ще"', async () => {
    const many = Array.from({ length: 30 }, (_, i) => painting(i + 1, `Landscape ${i + 1}`, 'Anon'))
    stubApi(many)
    await renderWithIndex()

    await userEvent.type(screen.getByLabelText('Пошук'), 'landsc')
    await waitFor(() => expect(cardTitles()).toHaveLength(24))

    await userEvent.click(screen.getByRole('button', { name: 'Завантажити ще' }))

    expect(cardTitles()).toHaveLength(30)
    expect(screen.queryByRole('button', { name: 'Завантажити ще' })).not.toBeInTheDocument()
  })

  it('searches whole words through the API while the index loads', async () => {
    const { fetchMock } = stubApi(ARTWORKS, { index: 'hold' })
    render(<App />)
    expect(indexHint()).toBeInTheDocument()
    await waitFor(() => expect(cardTitles()).toHaveLength(3))

    await userEvent.type(screen.getByLabelText('Пошук'), 'copley')

    await waitFor(() => expect(cardTitles()).toEqual(['Nathaniel Hurd', 'Catherine Greene']))
    expect(catalogQueries(fetchMock)).toContain('copley')
  })

  it('says when the index failed to load', async () => {
    stubApi(ARTWORKS, { index: 'error' })
    render(<App />)

    expect(
      await screen.findByText(
        'Не вдалося завантажити список усіх картин. Пошук знаходить лише цілі слова.',
      ),
    ).toBeInTheDocument()
  })

  it('shows index matches while the API ids are still loading', async () => {
    stubApi(ARTWORKS, { ids: 'hold' })
    await renderWithIndex()

    await userEvent.type(search(), 'copl')

    await waitFor(() => expect(cardTitles()).toEqual(['Nathaniel Hurd', 'Catherine Greene']))
    expect(screen.queryByText('Завантаження…')).not.toBeInTheDocument()
  })

  it('keeps index matches when the API ids request fails', async () => {
    stubApi(ARTWORKS, { ids: 'error' })
    await renderWithIndex()

    await userEvent.type(search(), 'copl')

    expect(
      await screen.findByText(
        'Не вдалося перевірити описи картин. Показано лише збіги в назві, авторі й даті.',
      ),
    ).toBeInTheDocument()
    expect(cardTitles()).toEqual(['Nathaniel Hurd', 'Catherine Greene'])
    expect(screen.queryByText('Не вдалося завантажити картини.')).not.toBeInTheDocument()
  })

  it('puts API matches first, in API order', async () => {
    stubApi(landscapes(3), { reverseSearchOrder: true })
    await renderWithIndex()

    await userEvent.type(search(), 'landscape')

    await waitFor(() =>
      expect(cardTitles()).toEqual(['Landscape 3', 'Landscape 2', 'Landscape 1']),
    )
  })

  it('keeps the loaded cards and their order when the index becomes ready', async () => {
    window.history.replaceState(null, '', '/?q=landscape')
    const { releaseIndex } = stubApi(landscapes(30), {
      index: 'hold',
      reverseSearchOrder: true,
      shuffleIds: true,
    })
    render(<App />)
    await waitFor(() => expect(cardTitles()).toHaveLength(24))
    await userEvent.click(moreButton()!)
    await waitFor(() => expect(cardTitles()).toHaveLength(30))
    const before = cardTitles()

    releaseIndex()

    await waitFor(() => expect(indexHint()).not.toBeInTheDocument())
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(cardTitles()).toEqual(before)
  })

  it('cancels a "load more" request that is still running at the switch to the index', async () => {
    window.history.replaceState(null, '', '/?q=landscape')
    const { fetchMock, releaseIndex, releaseIds, releaseMorePages } = stubApi(landscapes(30), {
      index: 'hold',
      ids: 'hold',
      morePages: 'hold',
    })
    render(<App />)
    await waitFor(() => expect(cardTitles()).toHaveLength(24))
    releaseIndex()
    await waitFor(() => expect(indexHint()).not.toBeInTheDocument())

    // The API pages are still on screen while the ids load.
    expect(cardTitles()).toHaveLength(24)
    await userEvent.click(moreButton()!)
    const loadMoreCall = fetchMock.mock.calls.findLast(
      ([input]) => new URL(String(input)).searchParams.get('skip') === '24',
    )
    expect(loadMoreCall).toBeDefined()
    releaseIds()

    await waitFor(() => expect(cardTitles()).toHaveLength(24))
    await waitFor(() => expect(loadMoreCall?.[1]?.signal?.aborted).toBe(true))
    releaseMorePages()
    await userEvent.click(moreButton()!)
    expect(cardTitles()).toHaveLength(30)
    expect(new Set(cardTitles()).size).toBe(30)
    expect(moreButton()).not.toBeInTheDocument()
  })

  it('loads the index again after it failed', async () => {
    stubApi(ARTWORKS, { index: 'error-once' })
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Завантажити список ще раз' }))

    await waitFor(() => expect(indexHint()).not.toBeInTheDocument())
    await userEvent.type(search(), 'copl')
    await waitFor(() => expect(cardTitles()).toEqual(['Nathaniel Hurd', 'Catherine Greene']))
  })
})
