// From the repository root, run with Node 22+ via node tests/physics.mjs.
import assert from 'node:assert/strict'
import { createPhysics } from '../physics.js'
const at = { x: 0.68, y: 2.22, z: 9.35 }
const dt = 1 / 120
const advance = (sim, n) => Array.from({ length: n }, () => sim.step(dt)).flat()
const count = (sim, side = 1) => sim.pins[side].filter((p) => p.active && sim.down(p)).length
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) < e, `${a} is not within ${e} of ${b}`)

// Predictions and live flight agree all the way up to first contact.
for (const shot of [
  'flat',
  'drive',
  'lob',
  'curve',
  'slice',
  'topspin',
  'smash',
  'bank',
  'drop',
  'block',
  'pass',
  'volley',
  'serve',
  'bounce',
]) {
  const sim = createPhysics({ wind: 0.7 }),
    b = sim.addBall(at)
  const target = { shot, x: 0.1, z: shot === 'drop' ? -3.6 : -11.35, power: 1, spin: 1 }
  const plan = sim.plan(at, target)
  sim.shoot(b, plan)
  const path = sim.predict(at, b, plan.time + 0.1)
  const events = []
  for (const p of path.slice(1)) {
    events.push(...advance(sim, 2))
    if (b.collided || b.out) break
    near(p.x, b.position.x)
    near(p.y, b.position.y)
    near(p.z, b.position.z)
  }
  assert.ok(
    events.some((e) => e.type === (shot === 'drop' ? 'bounce' : 'pin')),
    shot,
  )
  assert.equal(
    events.some((e) => e.type === 'bank'),
    shot === 'bank',
  )
  assert.equal(
    events.some((e) => e.type === 'net'),
    false,
  )
}

// Identical delivery, three different physical configurations.
function deliver(ids, x = 0.105) {
  const sim = createPhysics(),
    b = sim.addBall(at)
  sim.reset(1, ids)
  sim.shoot(b, sim.plan(at, { shot: 'drive', x, z: -11.6, power: 1, spin: 1 }))
  const events = advance(sim, 280)
  assert.equal(count(sim, 0), 0)
  const down = count(sim)
  for (const p of sim.pins[1]) if (p.active && sim.down(p)) sim.retire(p)
  assert.equal(count(sim), 0)
  assert.equal(sim.pins[1].filter((p) => p.active).length, (ids?.length ?? 10) - down)
  sim.removeBall(b)
  assert.equal(sim.balls.length, 0)
  return { down, contacts: events.filter((e) => e.type === 'pin').length }
}
assert.deepEqual(deliver(), { down: 10, contacts: 1 })
assert.deepEqual(deliver([0]), { down: 1, contacts: 1 })
assert.deepEqual(deliver([6, 9]), { down: 0, contacts: 0 })

// Signed rotation, a real net collision and a lateral fault.
{
  const sim = createPhysics(),
    b = sim.addBall({ x: 0, y: 1.25, z: 6 })
  const position = b.position
  const sample = (x, y) =>
    sim.predict(position, { velocity: { x: 0, y: 1, z: -12 }, angularVelocity: { x, y, z: 0 } }, 0.4).at(-1)
  assert.ok(sample(-90, 0).y < sample(90, 0).y)
  assert.ok(sample(0, 100).x < sample(0, -100).x)
  b.velocity.set(0, 0, -12)
  assert.ok(advance(sim, 72).some((e) => e.type === 'net'))
  const side = sim.addBall({ x: 5, y: 1, z: 3 })
  side.velocity.set(10, 0, 0)
  assert.ok(advance(sim, 10).some((e) => e.type === 'out' && e.ball === side))
}
function bounce(surface) {
  const sim = createPhysics({ surface })
  const b = sim.addBall({ x: 0, y: 0.6, z: 5 })
  b.velocity.set(0.5, -2, -4)
  for (let i = 0; i < 45; i++) if (sim.step(dt).some((e) => e.type === 'bounce')) return b.velocity.y
}
assert.ok(bounce('rubber') > bounce('grass'))
{
  const sim = createPhysics()
  sim.reset(1, [0, 3, 5], 0.2)
  sim.moveRack(1, -0.6)
  near(sim.pins[1][0].position.x, -0.6)
  const p = sim.pins[1][0]
  p.quaternion.set(Math.sin(0.1), 0, 0, Math.cos(0.1))
  assert.equal(sim.down(p), false)
  p.quaternion.set(0.7071, 0, 0, 0.7071)
  assert.equal(sim.down(p), true)
}
console.log('Flight, bounce, pinfall, full strike, gap, bank and net tests passed')
