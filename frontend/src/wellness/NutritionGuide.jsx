import { useState } from 'react'
import { MEALS } from './NutritionData.js'
import { GUIDES, GUIDE_KEY } from './NutritionGuides.js'

const topics = ['三餐搭配', '每日分量', '油盐饮水']

function Amounts({ rows }) {
  return <dl className="nu-guide-amounts">
    {rows.map(([name, value, example]) => <div key={name}>
      <dt>{name}{example && <small>{example}</small>}</dt><dd>{value}</dd>
    </div>)}
  </dl>
}

function initialGuide() {
  try {
    const id = window.localStorage.getItem(GUIDE_KEY)
    return GUIDES.find(guide => guide.id === id) ?? GUIDES[0]
  } catch {
    return GUIDES[0]
  }
}

export default function NutritionGuide({ onRecord }) {
  const [topic, setTopic] = useState(topics[0])
  const [guide, setGuide] = useState(initialGuide)
  function selectGuide(next) {
    setGuide(next)
    try {
      window.localStorage.setItem(GUIDE_KEY, next.id)
    } catch {
      // Reading the guide still works when device storage is disabled.
    }
  }
  return <details className="nu-guide">
    <summary aria-label="饮食指南"><strong>饮食指南</strong><small>{guide.edition}</small></summary>
    <div className="nu-stack">
      <div className="nu-guide-standards" role="group" aria-label="参考标准">
        {GUIDES.map(option => <button type="button" key={option.id}
          aria-pressed={guide.id === option.id} onClick={() => selectGuide(option)}>{option.name}</button>)}
      </div>
      <div className="nu-split" role="group" aria-label="饮食指南分类">
        {topics.map(name => <button type="button" className="nu-alt" key={name}
          aria-pressed={topic === name} onClick={() => setTopic(name)}>{name}</button>)}
      </div>
      {topic === '三餐搭配' && <>
        <p>{guide.intro}</p>
        <div className="nu-guide-examples">
          {guide.meals.map(([meal, description]) => <div className="nu-row" key={meal}>
            <div><strong>{MEALS[meal]}</strong><small>{description}</small></div>
            <button type="button" className="nu-action" aria-label={'记录' + MEALS[meal]}
              onClick={() => onRecord(meal)}>记录<span aria-hidden="true">＋</span></button>
          </div>)}
        </div>
        <small>{guide.tip}</small>
      </>}
      {topic === '每日分量' && <>
        <p>{guide.context}</p>
        <Amounts rows={guide.portions} />
        <small>{guide.portionNote}</small>
      </>}
      {topic === '油盐饮水' && <>
        <strong>{guide.limitTitle}</strong>
        <Amounts rows={guide.limits} />
        <small>{guide.limitNote}</small>
        <strong>{guide.waterTitle}</strong>
        <p>{guide.water}</p>
        <small>{guide.waterNote}</small>
      </>}
      <small className="nu-guide-source">{guide.source}。仅供一般健康成人参考，不会修改每日目标。</small>
    </div>
  </details>
}
