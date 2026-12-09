import { getArtistName, type Artwork } from '../api'

interface ArtworkCardProps {
  artwork: Artwork
}

export function ArtworkCard({ artwork }: ArtworkCardProps) {
  const imageUrl = artwork.images?.web?.url
  const artist = getArtistName(artwork)

  return (
    <article
      data-testid="artwork-card"
      className="flex flex-col overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800"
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
        <h2 className="font-semibold leading-snug text-stone-900 dark:text-stone-100">{artwork.title}</h2>
        <p className="text-sm text-stone-600 dark:text-stone-300">{artist ?? 'Невідомий автор'}</p>
        <p className="mt-auto text-sm text-stone-500 dark:text-stone-400">
          {artwork.creation_date || 'Дата невідома'}
        </p>
      </div>
    </article>
  )
}
