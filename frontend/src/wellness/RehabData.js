import library from './RehabLibrary.json'
import { MUSCLES } from './MuscleGroups.js'

export const REHAB_REGIONS = {
  neck: '颈部', shoulder: '肩部', chest: '胸部', back: '背部', arm: '手臂',
  elbow: '肘部', wrist: '手腕', hand: '手部', core: '腹部与核心', pelvic: '骨盆',
  hip: '髋部', thigh: '大腿', knee: '膝部', calf: '小腿', ankle: '足踝',
}
export const CATEGORIES = { mobility: '活动度', stretch: '拉伸', strength: '力量', other: '其他' }
// The source starts with 34 knee entries. Interleave regions once to make the first page representative.
const byRegion = Object.keys(REHAB_REGIONS).map(id => library.moves.filter(move => move.region === id))
const catalog = Array.from({ length: Math.max(...byRegion.map(group => group.length)) },
  (_, index) => byRegion.map(group => group[index]).filter(Boolean)).flat()
export const allMoves = data => [...Object.values(data.moves ?? {}), ...catalog]
export const sessionsOn = (data, date) => Object.values(data.sessions ?? {}).filter(s => s.date === date)
export const rehabCount = (data, date) => sessionsOn(data, date).length
export const totalSets = plan => plan.steps.reduce((total, step) => total + Number(step.sets), 0)
export const defaultStep = moveId => ({ moveId, sets: 1, reps: 1, seconds: 0, rest: 0 })

const namesByMove = new Map()
for (const { name, rehab = [] } of Object.values(MUSCLES)) {
  for (const id of rehab) namesByMove.set(id, [...(namesByMove.get(id) ?? []), name])
}

function searchWords(move) {
  return [move.name, REHAB_REGIONS[move.region], ...(move.also ?? []).map(id => REHAB_REGIONS[id]),
    CATEGORIES[move.category], ...(namesByMove.get(move.id) ?? [])].join(' ').toLowerCase()
}

const searchIndex = new Map(catalog.map(move => [move.id, searchWords(move)]))

export function matchesMove(move, region, category, query) {
  if (region && move.region !== region && !move.also?.includes(region)) return false
  if (category === 'custom' ? move.id.startsWith('ex-') : category && (move.category || 'other') !== category) return false
  if (!query) return true
  return (searchIndex.get(move.id) ?? searchWords(move)).includes(query.trim().toLowerCase())
}

export function regionMoves(data, region) {
  return allMoves(data).filter(move => matchesMove(move, region, '', '')).map(({ id, name }) => ({ id, name }))
}

export const ranges = { sets: [1, 20, '组数'], reps: [1, 100, '每组次数'], seconds: [0, 3600, '每次秒数'], rest: [0, 600, '休息秒数'] }

export function validStep(step, moves) {
  return moves.has(step.moveId) && Object.entries(ranges).every(([key, [min, max]]) =>
    step[key] !== '' && Number.isInteger(Number(step[key])) && step[key] >= min && step[key] <= max)
}

export function startClock(now) {
  return { index: 0, set: 1, rep: 1, completed: 0, phase: 'work', elapsed: 0, duration: 0, last: now, paused: false }
}

function advance(state, plan, skip) {
  const step = plan.steps[state.index]
  const next = { ...state, elapsed: 0, phase: 'work' }
  if (state.phase === 'rest') return next
  if (!skip && state.rep < step.reps) return { ...next, rep: state.rep + 1 }
  next.rep = 1
  if (!skip) next.completed++
  if (state.set < step.sets) {
    next.set++
    if (!skip && step.rest > 0) next.phase = 'rest'
    return next
  }
  if (state.index + 1 === plan.steps.length) return { ...next, paused: true, phase: 'done' }
  // Switching movements needs time to get into position, so wait for explicit resumption.
  return { ...next, set: 1, index: state.index + 1, paused: true }
}

export function phaseSeconds(state, plan) {
  const step = plan.steps[state.index]
  return state.phase === 'rest' ? step.rest : step.seconds
}

// A monotonic clock avoids wall-time changes. Never count an inactive tab as completed exercise.
export function tickClock(state, plan, event, now) {
  if (state.phase === 'done') return state
  if (event === 'resume') return { ...state, paused: false, last: now }
  // Settle the last partial UI interval before stopping, even if the timer just expired.
  if (event === 'finish' || event === 'pause') {
    const settled = tickClock(state, plan, 'tick', now)
    return { ...settled, paused: true, phase: event === 'finish' ? 'done' : settled.phase }
  }
  if (state.paused) return event === 'skip' ? advance(state, plan, true) : state
  const delta = Math.max(0, now - state.last)
  if (delta > 5000) return { ...state, paused: true, last: now }
  const next = { ...state, last: now, elapsed: state.elapsed + delta, duration: state.duration + delta }

  if (event === 'skip') return advance(next, plan, true)
  const length = phaseSeconds(next, plan) * 1000
  if (!length) return event === 'complete' ? advance(next, plan, false) : next
  if (next.elapsed < length) return next
  const overflow = next.elapsed - length
  const result = advance(next, plan, false)
  if (result.paused) result.duration -= overflow
  else result.elapsed = Math.min(overflow, 500)
  return result
}

export function sessionRecord({ id, date, plan, clock, pain, note, at }) {
  if (clock.phase !== 'done' || !clock.completed) return null
  return { id, date, name: plan.name, completed: clock.completed, total: totalSets(plan),
    duration: Math.round(clock.duration / 1000), pain: pain === '' ? null : Number(pain), note: note.trim().slice(0, 300), at }
}

export function weekEnding(date) {
  const end = Date.parse(date + 'T00:00:00Z')
  return Array.from({ length: 7 }, (_, index) => new Date(end - (6 - index) * 86400000).toISOString().slice(0, 10))
}
