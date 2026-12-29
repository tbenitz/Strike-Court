import T from './engine.js'
import { createStadium } from './stadium.js'
import { createAthlete } from './athletes.js'
import { clamp } from './rules.js'
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const white = 0xfaffff,
  lime = 0xd7ff39
const mapPos = (v) => [v.x, v.y, v.z],
  mapRot = (q) => [q.x, q.y, q.z, q.w]
export const cameras = ['Baseline', 'Broadcast', 'Sideline', 'Chase', 'First person', 'Pin deck']
export const reviewViews = ['Impact', 'Follow ball', 'Broadcast', 'Free orbit']
function pinArt(q) {
  const profile = [
    [0, 0],
    [0.112, 0],
    [0.127, 0.013],
    [0.129, 0.048],
    [0.145, 0.1],
    [0.182, 0.18],
    [0.194, 0.234],
    [0.195, 0.275],
    [0.19, 0.321],
    [0.178, 0.357],
    [0.154, 0.407],
    [0.122, 0.46],
    [0.102, 0.503],
    [0.093, 0.535],
    [0.091, 0.57],
    [0.092, 0.603],
    [0.097, 0.63],
    [0.115, 0.673],
    [0.124, 0.706],
    [0.125, 0.742],
    [0.116, 0.78],
    [0.101, 0.808],
    [0.075, 0.835],
    [0.043, 0.853],
    [0, 0.86],
  ]
  const geo = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y - 0.32)),
    [14, 24, 32, 42][q],
  )
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 512
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#f6fbff'
  ctx.fillRect(0, 0, 64, 512)
  ctx.fillStyle = '#ed1c3d'
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setY(i, (geo.attributes.position.getY(i) + 0.32) / 0.86)
  for (const y of [0.513, 0.583]) ctx.fillRect(0, 512 * (1 - (y + 0.041) / 0.86), 64, 25)
  ctx.fillStyle = '#344556'
  ctx.fillRect(0, 506, 64, 6)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return [geo, new T.MeshStandardMaterial({ map, roughness: 0.21, metalness: 0.035, emissive: 0x101318 })]
}
function ballArt(color) {
  const group = new T.Group(),
    mat = new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.34, roughness: 0.61 })
  group.add(new T.Mesh(new T.SphereGeometry(0.135, 26, 18), mat))
  const points = []
  for (let i = 0; i < 100; i++) {
    const a = (i / 100) * 2 * Math.PI,
      h = 0.81 * Math.sin(a * 2)
    points.push(V(Math.cos(a) * Math.cos(h), Math.sin(h), Math.sin(a) * Math.cos(h)).multiplyScalar(0.134))
  }
  group.add(
    new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 96, 0.0058, 4, true),
      new T.MeshBasicMaterial({ color: 0xfffbe6 }),
    ),
  )
  return group
}
function glow() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d'),
    r = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  r.addColorStop(0, 'rgba(255,255,255,1)')
  r.addColorStop(0.42, 'rgba(255,255,255,.6)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = r
  ctx.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(c)
}
function snapshot(g) {
  const players = g.players.map((p, i) => {
    const s = p.swing,
      t = s ? g.time - s.at : 0
    return {
      x: p.x,
      z: p.z,
      vx: p.vx * p.s,
      vz: p.vz * p.s,
      shot: s?.shot || 'flat',
      phase: s ? clamp(t / (t < 0 ? s.lead : s.span), -1, 1) : null,
      contact: s ? { ...s.contact } : undefined,
      dive: p.dive,
      emotion: p.emotion,
      stamina: p.stamina,
      time: g.time,
      serving: i === g.server && ['ready', 'toss'].includes(g.state),
    }
  })
  const balls = g.ph.balls.map((b) => ({
    p: mapPos(b.position),
    q: mapRot(b.quaternion),
    spin: mapPos(b.angularVelocity),
  }))
  if (g.toss) balls.push({ p: mapPos(g.toss), q: [0, 0, 0, 1], spin: [0, 0, 0] })
  return {
    time: g.time,
    players,
    balls,
    pins: g.ph.pins
      .flat()
      .map((p) =>
        p.active
          ? [p.position.x, p.position.y + g.lift[p.side], p.position.z, ...mapRot(p.quaternion)]
          : null,
      ),
    offset: g.offset.slice(),
    sweep: g.sweep.slice(),
  }
}
export class Display {
  constructor(canvas) {
    this.canvas = canvas
    this.renderer = new (T.WebGPURenderer || T.WebGLRenderer)({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    })
    const r = this.renderer
    r.toneMapping = T.ACESFilmicToneMapping
    r.toneMappingExposure = 1
    r.shadowMap.type = T.PCFSoftShadowMap
    this.camera = new T.PerspectiveCamera(45, 1, 0.04, 200)
    this.scene = new T.Scene()
    this.orbit = { a: 0.63, h: 0.39, r: 7 }
    this.view = 0
    this.showPath = true
  }
  resize() {
    const w = innerWidth,
      h = innerHeight
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const r = this.renderer
    const d =
      Math.min(
        [0.76, 1, 1.32, 1.8][this.q],
        Math.sqrt([850000, 1500000, 2380000, 4100000][this.q] / (w * h)),
        devicePixelRatio,
      ) * this.scale
    r.setPixelRatio(d)
    r.setSize(w, h, false)
  }
  init(g) {
    this.clear()
    this.g = g
    this.q = g.c.quality
    this.scale = 1
    this.resize()
    this.cameraMode = g.c.cam
    this.renderer.shadowMap.enabled = this.q >= 2
    this.stadium = createStadium(this.scene, g.c.venue, {
      width: g.width,
      net: g.net,
      quality: this.q,
      crowd: g.c.crowd,
      surface: g.surface,
    })
    this.objects = new T.Group()
    this.scene.add(this.objects)
    const add = (o) => {
      this.objects.add(o)
      return o
    }
    const disc = glow(),
      plane = new T.PlaneGeometry(1, 1)
    const blob = (w, h, opacity, color = 0x030718) => {
      const o = add(
        new T.Mesh(
          plane,
          new T.MeshBasicMaterial({ map: disc, color, transparent: true, opacity, depthWrite: false }),
        ),
      )
      o.rotation.x = -Math.PI / 2
      o.scale.set(w, h, 1)
      return o
    }
    const [shape, mat] = pinArt(this.q)
    this.pinBatch = add(new T.InstancedMesh(shape, mat, 20))
    this.pinBatch.frustumCulled = false
    this.pinBatch.castShadow = true
    this.dummy = new T.Object3D()
    this.shadows = Array.from({ length: 20 }, () => blob(0.86, 0.67, 0.72))
    this.people = g.players.map((p) => {
      const a = createAthlete(p.index, p.racket)
      this.scene.add(a.root)
      a.root.rotation.y = p.side ? Math.PI : 0
      a.shadow = blob(1.98, 1.29, 0.7)
      return a
    })
    const line = (color, n, opacity = 1) => {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3))
      const l = add(
        new T.Line(
          geo,
          new T.LineBasicMaterial({
            color,
            transparent: true,
            opacity,
            depthWrite: false,
            toneMapped: false,
          }),
        ),
      )
      l.frustumCulled = false
      l.visible = false
      return l
    }
    this.balls = [0, 1].map(() => {
      const o = add(ballArt(g.ball.color))
      o.children[0].castShadow = true
      const halo = new T.Sprite(
        new T.SpriteMaterial({
          map: disc,
          color: g.ball.color,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
      halo.scale.setScalar(0.76)
      o.add(halo)
      return {
        mesh: o,
        shadow: blob(0.61, 0.5, 0.9),
        path: line(g.ball.color, 360, 0.81),
        axis: line(0xff7856, 2),
        history: [],
      }
    })
    const ring = (r, thick, color, opacity = 0.86) => {
      const o = add(
        new T.Mesh(
          new T.RingGeometry(r - thick, r, 48),
          new T.MeshBasicMaterial({
            color,
            side: T.DoubleSide,
            transparent: true,
            opacity,
            toneMapped: false,
            depthWrite: false,
          }),
        ),
      )
      o.rotation.x = -Math.PI / 2
      return o
    }
    this.marker = ring(0.67, 0.041, lime)
    this.contactMark = ring(0.35, 0.058, white)
    this.target = ring(0.34, 0.053, lime)
    this.guide = add(
      new T.InstancedMesh(
        new T.SphereGeometry(0.035, 6, 5),
        new T.MeshBasicMaterial({ color: lime, toneMapped: false, transparent: true, opacity: 0.8 }),
        36,
      ),
    )
    this.guide.frustumCulled = false
    this.history = []
    this.clip = []
    this.lastFrame = -1
    this.lastGuide = -1
    this.lastAim = null
    this.fx = Array.from({ length: [10, 21, 34, 50][this.q] }, () => {
      const o = add(
        new T.Mesh(
          new T.BoxGeometry(0.036, 0.073, 0.016),
          new T.MeshBasicMaterial({ color: Math.random() < 0.55 ? lime : white }),
        ),
      )
      o.visible = false
      return o
    })
    this.update(0)
  }
  clear() {
    if (!this.stadium) return
    this.stadium.dispose()
    this.people.forEach((p) => p.dispose())
    const set = new Set()
    this.objects.traverse((o) => {
      if (o.geometry) set.add(o.geometry)
      if (o.material) {
        set.add(o.material)
        if (o.material.map) set.add(o.material.map)
      }
      if (o.isInstancedMesh) set.add(o)
    })
    set.forEach((o) => o.dispose())
    this.objects.removeFromParent()
    this.stadium = this.g = null
    this.renderer.renderLists?.dispose?.()
  }
  sample() {
    if (!this.g || this.g.state === 'review' || this.g.state === 'over') return
    if (this.g.time - this.lastFrame >= 0.0332) {
      this.lastFrame = this.g.time
      this.history.push(snapshot(this.g))
      if (this.history.length > 246) this.history.shift()
    }
  }
  clipEnd(side) {
    this.clip = this.history.slice()
    this.impact = side ?? 1
    this.view = side === null ? 1 : 0
    this.orbit = { a: 0.69, h: 0.36, r: 7 }
  }
  spark() {
    const b = this.g.ph.balls.find((b) => b.collided)
    if (!b) return
    for (const f of this.fx) {
      f.visible = true
      f.position.copy(b.position)
      f.v = V((Math.random() - 0.5) * 4, Math.random() * 3.7, (Math.random() - 0.5) * 4)
      f.life = 0.31 + Math.random() * 0.34
    }
  }
  trajectory(o, points) {
    o.visible = points.length > 1
    if (!o.visible) return
    const attr = o.geometry.attributes.position
    points.slice(-attr.count).forEach((p, i) => attr.setXYZ(i, ...p))
    o.geometry.setDrawRange(0, Math.min(attr.count, points.length))
    attr.needsUpdate = true
  }
  guideLine(g) {
    let pos = null,
      inc = null
    if ((g.state === 'ready' || g.state === 'toss') && !g.server) pos = g.servePos
    else if (g.nextHit) {
      inc = g.nextHit
      pos = g.intercept(g.players[0], inc, g.players[0].z - 0.44)
    }
    this.guide.visible = !!(g.c.preview && pos)
    if (!this.guide.visible) return
    if (g.time - this.lastGuide < 0.066 && g.time >= this.lastGuide) return
    this.lastGuide = g.time
    const o = g.humanIntent(g.selection, g.charge)
    const plan = g.plan(g.players[0], pos, o, inc, !inc)
    const path = g.ph.predict(pos, plan, plan.time),
      n = Math.min(35, path.length)
    for (let i = 0; i < n; i++) {
      const p = path[Math.floor((i * path.length) / n)]
      this.dummy.position.copy(p)
      this.dummy.quaternion.identity()
      this.dummy.updateMatrix()
      this.guide.setMatrixAt(i, this.dummy.matrix)
    }
    this.guide.count = n
    this.guide.instanceMatrix.needsUpdate = true
  }
  update(dt, frame = null) {
    const g = this.g,
      replay = frame !== null
    const f = replay ? this.clip[frame] : snapshot(g)
    if (!f) return
    this.stadium.update(f.time, {
      names: g.names,
      scores: g.scores,
      sets: g.sets,
      sweep: f.sweep,
      offset: f.offset,
      bank: g.selection === 'bank' || g.ph.balls.some((b) => b.shot === 'bank'),
      reload: g.reload || [false, false],
    })
    let j = 0
    f.pins.forEach((a, i) => {
      const sh = this.shadows[i]
      sh.visible = !!a
      if (!a) return
      this.dummy.position.fromArray(a)
      this.dummy.quaternion.fromArray(a, 3)
      this.dummy.updateMatrix()
      this.pinBatch.setMatrixAt(j++, this.dummy.matrix)
      sh.position.set(a[0], 0.024, a[2])
    })
    this.pinBatch.count = j
    this.pinBatch.instanceMatrix.needsUpdate = true
    const p = f.players[0]
    const sideCam = this.cameraMode === 2 && !replay
    const first = this.cameraMode === 4 && !replay
    this.people.forEach((a, i) => {
      const v = f.players[i]
      a.root.visible = !g.players[i].hidden && (!first || i !== 0)
      a.root.position.set(v.x, 0, v.z)
      a.shadow.visible = a.root.visible
      a.shadow.position.set(v.x, 0.017, v.z)
      if (a.root.visible) a.update(v, dt)
    })
    this.balls.forEach(({ mesh, shadow, path, axis, history }, i) => {
      const b = f.balls[i]
      mesh.visible = shadow.visible = !!b
      if (!b) {
        axis.visible = path.visible = false
        history.length = 0
        return
      }
      mesh.position.fromArray(b.p)
      mesh.quaternion.fromArray(b.q)
      shadow.position.set(b.p[0], 0.022, b.p[2])
      shadow.material.opacity = 0.9 / (1 + 0.27 * b.p[1])
      if (!replay) {
        if (!history.length || V().fromArray(history.at(-1)).distanceTo(mesh.position) > 0.04)
          history.push(b.p)
        if (history.length > 6) history.shift()
        this.trajectory(path, g.state === 'live' ? history : [])
        axis.visible = false
      } else {
        const w = V().fromArray(b.spin).normalize().multiplyScalar(0.52)
        this.trajectory(
          axis,
          this.showPath
            ? [mesh.position.clone().sub(w).toArray(), mesh.position.clone().add(w).toArray()]
            : [],
        )
        this.trajectory(
          path,
          this.showPath
            ? this.clip
                .slice(Math.max(0, frame - 68), frame + 1)
                .map((d) => d.balls[i]?.p)
                .filter(Boolean)
            : [],
        )
      }
    })
    this.marker.visible = !replay && !first && !g.players[0].hidden
    this.marker.position.set(p.x, 0.028, p.z)
    this.target.visible = !replay && !g.players[0].hidden && ['ready', 'live', 'toss'].includes(g.state)
    this.target.position.set(g.aim.x, 0.061, g.aim.z)
    const dest = g.nextHit && g.intercept(g.players[0], g.nextHit, p.z - 0.44)
    this.contactMark.visible = !replay && !!dest && !g.players[0].hidden
    if (dest) this.contactMark.position.set(dest.x, 0.03, dest.z)
    if (replay) this.guide.visible = false
    else this.guideLine(g)
    for (const o of this.fx)
      if (o.visible) {
        if (replay || (o.life -= dt) < 0) {
          o.visible = false
          continue
        }
        o.v.y -= dt * 9.81
        o.position.addScaledVector(o.v, dt)
        o.rotation.z += dt * 5
      }
    const b = f.balls[0]?.p || [p.x, 1, p.z]
    const cam = this.camera,
      w = this.camera.aspect,
      zoom = clamp(1.39 / w, 1, 1.78)
    let eye,
      look,
      angle = 43
    const cutting =
      !replay &&
      ((g.state === 'settle' && g.affected.some(Boolean)) || (g.state === 'review' && g.review.side != null))
    if (cutting || (replay && this.view === 0)) {
      const s = (replay ? this.impact : g.affected[1] ? 1 : 0) ? -1 : 1,
        ofs = f.offset[s < 0 ? 1 : 0]
      eye = V(ofs + 3.4, 1.83, s * 8.35)
      look = V(ofs, 0.49, 12.19 * s)
      angle = 41
    } else if (replay && this.view === 1) {
      eye = V(b[0] + 4, b[1] + 1.25, b[2] + 2.6)
      look = V(...b)
    } else if (replay && this.view === 3) {
      const { a, h, r } = this.orbit
      look = V(b[0], Math.max(0.45, b[1]), clamp(b[2], -12.4, 12.4))
      eye = look
        .clone()
        .add(V(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)).multiplyScalar(r))
    } else if (replay || this.cameraMode === 1) {
      eye = V(p.x * 0.15, 11.7, 18.77)
      look = V(0, 0.26, 3.1)
      angle = 52
    } else if (sideCam) {
      eye = V(15.9, 8.3, 0.1)
      look = V(0, 0.71, 0)
      angle = 55
    } else if (this.cameraMode === 3) {
      eye = V(p.x * 0.91, 3.13, p.z + 4.29)
      look = V(p.x * 0.31, 0.85, -3.4)
      angle = 58
    } else if (first) {
      eye = V(p.x, 1.63, p.z - 0.14)
      look = V(0, 1, -6.4)
      angle = 72
    } else if (this.cameraMode === 5) {
      eye = V(3.44, 3.51, 14.55)
      look = V(0, 1.14, 1.93)
      angle = 59
    } else {
      eye = V(p.x * 0.54, 6.12, Math.max(14.4, 8.36 + p.z))
      look = V(p.x * 0.24, 0.76, 2.2)
      angle = 46
    }
    if (g.mode === 'ten' && g.server === 1 && !replay && !cutting) {
      eye = V(-f.players[1].x * 0.36, 6.24, -17.25)
      look = V(0, 0.77, -1.5)
      angle = 44
    }
    cam.position.copy(eye)
    cam.lookAt(look)
    cam.fov = angle * zoom
    cam.updateProjectionMatrix()
    this.renderer.render(this.scene, cam)
  }
  project(x, y, z) {
    const pt = V(x, y, z).project(this.camera)
    return [(pt.x * 0.5 + 0.5) * innerWidth, (0.5 - 0.5 * pt.y) * innerHeight]
  }
}
