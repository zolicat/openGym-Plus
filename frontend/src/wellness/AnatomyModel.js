import {
  BufferAttribute, BufferGeometry, Group, Mesh, MeshLambertMaterial,
  OrthographicCamera, Raycaster, Vector2,
} from 'three'
import { REHAB_REGIONS } from './RehabData.js'

// Écorché, CC BY-SA 4.0. See public/anatomy/NOTICE.txt and scripts/build-anatomy.py.
// The bundled file has a JSON table followed by 10-byte vertices and uint16 indices.
export function makeAnatomy(bytes) {
  const raw = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength)
  let offset = 4 + view.getUint32(0, true)
  const entries = JSON.parse(new TextDecoder().decode(raw.subarray(4, offset)))
  const model = new Group()
  for (const [muscle, region, count, size] of entries) {
    const position = new Float32Array(count * 3)
    const normal = new Int8Array(count * 3)
    const color = new Uint8Array(count * 3)
    for (let i = 0; i < count * 3; i += 3, offset += 10) {
      for (let j = 0; j < 3; j++) {
        position[i + j] = view.getInt16(offset + 2*j, true) / 100
        normal[i + j] = view.getInt8(offset + 6+j)
        color[i + j] = raw[offset + 9]
      }
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(position, 3))
    geometry.setAttribute('normal', new BufferAttribute(normal, 3, true))
    geometry.setAttribute('color', new BufferAttribute(color, 3, true))
    geometry.setIndex(new BufferAttribute(new Uint16Array(raw.buffer, raw.byteOffset + offset, size), 1))
    offset += size * 2
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    const mesh = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }))
    mesh.userData = { muscle, region }
    model.add(mesh)
  }
  if (offset !== raw.length) throw new Error('Incomplete anatomy data')
  return model
}

export function updatePalette(model, selected, hovered, light, muscleMode = true) {
  for (const { userData: { muscle, region }, material } of model.children) {
    const id = muscleMode && muscle || region
    const active = id === selected
    const base = light ? 0xb3a38f : 0xd4c2ab
    material.color.set(active ? (light ? 0xe0652d : 0xff7b3c) : id === hovered ? 0xffb489 : base)
    material.emissive.set(active ? (light ? 0x702205 : 0x902e06) : 0)
  }
}

export function releaseAnatomy(root) {
  for (const mesh of root.children) {
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
}

export function frameCamera(width, height) {
  const aspect = width / height
  const d = Math.max(99, 49 / aspect)
  const camera = new OrthographicCamera(-d * aspect, d * aspect, d, -d, 1, 1000)
  camera.position.set(0, 91, 380)
  camera.lookAt(0, 91, 0)
  camera.updateMatrixWorld()
  return camera
}

export function pickTarget(model, camera, point, muscleMode) {
  const ray = new Raycaster()
  ray.setFromCamera(new Vector2(point.x, point.y), camera)
  const hit = ray.intersectObjects(model.children, false)[0]
  if (!hit) return null
  const { muscle, region } = hit.object.userData
  if (muscleMode && muscle) return muscle
  return REHAB_REGIONS[region] ? region : null
}

export function pickRegion(model, camera, point) {
  return pickTarget(model, camera, point, false)
}

