import { useEffect, useRef, useState } from 'react'
import { appendUnique, fetchPaintings, PAGE_SIZE, type Artwork } from './api'
import { ArtworkCard } from './components/ArtworkCard'

type Status = 'loading' | 'success' | 'error'

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function Spinner({ className = 'h-8 w-8 border-4' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block animate-spin rounded-full border-stone-300 border-t-stone-800 ${className}`}
    />
  )
}

function App() {
  const [artworks, setArtworks] = useState<Artwork[]>([])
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

  useEffect(() => {
    const controller = new AbortController()

    fetchPaintings(0, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return
        setArtworks(appendUnique([], response.data))
        setTotal(response.info.total)
        setNextSkip(response.data.length)
        setLastPageFull(response.data.length === PAGE_SIZE)
        setStatus('success')
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(getErrorMessage(err))
        setStatus('error')
      })

    return () => controller.abort()
  }, [reloadKey])

  // Cancel an in-flight "load more" request when the component unmounts.
  useEffect(() => () => loadMoreControllerRef.current?.abort(), [])

  const retry = () => {
    loadMoreControllerRef.current?.abort()
    loadMoreControllerRef.current = null
    setArtworks([])
    setTotal(0)
    setNextSkip(0)
    setLastPageFull(false)
    setIsLoadingMore(false)
    setLoadMoreError(null)
    setStatus('loading')
    setError(null)
    setReloadKey((key) => key + 1)
  }

  const loadMore = async () => {
    loadMoreControllerRef.current?.abort()
    const controller = new AbortController()
    loadMoreControllerRef.current = controller

    setIsLoadingMore(true)
    setLoadMoreError(null)
    try {
      const response = await fetchPaintings(nextSkip, controller.signal)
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

  // A short or empty page means the API has nothing more, even if
  // `info.total` says otherwise.
  const hasMore = lastPageFull && nextSkip < total

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <main className="mx-auto max-w-7xl px-4 py-10">
        <header className="mb-8">
          <h1 className="text-3xl font-bold">Каталог картин</h1>
          <p className="mt-1 text-sm text-stone-600">
            Дані:{' '}
            <a
              href="https://openaccess-api.clevelandart.org/"
              className="underline hover:text-stone-900"
              target="_blank"
              rel="noreferrer"
            >
              Cleveland Museum of Art Open Access
            </a>
          </p>
        </header>

        {status === 'loading' && (
          <div role="status" className="flex flex-col items-center gap-3 py-20 text-stone-600">
            <Spinner />
            <span>Завантаження…</span>
          </div>
        )}

        {status === 'error' && (
          <div
            role="alert"
            className="mx-auto max-w-lg rounded-lg border border-red-200 bg-red-50 p-6 text-center"
          >
            <p className="font-semibold text-red-800">Не вдалося завантажити картини.</p>
            {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
            <button
              type="button"
              onClick={retry}
              className="mt-4 rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800"
            >
              Спробувати ще раз
            </button>
          </div>
        )}

        {status === 'success' && (
          <>
            {artworks.length === 0 ? (
              <p className="py-20 text-center text-stone-600">Картин не знайдено.</p>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {artworks.map((artwork) => (
                  <ArtworkCard key={artwork.id} artwork={artwork} />
                ))}
              </div>
            )}

            {loadMoreError && (
              <p role="alert" className="mt-6 text-center text-sm text-red-700">
                Не вдалося завантажити наступні картини. {loadMoreError}
              </p>
            )}

            {hasMore && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={isLoadingMore}
                  className="inline-flex items-center gap-2 rounded-md bg-stone-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoadingMore && <Spinner className="h-4 w-4 border-2" />}
                  {isLoadingMore ? 'Завантаження…' : 'Завантажити ще'}
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default App
