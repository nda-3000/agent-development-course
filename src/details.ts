import type { ArtworkDetails } from './api'

export interface DetailRow {
  label: string
  value: string
  // Long texts take the full width of the window.
  long?: boolean
}

// A plain field (title, technique, ...): the text as is, without extra
// spaces. It is not parsed as HTML, so text such as "<after Rembrandt>" stays.
export function toCleanText(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim()
}

// The long texts (description, "did you know") may hold HTML, such as <em>.
// Show them as plain text: the parser only reads them, nothing is inserted
// into the page.
export function toPlainText(html: unknown): string {
  if (typeof html !== 'string') return ''
  // Keep a space where a line break or a paragraph ends, so words do not merge.
  const spaced = html.replace(/<br\s*\/?>|<\/p>/gi, ' ')
  const body = new DOMParser().parseFromString(spaced, 'text/html').body
  // Code is not text to show.
  body.querySelectorAll('script, style').forEach((element) => element.remove())
  const text = body.textContent ?? ''
  return text.replace(/\s+/g, ' ').trim()
}

function joinTexts(values: unknown, separator: string): string {
  if (!Array.isArray(values)) return ''
  return values
    .map(toCleanText)
    .filter((value) => value !== '')
    .join(separator)
}

// The API may send any shape: take a description only from a list of objects.
function creatorDescriptions(creators: unknown): unknown[] {
  if (!Array.isArray(creators)) return []
  return creators.map((creator: unknown) =>
    typeof creator === 'object' && creator !== null
      ? (creator as { description?: unknown }).description
      : null,
  )
}

// Rows of the detail window in a fixed order. A row is kept only if its value
// is not empty, so the window never shows null, undefined or an empty field.
export function getDetailRows(details: ArtworkDetails): DetailRow[] {
  const rows: DetailRow[] = [
    {
      label: 'Автор',
      value: joinTexts(creatorDescriptions(details.creators), '; '),
    },
    { label: 'Дата', value: toCleanText(details.creation_date) },
    { label: 'Техніка', value: toCleanText(details.technique) },
    { label: 'Розміри', value: toCleanText(details.measurements) },
    { label: 'Відділ', value: toCleanText(details.department) },
    { label: 'Колекція', value: toCleanText(details.collection) },
    { label: 'Культура', value: joinTexts(details.culture, ', ') },
    { label: 'Інвентарний номер', value: toCleanText(details.accession_number) },
    { label: 'Надходження', value: toCleanText(details.creditline) },
    { label: 'Зал', value: toCleanText(details.current_location) },
    { label: 'Опис', value: toPlainText(details.description), long: true },
    { label: 'Цікавий факт', value: toPlainText(details.did_you_know), long: true },
  ]
  return rows.filter((row) => row.value !== '')
}

// The page of the painting on the museum site, only for an http(s) link.
export function getMuseumUrl(details: ArtworkDetails): string | null {
  const url = details.url
  if (typeof url !== 'string') return null
  return /^https?:\/\//i.test(url.trim()) ? url.trim() : null
}
