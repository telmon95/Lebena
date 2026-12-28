// Every number worth tuning lives here.
export const C = {
  arenaRadius: 11,
  grassStart: 9,            // bare earth fades into grass from here
  marbleRadius: 0.075,
  brick: { length: 0.62, height: 0.24, depth: 0.28 },  // proportions from a photo of the real gate
  gap: 0.3,                // the "two fingers" opening
  earthDrag: 0.85,          // higher = stops sooner
  grassDrag: 2.6,
  restitution: 0.55,        // bounciness
  friction: 0.6,
  flickScale: 3.6,          // finger px/ms -> marble m/s
  minSpeed: 0.6,
  maxSpeed: 9,
  throwLift: 2.6,
  startZ: 7.8,           // opening line, well back from the gate
  hopAt: 0.95,              // share of full power where the flick makes the marble jump
  hopLift: 1.6,
  spinRange: 3.5,           // spin is offered this close to the gate
  curve: 1.1,               // how sharply spin bends the path (radians per second)
  frontOnly: true,          // open rule: does a shot from the back count?
}
export const SEATS = [-0.22, 0.22]
export const MARBLES = [
  { name: 'Blue', color: '#2878e8' },
  { name: 'Red', color: '#e44b43' },
  { name: 'Green', color: '#2f9e44' },
  { name: 'Gold', color: '#d4a017' },
  { name: 'Purple', color: '#8b4fd6' },
  { name: 'Clear', color: '#cfefff' },
]
export const PLAYERS = MARBLES.slice(0, 2).map((m, i) => ({ ...m, startX: SEATS[i] }))
export type Difficulty = 'easy' | 'medium' | 'hard'
// Easy misses and mis-hits often. Hard aims, powers, and recovers through a full match.
export const CPU_AIM: Record<Difficulty, {
  miss: number
  wobble: number
  wide: number
  powerMin: number
  powerMax: number
  spin: boolean
}> = {
  easy: { miss: 0.85, wobble: 0.18, wide: 1.1, powerMin: 0.42, powerMax: 0.85, spin: false },
  medium: { miss: 0.42, wobble: 0.08, wide: 0.55, powerMin: 0.8, powerMax: 1.05, spin: false },
  hard: { miss: 0.08, wobble: 0.03, wide: 0.28, powerMin: 0.94, powerMax: 1.02, spin: true },
}
