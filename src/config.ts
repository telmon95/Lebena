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
export const PLAYERS = [
  { name: 'Blue', color: '#2878e8', startX: -0.22 },
  { name: 'Red', color: '#e44b43', startX: 0.22 },
]
