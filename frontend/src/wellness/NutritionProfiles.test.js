import { expect, it } from 'vitest'
import { USDA } from './NutritionFoods.js'
import { GROUPS, LEVELS, FOOD_GUIDANCE } from './NutritionGroups.js'
import { GI, giLabel, giBand } from './NutritionGI.js'
import { MEASURES, MICROS } from './NutritionMicros.js'

it('maps every and only built-in food to a category, priority, rationale and measured values', () => {
  const ids = USDA.map(food => food.id).sort()
  expect(Object.keys(FOOD_GUIDANCE).sort()).toEqual(ids)
  expect(Object.keys(MICROS).sort()).toEqual(ids)
  expect(new Set(MEASURES.map(row => row[0])).size).toBe(27)
  for (const id of ids) {
    const { group, level, reason } = FOOD_GUIDANCE[id]
    expect(GROUPS[group]).toBeTruthy()
    expect(LEVELS[level]).toBeTruthy()
    expect(reason.length).toBeGreaterThan(8)
    expect(MICROS[id]).toHaveLength(MEASURES.length)
    expect(MICROS[id].every(v => v === null || (Number.isFinite(v) && v >= 0))).toBe(true)
  }
})

it('compares study samples by Chinese GI bands, separating missing, inapplicable and band-only entries', () => {
  const label = name => {
    const food = USDA.find(f => f.name === name)
    return giLabel(food, FOOD_GUIDANCE[food.id].group)
  }
  expect([55, 55.1, 70, 71].map(giBand)).toEqual(['低', '中', '中', '高'])
  expect(label('水煮鸡蛋')).toBe('不适用')
  expect(label('鸡胸肉（烤，去皮）')).toBe('不适用')
  expect(label('苹果')).toBe('36 · 低')
  expect(label('西兰花（熟）')).toBe('低 GI')
  expect(label('白米饭（熟）')).toBe('73 · 高')
  expect(label('大米（生）')).toBe('暂无匹配数据')
  expect(label('即食燕麦（加水冲调）')).toBe('79 · 高')
  expect(label('燕麦粥（熟）')).toBe('55 · 低')
  for (const [id, sample] of Object.entries(GI)) {
    expect(FOOD_GUIDANCE[id]).toBeDefined()
    expect(sample.source).toBeTruthy()
    expect(sample.sample).toBeTruthy()
    expect(['低', '中', '高']).toContain(sample.band)
    expect(sample.value === null || sample.value > 0).toBe(true)
  }
})

it('separates whole foods by processing and distinguishes nuts from seeds', () => {
  const names = group => USDA.filter(food => FOOD_GUIDANCE[food.id].group === group).map(food => food.name)
  expect(names('whole')).toHaveLength(16)
  expect(names('whole')).toEqual(expect.arrayContaining([
    '糙米饭（熟）', '全麦意面（熟）', '全麦面包', '玉米粉', '燕麦粥（熟）', '藜麦（生）',
  ]))
  expect(names('grain')).toEqual(expect.arrayContaining([
    '大麦（熟）', '燕麦麸（熟）', '甜玉米（熟）', '白米饭（熟）', '黑麦面包',
  ]))
  expect(names('nuts')).toHaveLength(14)
  expect(names('nuts')).toEqual(expect.arrayContaining(['核桃', '烤花生（无盐）', '花生酱', '杏仁酱']))
  expect(names('seeds').sort()).toEqual(['亚麻籽', '火麻仁', '芝麻', '奇亚籽', '南瓜籽', '葵花籽', '芝麻酱'].sort())
})
