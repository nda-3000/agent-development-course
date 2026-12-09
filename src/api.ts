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

// Extra fields for the detail window. The API may return null, "" or [] for
// any of them.
export interface ArtworkDetails extends Artwork {
  technique?: string | null
  measurements?: string | null
  department?: string | null
  collection?: string | null
  culture?: (string | null)[] | null
  accession_number?: string | null
  creditline?: string | null
  current_location?: string | null
  description?: string | null
  did_you_know?: string | null
  url?: string | null
}

export interface ArtworksResponse {
  info: {
    total: number
  }
  data: Artwork[]
}

const NETWORK_ERROR = "Немає з'єднання з сервером. Перевірте інтернет і спробуйте ще раз."
const FORMAT_ERROR = 'Сервер повернув дані в неочікуваному форматі.'

const ARTWORK_FIELDS = 'id,title,creation_date,creators,images'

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

interface IdsResponse {
  info: {
    total: number
  }
  data: { id: number }[]
}

function isIdsResponse(value: unknown): value is IdsResponse {
  if (!isRecord(value) || !isRecord(value.info) || !Array.isArray(value.data)) return false
  if (typeof value.info.total !== 'number') return false
  return value.data.every((item) => isRecord(item) && typeof item.id === 'number')
}

function paintingParams(): URLSearchParams {
  return new URLSearchParams({ type: 'Painting', has_image: '1' })
}

// `path` is added after API_URL, for example the id of one record.
async function requestPage<T>(
  params: URLSearchParams,
  isValid: (value: unknown) => value is T,
  signal?: AbortSignal,
  path = '',
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}?${params}`, { signal })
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

  if (!isValid(body)) {
    throw new Error(FORMAT_ERROR)
  }
  return body
}

// The largest page the API accepts.
const BULK_PAGE_SIZE = 1000

// Loads every record for `params`: the first page gives the total, the rest
// load in parallel.
async function requestAllPages<T extends { id: number }>(
  params: URLSearchParams,
  isValid: (value: unknown) => value is { info: { total: number }; data: T[] },
  signal?: AbortSignal,
): Promise<T[]> {
  const pageParams = (skip: number) => {
    const result = new URLSearchParams(params)
    result.set('limit', String(BULK_PAGE_SIZE))
    result.set('skip', String(skip))
    return result
  }

  const first = await requestPage(pageParams(0), isValid, signal)
  const skips: number[] = []
  if (first.data.length === BULK_PAGE_SIZE) {
    for (let skip = BULK_PAGE_SIZE; skip < first.info.total; skip += BULK_PAGE_SIZE) {
      skips.push(skip)
    }
  }

  // When one page fails, cancel the others instead of downloading data that
  // is thrown away. The caller's signal still cancels all of them.
  const controller = new AbortController()
  const abortAll = () => controller.abort()
  signal?.addEventListener('abort', abortAll, { once: true })
  try {
    const rest = await Promise.all(
      skips.map((skip) =>
        requestPage(pageParams(skip), isValid, controller.signal).catch((error: unknown) => {
          controller.abort()
          throw error
        }),
      ),
    )
    return [first, ...rest].reduce<T[]>((all, page) => appendUnique(all, page.data), [])
  } finally {
    signal?.removeEventListener('abort', abortAll)
  }
}

// Note: the API documents an `orderby` parameter, but every value we tried
// returns zero records, so the request relies on the API's default order.
// Callers must not assume pages never overlap; see `appendUnique`.
// The API `q` matches whole words only; see `fetchAllPaintings` for partial search.
export async function fetchPaintings(
  skip: number,
  query: string,
  signal?: AbortSignal,
): Promise<ArtworksResponse> {
  const params = paintingParams()
  params.set('limit', String(PAGE_SIZE))
  params.set('skip', String(skip))
  params.set('fields', ARTWORK_FIELDS)
  const keywords = query.trim()
  if (keywords) params.set('q', keywords)

  return requestPage(params, isArtworksResponse, signal)
}

// Every painting, for partial-word search in the browser. About 4 MB.
export async function fetchAllPaintings(signal?: AbortSignal): Promise<Artwork[]> {
  const params = paintingParams()
  params.set('fields', ARTWORK_FIELDS)
  return requestAllPages(params, isArtworksResponse, signal)
}

// Ids of all paintings the API `q` matches (whole words, in any field).
export async function fetchMatchingIds(query: string, signal?: AbortSignal): Promise<Set<number>> {
  const params = paintingParams()
  params.set('fields', 'id')
  params.set('q', query.trim())
  const records = await requestAllPages(params, isIdsResponse, signal)
  return new Set(records.map((record) => record.id))
}

const DETAIL_FIELDS = [
  ARTWORK_FIELDS,
  'technique,measurements,department,collection,culture,accession_number',
  'creditline,current_location,description,did_you_know,url',
].join(',')

function isDetailsResponse(value: unknown): value is { data: ArtworkDetails } {
  return (
    isRecord(value) &&
    isRecord(value.data) &&
    typeof value.data.id === 'number' &&
    typeof value.data.title === 'string'
  )
}

// One painting with the fields of the detail window.
export async function fetchArtwork(id: number, signal?: AbortSignal): Promise<ArtworkDetails> {
  const params = new URLSearchParams({ fields: DETAIL_FIELDS })
  const body = await requestPage(params, isDetailsResponse, signal, String(id))
  return body.data
}

export function appendUnique<T extends { id: number }>(current: T[], incoming: T[]): T[] {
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
