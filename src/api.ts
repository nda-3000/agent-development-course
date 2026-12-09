const API_URL = 'https://openaccess-api.clevelandart.org/api/artworks/'

export const PAGE_SIZE = 24

export interface Creator {
  description: string | null
}

export interface Artwork {
  id: number
  title: string
  creation_date: string | null
  creators: Creator[]
  images: {
    web?: {
      url: string
    }
  } | null
}

export interface ArtworksResponse {
  info: {
    total: number
  }
  data: Artwork[]
}

const NETWORK_ERROR = "Немає з'єднання з сервером. Перевірте інтернет і спробуйте ще раз."
const FORMAT_ERROR = 'Сервер повернув дані в неочікуваному форматі.'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isArtworksResponse(value: unknown): value is ArtworksResponse {
  if (!isRecord(value) || !isRecord(value.info) || !Array.isArray(value.data)) return false
  if (typeof value.info.total !== 'number') return false
  return value.data.every(
    (item) => isRecord(item) && typeof item.id === 'number' && typeof item.title === 'string',
  )
}

// Note: the API documents an `orderby` parameter, but every value we tried
// returns zero records, so the request relies on the API's default order.
// Callers must not assume pages never overlap; see `appendUnique`.
export async function fetchPaintings(
  skip: number,
  signal?: AbortSignal,
): Promise<ArtworksResponse> {
  const params = new URLSearchParams({
    type: 'Painting',
    has_image: '1',
    limit: String(PAGE_SIZE),
    skip: String(skip),
    fields: 'id,title,creation_date,creators,images',
  })

  let response: Response
  try {
    response = await fetch(`${API_URL}?${params}`, { signal })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error(NETWORK_ERROR, { cause: error })
  }

  if (!response.ok) {
    throw new Error(`Сервер відповів помилкою (код ${response.status}).`)
  }

  let body: unknown
  try {
    body = await response.json()
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error(FORMAT_ERROR, { cause: error })
  }

  if (!isArtworksResponse(body)) {
    throw new Error(FORMAT_ERROR)
  }
  return body
}

export function appendUnique(current: Artwork[], incoming: Artwork[]): Artwork[] {
  const seen = new Set(current.map((artwork) => artwork.id))
  const result = [...current]
  for (const artwork of incoming) {
    if (seen.has(artwork.id)) continue
    seen.add(artwork.id)
    result.push(artwork)
  }
  return result
}

export function getArtistName(artwork: Artwork): string | null {
  const description = artwork.creators?.[0]?.description
  if (!description) return null
  return description.split(' (')[0].trim() || null
}
