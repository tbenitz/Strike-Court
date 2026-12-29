// Original court art and venue construction. All lengths are in metres.
import T from './engine.js'

export const venues = [
  ['Strike Court Arena', 'synthetic', 0, '#126e94', '#0b344a', '#caff36', '#72edff'],
  ['Mountain Masters', 'grass', 0.48, '#498558', '#254d40', '#ffe994', '#afffff'],
  ['Skyline Open', 'hard', -0.22, '#22558c', '#0d244d', '#ff957e', '#74edff'],
  ['Coastal Classic', 'hard', 0.7, '#158f9a', '#106581', '#ffe053', '#dafef7'],
  ['Clay Court Championship', 'clay', -0.14, '#bd6541', '#864934', '#fff5bb', '#f0d480'],
  ['Neon Strike', 'rubber', 0, '#482875', '#19123f', '#ff47b1', '#4cfcff'],
  ['Glasshouse Cup', 'grass', 0.04, '#448169', '#1e4739', '#f2f7b0', '#bdffdb'],
  ['Desert Invitational', 'hard', -0.54, '#30657b', '#203140', '#ffd466', '#ff935b'],
  ['Industrial Smash', 'wood', 0, '#b67e51', '#333941', '#ffbe21', '#ff9e47'],
  ['Ocean Open', 'synthetic', 0.86, '#1663af', '#0a3966', '#ff8060', '#bdffff'],
  ['Frost Arena', 'ice', 0.09, '#5ea5c7', '#1d527d', '#9bffff', '#84edff'],
  ['World Championship', 'hard', 0, '#144f8a', '#101d39', '#ffdc76', '#f7ebc3'],
].map(([name, surface, wind, paint, runoff, accent, light]) => ({
  name,
  surface,
  wind,
  paint,
  runoff,
  accent,
  light,
}))

const PI = Math.PI,
  half = PI / 2,
  c = (x) => new T.Color(x),
  clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const coat = {
  hard: '#247ca7',
  grass: '#438050',
  synthetic: '#10749b',
  rubber: '#463081',
  wood: '#b67e51',
  clay: '#bd6541',
  ice: '#67a6c6',
}
export function createStadium(
  scene,
  index = 0,
  { width = 10.8, net = 0.93, quality = 1, crowd = true, surface } = {},
) {
  const v = venues[index] || venues[0],
    { accent, light, runoff } = v
  surface = surface || v.surface
  const paint = surface === v.surface ? v.paint : coat[surface],
    indoor = [0, 5, 8, 11].includes(index),
    night = indoor || index === 2,
    sunset = index === 7,
    cold = index === 10
  const q = quality,
    root = new T.Group(),
    anim = [],
    textures = [],
    sweepers = [],
    lanes = []
  root.name = v.name
  scene.add(root)
  let seed = index + 521
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    pick = (a) => a[Math.floor(rand() * a.length)]
  function add(obj, x = 0, y = 0, z = 0, parent = root) {
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }
  const std = (color, roughness = 0.69, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const unlit = (color, map, extra) =>
    new T.MeshBasicMaterial({ color, map: map || null, toneMapped: false, ...extra })
  function canvas(w, h, paint) {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    const ctx = el.getContext('2d')
    paint?.(ctx, w, h)
    const tex = new T.CanvasTexture(el)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = [2, 4, 8, 8][q]
    textures.push(tex)
    return tex
  }
  function plane(w, h, m, x, y, z, rx = 0, ry = 0, parent = root) {
    const a = add(new T.Mesh(new T.PlaneGeometry(w, h), m), x, y, z, parent)
    a.rotation.set(rx, ry, 0)
    return a
  }
  // A few draw calls serve rails, luminaires, facades, seats and every spectator.
  const batches = new Map(),
    dummy = new T.Object3D(),
    box = new T.BoxGeometry(),
    head = new T.IcosahedronGeometry(0.5, 0),
    tube = new T.CylinderGeometry(0.5, 0.5, 1, 8),
    tree = new T.ConeGeometry(0.5, 1, 8),
    bust = new T.CylinderGeometry(0.52, 0.43, 1, 5)
  const solid = std(0xffffff),
    led = unlit(0xffffff),
    metal = std(0xffffff, 0.38, 0.32),
    faces = new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide })
  function instance(geo, mat, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    if (!batches.has(mat)) batches.set(mat, new Map())
    const b = batches.get(mat)
    if (!b.has(geo)) b.set(geo, [])
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    if (rx?.isQuaternion) dummy.quaternion.copy(rx)
    else dummy.rotation.set(rx, ry, rz)
    dummy.updateMatrix()
    b.get(geo).push([dummy.matrix.clone(), c(color)])
  }
  const block = (color, x, y, z, w, h, d, mat = solid, rx = 0, ry = 0, rz = 0) =>
    instance(box, mat, color, x, y, z, w, h, d, rx, ry, rz)
  const beam = (a, b, r, col, mat = metal) => {
    const diff = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)),
      len = diff.length(),
      rot = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), diff.normalize())
    block(col, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, len, r, mat, rot)
  }
  function bake() {
    for (const [mat, dict] of batches)
      for (const [geo, arr] of dict) {
        const m = new T.InstancedMesh(geo, mat, arr.length)
        arr.forEach(([tr, color], i) => {
          m.setMatrixAt(i, tr)
          m.setColorAt(i, color)
        })
        add(m)
      }
    batches.clear()
  }
  function radial(g, x, y, r, color) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, color)
    grad.addColorStop(1, color.slice(0, 7) + '00')
    g.fillStyle = grad
    g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  const glow = canvas(128, 128, (g) => {
    radial(g, 64, 64, 64, '#ffffffa6')
    radial(g, 64, 64, 25, '#ffffff')
  })
  function flare(x, y, z, size, color = light, opacity = 0.32) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        toneMapped: false,
      }),
    )
    s.scale.setScalar(size)
    return add(s, x, y, z)
  }
  const shade = indoor
    ? '#111934'
    : index === 2
      ? '#182050'
      : sunset
        ? '#f2a376'
        : cold
          ? '#c1e0f1'
          : '#b8def3'
  scene.background = c(shade)
  scene.fog = new T.FogExp2(shade, indoor ? 0.0083 : night ? 0.006 : 0.008)
  add(
    new T.HemisphereLight(
      night ? '#cee5ff' : sunset ? '#ffebd9' : '#eef8ff',
      night ? '#62759c' : '#a1a7b2',
      night ? 1.63 : 1.65,
    ),
    0,
    1,
    0,
  )
  const key = add(
    new T.DirectionalLight(sunset ? '#ffc183' : night ? '#f2faff' : '#fff6e7', night ? 2.08 : 2.25),
    -7,
    sunset ? 9 : 16,
    9,
  )
  if (q >= 2) {
    key.castShadow = true
    Object.assign(key.shadow.camera, { left: -17, right: 17, bottom: -19, top: 19, near: 1, far: 46 })
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.mapSize.setScalar(q === 2 ? 1024 : 2048)
    key.shadow.normalBias = 0.014
    key.shadow.bias = -0.00022
  }
  add(
    new T.DirectionalLight(index === 5 ? '#ff46c8' : night ? '#719fff' : '#c6e5ff', night ? 1.25 : 0.6),
    4,
    6,
    -11,
  )
  // Compact linear HDR light probe: reflected strips for lacquer, metal and ball.
  if (q >= 2) {
    const W = 128,
      H = 64,
      env = new Uint16Array(W * H * 4)
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const k = (j * W + i) * 4,
          panel = (j === 43 || j === 44 || j === 53) && i % 16 < 10
        const value = panel ? 5.5 : j > 32 ? (night ? 0.16 : 0.52) : 0.08
        for (let a = 0; a < 3; a++) env[k + a] = T.DataUtils.toHalfFloat(value * (1 + 0.11 * a))
        env[k + 3] = T.DataUtils.toHalfFloat(1)
      }
    const probe = new T.DataTexture(env, W, H, T.RGBAFormat, T.HalfFloatType)
    probe.mapping = T.EquirectangularReflectionMapping
    probe.needsUpdate = true
    scene.environment = probe
    scene.environmentIntensity = 0.52
    textures.push(probe)
  }
  function text(g, str, x, y, size, col, italic = true, align = 'center') {
    g.font = (italic ? 'italic ' : '') + '900 ' + size + 'px "Arial", sans-serif'
    g.fillStyle = col
    g.textAlign = align
    g.textBaseline = 'middle'
    g.fillText(str, x, y)
  }
  function mark(g, x, y, k, col) {
    g.save()
    g.translate(x, y)
    g.scale(k, k)
    g.transform(1, 0, -0.32, 1, 0, 0)
    g.fillStyle = col
    for (let j = 0; j < 3; j++) g.fillRect(-1.12 + 0.82 * j, -1, 0.56, 2)
    g.restore()
  }
  function grain(g, w, h, amp = 10) {
    const map = g.getImageData(0, 0, w, h),
      data = map.data
    for (let i = 0; i < data.length; i += 4) {
      const n = (rand() - 0.5) * amp
      data[i] += n
      data[i + 1] += n
      data[i + 2] += n
    }
    g.putImageData(map, 0, 0)
  }
  const court = canvas(q ? 1536 : 768, q ? 2048 : 1024, (g, w, h) => {
    g.save()
    g.translate(w / 2, h / 2)
    g.scale(w / 24, h / 32)
    const W = width / 2
    g.fillStyle = runoff
    g.fillRect(-12, -16, 24, 32)
    g.fillStyle = paint
    g.fillRect(-W, -10.5, width, 21)
    const line = (x, z, a, b, color = '#ffffffea') => {
      g.fillStyle = color
      g.fillRect(x, z, a, b)
    }
    if (surface === 'grass' || surface === 'ice')
      for (let z = -10.5; z < 10.5; z += 3) line(-W, z, width, 1.5, '#ffffff14')
    if (surface === 'wood')
      for (let x = -W; x < W; x += 0.16)
        for (let z = -10.5; z < 10.5; z += 3) line(x, z, 0.15, 2.99, 'rgba(68,27,1,' + rand() * 0.24 + ')')
    for (const s of [-1, 1]) {
      line(s * W - 0.033, -10.5, 0.066, 21)
      line(s * (W - 0.94) - 0.027, -10.5, 0.054, 21)
      line(-W, s * 10.5 - 0.047, width, 0.094)
      line(-W + 0.94, s * 5.65 - 0.03, width - 1.88, 0.06)
      line(-0.033, s * 10.4 - 0.12, 0.066, 0.24)
      line(-W - 0.03, s * 10.5 - 0.015, width + 0.06, 0.03, '#fff')
      line(-W, s * 10.74 - 0.014, width, 0.028, accent)
      // Directional edge graphics kept outside the playing box.
      g.save()
      g.translate(s * (W + 1.28), 0)
      g.rotate(-half * s)
      mark(g, -2.5, 0, 0.31, accent)
      text(g, 'STRIKE COURT', 0.37, 0.02, 0.52, '#ffffffcd')
      for (const m of [-1, 1]) {
        line(m * 6.9 - 2.7, -0.03, 5.4, 0.055, '#ffffff5e')
        for (let i = 0; i < 6; i++) mark(g, m * (5.1 + i * 0.72), 0.6, 0.21, '#ffffff10')
      }
      g.restore()
      for (const k of [-1, 1]) {
        g.save()
        g.translate(k * (W - 0.15), s * 12.6)
        if (s < 0) g.rotate(PI)
        mark(g, 0, -0.3, 0.46, '#ffffff60')
        text(g, 'S C   /   ' + String(index + 1).padStart(2, '0'), 0, 0.48, 0.24, '#ffffff90', false)
        g.restore()
      }
      for (let i = 0; i < 4; i++) radial(g, s * (W + 2), -12 + i * 8, 6, light + '29')
    }
    line(-0.027, -5.65, 0.054, 11.3)
    const pool = g.createRadialGradient(0, 0, 1, 0, 0, 16)
    pool.addColorStop(0, '#ffffff10')
    pool.addColorStop(0.62, '#090e2307')
    pool.addColorStop(1, '#02081abc')
    g.fillStyle = pool
    g.fillRect(-12, -16, 24, 32)
    const shadow = g.createLinearGradient(0, 0, 0, -0.82)
    shadow.addColorStop(0, '#060e2355')
    shadow.addColorStop(1, '#060e2300')
    line(-W - 0.26, -0.82, width + 0.52, 0.82, shadow)
    g.restore()
    grain(g, w, h, surface === 'clay' ? 31 : 18)
  })
  const floorMat = std('#ffffff', surface === 'ice' ? 0.23 : surface === 'wood' ? 0.38 : 0.73)
  floorMat.map = court
  if (q) {
    const fine = canvas(128, 128, (g, w, h) => {
      g.fillStyle = '#d0d0d0'
      g.fillRect(0, 0, w, h)
      grain(g, w, h, 82)
    })
    fine.colorSpace = T.NoColorSpace
    fine.wrapS = fine.wrapT = T.RepeatWrapping
    fine.repeat.set(18, 24)
    floorMat.roughnessMap = fine
    if (q > 1) {
      floorMat.bumpMap = fine
      floorMat.bumpScale = 0.016
    }
  }
  plane(24, 32, floorMat, 0, 0, 0, -half).receiveShadow = true
  block(runoff, 0, -0.16, 0, 25, 0.31, 39)
  // Woven net fades smoothly at distance instead of flickering.
  const weave = canvas(512, 64, (g, w, h) => {
    g.fillStyle = '#08162a44'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#04132bda'
    for (let i = 0; i <= w; i += 4) g.fillRect(i, 0, 0.85, h)
    for (let i = 0; i < h; i += 4) g.fillRect(0, i, w, 0.85)
  })
  const netmat = unlit('#ffffff', weave, { side: T.DoubleSide, transparent: true, depthWrite: false })
  plane(width + 0.5, net, netmat, 0, net / 2, 0)
  block('#f5fdff', 0, net - 0.018, 0, width + 0.55, 0.045, 0.027)
  for (const s of [-1, 1]) {
    const x = s * (width / 2 + 0.28)
    block('#15223a', x, 0.55, 0, 0.12, 1.1, 0.13)
    block(accent, x, 1.1, 0, 0.13, 0.06, 0.14, led)
    block('#112539', x, 0.075, 0, 0.33, 0.15, 0.38)
    block('#f0fbff', x, 0.66, 0, 0.135, 0.32, 0.14)
  }

  const rebound = add(new T.Group())
  rebound.visible = false
  const panel = canvas(1024, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, accent + '10')
    grad.addColorStop(0.92, accent + '30')
    grad.addColorStop(1, accent + 'a0')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    g.fillStyle = accent
    g.fillRect(0, h - 4, w, 4)
    for (let i = 0; i < 16; i++) {
      g.fillStyle = accent + '80'
      g.fillRect(i * 64, 0, 1, h)
      g.fillRect(i * 64, 0, 48, 2)
      g.strokeStyle = accent
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(23 + i * 64, 101)
      g.lineTo(32 + i * 64, 93)
      g.lineTo(41 + i * 64, 101)
      g.stroke()
    }
  })
  const plexi = unlit('white', panel, { transparent: true, depthWrite: false, side: T.DoubleSide })
  for (const s of [-1, 1]) plane(21, 2.6, plexi, (s * width) / 2, 1.3, 0, 0, -s * half, rebound)
  const planks = canvas(1024, 768, (g, w, h) => {
    for (let i = 0; i < 32; i++) {
      g.fillStyle = pick(['#cd8c49', '#e0ae6c', '#dfac68', '#c98d51', '#dea461', '#d99a53'])
      g.fillRect(i * 32, 0, 32, h)
      for (let j = 0; j < 36; j++) {
        g.fillStyle = pick(['#fff1cc20', '#572b1025'])
        g.fillRect(i * 32 + rand() * 31, rand() * h - 90, rand() * 2, rand() * 380)
      }
      g.fillStyle = '#532e2080'
      g.fillRect(i * 32, 0, 1, h)
      g.fillRect(i * 32, rand() * h, 32, 1)
    }
    for (let i = -3; i <= 3; i++) {
      g.fillStyle = '#623e27'
      const x = w / 2 + i * 64,
        y = 136 - Math.abs(i) * 18
      g.beginPath()
      g.moveTo(x, y + 28)
      g.lineTo(x + 9, y)
      g.lineTo(x - 9, y)
      g.fill()
    }

    // Registration dots line up with the exact ten physical pin bases.
    for (let i = 0; i < 4; i++)
      for (let j = 0; j <= i; j++) {
        const x = w / 2 + ((j - i * 0.5) * 2 * w) / (3 * 5.2),
          y = ((0.8 + i * 0.56) * h) / 3.75
        g.strokeStyle = '#70351680'
        g.lineWidth = 3.5
        g.beginPath()
        g.arc(x, y, 25, 0, 2 * PI)
        g.stroke()
        g.fillStyle = '#56331c88'
        g.beginPath()
        g.arc(x, y, 3.5, 0, 2 * PI)
        g.fill()
      }
    for (let i = 0; i < 22; i++) {
      g.fillStyle = '#2a1c1490'
      g.beginPath()
      g.arc(14 + i * 47, 12, 3, 0, 2 * PI)
      g.fill()
    }
    const sh = g.createLinearGradient(0, 0, w, 0)
    sh.addColorStop(0, '#29180e99')
    sh.addColorStop(0.06, '#742f0f00')
    sh.addColorStop(0.35, '#fff5bb48')
    sh.addColorStop(0.94, '#742f0f00')
    sh.addColorStop(1, '#29180e99')
    g.fillStyle = sh
    g.fillRect(0, 0, w, h)
    grain(g, w, h, 13)
  })
  const deckMat = std('#ffffff', cold ? 0.16 : 0.36, 0.07)
  deckMat.map = planks

  // Ball return rollers and the opening underneath the sweep rail.
  const rollers = canvas(1024, 96, (g, w, h) => {
    g.fillStyle = '#1d3046'
    g.fillRect(0, 0, w, h)
    const steel = g.createLinearGradient(0, 16, 0, 80)
    steel.addColorStop(0, '#0a1422')
    steel.addColorStop(0.6, '#061019')
    steel.addColorStop(0.81, '#2a3d4a')
    steel.addColorStop(0.9, '#475a64')
    steel.addColorStop(1, '#07131d')
    g.fillStyle = steel
    g.fillRect(8, 16, w - 16, 64)
    for (let j = 0; j < 30; j++) {
      g.fillStyle = '#101823'
      g.fillRect(16 + j * 34, 40, 3, 41)
      g.fillStyle = '#243547'
      g.fillRect(16 + j * 34, 16, 3, 32)
      if (j % 2 === 0) {
        g.fillStyle = '#92a7b4'
        g.fillRect(16 + j * 34, 6, 4, 4)
        g.fillRect(16 + j * 34, h - 10, 4, 4)
      }
    }
    g.fillStyle = '#081624'
    g.fillRect(390, 13, 246, 66)
    mark(g, 427, 48, 17, accent)
    text(g, 'RETURN', 530, 49, 35, '#b8d9f5')
  })
  const grab = unlit('white', rollers)
  for (const s of [1, -1]) {
    const lane = add(new T.Group(), 0, 0, s * 12.425)
    lane.rotation.y = s === 1 ? 0 : PI
    lanes.push(lane)
    plane(5.2, 3.75, deckMat, 0, 0.009, 0, -half, 0, lane).receiveShadow = true
    function part(x, y, z, w, h, d, m, parent = lane) {
      return add(new T.Mesh(box, m), x, y, z, parent).scale.set(w, h, d)
    }
    const frame = std('#132332', 0.38, 0.32),
      strip = unlit(light)
    for (const k of [-1, 1]) {
      part(k * 2.67, 0.036, 0, 0.15, 0.082, 3.8, frame)
      part(k * 2.65, 0.082, 0, 0.033, 0.009, 3.73, strip)
      part(k * 2.64, 0.47, 2.06, 0.29, 0.94, 0.53, frame)
      part(k * 2.64, 0.66, 1.787, 0.17, 0.055, 0.018, strip)
    }

    part(0, 0.27, 2.075, 5.16, 0.54, 0.3, frame)
    part(0, 0.54, 2.15, 5.17, 0.015, 0.08, strip)
    plane(5.1, 0.49, grab, 0, 0.263, 1.921, 0, PI, lane)
    const rig = add(new T.Group(), 0, 0.62, 1.94, lane)
    sweepers.push(rig)
    part(0, 0, 0, 5.15, 0.19, 0.13, frame, rig)
    part(0, 0, -0.068, 5.12, 0.04, 0.012, unlit(accent), rig)
    for (const k of [-1, 1]) part(k * 2.55, 0.06, 0, 0.11, 0.29, 0.18, frame, rig)
  }
  // The boards are live textures, with no per-frame work when scores are static.
  const scoreboard = canvas(1024, 256),
    branded = canvas(1024, 128, (g, w, h) => {
      g.fillStyle = '#08152d'
      g.fillRect(0, 0, w, h)
      g.fillStyle = accent
      g.fillRect(0, 0, 180, h)
      mark(g, 90, 63, 32, '#10182b')
      text(g, 'STRIKE COURT', 436, 68, 55, 'white')
      g.fillStyle = light
      g.fillRect(705, 41, 3, 53)
      text(g, 'S E R I E S   /   ' + String(index + 1).padStart(2, '0'), 865, 66, 24, accent, false)
      g.fillStyle = '#07142533'
      for (let j = 0; j < h; j += 4) g.fillRect(0, j, w, 1)
    })
  const ad = unlit('white', branded),
    screen = unlit('#ffffff', scoreboard)
  let last = ''
  function score(names, scores, sets) {
    const key = names.join('|') + scores.join(':') + sets.join(':')
    if (last === key) return
    last = key
    const g = scoreboard.image.getContext('2d')
    g.fillStyle = '#041125'
    g.fillRect(0, 0, 1024, 256)
    g.fillStyle = accent
    g.fillRect(0, 0, 1024, 57)
    mark(g, 42, 28, 18, '#071629')
    text(g, v.name.toUpperCase(), 91, 30, 31, '#061631', true, 'left')
    text(g, 'SETS', 727, 30, 24, '#061631', false)
    text(g, 'SCORE', 902, 30, 24, '#061631', false)
    for (let i = 0; i < 2; i++) {
      const y = 107 + i * 97
      g.fillStyle = i ? '#101e35' : '#192c42'
      g.fillRect(0, y - 46, 1024, 94)
      g.fillStyle = i ? '#ff7d75' : light
      g.fillRect(0, y - 46, 16, 94)
      text(
        g,
        String(names[i] || '')
          .slice(0, 20)
          .toUpperCase(),
        49,
        y + 3,
        54,
        '#f1fcff',
        true,
        'left',
      )
      text(g, sets[i] ?? 0, 727, y, 55, '#c0ced9', false)
      text(g, scores[i] ?? 0, 903, y + 1, 76, i ? '#ffb398' : accent, false)
    }
    scoreboard.needsUpdate = true
  }
  score(['Home', 'Away'], [0, 0], [0, 0])
  const fullStands = indoor && index !== 8,
    wall = night ? '#0f1b32' : '#314454',
    edge = night ? '#24314b' : '#77899b',
    hall = index === 11
  const banner = canvas(256, 768, (g, w, h) => {
    g.fillStyle = '#071934'
    g.fillRect(0, 0, w, h)
    g.fillStyle = accent
    for (let j = 0; j < 12; j++) {
      g.globalAlpha = 0.07 + 0.026 * j
      mark(g, 123, j * 70, 67, light)
    }
    g.globalAlpha = 1
    g.fillStyle = accent
    g.fillRect(0, 0, w, 12)
    g.fillRect(0, h - 12, w, 12)
    mark(g, 128, 168, 52, accent)
    g.translate(130, 486)
    g.rotate(-half)
    text(g, 'STRIKE COURT', 0, 0, 50, 'white')
  })
  for (const s of [-1, 1]) {
    const flip = s === -1 ? 0 : PI,
      z = s * 16.45,
      x = s * 9.05
    // Doubled light rails and a setback, padded retaining wall.
    block(wall, x, 0.53, 0, 0.21, 1.06, 32.9)
    block(light, x, 1.064, 0, 0.17, 0.024, 32.9, led)
    block(wall, 0, 0.53, z, 18.2, 1.06, 0.2)
    block(light, 0, 1.064, z, 18.2, 0.024, 0.15, led)
    for (let j = -2; j <= 2; j++) plane(6.3, 0.79, ad, x - s * 0.12, 0.57, j * 6.5, 0, -s * half)
    for (const k of [-1, 1]) plane(7.7, 0.96, ad, k * 4.15, 0.54, z - s * 0.12, 0, flip)
    const sy = fullStands ? 4.67 : 3.23,
      sz = fullStands ? 21.5 : 19.7,
      sw = fullStands ? 10 : 7.8
    block('#0b1426', 0, sy, s * sz, sw + 0.4, sw * 0.25 + 0.42, 0.43, metal)
    plane(sw, sw * 0.25, screen, 0, sy, s * (sz - 0.221), 0, flip)
    for (const k of [-1, 1]) {
      block(edge, k * sw * 0.39, sy * 0.5, s * (sz + 0.3), 0.19, sy, 0.24, metal)
      block(light, 0, sy + k * (sw * 0.125 + 0.115), s * (sz - 0.24), sw + 0.17, 0.034, 0.06, led)
      if (fullStands) {
        plane(2.1, 6.5, unlit('#ffffff', banner), k * 9.57, 7.65, s * 24.4, 0, flip)
        block(light, k * 6.03, 4.57, s * (sz - 0.24), 0.045, 2.86, 0.07, led)
      }
    }
    if (!fullStands) {
      for (let j = 0; j < 3; j++) block('#adbcc3', 0, 1.22 + 0.22 * j, s * 17.25, 20, 0.046, 0.048, metal)
      for (let j = -5; j <= 5; j++) block('#adbcc3', j * 2, 0.86, s * 17.25, 0.046, 1.7, 0.05, metal)
    }
  }
  // Grandstands are built radially outwards. Rows break around stairways and tunnels.
  const shirts = [
    '#127899',
    '#605cac',
    '#335598',
    '#f3ceb9',
    '#ed895b',
    '#1d2531',
    '#435268',
    '#9c475b',
    '#395668',
    '#dbd8cf',
    '#2c965f',
    '#373944',
    '#b0876c',
  ]
  const heads = ['#f1b89a', '#a35b3c', '#6b3e29', '#edac7e', '#c48855', '#5d382e', '#d68552']
  const hair = ['#221b1d', '#201318', '#271b24', '#ae7a41', '#4d3429', '#554a40', '#13191e']

  // Low-poly animated crowd. Shared instances shade the sleeves, collars and knees.
  const breath = { value: 0 }
  anim.push((t) => {
    breath.value = t
  })
  faces.onBeforeCompile = (shader) => {
    shader.uniforms.stepTime = breath
    shader.vertexShader =
      'uniform float stepTime;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      float phase=dot(instanceMatrix[3].xyz,vec3(3.76,13.2,31.8));
      transformed.y+=.026*cos(phase+stepTime*2.3);
      #include <project_vertex>
    `,
      )
  }
  function bodyPart(sequences) {
    const xyz = [],
      ind = []
    for (const seq of sequences) {
      const base = xyz.length / 3
      seq.forEach(([x, y, z, w, d], i) => {
        const j = base + 4 * i
        xyz.push(x - w, y, z - d, x - w, y, z + d, x + w, y, z + d, x + w, y, z - d)
        if (i)
          for (let k = 0; k < 4; k++) {
            const m = j + k,
              p = j + ((k + 1) % 4)
            ind.push(m - 4, p - 4, p, p, m, m - 4)
          }
      })
      const a = base + 4 * (seq.length - 1)
      ind.push(a, a + 1, a + 2, a, a + 2, a + 3)
    }
    const b = new T.BufferGeometry()
    b.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    b.setIndex(ind)
    b.computeVertexNormals()
    return b
  }
  const torso = bodyPart([
    [
      [0, -0.48, 0, 0.36, 0.36],
      [0, 0.3, 0.06, 0.48, 0.43],
      [0, 0.5, 0.13, 0.23, 0.27],
    ],
  ])
  const arms = (a, lift) => [
    [a * 0.11, lift ? 0.34 : -0.405, lift ? 0.35 : 0.36, 0.04, 0.04],
    [a * 0.25, lift ? 0.02 : -0.31, 0.16, 0.042, 0.05],
    [a * 0.185, -0.15, 0.02, 0.061, 0.077],
  ]
  const lifted = bodyPart([arms(1, true), arms(-1, false)]),
    rest = bodyPart([arms(-1, false), arms(1, false)])
  const seated = bodyPart(
    [-1, 1].map((a) => [
      [0.118 * a, -0.87, 0.34, 0.076, 0.062],
      [0.116 * a, -0.58, 0.285, 0.085, 0.12],
      [0.112 * a, -0.46, 0.106, 0.084, 0.221],
    ]),
  )
  const flashPoints = []
  function bank(end, s, base, rise, rows, span, upper = false) {
    const yaw = end ? 0 : half,
      pos = (u, y, r) => (end ? [u, y, r * s] : [r * s, y, u]),
      st = (u, y, d, w, h, b, col, mat = solid) => block(col, ...pos(u, y, d), w, h, b, mat, 0, yaw)
    for (let j = 0; j < rows; j++) {
      const d = base + 0.81 * j,
        y = rise + 0.425 * j
      st(0, y - 0.25, d, span, 0.48, 0.82, wall)
      st(0, y - 0.02, d - 0.4, span, 0.046, 0.06, edge)
      for (let col = -Math.floor(span / 0.64 / 2) + 1; col <= Math.floor(span / 0.64 / 2) - 1; col++) {
        const u = col * 0.64
        if (Math.abs(col) % 12 === 6 || Math.abs(col) % 12 === 7) {
          st(u, y + 0.02, d - 0.39, 0.645, 0.04, 0.06, j % 2 === 0 ? light : edge, j % 2 === 0 ? led : solid)
          continue
        }
        if (end && !upper && Math.abs(u) < 5.44) continue
        if (!crowd || rand() < 0.16 || (q === 0 && j % 2)) {
          st(u, y + 0.48, d + 0.18, 0.48, 0.64, 0.17, pick([edge, runoff, '#155476']))
          continue
        }
        const H = 0.91 + rand() * 0.15,
          a = u + rand() * 0.07,
          b = y + H,
          shade = (night ? 0.51 : 0.94) * (upper ? 0.45 : 1) * (0.74 + 0.44 * rand())
        const dye = c(pick(shirts)).multiplyScalar(shade),
          skinTint = c(pick(heads)).multiplyScalar(shade),
          facing = end ? (s === -1 ? 0 : PI) : -s * half
        const tilt = (rand() - 0.5) * 0.54
        const near = !upper && q > 0
        instance(near ? torso : bust, faces, dye, ...pos(a, b - 0.255, d), 0.44, 0.54, 0.33, 0, facing + tilt)
        instance(head, faces, skinTint, ...pos(a, b + 0.088, d - 0.079), 0.217, 0.292, 0.235)
        if (q > 0)
          instance(
            head,
            faces,
            c(pick(hair)).multiplyScalar(shade),
            ...pos(a, b + 0.166, d - 0.054),
            0.243,
            0.189,
            0.25,
          )
        if (near) {
          const wave = rand() < 0.16
          instance(wave ? lifted : rest, faces, skinTint, ...pos(a, b, d), 1, 1, 1, 0, facing + tilt)
          instance(
            seated,
            faces,
            c(pick(['#1c2537', '#172338', '#212842', '#285281'])).multiplyScalar(shade),
            ...pos(a, b, d),
            1,
            1,
            1,
            0,
            facing,
          )
        }
        if (rand() < 0.034) flashPoints.push(pos(a, b + 0.17, d - 0.24))
      }
    }
    const y = rise + rows * 0.425,
      d = base + rows * 0.81
    st(0, y + 0.38, d, span, 1.12, 0.34, edge)
    st(0, y + 0.92, d - 0.17, span, 0.046, 0.12, light, led)
    for (let j = -Math.floor((span * 0.5) / 3.84); j <= Math.floor((span * 0.5) / 3.84); j++) {
      const u = j * 3.84
      st(u, y + 0.23, d - 0.22, 3.69, 0.55, 0.14, wall)
      st(u, y + 0.23, d - 0.3, 3.2, 0.066, 0.05, j % 2 === 0 ? accent : light, led)
    }
  }
  for (const s of [-1, 1]) {
    bank(false, s, 10.12, 0.44, fullStands ? 7 : 3, 33)
    if (fullStands) {
      bank(true, s, 17.6, 0.36, 7, 29)
      const upper = q === 0 ? (hall ? 5 : 3) : q === 1 ? (hall ? 7 : 4) : hall ? 10 : 5
      bank(false, s, 16.2, 5.1, upper, 45, true)
      bank(true, s, 24.1, 5.1, upper, 33, true)
    }
  }
  if (q > 0 && flashPoints.length) {
    const flash = flare(...flashPoints[0], 2, '#ffffff', 0)
    let recent = -1
    anim.push((t) => {
      const cycle = t / (night ? 2.1 : 4)
      if (Math.floor(cycle) !== recent) {
        recent = Math.floor(cycle)
        flash.position.fromArray(pick(flashPoints))
      }
      flash.material.opacity = Math.max(0, 1 - (cycle - recent) * 17)
    })
  }
  // Match lighting with exposed trusswork and clusters of individual LED cells.
  function rig(x, y, z, w = 3, angle = 0) {
    const dx = Math.cos(angle),
      dz = -Math.sin(angle)
    block('#111827', x, y, z, w + 0.36, 1.01, 0.25, metal, 0, angle)
    for (let i = -1; i <= 1; i += 2) {
      block('#9499a2', x, y + i * 0.51, z, w + 0.54, 0.044, 0.28, metal, 0, angle)
      for (let j = 0; j < 8; j++) {
        const a = ((j - 3.5) * w) / 8
        block(
          j % 3 === 0 ? light : '#fafbff',
          x + dx * a - dz * 0.15,
          y + i * 0.218,
          z + dz * a + dx * 0.15,
          w / 8 - 0.043,
          0.34,
          0.085,
          led,
          0,
          angle,
        )
      }
    }
    if (q > 0) flare(x - dz * 0.42, y, z + dx * 0.42, 7, light, 0.35)
  }
  if (indoor) {
    const ceiling = hall ? 18 : 13.2,
      length = hall ? 35 : 30,
      wide = hall ? 27 : 22
    block('#101627', 0, ceiling + 0.5, 0, wide * 2, 0.5, length * 2)
    for (const s of [-1, 1]) {
      block('#0c1326', s * wide, 7.4, 0, 0.38, 21, 2 * length)
      block('#10182b', 0, 7.4, s * length, 2 * wide, 21, 0.38)
      for (let j = -4; j <= 4; j++) {
        const z = j * 6
        block('#2d3c53', s * (wide - 0.5), ceiling * 0.5, z, 0.36, ceiling, 0.32, metal)
        block('#222c3d', s * wide * 0.5, ceiling - 0.1, z, wide, 0.26, 0.21, metal)
        block('#36465e', s * wide * 0.5, ceiling - 1.1, z, wide, 0.13, 0.16, metal)
        for (let k = 0; k < 9; k++)
          beam(
            [(s * k * wide) / 9, ceiling - 0.1 - (k % 2), z],
            [(s * (k + 1) * wide) / 9, ceiling - 0.1 - ((k + 1) % 2), z],
            0.095,
            '#344158',
          )
        if (j % 2 === 0)
          block(j === 0 ? accent : light, s * wide * 0.5, ceiling - 1.2, z, wide - 0.4, 0.055, 0.1, led)
      }
      for (let j = -2; j <= 2; j++) {
        const x = j * 7
        rig(x, hall ? 11.95 : 9.39, s * (length - 4.5), 4, s === -1 ? 0 : PI)
        for (const k of [-1, 1])
          block('#405577', x + k * 1.7, ceiling - 1.74, s * (length - 4.5), 0.1, 3.48, 0.11, metal)
      }
      for (let j = -2; j <= 2; j++) rig(s * (wide - 4), hall ? 11.95 : 9.39, j * 7, 3, -s * half)
      if (index === 5 || hall) {
        for (let i = 0; i < 6; i++)
          for (const k of [-1, 1]) {
            const col = i % 2 ? accent : light
            beam(
              [k * (4 + i * 2.5), 7, s * (length - 4)],
              [k * (8 + i * 2.5), ceiling - 1.5, s * (length - 4)],
              0.15,
              col,
              led,
            )
          }
      }
    }
    if (hall || index === 5) {
      for (let i = 0; i < 3; i++) {
        const ring = add(
          new T.Mesh(new T.TorusGeometry(8 + i * 2, 0.068, 4, 72), unlit(i % 2 ? accent : light)),
          0,
          ceiling - 2 - i * 0.44,
          0,
        )
        ring.rotation.x = half
        ring.scale.y = 1.6
      }
    }
  } else if (index !== 6) {
    for (const s of [-1, 1])
      for (const k of [-1, 1]) {
        const x = k * 11.7,
          z = 18.3 * s
        block('#526075', x, 3.86, z, 0.23, 7.72, 0.23, metal)
        rig(x, 7.69, z, 2.4, Math.atan2(-x, -z))
      }
  }
  // Far landscapes use a panoramic sky plus ridged 3-D terrain, never a flat backdrop.
  const ocean = index === 3 || index === 9
  if (!indoor) {
    const skymap = canvas(2048, 512, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, night ? '#060721' : sunset ? '#403966' : '#1963bd')
      sky.addColorStop(0.36, night ? '#172950' : sunset ? '#bb7a77' : '#77b9ec')
      sky.addColorStop(0.53, night ? '#f78b87' : sunset ? '#ffe4aa' : '#e1f4ff')
      sky.addColorStop(1, '#d5f1f8')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 65; i++) {
        g.save()
        g.translate(rand() * w, 90 + rand() * 178)
        g.scale(3.6, 0.65)
        for (let k = 0; k < 24; k++)
          radial(
            g,
            rand() * 39,
            rand() * 12,
            3 + rand() * 12,
            night ? '#cda6ff11' : sunset ? '#ffdeba55' : '#ffffff55',
          )
        g.restore()
      }
      if (night)
        for (let j = 0; j < 720; j++) {
          g.fillStyle = '#ffffff9a'
          g.fillRect(rand() * w, rand() * 211, 1, 1)
        }
      const sx = w * 0.695,
        sy = sunset ? 233 : night ? 165 : 195
      radial(g, sx, sy, 128, night ? '#ffffff26' : '#fff2b2de')
      radial(g, sx, sy, 47, '#ffe9a488')
      g.fillStyle = '#fffff1'
      g.beginPath()
      g.ellipse(sx, sy, 12, 6, 0, 0, 2 * PI)
      g.fill()
    })
    const sky = add(
      new T.Mesh(
        new T.SphereGeometry(96, 48, 24),
        unlit('white', skymap, { side: T.BackSide, fog: false, depthWrite: false }),
      ),
    )
    sky.renderOrder = -2
  }
  function hills(distance, height, colors) {
    const geo = new T.BufferGeometry(),
      pts = [],
      cols = [],
      idx = [],
      steps = 180
    for (let i = 0; i <= steps; i++) {
      const a = (2 * PI * i) / steps
      let h =
        height *
        (0.67 + 0.21 * Math.cos(7 * a) + 0.14 * Math.cos(16 * a) + 0.09 * Math.sin(22 * a) + 0.11 * rand())
      for (let j = 0; j < 5; j++) {
        const d = distance - 3.8 * (4 - j) - rand() * 3.85,
          A = a + (j % 2) * 0.015
        pts.push(Math.sin(A) * d, j === 0 ? -6 : h * (j / 4) ** 1.65, Math.cos(A) * d)
        const color = c(colors[j]).multiplyScalar(0.75 + rand() * 0.48)
        cols.push(color.r, color.g, color.b)
        const k = i * 5 + j
        if (j && i) idx.push(k - 6, k - 1, k, k - 6, k, k - 5)
      }
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    add(
      new T.Mesh(
        geo,
        new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, flatShading: true }),
      ),
    )
  }
  if (index === 1 || cold || sunset) {
    hills(
      76,
      14,
      sunset
        ? ['#7b4e47', '#b37549', '#cf8e5b', '#e79c65', '#ffc987']
        : ['#465974', '#6b7f9c', '#849dc6', '#bbd3de', '#ffffff'],
    )
    hills(
      53,
      sunset ? 7 : 5.3,
      sunset
        ? ['#905835', '#874326', '#be7541', '#e89d65', '#ffc987']
        : cold
          ? ['#1b4272', '#6794ae', '#87caea', '#c9eafa', '#f8fbff']
          : ['#244130', '#214739', '#40625b', '#597574', '#939d8d'],
    )

    // Dense tree silhouettes use a layered, irregular skirt shared by every tree.
    const pine = new T.BufferGeometry(),
      pts = [],
      idx = []
    for (let i = 0; i < 8; i++) {
      const base = pts.length / 3,
        y = i * 0.11,
        R = (1 - i * 0.112) * 0.235
      pts.push(0, y + 0.31, 0)
      for (let j = 0; j < 16; j++) {
        const a = (2 * PI * j) / 16,
          r = R * (j % 2 ? 0.61 : 1.04) * (0.85 + 0.3 * rand())
        pts.push(Math.cos(a) * r, y + (j % 2 ? 0.05 : 0) + rand() * 0.045, Math.sin(a) * r)
        idx.push(base, base + 1 + ((j + 1) % 16), base + 1 + j)
      }
    }
    pine.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    pine.setIndex(idx)
    pine.computeVertexNormals()
    if (!sunset)
      for (let j = 0; j < 210; j++) {
        const a = rand() * 2 * PI,
          d = 26 + rand() * 12,
          x = Math.sin(a) * d,
          z = Math.cos(a) * d,
          h = (rand() * 6 + 2.4) * (0.58 + 0.39 * Math.abs(Math.sin(a)))
        instance(
          pine,
          solid,
          cold ? pick(['#cfebed', '#688aa8', '#b0c8e7']) : pick(['#284839', '#154032', '#2b4f44', '#365043']),
          x,
          0,
          z,
          h,
          h,
          h,
          0,
          a,
        )
      }
    if (sunset)
      for (let j = 0; j < 35; j++) {
        const a = rand() * 2 * PI,
          d = 34 + rand() * 14,
          x = Math.sin(a) * d,
          z = Math.cos(a) * d,
          h = rand() * 13 + 3
        for (let i = 0; i < 8; i++) {
          const scale = 10 - i * 0.7 + rand() * 1.4
          instance(
            tube,
            solid,
            ['#904222', '#9c4d32', '#ac6036', '#b65f46', '#c66f42', '#cd7855', '#ab553e', '#db8e5e'][i],
            x,
            h * (i / 8 + 0.06),
            z,
            scale,
            h * 0.134,
            scale * 0.92,
            0,
            a + rand() * 0.08,
          )
        }
      }
    if (cold)
      for (let j = 0; j < 84; j++) {
        const a = rand() * 2 * PI,
          d = 21.7 + rand() * 4,
          x = Math.sin(a) * d,
          z = Math.cos(a) * d
        instance(
          tree,
          metal,
          pick(['#4cc9ec', '#aee4ff', '#92fdff']),
          x,
          1,
          z,
          1 + rand() * 2,
          4 + rand() * 7,
          2,
          0.23,
          a,
          0.16,
        )
      }
  }
  if (index === 2) {
    const city = canvas(256, 512, (g, w, h) => {
      g.fillStyle = '#12213e'
      g.fillRect(0, 0, w, h)
      for (let j = 0; j < 32; j++)
        for (let i = 0; i < 12; i++) {
          g.fillStyle =
            rand() < 0.5 ? '#1c335e' : pick(['#8dc8ed', '#fee9c4', '#4a78a4', '#467dbd', '#a4b5df'])
          g.fillRect(i * 21 + 3, j * 16 + 4, 15, 8)
        }
    })
    const towerMat = unlit('white', city)
    for (let i = 0; i < 76; i++) {
      const a = (i * 2 * PI) / 76,
        d = 32 + rand() * 37,
        x = Math.cos(a) * d,
        z = Math.sin(a) * d,
        w = 3 + rand() * 5,
        h = rand() ** 2 * 27 + 3
      block(pick(['#cadcff', '#819cf1', '#69b8cd', '#ffd5f9']), x, h * 0.5 - 5, z, w, h + 10, w, towerMat)
      if (rand() < 0.64) {
        block(edge, x, h + 0.37, z, w * 0.79, 0.8, w * 0.79)
        block(pick([light, accent, '#ff6378']), x, h + 0.03, z, w + 0.06, 0.14, w + 0.06, led)
        if (h > 14) {
          block('#ffdfce', x, h + 2.1, z, 0.07, 4, 0.07, led)
          block('#ff4666', x, h + 4.12, z, 0.21, 0.18, 0.21, led)
        }
      }
    }
  }
  function palm(x, z, h) {
    let v0 = [x, 0, z],
      dir = rand() * 2 * PI
    for (let j = 1; j <= 6; j++) {
      const l = h * 0.16 * Math.sin(j * 0.25),
        v1 = [x + Math.cos(dir) * l, (h * j) / 6, z + Math.sin(dir) * l]
      beam(v0, v1, 0.29 - j * 0.015, '#806249', solid)
      v0 = v1
    }
    const f = new T.BufferGeometry(),
      pts = [],
      idx = [],
      cols = []
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        span = 1.85 + rand() * 1.6,
        angle = 0.15 + rand() * 0.75
      for (let j = 0; j <= 9; j++) {
        const t = j / 9,
          s = t * span,
          w = Math.sin(t * PI) * 0.42,
          dy = s * angle - t * t * 1.85
        for (let k = -1; k <= 1; k++) {
          pts.push(
            v0[0] + Math.cos(a) * s + Math.sin(a) * k * w,
            h + dy - 0.45 * Math.abs(k) * w,
            v0[2] + Math.sin(a) * s - Math.cos(a) * k * w,
          )
          const col = c(k === 0 ? '#769e3b' : '#19563a').multiplyScalar(0.67 + rand() * 0.52)
          cols.push(col.r, col.g, col.b)
          const m = pts.length / 3 - 1
          if (j && k > -1) idx.push(m - 4, m - 1, m, m - 4, m, m - 3)
        }
      }
    }
    f.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    f.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
    f.setIndex(idx)
    f.computeVertexNormals()
    add(new T.Mesh(f, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })))
  }
  if (ocean) {
    const waves = canvas(1024, 512, (g, w, h) => {
      g.fillStyle = '#117bb3'
      g.fillRect(0, 0, w, h)
      for (let j = 0; j < 12000; j++) {
        g.fillStyle = pick(['#9adfe683', '#abfff95e', '#123c6e49', '#bfffff7d'])
        g.fillRect(rand() * w, rand() * h, 1 + rand() * 24, rand() * 1.8)
      }
    })
    waves.wrapS = waves.wrapT = T.RepeatWrapping
    waves.repeat.set(4, 4)
    plane(180, 180, unlit('white', waves), 0, index === 3 ? -0.9 : -3, 0, -half)
    anim.push((t) => waves.offset.set(t * 0.004, t * 0.012))
    for (let i = 0; i < 14; i++) {
      const x = rand() * 112 - 56,
        z = pick([-1, 1]) * (36 + rand() * 22),
        h = rand() * 5 + 4
      block('#eeeadf', x, -1, z, 4.7, 0.64, 1.2)
      beam([x, -1, z], [x, h, z], 0.065, '#eff4ff', solid)
      for (let j = 0; j < 12; j++)
        block('#fdf7ed', x + 0.095 * (12 - j), (j * h) / 12, z, 0.18 * (12 - j), h / 12, 0.05)
    }
    if (index === 3) {
      block('#d6bb8a', 0, -0.44, 0, 34, 0.38, 42)
      for (const s of [-1, 1])
        for (let j = 0; j < 6; j++) palm(s * (10.4 + rand() * 4), -20 + j * 8, 5 + rand() * 4)
    } else {
      block('#f7f4e7', 0, -0.52, 0, 32, 0.66, 44)
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++)
          block('#fffaf4', s * (17 + i * 1.5), 1.2 + i * 2.7, 0, 5, 2.68, 37 - i * 5)
        for (let i = 0; i < 3; i++)
          block('#175485', s * (14.48 + i * 1.5), 1.4 + i * 2.7, 0, 0.1, 1.08, 35 - i * 5)
        instance(tube, solid, '#ff653e', s * 17, 8, s * 8, 3.2, 6, 3.2, 0, 0, 0.18)
        instance(tube, solid, '#192233', s * 17 - 0.53, 11, s * 8, 3.31, 0.8, 3.31, 0, 0, 0.18)
        instance(head, solid, '#fbfefc', s * 17, 10, -s * 10, 4.4, 4.4, 4.4)
        for (let j = 0; j < 7; j++) block('#f4f4e8', s * 12, 1.4, -18 + j * 6, 0.16, 3, 0.16)
      }
    }
  }
  if (index === 4 || index === 6) {
    const glass = index === 6,
      stone = glass ? '#e8f6dc' : '#e6c294'
    for (const s of [-1, 1]) {
      for (let i = -4; i <= 4; i++) {
        const x = i * 4.6,
          z = s * 24
        instance(tube, solid, stone, x, 3.4, z, 0.64, 6.8, 0.64)
        block(stone, x, 6.79, z, 1.13, 0.42, 1.15)
        block(stone, x, 1.2, z, 0.91, 2.5, 0.91)
        if (i < 4) {
          let p = [x, 6.8, z]
          for (let k = 1; k <= 10; k++) {
            const at = k * 0.1 * PI,
              n = [x + 2.3 - 2.3 * Math.cos(at), 6.8 + 2.3 * Math.sin(at), z]
            beam(p, n, glass ? 0.18 : 0.54, stone, solid)
            p = n
          }
        }
      }
      block(stone, 0, 9.4, s * 24, 37, 0.76, 0.98)
      if (glass) {
        for (let i = -4; i <= 4; i++) palm(s * (13 + rand() * 1.8), i * 5.2, 4.2 + rand() * 4.6)
      } else {
        block('#993f2a', 0, 10, s * 24, 38, 0.57, 3.3)
        block('#b57042', 0, 10.5, s * 24, 37, 0.47, 2)
        for (let j = -4; j <= 4; j++) instance(tree, solid, '#285431', s * 14, 3, j * 5, 2.3, 11, 2.3)
      }
    }
    if (glass) {
      hills(60, 7, ['#173b2b', '#38694b', '#42745b', '#4d8d67', '#6c915e'])
      for (const side of [1, -1])
        for (let i = 0; i < 5; i++) palm(-13 + i * 6, side * (24 + rand() * 4), 4 + rand() * 4)
      const arch = (a, z) => [16 * Math.cos(a), 2 + 14 * Math.sin(a), z]
      for (let i = 0; i <= 18; i++) {
        const a = (i * PI) / 18
        beam(arch(a, -24), arch(a, 24), 0.11, stone)
        if (i) for (let j = -6; j <= 6; j++) beam(arch(a, j * 4), arch(a - PI / 18, j * 4), 0.16, stone)
      }
      const roof = add(
        new T.Mesh(
          new T.CylinderGeometry(16, 16, 48, 36, 1, true, -half, PI),
          unlit('#a2d6f0', null, { side: T.DoubleSide, transparent: true, opacity: 0.13, depthWrite: false }),
        ),
        0,
        2,
        0,
      )
      roof.rotation.x = -half
      roof.scale.z = 0.875
    } else hills(66, 14, ['#b18855', '#5f794f', '#4e714a', '#69805f', '#a2a575'])
  }
  if (index === 8) {
    for (const s of [-1, 1]) {
      for (let j = -3; j <= 3; j++) {
        const x = j * 5.3,
          z = 25 * s,
          h = 5 + rand() * 6
        instance(tube, metal, edge, x, h * 0.5, z, 4.8, h, 4.8)
        for (let i = 1; i < 5; i++)
          instance(tube, metal, i === 4 ? accent : '#828f95', x, h * i * 0.2, z, 4.98, 0.15, 4.98)
      }
      block('#ffae13', s * 12, 8, 0, 0.53, 1.19, 38)
      for (let j = -3; j <= 3; j++) block('#db6726', s * 12, 4, j * 5, 0.31, 8, 0.38, metal)
      block(accent, 0, 8, 18 * s, 24, 0.48, 0.78)
      for (let i = -18; i <= 18; i++)
        block('#182028', i * 0.64, 8, s * 17.58, 0.26, 0.57, 0.05, solid, 0, 0, -0.32)
    }
  }
  bake()
  return {
    update(
      time,
      {
        names = ['Home', 'Away'],
        scores = [0, 0],
        sets = [0, 0],
        sweep = [0, 0],
        offset = [0, 0],
        reload = [false, false],
        bank = false,
      } = {},
    ) {
      score(names, scores, sets)
      rebound.visible = !!bank
      for (let i = 0; i < 2; i++) {
        lanes[i].position.x = offset?.[i] || 0
        const p = clamp(sweep?.[i] || 0, 0, 1),
          a = sweepers[i],
          reach = clamp(p / 0.19, 0, 1) - clamp((p - 0.26) / 0.28, 0, 1)
        a.position.z = 1.94 - reach * (reload[i] ? 3.67 : 0.97)
        a.position.y =
          0.62 +
          0.59 * clamp(p / 0.075, 0, 1) -
          1.07 * clamp((p - 0.18) / 0.08, 0, 1) +
          0.48 * clamp((p - 0.54) / 0.21, 0, 1)
      }
      anim.forEach((f) => f(time))
    },
    dispose() {
      const resources = new Set(textures)
      root.traverse((o) => {
        if (o.geometry) resources.add(o.geometry)
        if (o.material) resources.add(o.material)
        if (o.isInstancedMesh || o.isLight) resources.add(o)
      })
      if (textures.includes(scene.environment)) {
        scene.environment = null
        scene.environmentIntensity = 1
      }
      root.removeFromParent()
      resources.forEach((r) => r.dispose?.())
      scene.fog = null
      scene.background = null
    },
  }
}
