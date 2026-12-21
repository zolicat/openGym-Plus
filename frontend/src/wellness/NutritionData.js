import { offsetDay } from './journal.js'

export const MEALS = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' }
export const NUTRIENTS = { kcal: '热量', protein: '蛋白质', carbs: '碳水', fat: '脂肪' }
export const UNITS = { kcal: '千卡', protein: '克', carbs: '克', fat: '克', water: '毫升' }
export const GOAL_LIMITS = { kcal: 20000, protein: 5000, carbs: 5000, fat: 5000, water: 20000 }

export const roundNutrient = value => Math.round(value * 100) / 100

// A logged zero is different from a day with no entries.
export function loggedCalories(meals, date) {
  let kcal = null
  for (const entry of Object.values(meals ?? {})) {
    if (entry.date === date) kcal = (kcal ?? 0) + entry.kcal * entry.grams / 100
  }
  return kcal === null ? null : Math.round(roundNutrient(kcal))
}

export function nutritionTotals(data, date) {
  const day = { kcal: 0, protein: 0, carbs: 0, fat: 0, water: data.water?.[date] || 0 }
  for (const entry of Object.values(data.meals || {})) {
    if (entry.date !== date) continue
    for (const key of Object.keys(NUTRIENTS)) day[key] += entry[key] * entry.grams / 100
  }
  for (const key of Object.keys(NUTRIENTS)) day[key] = roundNutrient(day[key])
  return day
}

export function mealEntry(date, meal, food, grams) {
  const { name, kcal, protein, carbs, fat } = food
  return { date, meal, foodId: food.id, grams, name, kcal, protein, carbs, fat }
}

export function repeatMeal(meals, date, meal, newId) {
  const yesterday = offsetDay(date, -1)
  const records = Object.values(meals)
  if (records.some(item => item.date === date && item.meal === meal)) return
  for (const item of records) {
    if (item.date === yesterday && item.meal === meal) {
      meals[newId()] = mealEntry(date, meal, { ...item, id: item.foodId }, item.grams)
    }
  }
}

export function nutritionWeek(data, date) {
  const end = new Date(date + 'T00:00:00Z')
  const days = Array.from({ length: 7 }, (_, index) => ({
    date: new Date(+end - (6 - index) * 86400000).toISOString().slice(0, 10),
    kcal: 0, logged: false,
  }))
  const byDate = new Map(days.map(day => [day.date, day]))
  const entries = []
  const previousMeals = new Set()
  const yesterday = days[5].date
  const meals = data.meals || {}
  for (const id in meals) {
    if (!Object.hasOwn(meals, id)) continue
    const entry = meals[id]
    const day = byDate.get(entry.date)
    if (!day) continue
    if (entry.date === date) entries.push([id, entry])
    if (entry.date === yesterday) previousMeals.add(entry.meal)
    day.kcal += entry.kcal * entry.grams / 100
    day.logged = true
  }
  for (const day of days) day.kcal = roundNutrient(day.kcal)
  const count = days.filter(day => day.logged).length
  const average = count ? Math.round(days.reduce((sum, day) => sum + day.kcal, 0) / count) : null
  return { days, count, average, entries, previousMeals }
}

const common = [168878, 173424, 171477, 171265, 173944, 172475, 169967, 175168, 169705]
const normalize = text => text.toLowerCase().replace(/\s/g, '').replaceAll('西红柿', '番茄')
  .replaceAll('马铃薯', '土豆').replaceAll('洋芋', '土豆').replaceAll('地瓜', '红薯')
  .replaceAll('鲑鱼', '三文鱼').replaceAll('酪梨', '牛油果').replaceAll('鸡子', '鸡蛋')

export function findFoods(data, database, query, customOnly = false) {
  const custom = Object.entries(data.foods || {}).map(([id, food]) => ({ ...food, id })).reverse()
  const foods = customOnly ? custom : [...custom, ...database]
  const needle = normalize(query)
  if (needle) {
    const matches = []
    for (const food of foods) {
      const labels = [normalize(food.name), normalize(food.english || ''), food.id.toLowerCase()]
      if (!labels.some(label => label.includes(needle))) continue
      const exact = labels.includes(needle)
      const base = labels.some(label => label.split(/[（(]/, 1)[0] === needle)
      const popular = food.id.startsWith('usda-') && common.includes(Number(food.id.slice(5)))
      const rank = (exact ? 0 : base ? 2 : 4) + (popular ? 0 : 1)
      matches.push({ food, rank })
    }
    return matches.sort((a, b) => a.rank - b.rank || a.food.name.length - b.food.name.length).map(m => m.food)
  }
  if (customOnly) return foods
  const byId = new Map(foods.map(f => [f.id, f]))
  const recentlyUsed = Object.values(data.meals || {}).reverse()
    .sort((a, b) => b.date.localeCompare(a.date)).map(e => e.foodId)
  const ids = new Set([...recentlyUsed, ...custom.map(f => f.id), ...common.map(id => 'usda-' + id)])
  return Array.from(ids, id => byId.get(id)).filter(Boolean)
}

export function parseQuantity(value, max, allowZero = false) {
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(String(value).trim())) return null
  const n = Number(value)
  return (allowZero ? n >= 0 : n > 0) && n <= max ? n : null
}

export function readFood(form, kj) {
  const name = String(form.name ?? '').trim()
  if (!name || name.length > 60) return null
  const food = { name }
  for (const key of Object.keys(NUTRIENTS)) {
    const n = parseQuantity(form[key], key === 'kcal' ? kj ? 4184 : 1000 : 100, true)
    if (n === null) return null
    food[key] = kj && key === 'kcal' ? Math.round(n / 4.184 * 100) / 100 : n
  }
  return food
}
