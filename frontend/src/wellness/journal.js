import { WELLNESS } from '../lib/wellness-fields.js'

const fields = Object.entries(WELLNESS)
const map = v => v && typeof v === 'object' && !Array.isArray(v)
export function readJournal(S) {
  return Object.fromEntries(fields.map(([key, field]) => [key, map(S[field]) ? S[field] : {}]))
}

// Access the store's copy-on-read draft only when a specific journal is edited.
export function changeJournal(S, mutate) {
  const draft = {}
  for (const [key, field] of fields) {
    Object.defineProperty(draft, key, {
      enumerable: true,
      get() {
        if (!map(S[field])) S[field] = {}
        return S[field]
      },
      set(next) { S[field] = next },
    })
  }
  mutate(draft)
}

export function offsetDay(day, n) {
  const d = new Date(day + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const journalMetrics = {
  fatigue: ['疲劳程度', 10, '分'],
  pain: ['疼痛程度', 10, '分'],
  rom: ['活动角度', 360, '°'],
  sleep: ['睡眠时长', 24, '小时'],
  pulse: ['静息心率', 300, '次/分'],
}
export function readRecovery(input) {
  const result = {}
  for (const [key, [title, max]] of Object.entries(journalMetrics)) {
    const v = String(input[key] ?? '').trim()
    if (!v) continue
    if (!/^\d+(\.\d{1,2})?$/.test(v) || Number(v) > max || (key === 'pulse' && !Number(v))) {
      throw new Error(title + '超出记录范围，请检查输入')
    }
    result[key] = Number(v)
  }
  if (input.note?.trim()) result.note = input.note.trim().slice(0, 500)
  if (!Object.keys(result).length) throw new Error('请至少填写一项')
  if (input.region) result.region = input.region
  return result
}
export function recentReadings(data, date, metric, region) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = offsetDay(date, i - 6)
    const entry = data.recovery[day]
    const same = !['pain', 'rom'].includes(metric) || entry?.region === region
    return { day, value: same ? entry?.[metric] ?? null : null }
  })
}
