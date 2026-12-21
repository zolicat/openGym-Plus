import { useEffect, useMemo, useRef, useState } from 'react'
import { showModal } from '../lib/modalBack.js'
import { useNavigate } from 'react-router-dom'
import { MOBILE } from '../lib/mobile.js'
import { healthStatus, loadHealth, onHealthChange } from '../lib/health-sync.js'
import { authorizedVitals } from '../lib/health-caps.ts'
import { isOn } from '../lib/modules.js'
import { journalMetrics, offsetDay, readRecovery, recentReadings } from './journal.js'
import { REHAB_REGIONS, sessionsOn } from './RehabData.js'
import { loggedCalories } from './NutritionData.js'
import Icon from '../components/Icon.jsx'
import './Recovery.css'

const metricIcons = { fatigue: 'battery', pain: 'target', rom: 'ruler', sleep: 'moon', pulse: 'heart' }

function Chart({ data, date, region }) {
  const [metric, choose] = useState('fatigue')
  const [selection, select] = useState(null)
  const regional = metric === 'pain' || metric === 'rom'
  const areas = new Set()
  if (regional) {
    if (region) areas.add(region)
    for (let i = 0; i < 7; i++) {
      const entry = data.recovery[offsetDay(date, -i)]
      if (entry?.[metric] != null) areas.add(entry.region || '')
    }
  }
  const area = areas.has(selection) ? selection : areas.values().next().value
  const days = recentReadings(data, date, metric, area || undefined)
  const [, limit, unit] = journalMetrics[metric]
  const hasReadings = days.some(d => d.value != null)
  const max = metric === 'pain' || metric === 'fatigue' ? limit : Math.ceil(Math.max(1, ...days.map(d => d.value ?? 0)))
  return <div className="og-panel rc-trend">
    <div className="og-line"><h2>最近七天</h2>
      <select aria-label="趋势指标" value={metric} onChange={e => { choose(e.target.value); select(null) }}>
        {Object.entries(journalMetrics).map(([id, [title]]) => <option key={id} value={id}>{title}</option>)}
      </select>
    </div>
    {areas.size > 1 && <label>趋势部位<select aria-label="趋势部位" value={area} onChange={e => select(e.target.value)}>
      {[...areas].map(id => <option key={id} value={id}>{REHAB_REGIONS[id] || '未选部位'}</option>)}
    </select></label>}
    <p className="og-muted">
      {regional && areas.size === 1 && (REHAB_REGIONS[area] || '未选部位') + ' · '}
      {hasReadings ? '0–' + max + ' ' + unit + ' · 横线表示未记录' : '暂无记录'}
    </p>
    <div className="og-chart">
      {days.map(({ day, value }) => <div key={day} data-measured={value != null} data-zero={value === 0}><b>{value ?? '–'}</b>
        <span><i style={{ height: value == null ? 0 : value / max * 100 + '%' }} /></span>
        <small>{day.slice(5).replace('-', '/')}</small>
      </div>)}
    </div>
  </div>
}

function Edit({ entry, region, save, close }) {
  const ref = useRef(null)
  useEffect(() => showModal(ref.current), [])
  const [fields, set] = useState(entry || { region })
  const [error, fail] = useState('')
  const bind = k => ({ value: fields[k] ?? '', onChange: e => set({ ...fields, [k]: e.target.value }) })
  return <dialog ref={ref} className="og-modal rc-edit" aria-label="恢复记录" onCancel={close}>
    <form className="og-panel" onSubmit={e => {
      e.preventDefault()
      try { save(readRecovery(fields)) } catch (err) { fail(err.message) }
    }}>
      <div className="og-line"><h2>恢复记录</h2><button type="button" className="og-soft" onClick={close}>取消</button></div>
      <label>关注部位<select {...bind('region')}><option value="">不限定部位</option>
        {Object.entries(REHAB_REGIONS).map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>
      {Object.entries(journalMetrics).map(([k, [name, max, unit]]) => <label key={k}>{name} · {unit}
        <input type="number" inputMode="decimal" min={k === 'pulse' ? 1 : 0} max={max} step="0.01" placeholder={'选填，最高 ' + max} {...bind(k)} /></label>)}
      <p className="og-muted">疲劳和疼痛按 0 到 10 分自评，0 表示没有。活动角度只填写已测得的数值。</p>
      <textarea aria-label="恢复备注" rows={3} maxLength={500} placeholder="备注，例如左右侧或活动方向" {...bind('note')} />
      {error && <p role="alert">{error}</p>}
      <button className="og-primary">保存记录</button>
    </form>
  </dialog>
}

function Vitals({ date }) {
  const [vitals, set] = useState(null)
  const nav = useNavigate()
  useEffect(() => {
    if (!MOBILE) return
    let generation = 0
    const refresh = async () => {
      const current = ++generation
      try {
        const h = await loadHealth()
        const visible = h?.readVitals ? authorizedVitals(h, await healthStatus()) : null
        if (generation === current) set(visible?.days[date] ?? null)
      } catch { if (generation === current) set(null) }
    }
    const visibility = () => { if (document.hidden) { generation++; set(null) } else refresh() }
    const stop = onHealthChange(refresh)
    document.addEventListener('visibilitychange', visibility)
    refresh()
    return () => { generation++; stop(); document.removeEventListener('visibilitychange', visibility) }
  }, [date])
  if (!MOBILE) return null
  return <div className="og-panel">
    <div className="og-line"><h2>设备健康数据</h2><button className="og-soft" onClick={() => nav('/settings/integrations')}>管理授权</button></div>
    {vitals && <div className="og-numbers">
      <span>睡眠<b>{vitals.sleepMin != null ? (vitals.sleepMin / 60).toFixed(1) + ' h' : '–'}</b></span>
      <span>静息心率<b>{vitals.rhr ?? '–'}</b></span><span>步数<b>{vitals.steps ?? '–'}</b></span>
    </div>}
    <p className="og-muted">{!vitals && '当天暂无已授权的数据。'}此栏仅在本机显示，不会写入恢复日记。</p>
  </div>
}

export default function Recovery({ S, date, data, update, region }) {
  const entry = data.recovery[date]
  const [edit, editing] = useState(false)
  const [confirm, asking] = useState(false)
  const weight = S.bodyweight?.filter(b => b.d === date).at(-1)
  const calories = useMemo(() => loggedCalories(data.meals, date), [data.meals, date])
  const workouts = S.workouts.filter(w => w.d === date)
  const sessions = sessionsOn(data, date)
  const area = entry?.region || region
  return <div className="og-split rc">
    <div className="og-stack">
      <div className="og-panel rc-journal">
        <div className="og-line"><h2>恢复日记</h2>{entry && <button className="og-soft" onClick={() => editing(true)}><Icon name="pencil" size={16} />编辑</button>}</div>
        {entry ? <>
          {entry.region && <strong>{REHAB_REGIONS[entry.region]}</strong>}
          <div className="rc-metrics">
            {Object.entries(journalMetrics).map(([key, [name, , unit]]) => entry[key] != null &&
              <div key={key} className="og-pair">
                <span><Icon name={metricIcons[key]} size={19} />{name}</span>
                <b>{entry[key]} <small>{unit}</small></b>
              </div>)}
          </div>
          {entry.note && <p className="rc-note">{entry.note}</p>}
          {confirm ? <div className="og-line">
            <button className="og-soft" onClick={() => asking(false)}>取消</button>
            <button className="og-soft rc-delete" onClick={() => { update(d => { delete d.recovery[date] }); asking(false) }}>确认删除当天日记</button>
          </div> : <button className="og-soft rc-delete" onClick={() => asking(true)}><Icon name="trash" size={16} />删除记录</button>}
        </> : <>
          <p className="rc-empty"><Icon name="moon" size={33} />记录睡眠、疲劳、局部疼痛或活动度，跟踪训练后的变化。</p>
          <button className="og-primary" onClick={() => editing(true)}><Icon name="plus" size={17} />添加恢复记录</button>
        </>}
        <p className="og-muted">手动记录会随档案备份。已配对服务器时也会随档案同步。</p>
      </div>
      {isOn(S, 'health') && <Vitals date={date} />}
    </div>
    <div className="og-stack">
      <div className="og-panel">
        <h2>当日概览</h2>
        <div className="og-numbers rc-counts">
          <span>训练<b>{workouts.length} 次</b></span><span>康复<b>{sessions.length} 次</b></span>
          <span>摄入<b>{calories ?? '–'} 千卡</b></span>
        </div>
        {weight && <div className="og-pair">体重<b>{weight.w} {S.unit}</b></div>}
        {sessions.map(s => <div key={s.id} className="og-pair">{s.name}<b>{s.completed} / {s.total} 组</b></div>)}
      </div>
      <Chart data={data} date={date} region={area || undefined} />
    </div>
    {edit && <Edit region={region} entry={entry} close={() => editing(false)} save={next => {
      update(d => { d.recovery[date] = next }); editing(false); asking(false)
    }} />}
  </div>
}
