import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { loggedCalories } from './NutritionData.js'
import './strip.css'

const paths = {
  posture: 'M5 3v18M9 21h11M15 8v5l-3 7M15 13l3 7M10 10l5-2 5 2M17 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  nutrition: 'M5 3v5a3 3 0 0 0 6 0V3M8 3v18M19 21V3c-3 2-4 5-4 10h4',
  rehab: 'M2 12h5l3-8 4 16 3-8h5',
  recovery: 'M21 13A9 9 0 1 1 11 3a7.5 7.5 0 0 0 10 10Z',
  anatomy: 'M9.5 4.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0 M3 8l9 2 9-2 M12 10v4l-5 7 M12 14l5 7',
  weekly: 'M5 4h16v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8h2m0-4v13m4-9h8M9 12h3m3 0h2M9 16h3m3 0h2',
  packs: 'M3 7l9-5 9 5-9 5z M3 12l9 5 9-5 M3 17l9 5 9-5',
  back: 'M14 5l-7 7 7 7', next: 'M10 5l7 7-7 7',
}
export function Mark({ name, size = 22 }) {
  return <svg height={size} width={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}
export const sections = { nutrition: '饮食', rehab: '康复', posture: '形体', recovery: '恢复', anatomy: '人体图', packs: '资料库', weekly: '本周观点' }

export default function WellnessStrip({ S, date }) {
  const nav = useNavigate()
  const calories = useMemo(() => loggedCalories(S.fitMeals, date), [S.fitMeals, date])
  const sessions = useMemo(() => Object.values(S.fitSessions || {}).filter(s => s.date === date).length, [S.fitSessions, date])
  const labels = {
    nutrition: calories !== null ? calories + ' 千卡' : '记录三餐', rehab: sessions ? sessions + ' 次记录' : '动作与计划',
    recovery: S.fitRecovery?.[date] ? '已记录' : '今日状态', anatomy: '肌群与部位',
  }
  return <nav className="og-strip" aria-label="健康">
    {Object.entries(labels).map(([id, line]) => <button key={id} type="button" onClick={() => nav('/wellness?tab=' + id)}>
      <i className="og-entry"><Mark name={id} size={21} /></i><strong>{sections[id]}</strong><span>{line}</span>
    </button>)}
    <button type="button" className="og-brief" aria-label="形体训练" onClick={() => nav('/wellness?tab=posture')}>
      <Mark name="posture" size={19} /><strong>形体训练</strong><span>动作分解与自查</span><Mark name="next" size={16} />
    </button>
    <button type="button" className="og-brief" aria-label="本周观点" onClick={() => nav('/wellness?tab=weekly')}>
      <Mark name="weekly" size={19} /><strong>本周观点</strong><span>周日 18:00</span><Mark name="next" size={16} />
    </button>
  </nav>
}
