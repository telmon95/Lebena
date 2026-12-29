import * as THREE from 'three'
import { C } from './config'

// Compacted township soil, generated on the device.
const hash = (x: number, y: number) => {
  const h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263)
  return ((Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) % 10000) / 10000
}
const smooth = (t: number) => t * t * (3 - 2 * t)
// Value noise; `wrap` makes it tile seamlessly.
function noise(x: number, y: number, wrap = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi)
  const at = (a: number, b: number) => wrap ? hash(a % wrap, b % wrap) : hash(a, b)
  const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * u
  const low = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * u
  return top + (low - top) * v
}
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)
const clamp = (v: number) => Math.min(1, Math.max(0, v))

function texture(data: Uint8Array, n: number, repeat = 1, colour = true) {
  const t = new THREE.DataTexture(data, n, n)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat, repeat)
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  if (colour) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}

// Large patches: damp and dry soil, the pale worn middle, thinning into grass.
export function groundColour(size: number) {
  const n = 1024, data = new Uint8Array(n * n * 4)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i / n - 0.5) * size, z = (j / n - 0.5) * size
    const big = noise(x * 0.35 + 40, z * 0.35 + 40), mid = noise(x * 1.3, z * 1.3), small = noise(x * 5, z * 5)
    const r = Math.hypot(x, z)
    let c = mix([150, 112, 78], [186, 148, 108], clamp((big - 0.3) * 2 + (mid - 0.5) * 0.7))
    const worn = clamp(1 - r / 6) * 0.7 + clamp((noise(x * 0.8 + 9, z * 0.8) - 0.55) * 3) * 0.5
    c = mix(c, [201, 182, 154], clamp(worn))
    c = mix(c, [122, 86, 58], clamp((noise(x * 0.6 + 70, z * 0.6) - 0.62) * 3))
    const grass = clamp((r - C.grassStart + (mid - 0.5) * 3 + (small - 0.5) * 1.5) / 1.8)
    c = mix(c, mix([99, 123, 92], [122, 138, 88], small), grass)
    const s = 0.9 + small * 0.2
    data.set([c[0] * s, c[1] * s, c[2] * s, 255], (j * n + i) * 4)
  }
  return texture(data, n)
}

// Close-up grain, gravel and hairline cracks, with a matching relief map.
export function groundDetail() {
  const n = 512, h = new Float32Array(n * n), tone = new Float32Array(n * n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const grain = noise(x / 2, y / 2, n / 2), lumps = noise(x / 8, y / 8, n / 8), soft = noise(x / 32, y / 32, n / 32)
    const crack = Math.abs(noise(x / 40 + (lumps - 0.5) * 0.9, y / 40 + (grain - 0.5) * 0.25, 1e6) - 0.5)
    const split = crack < 0.012 && soft > 0.55 && x > 8 && x < n - 8 && y > 8 && y < n - 8 ? 1 : 0
    h[y * n + x] = grain * 0.7 + lumps * 1.3 + soft * 1.6 - split * 1.2
    tone[y * n + x] = 1 + (grain - 0.5) * 0.55 + (lumps - 0.5) * 0.28 - split * 0.25
  }
  for (let k = 0; k < 1500; k++) { // irregular gravel, mostly tiny
    const cx = hash(k, 1) * n, cy = hash(k, 2) * n, r = 1.2 + Math.pow(hash(k, 3), 5) * 6
    const squash = 0.55 + hash(k, 4) * 0.45, turn = hash(k, 5) * 3.14, shade = 0.55 + hash(k, 6) * 0.85
    const c = Math.cos(turn), s = Math.sin(turn)
    for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
      const d = Math.hypot((dx * c + dy * s) / r, (dy * c - dx * s) / (r * squash)) + (noise((cx + dx) / 2, (cy + dy) / 2) - 0.5) * 0.45
      if (d >= 1) continue
      const at = ((Math.round(cy + dy) + n) % n) * n + ((Math.round(cx + dx) + n) % n)
      h[at] += Math.sqrt(1 - Math.max(d, 0) ** 2) * r * 0.55
      tone[at] = shade
    }
  }
  const colour = new Uint8Array(n * n * 4), normal = new Uint8Array(n * n * 4)
  const at = (x: number, y: number) => h[((y + n) % n) * n + ((x + n) % n)]
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = (y * n + x) * 4, t = clamp(tone[y * n + x] / 2) * 255 // 128 = unchanged
    colour.set([t, t, t, 255], o)
    const v = new THREE.Vector3(at(x - 1, y) - at(x + 1, y), at(x, y - 1) - at(x, y + 1), 2.4).normalize()
    normal.set([(v.x + 1) * 127.5, (v.y + 1) * 127.5, (v.z + 1) * 127.5, 255], o)
  }
  return { colour: texture(colour, n, 1, false), normal: texture(normal, n, 11, false) }
}
