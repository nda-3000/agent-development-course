import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// jsdom has no showModal() and close() on <dialog>. A minimal stand-in that
// behaves like a browser for our tests: Esc fires a cancelable `cancel`
// event, then closes; close() fires `close` later, as a queued task, like
// the browser does. Focus handling and the inert page behind the dialog are
// checked in a real browser.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  const onEscape = (event: KeyboardEvent) => {
    const dialog = event.currentTarget as HTMLDialogElement
    if (event.key !== 'Escape' || !dialog.open) return
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close()
  }
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
    this.addEventListener('keydown', onEscape)
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.open) return
    this.removeAttribute('open')
    this.removeEventListener('keydown', onEscape)
    setTimeout(() => this.dispatchEvent(new Event('close')), 0)
  }
}
