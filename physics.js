// Strike Court • SI units, +Y up. A two-stage shooting method inverts the
// same flight integrator that advances the live balls. No target attraction.
import { World, Body, Vec3, Material, ContactMaterial, Box, Sphere, Plane } from './vendor/cannon.js'

const G = 9.81,
  R = 0.135,
  COM = 0.32,
  STEP = 1 / 240
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const all = Array.from({ length: 10 }, (_, i) => i)
const vec = (v) => new Vec3(v.x, v.y, v.z)
// Normal restitution, sliding friction, spin retention, pin friction.
const surfaces = {
  hard: [0.69, 0.45, 0.89, 0.3],
  clay: [0.62, 0.62, 0.8, 0.3],
  grass: [0.49, 0.35, 0.81, 0.3],
  synthetic: [0.65, 0.43, 0.88, 0.3],
  wood: [0.6, 0.29, 0.92, 0.3],
  rubber: [0.79, 0.6, 0.76, 0.32],
  ice: [0.49, 0.11, 0.97, 0.075],
}
// Horizontal launch speed, topspin (rad/s), sidespin coefficient, minimum hang time.
const strokes = {
  flat: [17.7, 27, 23, 0.46],
  serve: [19.2, 32, 28, 0.43],
  slice: [15.8, -58, 37, 0.42],
  smash: [24.5, 66, 15, 0.35],
  lob: [12.1, 22, 28, 1.62],
  volley: [17.1, 11, 22, 0.36],
  topspin: [18.9, 118, 24, 0.46],
  curve: [17.8, 20, 174, 0.48],
  drive: [21.3, 73, 19, 0.37],
  drop: [10.6, -46, 25, 0.85],
  block: [13.7, -22, 16, 0.6],
  pass: [20.8, 31, 74, 0.42],
  bank: [20.7, 27, 26, 0.52],
  bounce: [22.7, 92, 24, 0.39],
}

export function createPhysics({ width = 10.8, net = 0.93, wind = 0, surface = 'hard', ball = {} } = {}) {
  const { mass = 0.4, bounce = 1, friction = 1, spin = 1 } = ball
  const court = surfaces[surface] || surfaces.hard
  const wood = surface === 'ice' ? surfaces.ice : surfaces.wood
  const wall = width / 2 - R
  const world = new World({ gravity: new Vec3(0, -G, 0), allowSleep: true })
  world.solver.iterations = 8
  world.broadphase.useBoundingBoxes = true
  const pm = new Material(),
    bm = new Material(),
    fm = new Material()
  function contact(a, b, friction, restitution) {
    world.addContactMaterial(
      new ContactMaterial(a, b, {
        friction,
        restitution,
        contactEquationStiffness: 2e6,
        contactEquationRelaxation: 3,
      }),
    )
  }
  contact(pm, pm, 0.17, 0.53)
  contact(pm, bm, 0.22, 0.57)
  contact(pm, fm, court[3], 0.16)
  const floor = new Body({
    mass: 0,
    shape: new Plane(),
    material: fm,
    collisionFilterGroup: 4,
    collisionFilterMask: 1,
  })
  floor.quaternion.setFromAxisAngle(new Vec3(1, 0, 0), -Math.PI / 2)
  world.addBody(floor)
  // The visible pinsetter backstops and wooden deck edges also catch
  // rolling and sliding pins. They move with the deck in moving-rack play.
  const rails = [1, -1].map((side) => {
    function rim(x, y, z, dx, dy, dz) {
      const body = new Body({ mass: 0, material: pm, collisionFilterGroup: 4, collisionFilterMask: 1 })
      body.addShape(new Box(new Vec3(dx, dy, dz)), new Vec3(x, y, z * side))
      world.addBody(body)
      return body
    }
    return [
      rim(0, 0.34, 14.5, 2.59, 0.34, 0.15),
      rim(-2.67, 0.045, 12.425, 0.075, 0.045, 1.91),
      rim(2.67, 0.045, 12.425, 0.075, 0.045, 1.91),
    ]
  })
  const balls = [],
    offsets = [0, 0]
  let events = [],
    clock = 0,
    lastClack = -1

  function hit(body, side, type, speed) {
    events.push({ type, ball: body, side, speed })
  }
  // Five overlapping lobes define the belly, shoulder, narrow neck and head.
  // The foot is a ring of five small contacts, allowing wobble and recovery.
  function makePin(index, side) {
    const body = new Body({
      mass: 0.245,
      material: pm,
      linearDamping: 0.21,
      angularDamping: 0.36,
      sleepSpeedLimit: 0.19,
      sleepTimeLimit: 0.19,
      collisionFilterGroup: 1,
    })
    function bead(h, r, x = 0, z = 0) {
      body.addShape(new Sphere(r), new Vec3(x, h - COM, z))
    }
    bead(0.139, 0.135)
    bead(0.274, 0.195)
    bead(0.419, 0.146)
    bead(0.561, 0.097)
    bead(0.735, 0.125)
    for (let k = 0; k < 5; k++)
      bead(0.034, 0.034, 0.092 * Math.cos((k * 2 * Math.PI) / 5), 0.092 * Math.sin((k * 2 * Math.PI) / 5))
    // Inertia of a pin revolved around its long axis, rather than the
    // bounding prism approximation applied to arbitrary compounds.
    body.inertia.set(0.044 * body.mass, 0.014 * body.mass, 0.044 * body.mass)
    body.invInertia.set(1 / body.inertia.x, 1 / body.inertia.y, 1 / body.inertia.z)
    body.updateInertiaWorld(true)
    const pin = {
      index,
      side,
      active: false,
      body,
      position: body.position,
      quaternion: body.quaternion,
      velocity: body.velocity,
      angularVelocity: body.angularVelocity,
    }
    body.pin = pin
    body.addEventListener('collide', (e) => {
      if (e.body.gameBall || clock - lastClack < 0.032) return
      const speed = Math.abs(e.contact.getImpactVelocityAlongNormal())
      if (speed > 1.05) {
        hit(null, side, 'clack', speed)
        lastClack = clock
      }
    })
    return pin
  }
  const pins = [0, 1].map((side) => all.map((id) => makePin(id, side)))
  function retire(p) {
    if (!p.active) return
    p.active = false
    world.removeBody(p.body)
    p.body.sleep()
  }
  function reset(side, ids = all, offset = 0) {
    offsets[side] = offset
    for (const rim of rails[side]) {
      rim.position.x = offset
      rim.aabbNeedsUpdate = true
    }
    const keep = new Set(ids)
    for (const p of pins[side]) {
      const b = p.body
      retire(p)
      const row = Math.floor((Math.sqrt(8 * p.index + 1) - 1) * 0.5)
      const col = p.index - (row * (row + 1)) / 2
      b.position.set(offset + ((col - row * 0.5) * 2) / 3, COM, (side ? -1 : 1) * (11.35 + row * 0.56))
      b.quaternion.set(0, 0, 0, 1)
      b.previousPosition.copy(b.position)
      b.previousQuaternion.copy(b.quaternion)
      b.force.setZero()
      b.torque.setZero()
      b.updateInertiaWorld(true)
      b.aabbNeedsUpdate = true
      if (keep.has(p.index)) {
        p.active = true
        world.addBody(b)
        b.sleep()
      }
    }
  }
  function moveRack(side, offset) {
    const dx = offset - offsets[side]
    offsets[side] = offset
    for (const rim of rails[side]) {
      rim.position.x = offset
      rim.aabbNeedsUpdate = true
    }
    for (const p of pins[side])
      if (p.active) {
        p.position.x += dx
        p.body.aabbNeedsUpdate = true
      }
  }
  function down(p) {
    if (!p.active) return true
    const { x, y, z } = p.position,
      q = p.quaternion
    const up = 1 - 2 * (q.x * q.x + q.z * q.z)
    if (Math.abs(x - offsets[p.side]) > 2.6 || Math.abs(z) > 14.3 || Math.abs(z) < 10.55) return true
    // Once nearly horizontal a pin cannot return by rocking on the foot.
    // Less conclusive leans need a low, settled centre of gravity.
    return (
      up < 0.52 ||
      (up < 0.83 &&
        y < COM - 0.017 &&
        (p.body.sleepState === Body.SLEEPING ||
          (p.angularVelocity.lengthSquared() < 0.55 && p.velocity.lengthSquared() < 0.12)))
    )
  }
  reset(0)
  reset(1)

  function addBall(position) {
    const b = new Body({
      position: vec(position),
      mass,
      material: bm,
      shape: new Sphere(R),
      collisionFilterGroup: 2,
      collisionFilterMask: 1,
      linearDamping: 0,
      angularDamping: 0,
      allowSleep: false,
    })
    b.gameBall = true
    b.addEventListener('collide', (e) => {
      if (!e.body.pin || b.collided) return
      b.collided = true
      hit(b, e.body.pin.side, 'pin', b.velocity.length())
    })
    balls.push(b)
    world.addBody(b)
    return b
  }
  function removeBall(b) {
    const i = balls.indexOf(b)
    if (i >= 0) {
      balls.splice(i, 1)
      world.removeBody(b)
    }
  }
  function shoot(b, aim) {
    b.velocity.copy(aim.velocity)
    b.angularVelocity.copy(aim.angularVelocity)
    b.bank = !!aim.bank
    b.collided = b.out = b.netHit = false
    b.updateMassProperties()
    b.wakeUp()
    b.aabbNeedsUpdate = true
  }

  // Magnus lift is proportional to omega cross velocity. On a bounce
  // the tangential impulse transfers momentum between spin and translation.
  function lift(w, a) {
    // A bounded lift coefficient prevents the linear Magnus approximation
    // from diverging for very light balls and overcharged spin rackets.
    const r = ((w.x * w.x + w.y * w.y + w.z * w.z) * a * a) / (238 * 238)
    return (0.00375 * a) / Math.sqrt(Math.sqrt(1 + r * r))
  }
  function air(v, w, m, h) {
    const a = 0.4 / m
    const drag = 0.0069 * a * Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z)
    const k = lift(w, a)
    const dx = wind * a - drag * v.x + k * (w.y * v.z - w.z * v.y)
    const dy = -drag * v.y + k * (w.z * v.x - w.x * v.z)
    const dz = -drag * v.z + k * (w.x * v.y - w.y * v.x)
    v.x += dx * h
    v.y += dy * h
    v.z += dz * h
    const loss = 1 - 0.134 * h
    w.x *= loss
    w.y *= loss
    w.z *= loss
  }
  function free(p, v, w, m, h) {
    air(v, w, m, h)
    v.y -= G * h
    p.x += v.x * h
    p.y += v.y * h
    p.z += v.z * h
  }
  function rebound(p, v, w) {
    const s = Math.abs(p.z) > 10.55 ? wood : court
    const normal = Math.max(0, -v.y)
    const e = normal < 0.42 ? 0 : Math.min(0.94, s[0] * bounce)
    const sx = v.x + R * w.z,
      sz = v.z - R * w.x
    const scale = Math.min(2 / 7, (s[1] * friction * (1 + e) * normal) / (Math.sqrt(sx * sx + sz * sz) || 1))
    const ix = -sx * scale,
      iz = -sz * scale
    v.x += ix
    v.z += iz
    v.y = normal * e
    w.x -= (iz * 2.5) / R
    w.z += (ix * 2.5) / R
    if (normal > 0.42) {
      w.x *= s[2]
      w.y *= s[2]
      w.z *= s[2]
    } else {
      const roll = 1 - s[1] * 0.003
      v.x *= roll
      v.z *= roll
      w.x *= roll
      w.z *= roll
    }
    p.y = R + Math.max(0, R - p.y) * e
    return normal
  }
  function reflect(p, v, w) {
    const sign = Math.sign(p.x)
    p.x = sign * wall - (p.x - sign * wall) * 0.9
    v.x = -v.x * 0.9
    const slip = (v.z - sign * w.y * R) * 0.065
    v.z -= slip
    w.y += (sign * slip * 2.5) / R
    w.z *= 0.85
  }
  // Iterate the three initial velocity components to put the projectile
  // at the requested target at flight time T. Bank shots solve against
  // the reflected boundary, with energy loss and wall friction included.
  function plan(
    position,
    { x = 0, z = position.z > 0 ? -11.35 : 11.35, shot = 'flat', power = 1, spin: sideSpin = 0 } = {},
  ) {
    const [speed, top, lateral, minT] = strokes[shot] || strokes.flat
    const bank = shot === 'bank',
      sign = sideSpin ? Math.sign(sideSpin) : x < 0 ? -1 : 1
    const dx = (bank ? 2 * sign * wall - x : x) - position.x,
      dz = z - position.z
    const dist = Math.hypot(dx, dz) || 0.001
    const ratio = clamp(-position.z / (dz || 1), 0, 1)
    const goal = Math.abs(z) >= 10.55 ? (shot === 'drive' ? 0.17 : 0.25) : R
    const sideAmount = sideSpin === 0 && shot === 'curve' ? 1 : sideSpin
    const w = new Vec3((top * dz) / dist, lateral * sideAmount, (-top * dx) / dist)
    w.scale(spin, w)
    const wlen = w.length() || 1,
      k = lift(w, 0.4 / mass)
    const nx = w.x / wlen,
      ny = w.y / wlen,
      nz = w.z / wlen
    let t = Math.max(minT, dist / (speed * clamp(power, 0.46, 1.85)))
    const v = new Vec3(),
      p = new Vec3(),
      u = new Vec3(),
      o = new Vec3()
    let netY = 0
    for (let arc = 0; arc < 4; arc++) {
      const count = Math.ceil(t / STEP)
      t = count * STEP
      v.set(dx / t, (goal - position.y) / t + G * t * 0.5, dz / t)
      // Rotate velocity corrections back by half the estimated Magnus turn.
      // This approximates the inverse trajectory derivative even under
      // strong curvature. Solve the reflected coordinate separately.
      const turn = -0.47 * k * wlen * t,
        cs = Math.cos(turn),
        sn = Math.sin(turn)
      const gain = Math.min(1.33, 1 + (0.004 * dist * 0.4) / mass + (turn * turn) / 6) / t
      for (let attempt = 0; attempt < 6; attempt++) {
        p.copy(position)
        u.copy(v)
        o.copy(w)
        let reflected = false
        netY = Infinity
        for (let n = 0; n < count; n++) {
          const lastZ = p.z
          free(p, u, o, mass, STEP)
          if (lastZ * p.z <= 0) netY = p.y
          if (bank && !reflected && Math.abs(p.x) > wall) {
            reflect(p, u, o)
            reflected = true
          }
        }
        const ax = x - p.x,
          ay = goal - p.y,
          az = z - p.z
        if (ax * ax + ay * ay + az * az < 0.000008) break
        if (bank) {
          v.x += (ax / t) * (reflected ? -1.15 : 1.05)
          v.y += (ay / t) * 1.045
          v.z += (az / t) * 1.1
        } else {
          const dot = (nx * ax + ny * ay + nz * az) * (1 - cs)
          v.x += gain * (ax * cs + (ny * az - nz * ay) * sn + nx * dot)
          v.y += gain * (ay * cs + (nz * ax - nx * az) * sn + ny * dot)
          v.z += gain * (az * cs + (nx * ay - ny * ax) * sn + nz * dot)
        }
      }
      const margin = net + R + (shot === 'drive' ? 0.055 : 0.13) - netY
      if (margin <= 0 || !ratio || ratio === 1 || arc === 3) break
      t = Math.min(2.35, Math.sqrt(t * t + (2 * margin) / (G * Math.max(0.055, ratio * (1 - ratio)))))
    }
    return { velocity: v, angularVelocity: w, bank, time: t }
  }

  function predict(position, aim, seconds = 2) {
    const p = vec(position),
      v = vec(aim.velocity),
      w = vec(aim.angularVelocity)
    const pts = [{ x: p.x, y: p.y, z: p.z, t: 0 }]
    let bank = !!aim.bank
    for (let i = 1; i <= Math.ceil(seconds / STEP); i++) {
      const z0 = p.z
      free(p, v, w, aim.mass || mass, STEP)
      if (p.y < R && v.y < 0) rebound(p, v, w)
      if (bank && Math.abs(p.x) > wall) {
        reflect(p, v, w)
        bank = false
      }
      const stop = (z0 * p.z < 0 && p.y <= net + R) || Math.abs(p.x) > width / 2 || Math.abs(p.z) > 14.3
      if (i % 4 === 0 || stop) pts.push({ x: p.x, y: p.y, z: p.z, t: i * STEP })
      if (stop) break
    }
    return pts
  }
  // A 240 Hz step, subdivided further for very fast drives, keeps motion
  // below a pin radius per solver pass. Sleeping racks cost no narrowphase
  // work while the rally takes place in the centre of the court.
  function integrate(h) {
    clock += h
    let solve = false
    for (const b of balls) {
      b.oldZ = b.position.z
      if (Math.abs(b.oldZ) > 9.65) solve = true
    }
    if (!solve) {
      for (const rack of pins)
        for (const p of rack) if (p.active && p.body.sleepState !== Body.SLEEPING) solve = true
    }
    if (solve) {
      for (const b of balls) air(b.velocity, b.angularVelocity, b.mass, h)
      world.step(h)
    } else {
      for (const b of balls) {
        free(b.position, b.velocity, b.angularVelocity, b.mass, h)
        b.quaternion.integrate(b.angularVelocity, h, b.angularFactor, b.quaternion)
        b.quaternion.normalize()
        b.aabbNeedsUpdate = true
      }
    }
    for (const b of balls) {
      const p = b.position,
        v = b.velocity,
        w = b.angularVelocity,
        side = p.z > 0 ? 0 : 1
      if (p.y < R && v.y < 0) {
        const speed = rebound(p, v, w)
        if (speed > 0.42) hit(b, side, 'bounce', speed)
      }
      if (!b.collided && !b.netHit && b.oldZ * p.z <= 0 && p.y < net + R) {
        b.netHit = true
        hit(b, side, 'net', v.length())
        p.z = (Math.sign(b.oldZ) || 1) * R
        v.z *= -0.14
        v.x *= 0.45
        v.y = Math.min(0.3, v.y * 0.35)
      }
      if (b.bank && Math.abs(p.x) > wall) {
        reflect(p, v, w)
        b.bank = false
        hit(b, side, 'bank', v.length())
      }
      if (!b.out && (Math.abs(p.x) > width / 2 || Math.abs(p.z) > 14.3)) {
        b.out = true
        hit(b, side, 'out', v.length())
      }
    }
  }
  function step(dt) {
    events = []
    let fastest = 0
    for (const b of balls) fastest = Math.max(fastest, b.velocity.lengthSquared())
    const n = Math.max(1, Math.ceil(dt * Math.max(1 / STEP, Math.sqrt(fastest) / 0.122)))
    for (let k = 0; k < n; k++) integrate(dt / n)
    return events
  }
  return { pins, balls, reset, moveRack, addBall, removeBall, shoot, plan, predict, step, down, retire }
}
