import { expect, it } from 'vitest'
import { WELLNESS_FIELDS } from '../lib/wellness-fields.js'
import { mergeStates, stampChange } from '../lib/sync-merge.ts'
import { stateJson } from '../lib/state-json.js'
import { changeJournal, readJournal, readRecovery, recentReadings, offsetDay } from './journal.js'
import { previewPack, importPack, exportPack, MAX_BYTES } from './packs.js'
import sample from './example.json'

const edit = (S, mutate, now) => {
  const next = structuredClone(S)
  changeJournal(next, mutate)
  next._ts = stampChange(S, next, now)
  return next
}
it('merges independent device records and keeps a deletion even when another entry changed later', () => {
  const profile = { workouts: [], unit: 'kg', _ts: 10 }
  const start = edit(profile, d => { d.meals.old = { grams: 100 } }, 20)
  const a = edit(start, d => { d.meals.a = { grams: 40 }; delete d.meals.old }, 30)
  const b = edit(start, d => { d.meals.b = { grams: 60 }; d.goals = { water: 1000 } }, 40)
  for (const merged of [mergeStates(a, b), mergeStates(b, a)]) {
    expect(merged.fitMeals).toEqual({ a: { grams: 40 }, b: { grams: 60 } })
    expect(merged.fitGoals).toEqual({ water: 1000 })
    expect(stateJson(merged)).toEqual(JSON.stringify(merged))
  }
})
it('serialises a cached journal with no loss across all fields', () => {
  const S = { workouts: [] }
  for (const field of WELLNESS_FIELDS) S[field] = { keep: 1 }
  expect(stateJson(S)).toBe(JSON.stringify(S))
  const next = { ...S, fitMeals: { today: 2 } }
  expect(stateJson(next)).toBe(JSON.stringify(next))
  expect(stateJson(S)).toBe(JSON.stringify(S))
})
it('retains real zeroes, handles leap days and separates joints in the chart', () => {
  expect(readRecovery({ pain: '0', note: '   ' })).toEqual({ pain: 0 })
  expect(() => readRecovery({})).toThrow()
  expect(() => readRecovery({ rom: -3 })).toThrow()
  expect(() => readRecovery({ pain: 10.4 })).toThrow()
  expect(offsetDay('2024-03-01', -1)).toBe('2024-02-29')
  const data = { recovery: { '2024-02-29': { region: 'knee', pain: 0 } } }
  expect(recentReadings(data, '2024-03-01', 'pain', 'knee')[5].value).toBe(0)
  expect(recentReadings(data, '2024-03-01', 'pain', 'wrist')[5].value).toBeNull()
})
it('previews and imports custom content once, exports only reusable records', () => {
  const data = readJournal({ fitMeals: { one: { note: 'private' } }, fitRecovery: { one: { pain: 2 } } })
  expect(previewPack(sample, data).count).toBe(3)
  expect(data.plans).toEqual({})
  importPack(sample, data)
  expect(previewPack(sample, data).skipped).toBe(3)
  const copy = JSON.parse(exportPack(data))
  expect(Object.keys(copy).sort()).toEqual(['foods', 'format', 'moves', 'name', 'plans'])
  expect(previewPack(copy, readJournal({})).count).toBe(3)
  data.moves['move-awareness'].name = '不同'
  expect(() => importPack(sample, data)).toThrow(/冲突/)
})
it('round-trips a valid compact pack even when indentation would exceed the size limit', () => {
  const plan = sample.plans[0]
  const pack = { ...sample, plans: Array.from({ length: 110 }, (_, i) => ({
    ...plan, id: 'plan-' + i, steps: Array(40).fill(plan.steps[0]),
  })) }
  expect(new Blob([JSON.stringify(pack)]).size).toBeLessThan(MAX_BYTES)
  expect(new Blob([JSON.stringify(pack, null, 2)]).size).toBeGreaterThan(MAX_BYTES)
  const data = readJournal({})
  importPack(pack, data)
  const json = exportPack(data)
  expect(new Blob([json]).size).toBeLessThanOrEqual(MAX_BYTES)
  const saved = JSON.parse(json)
  expect(saved.plans).toEqual(pack.plans)
  expect(previewPack(saved, data).skipped).toBe(112)
})

it.each([
  p => { p.foods[0].id = '__proto__' },
  p => { p.foods[0].id = 'constructor' },
  p => { p.foods[0].protein = 101 },
  p => { p.foods[0].id = 'usda-33' },
  p => { p.moves[0].region = 'no' },
  p => { p.plans[0].steps[0].moveId = 'missing' },
  p => { p.plans[0].steps[0].rest = 601 },
  p => { p.script = 'not accepted' },
  p => { p.moves = Array(501).fill(p.moves[0]) },
])('rejects invalid content without partial imports (%#)', mutate => {
  const pack = structuredClone(sample)
  mutate(pack)
  const data = readJournal({})
  expect(() => importPack(pack, data)).toThrow()
  expect(data).toEqual(readJournal({}))
})
