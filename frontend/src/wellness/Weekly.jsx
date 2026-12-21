import { useEffect, useState } from 'react'
import { editions } from './WeeklyEditions.js'
import { loadWeekly } from './weekly-native.js'
import './Weekly.css'

const labels = { editorial: '编辑精选', basic: '研究索引', ai: '千问解读' }
const topics = ['运动', '饮食', '健康']
const tips = {
  '随机试验': '对照两组实际差距和不良反应，检查随访时长。短期效果不保证长期获益。',
  '随访研究': '参与者的健康状况和生活习惯也可能影响结果。不要直接把相关性当作干预效果。',
  '观察研究': '人群之间的差异可能来自其他因素。要判断先后顺序和因果，还需要进一步证据。',
  '系统综述': '留意纳入研究的质量、结果是否一致，以及平均效果能否代表与你相似的人。',
}
const actions = {
  '运动': '核对受试者的年龄、训练基础和运动强度，别直接照搬试验处方。',
  '饮食': '关注吃了多少、用什么替换了什么，结合整周饮食看结果。',
  '健康': '先看研究人群和绝对风险。不要据此自行改变治疗。',
}

function Study({ card, issue }) {
  const older = Date.parse(issue) - Date.parse(card.date) >= 7 * 86400000
  return <article className="weekly-card">
    <div className="weekly-meta">
      <span className="weekly-topic">{card.topic}</span>
      <span>{card.design}</span>
      <time dateTime={card.date}>{older && '近期回看 · '}{card.date}</time>
    </div>
    <h3>{card.heading || card.title}</h3>
    <p className="weekly-source">{card.journal}</p>
    {card.finding && <p>{card.finding}</p>}
    <p><b>{card.caution ? '怎样理解' : '阅读提示'}</b>{card.caution || tips[card.design]}</p>
    <div className="weekly-action"><b>日常参考</b>{card.action || actions[card.topic]}</div>
    <footer>
      <a href={'https://doi.org/' + card.doi} target="_blank" rel="noopener noreferrer">查看原文 ↗</a>
      {card.pmid && <a href={'https://pubmed.ncbi.nlm.nih.gov/' + card.pmid + '/'} target="_blank" rel="noopener noreferrer">PubMed ↗</a>}
      <details><summary>文献信息</summary><p lang="en">{card.title}</p><small>DOI {card.doi}</small></details>
    </footer>
  </article>
}

export default function Weekly({ requested }) {
  const [api, setApi] = useState(null)
  const [state, setState] = useState({})
  const [current, setCurrent] = useState(editions[0])
  const [history, setHistory] = useState(false)
  const [options, setOptions] = useState(false)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const dates = [...new Set([...editions.map(e => e.issue), ...(state.dates || [])])].sort().reverse()

  async function choose(date, client = api, index = state) {
    const record = index.dates?.includes(date) && client ? (await client.dispatch({ action: 'read', issue: date })).item : null
    const item = record || editions.find(e => e.issue === date)
    if (item?.cards?.length) setCurrent(item)
    else setNotice('本期尚未就绪，可查看往期或稍后更新。')
    setHistory(false)
  }

  useEffect(() => {
    let stopped = false
    async function refresh(initial) {
      const { api: client } = await loadWeekly()
      if (stopped || !client) return
      const status = await client.status()
      const index = await client.dispatch({ action: 'index' })
      if (stopped) return
      setApi(() => client)
      setState({ ...status, ...index })
      if (initial || !document.hidden) {
        const latest = [index.dates[0], editions[0].issue].filter(Boolean).sort().pop()
        await choose(requested || latest, client, index)
      }
    }
    const reload = () => { if (!document.hidden) refresh(false).catch(() => setNotice('请检查本机周报存档。')) }
    refresh(true).catch(() => setNotice('周报服务暂不可用，仍可阅读内置精选。'))
    document.addEventListener('visibilitychange', reload)
    return () => { stopped = true; document.removeEventListener('visibilitychange', reload) }
  }, [requested])

  async function run(action, date) {
    setBusy(action)
    setNotice('')
    try {
      if (action === 'choose') return await choose(date)
      if (action === 'enable') {
        const status = await api.setEnabled({ enabled: !state.enabled })
        setState(s => ({ ...s, ...status }))
        setNotice(status.enabled ? '已开启，每周日按设备当地时间发布。' : '已停止自动更新和通知，往期已保留。')
      } else if (action === 'preview') {
        const { sent } = await api.testNotification()
        setNotice(sent ? '已发送测试通知，点通知可返回本周观点。' : '请在系统设置允许通知。')
      } else if (action === 'settings' || action === 'exact') {
        await api.openSettings({ exact: action === 'exact' })
      } else {
        const result = await api.dispatch({ action })
        if (action === 'configure') {
          if (!result?.saved) return
          setState(s => ({ ...s, configured: true }))
          setNotice('已安全保存。点「更新本期」验证解读。')
        } else {
          setState(s => ({ ...s, configured: result.configured, dates: result.dates, current: result.current, error: result.error }))
          if (action === 'prepare') {
            setCurrent(result.item)
            setHistory(false)
            setNotice(result.configured && result.item.mode === 'basic'
              ? '未取得完整 AI 解读，已保留文献索引。请检查密钥或额度后重试。' : '本期已保存在本机。')
          } else setNotice('已移除周报密钥，保留往期。')
        }
      }
    } catch (e) {
      setNotice(e?.message && /^[\u4e00-\u9fff]/.test(e.message) ? e.message : '操作未完成，请检查网络或系统权限。')
    } finally { setBusy('') }
  }
  const missing = topics.filter(t => !current.cards.some(c => c.topic === t))
  const next = state.next && new Date(state.next)
  return <section className="weekly" aria-label="本周观点">
    <header className="weekly-head">
      <div className="weekly-meta"><span className="weekly-led" data-on={state.enabled} />
        {state.enabled ? '已订阅' : '每周日'} · 18:00
        <button aria-expanded={history} disabled={!!busy} onClick={() => setHistory(!history)}>往期观点　{dates.length} 期 {history ? '−' : '+'}</button>
      </div>
      {history && <div className="weekly-archive">{dates.map(date =>
        <button key={date} className="og-soft" aria-pressed={date === current.issue} disabled={!!busy}
          onClick={() => run('choose', date)}>{date}</button>)}</div>}
      <h2><time>{current.issue.replaceAll('-', '.')}</time><span>{labels[current.mode]} · {current.cards.length} 篇</span></h2>
      {current.issue < state.current && <p className="og-muted">正在阅读往期。本期发布日期为 {state.current}。</p>}
      {api && <>
        <div className="weekly-keys">
          <button className={state.enabled ? 'og-soft' : 'og-primary'} disabled={!!busy} onClick={() => run('enable')}>{state.enabled ? '关闭周日推送' : '开启周日推送'}</button>
          <button className="og-soft" disabled={!!busy} onClick={() => run('prepare')}>{busy === 'prepare' ? '检索中…' : '更新本期'}</button>
          <button className="og-soft" aria-expanded={options} onClick={() => setOptions(!options)}>AI 设置</button>
        </div>
        <p className="og-muted">{state.configured ? '千问解读已配置 · 按量计费' : '未配置 AI，联网更新仅获取文献与阅读提示。'}</p>
        {options && <div className="weekly-config">
          <strong>千问 · Qwen Plus</strong>
          <p>仅将公开题名、论文编号和摘要发送给阿里云百炼（北京）。不发送个人健康记录。手动更新和自动生成均可能计费。</p>
          <p>周报使用独立密钥，保存在设备上。每期解读成功后不会重复生成。</p>
          <div className="weekly-keys">
            <button className="og-soft" disabled={!!busy} onClick={() => run('configure')}>{state.configured ? '更换密钥' : '配置百炼密钥'}</button>
            {state.configured && <button className="og-soft" disabled={!!busy} onClick={() => run('forget')}>移除密钥</button>}
          </div>
        </div>}
        {state.enabled && <div className="weekly-status">
          {state.notifications ? <><span>下次 {next.getMonth()+1} 月 {next.getDate()} 日 18:00</span>
            <button disabled={!!busy} onClick={() => run('preview')}>发送测试通知</button></>
            : <><span>通知未获允许，仍会保存往期。</span><button onClick={() => run('settings')}>允许通知</button></>}
          {state.notifications && !state.exact && <><span>系统省电可能延迟推送。</span><button onClick={() => run('exact')}>准时提醒设置</button></>}
        </div>}
      </>}
      {notice && <p role="status">{notice}</p>}
      {!notice && state.error && current.issue < state.current && <p role="status">{state.error}</p>}
      {current.mode === 'basic' && state.configured && <p className="og-muted">本期尚无完整 AI 解读。请检查百炼密钥和额度，点「更新本期」重试。</p>}
      {missing.length>0 && <p className="og-muted">{missing.join('、')}暂无匹配的新研究，本期留空。</p>}
    </header>
    {editions.some(e => e.issue === current.issue) && state.dates?.includes(current.issue) &&
      <button className="og-soft" disabled={!!busy} onClick={() => current.mode === 'editorial'
        ? run('choose', current.issue) : setCurrent(editions.find(e => e.issue === current.issue))}>
        {current.mode === 'editorial' ? '查看本期联网版' : '查看同期内置精选'}
      </button>}
    <div className="weekly-columns">{current.cards.map(card => <Study key={card.doi} card={card} issue={current.issue} />)}</div>
    <details className="weekly-notes"><summary>选文方法与本机存档</summary>
      <p>内置两期中文精选。开启周日推送后，设备将在当地时间 16:30 起尝试通过 Europe PMC 检索，18:00 发布。离线时可能延后，可手动更新。往期存在本机，卸载或清除应用数据会移除存档。</p>
      <p>优先选择近 7 天发表的 Nature、柳叶刀系列研究，并参考 BMJ、JAMA 等期刊。索引存在延迟，按主题、日期和研究设计筛选，近 8 周内的较早文章标为近期回看。研究类型由摘要和数据库标签推断，可能有误。</p>
      <p>AI 只阅读摘要，可能误解结果。请以原文为准。内容用于理解研究，不提供个人诊疗建议。</p>
    </details>
  </section>
}

