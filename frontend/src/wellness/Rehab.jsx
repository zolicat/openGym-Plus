import { useEffect, useRef, useState } from 'react'
import { showModal } from '../lib/modalBack.js'
import Icon from '../components/Icon.jsx'
import { useWakeLock } from '../lib/wakelock.js'
import {
  allMoves, CATEGORIES, defaultStep, matchesMove, phaseSeconds, ranges, REHAB_REGIONS,
  sessionRecord, sessionsOn, startClock, tickClock, totalSets, validStep, weekEnding,
} from './RehabData.js'
import library from './RehabLibrary.json'
import './Rehab.css'

const idFor = prefix => prefix + '-' + (globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2))
const time = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
const regionOptions = Object.entries(REHAB_REGIONS).map(([id, label]) => <option key={id} value={id}>{label}</option>)
const categoryOptions = Object.entries(CATEGORIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)

function Sheet({ title, onClose, children, instruments }) {
  const ref = useRef(null)
  useEffect(() => showModal(ref.current), [])
  useEffect(() => { ref.current.scrollTop = 0 }, [title])
  return <dialog className="rh-sheet" ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); onClose() }}>
    <header className="rh-header">
      <div className="rh-row"><h2>{title}</h2><button onClick={onClose}>关闭</button></div>
      {instruments}
    </header>
    <div className="rh-body">{children}</div>
  </dialog>
}

function Library({ moves, region, muscleFilter, onPick, editMove, picking, clearMuscle }) {
  // A muscle can span more than one area in the catalogue. Never hide a linked move
  // behind an additional body-part filter when entering from the 3D view.
  const [area, setArea] = useState(() => {
    if (!region || !muscleFilter) return region || ''
    return moves.some(m => muscleFilter.ids.includes(m.id) && !matchesMove(m, region, '', '')) ? '' : region
  })
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(12)
  const shown = moves.filter(move => (!muscleFilter || muscleFilter.ids.includes(move.id)) && matchesMove(move, area, category, query))
  const change = setter => event => { setLimit(12); setter(event.target.value) }
  const changeArea = next => { setArea(next); clearMuscle() }
  return <section className="rh-stack rh-catalog">
    <div className="rh-row"><h2>动作库 <small>{shown.length} 项</small></h2>
      {editMove && <button className="rh-link" onClick={() => editMove({ region: area || 'neck', category: CATEGORIES[category] ? category : 'other' })}><Icon name="plus" size={17} />自定义动作</button>}
    </div>
    {muscleFilter && <div className="rh-row rh-muscle">
      <span>肌群 · <strong>{muscleFilter.name}</strong></span>
      <button onClick={() => { setLimit(12); clearMuscle() }}>清除肌群筛选</button>
    </div>}
    <div className="rh-filter">
      <div className="rh-search">
        <Icon name="magnifier" size={19} />
        <input type="search" placeholder="搜索动作、肌群或部位" aria-label="搜索动作或部位" value={query} onChange={change(setQuery)} />
      </div>
      <select value={area} aria-label="部位" onChange={change(changeArea)}><option value="">全部部位</option>{regionOptions}</select>
      <select value={category} aria-label="动作类型" onChange={change(setCategory)}><option value="">全部类型</option>
        {categoryOptions}<option value="custom">自定义</option></select>
    </div>
    <div className="rh-library">
      {shown.slice(0, limit).map(move => <div className="rh-move" key={move.id}>
        <div className="rh-row">
          <div><strong>{move.name}</strong>
            <small>{[move.region, ...(move.also ?? [])].map(id => REHAB_REGIONS[id]).join(' · ')}　{CATEGORIES[move.category] || '其他'}</small>
          </div>
          <button className="rh-icon" aria-label={(picking ? '添加' : '安排') + move.name} onClick={() => onPick(move)}>
            <Icon name="plus" size={20} />
          </button>
        </div>
        <details><summary>动作说明</summary><p>{move.instructions}</p>
          {move.sourceId && library.references?.[move.sourceId] && <p className="rh-credit">动作参考 · <a
            href={library.references[move.sourceId].url} target="_blank" rel="noreferrer">{library.references[move.sourceId].name}</a></p>}
          {editMove && !move.id.startsWith('ex-') && <button className="rh-link" onClick={() => editMove(move)}>编辑动作</button>}
        </details>
      </div>)}
    </div>
    {!shown.length && <p>没有匹配的动作。<button className="rh-link" onClick={() => { setQuery(''); changeArea(''); setCategory(''); setLimit(12) }}>清空筛选</button></p>}
    {shown.length > limit && <button className="rh-muted" onClick={() => setLimit(limit + 12)}>再显示 {Math.min(12, shown.length - limit)} 项</button>}
    {!picking && <details className="rh-credit"><summary>动作来源与使用说明</summary>
      <p><a href={library.url} target="_blank" rel="noreferrer">{library.source}</a> · <a href={library.licenseUrl} target="_blank" rel="noreferrer">{library.license}</a></p>
      <p>原动作库 · {library.changes}新增动作的参考资料见各项说明。请按专业建议设置次数与时长。</p>
    </details>}
  </section>
}

function MoveEditor({ initial, update, close, plans, ask }) {
  const [draft, setDraft] = useState({ name: '', instructions: '', category: 'other', ...initial })
  const change = key => e => setDraft({ ...draft, [key]: e.target.value })
  const inUse = plans.some(plan => plan.steps.some(step => step.moveId === initial.id))
  const save = () => {
    const id = draft.id || idFor('move')
    update(data => { data.moves[id] = { ...draft, id, name: draft.name.trim(), instructions: draft.instructions.trim() } })
    close()
  }
  return <Sheet title={initial.id ? '编辑动作' : '自定义动作'} onClose={close}>
    <div className="rh-stack">
      <label>动作名称<input maxLength={60} value={draft.name} onChange={change('name')} /></label>
      <div className="rh-actions">
        <label>部位<select value={draft.region} onChange={change('region')}>{regionOptions}</select></label>
        <label>类型<select value={draft.category} onChange={change('category')}>{categoryOptions}</select></label>
      </div>
      <label>动作说明<textarea rows={4} value={draft.instructions} maxLength={1000} onChange={change('instructions')} /></label>
      <button className="rh-primary" disabled={!draft.name.trim() || !draft.instructions.trim()} onClick={save}>保存动作</button>
      {initial.id && (inUse ? <p>已有计划使用这个动作，移出计划后可删除。</p> :
        <button className="rh-danger" onClick={() => {
          ask('删除这个自定义动作？', () => { update(d => { delete d.moves[initial.id] }); close() })
        }}>删除动作</button>)}
    </div>
  </Sheet>
}

function Builder({ initial, moves, region, muscleFilter, update, close, start, ask }) {
  const [muscle, setMuscle] = useState(muscleFilter)
  const [name, setName] = useState(initial.name)
  const [steps, setSteps] = useState(initial.steps)
  const [picking, setPicking] = useState(!initial.steps.length)
  const byId = new Map(moves.map(m => [m.id, m]))
  const isValid = !!name.trim() && steps.length > 0 && steps.length <= 40 && steps.every(step => validStep(step, byId))
  const normalized = () => ({
    id: initial.id || idFor('plan'), name: name.trim(),
    steps: steps.map(({ moveId, sets, reps, seconds, rest }) => ({ moveId, sets: +sets, reps: +reps, seconds: +seconds, rest: +rest })),
  })
  const leave = () => {
    if (picking && steps.length) setPicking(false)
    else if (steps === initial.steps && name === initial.name) close()
    else ask('放弃未保存的计划？', close)
  }
  function pick(move) {
    setSteps([...steps, defaultStep(move.id)])
    if (!name) setName(move.name)
    setPicking(false)
  }
  function swap(index, target) {
    const list = [...steps]
    list[index] = steps[target]
    list[target] = steps[index]
    setSteps(list)
  }
  return <Sheet title={picking ? '添加动作' : initial.id ? '编辑计划' : '安排训练'} onClose={leave}>
    {picking ? <Library moves={moves} region={region} muscleFilter={muscle} clearMuscle={() => setMuscle(null)} onPick={pick} picking /> :
      <div className="rh-stack">
        <label>计划名称<input value={name} maxLength={60} onChange={e => setName(e.target.value)} /></label>
        <p>每次秒数填 0 时手动计次。休息只计入同一动作的组间时间。</p>
        {steps.map((step, index) => <div key={index} className="rh-step">
          <div className="rh-row">
            <strong>{index + 1}　{byId.get(step.moveId)?.name ?? '动作已缺失'}</strong>
            <div className="rh-step-tools">
              {steps.length > 1 && <>
                <button aria-label="上移" disabled={index === 0} onClick={() => swap(index, index - 1)}>↑</button>
                <button aria-label="下移" disabled={index === steps.length - 1} onClick={() => swap(index, index + 1)}>↓</button>
              </>}
              <button aria-label="移除动作" onClick={() => setSteps(steps.filter((_, i) => i !== index))}><Icon name="trash" size={17} /></button>
            </div>
          </div>
          <details><summary>动作说明</summary><p>{byId.get(step.moveId)?.instructions}</p></details>
          <div className="rh-dose">
            {Object.entries(ranges).map(([key, [min, max, label]]) => <label key={key}>{label}
              <input type="number" inputMode="numeric" min={min} max={max} step="1" value={step[key]}
                onChange={event => setSteps(steps.map((s, i) => i === index ? { ...s, [key]: event.target.value } : s))} />
            </label>)}
          </div>
          {!validStep(step, byId) && <p role="alert">组数 1–20，次数 1–100，计时 0–3600 秒，休息 0–600 秒，请填整数。</p>}
        </div>)}
        <button className="rh-muted" disabled={steps.length >= 40} onClick={() => setPicking(true)}><Icon name="plus" size={18} />添加动作 · {steps.length}/40</button>
        <div className="rh-actions">
          <button className="rh-muted" disabled={!isValid} onClick={() => {
            const plan = normalized()
            update(d => { d.plans[plan.id] = plan })
            close()
          }}>保存计划</button>
          <button className="rh-primary" disabled={!isValid} onClick={() => start(normalized())}>仅练一次</button>
        </div>
        {initial.id && <button className="rh-danger" onClick={() => {
          ask('删除这个计划？已保存的训练记录会保留。', () => { update(d => { delete d.plans[initial.id] }); close() })
        }}>删除计划</button>}
      </div>}
  </Sheet>
}

// From the lower left to the lower right, 300° of travel with the endpoints
// left free for the limits. The hand uses the actual clock, not an animated timer.
const scaleArc = 'M 66 186.21 A 88 88 0 1 1 154 186.21'
const scaleTicks = Array.from({ length: 61 }, (_, n) => (
  <path key={n} d={n % 5 ? 'M110 5v6' : 'M110 4v13'} transform={'rotate(' + (n * 5 - 150) + ' 110 110)'} />
))

function Dial({ clock, length, reps }) {
  const remaining = Math.max(0, length - clock.elapsed / 1000)
  const ratio = length ? remaining / length : clock.rep / reps
  const reading = length ? time(Math.ceil(remaining)) : clock.rep + ' / ' + reps
  const label = length ? '剩余时间' : '当前次数'
  return <div className="rh-dial">
    <svg viewBox="0 0 220 224" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        {scaleTicks}
        <path d={scaleArc} stroke="var(--surface-3)" strokeWidth="4" />
        <path d={scaleArc} stroke="var(--og-tint)" strokeWidth="4" pathLength="1" strokeDasharray={ratio + ' 1'} />
      </g>
      <path d="M110 0l-5 17h10Z" fill="var(--og-tint)" transform={'rotate(' + (ratio * 300 - 150) + ' 110 110)'} />
      <g fill="currentColor" fontSize="14" textAnchor="middle">
        <text x="53" y="218">{length ? '0:00' : 0}</text>
        <text x="167" y="218">{length ? time(length) : reps}</text>
      </g>
    </svg>
    <div className="rh-readout">
      <span className="rh-signal">{clock.paused ? '已暂停' : label}</span>
      <div className="rh-digits" data-size={reading.length > 7 ? 'long' : reading.length > 5 ? 'medium' : 'short'}
        role={length ? 'timer' : 'status'} aria-label={label + ' ' + reading}>{reading}</div>
    </div>
  </div>
}

function Guide({ plan, moves, date, close, update, ask }) {
  const [clock, setClock] = useState(() => startClock(performance.now()))
  const [pain, setPain] = useState('')
  const [note, setNote] = useState('')
  const send = event => {
    const now = performance.now()
    setClock(current => tickClock(current, plan, event, now))
  }
  useWakeLock(!clock.paused)
  useEffect(() => {
    if (clock.paused) return
    const tick = () => {
      const now = performance.now()
      setClock(current => tickClock(current, plan, document.hidden ? 'pause' : 'tick', now))
    }
    const timer = setInterval(tick, 200)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [clock.paused, plan])

  const step = plan.steps[clock.index]
  const move = moves.find(m => m.id === step.moveId)
  const length = phaseSeconds(clock, plan)
  const resting = clock.phase === 'rest'
  const done = clock.phase === 'done'
  const instruments = !done && <div className="rh-gauges">
    <div>组数<b>{clock.set}/{step.sets}</b></div>
    <div>动作<b>{clock.index + 1}/{plan.steps.length}</b></div>
    <div>阶段<b>{resting ? '休息' : length ? '计时' : '计次'}</b></div>
  </div>
  const leave = () => {
    send('pause')
    ask('退出并放弃本次记录？', close)
  }
  const save = () => {
    const record = sessionRecord({ id: idFor('session'), date, plan, clock, pain, note, at: Date.now() })
    if (record) update(d => { d.sessions[record.id] = record })
    close()
  }
  return <Sheet title={done ? '训练记录' : plan.name} onClose={leave} instruments={instruments}>
    <div className="rh-stack">
      <div className="rh-row rh-stats">
        <span><Icon name="checkCircle" size={17} />完成 {clock.completed} / {totalSets(plan)} 组</span>
        <span><Icon name="stopwatch" size={17} />累计 {time(Math.floor(clock.duration / 1000))}</span>
      </div>
      {done ? <>
        <h3>{plan.name}</h3>
        <p>{date} · 跳过或未完成的组不计入完成数。</p>
        {clock.completed > 0 && <>
          <label>练后疼痛程度（选填）<select value={pain} onChange={e => setPain(e.target.value)}>
            <option value="">未记录</option>{Array.from({ length: 11 }, (_, n) => <option key={n} value={n}>{n === 0 ? '0 · 无痛' : n === 10 ? '10 · 最剧烈' : n}</option>)}
          </select></label>
          <label>训练感受（选填）<textarea rows={3} maxLength={300} value={note} onChange={e => setNote(e.target.value)} /></label>
        </>}
        <button className="rh-primary" onClick={save}>{clock.completed ? '保存训练记录' : '未完成整组，返回'}</button>
      </> : <>
        <div className="rh-clock" data-paused={clock.paused}>
          <h3>{resting ? '组间休息' : move.name}</h3>
          <Dial clock={clock} length={length} reps={step.reps} />
          <p>{resting ? '下一组 · ' + move.name : '第 ' + clock.rep + ' / ' + step.reps + ' 次'} · 第 {clock.set} / {step.sets} 组</p>
        </div>
        <div className="rh-actions">
          <button className={length || clock.paused ? 'rh-primary' : 'rh-muted'} onClick={() => send(clock.paused ? 'resume' : 'pause')}>
            <Icon name={clock.paused ? 'play' : 'pause'} size={18} />{clock.paused ? '继续' : '暂停'}
          </button>
          {!length && !clock.paused && <button className="rh-primary" onClick={() => send('complete')}>完成本次</button>}
        </div>
        <div className="rh-actions">
          <button className="rh-muted" onClick={() => send('skip')}>{resting ? '跳过休息' : '跳过这组'}</button>
          <button className="rh-muted" onClick={() => send('finish')}>结束训练</button>
        </div>
        <p>{move.instructions}</p>
      </>}
    </div>
  </Sheet>
}

function Log({ data, date, update, ask }) {
  const [selected, setSelected] = useState(date)
  const days = weekEnding(date)
  const counts = new Map()
  for (const session of Object.values(data.sessions)) counts.set(session.date, (counts.get(session.date) ?? 0) + 1)
  const items = sessionsOn(data, selected).sort((a, b) => b.at - a.at)
  const weekTotal = days.reduce((sum, day) => sum + (counts.get(day) || 0), 0)
  return <section className="rh-stack rh-log">
    <div className="rh-row">
      <h2>近七日记录</h2>
      {weekTotal > 0 && <small>共 {weekTotal} 次</small>}
    </div>
    <div className="rh-week">{days.map(day => <button key={day} aria-pressed={selected === day} onClick={() => setSelected(day)}>
      <span>{day.slice(5).replace('-', '/')}</span><strong>{counts.get(day) || '–'}</strong>
    </button>)}</div>
    {!items.length && <p className="rh-no-log">{selected} 暂无训练记录</p>}
    {items.map(item => <div key={item.id} className="rh-record">
      <div className="rh-row">
        <div><strong>{item.name}</strong><small>{item.completed} / {item.total} 组 · {time(item.duration)}{item.pain != null ? ' · 疼痛 ' + item.pain + '/10' : ''}</small></div>
        <button aria-label={'删除记录 ' + item.name} onClick={() => {
          ask('删除这条训练记录？', () => update(d => { delete d.sessions[item.id] }))
        }}><Icon name="trash" size={17} /></button>
      </div>
      {item.note && <p>{item.note}</p>}
    </div>)}
  </section>
}

const planForMove = move => ({ name: move.name, steps: [defaultStep(move.id)] })

export default function Rehab({ data, update, date, region, muscleFilter }) {
  const moves = allMoves(data)
  const [muscle, setMuscle] = useState(muscleFilter)
  const [sheet, setSheet] = useState(() => {
    const id = muscleFilter?.moveId
    const move = id && muscleFilter.ids.includes(id) && moves.find(m => m.id === id)
    return move ? { mode: 'plan', plan: planForMove(move) } : null
  })
  const [question, setQuestion] = useState(null)
  const ask = (message, confirm) => setQuestion({ message, confirm })
  const plans = Object.values(data.plans)
  const close = () => setSheet(null)
  const start = plan => setSheet({ mode: 'guide', plan, date })
  const edit = plan => setSheet({ mode: 'plan', plan })
  const catalog = <Library key={region} moves={moves} region={region} muscleFilter={muscle} clearMuscle={() => setMuscle(null)}
    onPick={move => edit(planForMove(move))} editMove={initial => setSheet({ mode: 'move', initial })} />
  return <div className="rh">
    {muscleFilter && catalog}
    <section className="rh-stack rh-plans">
      <div className="rh-row"><h2>我的计划</h2>
        <button className="rh-primary" onClick={() => edit({ name: '', steps: [] })}><Icon name="plus" size={17} />新建计划</button>
      </div>
      {plans.map(plan => <div key={plan.id} className="rh-row rh-plan">
        <button className="rh-plan-name" onClick={() => edit(plan)}>
          <strong>{plan.name}</strong><small>{plan.steps.length} 个动作 · {totalSets(plan)} 组 · 编辑</small>
        </button>
        <button className="rh-icon" aria-label={'开始' + plan.name} disabled={!plan.steps.length || plan.steps.some(s => !moves.some(m => m.id === s.moveId))} onClick={() => start(plan)}>
          <Icon name="play" size={20} />
        </button>
      </div>)}
      {!plans.length && <div className="rh-empty">
        <Icon name="stretch" size={44} />
        <p>从动作库选择一个动作就能单独练习，也可以把几个动作存为计划。</p>
      </div>}
      <p className="rh-notice"><Icon name="info" size={17} />动作资料仅供参考。康复动作、强度与禁忌请先与医生或康复治疗师确认。</p>
    </section>
    <Log ask={ask} key={date} date={date} data={data} update={update} />
    {!muscleFilter && catalog}
    {sheet?.mode === 'move' && <MoveEditor ask={ask} initial={sheet.initial} update={update} close={close} plans={plans} />}
    {sheet?.mode === 'plan' && <Builder ask={ask} initial={sheet.plan} moves={moves} region={region} muscleFilter={muscle} update={update} close={close} start={start} />}
    {question && <Sheet title={question.message} onClose={() => setQuestion(null)}>
      <div className="rh-actions">
        <button className="rh-muted" onClick={() => setQuestion(null)}>取消</button>
        <button className="rh-danger" onClick={() => { setQuestion(null); question.confirm() }}>确认</button>
      </div>
    </Sheet>}
    {sheet?.mode === 'guide' && <Guide ask={ask} plan={sheet.plan} date={sheet.date} moves={moves} close={close} update={update} />}
  </div>
}
