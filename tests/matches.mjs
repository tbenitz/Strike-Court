import { Match } from '../match.js'
import { modes, defaults } from '../rules.js'
import assert from 'node:assert/strict'
let seed = 11671
Math.random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
for (const [mode] of modes) {
  const g = new Match({ ...defaults, mode, target: 80, sets: 1, fast: true, level: 1 })
  const step = 1 / 120
  let i = 0
  for (; i < 120 * 240 && g.state !== 'over'; i++) {
    if (g.state === 'ready' && !g.server && g.elapsed > 0.07 && !g.held) {
      let pin = g.standing(1)[0]
      if (pin) {
        g.aim = { x: pin.position.x + 0.08, z: pin.position.z }
      }
      g.press(g.call || 'drive')
    }
    if (g.state === 'live' && g.nextHit && !g.held && !g.pending && !g.players[0].swing?.chosen)
      g.press('curve')
    if (g.held && g.time - g.held.start > 0.4) g.release(g.held.shot)
    g.advance(step)
    if (mode === 'practice' && g.turn === 5) break
  }
  console.log(
    mode,
    g.state,
    g.scores,
    'turns',
    g.turn,
    'longest',
    g.stats.longest,
    'returns',
    g.stats.returns,
    'time',
    Math.round(g.time),
  )
  assert.ok(g.turn > 0)
  if (!['practice', 'defend'].includes(mode)) assert.equal(g.state, 'over')
  if (mode === 'ten') assert.ok(g.frames.every((f) => f.done))
}
