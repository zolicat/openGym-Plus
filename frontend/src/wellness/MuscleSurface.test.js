import { readFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { Raycaster, Vector2 } from 'three'
import { frameCamera, makeAnatomy, pickRegion, pickTarget, releaseAnatomy, updatePalette } from './AnatomyModel.js'
import { MUSCLES } from './MuscleData.js'

// Orthographic screen coordinates in centimetres, independent of the label anchors.
const targets = {
  abs: [3.25, 124.75, 'front'],
  adductors: [-5.25, 88.75, 'front'],
  biceps: [-22.75, 130.25, 'front'],
  deltsFront: [-18, 146.25, 'front'],
  forearms: [-27.75, 107.75, 'front'],
  obliques: [10, 106, 'front'],
  pecs: [-8.5, 141.25, 'front'],
  quads: [-10.5, 63.25, 'front'],
  serratus: [-15.25, 133, 'front'],
  tibialis: [-10.75, 32.5, 'front'],
  calves: [-7.25, 34, 'back'],
  deltsRear: [-18, 145.25, 'back'],
  gluteMed: [-11.25, 106, 'back'],
  glutes: [-7.5, 92.5, 'back'],
  hamstrings: [-7.5, 66.75, 'back'],
  lats: [-9.5, 126, 'back'],
  spinal: [3, 107.75, 'back'],
  traps: [0, 153.75, 'back'],
  triceps: [-22.75, 129, 'back'],
  upperBack: [-12.75, 139.5, 'back'],
  deltsSide: [-0.5, 146, 'side'],
}

describe('3D muscle surfaces', () => {
  const model = makeAnatomy(readFileSync('src/wellness/atlas.bin'))
  const camera = frameCamera(340, 410)
  const point = (x, y) => new Vector2(x / camera.right, (y - 91) / camera.top)
  const face = yaw => {
    model.rotation.y = yaw
    model.updateMatrixWorld(true)
  }
  const visibleHits = p => {
    const ray = new Raycaster()
    ray.setFromCamera(p, camera)
    return ray.intersectObjects(model.children.filter(mesh => mesh.visible), false)
  }
  afterAll(() => releaseAnatomy(model))

  it('contains every selectable muscle in the bundled atlas', () => {
    const ids = model.children.map(mesh => mesh.userData.muscle).filter(Boolean)
    expect([...new Set(ids)].sort()).toEqual(Object.keys(MUSCLES).sort())
    expect(Object.keys(targets).sort()).toEqual(Object.keys(MUSCLES).sort())
  })

  it.each(Object.entries(targets))('hits both sides of %s and tolerates off-centre taps', (id, [x, y, view]) => {
    expect(MUSCLES[id].view).toBe(view)
    updatePalette(model, id, null, false, true)
    for (const side of [-1, 1]) {
      face(view === 'side' ? side * Math.PI / 2 : view === 'back' ? Math.PI : 0)
      const centre = point(x * side, y)
      const mesh = visibleHits(centre)[0].object
      expect(mesh.userData.muscle).toBe(id)
      expect(mesh.material.emissive.getHex()).not.toBe(0)
      // A muscle can cross several region boundaries. The region comes from the hit triangle.
      expect(pickRegion(model, camera, centre)).toBe(mesh.userData.region)
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.5, .5], [.5, -.5], [-.5, .5], [-.5, -.5]]) {
        const p = point(x * side + dx, y + dy)
        expect(pickTarget(model, camera, p, true), `side ${side}, offset ${dx},${dy}`).toBe(id)
      }
    }
  })

  it('keeps the arm taper symmetric without stretching the inner forearm', () => {
    const widths = (side, height) => {
      const xs = []
      for (const mesh of model.children) {
        if (mesh.userData.region !== 'arm') continue
        const pos = mesh.geometry.getAttribute('position')
        for (let i = 0; i < pos.count; ++i) {
          if (Math.abs(pos.getY(i) - height) < .45 && side * pos.getX(i) > 0) xs.push(pos.getX(i))
        }
      }
      return Math.max(...xs) - Math.min(...xs)
    }
    for (const [height, min, max] of [[114, 8, 10.6], [108, 7.5, 9.9], [103, 5.8, 8.2]]) {
      const left = widths(-1, height)
      const right = widths(1, height)
      expect(Math.min(left, right)).toBeGreaterThan(min)
      expect(Math.max(left, right)).toBeLessThan(max)
      expect(Math.abs(left - right)).toBeLessThan(.6)
    }
  })

  it('keeps wrist, palm and fingertip surfaces out of forearm highlights', () => {
    face(0)
    updatePalette(model, 'forearms', null, true, true)
    for (const mesh of model.children) {
      if (['wrist', 'hand'].includes(mesh.userData.region)) {
        expect(mesh.userData.muscle).toBe('')
        expect(mesh.material.emissive.getHex()).toBe(0)
      }
    }
    for (const side of [-1, 1]) {
      expect(pickTarget(model, camera, point(34.5 * side, 94), true)).toBe('wrist')
      expect(pickTarget(model, camera, point(35 * side, 88), true)).toBe('hand')
      expect(pickTarget(model, camera, point(14.75 * side, 133), true)).toBe('serratus')
      expect(pickTarget(model, camera, point(13.5 * side, 133), true)).toBe('obliques')
    }
  })

  it('selects the foreground forearm rather than the torso in profile', () => {
    face(Math.PI / 2)
    const p = point(0, 104)
    expect(visibleHits(p).some(hit => hit.object.userData.region !== 'arm')).toBe(true)
    expect(pickTarget(model, camera, p, true)).toBe('forearms')
    expect(pickRegion(model, camera, p)).toBe('arm')
  })

  it('uses the region for an unlabelled joint and ignores the head and empty space', () => {
    face(0)
    const knee = point(-7.25, 49)
    expect(visibleHits(knee)[0].object.userData.muscle).toBe('')
    expect(pickTarget(model, camera, knee, true)).toBe('knee')
    expect(pickTarget(model, camera, point(0, 168), true)).toBeNull()
    expect(pickTarget(model, camera, point(40, 154), true)).toBeNull()
  })

  it('switches between muscle and joint highlights without hiding any geometry', () => {
    face(0)
    const p = point(-28.5, 118.75)
    for (const [mode, key, id] of [[true, 'muscle', 'forearms'], [false, 'region', 'elbow']]) {
      updatePalette(model, id, null, true, mode)
      expect(pickTarget(model, camera, p, mode)).toBe(id)
      for (const mesh of model.children) {
        expect(mesh.visible).toBe(true)
        expect(mesh.material.emissive.getHex() !== 0).toBe(mesh.userData[key] === id)
      }
    }
  })
})
