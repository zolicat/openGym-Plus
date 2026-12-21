import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { showModal } from '../lib/modalBack.js'
import {
  GOAL_LIMITS, MEALS, NUTRIENTS, UNITS, findFoods, mealEntry, nutritionTotals, nutritionWeek,
  parseQuantity, readFood, repeatMeal, roundNutrient,
} from './NutritionData.js'
import { USDA } from './NutritionFoods.js'
import NutritionGuide from './NutritionGuide.jsx'
import FoodProfile, { FoodFilters, Priority } from './FoodProfile.jsx'
import { FOOD_GUIDANCE, GROUPS, GROUP_NOTES } from './NutritionGroups.js'
import { GI } from './NutritionGI.js'
import './Nutrition.css'

const uuid = () => globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2)
const fmt = value => Math.round(value * 10) / 10
const groupNames = new Map(Object.entries(GROUPS).map(([id, name]) => [name, id]))
const catalogue = [...new Set([...findFoods({}, USDA, ''), ...USDA])]
const mealIcons = { breakfast: 'sunrise', lunch: 'sun', dinner: 'moon', snack: 'apple' }
const measures = { ...NUTRIENTS, water: '饮水' }

function Scale({ id, value, goal, major = false }) {
  const calibrated = goal > 0
  const reading = calibrated ? Math.min(value, goal) : 0
  const props = calibrated && {
    'aria-label': measures[id],
    'aria-valuetext': value + ' / ' + goal + ' ' + UNITS[id] + (value > goal ? '，超过目标' : ''),
  }
  return <div className="nu-scale" data-major={major} data-set={calibrated}
    style={{ '--level': calibrated ? reading / goal * 100 + '%' : '0%' }}>
    {calibrated && (id === 'kcal'
      ? <div className="nu-energy-bar" role="meter" {...props} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={reading} />
      : <progress {...props} value={reading} max={goal} />)}
    {major && calibrated && <div className="nu-ticks" aria-hidden="true">
      {[0, 25, 50, 75, 100].map(n => <span key={n} style={{ left: n + '%' }}>{n}{n === 100 ? '%' : ''}</span>)}
    </div>}
  </div>
}

function Metric({ id, value, goal }) {
  const water = id === 'water'
  const over = goal > 0 && value > goal
  return <div className="nu-metric" data-metric={id} data-over={over}>
    {!water && <span>{measures[id]}</span>}
    <Scale id={id} value={value} goal={goal} major={water} />
    <span className="nu-value">
      {over && <i aria-label="超过目标" role="img">↑</i>}
      <b>{fmt(value)}</b>{goal ? ' / ' + goal : ''} {UNITS[id]}
    </span>
  </div>
}

function Energy({ value, goal }) {
  const over = goal > 0 && value > goal
  const status = !goal ? '未设目标' : over ? '超过目标' : Math.floor(value / goal * 100) + '%'
  return <div className="nu-energy" data-over={over}>
    <div className="nu-row">
      <div><strong>{Math.round(value)}</strong><small>{goal ? '/ ' + goal + ' ' : ''}千卡</small></div>
      <span>{status}</span>
    </div>
    <Scale id="kcal" value={value} goal={goal} major />
  </div>
}

function Trend({ week }) {
  const max = Math.max(1, ...week.days.map(day => day.kcal))
  return <section className="nu-card">
    <div className="nu-row"><h3>近 7 日摄入</h3><small>记录了 {week.count} 天</small></div>
    <div className="nu-week">
      {week.days.map(day => <div key={day.date} title={day.date}>
        <b>{day.logged ? Math.round(day.kcal) : '–'}</b>
        <i style={{ height: day.logged ? Math.max(3, day.kcal / max * 61) : 2 }} data-logged={day.logged} />
        <span>{day.date.slice(5).replace('-', '/')}</span>
      </div>)}
    </div>
    <small>{week.count ? '记录日平均 ' + week.average + ' 千卡，未记录的日期不参与计算。' : '记录一餐后，这里将显示每天的热量。'}</small>
  </section>
}

function Quantity({ label, value, onChange, suffix, hint, name }) {
  return <label className="nu-field"><span>{label}</span>
    <input name={name} inputMode="decimal" autoComplete="off" placeholder={hint || '0'} value={value ?? ''}
      onChange={event => onChange(event.target.value)} onFocus={event => event.currentTarget.select()} />
    <span>{suffix}</span>
  </label>
}

function Picker({ data, atlas, filters, setFilters, onPick, onFood }) {
  const { query, mine, group, level, band, limit } = filters
  const change = patch => setFilters({ ...filters, limit: 20, ...patch })
  const category = !mine && groupNames.get(query.trim())
  const browse = atlas || group || level || category
  const foods = useMemo(() => {
    if (!browse) return findFoods(data, USDA, query, mine)
    const items = query.trim() && !category ? findFoods({}, USDA, query) : catalogue
    return items.filter(food => {
      const info = FOOD_GUIDANCE[food.id]
      const gi = GI[food.id]
      return (!group || info.group === group) && (!category || info.group === category)
        && (!level || info.level === level)
        && (!band || (band === 'known' ? !!gi : gi?.band === band))
    })
  }, [data, query, mine, browse, category, group, level, band])
  return <>
    <div className="nu-search-box">
      <Icon name="magnifier" size={20} />
      <input type="search" className="nu-search" placeholder="搜索食物或分类，如燕麦、坚果" aria-label="搜索食物"
        value={query} onChange={event => change({ query: event.target.value })} />
    </div>
    {!mine && <FoodFilters group={group} level={level} onChange={change} />}
    {!atlas && <div className="nu-row">
      <button type="button" className="nu-alt" aria-pressed={mine}
        onClick={() => change({ mine: !mine, group: '', level: '' })}>我的食物</button>
      <button type="button" className="nu-action" onClick={() => onFood()}>＋ 录入营养标签</button>
    </div>}
    {atlas && <small>{GROUP_NOTES[group || category] || '一般成人日常选食参考 · 同类比较，点击查看依据。白肉指禽肉，鱼虾单列。'}</small>}
    <div className="nu-row nu-results">
      <small>{mine ? '自定义食物' : browse || query.trim() ? '找到 ' + foods.length + ' 种食物' : '最近与常用'} · 每 100 克</small>
      {atlas && <select aria-label="GI 分档" value={band} onChange={e => change({ band: e.target.value })}>
        <option value="">全部 GI</option><option value="known">有 GI 资料</option>
        {['低', '中', '高'].map(value => <option key={value} value={value}>{value} GI</option>)}
      </select>}
      {(group || level || query || band) && <button type="button" className="nu-action"
        onClick={() => change({ query: '', group: '', level: '', band: '' })}>清空筛选</button>}
    </div>
    {!foods.length && <p>{browse ? '没有匹配的食物，请更换分类或清空筛选。' : '暂未找到食物，可按包装上的营养标签录入。'}</p>}
    <div>
      {foods.slice(0, limit).map(food => {
        const info = FOOD_GUIDANCE[food.id]
        const gi = GI[food.id]
        return <div className="nu-row nu-line" key={food.id}>
          <button type="button" className="nu-food" onClick={() => onPick(food)}>
            <span className="nu-row"><b>{food.name}</b>{info && <Priority level={info.level} />}</span>
            <small>{info && GROUPS[info.group] + ' · '}{food.kcal} 千卡 · 蛋白质 {fmt(food.protein)} 克</small>
            {gi && <small>参考 GI {gi.value ?? ''} · {gi.band}</small>}
          </button>
          {Object.hasOwn(data.foods || {}, food.id)
            ? <button type="button" className="nu-action" onClick={() => onFood(food)}>编辑</button>
            : <span aria-hidden="true">›</span>}
        </div>
      })}
      {foods.length > limit && <button type="button" className="nu-action" onClick={() => change({ limit: limit + 20 })}>显示更多</button>}
    </div>
    <small>内置 {USDA.length} 种食物，支持中英文和 FDC 编号搜索。成分来自 USDA FoodData Central，由 DavidArthur2 整理（CC0 1.0）。各产品和做法有差异，请以实际标签为准。</small>
  </>
}

function Editor({ state, data, date, update, close }) {
  const ref = useRef(null)
  const [mode, setMode] = useState(state.mode)
  const [filters, setFilters] = useState({ query: '', group: '', level: '', band: '', mine: false, limit: 20 })
  const [meal, setMeal] = useState(state.meal)
  const [food, setFood] = useState(state.food)
  const [grams, setGrams] = useState(state.grams || '100')
  const [water, setWater] = useState(data.water?.[date] || '0')
  const [goals, setGoals] = useState(data.goals || {})
  const [kj, setKj] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const portions = ['nuts', 'seeds'].includes(FOOD_GUIDANCE[food?.id]?.group) ? [10, 15, 20, 30] : [50, 100, 150, 200]
  const titles = { pick: state.atlas ? '食物图鉴' : MEALS[meal] + ' · 添加食物',
    portion: state.id ? '编辑记录' : state.atlas ? '食物详情' : '记录份量',
    food: food?.id ? '编辑食物' : '录入食物', water: '调整饮水量', goals: '每日目标' }
  useEffect(() => showModal(ref.current), [])
  function changeMode(next) {
    setMode(next)
    setError('')
    setDeleting(false)
    setKj(false)
    ref.current.scrollTop = 0
  }
  function save(event) {
    event.preventDefault()
    if (mode === 'portion') {
      const weight = parseQuantity(grams, 10000)
      if (weight == null) return setError('请输入大于 0 且不超过 10,000 的克数。')
      update(draft => { draft.meals[state.id || uuid()] = mealEntry(date, meal, food, weight) })
    } else if (mode === 'food') {
      const nutrients = readFood(food, kj)
      if (!nutrients) return setError('请填写名称和全部数值。每项营养素为 0–100 克，热量为 0–1000 千卡或 0–4184 千焦。')
      const id = food.id || uuid()
      update(draft => { draft.foods[id] = nutrients })
      if (food.id) return changeMode('pick')
      setFood({ ...nutrients, id })
      return changeMode('portion')
    } else if (mode === 'water') {
      const amount = parseQuantity(water, 20000, true)
      if (amount == null) return setError('饮水量应在 0–20,000 毫升之间。')
      update(draft => { draft.water[date] = amount })
    } else if (mode === 'goals') {
      const next = {}
      for (const [key, label] of Object.entries(measures)) {
        if (!String(goals[key] ?? '').trim()) continue
        next[key] = parseQuantity(goals[key], GOAL_LIMITS[key])
        if (next[key] == null) return setError(label + '目标应大于 0 且不超过 ' + GOAL_LIMITS[key] + '，也可以留空。')
      }
      update(draft => { draft.goals = next })
    } else return
    close()
  }
  function remove() {
    if (!deleting) return setDeleting(true)
    if (mode === 'food') {
      update(draft => { delete draft.foods[food.id] })
      changeMode('pick')
    } else {
      update(draft => { delete draft.meals[state.id] })
      close()
    }
  }
  const weight = parseQuantity(grams, 10000)
  const returnToPicker = !state.id && ['food', 'portion'].includes(mode)
  const mealPicker = mode === 'portion' && <div className="nu-split">{Object.entries(MEALS).map(([id, label]) =>
    <button key={id} type="button" className="nu-alt" aria-pressed={meal === id} onClick={() => setMeal(id)}>{label}</button>)}</div>
  return <dialog ref={ref} className="nu-dialog" aria-label={titles[mode]} onCancel={close}>
    <form className="nu-stack" onSubmit={save} key={mode}>
      <div className="nu-row nu-editor-head"><h3>{titles[mode]}</h3>
        <button type="button" className="nu-action" onClick={close}>取消</button>
      </div>
      {mode === 'pick' && <Picker data={data} atlas={state.atlas} filters={filters} setFilters={setFilters}
        onPick={picked => { setGrams('100'); setFood(picked); changeMode('portion') }}
        onFood={picked => { setFood(picked || {}); changeMode('food') }} />}
      {mode === 'water' && <Quantity label="当日总量" value={water} onChange={setWater} suffix="毫升" />}
      {mode === 'goals' && <>
        <small>按需设置，留空即取消该目标。目标只用于记录对比。</small>
        {Object.entries(measures).map(([key, label]) => <Quantity key={key} label={label} value={goals[key]}
          onChange={value => setGoals({ ...goals, [key]: value })} suffix={UNITS[key]} hint="未设置" />)}
      </>}
      {mode === 'food' && <>
        <input aria-label="食物名称" className="nu-search" placeholder="食物名称" maxLength={60}
          value={food.name || ''} onChange={event => setFood({ ...food, name: event.target.value })} />
        <div className="nu-row"><b>每 100 克含量</b>
          <select aria-label="能量单位" value={kj ? 'kj' : 'kcal'} onChange={event => {
            const next = event.target.value === 'kj'
            const energy = parseQuantity(food.kcal, kj ? 4184 : 1000, true)
            if (energy !== null) setFood({ ...food, kcal: Math.round(energy * (next ? 4.184 : 1 / 4.184) * 100) / 100 })
            setKj(next)
          }}><option value="kcal">千卡 kcal</option><option value="kj">千焦 kJ</option></select>
        </div>
        {Object.entries(NUTRIENTS).map(([key, label]) => <Quantity key={key} label={label}
          value={food[key]} onChange={value => setFood({ ...food, [key]: value })}
          suffix={key === 'kcal' && kj ? '千焦' : UNITS[key]} hint="必填" />)}
        {food.id && <small>编辑或删除自定义食物不会改变过去的饮食记录。</small>}
      </>}
      {mode === 'portion' && <>
        <b>{food.name}</b>
        {food.english && <small>{food.english}</small>}
        <small>每 100 克含 {food.kcal} 千卡{food.id.startsWith('usda-') ? ' · USDA FDC ' + food.id.slice(5) : ' · 自定义'}</small>
        {!state.atlas && mealPicker}
        <Quantity label="食用份量" value={grams} suffix="克" onChange={setGrams} />
        <div className="nu-split">{portions.map(n =>
          <button type="button" className="nu-alt" key={n} aria-pressed={weight === n} onClick={() => setGrams(n)}>{n} 克</button>)}</div>
        <div className="nu-preview">{Object.entries(NUTRIENTS).map(([id, label]) =>
          <div key={id}><small>{label}</small><b>{weight ? fmt(food[id] * weight / 100) : '–'} {UNITS[id]}</b></div>)}</div>
      </>}
      {state.atlas && mode === 'portion' && <>
        <FoodProfile food={food} grams={weight} />
        <strong>选择餐次</strong>
        {mealPicker}
      </>}
      {error && <p className="nu-error" role="alert">{error}</p>}
      {mode !== 'pick' && <button className="nu-primary" type="submit">
        {mode === 'food' && !food.id ? '保存食物并选份量' : mode === 'portion' && !state.id ? '计入' + MEALS[meal] : '保存'}
      </button>}
      {!state.atlas && mode === 'portion' && <FoodProfile food={food} grams={weight} />}
      <div className="nu-row">
        {returnToPicker && <button type="button" className="nu-action" onClick={() => changeMode('pick')}>返回食物列表</button>}
        {(state.id || (mode === 'food' && food.id)) && <button type="button" className="nu-error" onClick={remove}>
          {deleting ? '确认删除' : mode === 'food' ? '删除食物' : '删除记录'}
        </button>}
      </div>
    </form>
  </dialog>
}

export default function Nutrition({ data, update, date }) {
  const [editor, setEditor] = useState(null)
  const goals = data.goals || {}
  const week = useMemo(() => nutritionWeek({ meals: data.meals }, date), [data.meals, date])
  const { entries, previousMeals } = week
  const daily = useMemo(() => nutritionTotals({ meals: entries.map(([, e]) => e), water: data.water }, date),
    [entries, data.water, date])
  return <div className="nu">
    <div className="nu-grid">
      <div className="nu-stack">
        <section className="nu-card nu-intake">
          <div className="nu-row"><h3>营养摄入</h3><button className="nu-action" onClick={() => setEditor({ mode: 'goals' })}>
            <Icon name="target" size={18} />每日目标
          </button></div>
          <Energy value={daily.kcal} goal={goals.kcal} />
          <div className="nu-macros">{['protein', 'carbs', 'fat'].map(key =>
            <Metric key={key} id={key} value={daily[key]} goal={goals[key]} />)}</div>
          <button type="button" className="nu-atlas nu-row" aria-label="食物图鉴"
            onClick={() => setEditor({ mode: 'pick', meal: 'lunch', atlas: true })}>
            <strong>食物图鉴</strong><small>{USDA.length} 种 · {Object.keys(GROUPS).length} 类</small><span aria-hidden="true">›</span>
          </button>
          <NutritionGuide onRecord={meal => setEditor({ mode: 'pick', meal })} />
        </section>
        <section className="nu-card nu-water">
          <div className="nu-row"><h3>饮水记录</h3><button className="nu-action" onClick={() => setEditor({ mode: 'water' })}>
            <Icon name="pencil" size={16} />调整
          </button></div>
          <Metric id="water" value={daily.water} goal={goals.water} />
          <div className="nu-split">{[150, 250, 500].map(n =>
            <button key={n} className="nu-alt" disabled={daily.water + n > 20000}
              onClick={() => update(draft => { draft.water[date] = (draft.water[date] || 0) + n })}>＋{n} ml</button>)}</div>
        </section>
      </div>
      <section className="nu-card nu-meals">
        <div className="nu-row"><h3>分餐记录</h3><small>共 {entries.length} 项</small></div>
        {Object.entries(MEALS).map(([meal, label]) => {
          const items = entries.filter(([, e]) => e.meal === meal)
          const kcal = roundNutrient(items.reduce((sum, [, e]) => sum + e.kcal * e.grams / 100, 0))
          return <div key={meal} className="nu-meal" data-meal={meal}>
            <div className="nu-row nu-meal-head">
              <div className="nu-meal-name">
                <Icon name={mealIcons[meal]} size={20} />
                <div><b>{label}</b><small>{items.length ? Math.round(kcal) + ' 千卡' : '未记录'}</small></div>
              </div>
              {!items.length && previousMeals.has(meal) &&
                <button className="nu-action" aria-label={'沿用昨天的' + label}
                  onClick={() => update(draft => repeatMeal(draft.meals, date, meal, uuid))}>沿用昨天</button>}
              <button className="nu-alt" aria-label={'添加' + label} onClick={() => setEditor({ mode: 'pick', meal })}>＋ 添加</button>
            </div>
            {items.map(([id, entry]) => {
              const energy = fmt(entry.kcal * entry.grams / 100)
              return <button key={id} className="nu-row nu-entry"
                onClick={() => setEditor({ mode: 'portion', meal, id, grams: entry.grams, food: { ...entry, id: entry.foodId } })}>
                <span>{entry.name}</span>
                <small><data value={entry.grams}>{entry.grams} 克</data> · <data value={energy}>{energy} 千卡</data> ›</small>
              </button>
            })}
          </div>
        })}
      </section>
      <Trend week={week} />
    </div>
    {editor && <Editor state={editor} data={data} date={date} close={() => setEditor(null)} update={update} />}
  </div>
}
