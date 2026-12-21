// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { frameCamera, makeAnatomy, pickRegion, releaseAnatomy, updatePalette } from './AnatomyModel.js'
import { REHAB_REGIONS } from './RehabData.js'
import Anatomy from './Anatomy.jsx'

describe('3D body selector', () => {
  const model = makeAnatomy(readFileSync('src/wellness/atlas.bin'))
  afterAll(() => releaseAnatomy(model))

  const front = {
    neck: [-2, 154.75], shoulder: [-19.5, 143.75], elbow: [-28.5, 118.75], wrist: [-35.25, 94.25],
    hand: [-35.75, 88.75], chest: [-6.5, 139.5], core: [-1.75, 116.25], hip: [13, 96.75], pelvic: [2.25, 95.75],
    thigh: [-9, 69.25], knee: [-7.25, 49], calf: [-7.75, 34], ankle: [-8.5, 5], arm: [-28.75, 109],
  }
  const hit = (camera, x, y) => pickRegion(model, camera, { x: x / camera.right, y: (y - 91) / camera.top })
  it.each([[200, 440], [380, 440], [600, 390]])('maps both sides at %d × %d', (w, h) => {
    const camera = frameCamera(w, h)
    expect(camera.right).toBeGreaterThan(45)
    expect(camera.top).toBeGreaterThan(91)
    model.rotation.y = 0
    model.updateMatrixWorld()
    for (const [id, [x, y]] of Object.entries(front)) {
      expect(hit(camera, x, y), id).toBe(id)
      expect(hit(camera, -x, y), id).toBe(id)
    }
    expect(hit(camera, 0, 168)).toBeNull()
    expect(hit(camera, 40, 154)).toBeNull()
    model.rotation.y = Math.PI
    model.updateMatrixWorld()
    expect(hit(camera, 0, 129.5)).toBe('back')
    expect(hit(camera, ...front.knee)).toBe('knee')
  })
  it('resolves the nearest limb in side views, even after a full turn', () => {
    const camera = frameCamera(280, 420)
    for (const yaw of [Math.PI / 2, 3 * Math.PI / 2, -5 * Math.PI / 2]) {
      model.rotation.y = yaw
      model.updateMatrixWorld()
      const side = Math.sign(Math.sin(yaw))
      expect(hit(camera, -.75 * side, 119)).toBe('elbow')
      expect(hit(camera, -.5 * side, 146)).toBe('shoulder')
    }
  })
  it('provides every region as a button if WebGL is unavailable', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const host = document.createElement('div')
    const root = createRoot(host)
    const onSelect = vi.fn()
    try {
      act(() => root.render(createElement(Anatomy, { region: 'knee', onSelect })))
      expect(host.querySelector('[aria-pressed="true"]').textContent).toBe(REHAB_REGIONS.knee)
      const buttons = [...host.querySelectorAll('button')]
      expect(buttons).toHaveLength(Object.keys(front).length + 1)
      for (const button of buttons) act(() => button.click())
      expect(onSelect.mock.calls.flat().sort()).toEqual([...Object.keys(front), 'back'].sort())
      const onShowActions = vi.fn()
      act(() => root.render(createElement(Anatomy, { region: 'chest', muscle: 'pecs', onSelect, onMuscle: vi.fn(), onShowActions })))
      act(() => host.querySelector('[aria-label="查看胸大肌动作"]').click())
      expect(onShowActions).toHaveBeenCalledOnce()
      expect(host.querySelector('.anatomy-layer [aria-pressed=true]').textContent).toBe('肌群')
      act(() => root.render(createElement(Anatomy, { region: 'knee', onSelect, onMuscle: vi.fn() })))
      expect(host.querySelector('.anatomy-layer [aria-pressed=true]').textContent).toBe('身体部位')
      expect(host.querySelector('.anatomy-fallback [aria-pressed=true]').textContent).toBe('膝部')
    } finally {
      act(() => root.unmount())
      context.mockRestore()
      vi.unstubAllGlobals()
    }
  })
  it('preserves the selection while hovering and clears highlights on change', () => {
    const meshes = id => model.children.filter(mesh => mesh.userData.region === id)
    const lit = () => model.children.filter(mesh => mesh.material.emissive.getHex() !== 0)
    for (const light of [true, false]) {
      updatePalette(model, 'knee', 'ankle', light, false)
      const selected = meshes('knee')[0].material.color.getHex()
      expect(lit()).toEqual(meshes('knee'))
      expect(meshes('ankle')[0].material.color.getHex()).not.toBe(selected)
      updatePalette(model, 'ankle', null, light, false)
      expect(lit()).toEqual(meshes('ankle'))
      expect(meshes('ankle')[0].material.color.getHex()).toBe(selected)
      expect(meshes('knee')[0].material.color.getHex()).not.toBe(selected)
    }
  })
})

