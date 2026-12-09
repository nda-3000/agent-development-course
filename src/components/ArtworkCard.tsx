import { getArtistName, type Artwork } from '../api'

interface ArtworkCardProps {
  artwork: Artwork
  onOpen: () => void
}

export function ArtworkCard({ artwork, onOpen }: ArtworkCardProps) {
  const imageUrl = artwork.images?.web?.url
  const artist = getArtistName(artwork)

  // A click on the artist or the date: they sit above the button overlay, so
  // the user can select and copy them. Open the details only for a plain
  // click, not at the end of a text selection.
  const onTextClick = () => {
    if (window.getSelection()?.isCollapsed === false) return
    onOpen()
  }

  return (
    <article
      data-testid="artwork-card"
      className="relative flex flex-col overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800"
    >
      <div className="relative aspect-[4/3] bg-stone-100 dark:bg-stone-800">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={artwork.title}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-stone-500 dark:text-stone-400">
            Зображення відсутнє
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h2 className="font-semibold leading-snug text-stone-900 dark:text-stone-100">
          {/* The button covers the card, so a click anywhere opens the details. */}
          <button
            type="button"
            onClick={onOpen}
            aria-haspopup="dialog"
            className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-lg focus:outline-none focus-visible:after:inset-ring-2 focus-visible:after:inset-ring-stone-500 dark:focus-visible:after:inset-ring-stone-300"
          >
            {artwork.title}
          </button>
        </h2>
        <p
          onClick={onTextClick}
          className="relative z-10 cursor-pointer self-start text-sm text-stone-600 dark:text-stone-300"
        >
          {artist ?? 'Невідомий автор'}
        </p>
        <p
          onClick={onTextClick}
          className="relative z-10 mt-auto cursor-pointer self-start text-sm text-stone-500 dark:text-stone-400"
        >
          {artwork.creation_date || 'Дата невідома'}
        </p>
      </div>
    </article>
  )
}
