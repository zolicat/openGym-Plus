import { readFood } from './NutritionData.js'
import { CATEGORIES, REHAB_REGIONS, allMoves, validStep } from './RehabData.js'

export const MAX_BYTES = 512 * 1024
const types = ['foods', 'moves', 'plans']
const text = (v, limit) => typeof v === 'string' && v.trim().length > 0 && v.length <= limit
const validId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,79}$/i.test(id) && !(id in Object.prototype)
const assert = (ok, message) => { if (!ok) throw new Error(message) }
const plain = o => o && typeof o === 'object' && !Array.isArray(o)

function normalize(kind, id, item, moves) {
  assert(validId(id) && !/^(usda-|ex-)/i.test(id), '标识无效或与内置资料冲突')
  assert(text(item.name, 60), '名称无效')
  const name = item.name.trim()
  if (kind === 'foods') {
    const food = readFood(item, false)
    assert(food && ['kcal', 'protein', 'carbs', 'fat'].every(k => typeof item[k] === 'number'), '请检查每 100 克的热量与营养素')
    return food
  }
  if (kind === 'moves') {
    const category = item.category ?? 'other'
    assert(typeof item.region === 'string' && Object.hasOwn(REHAB_REGIONS, item.region) &&
      typeof category === 'string' && Object.hasOwn(CATEGORIES, category) && text(item.instructions, 1000), '动作部位、分类或说明无效')
    return { id, name, region: item.region, instructions: item.instructions.trim(), category }
  }
  assert(Array.isArray(item.steps) && item.steps.length && item.steps.length <= 40, '每个计划需包含 1 至 40 个动作')
  const steps = item.steps.map(s => {
    assert(plain(s) && [s.sets, s.reps, s.seconds, s.rest].every(Number.isInteger) && validStep(s, moves), '计划中的动作不存在或训练参数无效')
    return { moveId: s.moveId, sets: s.sets, reps: s.reps, seconds: s.seconds, rest: s.rest }
  })
  return { id, name, steps }
}

// Only validated declarative records enter the profile. A pack cannot replace a journal or execute code.
export function previewPack(pack, data) {
  assert(plain(pack) && pack.format === 'openGym-wellness/1' && text(pack.name, 60), '请选择 openGym 健康资料包（第 1 版）')
  assert(Object.keys(pack).every(k => [...types, 'format', 'name'].includes(k)), '资料包含有不支持的字段')
  const additions = { foods: [], moves: [], plans: [] }
  const moves = new Set(allMoves(data).map(m => m.id))
  let count = 0, skipped = 0
  for (const kind of types) {
    const items = pack[kind] ?? []
    assert(Array.isArray(items) && items.length + count <= 500, '资料包格式有误或超过 500 项')
    const seen = new Set()
    for (const item of items) {
      assert(plain(item) && !seen.has(item.id), '存在重复或错误的条目')
      seen.add(item.id)
      const id = item.id
      const record = normalize(kind, id, item, moves)
      if (Object.hasOwn(data[kind], id)) {
        const existing = normalize(kind, id, data[kind][id], moves)
        assert(JSON.stringify(existing) === JSON.stringify(record), '标识冲突，请先修改资料包中的标识。冲突项为「' + record.name + '」')
        skipped++
      } else additions[kind].push({ ...record, id })
      if (kind === 'moves') moves.add(id)
      count++
    }
  }
  assert(count, '资料包为空')
  return { name: pack.name, additions, skipped, count: count - skipped }
}
export function importPack(pack, data) {
  const { additions } = previewPack(pack, data)
  for (const kind of types) for (const item of additions[kind]) data[kind][item.id] = item
}

export function exportPack(data) {
  const pack = { format: 'openGym-wellness/1', name: '我的健康资料' }
  const moves = new Set(allMoves(data).map(m => m.id))
  for (const kind of types) pack[kind] = Object.entries(data[kind]).map(([id, item]) => ({ ...normalize(kind, id, item, moves), id }))
  previewPack(pack, { foods: {}, moves: {}, plans: {} })
  let json = JSON.stringify(pack, null, 2)
  if (new Blob([json]).size <= MAX_BYTES) return json
  json = JSON.stringify(pack)
  assert(new Blob([json]).size <= MAX_BYTES, '资料过多，请使用完整档案备份')
  return json
}
