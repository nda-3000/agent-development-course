import { describe, expect, it } from 'vitest'
import type { ArtworkDetails } from './api'
import { getDetailRows, getMuseumUrl, toCleanText, toPlainText } from './details'

const BASE: ArtworkDetails = { id: 1, title: 'Twilight', creation_date: null, creators: [], images: null }

describe('toPlainText', () => {
  it('removes tags and decodes entities', () => {
    expect(toPlainText('A cameo in <em>Clear &amp; Present Danger</em>.')).toBe(
      'A cameo in Clear & Present Danger.',
    )
  })

  it('keeps a space at line breaks and paragraph ends', () => {
    expect(toPlainText('<p>One</p><p>two<br>three</p>')).toBe('One two three')
  })

  it('does not run scripts or load images', () => {
    expect(toPlainText('<img src=x onerror="window.__hacked=1">ok<script>window.__hacked=1</script>')).toBe('ok')
    expect((window as unknown as { __hacked?: number }).__hacked).toBeUndefined()
  })

  it.each([null, undefined, 5, '', '   ', '<i> </i>'])('gives an empty string for %j', (value) => {
    expect(toPlainText(value)).toBe('')
  })
})

describe('getDetailRows', () => {
  it('keeps filled fields in a fixed order', () => {
    const rows = getDetailRows({
      ...BASE,
      creation_date: '1860',
      creators: [{ description: 'Frederic Edwin Church (American, 1826–1900)' }],
      technique: 'oil on canvas',
      culture: ['United States'],
      did_you_know: 'In <em>a film</em>.',
    })
    expect(rows).toEqual([
      { label: 'Автор', value: 'Frederic Edwin Church (American, 1826–1900)' },
      { label: 'Дата', value: '1860' },
      { label: 'Техніка', value: 'oil on canvas' },
      { label: 'Культура', value: 'United States' },
      { label: 'Цікавий факт', value: 'In a film.', long: true },
    ])
  })

  it('drops null, undefined, empty and blank values and empty lists', () => {
    const rows = getDetailRows({
      ...BASE,
      creators: [{ description: null }, { description: '  ' }],
      technique: null,
      measurements: '',
      department: '   ',
      culture: [null, ''],
      collection: undefined,
      description: '<p></p>',
    })
    expect(rows).toEqual([])
  })

  it('joins several creators and cultures', () => {
    const rows = getDetailRows({
      ...BASE,
      creators: [{ description: 'A' }, { description: null }, { description: 'B' }],
      culture: ['France', null, 'Italy'],
    })
    expect(rows).toEqual([
      { label: 'Автор', value: 'A; B' },
      { label: 'Культура', value: 'France, Italy' },
    ])
  })

  it('never shows the words undefined or null for missing data', () => {
    const rows = getDetailRows({ ...BASE, creators: undefined as unknown as [], culture: null })
    expect(JSON.stringify(rows)).not.toMatch(/undefined|null/)
  })
})

describe('toCleanText', () => {
  it('keeps text in angle brackets in fields without HTML', () => {
    expect(toCleanText('  Study <after Rembrandt>\n ')).toBe('Study <after Rembrandt>')
  })

  it.each([null, undefined, 5, {}, '', '   '])('gives an empty string for %j', (value) => {
    expect(toCleanText(value)).toBe('')
  })
})

describe('getDetailRows with unexpected data', () => {
  it.each([{}, 'Monet', 5])('does not fail when creators is %j', (creators) => {
    const rows = getDetailRows({ ...BASE, creation_date: '1860', creators: creators as unknown as [] })
    expect(rows).toEqual([{ label: 'Дата', value: '1860' }])
  })

  it('skips creators that are not objects', () => {
    const rows = getDetailRows({ ...BASE, creators: [null, 'x', { description: 'A' }] as unknown as [] })
    expect(rows).toEqual([{ label: 'Автор', value: 'A' }])
  })

  it('keeps angle brackets in plain fields and removes tags only in texts', () => {
    const rows = getDetailRows({
      ...BASE,
      technique: 'oil <on> canvas',
      description: 'A <em>fine</em> work',
    })
    expect(rows).toEqual([
      { label: 'Техніка', value: 'oil <on> canvas' },
      { label: 'Опис', value: 'A fine work', long: true },
    ])
  })
})

describe('getMuseumUrl', () => {
  it('returns an http(s) link', () => {
    expect(getMuseumUrl({ ...BASE, url: 'https://clevelandart.org/art/1965.233' })).toBe(
      'https://clevelandart.org/art/1965.233',
    )
  })

  it.each([null, undefined, '', 'javascript:alert(1)', 'clevelandart.org/art/1'])(
    'hides the link for %j',
    (url) => {
      expect(getMuseumUrl({ ...BASE, url })).toBeNull()
    },
  )
})
