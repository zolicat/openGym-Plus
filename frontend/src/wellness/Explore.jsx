import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EXDB } from '../lib/exercises.ts'
import { exerciseNameFor, t } from '../lib/i18n.js'
import { Thumb } from '../components/Media.jsx'
import { exerciseDetailSheet } from '../sheets.jsx'
import { allMoves, matchesMove, REHAB_REGIONS } from './RehabData.js'
import { MUSCLES, muscleExercises, muscleRehab, isMobility } from './MuscleData.js'
import Anatomy from './Anatomy.jsx'

const targets = {
  neck: ['levator scapulae', 'traps'], shoulder: ['front delts', 'side delts', 'rear delts'],
  elbow: ['biceps', 'triceps'], arm: ['biceps', 'triceps', 'forearms'], wrist: ['forearms'], hand: ['forearms'],
  chest: ['pectorals', 'serratus anterior'], back: ['lats', 'upper back', 'spine'], core: ['abs', 'obliques'],
  pelvic: ['hip flexors', 'glutes'], hip: ['glutes', 'abductors', 'adductors'], thigh: ['quads', 'hamstrings', 'adductors'],
  knee: ['quads', 'hamstrings'], calf: ['calves', 'shins'], ankle: ['calves', 'shins'],
}

function Strength({ region, items, title = '相关肌群训练' }) {
  const [count, setCount] = useState(5)
  const [bodyOnly, setBodyOnly] = useState(false)
  const moves = useMemo(() => (items ?? EXDB.filter(e => targets[region].includes(e.tg)))
    .filter(e => !bodyOnly || e.eq === 'body weight'), [region, items, bodyOnly])
  return <div className="og-panel">
    <div className="og-line"><h2>{title}</h2>
      <button className="og-soft" aria-pressed={bodyOnly} onClick={() => { setBodyOnly(v => !v); setCount(5) }}>只看徒手</button>
    </div>
    <p className="og-muted">按动作库标注筛选，点动作查看演示。</p>
    {moves.slice(0, count).map(e => <button key={e.id} type="button" className="og-exercise" onClick={() => exerciseDetailSheet(e)}>
      <Thumb ex={e} /><span>{exerciseNameFor(e)}<small>{t(e.eq)}</small></span>
    </button>)}
    {moves.length === 0 && <p className="og-muted">{bodyOnly ? '暂无徒手动作，请取消筛选。' : '暂无相关动作。'}</p>}
    {count < moves.length && <button className="og-soft" onClick={() => setCount(n => n + 10)}>更多动作 · 共 {moves.length} 项</button>}
  </div>
}

function MuscleActions({ muscle, data, open }) {
  const [mobility, setMobility] = useState(false)
  const moves = useMemo(() => muscleExercises(muscle), [muscle])
  const rehab = useMemo(() => muscleRehab(muscle, data), [muscle, data])
  const showPlans = moveId => open('rehab', { name: MUSCLES[muscle].name, ids: rehab.map(m => m.id), moveId })
  const demos = useMemo(() => moves.filter(isMobility), [moves])
  const work = useMemo(() => moves.filter(e => !isMobility(e)), [moves])
  return <>
    <div className="anatomy-switch" role="group" aria-label="动作分类">
      <button aria-pressed={!mobility} onClick={() => setMobility(false)}>力量训练 <b>{work.length}</b></button>
      <button aria-pressed={mobility} onClick={() => setMobility(true)}>康复与拉伸 <b>{demos.length + rehab.length}</b></button>
    </div>
    {mobility && <section className="og-panel">
      <div className="og-line"><h2>康复计划动作</h2>
        <button className="og-soft" onClick={() => open('recovery')}>记录感受</button>
      </div>
      <p className="og-muted">{rehab.length} 项可编排 · {demos.length} 项演示。请按康复师建议选择动作与强度。</p>
      {rehab.map(m => <details key={m.id}><summary>{m.name}</summary><p>{m.instructions}</p>
        <button type="button" className="og-soft" aria-label={'安排' + m.name} onClick={() => showPlans(m.id)}>安排此动作</button>
      </details>)}
      {rehab.length > 0
        ? <button className="og-primary" onClick={() => showPlans()}>查看 {rehab.length} 个动作与计划</button>
        : <p className="og-muted">当前肌群暂无可直接加入康复计划的动作。</p>}
      <button className="og-soft" onClick={() => open('rehab')}>浏览{REHAB_REGIONS[MUSCLES[muscle].region]}全部康复动作</button>
    </section>}
    <Strength key={String(mobility)} items={mobility ? demos : work} title={mobility ? '活动度与拉伸演示' : '相关肌群训练'} />
  </>
}

export default function Explore({ data, region, muscle, onSelect, open }) {
  const nav = useNavigate()
  const model = useRef(null)
  const results = useRef(null)
  const jump = target => {
    target.current?.focus({ preventScroll: true })
    target.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
  const rehab = muscle ? [] : allMoves(data).filter(m => matchesMove(m, region, '', ''))
  return <div className="og-split">
    <aside className="og-model" ref={model} tabIndex={-1} aria-label="人体模型">
      <Anatomy region={region} muscle={muscle} onSelect={id => onSelect(id, null)} onShowActions={() => jump(results)}
        onMuscle={id => onSelect(MUSCLES[id].region, id)} />
    </aside>
    <div className="og-stack anatomy-results" ref={results} tabIndex={-1}>
      <div className="og-line anatomy-return">
        <strong>{muscle ? MUSCLES[muscle].name : REHAB_REGIONS[region]}</strong>
        <button type="button" className="og-soft" onClick={() => jump(model)}>返回模型 ↑</button>
      </div>
      {muscle ? <MuscleActions key={muscle} muscle={muscle} data={data} open={open} /> : <>
      <div className="og-panel">
        <div className="og-line"><h2>{REHAB_REGIONS[region]} · 康复与拉伸</h2>
          <button className="og-soft" onClick={() => open('recovery')}>记录感受</button>
        </div>
        {rehab.slice(0, 4).map(m => <details key={m.id}><summary>{m.name}</summary><p>{m.instructions}</p></details>)}
        {rehab.length ? <button className="og-primary" onClick={() => open('rehab')}>查看 {rehab.length} 个动作与计划</button>
          : <p className="og-muted">该部位暂无康复动作，可在资料库添加。</p>}
      </div>
      <Strength region={region} key={region} />
      </>}
      <p className="og-muted">肌群示意图用于筛选动作。受伤后的训练安排请与康复师确认。</p>
      <button className="og-soft" onClick={() => nav('/library')}>浏览全部训练动作</button>
    </div>
  </div>
}
