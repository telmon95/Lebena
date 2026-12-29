import { useFrame, useThree } from '@react-three/fiber'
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

const GROUND = 52
const YARD = 108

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
  const count = 3400
  const blade = useMemo(() => {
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
    const shades = ['#637B5C', '#6f8230', '#8f9a3a', '#7a8a48']
    for (let i = 0; i < count; i++) {
      const a = rand(i) * Math.PI * 2
      const r = C.grassStart + 0.1 + Math.pow(rand(i + 9), 0.55) * 20
      o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r)
      o.rotation.y = rand(i + 3) * 6
      o.scale.setScalar(0.28 + rand(i + 5) * Math.min(1.1, (r - C.grassStart) / 1.8))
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

let zinc: THREE.Texture
const zincTexture = () => zinc ??= canvasTexture(256, 128, g => {
  g.fillStyle = '#8d9094'; g.fillRect(0, 0, 256, 128)
  for (let x = 0; x < 256; x += 10) {
    g.fillStyle = x % 20 ? '#7a7e82' : '#a4a8ac'
    g.fillRect(x, 0, 6, 128)
  }
  for (let i = 0; i < 80; i++) {
    g.fillStyle = `rgba(120,70,40,${0.08 + rand(i) * 0.18})`
    g.fillRect(rand(i + 2) * 256, rand(i + 3) * 128, 8 + rand(i + 4) * 18, 3)
  }
})

let brickMap: THREE.Texture
const brickTexture = () => brickMap ??= canvasTexture(256, 128, g => {
  g.fillStyle = '#A2523B'; g.fillRect(0, 0, 256, 128)
  g.strokeStyle = '#7a3b2c'; g.lineWidth = 2
  for (let y = 0; y < 128; y += 16) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke()
    for (let x = (y / 16) % 2 ? 16 : 0; x < 256; x += 32) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke()
    }
  }
})

function Leaves({ count = 900 }: { count?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), color = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const a = rand(i) * 6.28, r = Math.sqrt(rand(i + 1)) * 2.4
      o.position.set(Math.cos(a) * r, 3.2 + rand(i + 2) * 0.5 + (1 - r / 2.4) * 0.35, Math.sin(a) * r)
      o.rotation.set(-1.2 + rand(i + 3) * 0.9, rand(i + 4) * 6.28, rand(i + 5))
      o.scale.setScalar(0.55 + rand(i + 6) * 0.7)
      o.updateMatrix()
      ref.current!.setMatrixAt(i, o.matrix)
      ref.current!.setColorAt(i, color.set(['#4f6a32', '#637B5C', '#3f5828', '#7a8a48'][i % 4]))
    }
    ref.current!.instanceMatrix.needsUpdate = true
  }, [count])
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} castShadow>
    <circleGeometry args={[0.16, 5]} />
    <meshLambertMaterial side={THREE.DoubleSide} />
  </instancedMesh>
}

function Tree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return <group position={position} scale={scale}>
    <mesh position={[0, 1.3, 0]} castShadow><cylinderGeometry args={[0.14, 0.26, 2.6, 8]} /><meshStandardMaterial color="#5a3b26" /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * 0.5, 2.8, 0]} rotation={[0, 0, -s * 0.7]} castShadow>
      <cylinderGeometry args={[0.06, 0.12, 1.4, 6]} /><meshStandardMaterial color="#5a3b26" />
    </mesh>)}
    <Leaves />
  </group>
}

function ShadeTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return <group position={position} scale={scale}>
    <mesh position={[0, 1.2, 0]} castShadow>
      <cylinderGeometry args={[0.12, 0.22, 2.4, 7]} />
      <meshStandardMaterial color="#5a3b26" />
    </mesh>
    <Leaves count={160} />
  </group>
}

function WashingLine({ position = [-8.2, 0, -9.4], rotation = 0.45 }: { position?: [number, number, number]; rotation?: number }) {
  const cloth = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    cloth.current?.children.forEach((c, i) => { c.rotation.z = Math.sin(clock.elapsedTime * 1.4 + i) * 0.12 })
  })
  return <group position={position} rotation={[0, rotation, 0]}>
    {[-2.4, 2.4].map(x => <mesh key={x} position={[x, 0.9, 0]}><cylinderGeometry args={[0.05, 0.05, 1.8, 6]} /><meshStandardMaterial color="#4a3526" /></mesh>)}
    <mesh position={[0, 1.7, 0]}><boxGeometry args={[4.8, 0.015, 0.015]} /><meshBasicMaterial color="#222" /></mesh>
    <group ref={cloth}>
      {['#2f6fb0', '#e28a2b', '#e8e0d0', '#3f8a55', '#b8433a'].map((c, i) =>
        <mesh key={c} position={[-1.7 + i * 0.85, 1.35, 0]}><planeGeometry args={[0.55, 0.7]} /><meshStandardMaterial color={c} side={THREE.DoubleSide} /></mesh>)}
    </group>
  </group>
}

const haze = new THREE.Color('#d7b76c')
const fadeColour = (hex: string, fade: number) => `#${new THREE.Color(hex).lerp(haze, fade).getHexString()}`

function House({ position, rotation = 0, wall, roof = 'zinc', wide = 3.4, deep = 2.6, tall = 1.7, fade = 0 }: {
  position: [number, number, number]; rotation?: number; wall: string; roof?: 'zinc' | 'tile'; wide?: number; deep?: number; tall?: number; fade?: number
}) {
  const shadow = fade < 0.35
  const rise = 0.52
  const slope = Math.hypot(deep / 2, rise)
  const pitch = Math.atan2(rise, deep / 2)
  const roofMap = roof === 'zinc' && fade < 0.4 ? zincTexture() : undefined
  const roofColour = fadeColour(roof === 'zinc' ? '#c5c8cb' : '#8a3d2c', fade)
  return <group position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, tall / 2, 0]} castShadow={shadow} receiveShadow={shadow}>
      <boxGeometry args={[wide, tall, deep]} />
      <meshStandardMaterial color={fadeColour(wall, fade)} roughness={1} />
    </mesh>
    <mesh position={[0, tall + rise / 2, deep / 4]} rotation={[pitch, 0, 0]} castShadow={shadow}>
      <boxGeometry args={[wide + 0.34, 0.08, slope + 0.12]} />
      <meshStandardMaterial map={roofMap} color={roofColour} roughness={0.85} />
    </mesh>
    <mesh position={[0, tall + rise / 2, -deep / 4]} rotation={[-pitch, 0, 0]} castShadow={shadow}>
      <boxGeometry args={[wide + 0.34, 0.08, slope + 0.12]} />
      <meshStandardMaterial map={roofMap} color={roofColour} roughness={0.85} />
    </mesh>
    <mesh position={[0, 0.08, deep / 2 + 0.28]} receiveShadow={shadow}>
      <boxGeometry args={[wide * 0.72, 0.12, 0.55]} />
      <meshStandardMaterial color={fadeColour('#b7a48a', fade)} roughness={1} />
    </mesh>
    <mesh position={[0, 0.55, deep / 2 + 0.02]}><boxGeometry args={[0.55, 1.1, 0.05]} /><meshStandardMaterial color={fadeColour('#3a2417', fade)} /></mesh>
    {[-0.85, 0.85].map(x => <mesh key={x} position={[x, 1.05, deep / 2 + 0.02]}>
      <boxGeometry args={[0.55, 0.5, 0.04]} /><meshStandardMaterial color={fadeColour('#7ea0b8', fade)} roughness={0.3} />
    </mesh>)}
  </group>
}

function BackRoom({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return <group position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, 0.7, 0]} castShadow><boxGeometry args={[2.1, 1.4, 1.8]} /><meshStandardMaterial map={brickTexture()} roughness={1} /></mesh>
    <mesh position={[0, 1.48, 0]} castShadow><boxGeometry args={[2.3, 0.1, 2]} /><meshStandardMaterial map={zincTexture()} roughness={0.9} /></mesh>
  </group>
}

function Wall({ position, rotation = 0, length = 6 }: { position: [number, number, number]; rotation?: number; length?: number }) {
  return <mesh position={position} rotation={[0, rotation, 0]} castShadow receiveShadow>
    <boxGeometry args={[length, 1.15, 0.16]} />
    <meshStandardMaterial map={brickTexture()} roughness={1} />
  </mesh>
}

function Precast({ position, rotation = 0, length = 5.4 }: { position: [number, number, number]; rotation?: number; length?: number }) {
  return <mesh position={position} rotation={[0, rotation, 0]} castShadow receiveShadow>
    <boxGeometry args={[length, 1.35, 0.12]} />
    <meshStandardMaterial color="#b7b1a6" roughness={0.95} />
  </mesh>
}

function Dish({ position }: { position: [number, number, number] }) {
  return <group position={position}>
    <mesh position={[0, 0.18, 0]}><cylinderGeometry args={[0.03, 0.03, 0.36, 6]} /><meshStandardMaterial color="#6a6560" /></mesh>
    <mesh position={[0.08, 0.38, 0]} rotation={[0.5, 0.4, 0.2]}>
      <sphereGeometry args={[0.22, 10, 8, 0, Math.PI]} />
      <meshStandardMaterial color="#d8d3c8" roughness={0.45} side={THREE.DoubleSide} />
    </mesh>
  </group>
}

function Spaza({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return <group position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
      <boxGeometry args={[3.2, 1.9, 2.4]} />
      <meshStandardMaterial color="#d8c39a" roughness={1} />
    </mesh>
    <mesh position={[0, 2.02, 0]} castShadow>
      <boxGeometry args={[3.5, 0.1, 2.7]} />
      <meshStandardMaterial map={zincTexture()} color="#c5c8cb" roughness={0.85} />
    </mesh>
    <mesh position={[0, 1.55, 1.28]}><boxGeometry args={[2.4, 0.38, 0.06]} /><meshStandardMaterial color="#b8433a" /></mesh>
    <mesh position={[0, 0.7, 1.22]}><boxGeometry args={[1.1, 1.2, 0.05]} /><meshStandardMaterial color="#3a2417" /></mesh>
    <mesh position={[0, 1.15, 1.55]} rotation={[0.35, 0, 0]}>
      <boxGeometry args={[2.6, 0.05, 0.7]} />
      <meshStandardMaterial color="#2f6fb0" />
    </mesh>
  </group>
}

function Gate({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return <group position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, 0.85, 0]} castShadow>
      <boxGeometry args={[2.2, 1.7, 0.06]} />
      <meshStandardMaterial map={zincTexture()} color="#9aa0a4" roughness={0.7} />
    </mesh>
    {[-1.2, 1.2].map(x => <mesh key={x} position={[x, 0.9, 0]}><boxGeometry args={[0.12, 1.8, 0.12]} /><meshStandardMaterial color="#5a4030" /></mesh>)}
  </group>
}

function Jojo({ position }: { position: [number, number, number] }) {
  return <group position={position}>
    <mesh position={[0, 0.85, 0]} castShadow><cylinderGeometry args={[0.55, 0.58, 1.7, 16]} /><meshStandardMaterial color="#2f7a45" roughness={0.6} /></mesh>
    <mesh position={[0, 1.75, 0]}><cylinderGeometry args={[0.2, 0.2, 0.12, 12]} /><meshStandardMaterial color="#245c34" /></mesh>
  </group>
}

function Pole({ position }: { position: [number, number, number] }) {
  return <group position={position}>
    <mesh position={[0, 2.4, 0]} castShadow><cylinderGeometry args={[0.07, 0.09, 4.8, 8]} /><meshStandardMaterial color="#6a5a48" /></mesh>
    <mesh position={[0.35, 4.5, 0]}><boxGeometry args={[0.8, 0.06, 0.06]} /><meshStandardMaterial color="#4a4038" /></mesh>
  </group>
}

function StreetLight({ position, rotation = 0, fade = 0 }: { position: [number, number, number]; rotation?: number; fade?: number }) {
  const shadow = fade < 0.4
  return <group position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, 2.15, 0]} castShadow={shadow}>
      <cylinderGeometry args={[0.045, 0.07, 4.3, 7]} />
      <meshStandardMaterial color={fadeColour('#5c564c', fade)} roughness={0.85} />
    </mesh>
    <mesh position={[0.42, 4.22, 0]} rotation={[0, 0, -0.18]} castShadow={shadow}>
      <boxGeometry args={[0.9, 0.05, 0.05]} />
      <meshStandardMaterial color={fadeColour('#4a453e', fade)} />
    </mesh>
    <mesh position={[0.82, 4.08, 0]}>
      <boxGeometry args={[0.28, 0.12, 0.16]} />
      <meshStandardMaterial color={fadeColour('#efe4b8', fade)} roughness={0.45} />
    </mesh>
  </group>
}

function Road({ position, size, fade = 0 }: { position: [number, number, number]; size: [number, number]; fade?: number }) {
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={position} receiveShadow={fade < 0.4}>
    <planeGeometry args={size} />
    <meshStandardMaterial color={fadeColour('#6d6258', fade)} roughness={1} />
  </mesh>
}

function Wheel({ position }: { position: [number, number, number] }) {
  return <mesh position={position} rotation={[0, 0, Math.PI / 2]} castShadow>
    <cylinderGeometry args={[0.22, 0.22, 0.16, 12]} />
    <meshStandardMaterial color="#1c1c1c" roughness={0.9} />
  </mesh>
}

// White minibus taxi, the Quantum shape people know from the rank and the street.
function Quantum({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime * 0.38
    ref.current.position.x = -6.2 + ((Math.sin(t) + 1) / 2) * 4.2
    ref.current.rotation.y = rotation + (Math.cos(t) > 0 ? 0 : Math.PI)
  })
  return <group ref={ref} position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, 0.72, 0]} castShadow>
      <boxGeometry args={[1.35, 1.05, 3.3]} />
      <meshStandardMaterial color="#f4f1ea" roughness={0.45} />
    </mesh>
    <mesh position={[0, 1.28, -0.15]} castShadow>
      <boxGeometry args={[1.28, 0.28, 2.7]} />
      <meshStandardMaterial color="#ece7dc" roughness={0.4} />
    </mesh>
    <mesh position={[0, 0.95, 1.66]}><boxGeometry args={[1.2, 0.55, 0.04]} /><meshStandardMaterial color="#6f93ad" roughness={0.2} /></mesh>
    {[-0.7, 0, 0.7].map(z => <mesh key={z} position={[0.69, 0.95, z]}><boxGeometry args={[0.03, 0.42, 0.5]} /><meshStandardMaterial color="#6f93ad" roughness={0.2} /></mesh>)}
    <mesh position={[0, 0.42, 0]}><boxGeometry args={[1.37, 0.12, 3.32]} /><meshStandardMaterial color="#d4a017" /></mesh>
    <mesh position={[0, 0.28, 0]}><boxGeometry args={[1.37, 0.08, 3.32]} /><meshStandardMaterial color="#1f4f9a" /></mesh>
    <Wheel position={[-0.62, 0.22, 1.05]} /><Wheel position={[0.62, 0.22, 1.05]} />
    <Wheel position={[-0.62, 0.22, -1.1]} /><Wheel position={[0.62, 0.22, -1.1]} />
  </group>
}

function Person({ position, rotation = 0, shirt, pants = '#2c3a4a', scale = 1 }: {
  position: [number, number, number]; rotation?: number; shirt: string; pants?: string; scale?: number
}) {
  return <group position={position} rotation={[0, rotation, 0]} scale={scale}>
    <mesh position={[0, 0.95, 0]} castShadow><sphereGeometry args={[0.16, 10, 10]} /><meshStandardMaterial color="#6b4632" roughness={0.8} /></mesh>
    <mesh position={[0, 0.58, 0]} castShadow><boxGeometry args={[0.32, 0.5, 0.2]} /><meshStandardMaterial color={shirt} roughness={0.85} /></mesh>
    <mesh position={[-0.09, 0.2, 0]} castShadow><boxGeometry args={[0.1, 0.4, 0.12]} /><meshStandardMaterial color={pants} /></mesh>
    <mesh position={[0.09, 0.2, 0]} castShadow><boxGeometry args={[0.1, 0.4, 0.12]} /><meshStandardMaterial color={pants} /></mesh>
  </group>
}

// Street seller with a small table of fruit and packets, the way people sell after school.
function StreetSeller({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = rotation + Math.sin(clock.elapsedTime * 0.7) * 0.18
  })
  return <group ref={ref} position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
      <boxGeometry args={[1.5, 0.08, 0.8]} />
      <meshStandardMaterial color="#8a6238" roughness={1} />
    </mesh>
    {[-0.6, 0.6].map(x => <mesh key={x} position={[x, 0.2, 0]}><boxGeometry args={[0.08, 0.4, 0.08]} /><meshStandardMaterial color="#5a3b26" /></mesh>)}
    {[['#e28a2b', -0.4], ['#d4542a', -0.1], ['#e8c84a', 0.2], ['#c43b3b', 0.45]].map(([c, x]) =>
      <mesh key={String(x)} position={[Number(x), 0.52, 0.1]} castShadow>
        <sphereGeometry args={[0.09, 8, 8]} /><meshStandardMaterial color={String(c)} roughness={0.6} />
      </mesh>)}
    <mesh position={[0.35, 0.52, -0.18]}><boxGeometry args={[0.28, 0.12, 0.18]} /><meshStandardMaterial color="#f0e2b0" /></mesh>
    <Person position={[0, 0, -0.7]} rotation={0} shirt="#2f6fb0" scale={1.15} />
  </group>
}

// Kids on a dusty patch with a ball, visible when you look around the yard.
function SoccerKids({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const ball = useRef<THREE.Mesh>(null)
  const kids = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (ball.current) {
      ball.current.position.x = Math.sin(t * 1.3) * 1.3
      ball.current.position.z = Math.cos(t * 1.1) * 0.9
      ball.current.position.y = 0.12 + Math.abs(Math.sin(t * 2.4)) * 0.18
    }
    kids.current?.children.forEach((kid, i) => {
      kid.position.y = Math.abs(Math.sin(t * 2.2 + i)) * 0.1
      kid.rotation.y = (i - 1.5) * 0.8 + Math.sin(t * 0.8 + i) * 0.45
      kid.position.x = [-1.4, 0.3, 1.5, -0.2][i] + Math.sin(t * 0.9 + i) * 0.25
    })
  })
  return <group position={position} rotation={[0, rotation, 0]}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
      <circleGeometry args={[3.4, 20]} />
      <meshStandardMaterial color="#b89a72" roughness={1} />
    </mesh>
    <group ref={kids}>
      <Person position={[-1.4, 0, 0.4]} rotation={0.6} shirt="#e8e0d0" pants="#1f4f9a" scale={0.95} />
      <Person position={[0.3, 0, 1.1]} rotation={-0.4} shirt="#b8433a" pants="#2c3a4a" scale={0.9} />
      <Person position={[1.5, 0, -0.2]} rotation={2.4} shirt="#3f8a55" pants="#3a2417" scale={0.98} />
      <Person position={[-0.2, 0, -1.3]} rotation={3.1} shirt="#e28a2b" pants="#1c1c1c" scale={0.88} />
    </group>
    <mesh ref={ball} position={[0.15, 0.12, 0.1]} castShadow>
      <sphereGeometry args={[0.12, 12, 12]} />
      <meshStandardMaterial color="#f4f1ea" roughness={0.5} />
    </mesh>
    {[-2.6, 2.6].map(x => <mesh key={x} position={[x, 0.35, 0]}>
      <boxGeometry args={[0.08, 0.7, 1.1]} /><meshStandardMaterial color="#d8d0c0" />
    </mesh>)}
  </group>
}

// Old neighbourhood cars: faded paint, mixed panels, still part of the street.
function Skorokoro({ position, rotation = 0, color, rust, drift = 0 }: { position: [number, number, number]; rotation?: number; color: string; rust: string; drift?: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current || !drift) return
    ref.current.position.x = position[0] + Math.sin(clock.elapsedTime * 0.28 + drift) * 1.1
  })
  return <group ref={ref} position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, 0.38, 0]} castShadow>
      <boxGeometry args={[1.15, 0.42, 2.5]} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
    <mesh position={[0, 0.72, -0.15]} castShadow>
      <boxGeometry args={[1.05, 0.38, 1.25]} />
      <meshStandardMaterial color={color} roughness={0.8} />
    </mesh>
    <mesh position={[0, 0.74, 0.5]}><boxGeometry args={[0.95, 0.28, 0.04]} /><meshStandardMaterial color="#6d8798" roughness={0.25} /></mesh>
    <mesh position={[0.58, 0.4, 0.2]}><boxGeometry args={[0.04, 0.28, 0.7]} /><meshStandardMaterial color={rust} roughness={1} /></mesh>
    <mesh position={[-0.2, 0.4, 1.26]}><boxGeometry args={[0.7, 0.18, 0.04]} /><meshStandardMaterial color={rust} roughness={1} /></mesh>
    <Wheel position={[-0.52, 0.2, 0.75]} /><Wheel position={[0.52, 0.2, 0.75]} />
    <Wheel position={[-0.52, 0.2, -0.8]} /><Wheel position={[0.52, 0.2, -0.8]} />
  </group>
}

export default function Scenery() {
  const tex = useMemo(() => groundColour(GROUND), [])
  const yard = useMemo(() => groundColour(YARD), [])
  const detail = useMemo(groundDetail, [])
  const addGrain = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.uniforms.grain = { value: detail.colour }
    shader.fragmentShader = 'uniform sampler2D grain;\n' + shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n  diffuseColor.rgb *= texture2D(grain, vMapUv * 11.0).r * 2.0 * mix(1.0, texture2D(grain, vMapUv * 4.3).r * 2.0, 0.35);')
  }
  const sky = useMemo(() => canvasTexture(2048, 1024, g => {
    g.scale(1, 2)
    const s = g.createLinearGradient(0, 0, 0, 512)
    s.addColorStop(0, '#6fa3cf'); s.addColorStop(0.28, '#9fc0dc'); s.addColorStop(0.46, '#f3d39a'); s.addColorStop(0.58, '#e8c48a'); s.addColorStop(1, '#d7b76c')
    g.fillStyle = s; g.fillRect(0, 0, 2048, 512)
    for (let i = 0; i < 260; i++) {
      const cx = rand(Math.floor(i / 20) + 3) * 1900, cy = 90 + rand(Math.floor(i / 20) + 9) * 130
      g.save(); g.translate(cx + rand(i) * 190, cy + rand(i + 1) * 30); g.scale(1, 0.4)
      blob(g, 0, 0, 25 + rand(i + 2) * 45, 'rgba(255,246,228,0.22)'); g.restore()
    }
  }), [])
  const gl = useThree(t => t.gl), scene = useThree(t => t.scene)
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.environmentIntensity = 0.35
    return () => { env.dispose(); pmrem.dispose() }
  }, [gl, scene])
  return <group>
    <mesh scale={[-1, 1, 1]}><sphereGeometry args={[80, 32, 32]} /><meshBasicMaterial map={sky} side={THREE.BackSide} fog={false} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[GROUND, GROUND]} /><meshStandardMaterial map={tex} normalMap={detail.normal} normalScale={new THREE.Vector2(0.9, 0.9)} onBeforeCompile={addGrain} roughness={1} envMapIntensity={0.15} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} receiveShadow>
      <planeGeometry args={[YARD, YARD]} /><meshStandardMaterial map={yard} roughness={1} />
    </mesh>
    {/* streets around the yard, then farther roads that fade into the afternoon haze */}
    <Road position={[0, 0.01, -16.5]} size={[46, 5.2]} />
    <Road position={[0, 0.008, -25.8]} size={[58, 4.4]} fade={0.22} />
    <Road position={[0, 0.006, -34.6]} size={[66, 3.8]} fade={0.42} />
    <Road position={[-19.2, 0.01, 1.2]} size={[4.4, 34]} />
    <Road position={[19.4, 0.01, 1.0]} size={[4.4, 34]} />
    <Road position={[0, 0.01, 18.8]} size={[42, 4.6]} />
    <Road position={[0, 0.008, 28.4]} size={[54, 4.2]} fade={0.22} />
    <Road position={[-20.5, 0.009, -25.5]} size={[4.2, 22]} fade={0.18} />
    <Road position={[20.8, 0.009, -25.2]} size={[4.2, 22]} fade={0.18} />
    <Road position={[-29.4, 0.008, 2.4]} size={[4.0, 38]} fade={0.2} />
    <Road position={[29.6, 0.008, 2.2]} size={[4.0, 38]} fade={0.2} />
    <Road position={[-19.4, 0.009, 24.6]} size={[4.2, 16]} fade={0.2} />
    <Road position={[19.6, 0.009, 24.4]} size={[4.2, 16]} fade={0.2} />
    <Grass />
    <Pebbles />
    <House position={[-12.5, 0, -13.5]} rotation={0.15} wall="#d9b48a" roof="zinc" />
    <House position={[-7.2, 0, -14.2]} rotation={-0.05} wall="#c47a4a" roof="tile" wide={3.8} />
    <House position={[7.4, 0, -14]} rotation={0.08} wall="#e0c090" roof="zinc" wide={3.2} tall={1.55} />
    <House position={[12.6, 0, -13.2]} rotation={-0.12} wall="#A2523B" roof="zinc" />
    <House position={[-14.5, 0, 4]} rotation={1.4} wall="#cfe0c8" roof="zinc" wide={3.1} />
    <House position={[14.8, 0, 2.5]} rotation={-1.35} wall="#d7c07a" roof="tile" />
    <House position={[-15.2, 0, -2.6]} rotation={1.48} wall="#d9b48a" roof="tile" wide={3.2} />
    <House position={[15.4, 0, -3.1]} rotation={-1.5} wall="#c98962" roof="zinc" />
    <House position={[-14.8, 0, 9.6]} rotation={1.72} wall="#c47a4a" roof="zinc" wide={3.1} tall={1.55} />
    <House position={[15.1, 0, 9.2]} rotation={-1.68} wall="#e0c090" roof="tile" />
    <House position={[-23.2, 0, -7.4]} rotation={1.52} wall="#d2b48a" roof="zinc" wide={3.2} />
    <House position={[-23.4, 0, -1.2]} rotation={1.57} wall="#c47a4a" roof="tile" />
    <House position={[-23.1, 0, 5.4]} rotation={1.5} wall="#e0c090" roof="zinc" wide={3.1} tall={1.55} />
    <House position={[-23.3, 0, 11.4]} rotation={1.62} wall="#cbb392" roof="tile" wide={3.2} />
    <House position={[23.3, 0, -6.8]} rotation={-1.54} wall="#A2523B" roof="zinc" />
    <House position={[23.5, 0, -0.4]} rotation={-1.57} wall="#d7c07a" roof="tile" wide={3.5} />
    <House position={[23.2, 0, 6.2]} rotation={-1.5} wall="#cfe0c8" roof="zinc" wide={3.1} />
    <House position={[23.4, 0, 16.8]} rotation={-1.72} wall="#d2b48a" roof="zinc" fade={0.1} />
    <House position={[-12.8, 0, 22.6]} rotation={3.14} wall="#d9b48a" roof="tile" />
    <House position={[-6.4, 0, 22.9]} rotation={3.18} wall="#c98962" roof="zinc" wide={3.2} />
    <House position={[0.2, 0, 23.1]} rotation={3.12} wall="#d7c07a" roof="zinc" wide={3.3} />
    <House position={[6.8, 0, 22.7]} rotation={3.1} wall="#e0c8a0" roof="zinc" />
    <House position={[13.2, 0, 22.5]} rotation={3.16} wall="#b86a48" roof="tile" wide={3.4} />
    <House position={[-22.6, 0, 16.8]} rotation={2.4} wall="#cbb392" roof="zinc" fade={0.12} />
    <House position={[22.8, 0, 16.4]} rotation={-2.35} wall="#d0bc88" roof="tile" fade={0.12} />
    <Spaza position={[22.8, 0, 11.6]} rotation={-1.57} />
    <Spaza position={[-23.6, 0, 16.2]} rotation={1.57} />
    <House position={[-16.4, 0, 32.4]} rotation={3.14} wall="#cbb392" roof="zinc" fade={0.28} wide={3.1} />
    <House position={[-9.6, 0, 32.7]} rotation={3.18} wall="#c9845c" roof="tile" fade={0.3} />
    <House position={[-2.8, 0, 32.2]} rotation={3.1} wall="#d8c4a0" roof="zinc" fade={0.28} wide={3.2} />
    <House position={[4.2, 0, 32.6]} rotation={3.16} wall="#b86a48" roof="zinc" fade={0.3} />
    <House position={[11.4, 0, 32.3]} rotation={3.12} wall="#d0bc88" roof="tile" fade={0.28} wide={3.3} />
    <House position={[18.2, 0, 32.8]} rotation={3.15} wall="#c9a888" roof="zinc" fade={0.32} />
    <House position={[-12.2, 0, 38.6]} rotation={3.14} wall="#cbb89a" roof="zinc" fade={0.5} wide={2.8} tall={1.3} deep={2.2} />
    <House position={[-4.4, 0, 39]} rotation={3.16} wall="#c49270" roof="tile" fade={0.52} wide={2.9} tall={1.28} deep={2.2} />
    <House position={[3.8, 0, 38.4]} rotation={3.12} wall="#d2c0a2" roof="zinc" fade={0.54} wide={2.7} tall={1.25} deep={2.1} />
    <House position={[12.1, 0, 38.9]} rotation={3.15} wall="#b87a58" roof="zinc" fade={0.52} wide={2.8} tall={1.3} deep={2.2} />
    <House position={[-33.2, 0, -8.2]} rotation={1.54} wall="#d2b48a" roof="zinc" fade={0.28} wide={3.1} />
    <House position={[-33.4, 0, -1.6]} rotation={1.57} wall="#c47a4a" roof="tile" fade={0.3} />
    <House position={[-33.1, 0, 5.2]} rotation={1.52} wall="#e0c090" roof="zinc" fade={0.28} />
    <House position={[-33.3, 0, 12.4]} rotation={1.6} wall="#cbb392" roof="tile" fade={0.32} wide={3} />
    <House position={[33.4, 0, -7.6]} rotation={-1.54} wall="#A2523B" roof="zinc" fade={0.28} />
    <House position={[33.6, 0, -0.8]} rotation={-1.57} wall="#d7c07a" roof="tile" fade={0.3} wide={3.2} />
    <House position={[33.2, 0, 6.1]} rotation={-1.5} wall="#cfe0c8" roof="zinc" fade={0.28} />
    <House position={[33.5, 0, 13.2]} rotation={-1.62} wall="#d2b48a" roof="tile" fade={0.32} />
    <House position={[-16.8, 0, -22.4]} rotation={0.08} wall="#d2b48a" roof="zinc" fade={0.18} wide={3.2} />
    <House position={[-10.6, 0, -22.8]} rotation={-0.06} wall="#c98962" roof="tile" fade={0.2} />
    <House position={[-4.2, 0, -22.2]} rotation={0.04} wall="#e0c8a0" roof="zinc" fade={0.22} wide={3.1} tall={1.5} />
    <House position={[4.6, 0, -22.6]} rotation={-0.05} wall="#c47a4a" roof="zinc" fade={0.2} />
    <House position={[11.2, 0, -22.3]} rotation={0.1} wall="#d7c07a" roof="tile" fade={0.18} wide={3.5} />
    <House position={[17.4, 0, -22.7]} rotation={-0.08} wall="#A2523B" roof="zinc" fade={0.22} />
    <House position={[-18.6, 0, -31.2]} rotation={0.06} wall="#cbb392" roof="zinc" fade={0.4} wide={3} tall={1.45} />
    <House position={[-12.2, 0, -31.6]} rotation={-0.04} wall="#c9845c" roof="tile" fade={0.42} wide={3.1} />
    <House position={[-5.4, 0, -31]} rotation={0.05} wall="#d8c4a0" roof="zinc" fade={0.44} />
    <House position={[5.8, 0, -31.4]} rotation={-0.07} wall="#b86a48" roof="zinc" fade={0.42} wide={3.3} />
    <House position={[12.6, 0, -31.1]} rotation={0.08} wall="#d0bc88" roof="tile" fade={0.4} />
    <House position={[19.2, 0, -31.5]} rotation={-0.05} wall="#c9a888" roof="zinc" fade={0.45} wide={3} tall={1.4} />
    <House position={[-15.4, 0, -39.4]} rotation={0.04} wall="#cbb89a" roof="zinc" fade={0.62} wide={2.8} tall={1.3} deep={2.2} />
    <House position={[-7.6, 0, -39.8]} rotation={-0.05} wall="#c49270" roof="tile" fade={0.64} wide={2.9} tall={1.28} deep={2.2} />
    <House position={[0.4, 0, -39.2]} rotation={0.03} wall="#d2c0a2" roof="zinc" fade={0.66} wide={2.7} tall={1.25} deep={2.1} />
    <House position={[8.2, 0, -39.7]} rotation={-0.04} wall="#b87a58" roof="zinc" fade={0.64} wide={2.8} tall={1.3} deep={2.2} />
    <House position={[16.1, 0, -39.3]} rotation={0.06} wall="#c8b48a" roof="tile" fade={0.67} wide={2.9} tall={1.26} deep={2.2} />
    <BackRoom position={[-10.2, 0, -11.2]} rotation={0.1} />
    <BackRoom position={[10.4, 0, -11]} rotation={-0.08} />
    <Wall position={[-8.5, 0.58, -10.6]} length={5.2} />
    <Wall position={[8.6, 0.58, -10.6]} length={5.2} />
    <Gate position={[0, 0, -10.8]} />
    <WashingLine />
    <WashingLine position={[16.6, 0, -8.8]} rotation={-0.5} />
    <WashingLine position={[-17.4, 0, 8.2]} rotation={1.2} />
    <WashingLine position={[17.2, 0, 12.4]} rotation={-1.1} />
    <WashingLine position={[-8.8, 0, 19.6]} rotation={0.2} />
    <WashingLine position={[9.4, 0, 19.8]} rotation={-0.15} />
    <WashingLine position={[-18.2, 0, -1.4]} rotation={1.45} />
    <WashingLine position={[18.4, 0, 2.2]} rotation={-1.4} />
    <Jojo position={[11.2, 0, -10.4]} />
    <Jojo position={[-16.8, 0, -8.6]} />
    <Jojo position={[16.4, 0, 8.8]} />
    <Jojo position={[-16.2, 0, 12.6]} />
    <Jojo position={[12.8, 0, 19.4]} />
    <Jojo position={[-13.4, 0, 19.6]} />
    <Dish position={[-12.2, 1.7, -13.2]} />
    <Dish position={[12.4, 1.7, -12.9]} />
    <Dish position={[-14.2, 1.7, 4.2]} />
    <Dish position={[14.6, 1.7, 2.7]} />
    <Precast position={[-16.8, 0.68, -4.2]} rotation={1.57} length={6.2} />
    <Precast position={[16.9, 0.68, -3.6]} rotation={1.57} length={6.4} />
    <Precast position={[-16.6, 0.68, 6.8]} rotation={1.57} length={5.6} />
    <Precast position={[16.7, 0.68, 6.4]} rotation={1.57} length={5.8} />
    <Precast position={[-8.4, 0.68, 16.6]} length={6.6} />
    <Precast position={[8.6, 0.68, 16.5]} length={6.4} />
    <Wall position={[-12.6, 0.58, 16.2]} length={4.8} />
    <Wall position={[12.8, 0.58, 16.1]} length={4.6} />
    <Pole position={[-13.5, 0, -8]} />
    <Pole position={[13.8, 0, -7.2]} />
    <StreetLight position={[-14.8, 0, -15.4]} rotation={0.1} />
    <StreetLight position={[-5.2, 0, -15.6]} rotation={-0.05} />
    <StreetLight position={[5.6, 0, -15.5]} rotation={0.04} />
    <StreetLight position={[15.2, 0, -15.3]} rotation={-0.08} />
    <StreetLight position={[-18.4, 0, -8.2]} rotation={1.57} />
    <StreetLight position={[-18.6, 0, 4.6]} rotation={1.57} />
    <StreetLight position={[18.6, 0, -7.6]} rotation={-1.57} />
    <StreetLight position={[18.8, 0, 5.2]} rotation={-1.57} />
    <StreetLight position={[-8.4, 0, 17.8]} rotation={3.14} />
    <StreetLight position={[8.8, 0, 17.8]} rotation={3.14} />
    <StreetLight position={[-18.6, 0, 12.4]} rotation={1.57} />
    <StreetLight position={[18.8, 0, 12.8]} rotation={-1.57} />
    <StreetLight position={[-16.4, 0, -24.6]} fade={0.22} />
    <StreetLight position={[-2.2, 0, -24.8]} fade={0.24} />
    <StreetLight position={[12.8, 0, -24.5]} fade={0.22} />
    <StreetLight position={[-10.5, 0, -33.4]} fade={0.42} />
    <StreetLight position={[9.4, 0, -33.6]} fade={0.44} />
    <StreetLight position={[-14.6, 0, 27.4]} rotation={3.14} fade={0.22} />
    <StreetLight position={[0.4, 0, 27.6]} rotation={3.14} fade={0.22} />
    <StreetLight position={[14.8, 0, 27.3]} rotation={3.14} fade={0.24} />
    <StreetLight position={[-8.2, 0, 37.2]} rotation={3.14} fade={0.46} />
    <StreetLight position={[8.6, 0, 37.4]} rotation={3.14} fade={0.48} />
    <StreetLight position={[-28.6, 0, -10.4]} rotation={1.57} fade={0.22} />
    <StreetLight position={[-28.8, 0, 8.6]} rotation={1.57} fade={0.24} />
    <StreetLight position={[28.8, 0, -9.8]} rotation={-1.57} fade={0.22} />
    <StreetLight position={[29, 0, 9.2]} rotation={-1.57} fade={0.24} />
    <Quantum position={[-3.4, 0, -16.6]} rotation={1.57} />
    <Skorokoro position={[3.6, 0, -16.4]} rotation={1.52} color="#6d7f8c" rust="#8a4a32" drift={1.2} />
    <Skorokoro position={[8.4, 0, -16.8]} rotation={1.62} color="#8a5a3a" rust="#5a4030" />
    <Skorokoro position={[-9.2, 0, -16.7]} rotation={1.48} color="#4f6a4a" rust="#7a4030" />
    <StreetSeller position={[1.6, 0, -14.4]} rotation={0.05} />
    <SoccerKids position={[-11.6, 0, 14.2]} rotation={0.7} />
    <Tree position={[10.5, 0, -7.5]} scale={1.15} />
    <Tree position={[-12, 0, 6]} />
    <Tree position={[12.2, 0, 8]} scale={1.05} />
    <Tree position={[-6, 0, 13]} scale={1.2} />
    <Tree position={[17.6, 0, 13.4]} scale={0.95} />
    <Tree position={[-18.2, 0, -12.6]} scale={1.05} />
    <Tree position={[18.4, 0, -12.2]} />
    <ShadeTree position={[-11.4, 0, 18.6]} scale={1.05} />
    <ShadeTree position={[11.8, 0, 18.8]} scale={0.98} />
    <ShadeTree position={[-17.2, 0, 1.6]} scale={0.92} />
    <ShadeTree position={[17.4, 0, -2.2]} scale={0.9} />
    <ShadeTree position={[-26.2, 0, -14.4]} scale={0.88} />
    <ShadeTree position={[26.6, 0, -14]} scale={0.9} />
    <ShadeTree position={[-8.4, 0, 27.6]} scale={0.86} />
    <ShadeTree position={[8.8, 0, 27.8]} scale={0.84} />
    {Array.from({ length: 28 }, (_, i) => {
      const a = rand(i + 40) * Math.PI * 2, r = C.grassStart + 0.5 + rand(i + 41) * 3
      return <mesh key={i} position={[Math.cos(a) * r, 0.03, Math.sin(a) * r]} rotation={[i, i * 2, 0]} scale={[1, 0.6, 1]} castShadow>
        <dodecahedronGeometry args={[0.05 + rand(i + 42) * 0.12]} /><meshStandardMaterial color="#8a6a52" roughness={1} flatShading />
      </mesh>
    })}
  </group>
}
