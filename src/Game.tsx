import { useFrame, useThree } from '@react-three/fiber'
import { BallCollider, CuboidCollider, Physics, RapierRigidBody, RigidBody, useBeforePhysicsStep } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { C, CPU_AIM, Difficulty } from './config'
import { view } from './input'
import { hit, roll } from './sound'
import { rand } from './Scenery'
import brickUrl from './brick.jpg?inline'

export type Flick = { dx: number; dz: number; speed: number; lift: boolean; spin: number }
export type Player = { name: string; color: string; startX: number }
type Props = {
  turn: number
  players: Player[]
  cpu: boolean
  cpuPlay: boolean
  difficulty: Difficulty
  flick: React.MutableRefObject<Flick | null>
  onMoving: () => void
  onStopped: (scored: boolean, closest: number) => void
  onRange: (close: boolean) => void
}

const { length: L, height: H, depth: D } = C.brick

// A box with slightly uneven corners, so no brick looks factory-new.
function roughBox(x: number, y: number, z: number, seed: number) {
  const geo = new THREE.BoxGeometry(x, y, z, 8, 4, 4)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i)
    const k = Math.round(vx * 100) * 7 + Math.round(vy * 100) * 131 + Math.round(vz * 100) * 977 + seed * 53
    const edges = [Math.abs(vx) / x, Math.abs(vy) / y, Math.abs(vz) / z].filter(v => v > 0.49).length
    const pull = 1 - (edges > 1 ? rand(k) * 0.09 : rand(k) * 0.025)
    p.setXYZ(i, vx * pull, vy * pull, vz * pull)
  }
  geo.computeVertexNormals()
  return geo
}

type Brick = { at: [number, number, number]; size: [number, number, number]; paint: number }
const BRICKS: Brick[] = (() => {
  const bricks: Brick[] = []
  for (let i = 0; i < 3; i++) {
    const x = C.gap / 2 + L / 2 + i * L
    bricks.push({ at: [-x, H / 2, 0], size: [L, H, D], paint: i === 0 ? 2 : i % 2 })
    bricks.push({ at: [x, H / 2, 0], size: [L, H, D], paint: i % 2 ? 0 : 1 })
  }
  bricks.push({ at: [0, H * 1.5, 0], size: [L * 0.95, H, D * 1.15], paint: 0 }) // laid across the top
  return bricks
})()

function Gate() {
  const bricks = BRICKS
  const look = useMemo(() => {
    // surfaces cut from a photo of the real bricks
    const photo = new THREE.TextureLoader().load(brickUrl)
    const maps = [0, 1, 2].map(i => {
      const t = photo.clone()
      t.colorSpace = THREE.SRGBColorSpace
      t.repeat.set(1 / 3, 1); t.offset.set(i / 3, 0)
      t.anisotropy = 8
      return t
    })
    new THREE.ImageLoader().load(brickUrl, img => maps.forEach(t => { t.image = img; t.needsUpdate = true }))
    return bricks.map((b, i) => ({ geo: roughBox(...b.size, i), map: maps[b.paint] }))
  }, [])
  return <>{bricks.map((b, i) =>
    <RigidBody key={i} type="fixed" colliders={false} position={b.at}>
      <CuboidCollider args={[b.size[0] / 2, b.size[1] / 2, b.size[2] / 2]} restitution={0.4} />
      <mesh geometry={look[i].geo} castShadow receiveShadow>
        <meshStandardMaterial map={look[i].map} bumpMap={look[i].map} bumpScale={1} roughness={1} envMapIntensity={0.1} />
      </mesh>
    </RigidBody>)}</>
}

function World({ turn, players, cpu, cpuPlay, difficulty, flick, onMoving, onStopped, onRange }: Props) {
  const wasClose = useRef(false)
  // speeds just before each physics step, to judge how hard a knock was
  const before = useRef([new THREE.Vector3(), new THREE.Vector3()])
  const bodies = useRef<(RapierRigidBody | null)[]>([])
  const s = useRef({ rolling: false, still: 0, time: 0, scored: false, prev: new THREE.Vector3(), spin: 0 })
  const dots = useRef<(THREE.Mesh | null)[]>([])
  const camera = useThree(t => t.camera)
  const size = useThree(t => t.size)
  const target = useRef(new THREE.Vector3(0, 0, C.startZ))

  // Face the gate from behind the marble at the start of each turn.
  useEffect(() => {
    const p = bodies.current[turn]?.translation()
    if (p) view.yaw = Math.atan2(p.x, p.z)
  }, [turn])

  // Shoot whenever the computer's turn is ready, including a second shot in a row.
  useEffect(() => {
    if (!cpuPlay) return
    const id = window.setTimeout(() => {
      const me = bodies.current[1]
      if (!me || s.current.rolling || flick.current) return
      const p = me.translation()
      const aim = CPU_AIM[difficulty]
      const dist = Math.hypot(p.x, p.z)
      const behind = p.z <= 0.5
      const miss = Math.random() < aim.miss
      const side = Math.random() < 0.5 ? -1 : 1
      // A miss aims beside the gap. The opening is only 0.3 wide, so 0.15 past either brick is already out.
      const gateX = behind
        ? Math.sign(p.x || 1) * (difficulty === 'hard' ? 1.25 : 1.6)
        : miss
          ? side * (C.gap / 2 + 0.22 + Math.random() * aim.wide)
          : (Math.random() - 0.5) * (difficulty === 'hard' ? 0.06 : 0.12)
      let dx = gateX - p.x + (Math.random() - 0.5) * aim.wobble
      let dz = (behind ? 1.3 : 0) - p.z + (Math.random() - 0.5) * aim.wobble
      const len = Math.hypot(dx, dz) || 1
      const power = aim.powerMin + Math.random() * (aim.powerMax - aim.powerMin)
      const spin = aim.spin && !behind && dist < C.spinRange ? (p.x > 0.04 ? 1 : p.x < -0.04 ? -1 : 0) : 0
      flick.current = {
        dx: dx / len, dz: dz / len,
        speed: Math.min(C.maxSpeed, Math.max(1.6, dist * 0.95 * power)),
        lift: p.z > 6.5 && Math.random() < (difficulty === 'hard' ? 0.4 : difficulty === 'medium' ? 0.2 : 0.05),
        spin,
      }
    }, 900)
    return () => window.clearTimeout(id)
  }, [cpuPlay, flick, difficulty])

  useBeforePhysicsStep(world => {
    const dt = world.timestep
    // A knock is a sudden change of velocity since the last step.
    const change = bodies.current.map((b, i) => b ? before.current[i].distanceTo(b.linvel() as THREE.Vector3) : 0)
    bodies.current.forEach((b, i) => {
      if (!b || change[i] < 0.2 || !s.current.rolling || s.current.time === 0) return
      const p = b.translation(), r = C.marbleRadius
      const other = bodies.current.findIndex((m, j) => {
        if (j === i || !m || change[j] < 0.2) return false
        const q = m.translation()
        return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < r * 2 + 0.12
      })
      const atBrick = BRICKS.some(k => Math.hypot(
        Math.max(0, Math.abs(p.x - k.at[0]) - k.size[0] / 2),
        Math.max(0, Math.abs(p.y - k.at[1]) - k.size[1] / 2),
        Math.max(0, Math.abs(p.z - k.at[2]) - k.size[2] / 2)) < r + 0.09)
      if (other >= 0) { if (i < other) hit('marble', change[i] / 4) }
      else if (atBrick) hit('brick', change[i] / 4)
      else if (before.current[i].y < -0.4 && p.y < r + 0.08) hit('ground', change[i] / 2.5)
    })
    bodies.current.forEach((b, i) => b && before.current[i].copy(b.linvel()))
    bodies.current.forEach(b => {
      if (!b) return
      const p = b.translation()
      const drag = Math.hypot(p.x, p.z) > C.grassStart ? C.grassDrag : C.earthDrag
      b.setLinearDamping(drag)
      b.setAngularDamping(drag)
    })

    const me = bodies.current[turn]
    if (!me) return
    const st = s.current
    const f = flick.current
    if (f && !st.rolling) {
      flick.current = null
      // a full-power flick makes the marble jump
      const vy = f.lift ? C.throwLift : f.speed >= C.maxSpeed * C.hopAt ? C.hopLift : 0
      me.setLinvel({ x: f.dx * f.speed, y: vy, z: f.dz * f.speed }, true)
      // Spin to match, so the marble rolls instead of skidding.
      const w = f.speed / C.marbleRadius
      me.setAngvel({ x: f.dz * w, y: f.spin * 40, z: -f.dx * w }, true)
      st.spin = f.spin
      Object.assign(st, { rolling: true, still: 0, time: 0, scored: false })
      st.prev.copy(me.translation())
      onMoving()
      return
    }
    if (!st.rolling) return

    // Score: your own marble crosses the gate line, inside the gap and under the top brick.
    const p = me.translation()
    const forward = st.prev.z > 0 && p.z <= 0
    const backward = st.prev.z < 0 && p.z >= 0
    if ((forward || (!C.frontOnly && backward)) && Math.abs(p.x) < C.gap / 2 && p.y < H) st.scored = true
    st.prev.copy(p)

    st.time += dt
    if (st.spin) { // bend the path, fading as the spin wears off
      const v = me.linvel()
      if (Math.hypot(v.x, v.z) > 0.3) {
        const a = st.spin * C.curve * Math.exp(-st.time * 0.8) * dt
        const c = Math.cos(a), n = Math.sin(a)
        me.setLinvel({ x: v.x * c + v.z * n, y: v.y, z: -v.x * n + v.z * c }, true)
      }
    }
    const slow = bodies.current.every(b => {
      if (!b) return true
      const v = b.linvel()
      return Math.hypot(v.x, v.y, v.z) < 0.08
    })
    st.still = slow ? st.still + dt : 0
    if (st.still > 0.4 || st.time > 14) {
      bodies.current.forEach(b => {
        b?.setLinvel({ x: 0, y: 0, z: 0 }, false)
        b?.setAngvel({ x: 0, y: 0, z: 0 }, false)
      })
      st.rolling = false
      // Who is closest to scoring? From behind the gate you first have to get around the bricks.
      const far = bodies.current.map(b => {
        const q = b!.translation()
        if (!C.frontOnly || q.z > 0) return Math.hypot(q.x, q.z)
        const end = C.gap / 2 + 3 * L
        return Math.hypot(Math.abs(q.x) - end, q.z) + end
      })
      onStopped(st.scored, far.indexOf(Math.min(...far)))
    }
  })

  useFrame((_, delta) => {
    const rolling = s.current.rolling
    const me = bodies.current[turn]
    if (!me) return
    const p = me.translation()
    dots.current.forEach((d, i) => {
      if (!d) return
      d.visible = !!view.aim && !rolling
      if (!view.aim) return
      let x = p.x, z = p.z, dx = view.aim.dx, dz = view.aim.dz
      for (let j = 0; j <= i; j++) { // the preview bends with the chosen spin
        const a = view.spin * 0.1, c = Math.cos(a), n = Math.sin(a)
        ;[dx, dz] = [dx * c + dz * n, -dx * n + dz * c]
        x += dx * 0.25; z += dz * 0.25
      }
      d.position.set(x, 0.03, z)
    })
    const close = Math.hypot(p.x, p.z) < C.spinRange
    if (!rolling && close !== wasClose.current) { wasClose.current = close; onRange(close) }
    const speed = Math.max(...bodies.current.map(b => {
      const q = b?.translation(), w = b?.linvel()
      return q && w && q.y < C.marbleRadius + 0.02 ? Math.hypot(w.x, w.z) : 0
    }))
    roll(rolling && speed > 0.15 ? speed : 0)
    const k = 1 - Math.exp(-6 * Math.min(delta, 0.1))
    target.current.lerp(new THREE.Vector3(p.x, p.y, p.z), k)
    const t = target.current
    let pos: THREE.Vector3, look: THREE.Vector3
    if (view.cam === 'top') {
      // Keep the gate, start line, and both marbles inside the open band between the header and footer.
      camera.up.set(0, 0, -1)
      const persp = camera as THREE.PerspectiveCamera
      const vHalf = Math.tan(THREE.MathUtils.degToRad(persp.fov) / 2)
      const aspect = size.width / Math.max(1, size.height)
      const portrait = aspect < 1
      const topPad = 0.16
      const botPad = portrait ? 0.28 : 0.18
      const usable = 1 - topPad - botPad
      const zMin = -1.4
      const zMax = C.startZ + 0.9
      const halfZ = (zMax - zMin) / (2 * usable)
      let height = halfZ / vHalf
      const hHalf = Math.atan(vHalf * aspect)
      height = Math.max(height, 2.4 / Math.tan(hHalf))
      height *= view.zoom
      const lookZ = zMin + height * vHalf * (1 - 2 * topPad)
      pos = new THREE.Vector3(0, height, lookZ)
      look = new THREE.Vector3(0, 0, lookZ)
    } else if (view.cam === 'yard') {
      camera.up.set(0, 1, 0)
      // Wide neighbourhood view: houses, taxi, cars, seller, soccer, and the streets behind.
      pos = new THREE.Vector3(0, 14.2 * view.zoom, 27.6 * view.zoom)
      look = new THREE.Vector3(0, 0.4, -3.2)
    } else {
      camera.up.set(0, 1, 0)
      // Farther from the gate = camera pulls back, and a little higher so the yard stays readable.
      const far = Math.hypot(t.x, t.z)
      const back = (0.85 + far * 0.22) * view.zoom * (size.width < size.height ? 1.8 : 1)
      const fwd = new THREE.Vector3(-Math.sin(view.yaw), 0, -Math.cos(view.yaw))
      pos = t.clone().addScaledVector(fwd, -back).add(new THREE.Vector3(0, 0.35 + back * 0.5, 0))
      look = t.clone().addScaledVector(fwd, 0.35 + far * 0.3)
    }
    camera.position.lerp(pos, k)
    camera.lookAt(look)
    camera.updateMatrixWorld()
    const sp = new THREE.Vector3(p.x, p.y, p.z).project(camera)
    view.marbleScreen = { x: (sp.x + 1) / 2 * size.width, y: (1 - sp.y) / 2 * size.height }
  })

  return <>
    <CuboidCollider args={[45, 0.5, 45]} position={[0, -0.5, 0]} friction={C.friction} />
    <Gate />
    <mesh position={[0, 0.004, C.startZ + 0.14]} rotation={[-Math.PI / 2, 0, 0.012]}>
      <planeGeometry args={[1.5, 0.035]} />
      <meshBasicMaterial color="#4a2a18" transparent opacity={0.8} />
    </mesh>
    {Array.from({ length: 12 }, (_, i) =>
      <mesh key={i} ref={d => { dots.current[i] = d }} visible={false}>
        <sphereGeometry args={[0.016, 8, 8]} />
        <meshBasicMaterial color="#fff4df" />
      </mesh>)}
    {players.map((pl, i) =>
      <RigidBody key={i} ref={b => { bodies.current[i] = b }} colliders={false} ccd canSleep={false}
        position={[pl.startX, C.marbleRadius, C.startZ]}>
        <BallCollider args={[C.marbleRadius]} restitution={C.restitution} friction={C.friction} />
        {/* clear glass with a coloured cat's eye inside */}
        <mesh castShadow>
          <sphereGeometry args={[C.marbleRadius, 32, 32]} />
          <meshPhysicalMaterial color={pl.color} transparent opacity={0.45} roughness={0.01} clearcoat={1} envMapIntensity={3} />
        </mesh>
        {[0, 1.05, 2.1].map(a =>
          <mesh key={a} rotation={[0.35, a, 0.5]} scale={[0.55, 0.88, 0.2]}>
            <sphereGeometry args={[C.marbleRadius, 20, 12]} />
            <meshStandardMaterial color={pl.color} emissive={pl.color} emissiveIntensity={0.8} />
          </mesh>)}
      </RigidBody>)}
  </>
}

export default function Game(props: Props) {
  return <Physics timeStep={1 / 120}><World {...props} /></Physics>
}
