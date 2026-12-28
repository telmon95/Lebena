import { Canvas } from '@react-three/fiber'
import { Suspense, useRef, useState } from 'react'
import { ACESFilmicToneMapping } from 'three'
import { C, PLAYERS } from './config'
import Game, { Flick } from './Game'
import { view } from './input'
import { audio, unlock } from './sound'
import Scenery from './Scenery'

type Point = { x: number; y: number; t: number }

export default function App() {
  const [match, setMatch] = useState(0)
  const [started, setStarted] = useState(false)
  const [muted, setMuted] = useState(false)
  const [turn, setTurn] = useState(0)
  const [shots, setShots] = useState([0, 0])
  const [moving, setMoving] = useState(false)
  const [winner, setWinner] = useState<string | null>(null)
  const [lebena, setLebena] = useState(false)
  const [opener, setOpener] = useState<number | null>(null) // scored first shot, waiting for the reply
  const [draw, setDraw] = useState(false)
  const [throwOn, setThrowOn] = useState(false)
  const [top, setTop] = useState(false)
  const [power, setPower] = useState(0)
  const [note, setNote] = useState('')
  const [close, setClose] = useState(false)
  const [spin, setSpin] = useState(0)
  const flick = useRef<Flick | null>(null)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<{ id: number; shooting: boolean; trail: Point[] } | null>(null)
  const opening = shots[turn] === 0

  function speedOf(trail: Point[], now: number) {
    // Finger speed over the last 90 ms of movement. Uses event times, so slow frames don't matter.
    const b = trail[trail.length - 1]
    if (trail.length < 2 || now - b.t > 120) return null // finger stopped before lifting
    let i = trail.length - 2
    while (i > 0 && b.t - trail[i - 1].t < 90) i--
    const a = trail[i]
    const dt = Math.max(b.t - a.t, 16)
    const dx = b.x - a.x, dy = b.y - a.y
    const dist = Math.hypot(dx, dy)
    if (dist < 10) return null
    return { dx: dx / dist, dy: dy / dist, speed: Math.min(C.maxSpeed, Math.max(C.minSpeed, dist / dt * C.flickScale)) }
  }

  // Screen direction -> ground direction, based on where the camera faces.
  function toGround(x: number, y: number) {
    if (view.top) return { dx: x, dz: y }
    const sin = Math.sin(view.yaw), cos = Math.cos(view.yaw)
    return { dx: x * cos + y * sin, dz: -x * sin + y * cos }
  }

  function down(e: React.PointerEvent) {
    unlock()
    e.currentTarget.setPointerCapture(e.pointerId)
    const r = e.currentTarget.getBoundingClientRect()
    const p = { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp }
    pointers.current.set(e.pointerId, p)
    if (gesture.current) return
    // Start on your marble to flick; anywhere else turns the camera.
    const near = Math.hypot(p.x - view.marbleScreen.x, p.y - view.marbleScreen.y) < 70
    gesture.current = { id: e.pointerId, shooting: near && !moving && !winner && !draw && !draw, trail: [p] }
  }

  function move(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const r = e.currentTarget.getBoundingClientRect()
    const p = { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp }
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1]
    pointers.current.set(e.pointerId, p)
    if (other) { // pinch to zoom, never shoots
      const before = Math.hypot(prev.x - other.x, prev.y - other.y)
      const after = Math.hypot(p.x - other.x, p.y - other.y)
      if (after > 0) view.zoom = Math.min(2.5, Math.max(0.5, view.zoom * before / after))
      gesture.current = null
      view.aim = null
      setPower(0)
      return
    }
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    g.trail.push(p)
    if (g.shooting) {
      const s = speedOf(g.trail, e.timeStamp)
      setPower((s?.speed ?? 0) / C.maxSpeed)
      view.aim = s ? toGround(s.dx, s.dy) : null
    }
    else view.yaw -= (p.x - prev.x) * 0.008
  }

  function up(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId)
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    setPower(0)
    view.aim = null
    if (!g.shooting || e.type === 'pointercancel') return
    const s = speedOf(g.trail, e.timeStamp)
    if (!s) return
    const { dx, dz } = toGround(s.dx, s.dy)
    flick.current = { dx, dz, speed: s.speed, lift: throwOn && opening, spin: close ? spin : 0 }
  }

  function chooseSpin(v: number) { view.spin = v; setSpin(v) }

  function setView(isTop: boolean) { view.top = isTop; setTop(isTop) }

  function onMoving() {
    setMoving(true)
    setNote('')
    setShots(s => s.map((n, i) => i === turn ? n + 1 : n))
  }

  function onStopped(scored: boolean, closest: number) {
    setMoving(false)
    setThrowOn(false)
    chooseSpin(0)
    const win = (i: number) => { setWinner(PLAYERS[i].name); setLebena(shots[i] === 1) }
    const next = (turn + 1) % PLAYERS.length

    if (shots.every(n => n <= 1)) { // opening round: everyone gets a first shot
      if (shots.some(n => n === 0)) {
        if (scored) {
          setOpener(turn)
          setNote(`LEBENA! ${PLAYERS[turn].name} scored. ${PLAYERS[next].name} still gets a shot`)
        }
        setTurn(next)
      } else if (scored && opener !== null) setDraw(true)
      else if (scored) win(turn)
      else if (opener !== null) win(opener)
      else {
        // the marble closest to scoring plays first
        setTurn(closest)
        setNote(`${PLAYERS[closest].name} is closer and plays first`)
      }
    } else if (scored) win(turn)
    else setTurn(next)
  }

  function restart() {
    view.yaw = 0; view.zoom = 1; setView(false)
    flick.current = null
    setNote('')
    setOpener(null); setDraw(false)
    setTurn(0); setShots([0, 0]); setWinner(null); setLebena(false); setMoving(false); setClose(false); chooseSpin(0)
    setMatch(m => m + 1)
  }

  async function fullScreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
        await (screen.orientation as any).lock?.('landscape')
      }
    } catch { setNote('Full screen is blocked here. Open the game in Chrome, or add it to your home screen.') }
  }

  const card = (i: number) =>
    <div className={'card' + (turn === i && !winner ? ' active' : '')} style={{ borderColor: PLAYERS[i].color }}>
      <i style={{ background: PLAYERS[i].color }} />
      <div><b>{PLAYERS[i].name}</b><small>{shots[i]} shots</small></div>
    </div>

  return <main>
    <div className="stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onWheel={e => { view.zoom = Math.min(2.5, Math.max(0.5, view.zoom * (1 + e.deltaY * 0.001))) }}>
      <Canvas shadows="soft" dpr={[1, 2]} camera={{ fov: 40, position: [0, 2, 6] }} gl={{ antialias: true, toneMapping: ACESFilmicToneMapping }}>
        <fog attach="fog" args={['#f0b873', 16, 48]} />
        <hemisphereLight args={['#ffe9c4', '#8a4a28', 1.1]} />
        <directionalLight position={[9, 8, 3]} intensity={3} color="#ffd9a0" castShadow shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={11} shadow-camera-bottom={-11}
          shadow-bias={-0.0004} shadow-normalBias={0.02} />
        <Scenery />
        <Suspense fallback={null}>
          <Game key={match} turn={turn} flick={flick} onMoving={onMoving} onStopped={onStopped} onRange={c => { setClose(c); if (!c) chooseSpin(0) }} />
        </Suspense>
      </Canvas>
    </div>

    <header>
      {card(0)}
      <div className="banner">
        <b>LEBENA</b>
        <small>{moving ? 'Rolling…' : `${PLAYERS[turn].name}'s turn`}</small>
      </div>
      {card(1)}
    </header>

    {power > 0 && <div className="gauge"><i style={{ height: `${power * 100}%` }} /></div>}
    {power > 0 && <b className="percent">{Math.round(power * 100)}{power >= C.hopAt ? ' JUMP!' : ''}</b>}

    {close && !moving && !winner && !draw && <div className="spin">
      <button className={spin === 1 ? 'on' : ''} onClick={() => chooseSpin(spin === 1 ? 0 : 1)}>↶ Spin</button>
      <button className={spin === -1 ? 'on' : ''} onClick={() => chooseSpin(spin === -1 ? 0 : -1)}>Spin ↷</button>
    </div>}

    <footer>
      <div>
        <button onClick={() => setView(!top)}>{top ? 'Play view' : 'Top view'}</button>
        <button onClick={fullScreen}>Full screen</button>
        <button onClick={() => { audio.muted = !muted; setMuted(!muted); unlock() }}>{muted ? '🔇' : '🔊'}</button>
      </div>
      <p>{note || (moving ? '' : 'Flick from your marble · drag to look around')}</p>
      <div>
        {opening && !moving && !winner && !draw &&
          <button className={throwOn ? 'on' : ''} onClick={() => setThrowOn(v => !v)}>Throw {throwOn ? 'on' : 'off'}</button>}
        <button onClick={restart}>Restart</button>
      </div>
    </footer>

    {!started && <section className="start">
      <h1>LEBENA</h1>
      <h2>The game we grew up playing</h2>
      <p>Two players, one phone. Flick from your marble and get it through the gate.</p>
      <button onClick={() => { unlock(); setStarted(true) }}>Start game</button>
    </section>}

    {draw && <section>
      <h1>DRAW!</h1>
      <h2>You both scored. Play again for a winner.</h2>
      <button onClick={restart}>Replay</button>
    </section>}

    {winner && <section>
      {lebena && <h1>LEBENA!</h1>}
      <h2>{winner} wins</h2>
      <button onClick={restart}>Play again</button>
    </section>}
  </main>
}
