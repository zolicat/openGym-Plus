// @vitest-environment happy-dom
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GUIDE_KEY } from './NutritionGuides.js'
import Nutrition from './Nutrition.jsx'

let root, host, data
const date = '2026-01-02'

function Harness({ meals = {} }) {
  const [value, setValue] = useState({ meals, foods: {}, water: {}, goals: {} })
  data = value
  return <Nutrition date={date} data={value} update={change => {
    const next = structuredClone(value)
    change(next)
    setValue(next)
  }} />
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  act(() => root.render(<Harness />))
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  localStorage.removeItem(GUIDE_KEY)
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

function click(label) {
  const scope = host.querySelector('dialog') || host
  const button = [...scope.querySelectorAll('button')].find(node =>
    node.getAttribute('aria-label') === label || node.textContent.includes(label))
  expect(button, label).toBeTruthy()
  act(() => button.click())
}
function fill(input, value) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

it('only calibrates the energy scale when a goal exists and reflects the selected serving', () => {
  click('添加午餐')
  click('白米饭')
  click('150 克')
  const chosen = [...host.querySelectorAll('dialog button')].find(button => button.textContent === '150 克')
  expect(chosen.getAttribute('aria-pressed')).toBe('true')
  fill(host.querySelector('dialog .nu-field input'), '125')
  expect(chosen.getAttribute('aria-pressed')).toBe('false')
  click('100 克')
  click('计入午餐')
  expect(host.querySelector('.nu-energy strong').textContent).toBe('130')
  expect(host.querySelector('.nu-energy').textContent).toContain('未设目标')
  expect(host.querySelector('[role="meter"], progress, .nu-ticks')).toBeNull()
  click('每日目标')
  fill(host.querySelector('dialog input'), '520')
  click('保存')
  const energy = host.querySelector('[role="meter"]')
  expect(energy.getAttribute('aria-label')).toBe('热量')
  expect(energy.getAttribute('aria-valuemax')).toBe('520')
  expect(energy.getAttribute('aria-valuenow')).toBe('130')
  expect(host.querySelector('.nu-energy .nu-row > span').textContent).toBe('25%')
  expect(host.querySelector('.nu-energy .nu-scale').style.getPropertyValue('--level')).toBe('25%')
  click('每日目标')
  fill(host.querySelector('dialog input'), '')
  click('保存')
  expect(host.querySelector('[role="meter"], .nu-ticks')).toBeNull()
})

it('pins the marker at the range limit while reporting actual intake above the goal', () => {
  click('每日目标')
  const inputs = host.querySelectorAll('dialog input')
  fill(inputs[0], '100')
  fill(inputs[4], '150')
  click('保存')
  click('＋150 ml')
  expect(host.querySelector('.nu-water progress').getAttribute('aria-valuetext')).toBe('150 / 150 毫升')
  expect(host.querySelector('.nu-water [data-over="true"]')).toBeNull()
  click('＋250 ml')
  const water = host.querySelector('.nu-water progress')
  expect(water.getAttribute('aria-valuetext')).toBe('400 / 150 毫升，超过目标')
  expect(water.value).toBe(150)
  expect(host.querySelector('.nu-water [data-over="true"] b').textContent).toBe('400')
  click('添加午餐')
  click('白米饭')
  click('100 克')
  click('计入午餐')
  expect(host.querySelector('.nu-energy strong').textContent).toBe('130')
  expect(host.querySelector('.nu-energy [role="meter"]').getAttribute('aria-valuenow')).toBe('100')
  expect(host.querySelector('.nu-energy .nu-scale').style.getPropertyValue('--level')).toBe('100%')
  expect(host.querySelector('.nu-energy').textContent).toContain('超过目标')
  const quantities = host.querySelectorAll('.nu-entry data')
  expect([...quantities].map(el => el.textContent)).toEqual(['100 克', '130 千卡'])
})

it('adds, edits, and removes a meal while preserving water and goals', () => {
  click('＋250 ml')
  click('每日目标')
  fill(host.querySelector('dialog input'), '1234')
  click('保存')
  click('添加午餐')
  click('白米饭')
  click('150 克')
  click('计入午餐')
  expect(Object.values(data.meals)[0]).toMatchObject({ date, grams: 150, meal: 'lunch', kcal: 130 })
  click('白米饭')
  click('加餐')
  click('50 克')
  click('保存')
  expect(Object.values(data.meals)).toHaveLength(1)
  expect(Object.values(data.meals)[0]).toMatchObject({ meal: 'snack', grams: 50 })
  click('白米饭')
  click('删除记录')
  click('确认删除')
  expect(data.meals).toEqual({})
  expect(data.water[date]).toBe(250)
  expect(data.goals).toEqual({ kcal: 1234 })
})

it('repeats a complete meal from yesterday, hides the shortcut and edits only the copy', () => {
  const breakfast = { date: '2026-01-01', meal: 'breakfast', foodId: 'removed', name: '自制麦片',
    kcal: 300, protein: 5, carbs: 40, fat: 3, grams: 80 }
  const meals = {
    a: breakfast, b: { ...breakfast, name: '豆奶', grams: 120 },
    c: { ...breakfast, meal: 'lunch' }, d: { ...breakfast, meal: 'lunch', date },
  }
  act(() => root.render(<Harness key="with-history" meals={meals} />))
  expect(host.querySelectorAll('[aria-label^="沿用昨天"]')).toHaveLength(1)
  click('沿用昨天的早餐')
  expect(host.querySelector('[aria-label^="沿用昨天"]')).toBeNull()
  expect(host.querySelector('[aria-label="添加早餐"]')).toBeTruthy()
  const copies = () => Object.values(data.meals).filter(item => item.date === date && item.meal === 'breakfast')
  expect(copies()).toEqual([{ ...breakfast, date }, { ...meals.b, date }])
  click('豆奶')
  click('150 克')
  click('保存')
  expect(copies()[1].grams).toBe(150)
  expect(data.meals.b.grams).toBe(120)
})

it('rounds the same intake consistently across meal, daily, weekly and average readings', () => {
  const meals = { a: { date, meal: 'lunch', foodId: 'a', name: '测试', grams: 120,
    kcal: 124.58, protein: 3, fat: 2, carbs: 4 } }
  act(() => root.render(<Harness key="round" meals={meals} />))
  expect(host.querySelector('.nu-energy strong').textContent).toBe('150')
  expect(host.querySelector('.nu-week div:last-child b').textContent).toBe('150')
  expect(host.querySelector('.nu-meal[data-meal=lunch] small').textContent).toBe('150 千卡')
  expect(host.textContent).toContain('记录日平均 150 千卡')
})

it('keeps the meal summary when only hydration changes', () => {
  const lunch = { date, meal: 'lunch', foodId: 'a', name: '测试', grams: 100,
    kcal: 120, protein: 3, fat: 2, carbs: 4 }
  let scans = 0
  const meals = new Proxy({ a: lunch }, { ownKeys: value => { scans++; return Object.keys(value) } })
  const render = water => act(() => root.render(<Nutrition data={{ meals, water: { [date]: water } }} date={date} />))
  render(0)
  expect(scans).toBe(1)
  render(250)
  expect(host.querySelector('.nu-water b').textContent).toBe('250')
  expect(scans).toBe(1)
})

it('validates a food label and keeps the recorded meal after deleting its source', () => {
  click('添加早餐')
  click('录入营养标签')
  click('保存食物并选份量')
  expect(host.querySelector('[role="alert"]')).toBeTruthy()
  const values = ['测试麦片', '375', '15', '68', '4']
  ;[...host.querySelectorAll('dialog input')].forEach((input, i) => fill(input, values[i]))
  click('保存食物并选份量')
  click('计入早餐')
  const [foodId] = Object.keys(data.foods)
  expect(foodId).toBeTruthy()
  click('添加晚餐')
  click('我的食物')
  click('编辑')
  click('删除食物')
  click('确认删除')
  expect(data.foods).toEqual({})
  expect(Object.values(data.meals)[0]).toMatchObject({ name: '测试麦片', kcal: 375, meal: 'breakfast', foodId })
})

it('keeps the guide separate from daily goals and never logs a sample meal', () => {
  click('每日目标')
  fill(host.querySelector('dialog input'), '1850')
  click('保存')
  click('＋250 ml')
  const before = structuredClone(data)
  const guide = host.querySelector('details.nu-guide')
  expect(guide.open).toBe(false)
  act(() => guide.querySelector('summary').click())
  click('每日分量')
  expect(guide.textContent).toContain('200–350 克')
  expect(guide.textContent).toContain('生重')
  click('油盐饮水')
  expect(guide.textContent).toContain('温和气候')
  expect(guide.textContent).toContain('1,500 毫升')
  expect(guide.textContent).toContain('添加糖')
  click('三餐搭配')
  click('记录午餐')
  click('取消')
  expect(data).toEqual(before)
})

it('compares the same topic without mixing servings, sugar, water or personal goals', () => {
  click('每日目标')
  fill(host.querySelector('dialog input'), '1850')
  click('保存')
  click('＋250 ml')
  const before = structuredClone(data)
  const guide = host.querySelector('.nu-guide')
  act(() => guide.querySelector('summary').click())
  click('每日分量')
  click('美国')
  expect(guide.textContent).toContain('2,000 千卡')
  expect(guide.textContent).toContain('熟糙米半杯')
  expect(guide.textContent).not.toContain('200–350 克')
  click('油盐饮水')
  expect(guide.textContent).toContain('添加糖 · 每餐')
  expect(guide.textContent).toContain('2,300 毫克')
  click('欧盟')
  expect(guide.textContent).toContain('每天总水摄入量')
  expect(guide.textContent).toContain('食物中的水分')
  expect(guide.textContent).not.toContain('2,300 毫克')
  click('三餐搭配')
  expect(guide.textContent).toContain('爱尔兰')
  click('WHO')
  click('每日分量')
  expect(guide.textContent).toContain('至少 400 克')
  click('油盐饮水')
  expect(guide.textContent).toContain('游离糖供能')
  expect(guide.textContent).not.toContain('2.5 升')
  click('三餐搭配')
  click('记录早餐')
  click('取消')
  expect(data).toEqual(before)
})

it('remembers just the guide locally and defaults to China for an unknown choice', () => {
  const selected = () => host.querySelector('.nu-guide-standards [aria-pressed="true"]').textContent
  expect(selected()).toBe('中国')
  act(() => host.querySelector('.nu-guide summary').click())
  click('欧盟')
  expect(localStorage.getItem(GUIDE_KEY)).toBe('eu')
  act(() => root.render(<Harness key="again" />))
  expect(selected()).toBe('欧盟')
  expect(host.querySelector('.nu-guide summary').textContent).toContain('EFSA')
  localStorage.setItem(GUIDE_KEY, 'unknown')
  act(() => root.render(<Harness key="reset" />))
  expect(selected()).toBe('中国')
})

it('keeps all guides usable when device storage is blocked', () => {
  const unavailable = () => { throw new Error('blocked') }
  const read = vi.spyOn(window.localStorage, 'getItem').mockImplementation(unavailable)
  const write = vi.spyOn(window.localStorage, 'setItem').mockImplementation(unavailable)
  try {
    act(() => root.render(<Harness key="blocked" />))
    act(() => host.querySelector('.nu-guide summary').click())
    click('WHO')
    expect(host.querySelector('.nu-guide summary').textContent).toContain('WHO')
    expect(read).toHaveBeenCalledWith(GUIDE_KEY)
    expect(write).toHaveBeenCalledWith(GUIDE_KEY, 'who')
  } finally {
    read.mockRestore()
    write.mockRestore()
  }
})

it.each([['早餐', 'breakfast'], ['午餐', 'lunch'], ['晚餐', 'dinner']])('records only the chosen item for %s from the guide', (label, meal) => {
  act(() => host.querySelector('.nu-guide summary').click())
  click('记录' + label)
  click('白米饭')
  click('150 克')
  expect(data.meals).toEqual({})
  click('计入' + label)
  expect(Object.values(data.meals)).toEqual([expect.objectContaining({ date, meal, grams: 150, name: '白米饭（熟）', foodId: 'usda-168878' })])
})

function choose(label, value) {
  const select = host.querySelector('select[aria-label="' + label + '"]')
  act(() => {
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

it('filters the atlas, preserves the query and scales the nutrients but not GI', () => {
  click('食物图鉴')
  choose('食物分类', 'fruit')
  choose('健康优先级', 'prefer')
  fill(host.querySelector('input[type=search]'), '苹果')
  expect(host.querySelectorAll('.nu-food')).toHaveLength(1)
  click('苹果')
  const profile = host.querySelector('.nu-profile')
  const reading = label => [...profile.querySelectorAll('dt')].find(el => el.textContent === label).nextElementSibling.textContent
  expect(reading('膳食纤维')).toBe('2.4 克')
  expect(reading('维生素 C')).toBe('4.6 毫克')
  expect(reading('钾')).toBe('107 毫克')
  click('150 克')
  expect(reading('膳食纤维')).toBe('3.6 克')
  expect(reading('维生素 C')).toBe('6.9 毫克')
  expect(profile.querySelector('.nu-gi b').textContent).toBe('36 · 低')
  click('返回食物列表')
  expect(host.querySelector('input[type=search]').value).toBe('苹果')
  expect(host.querySelector('[aria-label=食物分类]').value).toBe('fruit')
  expect(host.querySelector('[aria-label=健康优先级]').value).toBe('prefer')
  choose('健康优先级', 'avoid')
  expect(host.querySelectorAll('.nu-food')).toHaveLength(0)
  click('清空筛选')
  choose('健康优先级', 'avoid')
  click('可乐')
  expect(host.querySelector('.nu-profile').textContent).toContain('不建议')
  expect(host.querySelector('.nu-field input').value).toBe('100')
  click('取消')
  expect(data.meals).toEqual({})
})

it('keeps missing values distinct from zero, records only after confirmation and reopens details', () => {
  click('食物图鉴')
  fill(host.querySelector('input[type=search]'), '169293')
  click('烤橡果南瓜')
  expect(host.querySelector('.nu-profile .nu-readings').textContent).toContain('总糖暂无数据')
  expect(host.querySelector('.nu-profile .nu-gi').textContent).toContain('暂无匹配数据')
  click('晚餐')
  click('150 克')
  expect(data.meals).toEqual({})
  click('计入晚餐')
  expect(Object.values(data.meals)[0]).toMatchObject({ meal: 'dinner', grams: 150, foodId: 'usda-169293' })
  click('烤橡果南瓜')
  expect(host.querySelector('.nu-profile').textContent).toContain('本份 150 克')
})

it('does not borrow GI or micronutrients from a built-in food with the same name', () => {
  click('添加早餐')
  click('录入营养标签')
  const values = ['苹果', '52', '0.3', '13', '0.1']
  ;[...host.querySelectorAll('dialog input')].forEach((input, i) => fill(input, values[i]))
  click('保存食物并选份量')
  expect(host.querySelector('.nu-profile')).toBeNull()
  expect(host.querySelector('dialog').textContent).toContain('暂无分级')
})

it('keeps unmeasured foods out of GI filters and restores the full catalogue', () => {
  click('食物图鉴')
  const list = () => host.querySelector('.nu-food')
  expect(list().textContent).toContain('白米饭')
  choose('GI 分档', '高')
  expect(list().textContent).toContain('73 · 高')
  choose('食物分类', 'poultry')
  expect(list()).toBeNull()
  choose('GI 分档', '')
  expect(list().textContent).toContain('鸡胸肉')
  choose('食物分类', 'fruit')
  choose('GI 分档', '低')
  expect([...host.querySelectorAll('.nu-food')].every(row => row.textContent.includes('· 低'))).toBe(true)
  click('清空筛选')
  expect(host.querySelector('.nu-results').textContent).toContain('461 种')
})

it('searches a category by name and combines it with the GI filter', () => {
  click('食物图鉴')
  fill(host.querySelector('input[type=search]'), ' 全谷物 ')
  const list = () => [...host.querySelectorAll('.nu-food')].map(row => row.textContent)
  expect(list()).toHaveLength(16)
  expect(list().join()).toContain('糙米饭')
  expect(list().join()).not.toContain('白米饭')
  choose('GI 分档', '低')
  expect(list().join()).toContain('燕麦粥')
  expect(list().every(label => label.includes('· 低'))).toBe(true)
  click('清空筛选')
  choose('食物分类', 'seeds')
  expect(list()).toHaveLength(7)
  click('芝麻酱')
  click('15 克')
  expect(host.querySelector('.nu-profile').textContent).toContain('本份 15 克')
  click('取消')
  expect(data.meals).toEqual({})
})

it('uses small portions for nuts and saves the selected weight only once', () => {
  click('添加早餐')
  fill(host.querySelector('input[type=search]'), '坚果')
  expect(host.querySelectorAll('.nu-food')).toHaveLength(14)
  click('核桃')
  click('10 克')
  expect(host.querySelector('.nu-profile').textContent).toContain('本份 10 克')
  expect(data.meals).toEqual({})
  click('计入早餐')
  expect(Object.values(data.meals)).toEqual([expect.objectContaining({
    meal: 'breakfast', grams: 10, foodId: 'usda-170187',
  })])
})
