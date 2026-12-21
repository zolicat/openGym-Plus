// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initBackButton } from './back.js'
import { showModal } from './modalBack.js'

const { App, ui, remove } = vi.hoisted(() => ({
  App: { addListener: vi.fn(), exitApp: vi.fn() },
  ui: { sheets: [], closeSheet: vi.fn(), toast: vi.fn() },
  remove: vi.fn(),
}))
vi.mock('@capacitor/app', () => ({ App }))
vi.mock('./mobile.js', () => ({ MOBILE: true }))
vi.mock('../store/useUI.js', () => ({ useUI: { getState: () => ui } }))

let back
beforeEach(() => {
  vi.clearAllMocks()
  App.addListener.mockResolvedValue({ remove })
  back = vi.spyOn(window.history, 'back').mockImplementation(() => {})
})
afterEach(() => {
  back.mockRestore()
  history.replaceState(null, '', '/')
})

describe('the native back listener', () => {
  it('reads the current hash route without its query and checks the current navigation key', async () => {
    history.replaceState({ key: 'stats-1' }, '', '#/stats?range=month')
    const stop = await initBackButton()
    expect(App.addListener.mock.calls[0][0]).toBe('backButton')
    const handler = App.addListener.mock.calls[0][1]
    expect(handler({ canGoBack: true })).toBe('arm-exit')
    // Router replacements change the key even if navigation returned to the same URL.
    history.replaceState({ key: 'stats-2' }, '', '#/stats?range=month')
    expect(handler({ canGoBack: true })).toBe('arm-exit')
    expect(App.exitApp).not.toHaveBeenCalled()
    expect(handler({ canGoBack: true })).toBe('exit')
    expect(App.exitApp).toHaveBeenCalledOnce()
    expect(back).not.toHaveBeenCalled()
    await stop()
    expect(remove).toHaveBeenCalledOnce()
  })

  it('backs out of a confirmation before its guide, preserving the page and session', async () => {
    history.replaceState({ key: 'guide', idx: 1 }, '', '#/wellness?tab=rehab')
    const stop = await initBackButton()
    const handler = App.addListener.mock.calls[0][1]
    const guide = document.createElement('dialog')
    const question = document.createElement('dialog')
    document.body.append(question, guide)
    const closeGuide = showModal(guide)
    let closeQuestion
    const pause = vi.fn(event => {
      event.preventDefault()
      closeQuestion = showModal(question)
    })
    guide.addEventListener('cancel', pause)
    question.addEventListener('cancel', () => closeQuestion())
    try {
      expect(handler({ canGoBack: true })).toBe('modal')
      expect(question.open).toBe(true)
      expect(handler({ canGoBack: true })).toBe('modal')
      expect(question.open).toBe(false)
      expect(guide.open).toBe(true)
      expect(pause).toHaveBeenCalledOnce()
      expect(back).not.toHaveBeenCalled()
      expect(App.exitApp).not.toHaveBeenCalled()
      closeGuide()
      expect(handler({ canGoBack: true })).toBe('history')
      expect(back).toHaveBeenCalledOnce()
    } finally {
      if (question.open) closeQuestion()
      if (guide.open) closeGuide()
      guide.remove()
      question.remove()
      await stop()
    }
  })

  it('keeps native Back navigating history on a detail page', async () => {
    history.replaceState({ key: 'detail' }, '', '#/plan/r/one')
    const stop = await initBackButton()
    const handler = App.addListener.mock.calls[0][1]
    expect(handler({ canGoBack: true })).toBe('history')
    expect(back).toHaveBeenCalledOnce()
    expect(ui.toast).not.toHaveBeenCalled()
    expect(App.exitApp).not.toHaveBeenCalled()
    await stop()
  })
})
