// Match rules and control run on the fixed physics clock, independent of the display.
import { createPhysics } from './physics.js'
import { roster } from './athletes.js'
import { venues } from './stadium.js'
import { ballTypes, rackets, award, TenFrames, clamp, newStats, buffs } from './rules.js'
const sign = (s) => (s ? -1 : 1),
  rand = (a) => (Math.random() * 2 - 1) * a,
  near = (a, b, d) => a + clamp(b - a, -d, d)
const ids = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
const splits = [
  [1, 2],
  [3, 5],
  [6, 9],
  [4, 6, 9],
  [2, 6, 8],
  [1, 5, 7, 9],
]
const tricks = [
  ['drive', [0]],
  ['curve', [1, 5]],
  ['bank', [3, 5]],
  ['lob', [4, 7, 8]],
  ['topspin', [0, 2, 5, 9]],
  ['smash', [0, 1, 2, 3, 4, 5]],
]
export const shotNames = {
  flat: 'Flat',
  serve: 'Serve',
  curve: 'Sidespin',
  smash: 'Power',
  drive: 'Low drive',
  slice: 'Slice',
  lob: 'Lob',
  volley: 'Volley',
  topspin: 'Topspin',
  drop: 'Drop',
  pass: 'Passing',
  bank: 'Bank',
  block: 'Low block',
  bounce: 'Bounce smash',
  dive: 'Dive',
}
export class Match {
  constructor(cfg, notify = () => {}) {
    this.c = cfg
    this.mode = cfg.mode
    this.emit = notify
    const m = this.mode,
      lab = m === 'practice',
      v = venues[cfg.venue]
    this.duel =
      ['rally', 'doubles', 'multi', 'cup', 'career'].includes(m) || (lab && cfg.opponent === 'rally')
    this.defend = m === 'defend' || (lab && cfg.opponent === 'feed')
    this.time = 0
    this.turn = 0
    this.stage = 0
    this.timer = 60
    this.duration = 0
    this.server = this.defend ? 1 : 0
    this.width = lab ? cfg.width : m === 'doubles' ? 13.6 : 10.8
    this.net = lab ? cfg.net : 0.93
    this.wind = lab ? cfg.wind : v.wind
    this.surface = lab && cfg.surface !== 'auto' ? cfg.surface : v.surface
    this.ball = { ...ballTypes[cfg.ball] }
    if (lab) {
      this.ball.mass = cfg.mass
      this.ball.bounce *= cfg.bounce
    }
    this.ph = createPhysics(this)
    this.scores = [0, 0]
    this.sets = [0, 0]
    this.setLog = []
    this.frames = [new TenFrames(), new TenFrames()]
    this.stats = newStats()
    this.rackShots = [0, 0]
    this.offset = [0, 0]
    this.sweep = [0, 0]
    this.lift = [0, 0]
    this.aim = { x: 0.19, z: -11.6 }
    this.spin = 1
    this.tilt = 0
    this.power = 0.86
    this.rally = 0
    this.bias = 0
    this.players = []
    this.names = [roster[cfg.player].name, roster[cfg.ai].name]
    this.training = m === 'career' ? cfg.training : []
    this.boost = 0
    this.buffUntil = 0
    this.cool = 0
    if (!this.duel && !this.defend && m !== 'ten') this.names[1] = 'Target rack'
    this.makePlayer(0, cfg.player, false)
    this.makePlayer(1, cfg.ai, false)
    if (m === 'doubles') {
      let others = roster.map((_, i) => i).filter((i) => i !== cfg.player && i !== cfg.ai)
      this.makePlayer(0, others[1], true)
      this.makePlayer(1, others[3], true)
    }
    this.players[1].hidden = !(this.duel || this.defend || m === 'ten')
    this.reset(0)
    this.reset(1)
    this.ready(true)
  }
  makePlayer(side, index, partner) {
    const a = roster[index],
      cpu = !!side || partner
    this.players.push({
      side,
      index,
      partner,
      cpu,
      a,
      s: sign(side),
      x: 0,
      z: sign(side) * 7.6,
      vx: 0,
      vz: 0,
      stamina: 1,
      lock: 0,
      dive: 0,
      racket: rackets[cpu ? (index * 2) % 20 : this.c.racket],
      swing: null,
      emotion: '',
      decision: null,
      hidden: false,
    })
  }
  get call() {
    return this.mode === 'trick' ? tricks[this.stage % 6][0] : null
  }
  get level() {
    return this.defend ? Math.min(3, this.c.level + this.turn * 0.14) : this.c.level
  }
  get charge() {
    return this.held
      ? clamp(0.71 + (this.time - this.held.start) * 0.85, 0.72, 1.24)
      : this.pending?.power || this.power
  }
  get selection() {
    return (
      this.held?.shot ||
      this.pending?.shot ||
      this.players[0].swing?.attack ||
      this.players[0].swing?.shot ||
      this.call ||
      'flat'
    )
  }
  get activeBuff() {
    return this.time < this.buffUntil ? this.boost : 0
  }
  train(i) {
    return (this.training?.[i] || 0) * 0.025
  }
  bonus() {
    if (!this.c.arcade || this.time < this.cool || this.state === 'over') return
    this.boost = this.c.arcade
    this.buffUntil = this.time + 6
    this.cool = this.time + 16
    if (this.boost === 12) this.players[0].stamina = 1
    this.emit('caption', buffs[this.boost])
    this.emit('sound', 'power')
  }
  standing(s) {
    return this.ph.pins[s].filter((p) => p.active)
  }
  reset(side) {
    const m = this.mode
    let layout = ids
    if (side === 1) {
      if (m === 'split') layout = splits[this.turn % 6]
      if (m === 'trick') layout = tricks[this.stage % 6][1]
      if (m === 'practice') layout = this.c.layout
    }
    this.ph.reset(side, layout, this.offset[side])
    this.rackShots[side] = 0
  }
  ready(first = false) {
    this.state = 'ready'
    this.elapsed = 0
    this.rally = 0
    this.pending = null
    this.held = null
    this.power = 0.86
    this.bounced = false
    this.fault = null
    this.lastShot = ''
    this.scorer = null
    this.shielded = false
    this.highlights = false
    this.sweep = [0, 0]
    this.lift = [0, 0]
    this.affected = [false, false]
    this.dual = false
    for (const p of this.players) {
      const serving = p.side === this.server && !p.partner
      const x =
        (this.turn % 2 ? -1 : 1) *
        (serving ? -1.8 : p.partner ? 2.4 : this.mode === 'doubles' ? -1.4 : p.cpu ? 0.67 : 0) *
        p.s
      const z = p.s * (serving ? 9.15 : p.partner ? 4.7 : 7.3)
      p.home = { x, z }
      if (first || this.mode === 'ten') {
        p.x = x
        p.z = z
        p.vx = p.vz = 0
      }
      p.emotion = ''
      p.decision = null
      p.lock = 0
      p.swing = null
      p.dive = 0
      p.stamina = Math.min(1, p.stamina + 0.26)
      if (this.mode === 'ten') p.hidden = !serving
    }
    this.emit('ready')
  }
  press(shot) {
    if (!['ready', 'live'].includes(this.state) || this.players[0].hidden || this.held) return
    if (this.state === 'ready' && this.server === 0 && this.elapsed < 0.05) return
    if (
      this.state === 'live' &&
      !this.c.assist &&
      this.ph.balls.some((b) => b.by === 0 && b.age < 0.11 && b.age > 0.025)
    ) {
      this.fault = [0, 'Double hit']
      this.resolve()
      return
    }
    if (shot === 'dive') {
      if (this.state !== 'live') return
      this.players[0].dive = 1
      this.players[0].stamina = Math.max(0, this.players[0].stamina - 0.22)
    }
    this.held = { shot, start: this.time }
    this.pending = null
  }
  release(shot) {
    if (!this.held || this.held.shot !== shot) return
    const power = this.charge
    this.held = null
    this.power = power
    this.pending = { shot, power, when: this.time, until: this.time + (this.c.assist ? 0.91 : 0.28) }
  }
  get servePos() {
    const p = this.players[this.server]
    return { x: p.x + 0.53 * p.a.hand * p.s, y: 2.35, z: p.z - p.s * 0.45 }
  }
  get toss() {
    const p = this.players[this.server],
      x = p.x - 0.33 * p.s * p.a.hand
    if (this.state === 'ready') return { ...this.servePos, x, y: 1.04 }
    if (this.state !== 'toss') return null
    const t = this.elapsed / 0.47
    return { ...this.servePos, x: x + 0.86 * p.s * p.a.hand * t, y: 1.04 + 1.31 * t + 2.25 * t * (1 - t) }
  }
  get moving() {
    return this.mode === 'moving' || (this.mode === 'trick' && this.stage === 5)
  }
  get nextHit() {
    return this.ph.balls
      .filter((b) => b.by === 1 && !b.dead && !b.collided)
      .sort((a, b) => b.position.z - a.position.z)[0]
  }
  startServe(p, shot, power) {
    this.state = 'toss'
    this.elapsed = 0
    this.pending = this.held = null
    this.power = power
    p.swing = {
      shot: 'serve',
      at: this.time + 0.47,
      lead: 0.47,
      span: 0.39,
      contact: { x: 0.53 * p.a.hand, y: 2.35, z: -0.45 },
      attack: shot,
      power,
    }
  }
  // Anticipate on the same trajectory that the mobile ball will follow.
  intercept(p, b, depth) {
    const path = b.path
    let best = null,
      score = Infinity
    for (const v of path) {
      if (v.t < b.age - 0.018 || v.z * p.s < 0.58 || v.z * p.s > 10.18 || v.y > 2.47) continue
      const err = Math.abs(v.z * p.s - depth) + Math.max(0, v.y - 1.7) * 0.36
      if (err < score) {
        score = err
        best = v
      }
    }
    return best
  }
  targetAI(p, serve) {
    const l = this.level,
      style = p.a.style,
      rival = this.players[1 - p.side]
    const pins = this.standing(1 - p.side)
    let x = 0,
      z = p.s * -11.6
    if (pins.length) {
      const sorted = pins
        .slice()
        .sort((a, b) => Math.abs(b.position.x - rival.x) - Math.abs(a.position.x - rival.x))
      const target = sorted[Math.floor(Math.random() * Math.max(1, sorted.length * (0.72 - 0.16 * l)))]
      x = target.position.x
      z = target.position.z
    }
    const likely = Math.random(),
      fast = style === 'Power Server'
    let shot = serve
      ? 'serve'
      : likely < 0.21
        ? 'topspin'
        : likely < 0.38
          ? 'curve'
          : likely < 0.5
            ? 'slice'
            : likely < 0.63
              ? 'drive'
              : 'flat'
    if (style === 'Spin Master' && likely < 0.68) shot = 'curve'
    if (style === 'Net Attacker' && !serve) shot = 'volley'
    if (style === 'Trick Shot Expert' && likely < 0.54) shot = 'bank'
    if ((fast || l > 1) && likely > 0.76) shot = 'smash'
    if (!serve && (p.stamina < 0.2 || Math.abs(rival.z) < 4.5)) shot = 'lob'
    if (!serve && Math.abs(rival.x) > 1.35 && Math.random() < 0.3) shot = 'pass'
    if (serve && this.defend) {
      x = rand(Math.min(1.1, 0.44 + this.turn * 0.08))
      shot = ['flat', 'drive', 'topspin', 'curve', 'slice', 'smash'][this.turn % 6]
    }
    const error = (style === 'Precision Specialist' ? 0.69 : 1) * (0.57 - l * 0.145)
    return {
      x: x + rand(error),
      z,
      shot,
      spin: x < 0 ? -1 : 1,
      power: 0.75 + 0.074 * l + rand(0.07) + (fast ? 0.08 : 0),
      timing: 0.07 + Math.abs(rand(0.32 - l * 0.085)),
    }
  }
  humanIntent(shot, power, timing = 0) {
    const aim = { ...this.aim },
      charge = power
    if (shot === 'drop') {
      aim.z = -3.6
      aim.x *= 2
    }
    if (shot === 'dive') shot = 'block'
    if (shot === 'pass' && Math.abs(aim.x) < 0.55) aim.x = (this.players[1].x > 0 ? -1 : 1) * 0.95
    return { ...aim, shot, spin: this.spin, power: charge, timing }
  }
  plan(p, pos, o, incoming, serve) {
    const a = p.a,
      r = p.racket,
      h = !p.cpu,
      boost = h ? this.activeBuff : 0
    let shot = o.shot
    if (shot === 'flat' && serve) shot = 'serve'
    if (shot === 'bounce' && !incoming?.bounces) shot = 'flat'
    if (shot === 'volley' && incoming?.bounces) shot = 'block'
    if (boost === 2) shot = 'curve'
    if (boost === 10 && !serve) shot = 'volley'
    const distance = Math.hypot(pos.x - p.x, (pos.y - 1.2) * 0.6, pos.z - p.z)
    const edge = serve ? 0 : Math.max(0, Math.abs(distance - 0.86) - 0.22 * r.head) / r.head
    const timing = boost === 11 ? 0 : clamp(o.timing + edge * 0.56, 0, 1)
    const accuracy = a.control * (h ? 1 + this.train(4) + (serve ? this.train(5) : 0) : 1) * r.head
    const recoil = incoming ? Math.min(0.16, incoming.velocity.length() * 0.004) : 0
    const speed = clamp(
      o.power *
        a.power *
        r.power *
        (h ? 1 + this.train(3) : 1) *
        (1 - 0.24 * timing) *
        (0.91 + 0.09 * p.stamina) *
        (1 + recoil) *
        (h && this.mode === 'practice' ? this.c.force : 1) *
        (0.4 / this.ball.mass) ** 0.16 *
        (boost === 1 || boost === 10 ? 1.38 : 1),
      0.52,
      1.76,
    )
    const spin = o.spin * a.spin * r.spin * (h ? 1 + this.train(6) : 1) * (boost === 3 ? 1.7 : 1)
    const aim = this.ph.plan(pos, { ...o, shot, spin, power: speed })
    const err = timing / accuracy
    aim.velocity.x += err * ((incoming?.velocity.x || 0) * 0.09 + (pos.x < p.x ? -1 : 1) * 0.86)
    aim.velocity.y +=
      err * (-0.62 + (incoming?.velocity.y || 0) * 0.04) + (h && !this.c.assist ? this.tilt : 0)
    aim.shot = shot
    return aim
  }
  launch(p, b, o, serve = false, extra = false) {
    const source = serve ? this.servePos : b.position
    const plan = this.plan(p, source, o, serve ? null : b, serve)
    if (serve) b = this.ph.addBall(source)
    b.mass = !p.cpu && this.activeBuff === 9 ? 0.64 : this.ball.mass
    this.ph.shoot(b, plan)
    Object.assign(b, {
      by: p.side,
      age: 0,
      bounces: 0,
      serve,
      dead: false,
      legal: false,
      shot: plan.shot,
      trail: [],
      path: this.ph.predict(b.position, b, 3),
    })
    const kph = Math.round(b.velocity.length() * 3.6)
    if (!p.side) {
      if (!p.partner) {
        this.stats.shots++
        if (serve) this.stats.serves++
        else this.stats.returns++
        this.stats.fastest = Math.max(this.stats.fastest, kph)
        this.bias = 0.75 * this.bias + 0.25 * o.x
        if (p.dive > 0.1 || (plan.shot === 'smash' && kph > 90)) this.highlights = true
      }
      this.lastShot = plan.shot
    }
    this.speed = kph
    this.rally++
    this.stats.longest = Math.max(this.rally, this.stats.longest)
    this.emit('sound', 'hit', kph)
    p.stamina = clamp(p.stamina - 0.047, 0, 1)
    p.lock =
      ((0.29 + (p.dive > 0.1 ? 0.48 : 0)) / p.racket.speed) *
      (p.cpu ? 1 : this.activeBuff === 6 ? 0.45 : 1 - this.train(8))
    this.state = 'live'
    this.elapsed = 0
    if (!extra && !this.dual && (this.mode === 'multi' || (!p.cpu && this.activeBuff === 7))) {
      this.dual = true
      const clone = this.ph.addBall({ x: source.x - 0.23 * p.s, y: source.y + 0.06, z: source.z })
      const second = {
        ...o,
        x: o.x > 0 ? -0.92 : 0.92,
        shot: o.shot === 'curve' ? 'slice' : 'curve',
        power: o.power * 0.85,
        spin: -o.spin,
      }
      this.launch(p, clone, second, false, true)
    }
  }
  movement(p, input, dt) {
    if (p.hidden) return
    p.lock = Math.max(0, p.lock - dt)
    p.dive = Math.max(0, p.dive - dt * 1.64)
    if (p.swing && this.time - p.swing.at > p.swing.span) p.swing = null
    let dx = 0,
      dz = 0,
      run = false,
      focus = null
    const live = this.state === 'live',
      serve = this.state === 'ready' || this.state === 'toss'
    const b =
      live && !(this.defend && p.side === 1)
        ? this.ph.balls
            .filter((b) => b.by !== p.side && !b.dead && !b.collided)
            .sort((a, b) => (b.position.z - a.position.z) * p.s)[0]
        : null
    if (!live && !serve) {
      const next = this.nextServer ?? (this.duel ? 1 - this.server : this.server)
      dx =
        ((this.turn % 2 ? -1 : 1) * (p.side === next && !p.partner ? -1.8 : p.partner ? 2.4 : 0) * p.s -
          p.x) *
        3
      dz = (p.s * (p.side === next && !p.partner ? 9.15 : p.partner ? 4.7 : 7.3) - p.z) * 3
    } else if (p.cpu) {
      const l = p.partner ? 1.65 : this.level
      if (p.decision?.b !== b || p.decision?.path !== b?.path) p.decision = null
      if (b && !p.decision) {
        const wall = p.a.style === 'Defensive Wall'
        const depth = p.partner ? 4.8 : p.a.style === 'Net Attacker' ? 5.2 : wall ? 8.4 : 7.3
        const v = this.intercept(p, b, depth)
        const error = (wall ? 0.75 : 1) * Math.max(0.19, 1.47 - 0.4 * l)
        p.decision = {
          b,
          path: b.path,
          v,
          delay: Math.max(0.08, 0.47 - l * 0.108) + rand(0.062),
          offset: rand(error),
          timing: rand(Math.max(0.018, 0.082 - 0.019 * l)),
        }
      }
      const d = p.decision
      if (d?.v && b.age > d.delay) {
        focus = d.v
        dx = (focus.x - 0.53 * p.s * p.a.hand + d.offset - p.x) * 4
        dz = (focus.z + 0.43 * p.s - p.z) * 4
        run = Math.abs(dx) > 2.1
        if (p.partner && ((p.side ? focus.x > 1.2 : focus.x < -1.2) || Math.abs(focus.z) < 2.5)) focus = null
      } else {
        const bias = p.side ? this.bias : 0
        dx = ((serve ? p.home.x : p.partner ? 2.4 * p.s : bias * 0.51 + (p.side ? -0.48 : 0.48)) - p.x) * 3
        dz =
          ((serve ? p.home.z : p.s * (p.partner ? 4.7 : p.a.style === 'Net Attacker' ? 5.2 : 7.45)) - p.z) * 3
      }
    } else {
      dx = input.x * 7
      dz = input.z * 7
      run = input.sprint || p.dive > 0.4
      if (b) {
        focus = this.intercept(p, b, Math.max(0.9, p.z - 0.44))
        if (
          focus &&
          this.c.assist &&
          Math.abs(dx) < 0.1 &&
          focus.t - b.age < 0.5 &&
          Math.abs(focus.x - p.x) < 2.1
        )
          dx = clamp((focus.x - p.x - (focus.x >= p.x ? 0.55 : -0.55)) * 4, -2.75, 2.75)
        if (p.dive > 0.46 && focus) dx = clamp((focus.x - p.x) * 9, -8, 8)
      }
    }
    if (this.state === 'toss' && this.server === p.side && !p.partner) dx = dz = 0
    const h = !p.cpu,
      level = p.partner ? 1.65 : this.level
    const max =
      p.a.speed *
      (run && p.stamina > 0.07 ? 7.15 : 4.7) *
      (h ? 1 + this.train(0) : 0.76 + level * 0.09) *
      (p.lock > 0.25 ? 0.58 : 1) *
      (0.78 + 0.22 * p.stamina)
    const traction = { clay: 0.7, grass: 0.83, ice: 0.43, rubber: 1.14, wood: 0.88 }[this.surface] || 1
    const acc = dt * traction * 30 * (h ? 1 + this.train(1) : 1)
    const scale = Math.min(1, max / Math.max(0.01, Math.hypot(dx, dz)))
    p.vx = near(p.vx, dx * scale, acc)
    p.vz = near(p.vz, dz * scale, acc)
    p.x = clamp(p.x + dt * p.vx, -this.width * 0.5 + 0.12, this.width * 0.5 - 0.12)
    const depth = (p.z + dt * p.vz) * p.s
    if (h && (live || serve) && depth >= 10.55 && Math.abs(p.x) < 2.6 && this.duel) {
      this.fault = [p.side, 'Restricted deck']
      this.resolve()
      return
    }
    p.z = p.s * clamp(depth, 0.86, h && this.duel ? 10.56 : 10.27)
    if (h && p.z > 10.49 && Math.abs(p.x) < 2.6) p.vz = Math.min(0, p.vz)
    const moving = Math.hypot(p.vx, p.vz)
    p.stamina =
      h && this.activeBuff === 12
        ? 1
        : clamp(p.stamina + dt * (run && moving > 3 ? -0.19 / (h ? 1 + this.train(2) : 1) : 0.087), 0, 1)
    if (h && moving > 2 && (!p.foot || p.foot < this.time)) {
      this.emit('sound', 'foot', moving)
      p.foot = this.time + 1.24 / moving
    }
    if (!b || !focus || p.lock || p.swing?.chosen) return
    const left = focus.t - b.age
    const lead = 0.21 / p.racket.speed
    const wants = p.cpu || this.pending || this.held
    if (!wants || left > lead + 0.07 || left < -0.064) return
    if (!p.cpu && this.selection === 'bounce' && !b.bounces && focus.y > 0.55) return
    const offset = p.cpu
      ? p.decision.timing
      : !this.c.assist && this.pending
        ? clamp(this.pending.when + lead - this.time - left, -0.065, 0.065)
        : 0
    const delay = Math.max(0, left + offset)
    const travel = b.path[Math.min(b.path.length - 1, Math.round((b.age + delay) * 60))] || focus
    const delta = (travel.x - p.x - p.vx * Math.min(0.12, delay)) * p.s
    if (p.cpu && Math.abs(delta) > 1.17 && level > 1 && p.stamina > 0.35 && Math.random() < 0.08) p.dive = 1
    const o = p.cpu
      ? this.targetAI(p, false)
      : this.humanIntent(
          this.selection,
          this.charge,
          clamp(
            Math.abs(left - 0.16) * 1.8 +
              (this.pending ? Math.abs(this.time - this.pending.when) * 0.34 : 0.06),
            0,
            0.8,
          ),
        )
    p.swing = {
      shot: o.shot,
      at: this.time + delay,
      lead,
      span: 0.36,
      chosen: true,
      b,
      o,
      contact: { x: delta, y: travel.y, z: (travel.z - p.z) * p.s },
    }
    if (h) this.held = this.pending = null
  }
  contact(p) {
    const s = p.swing
    if (!s?.chosen || this.time < s.at) return
    s.chosen = false
    const b = s.b
    if (b.dead || b.collided || b.by === p.side || this.state !== 'live') return
    const v = b.position
    const local = { x: (v.x - p.x) * p.s, y: v.y, z: (v.z - p.z) * p.s }
    const reach =
      1.36 * p.racket.reach +
      (p.dive > 0.24 ? 0.72 : 0) +
      (p.cpu ? 0 : (this.c.assist ? 0.14 : 0) + this.train(7) + (this.activeBuff === 5 ? 0.55 : 0))
    const miss = Math.hypot(local.x, local.z * 0.78, (local.y - 1.18) * 0.63)
    if (v.z * p.s < 0.12 || local.z > 0.55 || local.z < -1.34 || miss > reach || local.y > 2.58) {
      p.lock = 0.26
      return
    }
    s.contact = local
    if (!p.cpu) {
      s.o.x = this.aim.x
      s.o.z = this.aim.z
      if (s.shot === 'drop' || s.shot === 'pass') s.o = this.humanIntent(s.shot, s.o.power, s.o.timing)
    }
    if (s.shot === 'flat' && !b.bounces && local.y > 1.17) s.shot = 'volley'
    this.legal(b)
    this.launch(p, b, s.o)
  }
  legal(b) {
    if (!b.legal && !b.by) {
      this.stats.goodShots++
      if (b.serve) this.stats.goodServes++
    }
    b.legal = true
  }
  endBall(b, loser, reason) {
    if (b.dead) return
    b.dead = true
    if (loser != null && !this.fault) this.fault = [loser, reason]
    if (this.ph.balls.every((b) => b.dead)) this.resolve()
  }
  resolve() {
    if (!['live', 'ready', 'toss'].includes(this.state)) return
    this.state = 'settle'
    this.elapsed = 0
    this.held = this.pending = null
    for (const b of [...this.ph.balls]) if (!b.collided) this.ph.removeBall(b)
    this.emit('settle', this.affected.findIndex(Boolean))
  }
  advance(dt, input = { x: 0, z: 0 }) {
    if (this.state === 'over') return
    this.time += dt
    this.elapsed += dt
    if (this.mode === 'speed' && (this.turn || this.state !== 'ready'))
      this.timer = Math.max(0, this.timer - dt)
    if (this.moving && !this.affected[1] && this.state !== 'settle') {
      this.offset[1] = Math.sin(this.time * 1.63) * 2.18
      this.ph.moveRack(1, this.offset[1])
    }
    if (this.pending && this.pending.until < this.time) this.pending = null
    for (const p of this.players) this.movement(p, input, dt)
    if (this.mode === 'speed' && !this.timer && this.state === 'ready') {
      this.finish(0)
      return
    }
    if (this.state === 'ready') {
      if (this.server === 1 && this.elapsed > (this.defend ? 0.82 : 1.25)) {
        const ai = this.players[1]
        ai.intent = this.targetAI(ai, true)
        this.startServe(ai, ai.intent.shot, ai.intent.power)
      } else if (!this.server && (this.pending || (this.held && this.time - this.held.start > 0.75))) {
        this.startServe(this.players[0], this.selection, this.charge)
      }
      return
    }
    if (this.state === 'toss') {
      if (this.elapsed >= 0.47) {
        const p = this.players[this.server],
          s = p.swing
        this.launch(p, null, p.cpu ? p.intent : this.humanIntent(s.attack, s.power), true)
      }
      return
    }
    if (this.state === 'live') {
      for (const p of this.players) this.contact(p)
      for (const b of this.ph.balls) b.age += dt
    }
    if (this.state === 'settle' || this.state === 'live') {
      for (const e of this.ph.step(dt)) {
        const { ball: b, side, type, speed } = e
        if (type === 'clack') {
          this.emit('sound', 'pin', speed)
          continue
        }
        if (!b || b.dead) continue
        if (type === 'net') {
          this.emit('sound', 'net')
          this.endBall(b, b.by, 'Into the net')
        } else if (type === 'pin') {
          this.emit('sound', 'pin', speed)
          this.affected[side] = true
          this.legal(b)
          this.endBall(b, null)
        } else if (type === 'out') {
          const missed = b.legal && side !== b.by
          this.endBall(b, missed ? side : b.by, missed ? 'Missed return' : 'Out of bounds')
        } else if (type === 'bank') this.emit('sound', 'bank')
        else if (type === 'bounce') {
          b.bounces++
          this.emit('sound', 'bounce', speed)
          if (side !== b.by && Math.abs(b.position.z) <= 10.55) this.legal(b)
          if (b.bounces > 1 && Math.abs(b.position.z) < 10.4) this.endBall(b, side, 'Missed return')
        }
      }
      for (const b of this.ph.balls)
        if (!b.dead) {
          if (this.activeBuff === 8 && b.by === 1 && b.position.z > 10.15) {
            this.shielded = true
            this.legal(b)
            this.endBall(b, null)
          } else if (b.age > 4 || Math.abs(b.position.z) > 14.29)
            this.endBall(b, b.legal ? 1 - b.by : b.by, b.legal ? 'Missed return' : 'Out of bounds')
        }
      for (const b of [...this.ph.balls]) if (b.dead && !b.collided) this.ph.removeBall(b)
      if (this.state === 'settle') {
        const moving = this.ph.pins.some((row) =>
          row.some((p) => p.active && !this.ph.down(p) && p.angularVelocity.lengthSquared() > 1),
        )
        const duration = this.affected.some(Boolean) ? (moving ? 2.1 : 1.28) : 0.24
        if (this.elapsed > duration) this.score()
      }
    } else if (this.state === 'review') {
      const rapid = this.c.fast || this.mode === 'speed',
        end = rapid ? 0.54 : 1.72
      if (this.elapsed > end) {
        this.afterReview()
        return
      }
      for (const side of [0, 1]) {
        if (!this.reload[side] && !this.fallen[side].length) continue
        const f = clamp((this.elapsed / end - 0.19) / 0.81, 0, 1)
        this.sweep[side] = f
        if (f > 0.54 && !this.cleared[side]) {
          this.cleared[side] = true
          for (const pin of this.fallen[side]) this.ph.retire(pin)
          if (this.reload[side]) this.reset(side)
          this.emit('sound', 'setter')
        }
        if (this.reload[side] && f > 0.54) this.lift[side] = Math.max(0, 1 - (f - 0.54) * 2.6) * 1.08
      }
    }
  }
  score() {
    const m = this.mode
    this.fallen = this.ph.pins.map((row) => row.filter((p) => p.active && this.ph.down(p)))
    const count = this.fallen.map((r) => r.length),
      left = count.map((v, i) => this.standing(i).length - v)
    const hit = count[1],
      s = this.server,
      t = 1 - s
    this.reload = left.map((n) => !n)
    this.cleared = [false, false]
    this.nextServer = this.duel ? 1 - s : s
    this.end = null
    this.newSet = false
    this.turn++
    let label = 'No pins',
      detail = '',
      scorer = null,
      bonus = 0
    if (this.fault?.[0] === 0) this.stats.errors++
    if (this.shielded) label = 'Shield save'
    else if (this.fault) label = this.fault[1]
    if (m === 'ten') {
      const f = this.frames[s],
        r = f.roll(count[t])
      this.scores[s] = f.total
      label = r.strike ? 'Strike!' : r.spare ? 'Spare!' : count[t] + ' pins'
      detail = this.names[s] + '  ·  ' + f.total + ' points'
      this.reload[t] = r.reset
      if (r.complete) this.nextServer = 1 - s
      if (!s) {
        if (r.strike) this.stats.strikes++
        if (r.spare) this.stats.spares++
      }
      if (r.strike || r.spare) this.highlights = true
      if (this.frames.every((f) => f.done)) {
        this.stats.bowling = this.frames[0].total
        this.end = this.scores[0] === this.scores[1] ? 2 : this.scores[0] > this.scores[1] ? 0 : 1
      }
    } else if (this.duel) {
      const details = []
      for (const side of [0, 1])
        if (count[side]) {
          const i = 1 - side
          scorer = i
          const a = award(count[side], left[side], ++this.rackShots[side])
          this.scores[i] += a.points
          label = a.label
          bonus = a.bonus
          details.push(this.names[i] + '  +' + a.points + (a.bonus ? '  ·  ' + a.bonus + ' bonus' : ''))
          if (!i) {
            if (a.bonus === 50) this.stats.strikes++
            if (a.bonus === 25) this.stats.spares++
            if (!left[side] && isSplit(this.standing(side))) this.stats.splits++
          }
        }
      if (!count[0] && !count[1] && !this.shielded && this.fault) {
        scorer = 1 - this.fault[0]
        this.scores[scorer] += 5
        details.push(this.names[scorer] + '  +5')
      }
      detail = details.join('    /    ')
      if (
        m !== 'practice' &&
        Math.max(...this.scores) >= this.c.target &&
        this.scores[0] !== this.scores[1]
      ) {
        const winner = this.scores[0] > this.scores[1] ? 0 : 1
        this.sets[winner]++
        this.stats.sets = this.sets[0]
        this.setLog.push([...this.scores])
        if (this.sets[winner] >= this.c.sets) this.end = winner
        else {
          this.newSet = true
          this.reload = [true, true]
          detail = this.names[winner] + ' takes set ' + this.setLog.length + '  ·  ' + this.scores.join(' – ')
        }
      }
    } else if (this.defend) {
      const save = this.rally > 1
      this.scores[0] += Number(save)
      this.scores[1] += count[0]
      label = save ? 'Returned!' : count[0] ? count[0] + ' lost' : this.shielded ? 'Shield save' : 'Safe'
      detail = left[0] + ' pins standing  ·  Round ' + this.turn
      if (!left[0] && m !== 'practice') this.end = 1
      this.reload[1] = true
    } else {
      this.nextServer = 0
      if (hit) label = hit === 10 ? 'Strike!' : hit + ' pin' + (hit === 1 ? '' : 's')
      if (m === 'split') {
        if (!left[1]) {
          this.scores[0]++
          this.stats.splits++
          label = 'Split converted!'
          this.highlights = true
        }
        detail = this.scores[0] + ' of 6 converted'
        if (this.turn === 6) this.end = 0
      } else if (m === 'trick') {
        const success = hit && this.lastShot === this.call
        label = success
          ? 'Challenge clear!'
          : this.lastShot !== this.call
            ? 'Use ' + shotNames[this.call]
            : 'Try again'
        if (success) this.scores[0] = ++this.stage
        if (this.stage === 6 || this.turn >= 12) this.end = this.stage === 6 ? 0 : 1
        detail = this.stage + ' of 6  ·  ' + (12 - this.turn) + ' shots left'
      } else {
        this.scores[0] += hit
        detail = this.scores[0] + ' pins total'
        if ((m === 'speed' && !this.timer) || (m === 'moving' && this.turn === 10)) this.end = 0
      }
      this.reload[1] = m !== 'practice' || !left[1]
      if (hit === 10) this.stats.strikes++
    }
    this.stats.pins += hit
    if (scorer != null) for (const p of this.players) p.emotion = p.side === scorer ? 'win' : 'lose'
    const strike = count.includes(10)
    this.highlights =
      this.highlights ||
      strike ||
      bonus >= 25 ||
      Math.max(...count) >= 8 ||
      this.rally >= 9 ||
      this.end !== null
    this.emit('sound', strike ? 'strike' : count[0] + count[1] ? 'cheer' : this.fault ? 'fault' : 'click')
    this.review = { label, detail, side: count[1] ? 1 : count[0] ? 0 : null }
    this.emit('review', this.review)
    this.state = 'review'
    this.elapsed = 0
    for (const b of [...this.ph.balls]) this.ph.removeBall(b)
  }
  afterReview() {
    for (const side of [0, 1]) {
      if (!this.cleared[side] && this.reload[side]) this.reset(side)
      else if (!this.reload[side]) {
        const keep = this.standing(side)
          .filter((p) => !this.fallen[side].includes(p))
          .map((p) => p.index)
        this.ph.reset(side, keep, this.offset[side])
      }
    }
    if (this.end !== null) {
      this.finish(this.end)
      return
    }
    if (this.newSet) this.scores = [0, 0]
    this.server = this.nextServer
    this.ready()
  }
  finish(winner) {
    this.state = 'over'
    this.winner = winner
    if (this.duel || this.mode === 'ten') {
      this.stats.matches++
      this.stats.wins += Number(winner === 0)
      this.stats.losses += Number(winner === 1)
    }
    this.emit('over', winner)
  }
}
function isSplit(pins) {
  return (
    pins.length >= 2 &&
    pins.every((p) => p.index !== 0) &&
    pins.some((p) =>
      pins.every(
        (q) => p === q || Math.hypot(p.position.x - q.position.x, p.position.z - q.position.z) > 0.84,
      ),
    )
  )
}
