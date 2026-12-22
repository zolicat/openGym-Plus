import { lazy, Suspense, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { todayISO } from '../lib/format.ts'
import { changeJournal, offsetDay, readJournal } from './journal.js'
import { REHAB_REGIONS } from './RehabData.js'
import { Mark, sections } from './WellnessStrip.jsx'
import './wellness.css'

const Nutrition = lazy(() => import('./Nutrition.jsx'))
const Rehab = lazy(() => import('./Rehab.jsx'))
const Recovery = lazy(() => import('./Recovery.jsx'))
const Explore = lazy(() => import('./Explore.jsx'))
const Posture = lazy(() => import('./Posture.jsx'))
const Weekly = lazy(() => import('./Weekly.jsx'))
const Packs = lazy(() => import('./Packs.jsx'))

function update(mutate) {
  useStore.getState().update(S => changeJournal(S, mutate))
}

function Day({ date, choose }) {
  const today = todayISO()
  const min = '1900-01-01'
  const label = new Date(date + 'T12:00:00').toLocaleDateString('zh-CN', {
    year: date.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined, month: 'long', day: 'numeric', weekday: 'short',
  })
  return <div className="og-day">
    <button aria-label="前一天" disabled={date <= min} onClick={() => choose(offsetDay(date, -1))}><Mark name="back" size={18} /></button>
    <label>{label}
      <input type="date" aria-label="选择日期" value={date} min={min} max={today}
        onChange={e => { if (e.target.value && e.target.validity.valid) choose(e.target.value) }} />
    </label>
    <button aria-label="后一天" disabled={date >= today} onClick={() => choose(offsetDay(date, 1))}><Mark name="next" size={18} /></button>
    <button disabled={date === today} onClick={() => choose(today)}>今天</button>
  </div>
}

export default function Wellness() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = Object.hasOwn(sections, params.get('tab')) ? params.get('tab') : 'nutrition'
  const [picked, setPicked] = useState(null)
  const [{ region, muscle }, select] = useState({ region: 'chest', muscle: 'pecs' })
  const [muscleFilter, setMuscleFilter] = useState(null)
  const filter = Object.hasOwn(REHAB_REGIONS, params.get('region')) ? params.get('region') : ''
  const S = useStore(s => s.S)
  const data = useMemo(() => readJournal(S), [S])
  const date = picked || todayISO()
  const props = { data, date, update }
  function switchTab(tab, byRegion = false, match = null) {
    if (match?.moveId) setPicked(null)
    setMuscleFilter(match)
    setParams(byRegion ? { tab, region } : { tab }, { replace: true })
    window.scrollTo(0, 0)
  }
  return <section className="og-well">
    <div className="og-head">
      <button type="button" onClick={() => nav('/home', { replace: true })} aria-label="回到首页"><Mark name="back" /></button>
      <h1>{tab === 'weekly' ? '本周观点' : tab === 'posture' ? '形体训练' : '健康'}</h1>
      {tab !== 'posture' && tab !== 'packs' && tab !== 'anatomy' && tab !== 'weekly' && <Day date={date} choose={d => {
        // A date change remounts Rehab. Only the original tap should open its plan editor.
        if (muscleFilter?.moveId) setMuscleFilter({ ...muscleFilter, moveId: null })
        setPicked(d === todayISO() ? null : d)
      }} />}
    </div>
    <nav className="og-tabs" aria-label="健康管理">
      {Object.entries(sections).map(([id, label]) => <button type="button" key={id} aria-label={label} aria-pressed={id === tab}
        onClick={() => switchTab(id)}><Mark name={id} size={19} />{id === 'weekly' ? '观点' : label}</button>)}
    </nav>
    <Suspense fallback={<p role="status" className="og-muted">正在打开{sections[tab]}…</p>}>
      {tab === 'nutrition' && <Nutrition {...props} key={date} />}
      {tab === 'rehab' && <Rehab {...props} key={date + filter + (muscleFilter?.name || '')} region={filter} muscleFilter={muscleFilter} />}
      {tab === 'recovery' && <Recovery {...props} key={date + filter} S={S} region={filter} />}
      {tab === 'anatomy' && <Explore data={data} region={region} muscle={muscle}
        onSelect={(region, muscle) => select({region, muscle})} open={(id, match) => switchTab(id, true, match)} />}
      {tab === 'posture' && <Posture />}
      {tab === 'weekly' && <Weekly key={params.get('issue')} requested={params.get('issue')} />}
      {tab === 'packs' && <Packs {...props} S={S} />}
    </Suspense>
  </section>
}
