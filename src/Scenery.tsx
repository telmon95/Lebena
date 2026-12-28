import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { C } from './config'
import { groundColour, groundDetail } from './ground'

// Fixed pseudo-random so the ground looks the same every load.
export const rand = (i: number) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x) }

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const blob = (g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  const grad = g.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, color); grad.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'))
  g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2)
}

const GROUND = 30

function Pebbles() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const count = 700
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), color = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const a = rand(i + 300) * 6.28, r = Math.sqrt(rand(i + 301)) * C.grassStart
      o.position.set(Math.cos(a) * r, 0.002, Math.sin(a) * r)
      o.rotation.set(i, i * 2, i * 3)
      o.scale.set(1, 0.5, 1).multiplyScalar(0.005 + Math.pow(rand(i + 302), 5) * 0.022)
      o.updateMatrix()
      ref.current!.setMatrixAt(i, o.matrix)
      ref.current!.setColorAt(i, color.set(['#7a5038', '#96684a', '#5f3f2e', '#a98263'][i % 4]))
    }
    ref.current!.instanceMatrix.needsUpdate = true
  }, [])
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} castShadow receiveShadow>
    <dodecahedronGeometry args={[1]} />
    <meshStandardMaterial roughness={1} />
  </instancedMesh>
}

function Grass() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const count = 2600
  const blade = useMemo(() => {
    // one tuft = a fan of thin bent blades
    const v: number[] = []
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, lean = 0.05 + rand(i) * 0.1, h = 0.14 + rand(i + 1) * 0.16
      const cx = Math.cos(a), cz = Math.sin(a)
      v.push(-cz * 0.012, 0, cx * 0.012, cz * 0.012, 0, -cx * 0.012, cx * lean, h, cz * lean)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    geo.computeVertexNormals()
    return geo
  }, [])
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), color = new THREE.Color()
    const shades = ['#8f9a3a', '#b09a45', '#6f8230', '#c2a755']
    for (let i = 0; i < count; i++) {
      const a = rand(i) * Math.PI * 2
      const r = C.grassStart + 0.1 + Math.pow(rand(i + 9), 0.6) * 7
      o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r)
      o.rotation.y = rand(i + 3) * 6
      o.scale.setScalar(0.35 + rand(i + 5) * Math.min(1.4, (r - C.grassStart) / 1.6))
      o.updateMatrix()
      ref.current!.setMatrixAt(i, o.matrix)
      ref.current!.setColorAt(i, color.set(shades[i % 4]))
    }
    ref.current!.instanceMatrix.needsUpdate = true
  }, [])
  return <instancedMesh ref={ref} args={[blade, undefined, count]}>
    <meshLambertMaterial side={THREE.DoubleSide} />
  </instancedMesh>
}

let thatch: THREE.Texture
const thatchTexture = () => thatch ??= canvasTexture(512, 128, g => {
  g.fillStyle = '#b58a46'; g.fillRect(0, 0, 512, 128)
  for (let i = 0; i < 2600; i++) {
    g.strokeStyle = rand(i) > 0.5 ? 'rgba(80,55,20,.45)' : 'rgba(238,205,130,.5)'
    const x = rand(i + 1) * 512, y = rand(i + 2) * 128
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(i + 3) * 4 - 2, y + 10 + rand(i + 4) * 22); g.stroke()
  }
})

function Rondavel({ angle, color, dist }: { angle: number; color: string; dist: number }) {
  return <group position={[Math.sin(angle) * dist, 0, Math.cos(angle) * dist]} rotation={[0, angle + Math.PI, 0]}>
    <mesh position={[0, 0.75, 0]} castShadow><cylinderGeometry args={[1.5, 1.5, 1.5, 24]} /><meshStandardMaterial color={color} roughness={1} /></mesh>
    <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[1.54, 1.6, 0.32, 24]} /><meshStandardMaterial color="#7d3b22" roughness={1} /></mesh>
    {[0, 1, 2].map(i => <mesh key={i} position={[0, 1.75 + i * 0.36, 0]} castShadow>
      <coneGeometry args={[2.15 - i * 0.55, 1 - i * 0.12, 24, 1, true]} />
      <meshStandardMaterial map={thatchTexture()} color={i % 2 ? '#d8d0c0' : '#ffffff'} roughness={1} side={THREE.DoubleSide} />
    </mesh>)}
    <mesh position={[0, 0.55, 1.49]}><boxGeometry args={[0.55, 1.1, 0.06]} /><meshStandardMaterial color="#3a2417" /></mesh>
  </group>
}

// Thousands of small leaves in flat layers, the way a thorn tree grows.
function Leaves() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const count = 1500
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), color = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const a = rand(i) * 6.28, r = Math.sqrt(rand(i + 1)) * 2.8
      o.position.set(Math.cos(a) * r, 3.4 + rand(i + 2) * 0.55 + (1 - r / 2.8) * 0.4, Math.sin(a) * r)
      o.rotation.set(-1.2 + rand(i + 3) * 0.9, rand(i + 4) * 6.28, rand(i + 5))
      o.scale.setScalar(0.6 + rand(i + 6) * 0.8)
      o.updateMatrix()
      ref.current!.setMatrixAt(i, o.matrix)
      ref.current!.setColorAt(i, color.set(['#5f7a2a', '#86983a', '#48601f', '#9a9c3e'][i % 4]))
    }
    ref.current!.instanceMatrix.needsUpdate = true
  }, [])
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} castShadow>
    <circleGeometry args={[0.17, 5]} />
    <meshLambertMaterial side={THREE.DoubleSide} />
  </instancedMesh>
}

function Acacia({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return <group position={position} scale={scale}>
    <mesh position={[0, 1.4, 0]} castShadow><cylinderGeometry args={[0.16, 0.3, 2.8, 8]} /><meshStandardMaterial color="#5a3b26" /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * 0.55, 3, 0]} rotation={[0, 0, -s * 0.7]} castShadow>
      <cylinderGeometry args={[0.07, 0.13, 1.6, 6]} /><meshStandardMaterial color="#5a3b26" />
    </mesh>)}
    <Leaves />
  </group>
}

function WashingLine() {
  return <group position={[-7.5, 0, -10]} rotation={[0, 0.5, 0]}>
    {[-2.4, 2.4].map(x => <mesh key={x} position={[x, 0.9, 0]}><cylinderGeometry args={[0.05, 0.05, 1.8, 6]} /><meshStandardMaterial color="#4a3526" /></mesh>)}
    <mesh position={[0, 1.7, 0]}><boxGeometry args={[4.8, 0.015, 0.015]} /><meshBasicMaterial color="#222" /></mesh>
    {['#2f6fb0', '#e28a2b', '#e8e0d0', '#3f8a55', '#b8433a'].map((c, i) =>
      <mesh key={c} position={[-1.7 + i * 0.85, 1.35, 0]}><planeGeometry args={[0.55, 0.7]} /><meshStandardMaterial color={c} side={THREE.DoubleSide} /></mesh>)}
  </group>
}

export default function Scenery() {
  const tex = useMemo(() => groundColour(GROUND), [])
  const detail = useMemo(groundDetail, [])
  // multiply the close-up grain over the large colour patches
  const addGrain = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.uniforms.grain = { value: detail.colour }
    shader.fragmentShader = 'uniform sampler2D grain;\n' + shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n  diffuseColor.rgb *= texture2D(grain, vMapUv * 11.0).r * 2.0 * mix(1.0, texture2D(grain, vMapUv * 4.3).r * 2.0, 0.35);')
  }
  const sky = useMemo(() => canvasTexture(2048, 1024, g => {
    g.scale(1, 2)
    const s = g.createLinearGradient(0, 0, 0, 512)
    s.addColorStop(0, '#6fa3cf'); s.addColorStop(0.42, '#f3d39a'); s.addColorStop(0.55, '#f0b873'); s.addColorStop(1, '#f0b873')
    g.fillStyle = s; g.fillRect(0, 0, 2048, 512)
    for (let i = 0; i < 260; i++) {
      const cx = rand(Math.floor(i / 20) + 3) * 1900, cy = 90 + rand(Math.floor(i / 20) + 9) * 130
      g.save(); g.translate(cx + rand(i) * 190, cy + rand(i + 1) * 30); g.scale(1, 0.4)
      blob(g, 0, 0, 25 + rand(i + 2) * 45, 'rgba(255,246,228,0.22)'); g.restore()
    }
  }), [])
  const gl = useThree(t => t.gl), scene = useThree(t => t.scene)
  useEffect(() => {
    // soft reflections for the glass marbles, generated on the device
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.environmentIntensity = 0.35
    return () => { env.dispose(); pmrem.dispose() }
  }, [gl, scene])
  const walls = ['#d9a066', '#c47a4a', '#e0bd85', '#b96a43']
  return <group>
    <mesh scale={[-1, 1, 1]}><sphereGeometry args={[60, 32, 32]} /><meshBasicMaterial map={sky} side={THREE.BackSide} fog={false} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[GROUND, GROUND]} /><meshStandardMaterial map={tex} normalMap={detail.normal} normalScale={new THREE.Vector2(0.9, 0.9)} onBeforeCompile={addGrain} roughness={1} envMapIntensity={0.15} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
      <planeGeometry args={[120, 120]} /><meshStandardMaterial color="#8a7a34" roughness={1} />
    </mesh>
    <Grass />
    <Pebbles />
    {Array.from({ length: 8 }, (_, i) => <Rondavel key={i} angle={(i / 8) * Math.PI * 2 + 2.75} dist={15 + (i % 3) * 1.6} color={walls[i % 4]} />)}
    <Acacia position={[9, 0, -8]} scale={1.2} />
    <Acacia position={[-11, 0, 3]} />
    <Acacia position={[6, 0, 11]} />
    <Acacia position={[-5, 0, -15]} scale={1.3} />
    {/* overhanging branches, for dappled shade on part of the ground */}
    <Acacia position={[8.5, 0, 2.5]} scale={1.2} />
    <WashingLine />
    {Array.from({ length: 40 }, (_, i) => {
      const a = rand(i + 40) * Math.PI * 2, r = C.grassStart + 0.5 + rand(i + 41) * 3
      return <mesh key={i} position={[Math.cos(a) * r, 0.03, Math.sin(a) * r]} rotation={[i, i * 2, 0]} scale={[1, 0.6, 1]} castShadow>
        <dodecahedronGeometry args={[0.05 + rand(i + 42) * 0.12]} /><meshStandardMaterial color="#8a6a52" roughness={1} flatShading />
      </mesh>
    })}
  </group>
}
