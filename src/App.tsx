import { useEffect, useMemo, useRef, useState } from 'react'
import {
  appendUnique,
  fetchAllPaintings,
  fetchMatchingIds,
  fetchPaintings,
  PAGE_SIZE,
  type Artwork,
} from './api'
import { ArtworkCard } from './components/ArtworkCard'
import { ArtworkDetailsDialog } from './components/ArtworkDetailsDialog'
import { ThemeToggle } from './components/ThemeToggle'
import { mergeResults } from './search'

type Status = 'loading' | 'success' | 'error'
type IndexStatus = 'loading' | 'ready' | 'error'

interface ApiMatches {
  query: string
  ids: Set<number> | null
  // Cards from API pages that were on screen at the switch to the index.
  // They stay first, in the same order.
  pinnedIds: number[]
}

interface ShownCards {
  query: string
  ids: number[]
  fromApiPages: boolean
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

const SEARCH_DELAY_MS = 400

function getInitialQuery(): string {
  return new URLSearchParams(window.location.search).get('q') ?? ''
}

// Spinner colors for the page background. A spinner on another background
// passes its own `colors`: Tailwind does not let a later class in the same
// string override an earlier one.
const PAGE_SPINNER_COLORS =
  'border-stone-300 border-t-stone-800 dark:border-stone-700 dark:border-t-stone-200'
// Colors for the "Завантажити ще" button: stone-900 in light, stone-100 in dark.
const BUTTON_SPINNER_COLORS =
  'border-stone-500 border-t-white dark:border-stone-400 dark:border-t-stone-900'

function Spinner({
  className = 'h-8 w-8 border-4',
  colors = PAGE_SPINNER_COLORS,
}: {
  className?: string
  colors?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block animate-spin rounded-full ${colors} ${className}`}
    />
  )
}

function App() {
  const [query, setQuery] = useState(getInitialQuery)
  // The query the catalog is loaded for: `query` trimmed, applied after the
  // user stops typing for SEARCH_DELAY_MS.
  const [searchQuery, setSearchQuery] = useState(() => getInitialQuery().trim())

  // Pages from the API: the catalog without a query, or a whole-word search
  // while the index is not ready.
  const [artworks, setArtworks] = useState<Artwork[]>([])
  // The query `artworks` were loaded for; null while nothing is loaded.
  const [artworksQuery, setArtworksQuery] = useState<string | null>(null)
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState<string | null>(null)
  // Offset for the next page. It counts records the API returned, not the
  // unique cards shown, so dropped duplicates do not make pages overlap again.
  const [nextSkip, setNextSkip] = useState(0)
  const [lastPageFull, setLastPageFull] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const loadMoreControllerRef = useRef<AbortController | null>(null)

  // All paintings, loaded in the background for partial-word search.
  const [index, setIndex] = useState<Artwork[] | null>(null)
  const [indexStatus, setIndexStatus] = useState<IndexStatus>('loading')
  const [indexReloadKey, setIndexReloadKey] = useState(0)
  // Ids the API `q` matched for `query`, in API order; null ids mean the
  // request failed.
  const [apiMatches, setApiMatches] = useState<ApiMatches | null>(null)
  // How many search results from the index the page shows.
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  // Cards on screen after the last render, so the switch to index results
  // keeps them in place.
  const shownRef = useRef<ShownCards>({ query: '', ids: [], fromApiPages: false })
  // The card whose details window is open.
  const [selected, setSelected] = useState<Artwork | null>(null)

  // Clear the catalog before the results load again.
  const resetCatalog = () => {
    loadMoreControllerRef.current?.abort()
    loadMoreControllerRef.current = null
    setArtworks([])
    setArtworksQuery(null)
    setTotal(0)
    setNextSkip(0)
    setLastPageFull(false)
    setIsLoadingMore(false)
    setLoadMoreError(null)
    setStatus('loading')
    setError(null)
    setVisibleCount(PAGE_SIZE)
  }

  useEffect(() => {
    const controller = new AbortController()
    fetchAllPaintings(controller.signal)
      .then((paintings) => {
        if (controller.signal.aborted) return
        setIndex(paintings)
        setIndexStatus('ready')
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setIndexStatus('error')
      })
    return () => controller.abort()
  }, [indexReloadKey])

  const retryIndex = () => {
    setIndexStatus('loading')
    setIndexReloadKey((key) => key + 1)
  }

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed === searchQuery) return
    const timer = setTimeout(() => {
      resetCatalog()
      setSearchQuery(trimmed)
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query, searchQuery])

  // Keep `?q=` in the address in step with the search, without adding
  // history entries.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (searchQuery) url.searchParams.set('q', searchQuery)
    else url.searchParams.delete('q')
    if (url.href !== window.location.href) window.history.replaceState(null, '', url)
  }, [searchQuery])

  // The index matters only for a search. Without a query it stays null, so
  // the index finishing to load does not reload the catalog.
  const searchIndex = searchQuery ? index : null

  // Load the results again whenever the search changes, the index becomes
  // ready during a search, or on retry.
  useEffect(() => {
    const controller = new AbortController()

    if (searchIndex) {
      // The index already gives partial-word matches. Ask the API only for
      // whole-word matches in other fields, such as the description.
      const finish = (ids: Set<number> | null) => {
        if (controller.signal.aborted) return
        // A "load more" for the API pages shown until now is no longer needed.
        loadMoreControllerRef.current?.abort()
        loadMoreControllerRef.current = null
        setIsLoadingMore(false)
        setLoadMoreError(null)
        const shown = shownRef.current
        const pinnedIds = shown.fromApiPages && shown.query === searchQuery ? shown.ids : []
        setVisibleCount((count) => Math.max(count, pinnedIds.length))
        setApiMatches({ query: searchQuery, ids, pinnedIds })
      }
      fetchMatchingIds(searchQuery, controller.signal)
        .then(finish)
        .catch(() => finish(null))
    } else {
      loadMoreControllerRef.current?.abort()
      loadMoreControllerRef.current = null
      fetchPaintings(0, searchQuery, controller.signal)
        .then((response) => {
          if (controller.signal.aborted) return
          setArtworks(appendUnique([], response.data))
          setArtworksQuery(searchQuery)
          setTotal(response.info.total)
          setNextSkip(response.data.length)
          setLastPageFull(response.data.length === PAGE_SIZE)
          setIsLoadingMore(false)
          setLoadMoreError(null)
          setStatus('success')
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return
          setError(getErrorMessage(err))
          setStatus('error')
        })
    }

    return () => controller.abort()
  }, [reloadKey, searchQuery, searchIndex])

  // Cancel an in-flight "load more" request when the component unmounts.
  useEffect(() => () => loadMoreControllerRef.current?.abort(), [])

  const matchesForQuery = apiMatches?.query === searchQuery ? apiMatches : null
  const idsForQuery = matchesForQuery ? matchesForQuery.ids : undefined
  const pinnedIds = matchesForQuery?.pinnedIds
  const apiListShown = artworksQuery === searchQuery && status === 'success'
  // Show index results once the API ids are in. Before that, keep the API
  // pages already on screen for this query, or show the index matches at once.
  const showIndexResults = searchIndex !== null && (idsForQuery !== undefined || !apiListShown)
  const indexResults = useMemo(
    () =>
      searchIndex
        ? mergeResults(searchIndex, searchQuery, idsForQuery ?? undefined, pinnedIds)
        : [],
    [searchIndex, searchQuery, idsForQuery, pinnedIds],
  )
  const idsPending = idsForQuery === undefined
  const idsFailed = idsForQuery === null

  const retry = () => {
    resetCatalog()
    setReloadKey((key) => key + 1)
    if (indexStatus === 'error') retryIndex()
  }

  const loadMore = async () => {
    if (showIndexResults) {
      setVisibleCount((count) => count + PAGE_SIZE)
      return
    }
    loadMoreControllerRef.current?.abort()
    const controller = new AbortController()
    loadMoreControllerRef.current = controller

    setIsLoadingMore(true)
    setLoadMoreError(null)
    try {
      const response = await fetchPaintings(nextSkip, searchQuery, controller.signal)
      if (controller.signal.aborted) return
      setArtworks((current) => appendUnique(current, response.data))
      setTotal(response.info.total)
      setNextSkip((skip) => skip + response.data.length)
      setLastPageFull(response.data.length === PAGE_SIZE)
    } catch (err) {
      if (controller.signal.aborted) return
      setLoadMoreError(getErrorMessage(err))
    } finally {
      if (loadMoreControllerRef.current === controller) {
        loadMoreControllerRef.current = null
        setIsLoadingMore(false)
      }
    }
  }

  const results = showIndexResults ? indexResults : artworks
  const visibleArtworks = showIndexResults ? indexResults.slice(0, visibleCount) : artworks
  // With no index match yet, wait for the API ids before saying "nothing found".
  const viewStatus: Status = showIndexResults
    ? idsPending && indexResults.length === 0
      ? 'loading'
      : 'success'
    : status
  // A short or empty page means the API has nothing more, even if
  // `info.total` says otherwise.
  const hasMore = showIndexResults
    ? visibleCount < indexResults.length
    : lastPageFull && nextSkip < total

  useEffect(() => {
    shownRef.current = {
      query: searchQuery,
      ids: visibleArtworks.map((artwork) => artwork.id),
      fromApiPages: !showIndexResults && viewStatus === 'success',
    }
  })

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <main className="mx-auto max-w-7xl px-4 py-10">
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Каталог картин</h1>
            <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
              Дані:{' '}
              <a
                href="https://openaccess-api.clevelandart.org/"
                className="underline hover:text-stone-900 dark:hover:text-stone-100"
                target="_blank"
                rel="noreferrer"
              >
                Cleveland Museum of Art Open Access
              </a>
            </p>
          </div>
          <ThemeToggle />
        </header>

        <div className="mb-8 max-w-xl">
          <label htmlFor="search" className="mb-1 block text-sm font-medium text-stone-700 dark:text-stone-300">
            Пошук
          </label>
          <input
            id="search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Назва, автор, ключове слово…"
            autoComplete="off"
            aria-describedby={indexStatus === 'ready' ? undefined : 'search-hint'}
            className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-stone-900 shadow-sm placeholder:text-stone-400 focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-300 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-stone-500 dark:focus:ring-stone-600"
          />
          {indexStatus === 'loading' && (
            <p id="search-hint" className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Поки завантажується список усіх картин, пошук знаходить лише цілі слова.
            </p>
          )}
          {indexStatus === 'error' && (
            <p id="search-hint" className="mt-1 text-xs text-red-700 dark:text-red-400">
              Не вдалося завантажити список усіх картин. Пошук знаходить лише цілі слова.{' '}
              <button type="button" onClick={retryIndex} className="underline hover:text-red-900 dark:hover:text-red-300">
                Завантажити список ще раз
              </button>
            </p>
          )}
        </div>

        {viewStatus === 'loading' && (
          <div role="status" className="flex flex-col items-center gap-3 py-20 text-stone-600 dark:text-stone-400">
            <Spinner />
            <span>Завантаження…</span>
          </div>
        )}

        {viewStatus === 'error' && (
          <div
            role="alert"
            className="mx-auto max-w-lg rounded-lg border border-red-200 bg-red-50 p-6 text-center dark:border-red-900 dark:bg-red-950"
          >
            <p className="font-semibold text-red-800 dark:text-red-300">Не вдалося завантажити картини.</p>
            {error && <p className="mt-1 text-sm text-red-700 dark:text-red-400">{error}</p>}
            <button
              type="button"
              onClick={retry}
              className="mt-4 rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700"
            >
              Спробувати ще раз
            </button>
          </div>
        )}

        {viewStatus === 'success' && (
          <>
            {showIndexResults && idsFailed && (
              <p className="mb-4 text-sm text-stone-600 dark:text-stone-400">
                Не вдалося перевірити описи картин. Показано лише збіги в назві, авторі й даті.
              </p>
            )}

            {results.length === 0 ? (
              <p role="status" className="py-20 text-center text-stone-600 dark:text-stone-400">
                {searchQuery
                  ? `За запитом «${searchQuery}» нічого не знайдено.`
                  : 'Картин не знайдено.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visibleArtworks.map((artwork) => (
                  <ArtworkCard key={artwork.id} artwork={artwork} onOpen={() => setSelected(artwork)} />
                ))}
              </div>
            )}

            {!showIndexResults && loadMoreError && (
              <p role="alert" className="mt-6 text-center text-sm text-red-700 dark:text-red-400">
                Не вдалося завантажити наступні картини. {loadMoreError}
              </p>
            )}

            {hasMore && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={!showIndexResults && isLoadingMore}
                  className="inline-flex items-center gap-2 rounded-md bg-stone-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300"
                >
                  {!showIndexResults && isLoadingMore && (
                    <Spinner className="h-4 w-4 border-2" colors={BUTTON_SPINNER_COLORS} />
                  )}
                  {!showIndexResults && isLoadingMore ? 'Завантаження…' : 'Завантажити ще'}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {selected && (
        <ArtworkDetailsDialog
          key={selected.id}
          artwork={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  )
}

export default App
