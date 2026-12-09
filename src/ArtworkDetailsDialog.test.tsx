import { StrictMode } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { ArtworkDetails } from './api'

const FULL: ArtworkDetails = {
  id: 1,
  title: 'Twilight in the Wilderness',
  creation_date: '1860',
  creators: [{ description: 'Frederic Edwin Church (American, 1826–1900)' }],
  images: null,
  technique: 'oil on canvas',
  measurements: 'Unframed: 101.6 x 162.6 cm',
  department: 'American Painting and Sculpture',
  collection: null,
  culture: [],
  accession_number: '1965.233',
  creditline: '',
  current_location: '   ',
  description: null,
  did_you_know: 'A cameo in <em>Clear and Present Danger</em>.',
  url: 'https://clevelandart.org/art/1965.233',
}

// A fake API: list requests return one card, `/artworks/{id}` returns FULL.
// With `holdDetails`, the record waits for `releaseDetails`. `record`
// replaces FULL in the detail response.
function stubApi({ detailsFail = 0, holdDetails = false, record = FULL as unknown } = {}) {
  let failures = detailsFail
  let releaseDetails = () => {}
  const detailsGate = holdDetails
    ? new Promise<void>((resolve) => (releaseDetails = resolve))
    : Promise.resolve()
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input))
    if (/\/artworks\/\d+$/.test(url.pathname)) {
      await detailsGate
      if (failures > 0) {
        failures -= 1
        return new Response('', { status: 500 })
      }
      return new Response(JSON.stringify({ data: record }), { status: 200 })
    }
    const { id, title, creation_date, creators, images } = FULL
    return new Response(
      JSON.stringify({ info: { total: 1 }, data: [{ id, title, creation_date, creators, images }] }),
      { status: 200 },
    )
  })
  vi.stubGlobal('fetch', fetchMock)
  return { fetchMock, releaseDetails: () => releaseDetails() }
}

async function openFirstCard({ strict = false } = {}) {
  render(strict ? <StrictMode><App /></StrictMode> : <App />)
  await userEvent.click(await screen.findByRole('button', { name: FULL.title }))
  return screen.getByRole('dialog', { name: FULL.title })
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

describe('artwork details window', () => {
  it('opens on a card click and shows only filled fields', async () => {
    const { fetchMock } = stubApi()
    const dialog = await openFirstCard()

    await within(dialog).findByText('oil on canvas')
    const detailUrl = fetchMock.mock.calls
      .map(([input]) => new URL(String(input)))
      .find((url) => url.pathname.endsWith('/artworks/1'))
    expect(detailUrl?.searchParams.get('fields')).toContain('did_you_know')

    const labels = within(dialog).getAllByRole('term').map((term) => term.textContent)
    expect(labels).toEqual([
      'Автор',
      'Дата',
      'Техніка',
      'Розміри',
      'Відділ',
      'Інвентарний номер',
      'Цікавий факт',
    ])
    for (const value of within(dialog).getAllByRole('definition')) {
      expect(value.textContent?.trim()).not.toBe('')
    }
    expect(within(dialog).getByText('A cameo in Clear and Present Danger.')).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'Сторінка картини на сайті музею' })).toHaveAttribute(
      'href',
      FULL.url,
    )
    expect(dialog.textContent).not.toMatch(/undefined|null/)
  })

  // In StrictMode React runs effects twice in development. The window must
  // stay open after that.
  it('stays open in StrictMode', async () => {
    stubApi()
    const dialog = await openFirstCard({ strict: true })

    await within(dialog).findByText('oil on canvas')
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.getByRole('dialog', { name: FULL.title })).toBeInTheDocument()
  })

  it('shows the card data and a spinner before the record loads', async () => {
    const { releaseDetails } = stubApi({ holdDetails: true })
    const dialog = await openFirstCard()

    expect(within(dialog).getByRole('status')).toHaveTextContent('Завантаження…')
    expect(within(dialog).getByText('1860')).toBeInTheDocument()
    expect(within(dialog).queryByText('oil on canvas')).not.toBeInTheDocument()

    releaseDetails()

    await within(dialog).findByText('oil on canvas')
    await waitFor(() => expect(within(dialog).queryByRole('status')).not.toBeInTheDocument())
  })

  it('puts the focus on the close button when it opens', async () => {
    stubApi()
    const dialog = await openFirstCard()

    expect(within(dialog).getByRole('button', { name: 'Закрити' })).toHaveFocus()
  })

  it('closes with the close button', async () => {
    stubApi()
    const dialog = await openFirstCard()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Закрити' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('closes with Esc', async () => {
    stubApi()
    const dialog = await openFirstCard()

    fireEvent.keyDown(dialog, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('closes with a click outside the content, not inside', async () => {
    stubApi()
    const dialog = await openFirstCard()
    const content = within(dialog).getByTestId('dialog-content')

    await userEvent.click(content)
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    // A press that starts inside and ends outside, as when selecting text.
    fireEvent.pointerDown(content)
    fireEvent.click(dialog)
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    // A press that starts outside and ends inside.
    fireEvent.pointerDown(dialog)
    fireEvent.pointerUp(content)
    fireEvent.click(dialog)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await userEvent.click(dialog)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('shows the title as text, with angle brackets kept', async () => {
    stubApi({ record: { ...FULL, title: 'Study <after Rembrandt>' } })
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: FULL.title }))
    const dialog = screen.getByRole('dialog')

    await within(dialog).findByText('oil on canvas')
    expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent('Study <after Rembrandt>')
  })

  it('does not break the page when the record has an unexpected shape', async () => {
    stubApi({ record: { ...FULL, creators: {}, culture: 'France', images: 'none' } })
    const dialog = await openFirstCard()

    await within(dialog).findByText('oil on canvas')
    expect(within(dialog).queryByText('Автор')).not.toBeInTheDocument()
    expect(within(dialog).getByText('Зображення відсутнє')).toBeInTheDocument()
  })

  it('keeps the page width while open, so the page behind does not shift', async () => {
    stubApi()
    const root = document.documentElement
    // jsdom has no layout: a 1024 px window with a 15 px scrollbar.
    vi.spyOn(root, 'clientWidth', 'get').mockReturnValue(1009)
    const dialog = await openFirstCard()

    expect(root.style.overflow).toBe('hidden')
    expect(root.style.paddingRight).toBe('15px')

    await userEvent.click(within(dialog).getByRole('button', { name: 'Закрити' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(root.style.overflow).toBe('')
    expect(root.style.paddingRight).toBe('')
    vi.restoreAllMocks()
  })

  it('shows an error and loads again on retry', async () => {
    stubApi({ detailsFail: 1 })
    const dialog = await openFirstCard()

    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent('Не вдалося завантажити дані про картину.')
    expect(alert).toHaveTextContent('код 500')

    await userEvent.click(within(alert).getByRole('button', { name: 'Спробувати ще раз' }))

    await within(dialog).findByText('oil on canvas')
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('card', () => {
  it('opens the details on a click on the artist or the date', async () => {
    stubApi()
    render(<App />)
    const card = (await screen.findAllByTestId('artwork-card'))[0]

    await userEvent.click(within(card).getByText('1860'))

    expect(screen.getByRole('dialog', { name: FULL.title })).toBeInTheDocument()
  })

  it('does not open the details after the user selects text on the card', async () => {
    stubApi()
    render(<App />)
    const card = (await screen.findAllByTestId('artwork-card'))[0]
    const date = within(card).getByText('1860')

    window.getSelection()?.selectAllChildren(date)
    fireEvent.click(date)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    window.getSelection()?.removeAllRanges()
  })
})
