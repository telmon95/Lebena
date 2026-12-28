// Marble sounds made on the device, so there are no audio files to load.
let ctx: AudioContext | null = null
let noise: AudioBuffer
let rollGain: GainNode
export const audio = { muted: false }

// Browsers only allow sound after a tap, so call this from one.
export function unlock() {
  try {
    if (!ctx) {
      ctx = new AudioContext()
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      // the scrape of a marble rolling on hard earth
      const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter()
      src.buffer = noise; src.loop = true
      filter.type = 'bandpass'; filter.frequency.value = 650; filter.Q.value = 0.8
      rollGain = ctx.createGain(); rollGain.gain.value = 0
      src.connect(filter).connect(rollGain).connect(ctx.destination)
      src.start()
    }
    ctx.resume()
  } catch { ctx = null }
}

function ping(freq: number, level: number, length: number, type: OscillatorType = 'sine') {
  const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime
  o.type = type; o.frequency.value = freq * (0.97 + Math.random() * 0.06)
  g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.001, t + length)
  o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + length)
}

function tick(freq: number, level: number, length: number) {
  const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain(), t = ctx!.currentTime
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.5
  g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.001, t + length)
  s.connect(f).connect(g).connect(ctx!.destination); s.start(t, Math.random() * 0.5, length)
}

// strength: 0 (soft touch) to 1 (hardest hit)
export function hit(what: 'marble' | 'brick' | 'ground', strength: number) {
  if (!ctx || audio.muted || strength < 0.04) return
  const v = Math.min(1, strength)
  if (what === 'marble') { // bright, ringing glass "clack"
    ping(3100, 0.35 * v, 0.09); ping(5200, 0.18 * v, 0.05); tick(6000, 0.5 * v, 0.02)
  } else if (what === 'brick') { // lower, dead "tock"
    ping(780, 0.5 * v, 0.07, 'triangle'); ping(1900, 0.12 * v, 0.035); tick(1500, 0.8 * v, 0.045)
  } else tick(300, 0.7 * v, 0.07) // thud when it lands after a jump
}

export function roll(speed: number) {
  if (ctx) rollGain.gain.setTargetAtTime(audio.muted ? 0 : Math.min(0.12, speed * 0.02), ctx.currentTime, 0.05)
}
