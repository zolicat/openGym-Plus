// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { api } from '../lib/api.js'
import { localExtras } from '../lib/sync-merge.ts'
import { WELLNESS_FIELDS } from '../lib/wellness-fields.js'
import { confirmBackupImport } from '../components/backup-restore.js'
import { menuSheet } from '../sheets.jsx'
import { DEF, hasData, useStore } from './useStore.js'

vi.mock('../lib/api.js', () => ({ api: vi.fn(), setRemoteAuth: vi.fn() }))
vi.mock('./useUI.js', () => ({ useUI: { getState: () => ({ toast: vi.fn() }) } }))
vi.mock('../sheets.jsx', () => ({ menuSheet: vi.fn(), confirmSheet: vi.fn() }))

const state = () => useStore.getState()
const empty = () => JSON.parse(JSON.stringify(DEF))
const local = { fitFoods: { manual: { name: '米饭' } }, fitMeals: { lunch: { foodId: 'manual' } } }
const backup = () => ({ ...empty(), fitWater: { '2026-01-01': 500 } })

beforeEach(() => {
  localStorage.clear()
  api.mockReset()
  menuSheet.mockReset()
  useStore.setState({ S: { ...empty(), ...structuredClone(local), _ts: 50 }, user: null, ready: true })
})
afterEach(() => {
  localStorage.clear()
  useStore.setState({ S: empty(), user: null, ready: false })
})

it.each(WELLNESS_FIELDS)('recognizes %s alone as guest data to ask about before signing in', field => {
  const S = { [field]: { one: 1 } }
  expect(hasData(S)).toBe(true)
  expect(localExtras(S, {}).setup).toBe(1)
  expect(localExtras(S, S).setup).toBeUndefined()
  expect(hasData({ [field]: {} })).toBe(false)
})

it('offers to merge device-only journal data even with no workout differences', async () => {
  await confirmBackupImport({ files: [], state: backup() })
  const menu = menuSheet.mock.calls[0][0]
  expect(menu.subtitle).toContain('2 项')
  await menu.items.find(item => item.icon === 'merge').onClick()
  expect(state().S).toMatchObject({ ...local, fitWater: backup().fitWater })
  expect(api).not.toHaveBeenCalled()
  expect(await state().importConflict(state().S)).toBeNull()
})

it('an explicit replacement still removes entries outside the backup', async () => {
  await confirmBackupImport({ files: [], state: backup() })
  await menuSheet.mock.calls[0][0].items.find(item => item.icon === 'trash').onClick()
  expect(state().S.fitMeals?.lunch).toBeUndefined()
})

it('explains that same-key edits will use the backup values even when merging', async () => {
  const day = '2026-01-01'
  const current = { ...empty(), fitMeals: { lunch: { grams: 200, meal: 'lunch' } },
    fitWater: { [day]: 1000 }, fitRecovery: { [day]: { sleep: 8 } } }
  useStore.setState({ S: current })
  const old = { ...empty(), fitMeals: { lunch: { grams: 100, meal: 'lunch' } },
    fitWater: { [day]: 500 }, fitRecovery: { [day]: { sleep: 6 } } }
  await confirmBackupImport({ files: [], state: old })
  const menu = menuSheet.mock.calls[0][0]
  expect(menu.subtitle).toContain('3 项健康记录的内容不同')
  expect(menu.subtitle).toContain('替换或合并都会采用备份中的值')
  expect(menu.subtitle).not.toContain('缺少')
  await menu.items.find(item => item.icon === 'merge').onClick()
  expect(state().S).toMatchObject({ fitWater: old.fitWater, fitRecovery: old.fitRecovery, fitMeals: old.fitMeals })
  expect(await state().importConflict({ ...old, fitMeals: { lunch: { meal: 'lunch', grams: 100 } } })).toBeNull()
})

it('counts each differing key once across the server and the pending local copy', async () => {
  const day = '2026-01-01'
  useStore.setState({ user: { id: 'test' } })
  localStorage.setItem('gym_sync', JSON.stringify({ rev: 2, ts: 50 }))
  state().update(S => { S.fitWater = { [day]: 750 } })
  api.mockResolvedValueOnce({ state: { ...empty(), ...local, fitWater: { [day]: 1000 } }, rev: 3 })
  await confirmBackupImport({ files: [], state: backup() })
  const menu = menuSheet.mock.calls[0][0]
  expect(menu.subtitle).toContain('备份缺少 2 项')
  expect(menu.subtitle).toContain('1 项健康记录的内容不同')
  await menu.items.find(item => item.icon === 'xmark').onClick()
  expect(state().S.fitWater[day]).toBe(750)
})

it('protects journals when the server is unreachable or has no copy yet', async () => {
  useStore.setState({ user: { id: 'test' } })
  api.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ state: null, rev: 0 })
  expect(await state().importConflict(backup())).toMatchObject({ wellness: 2, device: true })
  const conflict = await state().importConflict(backup())
  expect(conflict).toMatchObject({ wellness: 2, device: true, rev: 0 })
  api.mockResolvedValue({ rev: 1, ok: true })
  state().importBackup(backup(), { mergeWith: conflict })
  await state().pushState()
  expect(state().S).toMatchObject({ ...local, fitWater: backup().fitWater })
})

it('deduplicates shared ids and merges unsent local and server-only entries', async () => {
  useStore.setState({ user: { id: 'test' } })
  localStorage.setItem('gym_sync', JSON.stringify({ rev: 2, ts: 50 }))
  state().update(S => { S.fitMeals.snack = { foodId: 'manual' } })
  const server = { ...empty(), ...local, fitRecovery: { '2026-01-01': { sleep: 8 } }, _ts: 100 }
  api.mockResolvedValueOnce({ state: server, rev: 3 }).mockResolvedValue({ ok: true, rev: 4 })
  const conflict = await state().importConflict(backup())
  expect(conflict).toMatchObject({ wellness: 4, local: true, workouts: 0 })
  state().importBackup(backup(), { mergeWith: conflict })
  await state().pushState()
  const writes = api.mock.calls.filter(([, options]) => options?.method === 'PUT')
  const pushed = JSON.parse(writes.at(-1)[1].body)
  expect(pushed).toMatchObject({ baseRev: 3, state: {
    ...local, fitMeals: { ...local.fitMeals, snack: { foodId: 'manual' } },
    fitWater: backup().fitWater, fitRecovery: server.fitRecovery,
  } })
})

it('declining guest data keeps new meals written after sign-in without uploading guest food', async () => {
  state().setUser({ id: 'test' }, { adopt: { alwaysAsk: true } })
  state().update(S => { S.fitMeals.dinner = { foodId: 'usda-168878' } })
  const server = { state: { ...empty(), _ts: 80 }, rev: 2 }
  api.mockResolvedValueOnce(server).mockResolvedValueOnce(server).mockResolvedValue({ ok: true, rev: 3 })
  const ask = vi.fn().mockResolvedValue(false)
  await state().adoptProfile(ask)
  expect(ask).toHaveBeenCalledWith(expect.objectContaining({ setup: 2 }))
  expect(state().S.fitMeals).toEqual({ dinner: { foodId: 'usda-168878' } })
  expect(state().S.fitFoods?.manual).toBeUndefined()
})
