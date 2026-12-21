// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Weekly from './Weekly.jsx'
import { editions } from './WeeklyEditions.js'
import { loadWeekly } from './weekly-native.js'

vi.mock('./weekly-native.js', () => ({ loadWeekly: vi.fn() }))
let host, root, api
const next = new Date(2026, 11, 27, 18).getTime()
const info = { current: '2026-12-20', configured: false, dates: [] }
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  api = {
    status: vi.fn(async () => ({ enabled: false, next })),
    dispatch: vi.fn(async () => info),
    setEnabled: vi.fn(async ({ enabled }) => ({ enabled, notifications: false, next })),
    openSettings: vi.fn(),
  }
  loadWeekly.mockResolvedValue({ api })
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})
const render = requested => act(async () => root.render(<Weekly requested={requested} />))
const click = label => act(async () => {
  const button = [...host.querySelectorAll('button')].find(b => b.textContent.includes(label))
  expect(button, label).toBeTruthy()
  button.click()
})
it('ships two dated editions with six distinct citations and no automatic model call', async () => {
  await render()
  expect(api.dispatch.mock.calls).toEqual([[{ action: 'index' }]])
  const selected = () => [...host.querySelectorAll('a')].map(a => a.href)
  const latest = selected()
  expect(latest).toHaveLength(3)
  await click('往期观点')
  await click('2026-12-13')
  expect(new Set([...latest, ...selected()])).toHaveLength(6)
  for (const item of editions) {
    expect(item.cards.map(c => c.topic)).toEqual(['运动','饮食','健康'])
    for (const c of item.cards) {
      expect(c.date <= item.issue).toBe(true)
      expect(c.doi).toMatch(/^10\.\d+\//)
      expect(c.action && c.finding && c.caution).toBeTruthy()
    }
  }
})
it('distinguishes notification permission from subscription and retains the archive', async () => {
  await render()
  await click('开启周日推送')
  expect(host.textContent).toContain('通知未获允许')
  await click('允许通知')
  expect(api.openSettings).toHaveBeenCalledWith({exact:false})
  await click('关闭周日推送')
  expect(host.querySelectorAll('.weekly-card')).toHaveLength(3)
})
it('opens a stored issue and does not fill missing topics or show stale weeks as current', async () => {
  const item = { issue:'2026-12-27',mode:'basic',cards:[{ topic:'运动',design:'随访研究',
    date:'2026-12-08', title:'Activity and adults',doi:'10.1234/one', journal:'BMJ' }] }
  api.dispatch.mockResolvedValue({ ...info, dates:[item.issue], current:'2027-01-03', item })
  await render(item.issue)
  expect(host.querySelectorAll('.weekly-card')).toHaveLength(1)
  expect(host.textContent).toContain('正在阅读往期')
  expect(host.textContent).toContain('近期回看')
  expect(host.textContent).toContain('饮食、健康暂无匹配')
  expect(host.textContent).toContain('研究索引')
  api.dispatch.mockRejectedValueOnce(new Error('没有符合条件的新论文'))
  await click('更新本期')
  expect(host.textContent).toContain('没有符合条件')
  expect(host.textContent).toContain('Activity and adults')
})

