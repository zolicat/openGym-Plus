import { useEffect, useRef, useState } from 'react'
import { lessons } from './PostureData.js'
import './Posture.css'

function Figure({ lesson, step }) {
  const [sx,sy,hx,hy,kx,ky,ax,ay,ex,ey,wx,wy] = lesson.frames[step]
  const seated = ['desk','chest','rise'].includes(lesson.key)
  const supported = ['squat','calf'].includes(lesson.key)
  const lean = (sx-hx) * .27
  return <svg className="pt-figure" viewBox="0 0 320 220" role="img" aria-label={lesson.name+'侧面示意，第'+(step+1)+'步'}>
    <g stroke="var(--og-line)" strokeWidth="1">
      {Array.from({ length: 17 }, (_, i) => <path key={i} d={'M13 '+(12+i*12)+' h'+(i%4?5:12)} />)}
      <path d="M32 201H300M160 9V201" strokeDasharray="3 4" />
    </g>
    <g fill="none" stroke="var(--og-muted)" strokeWidth="4" strokeLinejoin="round">
      {seated && <path d="M82 85V145H145V199M82 145V199"/>}
      {supported && <path d="M213 199V89H217V141H271V199"/>}
      {lesson.key==='wall' && <path d="M233 14V199H292"/>}
      {lesson.key==='desk' && <path d="M160 124H263V199M229 124V103M213 101V52H218V101Z"/>}
    </g>
    <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path strokeWidth="8" d={`M${sx} ${sy}l${lean} -12`} />
      <circle fill="currentColor" cx={sx+lean+2} cy={sy-16} r="9"/>
      <path strokeWidth="6" d={`M${sx+lean+9} ${sy-16}l3 3`}/>
      <path strokeWidth="16" d={`M${hx} ${hy}L${kx} ${ky}`}/>
      <path strokeWidth="12" d={`M${kx} ${ky}L${ax} ${ay}`}/>
      <path strokeWidth="9" d={`M${ax-2} ${ay+5}L${ax+18} 196`}/>
      <path strokeWidth="21" d={`M${sx} ${sy+3}L${hx} ${hy}`}/>
      <path stroke="var(--og-panel)" strokeWidth="13" d={`M${sx} ${sy}L${ex} ${ey}L${wx} ${wy}`}/>
      <path strokeWidth="9" d={`M${sx} ${sy}L${ex} ${ey}L${wx} ${wy}`}/>
    </g>
    {[[sx,sy],[hx,hy],[kx,ky],[ax,ay]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3" fill="var(--acc)" />)}
  </svg>
}

export default function Posture() {
  const [index, setIndex] = useState(0)
  const [step, setStep] = useState(0)
  const [running, play] = useState(false)
  const [problem, setProblem] = useState(null)
  const [done, setDone] = useState([])
  const lesson = lessons[index]
  const demo = useRef(null)
  function showDemo() {
    demo.current?.scrollIntoView?.({ block: 'center' })
  }
  function select(i) {
    play(false); setStep(0); setProblem(null); setIndex(i)
  }
  useEffect(() => {
    if (!running) return
    const pause = () => { if (document.hidden) play(false) }
    const id = setTimeout(() => {
      if (step === 2) play(false)
      else setStep(step + 1)
    }, 3600)
    document.addEventListener('visibilitychange', pause)
    return () => { clearTimeout(id); document.removeEventListener('visibilitychange', pause) }
  }, [running, step])
  return <div className="pt-course">
    <div className="og-line"><h2>日常姿势与控制</h2><span>本次练习　{done.length} / {lessons.length}</span></div>
    <p>姿势可以变换。先找舒服、有支撑的位置，保持自然呼吸。椅子要稳固、无轮、防滑。出现疼痛、头晕或麻木时立即停止。</p>
    <div className="pt-menu">{lessons.map((l,i) =>
      <button key={l.key} aria-pressed={index===i} onClick={()=>select(i)}>
        <small>{done.includes(i)?'✓ 已练习':'0'+(i+1)+'　'+l.area}</small>{l.name}
      </button>)}</div>
    <div className="pt-frame">
      <section ref={demo}>
        <h3>{lesson.name} · {lesson.focus}</h3>
        <Figure lesson={lesson} step={step} />
        <div className="pt-menu">{['准备','动作','收尾'].map((name,i)=>
          <button key={name} onClick={()=>{play(false);setStep(i)}} aria-pressed={i===step}>{name}</button>)}</div>
        <p role="status">{lesson.tips[step]}</p>
        <button className="pt-primary" onClick={()=>{if (!running && step===2) setStep(0);play(!running)}}>{running?'暂停分解':step===2?'重新演示':'分步演示'}</button>
      </section>
      <section>
        <h3>对镜自查</h3>
        <p>按自己的速度试一次。你遇到了哪种情况？</p>
        {lesson.check.map(([issue],i)=><button key={issue} className="pt-issue" aria-pressed={problem===i}
          onClick={()=>{play(false);setProblem(i)}}>{issue}<span>{problem===i?'−':'＋'}</span></button>)}
        {problem!==null && <div className="pt-hint" role="status">
          <b>试试这样调整</b><p>{lesson.check[problem][1]}</p>
          <button onClick={()=>{setStep(0);play(true);showDemo()}}>再看分解 ↻</button>
        </div>}
        <button className="pt-primary" disabled={done.includes(index)} onClick={()=>{play(false);setDone([...done,index])}}>
          {done.includes(index)?'✓ 本次已练习':'标记已练习'}</button>
        <button className="pt-next" onClick={()=>{select((index+1)%lessons.length);showDemo()}}>下一项　{lessons[(index+1)%lessons.length].name} →</button>
      </section>
    </div>
    <p>本页只做动作教学与自查，本次进度离开页面后清空。近期受伤、术后或已有活动限制，请先咨询康复专业人员。</p>
    <a href={lesson.source[1]} target="_blank" rel="noreferrer">{lesson.source[0]} ↗</a>
    <a href="https://www.cuh.nhs.uk/patient-information/myth-busting-about-posture-core-stability-and-lifting/" target="_blank" rel="noreferrer">剑桥大学医院 · 姿势与活动 ↗</a>
  </div>
}
