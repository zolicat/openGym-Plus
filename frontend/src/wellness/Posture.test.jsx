// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Posture from './Posture.jsx'
import { lessons } from './PostureData.js'

let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  act(() => root.render(<Posture/>))
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})
const click = str => act(()=> Array.from(host.querySelectorAll('button')).find(x=>x.textContent.includes(str)).click())
it('keeps cues and adjustments paired with all six poses',()=>{
  for (const l of lessons) {
    click(l.name)
    expect(host.textContent).toContain(l.tips[0])
    click('动作')
    expect(host.textContent).toContain(l.tips[1])
    for (const [issue,fix] of l.check) {
      click(issue)
      expect(host.textContent).toContain(fix)
    }
    click('标记已练习')
    expect(host.querySelector('.pt-primary:disabled')).toBeTruthy()
  }
  expect(host.textContent).toContain('6 / 6')
})
it('stops stepping on pause, self-check, or lesson change',()=>{
  click('分步演示')
  act(()=>{vi.advanceTimersByTime(3700)})
  expect(host.textContent).toContain(lessons[0].tips[1])
  click('暂停分解')
  act(()=>{vi.advanceTimersByTime(8000)})
  expect(host.textContent).toContain(lessons[0].tips[1])
  click('分步演示')
  click('脚底悬空')
  expect(host.textContent).toContain('分步演示')
  click('再看分解')
  click('坐姿展胸')
  act(()=>{vi.advanceTimersByTime(8000)})
  expect(host.textContent).toContain(lessons[1].tips[0])
  expect(host.querySelector('.pt-hint')).toBeNull()
})
