// @vitest-environment happy-dom
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import Rehab from './Rehab.jsx'
import { modalTakesBack } from '../lib/modalBack.js'
import {
  allMoves, defaultStep, matchesMove, REHAB_REGIONS, regionMoves, rehabCount, sessionRecord,
  startClock, tickClock, validStep, weekEnding,
} from './RehabData.js'

const data = { moves: {}, sessions: {}, plans: {} }
const date = '2026-01-02'
const timed = { name: '练习', steps: [{ ...defaultStep('ex-quad-set'), sets: 2, reps: 2, seconds: 2, rest: 1 }] }

it('has unique localized moves, stretches and region-specific matches including custom actions', () => {
  const moves = allMoves(data)
  expect(moves.length).toBe(87)
  expect(new Set(moves.map(m => m.id)).size).toBe(moves.length)
  expect(moves.every(m => m.name && m.instructions && m.id.startsWith('ex-') && REHAB_REGIONS[m.region])).toBe(true)
  expect(moves.filter(m => matchesMove(m, 'calf', 'stretch', '伸展')).length).toBeGreaterThan(0)
  for (const area of Object.keys(REHAB_REGIONS)) expect(regionMoves(data, area).length).toBeGreaterThan(0)
  const custom = { id: 'm', name: '手操', region: 'hand', category: 'other' }
  expect(regionMoves({ moves: { m: custom } }, 'hand')[0]).toEqual({ id: 'm', name: '手操' })
})

it('matches by muscle name even when the title and body area do not contain it', () => {
  const list = allMoves(data)
  const result = list.filter(m => matchesMove(m, '', '', ' 股四头肌 ')).map(m => m.id)
  expect(result).toContain('ex-step-downs')
  expect(result).not.toContain('ex-scapular-squeeze')
  expect(list.some(m => matchesMove(m, '', 'custom', '股四头肌'))).toBe(false)
})

it('settles a timed rep before pause or finish even between UI ticks', () => {
  const plan = { steps: [{ ...defaultStep('ex-quad-set'), seconds: 2 }] }
  const state = tickClock(startClock(0), plan, 'tick', 1860)
  for (const event of ['finish', 'pause']) {
    expect(tickClock(state, plan, event, 2050)).toMatchObject({ phase: 'done', completed: 1, duration: 2000 })
  }
  expect(tickClock(state, plan, 'finish', 1960)).toMatchObject({ phase: 'done', completed: 0, duration: 1960 })
  expect(tickClock(state, plan, 'finish', 9000)).toMatchObject({ phase: 'done', completed: 0, duration: 1860 })
  expect(tickClock(state, plan, 'skip', 2050).completed).toBe(0)
})

it('guards invalid ranges and missing actions', () => {
  const step = timed.steps[0]
  const moves = new Map([[step.moveId, true]])
  expect(validStep(step, moves)).toBe(true)
  for (const values of [{ sets: 0 }, { reps: 101 }, { seconds: '' }, { seconds: 2.5 }, { rest: 601 }, { moveId: 'missing' }]) {
    expect(validStep({ ...step, ...values }, moves)).toBe(false)
  }
})

it('pauses across background gaps and counts exactly one set before rest', () => {
  let s = startClock(0)
  const tick = (event, now) => { s = tickClock(s, timed, event, now) }
  tick('pause', 1000)
  tick('tick', 8000)
  expect(s.elapsed).toBe(1000)
  tick('resume', 8000)
  tick('tick', 9000)
  expect(s.rep).toBe(2)
  tick('tick', 11000)
  expect(s).toMatchObject({ phase: 'rest', completed: 1, duration: 4000 })
  tick('tick', 12000)
  expect(s).toMatchObject({ phase: 'work', set: 2, rep: 1 })
  tick('tick', 22000)
  expect(s).toMatchObject({ paused: true, completed: 1 })
  tick('skip', 22100)
  expect(s.phase).toBe('done')
  const record = sessionRecord({ id: 's', date, plan: timed, clock: s, pain: '0', note: ' OK ', at: 1 })
  expect(record).toMatchObject({ completed: 1, total: 2, duration: 5, pain: 0, note: 'OK' })
  expect(rehabCount({ sessions: { s: record } }, date)).toBe(1)
  expect(weekEnding(date)[0]).toBe('2025-12-27')
})

it('does not log skipped sets and pauses before a different movement', () => {
  const plan = { steps: [defaultStep('a'), defaultStep('b')] }
  const next = tickClock(startClock(0), plan, 'skip', 10)
  expect(next).toMatchObject({ paused: true, index: 1, completed: 0 })
  const end = tickClock(next, plan, 'skip', 20)
  expect(sessionRecord({ plan, clock: end })).toBeNull()
})

function withUI(run, { initial = data, region = 'neck', muscleFilter } = {}) {
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  let snapshot
  function Demo() {
    const [current, set] = useState(initial)
    snapshot = current
    return <Rehab data={current} update={mutate => {
      const next = structuredClone(current)
      mutate(next)
      set(next)
    }} date={date} region={region} muscleFilter={muscleFilter} />
  }
  function click(label) {
    const button = [...host.querySelectorAll('button')].find(b => b.textContent === label || b.getAttribute('aria-label') === label)
    expect(button, label).toBeTruthy()
    act(() => button.click())
  }
  try {
    act(() => root.render(<Demo />))
    run({ click, host, current: () => snapshot })
  } finally {
    act(() => root.unmount())
    host.remove()
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
  }
}

it('opens the linked movement list first, even for an exercise filed under another joint', () => {
  withUI(({ click, host }) => {
    expect(host.querySelector('.rh').firstElementChild.classList.contains('rh-catalog')).toBe(true)
    expect(host.querySelector('.rh-muscle').textContent).toContain('股四头肌')
    expect(host.querySelector('select[aria-label="部位"]').value).toBe('')
    expect(host.querySelectorAll('.rh-move')).toHaveLength(1)
    expect(host.querySelector('.rh-move strong').textContent).toBe('股四头肌收缩')
    click('新建计划')
    expect(host.querySelectorAll('dialog .rh-move')).toHaveLength(1)
    click('添加股四头肌收缩')
    click('保存计划')
    click('清除肌群筛选')
    expect(host.querySelectorAll('.rh-move').length).toBeGreaterThan(1)
    expect(host.querySelector('.rh-muscle')).toBeNull()
  }, { region: 'hip', muscleFilter: { name: '股四头肌', ids: ['ex-quad-set'] } })
})

it('opens one linked move directly for editing and never starts or saves it without an explicit choice', () => {
  const filter = { name: '股四头肌', ids: ['ex-quad-set','ex-saq'], moveId: 'ex-saq' }
  withUI(({ host, click, current }) => {
    expect(host.querySelector('dialog[aria-label="安排训练"] .rh-step strong')?.textContent).toContain('短弧')
    expect(Object.keys(current().plans)).toHaveLength(0)
    expect(Object.keys(current().sessions)).toHaveLength(0)
    click('保存计划')
    expect(Object.values(current().plans)[0].steps).toEqual([defaultStep('ex-saq')])
    expect(host.querySelector('dialog')).toBeNull()
  }, { region: 'thigh', muscleFilter: filter })
  withUI(({host}) => expect(host.querySelector('dialog')).toBeNull(),
    { region: 'thigh', muscleFilter: {...filter, moveId: 'ex-scapular-squeeze'} })
})

it('preserves a compatible body-area preset and removes the muscle filter on a manual area change', () => {
  withUI(({ host }) => {
    const area = host.querySelector('select[aria-label="部位"]')
    expect(area.value).toBe('knee')
    expect(host.querySelectorAll('.rh-move')).toHaveLength(1)
    act(() => {
      area.value = 'neck'
      area.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(host.querySelector('.rh-muscle')).toBeNull()
    expect(host.querySelectorAll('.rh-move')).toHaveLength(regionMoves(data, 'neck').length)
  }, { region: 'knee', muscleFilter: { name: '股四头肌', ids: ['ex-quad-set'] } })
})

it('shows the timed dial limits, live reading and the current set above the dial', () => {
  withUI(({ click, host }) => {
    click('开始练习')
    expect(host.querySelector('.rh-digits').textContent).toBe('0:02')
    expect(host.querySelector('.rh-gauges').textContent).toContain('组数1/2')
    expect(host.querySelector('.rh-gauges').textContent).toContain('阶段计时')
    const limits = [...host.querySelectorAll('.rh-dial svg text')].map(label => label.textContent)
    expect(limits).toEqual(['0:00', '0:02'])
    click('暂停')
    expect(host.querySelector('.rh-clock').dataset.paused).toBe('true')
  }, { initial: { ...data, plans: { test: { ...timed, id: 'test' } } } })
})

it('builds, runs, and persists a one-move manual plan through the rendered controls', () => {
  withUI(({ click, host, current }) => {
    const first = regionMoves(data, 'neck')[0]
    click('新建计划')
    click('添加' + first.name)
    click('保存计划')
    expect(Object.values(current().plans)[0].name).toBe(first.name)
    click('开始' + first.name)
    expect(host.querySelector('.rh-digits').textContent).toBe('1 / 1')
    click('暂停')
    click('继续')
    click('关闭')
    click('取消')
    click('继续')
    click('完成本次')
    click('保存训练记录')
    expect(rehabCount(current(), date)).toBe(1)
    expect(host.querySelector('.rh-log').textContent).toContain('共 1 次')
    expect(host.querySelector('dialog')).toBeNull()
    click('删除记录 ' + first.name)
    click('取消')
    expect(rehabCount(current(), date)).toBe(1)
    click('删除记录 ' + first.name)
    click('确认')
    expect(rehabCount(current(), date)).toBe(0)
    expect(host.querySelector('.rh-log').textContent).not.toContain('共 1 次')
  })
})

it('pauses the guide on Android Back and cancels only its frontmost confirmation', () => {
  withUI(({ click, host, current }) => {
    const first = regionMoves(data, 'neck')[0]
    const back = () => act(() => { expect(modalTakesBack()).toBe(true) })
    click('新建计划')
    click('添加' + first.name)
    click('保存计划')
    click('开始' + first.name)
    back()
    expect(host.querySelectorAll('dialog[open]')).toHaveLength(2)
    back()
    expect(host.querySelectorAll('dialog[open]')).toHaveLength(1)
    expect(host.querySelector('.rh-clock').textContent).toContain('已暂停')
    click('继续')
    click('完成本次')
    click('保存训练记录')
    click('删除记录 ' + first.name)
    back()
    expect(rehabCount(current(), date)).toBe(1)
    expect(modalTakesBack()).toBe(false)
  })
})

it('creates a local movement, then confirms its deletion', () => {
  withUI(({ click, host, current }) => {
    const enter = (selector, value) => {
      const input = host.querySelector(selector)
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set
      act(() => {
        setter.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    click('自定义动作')
    enter('dialog input', '我的活动')
    enter('dialog textarea', '自定义说明')
    click('保存动作')
    expect(Object.values(current().moves)[0]).toMatchObject({ name: '我的活动', instructions: '自定义说明', region: 'neck' })
    click('编辑动作')
    click('删除动作')
    click('确认')
    expect(current().moves).toEqual({})
  })
})
