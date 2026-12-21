// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { freshState, restartedState, useStore } from '../store/useStore.js'
import { setWellnessBuild } from './build-caps.js'
import { chooseTheme, effectiveTheme } from './theme.js'

vi.mock('./api.js', () => ({ api: vi.fn(), setRemoteAuth: vi.fn() }))

afterEach(() => {
  setWellnessBuild(false)
  localStorage.clear()
})

describe('openGym+ appearance', () => {
  it('uses light for new and previously untouched profiles without writing their synced state', () => {
    const old = { theme: 'dark', edited: { restSec: 321 }, _ts: 321 }
    const before = structuredClone(old)
    expect(effectiveTheme(old)).toBe('dark')
    setWellnessBuild(true)
    expect(effectiveTheme(freshState())).toBe('light')
    expect(effectiveTheme(old)).toBe('light')
    expect(old).toEqual(before)
    expect(effectiveTheme({})).toBe('light')
  })

  it('preserves existing choices including dark explicitly chosen on an earlier build', () => {
    setWellnessBuild(true)
    expect(effectiveTheme({ theme: 'dark', edited: { theme: 123 } })).toBe('dark')
    expect(effectiveTheme({ theme: 'light' })).toBe('light')
    expect(effectiveTheme({ theme: 'system' })).toBe('system')
  })

  it('stores an explicit Dark even when raw dark never changed, scoped to this profile', () => {
    setWellnessBuild(true)
    useStore.setState({ S: freshState(), user: null })
    const select = value => useStore.getState().update(s => chooseTheme(s, value), false)
    const saved = () => JSON.parse(localStorage.getItem('gym_state_v1'))
    select('dark')
    expect(effectiveTheme(saved())).toBe('dark')
    expect(effectiveTheme(restartedState(saved()))).toBe('light')
    select('system')
    expect(effectiveTheme(saved())).toBe('system')
    select('light')
    expect(effectiveTheme(saved())).toBe('light')
    select('dark')
    expect(saved().edited.theme).toBeGreaterThan(0)
    expect(effectiveTheme(saved())).toBe('dark')
  })
})
