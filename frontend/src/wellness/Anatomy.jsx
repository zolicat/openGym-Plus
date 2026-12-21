import { useEffect, useRef, useState } from 'react'
import { DirectionalLight, HemisphereLight, Scene, Vector3, WebGLRenderer } from 'three'
import { frameCamera, makeAnatomy, pickTarget, releaseAnatomy, updatePalette } from './AnatomyModel.js'
import { REHAB_REGIONS } from './RehabData.js'
import { MUSCLES } from './MuscleData.js'
import atlas from './atlas.bin?url&inline'
import anchors from './atlas-anchors.json'
import './Anatomy.css'

const views = [['正面', 0], ['侧面', Math.PI / 2], ['背面', Math.PI]]
function nearestView(yaw) {
  if (Math.abs(Math.sin(yaw)) > 0.996) return 1
  if (Math.cos(yaw) > 0.996) return 0
  if (Math.cos(yaw) < -0.996) return 2
  return -1
}

function orientation(id) {
  if (MUSCLES[id]?.view === 'back' || id === 'back') return Math.PI
  return MUSCLES[id]?.view === 'side' ? Math.PI / 2 : 0
}

// The immutable atlas is shared when returning from a plan. GPU resources remain per viewer.
let atlasBytes
function readAtlas() {
  if (atlasBytes) return atlasBytes
  const base64 = atlas.slice(atlas.indexOf(',') + 1)
  if (Uint8Array.fromBase64) atlasBytes = Uint8Array.fromBase64(base64)
  else {
    const encoded = atob(base64)
    atlasBytes = new Uint8Array(encoded.length)
    for (let i = 0; i < encoded.length; i++) atlasBytes[i] = encoded.charCodeAt(i)
  }
  return atlasBytes
}

function createViewer(canvas, initial, onChange, onView, pointer) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!context) return null
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new Scene()
  const model = makeAnatomy(readAtlas())
  const key = new DirectionalLight(0xfffaf1, 2.1)
  key.position.set(-4, 5, 4)
  const rim = new DirectionalLight(0xf5f3f1, 1.55)
  rim.position.set(3, 3, -4)
  scene.add(model, key, rim, new HemisphereLight(0xfffcf9, 0x9b9993, 1.57))

  let camera, frame = 0, drag, hovered, selected = initial.id, muscleMode = initial.muscles, zoom = 1
  let focusY = 91
  function project() {
    if (!pointer) return
    pointer.hidden = true
    const yaw = model.rotation.y
    const angle = {front: 0, back: Math.PI, side: Math.PI / 2, left: -Math.PI / 2}
    const candidates = Object.entries(anchors[selected] || {})
      .map(([view, point]) => ({ point, score: Math.cos(yaw - angle[view]) }))
      .filter(a => a.score > .01)
    candidates.sort((a, b) => b.score - a.score)
    const p = new Vector3()
    const visible = candidates.slice(0, drag?.moved ? 2 : 12).some(({point}) => {
      p.fromArray(point).applyMatrix4(model.matrixWorld).project(camera)
      if (Math.abs(p.y) > .92 || Math.abs(p.x) > .93) return false
      return pickTarget(model, camera, p, muscleMode) === selected
    })
    if (!visible) return
    pointer.dataset.left = String(p.x < 0)
    pointer.style.setProperty('--x', ((1 + p.x) * 50).toFixed(2) + '%')
    pointer.style.top = ((1 - p.y) * 50).toFixed(2) + '%'
    pointer.hidden = false
  }
  const refocus = () => {
    if (!camera) return
    const half = camera.top / zoom
    camera.zoom = zoom
    camera.position.y = Math.min(91, half) >= 91 ? 91 : Math.min(185 - half, Math.max(half - 3, focusY))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  const centerSelection = () => {
    const targets = anchors[selected] || {}
    focusY = (targets[MUSCLES[selected]?.view] || Object.values(targets)[0])?.[1] ?? 91
    refocus()
  }
  const draw = () => {
    frame = 0
    if (!camera) return
    updatePalette(model, selected, hovered, document.documentElement.dataset.theme === 'light', muscleMode)
    renderer.render(scene, camera)
    project()
  }
  const redraw = () => { if (!frame) frame = requestAnimationFrame(draw) }
  const rotate = yaw => {
    model.rotation.y = yaw
    onView(nearestView(yaw))
    redraw()
  }
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setSize(w, h, false)
    camera = frameCamera(w, h)
    refocus()
    redraw()
  }
  const resize = new ResizeObserver(size)
  resize.observe(canvas)
  size()
  const theme = new MutationObserver(redraw)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  const pick = (e, coarse) => {
    if (!camera) return null
    const box = canvas.getBoundingClientRect()
    // Try a small margin around a touch, especially for narrow wrist/ankle targets.
    const offsets = coarse ? [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]] : [[0, 0]]
    model.updateMatrixWorld()
    for (const [x, y] of offsets) {
      const id = pickTarget(model, camera, {
        x: 2 * (e.clientX - box.left + x) / box.width - 1,
        y: 1 - 2 * (e.clientY - box.top + y) / box.height,
      }, muscleMode)
      if (id) return id
    }
    return null
  }
  const hover = id => {
    if (hovered === id) return
    hovered = id
    canvas.style.cursor = id ? 'pointer' : 'grab'
    redraw()
  }
  const handlers = {
    pointerdown(e) {
      if (!e.isPrimary || e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      drag = { pointer: e.pointerId, x: e.clientX, y: e.clientY, yaw: model.rotation.y, focusY: camera?.position.y, moved: false }
    },
    pointermove(e) {
      if (!drag) { if (e.pointerType === 'mouse') hover(pick(e, false)); return }
      if (drag.pointer !== e.pointerId) return
      const dx = e.clientX - drag.x
      if (!drag.moved && Math.hypot(dx, e.clientY - drag.y) < 5) return
      drag.moved = true
      hover(null)
      if (zoom > 1 && camera) {
        focusY = drag.focusY + (e.clientY - drag.y) * 2 * camera.top / (canvas.clientHeight * zoom)
        refocus()
      }
      rotate(drag.yaw + dx * Math.PI * 1.45 / canvas.clientWidth)
    },
    pointerup(e) {
      if (drag?.pointer !== e.pointerId) return
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) {
        const id = pick(e, e.pointerType !== 'mouse')
        if (id) onChange(id)
      }
      if (drag.moved) redraw()
      drag = null
    },
    lostpointercapture(e) { if (e.pointerId === drag?.pointer) drag = null },
    pointerleave() { hover(null) },
    webglcontextlost(e) { e.preventDefault() },
    webglcontextrestored: redraw,
  }
  for (const [key, fn] of Object.entries(handlers)) canvas.addEventListener(key, fn)
  rotate(orientation(selected))
  return {
    rotate,
    select(id, muscles, align = false) {
      selected = id
      muscleMode = muscles
      hovered = null
      if (align) {
        centerSelection()
        rotate(orientation(id))
      } else redraw()
    },
    magnify(value) {
      zoom = value
      centerSelection()
      redraw()
    },
    dispose() {
      cancelAnimationFrame(frame)
      for (const [key, fn] of Object.entries(handlers)) canvas.removeEventListener(key, fn)
      resize.disconnect()
      theme.disconnect()
      releaseAnatomy(model)
      renderer.dispose()
    },
  }
}

export default function Anatomy({ region, onSelect, muscle, onMuscle, onShowActions }) {
  const canvas = useRef(null)
  const pointer = useRef(null)
  const viewer = useRef(null)
  const muscles = Boolean(muscle)
  const [view, setView] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [unsupported, setUnsupported] = useState(false)
  const id = muscle || region
  const selection = useRef({ id, muscles, onSelect, onMuscle })
  useEffect(() => {
    selection.current = { id, muscles, onSelect, onMuscle }
    viewer.current?.select(id, muscles)
  }, [id, muscles, onSelect, onMuscle])
  useEffect(() => {
    try {
      viewer.current = createViewer(canvas.current, selection.current, hit => {
        const { onMuscle, onSelect } = selection.current
        if (MUSCLES[hit]) onMuscle(hit)
        else onSelect(hit)
      }, setView, pointer.current)
      if (!viewer.current) setUnsupported(true)
    } catch {
      setUnsupported(true)
    }
    return () => { viewer.current?.dispose(); viewer.current = null }
  }, [])
  const choose = target => {
    const isMuscle = Boolean(MUSCLES[target])
    if (isMuscle) onMuscle(target)
    else onSelect(target)
    viewer.current?.select(target, isMuscle, true)
  }
  const current = MUSCLES[muscle]?.name || REHAB_REGIONS[region]
  const shortcut = onShowActions && <button type="button" className="anatomy-jump"
    aria-label={'查看' + current + '动作'} onClick={onShowActions}>查看动作 ↓</button>
  return <div className="anatomy">
    {onMuscle && <div className="anatomy-layer" role="group" aria-label="选择图层">
      <button type="button" aria-pressed={muscles} onClick={() => choose(muscle || Object.keys(MUSCLES).find(k => MUSCLES[k].region === region) || 'pecs')}>肌群</button>
      <button type="button" aria-pressed={!muscles} onClick={() => choose(region)}>身体部位</button>
    </div>}
    {unsupported ? <div className="anatomy-fallback">
      <p>当前设备无法显示 3D 模型，请直接选择。</p>
      {shortcut}
      <div>{Object.entries(muscles ? MUSCLES : REHAB_REGIONS).map(([key, item]) =>
        <button key={key} type="button" aria-pressed={key === id} onClick={() => choose(key)}>{muscles ? item.name : item}</button>)}</div>
    </div> : <>
      <div className="anatomy-viewport" data-zoom={zoom}>
        <canvas ref={canvas} aria-hidden="true" />
        {shortcut}
        <div className="anatomy-pointer" hidden ref={pointer} aria-hidden="true"><span>{current}</span></div>
        <button type="button" className="anatomy-zoom" aria-label={zoom === 1 ? '放大选区' : '恢复全身视图'} onClick={() => {
          const value = zoom === 1 ? 1.8 : 1
          setZoom(value)
          viewer.current?.magnify(value)
        }}>{zoom === 1 ? '1×' : '1.8×'} <b>{zoom === 1 ? '+' : '−'}</b></button>
      </div>
      <div className="anatomy-views" role="group" aria-label="人体视角">
        {views.map(([label, yaw], i) => <button key={label} type="button"
          aria-pressed={view === i} onClick={() => viewer.current?.rotate(yaw)}>{label}</button>)}
      </div>
      <p className="anatomy-guide">{zoom === 1 ? '左右拖动旋转 · 轻点选择 · 点 1× 放大' : '上下移动 · 左右旋转 · 点 1.8× 还原'}</p>
      <label className="anatomy-choice">
        <span>{muscles ? '选择肌群' : '选择部位'}</span>
        <select aria-label={muscles ? '选择肌群' : '选择身体部位'} value={muscles ? muscle || '' : region} onChange={e => choose(e.target.value)}>
          {Object.entries(muscles ? MUSCLES : REHAB_REGIONS).map(([key, item]) =>
            <option key={key} value={key}>{muscles ? item.name : item}</option>)}
        </select>
      </label>
    </>}
    <details className="anatomy-credit">
      <summary>模型来源 · Écorché</summary>
      <p>Écorché · Charleeh · CC BY-SA 4.0<br />BodyParts3D © The Database Center for Life Science · CC BY 4.0<br />Z-Anatomy · Gauthier Kervyn · CC BY-SA 4.0</p>
      <p>此模型经姿态调整、表面重建、减面、肌群映射与着色，以 CC BY-SA 4.0 共享。用于查找动作。</p>
      <p>github.com/Charleeh/ecorche<br />creativecommons.org/licenses/by-sa/4.0/</p>
    </details>
  </div>
}

