// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Recovery from './Recovery.jsx'
import { loadHealth, healthStatus, onHealthChange } from '../lib/health-sync.js'

vi.mock('../lib/mobile.js', () => ({ MOBILE: true }))
vi.mock('../lib/health-sync.js', () => ({
  loadHealth: vi.fn(),
  healthStatus: vi.fn(),
  onHealthChange: vi.fn(() => () => {}),
}))

const date = '2026-02-02'
const cached = { days: { [date]: { sleepMin: 480, steps: 4021 } } }
let host, root
beforeEach(() => {
  vi.clearAllMocks()
  loadHealth.mockResolvedValue({ on: true, readVitals: true, vitals: { days: { [date]: { sleepMin: 0 } } } })
  healthStatus.mockResolvedValue({ status: 'available', platform: 'android', granted: false, read: { vitals: true, sleep: true } })
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

const show = (data, modules = {}) => act(async () => {
  root.render(<MemoryRouter><Recovery S={{ workouts: [], modules }} date={date} data={data} /></MemoryRouter>)
})

it('reads independently of workout writes and hides retained readings when the read switch goes off', async () => {
  loadHealth.mockResolvedValue({ on: false, readVitals: true, vitals: cached })
  await show({ recovery: {} })
  expect(host.textContent).toContain('8.0 h')
  loadHealth.mockResolvedValue({ on: true, readVitals: false, vitals: cached })
  await act(async () => { await onHealthChange.mock.calls[0][0]() })
  expect(host.textContent).not.toContain('8.0 h')
})

it('keeps cached values behind the module switch, declared reads and OS permission', async () => {
  loadHealth.mockResolvedValue({ on: true, readVitals: true, vitals: cached })
  await show({ recovery: {} }, { health: false })
  expect(host.textContent).not.toContain('设备健康数据')
  expect(loadHealth).not.toHaveBeenCalled()
  healthStatus.mockResolvedValue({ status: 'available', platform: 'android', available: ['steps'], read: { vitals: true, sleep: true, steps: true } })
  await show({ recovery: {} })
  expect(host.textContent).toContain('4021')
  expect(host.textContent).not.toContain('8.0 h')
  healthStatus.mockResolvedValue({ status: 'available', platform: 'android', read: { vitals: false } })
  await act(async () => { await onHealthChange.mock.calls[0][0]() })
  expect(host.textContent).not.toContain('4021')
})

it('keeps explicit zero readings separate from missing readings', async () => {
  await show({ recovery: { [date]: { fatigue: 0 } }, meals: { one: { date, grams: 100, kcal: 0 } } })
  expect(host.querySelector('.rc-counts').textContent).toContain('0 千卡')
  expect(host.querySelector('.rc').textContent).toContain('0.0 h')
  const days = host.querySelectorAll('.og-chart > div')
  expect(days[5].querySelector('b').textContent).toBe('–')
  expect(days[6].querySelector('b').textContent).toBe('0')
  expect(days[6].querySelector('i').style.height).toBe('0%')
  expect(host.querySelector('.rc-trend p').textContent).toContain('0–10 分')
  await show({ recovery: {}, meals: {} })
  expect(host.querySelector('.rc-counts').textContent).toContain('– 千卡')
  expect(host.querySelector('.rc-trend p').textContent).toBe('暂无记录')
})

it('lets a blank day reveal previous readings and keeps measurements for different regions separate', async () => {
  await show({ recovery: {
    '2026-02-01': { pain: 0, region: 'knee' },
    '2026-01-31': { pain: 2, region: 'wrist' },
    '2026-01-30': { pain: 3 },
  } })
  const choose = (label, value) => act(() => {
    const select = host.querySelector('[aria-label="' + label + '"]')
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
  const recent = () => [...host.querySelectorAll('.og-chart b')].slice(-4).map(b => b.textContent)
  choose('趋势指标', 'pain')
  expect(recent()).toEqual(['–', '–', '0', '–'])
  choose('趋势部位', 'wrist')
  expect(recent()).toEqual(['–', '2', '–', '–'])
  choose('趋势部位', '')
  expect(recent()).toEqual(['3', '–', '–', '–'])
  choose('趋势指标', 'sleep')
  expect(host.querySelector('[aria-label="趋势部位"]')).toBeNull()
})

it('calibrates the recovery trend to the selected metric without rounding its measurements', async () => {
  await show({ recovery: { [date]: { sleep: 7.5 } } })
  const select = host.querySelector('.rc-trend select')
  act(() => {
    select.value = 'sleep'
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect(host.querySelector('.rc-trend p').textContent).toContain('0–8 小时')
  expect(host.querySelector('.og-chart > div:last-child b').textContent).toBe('7.5')
  expect(host.querySelector('.og-chart > div:last-child i').style.height).toBe('93.75%')
})
