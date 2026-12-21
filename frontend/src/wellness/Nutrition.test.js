import { describe, expect, it } from 'vitest'
import { findFoods, loggedCalories, mealEntry, nutritionTotals, nutritionWeek, parseQuantity, readFood, repeatMeal } from './NutritionData.js'
import { USDA } from './NutritionFoods.js'

const date = '2026-01-02'
const apple = { id: 'custom', name: '青苹果', kcal: 50, protein: 0.4, carbs: 14, fat: 0.2 }

describe('Nutrition', () => {
  it('distinguishes missing intake from zero and rounds home and weekly calories like the daily panel', () => {
    expect(loggedCalories(undefined, date)).toBeNull()
    const meals = { other: { date: '2026-01-01', kcal: 300, grams: 100 } }
    expect(loggedCalories(meals, date)).toBeNull()
    for (const kcal of [0, 0.1, 124.58]) {
      meals.today = { ...apple, date, grams: 120, kcal }
      expect(loggedCalories(meals, date)).toBe(Math.round(nutritionTotals({ meals }, date).kcal))
      expect(loggedCalories(meals, date)).toBe(Math.round(nutritionWeek({ meals }, date).days.at(-1).kcal))
    }
  })

  it('contains uniquely identifiable food records in grams per 100 g', () => {
    expect(USDA).toHaveLength(461)
    expect(new Set(USDA.map(f => f.id)).size).toBe(USDA.length)
    for (const food of USDA) {
      expect(readFood(food)).not.toBeNull()
      expect(food.name).toMatch(/[\u4e00-\u9fff]/)
      expect(food.english).toMatch(/[A-Za-z]/)
    }
    expect(findFoods({}, USDA, '米饭')).toContainEqual(expect.objectContaining({ kcal: 130, id: 'usda-168878' }))
    expect(findFoods({}, USDA, 'white RICE')[0].id).toBe('usda-168878')
    expect(findFoods({}, USDA, '西红柿').length).toBeGreaterThan(0)
  })

  it('captures historical nutrition independently of later label corrections', () => {
    const copy = { ...apple }
    const meals = { a: mealEntry(date, 'lunch', copy, 125), b: mealEntry('2026-01-01', 'lunch', apple, 150) }
    const data = { meals, water: { [date]: 350 } }
    copy.kcal = 60
    expect(nutritionTotals(data, date)).toEqual({ kcal: 62.5, protein: 0.5, carbs: 17.5, fat: 0.25, water: 350 })
    meals.a = mealEntry(date, 'snack', copy, 50)
    expect(nutritionTotals(data, date).kcal).toBe(30)
    delete meals.a
    expect(nutritionTotals(data, date).kcal).toBe(0)
  })

  it('copies only the previous calendar day and refuses a second copy', () => {
    const meals = {
      source: mealEntry('2024-02-29', 'dinner', apple, 100),
      older: mealEntry('2024-02-28', 'dinner', apple, 200),
      breakfast: mealEntry('2024-02-29', 'breakfast', apple, 300),
    }
    let i = 0
    const repeat = () => repeatMeal(meals, '2024-03-01', 'dinner', () => 'item' + ++i)
    repeat()
    repeat()
    expect(i).toBe(1)
    expect(meals.item1).toEqual({ ...meals.source, date: '2024-03-01' })
    meals.item1.grams = 60
    expect(meals.source.grams).toBe(100)
  })

  it('ranks exact labels, base names and staples before loosely related foods', () => {
    const eggs = findFoods({}, USDA, '鸡蛋')
    expect(eggs[0].name).toBe('鸡蛋（生）')
    expect(eggs[1].name).toBe('水煮鸡蛋')
    expect(findFoods({ foods: { custom: { ...apple, name: '鸡蛋' } } }, USDA, '鸡蛋')[0].id).toBe('custom')
    expect(findFoods({}, USDA, '米饭')[0].name).toBe('白米饭（熟）')
  })

  it('keeps the seven-day window date-based and excludes days without meals', () => {
    const meals = {
      a: mealEntry('2025-12-26', 'lunch', apple, 100),
      b: mealEntry('2025-12-27', 'lunch', apple, 150),
      c: mealEntry(date, 'lunch', apple, 50),
      d: mealEntry(date, 'dinner', apple, 100),
    }
    const week = nutritionWeek({ meals }, date)
    expect(week.days[0].date).toBe('2025-12-27')
    expect(week.count).toBe(2)
    expect(week.average).toBe(75)
    expect(nutritionWeek({}, date).average).toBeNull()
  })

  it('searches custom foods and ranks recently used first', () => {
    const data = { foods: { custom: apple }, meals: { a: mealEntry(date, 'snack', apple, 50) } }
    expect(findFoods(data, USDA, '')[0]).toEqual(apple)
    expect(findFoods(data, USDA, '苹果', true)).toEqual([apple])
    expect(findFoods(data, USDA, '', true)).toHaveLength(1)
    delete data.foods.custom
    expect(findFoods(data, USDA, '')).not.toContainEqual(apple)
  })

  it('handles kJ conversion, required fields, boundaries and invalid amounts', () => {
    expect(readFood({ ...apple, kcal: '418.4' }, true).kcal).toBe(100)
    expect(readFood({ ...apple, carbs: '' })).toBeNull()
    expect(readFood({ ...apple, protein: 101 })).toBeNull()
    for (const n of ['1e3', -1, 'Infinity', '', '0', '. ', 101]) expect(parseQuantity(n, 100)).toBeNull()
    expect(parseQuantity('0', 100, true)).toBe(0)
    expect(parseQuantity('99.5', 100)).toBe(99.5)
  })
})
