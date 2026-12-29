import { Canvas } from '@react-three/fiber'
import { Suspense, useRef, useState } from 'react'
import { ACESFilmicToneMapping } from 'three'
import { C, Difficulty, MARBLES, SEATS } from './config'
import Game, { Flick, Player } from './Game'
import { view } from './input'
import { audio, syncMute, unlock } from './sound'
import Scenery from './Scenery'
import { track } from './stats'

type Point = { x: number; y: number; t: number }

export default function App() {
  const [match, setMatch] = useState(0)
  const [started, setStarted] = useState(false)
  const [help, setHelp] = useState(false)
  const [chosen, setChosen] = useState<number[]>([])
  const [cpu, setCpu] = useState(false)
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null)
  const [leaving, setLeaving] = useState(false)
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
  const [cam, setCam] = useState<'play' | 'top' | 'yard'>('play')
  const [power, setPower] = useState(0)
  const [note, setNote] = useState('')
  const [close, setClose] = useState(false)
  const [spin, setSpin] = useState(0)
  const flick = useRef<Flick | null>(null)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<{ id: number; shooting: boolean; trail: Point[] } | null>(null)
  const opening = shots[turn] === 0
  const players: Player[] = [0, 1].map(i => ({ ...(MARBLES[chosen[i] ?? i]), startX: SEATS[i] }))
  const pickingLevel = started && cpu && !difficulty
  const picking = started && (!cpu || !!difficulty) && chosen.length < (cpu ? 1 : 2)
  const cpuTurn = cpu && turn === 1 && !moving && !winner && !draw && !help && !leaving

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
    if (view.cam !== 'play') return { dx: x, dz: y }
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
    gesture.current = { id: e.pointerId, shooting: near && !moving && !winner && !draw && !help && !picking && !pickingLevel && !cpuTurn && !leaving, trail: [p] }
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
    track('game-click', 'Player flicked a marble')
  }

  function chooseSpin(v: number) { view.spin = v; setSpin(v) }

  function setView(next: 'play' | 'top' | 'yard') {
    view.cam = next
    view.top = next !== 'play'
    setCam(next)
    setTop(next !== 'play')
  }

  function cycleView() {
    setView(cam === 'play' ? 'top' : cam === 'top' ? 'yard' : 'play')
  }

  function onMoving() {
    setMoving(true)
    setNote('')
    setShots(s => s.map((n, i) => i === turn ? n + 1 : n))
    track(cpu && turn === 1 ? 'shot-cpu' : 'shot-player', cpu && turn === 1 ? 'Computer shot' : 'Player shot')
  }

  function onStopped(scored: boolean, closest: number) {
    setMoving(false)
    setThrowOn(false)
    chooseSpin(0)
    if (scored) track('score', 'Marble scored')
    const finish = (kind: 'win' | 'draw' | 'lebena') => {
      track('match-complete', 'Match finished')
      track(`match-${kind}`, kind === 'draw' ? 'Match ended in a draw' : kind === 'lebena' ? 'Match won on the first shot' : 'Match won')
      if (cpu) track(`match-complete-cpu-${difficulty ?? 'medium'}`, 'Computer match finished')
      else track('match-complete-two', 'Two-player match finished')
    }
    const win = (i: number) => {
      setWinner(players[i].name)
      const first = shots[i] === 1
      setLebena(first)
      finish(first ? 'lebena' : 'win')
    }
    const next = (turn + 1) % players.length

    if (shots.every(n => n <= 1)) { // opening round: everyone gets a first shot
      if (shots.some(n => n === 0)) {
        if (scored) {
          setOpener(turn)
          setNote(`LEBENA! ${players[turn].name} scored. ${players[next].name} still gets a shot`)
        }
        setTurn(next)
      } else if (scored && opener !== null) { setDraw(true); finish('draw') }
      else if (scored) win(turn)
      else if (opener !== null) win(opener)
      else {
        // the marble closest to scoring plays first
        setTurn(closest)
        setNote(`${players[closest].name} is closer and plays first`)
      }
    } else if (scored) win(turn)
    else setTurn(next)
  }

  function restart() {
    view.yaw = 0; view.zoom = 1; setView('play')
    flick.current = null
    setNote('')
    setOpener(null); setDraw(false)
    setTurn(0); setShots([0, 0]); setWinner(null); setLebena(false); setMoving(false); setClose(false); chooseSpin(0)
    setMatch(m => m + 1)
  }

  function startMatch(vsCpu: boolean) {
    unlock()
    track(vsCpu ? 'click-play-computer' : 'click-two-players', vsCpu ? 'Clicked Play computer' : 'Clicked Two players')
    setCpu(vsCpu)
    setDifficulty(null)
    setChosen([])
    setStarted(true)
  }

  function askLeave() { setLeaving(true) }

  function goHome() {
    if (started && chosen.length === 2 && !winner && !draw)
      track('match-leave', 'Left a match before it finished')
    restart()
    setHelp(false)
    setLeaving(false)
    setChosen([])
    setCpu(false)
    setDifficulty(null)
    setStarted(false)
  }

  function chooseMarble(i: number) {
    if (chosen.includes(i)) return
    if (cpu) {
      if (chosen.length) return
      const other = MARBLES.findIndex((_, j) => j !== i)
      setChosen([i, other < 0 ? 0 : other])
      track('match-start', 'Match started')
      track(`match-start-cpu-${difficulty ?? 'medium'}`, 'Computer match started')
      return
    }
    if (chosen.length >= 2) return
    setChosen(c => {
      const next = [...c, i]
      if (next.length === 2) {
        track('match-start', 'Match started')
        track('match-start-two', 'Two-player match started')
      }
      return next
    })
  }

  function pickLevel(level: Difficulty) {
    track(`difficulty-${level}`, `Chose ${level} computer`)
    setDifficulty(level)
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
    <div className={'card' + (turn === i && !winner ? ' active' : '')} style={{ borderColor: players[i].color }}>
      <i style={{ background: players[i].color }} />
      <div><b>{players[i].name}</b><small>{shots[i]} shots</small></div>
    </div>

  return <main>
    <div className="stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onWheel={e => { view.zoom = Math.min(2.5, Math.max(0.5, view.zoom * (1 + e.deltaY * 0.001))) }}>
      <Canvas shadows="soft" dpr={[1, 2]} camera={{ fov: 40, position: [0, 2, 6] }} gl={{ antialias: true, toneMapping: ACESFilmicToneMapping }}>
        <fog attach="fog" args={['#d7b76c', 24, 86]} />
        <hemisphereLight args={['#ffe9c4', '#8a4a28', 1.1]} />
        <directionalLight position={[9, 8, 3]} intensity={3} color="#f0d7a0" castShadow shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={11} shadow-camera-bottom={-11}
          shadow-bias={-0.0004} shadow-normalBias={0.02} />
        <Scenery />
        <Suspense fallback={null}>
          <Game key={match} turn={turn} players={players} cpu={cpu && chosen.length === 2} cpuPlay={cpuTurn && chosen.length === 2} difficulty={difficulty ?? 'medium'} flick={flick} onMoving={onMoving} onStopped={onStopped} onRange={c => { setClose(c); if (!c) chooseSpin(0) }} />
        </Suspense>
      </Canvas>
    </div>

    <header>
      {card(0)}
      <div className="banner">
        <b>LEBENA</b>
        <small>{moving ? 'Rolling…' : cpuTurn ? 'Computer is aiming…' : `${players[turn].name}'s turn`}</small>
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
        <button onClick={cycleView}>{cam === 'play' ? 'Top view' : cam === 'top' ? 'Yard view' : 'Play view'}</button>
        <button onClick={fullScreen}>Full screen</button>
        <button onClick={() => { audio.muted = !muted; setMuted(!muted); unlock(); syncMute() }}>{muted ? '🔇' : '🔊'}</button>
        <button onClick={() => { track('click-help', 'Opened help'); setHelp(true) }}>Help</button>
      </div>
      <p>{note || (moving ? '' : cpuTurn ? 'Computer is aiming…' : 'Flick from your marble · drag to look around')}</p>
      <div>
        {opening && !moving && !winner && !draw &&
          <button className={throwOn ? 'on' : ''} onClick={() => setThrowOn(v => !v)}>Throw {throwOn ? 'on' : 'off'}</button>}
        <button onClick={() => { track('click-restart', 'Restarted a match'); restart() }}>Restart</button>
        {started && <button onClick={askLeave}>Start page</button>}
      </div>
    </footer>

    {!started && <section className="start">
      <h1>LEBENA</h1>
      <h2>The games that shaped us deserve to live on.</h2>
      <p>A digital home for Di'ali, the marble game many of us grew up playing outdoors. Flick from your marble and send it through the gate. Play a friend on this phone, or play the computer.</p>
      <button onClick={() => startMatch(false)}>Two players</button>
      <button onClick={() => startMatch(true)}>Play computer</button>
      <button className="help-link" onClick={() => { track('click-help', 'Opened help'); setHelp(true) }}>How to play</button>
    </section>}

    {pickingLevel && !help && <section className="start pick">
      <h2>How hard should the computer play?</h2>
      <p>Easy misses often. Hard still aims well, but it can miss.</p>
      <button onClick={() => pickLevel('easy')}>Easy</button>
      <button onClick={() => pickLevel('medium')}>Medium</button>
      <button onClick={() => pickLevel('hard')}>Hard</button>
      <button className="help-link" onClick={askLeave}>Start page</button>
    </section>}

    {picking && !help && <section className="start pick">
      <h2>{cpu ? 'Choose your marble' : chosen.length === 0 ? 'Player 1, choose your marble' : 'Player 2, choose your marble'}</h2>
      <p>Each player needs a different marble.</p>
      <div className="marbles">
        {MARBLES.map((m, i) =>
          <button key={m.name} disabled={chosen.includes(i)} className={chosen.includes(i) ? 'taken' : ''} onClick={() => chooseMarble(i)}>
            <i style={{ background: m.color }} />
            {m.name}
          </button>)}
      </div>
      <button className="help-link" onClick={askLeave}>Start page</button>
    </section>}

    {help && <section className="help">
      <h1>How to play</h1>
      <ul>
        <li>Lebena brings Di'ali to the phone. The game is the same childhood contest: flick a marble through a brick gate, with friends, outdoors, and a little friendly rivalry.</li>
        <li>Choose Two players on one phone, or Play computer. Against the computer, pick Easy, Medium, or Hard. Easy misses often. Hard aims and keeps playing through the match. Each side uses a different marble. You start, then turns alternate. If the computer is closer after the opening shots, it plays first.</li>
        <li>Flick: swipe starting on your marble. A faster swipe hits harder.</li>
        <li>Look around: drag anywhere else to turn a full circle. Pinch to zoom. Top view looks straight down. Yard view pulls back to show the houses, taxi, cars, street seller, and kids playing soccer.</li>
        <li>Throw is only for the opening shot. It lifts the marble over the ground.</li>
        <li>A full-power flick makes the marble jump.</li>
        <li>Near the gate, Spin bends the shot left or right.</li>
        <li>Score by sending your marble through the gap, under the top brick, from the front.</li>
        <li>Both players get an opening shot. If both score, it is a draw. If only one scores on that first shot, that is LEBENA.</li>
        <li>After the opening round, the first player to score wins.</li>
      </ul>
      <button onClick={() => setHelp(false)}>Close</button>
    </section>}

    {draw && <section>
      <h1>DRAW!</h1>
      <h2>You both scored. Play again for a winner.</h2>
      <button onClick={() => { track('click-play-again', 'Played again after a draw'); restart() }}>Replay</button>
      <button className="help-link" onClick={askLeave}>Start page</button>
    </section>}

    {winner && <section>
      {lebena && <h1>LEBENA!</h1>}
      <h2>{winner} wins</h2>
      <button onClick={() => { track('click-play-again', 'Played again after a win'); restart() }}>Play again</button>
      <button className="help-link" onClick={askLeave}>Start page</button>
    </section>}

    {leaving && <section className="confirm">
      <div className="popup">
        <h2>Leave this game?</h2>
        <p>Are you sure you want to exit? This match will end and you will go back to the start page.</p>
        <button onClick={goHome}>Yes, leave</button>
        <button className="help-link" onClick={() => setLeaving(false)}>Keep playing</button>
      </div>
    </section>}
  </main>
}
