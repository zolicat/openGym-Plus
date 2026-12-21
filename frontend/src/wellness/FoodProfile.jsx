import { FOOD_GUIDANCE, GROUPS, GROUP_NOTES, LEVELS } from './NutritionGroups.js'
import { GI, giLabel } from './NutritionGI.js'
import { MEASURES, MICROS } from './NutritionMicros.js'

export function Priority({ level }) {
  return <span className="nu-priority" data-level={level}>
    {level === 'avoid' && <span aria-hidden="true">! </span>}{LEVELS[level]}
  </span>
}

export function FoodFilters({ group, level, onChange }) {
  return <div className="nu-filters">
    <select aria-label="食物分类" value={group} onChange={e => onChange({ group: e.target.value })}>
      <option value="">全部分类</option>
      {Object.entries(GROUPS).map(([key, name]) => <option value={key} key={key}>{name}</option>)}
    </select>
    <select aria-label="健康优先级" value={level} onChange={e => onChange({ level: e.target.value })}>
      <option value="">健康优先级</option>
      {Object.entries(LEVELS).map(([key, name]) => <option value={key} key={key}>{name}</option>)}
    </select>
  </div>
}

function amount(per100, grams, unit) {
  if (per100 == null) return '暂无数据'
  if (!grams) return '–'
  const n = per100 * grams / 100
  return (n > 0 && n < 0.01 ? '<0.01' : Math.round(n * 100) / 100) + ' ' + unit
}

function Readings({ rows, grams }) {
  return <dl className="nu-readings">
    {rows.map(({ key, label, value, unit }) => <div key={key}>
      <dt>{label}</dt>
      <dd>{amount(value, grams, unit)}</dd>
    </div>)}
  </dl>
}

export default function FoodProfile({ food, grams }) {
  const info = FOOD_GUIDANCE[food.id]
  const values = MICROS[food.id]
  if (!info || !values) return <small>自定义食物仅按你录入的标签计算，暂无分级或 GI 资料。</small>

  const rows = MEASURES.map(([key, label, unit, daily], i) => ({
    key, label, unit, value: values[i], daily,
  }))
  const vitamins = rows.filter(item => item.daily && item.value > 0)
    .sort((a, b) => b.value / b.daily - a.value / a.daily).slice(0, 2)
  const ref = GI[food.id]
  const gi = giLabel(food, info.group)
  return <section className="nu-profile" aria-label="食物特点">
    <div className="nu-row">
      <strong>{food.name} · {GROUPS[info.group]}</strong>
      <Priority level={info.level} />
    </div>
    <p>{info.reason}</p>
    <div className="nu-gi">
      <div className="nu-row"><span>血糖生成指数 GI</span><b>{gi}</b></div>
      {ref && <small>同类参考 · {ref.sample}{ref.value == null ? '，仅有分档' : ''}</small>}
      {!ref && <small>{gi === '不适用' ? '可利用碳水很少，通常不测 GI。' : '缺少匹配该品种或做法的可靠数据。'}</small>}
    </div>
    <div className="nu-row"><strong>主要含量</strong><small>{grams ? '本份 ' + grams + ' 克' : '请输入有效份量'}</small></div>
    <Readings rows={rows.slice(0, 4)} grams={grams} />
    {vitamins.length > 0 && <>
      <small>主要维生素 · 按参考值占比选出</small>
      <Readings rows={vitamins} grams={grams} />
    </>}
    <details>
      <summary>维生素、矿物质与其他成分</summary>
      <small>维生素</small><Readings rows={rows.slice(4, 15)} grams={grams} />
      <small>矿物质</small><Readings rows={rows.slice(15, 21)} grams={grams} />
      <small>其他成分</small><Readings rows={rows.slice(21)} grams={grams} />
      <small>总糖含食物中天然存在的糖，不能用来推算添加糖。未报告的值显示为「暂无数据」。</small>
    </details>
    <details>
      <summary>分级与数据来源</summary>
      <p>供一般健康成人比较同类食物。应用依据《中国居民膳食指南（2022）》和 WHO 建议整理，综合考虑加工方式、盐、糖和脂肪等。「不建议」指不建议作为日常选择。GI 不单独决定优先级。</p>
      {GROUP_NOTES[info.group] && <p>{GROUP_NOTES[info.group]}</p>}
      <p>GI 以葡萄糖为 100，按 WS/T 652—2019 分级。低 ≤55，中 &gt;55 至 70，高 &gt;70。品种、成熟度、烹调和实际份量都会影响餐后血糖。数值仅供同类食物参考。</p>
      {ref && <p>GI 资料 · {ref.source}</p>}
      <p>成分 · USDA FoodData Central，FDC {food.id.slice(5)}。采用 DavidArthur2 整理的每 100 克数据，按本份换算。主要维生素按美国 FDA 标签每日参考值占比排序，仅比较单位匹配的项目，不用作个人目标。</p>
    </details>
  </section>
}
