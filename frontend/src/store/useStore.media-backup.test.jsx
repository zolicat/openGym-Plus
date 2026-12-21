// @vitest-environment happy-dom

/* QA, v1.3.9: the phone's auto-backup is written when a workout is finished — before the finish
   screen offers to add its photos and videos, so the day's backup never had them. A change to a
   workout's media now writes it again, once for a batch picked together. */
import { afterEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  vi.stubEnv('VITE_MOBILE', '1')
  return { files: new Map(), writes: 0 }
})
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Data: 'DATA', Documents: 'DOCUMENTS', Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: {
    readFile: async ({ path, directory }) => {
      const k = directory + '/' + path
      if (!h.files.has(k)) throw new Error('File does not exist')
      return { data: h.files.get(k) }
    },
    writeFile: async ({ path, directory, data }) => {
      if (directory === 'DOCUMENTS') h.writes++
      h.files.set(directory + '/' + path, data)
      return { uri: 'file://' + path }
    },
    readdir: async () => ({ files: [] }),
    deleteFile: async () => {},
  },
}))
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: { cancel: async () => {}, checkPermissions: async () => ({ display: 'granted' }), requestPermissions: async () => ({ display: 'granted' }), schedule: async () => {} },
}))
vi.mock('@capacitor/app', () => ({ App: { addListener: () => ({ remove() {} }) } }))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'android', isNativePlatform: () => true }, registerPlugin: () => ({}) }))
vi.mock('./useUI.js', () => ({ useUI: { getState: () => ({ toast: () => {} }) } }))

import { DEF, useStore } from './useStore.js'
import { addWorkoutMedia, removeWorkoutMedia } from '../lib/workout-media.js'

const clone = v => JSON.parse(JSON.stringify(v))
const sleep = ms => new Promise(r => setTimeout(r, ms))
const W = { id: 'w1', d: '2026-09-27', start: 1, end: 2, entries: [] }
const ref = c => ({ kind: 'image', hash: c.repeat(64), mime: 'image/webp', size: 3, width: 8, height: 6, at: 1 })
const backups = () => [...h.files].filter(([k]) => k.startsWith('DOCUMENTS/')).map(([, v]) => JSON.parse(v))

afterEach(() => {
  vi.useRealTimers()
  localStorage.clear()
  h.files.clear()
  h.writes = 0
  useStore.setState({ S: clone(DEF), user: null, ready: false })
})

describe('mobile journal auto-backups', () => {
  const update = mut => useStore.getState().update(mut)
  const day = '2026-12-27'
  const start = extra => {
    vi.useFakeTimers()
    useStore.setState({ S: { ...clone(DEF), autoBackup: true, ...extra }, ready: true })
  }
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(2100)
    await vi.dynamicImportSettled()
  }

  it.each([
    ['fitMeals', n => ({ meal: 'lunch', date: day, grams: n * 50 })],
    ['fitWater', n => n * 250],
    ['fitRecovery', n => ({ sleep: n + 5 })],
    ['fitSessions', n => ({ date: day, sets: n })],
  ])('saves edits to %s without a workout', async (field, value) => {
    start({ [field]: { [day]: value(1) } })
    update(s => { s[field][day] = value(2) })
    await vi.advanceTimersByTimeAsync(1500)
    update(s => { s[field][day] = value(3) })
    await vi.advanceTimersByTimeAsync(1000)
    expect(h.writes).toBe(0)
    await settle()
    expect(h.writes).toBe(1)
    expect(backups()[0][field][day]).toEqual(value(3))
  })

  it('flushes a new entry once when the app backgrounds during the debounce', async () => {
    useStore.setState({ S: { ...clone(DEF), autoBackup: true }, ready: true })
    update(s => { s.fitWater = { [day]: 250 } })
    document.dispatchEvent(new Event('pause'))
    await vi.waitFor(() => expect(h.writes).toBe(1))
    expect(JSON.parse(h.files.get('DATA/opengym-state.json')).fitWater[day]).toBe(250)
    expect(backups()[0].fitWater[day]).toBe(250)
    document.dispatchEvent(new Event('pause'))
    await vi.dynamicImportSettled()
    expect(h.writes).toBe(1)
  })

  it('never writes the new profile from an old profile’s timer', async () => {
    start()
    update(s => { s.fitWater = { [day]: 250 } })
    useStore.setState({ user: { id: 'new' }, S: { ...clone(DEF), autoBackup: true, fitWater: { [day]: 500 } } })
    await settle()
    expect(h.writes).toBe(0)
  })

  it('does not replace the backup for reads or removals, after opting out, or in the tour', async () => {
    start({ fitWater: { [day]: 250, yesterday: 100 } })
    update(s => { s.fitWater.yesterday = 100 })
    update(s => { delete s.fitWater[day] })
    await settle()
    update(s => { s.fitWater[day] = 750 })
    update(s => { s.autoBackup = false })
    update(s => { s.fitWater[day] = 1000 })
    await settle()
    update(s => { s.autoBackup = true })
    useStore.getState().enterTourSandbox()
    try {
      update(s => { s.fitWater[day] = 2000 })
      await settle()
    } finally { useStore.getState().leaveTourSandbox() }
    expect(h.writes).toBe(0)
  })
})

describe('auto-backup and a workout\'s photos and videos', () => {
  it('a photo added after finishing is in the day\'s backup, one write for two picked together', async () => {
    useStore.setState({ S: { ...clone(DEF), autoBackup: true, workouts: [clone(W)] }, ready: true })
    useStore.getState().update(s => { addWorkoutMedia(s, W, ref('a')) })
    useStore.getState().update(s => { addWorkoutMedia(s, W, ref('b')) })
    await sleep(2300)
    const all = backups()
    expect(all).toHaveLength(1)
    expect(all[0].workouts[0].media.map(m => m.hash)).toEqual(['a'.repeat(64), 'b'.repeat(64)])

  })

  // Review of 771184c9: a removal wrote the day's backup over the copy that still had the photo.
  it('taking a photo off, or deleting the workout, leaves the day\'s backup as it was', async () => {
    useStore.setState({ S: { ...clone(DEF), autoBackup: true, workouts: [{ ...clone(W), media: [ref('a'), ref('b')] }] }, ready: true })
    useStore.getState().update(s => { removeWorkoutMedia(s, W, 'a'.repeat(64)) })
    useStore.getState().update(s => { s.workouts = [] })
    await sleep(2300)
    expect(backups()).toHaveLength(0)
  })

  it('nothing written for other changes, or with the setting off', async () => {
    useStore.setState({ S: { ...clone(DEF), autoBackup: true, workouts: [clone(W)] }, ready: true })
    useStore.getState().update(s => { s.restSec = 60 })
    useStore.setState({ S: { ...clone(DEF), autoBackup: false, workouts: [clone(W)] } })
    useStore.getState().update(s => { addWorkoutMedia(s, W, ref('a')) })
    await sleep(2300)
    expect(backups()).toHaveLength(0)
  })
})
