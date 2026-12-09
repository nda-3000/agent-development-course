import { useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { fetchArtwork, type Artwork, type ArtworkDetails } from '../api'
import { getDetailRows, getMuseumUrl, toCleanText } from '../details'

interface ArtworkDetailsDialogProps {
  // The card the window was opened from. Its data shows until the full
  // record loads.
  artwork: Artwork
  onClose: () => void
}

type Status = 'loading' | 'success' | 'error'

// The image link, only if the API sent a string there.
function imageUrlOf(artwork: Artwork): string {
  return toCleanText((artwork.images as { web?: { url?: unknown } } | null | undefined)?.web?.url)
}

export function ArtworkDetailsDialog({ artwork, onClose }: ArtworkDetailsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  // Where the last press on the window started and ended. Only a press that
  // starts and ends on the backdrop closes the window, not a drag between the
  // backdrop and the content (for example, selecting text).
  const pressStartRef = useRef<EventTarget | null>(null)
  const pressEndRef = useRef<EventTarget | null>(null)
  const titleId = useId()
  const [details, setDetails] = useState<ArtworkDetails | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Open as a modal: the browser closes it on Esc, keeps focus inside and
  // returns focus to the card on close.
  // The cleanup must not call close(): in StrictMode React runs this effect
  // twice, and the queued `close` event would close the window it just
  // opened. Every way to close already closes the dialog before the parent
  // removes it.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    // Chrome may give the first focus to the scrolling content box, which then
    // shows a browser focus ring. Start on the close button instead.
    closeButtonRef.current?.focus()
    // Lock the page scroll. Hiding a classic scrollbar makes the page wider,
    // so pad the page by the scrollbar width to keep it in place.
    const root = document.documentElement
    const previousOverflow = root.style.overflow
    const previousPadding = root.style.paddingRight
    const scrollbarWidth = window.innerWidth - root.clientWidth
    root.style.overflow = 'hidden'
    if (scrollbarWidth > 0) root.style.paddingRight = `${scrollbarWidth}px`
    return () => {
      root.style.overflow = previousOverflow
      root.style.paddingRight = previousPadding
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetchArtwork(artwork.id, controller.signal)
      .then((record) => {
        if (controller.signal.aborted) return
        setDetails(record)
        setStatus('success')
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : String(err))
        setStatus('error')
      })
    return () => controller.abort()
  }, [artwork.id, reloadKey])

  const retry = () => {
    setStatus('loading')
    setError(null)
    setReloadKey((key) => key + 1)
  }

  // Every way to close goes through the native `close` event.
  const close = () => dialogRef.current?.close()

  const onPointerDown = (event: PointerEvent<HTMLDialogElement>) => {
    pressStartRef.current = event.target
    pressEndRef.current = null
  }

  const onPointerUp = (event: PointerEvent<HTMLDialogElement>) => {
    pressEndRef.current = event.target
  }

  // The content fills the dialog, so a click on the dialog itself is a click
  // on the backdrop.
  const onClick = (event: MouseEvent<HTMLDialogElement>) => {
    const dialog = event.currentTarget
    const onBackdrop = pressStartRef.current === dialog && pressEndRef.current === dialog
    pressStartRef.current = null
    pressEndRef.current = null
    if (event.target === dialog && onBackdrop) close()
  }

  const shown: ArtworkDetails = details ?? artwork
  const title = toCleanText(shown.title) || toCleanText(artwork.title) || 'Без назви'
  const imageUrl = imageUrlOf(shown) || imageUrlOf(artwork)
  const rows = getDetailRows(shown)
  const museumUrl = details ? getMuseumUrl(details) : null

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onClick={onClick}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl overflow-hidden rounded-lg bg-white p-0 text-stone-900 shadow-xl backdrop:bg-black/60 dark:bg-stone-900 dark:text-stone-100"
    >
      <div data-testid="dialog-content" className="max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-stone-200 bg-white px-5 py-4 dark:border-stone-800 dark:bg-stone-900">
          <h2 id={titleId} className="text-xl font-semibold leading-snug">
            {title}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={close}
            aria-label="Закрити"
            className="-mr-1 shrink-0 rounded-md p-1 text-stone-500 hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-400 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="bg-stone-100 dark:bg-stone-800">
          {imageUrl ? (
            <img src={imageUrl} alt={title} className="mx-auto max-h-[60vh] w-full object-contain" />
          ) : (
            <div className="flex h-40 items-center justify-center text-sm text-stone-500 dark:text-stone-400">
              Зображення відсутнє
            </div>
          )}
        </div>

        <div className="px-5 py-5">
          {rows.length > 0 && (
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[max-content_1fr]">
              {rows.map((row) => (
                <div key={row.label} className={`contents ${row.long ? 'sm:*:col-span-2' : ''}`}>
                  <dt className="text-sm font-medium text-stone-500 dark:text-stone-400">{row.label}</dt>
                  <dd className={`text-sm text-stone-800 dark:text-stone-200 ${row.long ? 'leading-relaxed' : ''}`}>
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {status === 'loading' && (
            <div role="status" className="mt-5 flex items-center gap-3 text-sm text-stone-600 dark:text-stone-400">
              <span
                aria-hidden="true"
                className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-stone-300 border-t-stone-800 dark:border-stone-700 dark:border-t-stone-200"
              />
              <span>Завантаження…</span>
            </div>
          )}

          {status === 'error' && (
            <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950">
              <p className="font-semibold text-red-800 dark:text-red-300">Не вдалося завантажити дані про картину.</p>
              {error && <p className="mt-1 text-sm text-red-700 dark:text-red-400">{error}</p>}
              <button
                type="button"
                onClick={retry}
                className="mt-3 rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700"
              >
                Спробувати ще раз
              </button>
            </div>
          )}

          {museumUrl && (
            <p className="mt-5">
              <a
                href={museumUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium underline hover:text-stone-600 dark:hover:text-stone-300"
              >
                Сторінка картини на сайті музею
              </a>
            </p>
          )}
        </div>
      </div>
    </dialog>
  )
}
