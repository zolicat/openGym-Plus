import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MOBILE, shareExport } from '../lib/mobile.js'
import { isOn } from '../lib/modules.js'
import { exportPack, importPack, MAX_BYTES, previewPack } from './packs.js'

const labels = { foods: '食物', moves: '动作', plans: '计划' }

export default function Packs({ data, update, S }) {
  const input = useRef(null)
  const nav = useNavigate()
  const [pending, setPending] = useState(null)
  const [message, say] = useState('')
  const [busy, setBusy] = useState(false)
  const hasData = Object.keys(labels).some(k => Object.keys(data[k]).length)
  async function pick(e) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    setBusy(true); say(''); setPending(null)
    try {
      if (file.size > MAX_BYTES) throw new Error('每份资料包最大 512 KB')
      const pack = JSON.parse(await file.text())
      setPending({ pack, ...previewPack(pack, data) })
    } catch (err) { say(err instanceof SyntaxError ? '文件不是有效的 JSON' : err.message) }
    finally { setBusy(false) }
  }
  function accept() {
    try {
      update(draft => importPack(pending.pack, draft))
      say('导入完成，可在饮食或康复页查看。')
      setPending(null)
    } catch (err) { say(err.message) }
  }
  async function save() {
    setBusy(true); say('')
    try {
      const json = exportPack(data)
      const filename = 'openGym-wellness.json'
      if (MOBILE && window.Capacitor?.isNativePlatform()) await shareExport(json, filename)
      else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
        a.download = filename
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10000)
      }
    } catch (err) { say(err.message || '未导出资料包') }
    finally { setBusy(false) }
  }
  return <div className="og-split">
    <div className="og-panel">
      <h2>我的资料包</h2>
      <p className="og-muted">自定义食物、动作和计划可以打包分享。三餐、饮水、目标、恢复日记和训练记录不随包导出。</p>
      <div className="og-numbers">
        {Object.entries(labels).map(([k, label]) => <span key={k}>{label}<b>{Object.keys(data[k]).length} 项</b></span>)}
      </div>
      <input type="file" ref={input} hidden accept=".json,application/json" onChange={pick} />
      <button className="og-primary" disabled={busy} onClick={() => input.current.click()}>选择本地资料包</button>
      <button className="og-soft" disabled={busy || !hasData} onClick={save}>导出自定义资料</button>
      {message && <p role="status">{message}</p>}
      {pending && <>
        <strong>{pending.name}</strong>
        <p>将添加 {pending.count} 项，跳过 {pending.skipped} 项重复内容。使用训练计划前请核对动作与组数。</p>
        {Object.entries(pending.additions).filter(([, list]) => list.length).map(([k, list]) =>
          <details key={k} open><summary>{labels[k]} · {list.length}</summary>
            <div className="og-list">{list.map(r => <p key={r.id}>{r.name} · {r.instructions || (r.steps ? r.steps.length + ' 个动作' : r.kcal + ' 千卡 / 100 克')}</p>)}</div>
          </details>)}
        <div className="og-line">
          <button className="og-soft" onClick={() => setPending(null)}>取消</button>
          <button className="og-primary" disabled={!pending.count} onClick={accept}>确认导入</button>
        </div>
      </>}
    </div>
    <div className="og-stack">
      <div className="og-panel">
        <h2>同步与备份</h2>
        <p>新增的手动记录随当前档案保存。若已连接 openGym 服务器，它们也会随档案同步。</p>
        <button className="og-soft" onClick={() => nav('/settings/data')}>管理完整档案备份</button>
        <button className="og-soft" onClick={() => nav('/settings')}>查看连接设置</button>
      </div>
      <div className="og-panel">
        <h2>训练与教练</h2>
        <div className="og-line">
          <button className="og-soft" onClick={() => nav('/plan')}>训练计划</button>
          <button className="og-soft" onClick={() => nav('/library')}>动作库</button>
        </div>
        <p className="og-muted">AI 教练需要单独启用和配置。移动端的兼容接口可选阿里云百炼，使用前请确认服务商和计费。</p>
        <button className="og-soft" onClick={() => nav(isOn(S, 'coach') ? (MOBILE ? '/coach/setup' : '/coach') : '/settings/modules')}>
          {isOn(S, 'coach') ? 'AI 教练' : '管理教练模块'}
        </button>
      </div>
    </div>
  </div>
}
