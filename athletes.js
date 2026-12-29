// STRIKE COURT • original athlete meshes, linear skinning and task-space animation.
import T from './engine.js'
import sculpt from './athletes/sculpt.js'

const roles = [
  'All-Rounder',
  'Power Server',
  'Spin Master',
  'Precision Specialist',
  'Net Attacker',
  'Defensive Wall',
  'Trick Shot Expert',
]
const templates = [
  // name, role, hand, jersey, piping, complexion, hair colour, cut, height, width, tailoring
  ['Theo Marin', 0, 1, '#0966db', '#d2ff47', 0xb7734f, 0x251c1b, 0, 1.88, 1.04, 0],
  ['Zara Bell', 1, 1, '#ff5844', '#ffd369', 0x8e5135, 0x211924, 1, 1.81, 0.97, 1],
  ['Rin Kato', 2, -1, '#6e59f6', '#6bf8ff', 0xf4b791, 0x171722, 2, 1.72, 0.9, 1],
  ['Leon Vega', 3, 1, '#2178de', '#d4fff6', 0xbd744a, 0x261d21, 3, 1.84, 0.97, 0],
  ['Taya Okoye', 4, -1, '#ffc336', '#182c4a', 0x683927, 0x150f15, 4, 1.79, 0.94, 1],
  ['Felix Berg', 5, 1, '#d8f44b', '#08463a', 0xeeb391, 0xa66d32, 5, 1.97, 1.12, 0],
  ['Nico Lin', 6, -1, '#ec488c', '#ffdaca', 0xf3b382, 0x12131b, 6, 1.77, 0.95, 0],
  ['Avery Holt', 0, 1, '#28864b', '#e4eccd', 0xffc89a, 0x993c1d, 7, 1.86, 0.97, 1],
  ['Kael Adebayo', 1, -1, '#2741a8', '#edfb40', 0x64331e, 0x140f11, 4, 1.94, 1.1, 0],
  ['Ines Luna', 3, 1, '#fff1e7', '#196e76', 0xb9643a, 0x381d17, 1, 1.76, 0.94, 1],
  ['Miles Rowan', 4, 1, '#e74639', '#19163b', 0xedac84, 0x5b2f22, 3, 1.89, 1.02, 0],
  ['Amara Idris', 5, -1, '#22c4ea', '#1c285d', 0x82452c, 0x130f11, 7, 1.85, 1, 1],
  ['Sora Park', 2, 1, '#f58923', '#ffe9b0', 0xeeb78b, 0x1c1415, 6, 1.81, 1, 0],
  ['Liv Vos', 6, 1, '#a743f3', '#ffd0d7', 0xffceb1, 0xd8a04f, 2, 1.73, 0.89, 1],
  ['Matteo Luz', 5, 1, '#113d4f', '#4bfae7', 0xc78461, 0x271b17, 0, 1.92, 1.05, 0],
  ['Nadia Aris', 0, -1, '#db356f', '#a4f8fd', 0xcf8e63, 0x341f20, 1, 1.82, 0.93, 1],
]
export const roster = templates.map(([name, r, hand, color, accent, , , , height], i) => {
  const values = [
    [1, 1, 1, 1],
    [0.97, 1.1, 0.95, 0.98],
    [1, 0.96, 0.98, 1.1],
    [0.98, 0.96, 1.1, 1],
    [1.1, 0.98, 0.99, 0.94],
    [1.03, 0.97, 1.06, 0.96],
    [1, 0.97, 1.02, 1.06],
  ][r]
  const [speed, power, control, spin] = values.map(
    (v, j) => +(v + (((i * 3 + j * 7) % 5) - 2) * 0.008).toFixed(3),
  )
  return { name, style: roles[r], hand, color, accent, height, speed, power, control, spin }
})
const V = (...args) => new T.Vector3(...args),
  { sin, cos, PI } = Math
const sat = (x) => Math.max(0, Math.min(1, x))
const blend = (x) => sat(x) ** 2 * (3 - 2 * sat(x))

const up = V(0, 1, 0),
  down = V(0, -1, 0)
const tint = (c, s) => new T.Color(c).multiplyScalar(s)
const white = 0xf4f8ff,
  ink = 0x121e30
const rad = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ'))

// Vertex colours, seams and all moving parts share one draw call per athlete.
function bodyBuilder() {
  const pos = [],
    idx = [],
    details = [],
    rgb = [],
    skin = [],
    weights = [],
    bones = []
  function bone(name, p) {
    const b = new T.Bone()
    b.name = name
    b.position.copy(p)
    b.base = p
    b.idInRig = bones.length
    bones.push(b)
    return b
  }
  function vertex(p, col, b, s = 1) {
    pos.push(p.x, p.y, p.z)
    const c = tint(col, s)
    rgb.push(c.r, c.g, c.b)
    if (Array.isArray(b)) {
      let [a, d, t] = b
      skin.push(a.idInRig, d.idInRig, 0, 0)
      weights.push(1 - t, t, 0, 0)
    } else {
      skin.push(b.idInRig, 0, 0, 0)
      weights.push(1, 0, 0, 0)
    }
  }
  // Cross sections run bottom to top. Section fields are y, radii, centre, bone weights and shading.
  function loft(b, col, rings, n = 14, modify = null) {
    const start = pos.length / 3
    rings.forEach(([y, w, d, x = 0, z = 0, binding = b, shade = 1], i) => {
      for (let j = 0; j < n; j++) {
        const a = (j * PI * 2) / n,
          p = V(x + cos(a) * w, y, z + sin(a) * d)
        if (modify) modify(p, a, i)
        vertex(p, col, binding, shade * (0.956 + 0.044 * cos(2 * a)))
        if (i) {
          const k = start + i * n + j,
            l = start + i * n + ((j + 1) % n)
          idx.push(k - n, k, l, l, l - n, k - n)
        }
      }
    })
    const end = start + (rings.length - 1) * n
    for (let k = 2; k < n; k++) idx.push(start, start + k - 1, start + k, end, end + k, end + k - 1)
  }
  function tube(b, col, points, radius, n = 6) {
    let last = V(0, 0, 1)
    const rMax = Array.isArray(radius) ? Math.max(...radius) : radius
    const target = rMax < 0.011 || (b.name === 'Head' && rMax < 0.04) ? details : idx
    points.forEach((p, i) => {
      const axis = points[Math.min(points.length - 1, i + 1)]
        .clone()
        .sub(points[Math.max(0, i - 1)])
        .normalize()
      if (Math.abs(axis.dot(last)) > 0.98) last = V(0, 1, 0)
      const dx = V().crossVectors(axis, last).normalize()
      last = V().crossVectors(dx, axis).normalize()
      const r = Array.isArray(radius) ? radius[i] : radius,
        k = pos.length / 3
      for (let j = 0; j < n; j++) {
        const a = (j * 2 * PI) / n
        vertex(
          p
            .clone()
            .addScaledVector(dx, cos(a) * r)
            .addScaledVector(last, sin(a) * r),
          col,
          b,
        )
        if (i) {
          let q = k + j,
            l = k + ((j + 1) % n)
          target.push(q - n, q, l, l, l - n, q - n)
        }
      }
    })
  }
  function bob(b, col, key, loc, sx = 1, sy = 1, sz = 1) {
    const [points, faces] = sculpt[key],
      base = pos.length / 3
    for (let i = 0; i < points.length; i += 3) {
      const [x, y, z] = points.slice(i, i + 3)
      const shade = key === 'face' ? 0.85 + 0.15 * sat((y + 10) / 65) : 0.91 + 0.09 * sat(y / 80)
      vertex(loc.clone().add(V(x * sx, y * sy, z * sz).multiplyScalar(0.001)), col, b, shade)
    }
    for (let i = 0; i < faces.length; i += 3)
      idx.push(base + faces[i], base + faces[i + (sx > 0 ? 1 : 2)], base + faces[i + (sx > 0 ? 2 : 1)])
  }
  function finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(skin, 4))
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
    g.setIndex([...idx, ...details])
    g.computeVertexNormals()
    const m = new T.SkinnedMesh(
      g,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.025 }),
    )
    // Group sub-pixel details at the tail of the index buffer. No second
    // copy of the skinned rig is needed for the distant opponent.
    const cameraPos = V(),
      modelPos = V(),
      nearCount = idx.length + details.length,
      farCount = idx.length
    m.onBeforeRender = (_renderer, _scene, camera) => {
      cameraPos.setFromMatrixPosition(camera.matrixWorld)
      modelPos.setFromMatrixPosition(m.matrixWorld)
      g.setDrawRange(0, cameraPos.distanceToSquared(modelPos) > 18 * 18 ? farCount : nearCount)
    }
    m.name = 'Competition kit'
    m.frustumCulled = false
    m.castShadow = true
    m.receiveShadow = true
    bones.forEach((b) => m.add(b))
    m.bind(new T.Skeleton(bones))
    return m
  }
  return { bone, loft, bob, tube, finish }
}
export function createAthlete(index = 0, racket = {}) {
  const i = (index | 0) & 15,
    meta = roster[i],
    H = meta.hand,
    scale = meta.height / 1.855
  const [, , , kit, trim, skin, hair, cut, , W, F] = templates[i]
  const root = new T.Group()
  root.name = meta.name
  const { bone, loft, bob, tube, finish } = bodyBuilder()
  const pelvis = bone('Pelvis', V(0, 0.985, 0)),
    spine = bone('Spine', V(0, 1.237, 0)),
    head = bone('Head', V(0, 1.655, 0))
  const shorts = [0, 1, 4, 7, 10, 12, 14].includes(i) ? 0xe8edf2 : 0x152038
  const chest = W * 0.196,
    waist = W * (F ? 0.132 : 0.147),
    seat = W * (F ? 0.179 : 0.17),
    shoulder = W * 0.206,
    hip = W * (F ? 0.102 : 0.093)
  const limbs = [-1, 1].map((s) => {
    const side = s === 1 ? 'R' : 'L'
    return {
      s,
      thigh: bone('Thigh.' + side, V(hip * s, 0.985, 0)),
      shin: bone('Calf.' + side, V(hip * s, 0.54, 0)),
      foot: bone('Shoe.' + side, V(hip * s, 0.09, 0)),
      arm: bone('UpperArm.' + side, V(shoulder * s, 1.52, 0)),
      forearm: bone('Forearm.' + side, V(shoulder * s, 1.208, 0)),
      hand: bone('Hand.' + side, V(shoulder * s, 0.915, 0)),
    }
  })

  // Competition jersey: shoulders, tapered waist, hem, side panelling, folded collar.
  const cloth = [
    [0.983, seat, 0.121, 0, 0, pelvis, 0.76],
    [1.002, seat + 0.006, 0.124, 0, 0, pelvis],
    [1.039, seat, 0.119, 0, 0, [pelvis, spine, 0.13]],
    [1.118, waist + 0.012, 0.112, 0, 0, [pelvis, spine, 0.48]],
    [1.15, waist, 0.11, 0, 0, [pelvis, spine, 0.65], 0.88],
    [1.169, waist + 0.004, 0.113, 0, 0, [pelvis, spine, 0.75]],
    [1.246, waist + 0.01, 0.113, 0, 0, spine],
    [1.32, chest * 0.88, 0.12, 0, -0.002, spine, 0.94],
    [1.405, chest, 0.131, 0, -0.009],
    [1.49, chest + 0.013, 0.118, 0, -0.004],
    [1.537, chest + 0.011, 0.103],
    [1.57, chest - 0.031, 0.09],
    [1.597, 0.071, 0.077],
  ]
  loft(spine, kit, cloth, 24, (p, a, k) => {
    if (k > 1 && k < 6) p.y += 0.009 * cos(3 * a + k)
    if (k === 8 && F) p.z -= 0.012 * (1 - sin(a))
  })
  loft(
    pelvis,
    trim,
    [
      [0.982, seat + 0.002, 0.123],
      [0.992, seat + 0.005, 0.125],
    ],
    24,
  )
  loft(
    spine,
    tint(skin, 0.88),
    [
      [1.52, 0.078, 0.082],
      [1.594, 0.062, 0.067],
      [1.636, 0.056, 0.06, 0, 0, [spine, head, 0.48]],
      [1.7, 0.059, 0.065, 0, 0, head],
    ],
    16,
  )
  loft(
    spine,
    trim,
    [
      [1.583, 0.095, 0.085],
      [1.6, 0.082, 0.083],
      [1.605, 0.071, 0.078],
    ],
    22,
    (p, a) => {
      p.y -= Math.max(0, -sin(a)) ** 8 * 0.035
    },
  )
  loft(
    pelvis,
    shorts,
    [
      [0.825, seat - 0.035, 0.087],
      [0.865, seat + 0.006, 0.109],
      [0.918, seat + 0.014, 0.126, 0, 0.009],
      [0.975, seat + 0.005, 0.121],
      [1.015, seat - 0.006, 0.115],
    ],
    20,
  )

  // Bob-authored anatomical head plus brows, tapered eyelids and hair.
  const A = head.base,
    faceW = (F ? 0.955 : 1.02) + ((i % 3) - 1) * 0.034,
    faceH = 1 + ((i % 5) - 2) * 0.016
  const P = (x, y, z) => A.clone().add(V(x * faceW, y * faceH, z).multiplyScalar(0.001))
  const hLine = (color, points, width, n = 6) =>
    tube(
      head,
      color,
      points.map((v) => P(...v)),
      Array.isArray(width) ? width.map((r) => r * 0.001) : width * 0.001,
      n,
    )
  bob(head, skin, 'face', A, faceW, faceH)
  bob(head, skin, 'nose', A, (F ? 0.84 : 1) * faceW, faceH, 0.98)
  hLine(
    new T.Color(skin).lerp(new T.Color(0x62252b), 0.6),
    [
      [-22, 24, -83],
      [-8, 25, -87],
      [0, 24, -88],
      [8, 25, -87],
      [22, 24, -83],
    ],
    [1, 3.2, 2.6, 3.2, 1],
  )
  for (const s of [-1, 1]) {
    bob(head, tint(skin, 0.94), 'ear', A, faceW * s, faceH)
    hLine(
      tint(skin, 0.58),
      [
        [s * 11, 75, -74],
        [s * 28, 73, -72],
        [s * 48, 78, -60],
      ],
      [1, 5, 1],
    )
    hLine(
      white,
      [
        [s * 15, 79, -74],
        [s * 28, 80, -71],
        [s * 43, 80, -63],
      ],
      [0.6, 4.4, 0.6],
    )
    hLine(
      0x241c19,
      [
        [s * 28, 76, -74],
        [s * 28, 80, -75],
        [s * 28, 84, -74],
      ],
      [2, 4.7, 2],
    )
    hLine(
      tint(hair, 0.67),
      [
        [s * 14, 80, -75],
        [s * 26, 84, -74],
        [s * 44, 81, -63],
      ],
      [0.5, 1.4, 1],
    )
    hLine(
      hair,
      [
        [s * 12, 94, -81],
        [s * 26, 99, -78],
        [s * 40, 99, -70],
        [s * 53, 95, -59],
      ],
      [1.9, 4.5, 3, 1],
    )
    hLine(
      tint(skin, 0.4),
      [
        [s * 4, 47, -96],
        [s * 10, 48, -94],
        [s * 14, 49, -88],
      ],
      [1, 2.5, 1],
    )
  }
  const vol = [0.65, 0.4, 0.77, 0.1, 1.8, 0.3, 1, 0.52][cut]
  const crown = [
    [0.039, 0.067, 0.046, 0, 0.052],
    [0.071, 0.078, 0.07, 0, 0.036],
    [0.116, 0.081, 0.095, 0, 0.012],
    [0.151, 0.083, 0.093, 0, 0.008],
    [0.179, 0.074, 0.082, 0, 0.003],
    [0.201, 0.058, 0.062, 0, 0],
    [0.211, 0.033, 0.039, 0, 0],
    [0.214, 0.008, 0.01, 0, 0],
  ]
  loft(
    head,
    hair,
    crown.map(([y, w, d, x, z], j) => [
      A.y + y * faceH + vol * 0.014 * sat((j - 2) / 4),
      w * faceW * (1 + vol * 0.056),
      d * (1 + vol * 0.056),
      x,
      z,
      head,
      0.79 + (0.2 * j) / 7,
    ]),
    22,
    (p, a, j) => {
      if (j < 3) p.y += Math.pow(sat(-sin(a)), 0.65) * [0.104, 0.082, 0.045][j] + 0.003 * cos(5 * a)
      if (j > 1) p.x += 0.008 * vol * sin(2 * a + j)
    },
  )
  if (cut === 1 || cut === 2 || cut === 7) {
    const length = cut === 2 ? 1 : cut === 7 ? 0.58 : 0.28
    hLine(
      hair,
      [
        [0, 154, 56],
        [0, 163, 105],
        [0, 173, 133],
        [0, 162, 164],
        [0, 130 - 90 * length, 173],
        [5, 133 - 226 * length, 192],
      ],
      [21, 26, 40, 36, 31, 8],
      12,
    )
    hLine(
      trim,
      [
        [0, 163, 104],
        [0, 167, 115],
      ],
      29,
      12,
    )
  }
  if (cut === 4 || cut === 0 || cut === 6 || cut === 5) {
    for (let j = 0; j < 16; j++) {
      const a = (j * PI) / 8,
        dx = cos(a),
        dz = sin(a),
        l = cut === 4 ? 1 : 0.58
      hLine(
        tint(hair, 0.72 + 0.38 * (j % 2)),
        [
          [70 * dx, 149 + 4 * cos(j), 85 * dz],
          [64 * dx, 179 + vol * 6 + 6 * cos(3 * j), 72 * dz],
          [43 * dx + 9, 201 + vol * 12 + 7 * sin(j * 5), 47 * dz],
          [18 * dx + 12, 209 + vol * 14 + 9 * cos(j * 4), 23 * dz],
        ],
        [9 * l, 21 * l, 24 * l, 8 * l],
        7,
      )
    }
  }
  if (cut === 3 || cut === 5 || cut === 7 || cut === 0) {
    loft(
      head,
      i === 0 ? white : trim,
      [
        [A.y + 0.115, 0.092 * faceW, 0.109, 0, 0.01],
        [A.y + 0.14, 0.092 * faceW, 0.108, 0, 0.01],
      ],
      24,
      (p, a) => (p.y -= 0.012 * sin(a)),
    )
    if (cut === 3 || cut === 7) {
      loft(
        head,
        kit,
        [
          [A.y + 0.125, 0.094, 0.081, 0, -0.084],
          [A.y + 0.13, 0.094, 0.08, 0, -0.084],
        ],
        20,
        (p, a) => (p.y += 0.016 * cos(a) ** 2 + 0.012 * sin(a)),
      )
    }
  }
  if ([0, 3, 8, 14].includes(i))
    for (const s of [-1, 1]) {
      hLine(
        hair,
        [
          [72 * s, 81, 4],
          [67 * s, 54, -13],
          [59 * s, 19, -28],
          [47 * s, 3, -48],
          [24 * s, -10, -72],
          [-7 * s, -12, -80],
        ],
        [5, 7, 10, 12, 13, 13],
        9,
      )
      hLine(
        hair,
        [
          [-3 * s, 36, -86],
          [15 * s, 35, -84],
          [28 * s, 22, -79],
          [32 * s, 0, -71],
        ],
        [3, 5, 4.5, 7.5],
      )
    }
  // The chest insignia is modelled over the cloth, clear of the skin.
  for (let j = 0; j < 3; j++) {
    const x = -0.074 - 0.016 * j,
      z = -0.112 + 0.005 * j - 0.015 * F
    tube(
      spine,
      j === 2 ? white : trim,
      [V(x, 1.427, z - 0.006), V(x - 0.01, 1.45 - 0.006 * j, z + 0.003)],
      [0.004, 0.005],
      5,
    )
  }
  const rLen = 0.519 * (racket.reach || 1),
    rW = 0.141 * (racket.head || 1),
    rH = 0.19 * (racket.head || 1)
  const rCol = racket.color || 0xc8fc57,
    reverseTrim = racket.name?.endsWith('RS')
  for (const { s, thigh, shin, foot, arm, forearm, hand } of limbs) {
    const X = s * hip,
      Y = s * shoulder
    function limb(b, c, x, rings, factor = 1) {
      loft(
        b,
        c,
        rings.map(([y, w, d = w, z = 0, binding = b, shade = 1]) => [
          y,
          w * factor,
          d * factor,
          x,
          z,
          binding,
          shade,
        ]),
        12,
      )
    }
    const sleeve = i % 4 === 1 || i === 15
    const length = F ? 0.785 : 0.708
    // Skin the knee, elbow and sleeve hems across the associated joint pair.
    limb(
      thigh,
      skin,
      X,
      [
        [0.107, 0.033, 0.035, 0, shin],
        [0.163, 0.032, 0.037, 0, shin],
        [0.241, 0.038, 0.05, 0.009, shin],
        [0.331, 0.055, 0.066, 0.015, shin],
        [0.385, 0.058, 0.067, 0.014, shin],
        [0.451, 0.05, 0.052, 0.005, shin],
        [0.5, 0.049, 0.054, -0.003, [shin, thigh, 0.19]],
        [0.54, 0.055, 0.059, -0.006, [shin, thigh, 0.51]],
        [0.584, 0.057, 0.065, 0, [shin, thigh, 0.82]],
        [0.64, 0.069, 0.073],
        [0.722, 0.083, 0.098],
        [length + 0.036, 0.08, 0.098],
        [length + 0.045, 0.056, 0.069],
      ],
      W,
    )
    limb(
      thigh,
      shorts,
      X,
      [
        [length, 0.092, 0.114],
        [length + 0.011, 0.096, 0.118],
        [0.834, 0.098, 0.122],
        [0.916, 0.102, 0.122, 0, [thigh, pelvis, 0.45]],
        [0.972, 0.085, 0.11, 0, pelvis],
      ],
      W,
    )
    limb(
      thigh,
      trim,
      X,
      [
        [length + 0.012, 0.097, 0.119],
        [length + 0.024, 0.098, 0.12],
      ],
      W,
    )
    const socksHeight = i % 3 === 0 ? 0.292 : 0.226,
      sockW = socksHeight > 0.28 ? 0.053 : 0.042
    limb(shin, white, X, [
      [0.055, 0.035, 0.04],
      [0.108, 0.038, 0.045],
      [0.157, 0.035, 0.043],
      [socksHeight, sockW, sockW + 0.013, 0.009],
      [socksHeight + 0.011, sockW + 0.001, sockW + 0.012, 0.009],
    ])
    limb(shin, kit, X, [
      [socksHeight - 0.017, sockW + 0.001, sockW + 0.014, 0.009],
      [socksHeight - 0.007, sockW + 0.001, sockW + 0.014, 0.009],
    ])
    bob(foot, trim, 'sole', V(X, 0, 0), s)
    bob(foot, white, 'upper', V(X, 0, 0), s)
    for (const side of [-1, 1]) {
      const at = (x, y, z) => V(X + side * x, y, z)
      tube(
        foot,
        kit,
        [at(0.05, 0.064, -0.135), at(0.044, 0.046, -0.04), at(0.046, 0.077, 0.003), at(0.04, 0.092, 0.03)],
        [0.001, 0.008, 0.011, 0.003],
      )
    }
    for (let k = 0; k < 4; k++) {
      let z = -0.114 + 0.019 * k,
        y = 0.087 + 0.008 * k
      tube(foot, ink, [V(X - 0.031, y - 0.009, z), V(X, y + 0.003, z), V(X + 0.031, y - 0.009, z)], 0.0035, 5)
    }
    const bulk = W * (F ? 0.87 : 1)
    limb(
      arm,
      skin,
      Y,
      [
        [0.893, 0.029, 0.032, 0, forearm],
        [0.944, 0.028, 0.032, 0, forearm],
        [1.02, 0.034, 0.04, 0, forearm],
        [1.101, 0.046, 0.051, 0, forearm],
        [1.151, 0.044, 0.049, 0, forearm],
        [1.197, 0.038, 0.043, 0, [forearm, arm, 0.36]],
        [1.222, 0.039, 0.047, 0, [forearm, arm, 0.65]],
        [1.267, 0.046, 0.054],
        [1.341, 0.057, 0.064],
        [1.408, 0.054, 0.063],
        [1.479, 0.069, 0.074],
        [1.521, 0.067, 0.07, 0, [arm, spine, 0.14]],
        [1.56, 0.045, 0.05, 0, [arm, spine, 0.38]],
        [1.571, 0.016, 0.028, 0, [arm, spine, 0.53]],
      ],
      bulk,
    )
    if (!sleeve) {
      limb(
        arm,
        kit,
        Y,
        [
          [1.337, 0.066, 0.078],
          [1.386, 0.072, 0.078],
          [1.471, 0.077, 0.086],
          [1.52, 0.076, 0.086, 0, [arm, spine, 0.16]],
          [1.556, 0.064, 0.073, 0, [arm, spine, 0.39]],
          [1.574, 0.034, 0.045, 0, [arm, spine, 0.62]],
          [1.577, 0.018, 0.028, 0, [arm, spine, 0.74]],
        ],
        bulk,
      )
      limb(
        arm,
        trim,
        Y,
        [
          [1.336, 0.067, 0.079],
          [1.349, 0.068, 0.08],
        ],
        bulk,
      )
    }
    limb(forearm, white, Y, [
      [0.936, 0.037, 0.042],
      [0.942, 0.037, 0.043],
      [1.005, 0.039, 0.045],
      [1.009, 0.038, 0.043],
    ])
    limb(forearm, trim, Y, [
      [0.987, 0.04, 0.046],
      [0.997, 0.04, 0.046],
    ])
    // Inlaid kit stripes.
    tube(
      spine,
      trim,
      [V(s * 0.071, 1.595, 0), V(s * 0.14, 1.574, 0), V(s * 0.182, 1.56, 0.015)],
      [0.004, 0.009, 0.004],
    )
    tube(
      spine,
      tint(kit, 0.55),
      [
        V(s * 0.168 * W, 1.463, 0.063),
        V(s * 0.143 * W, 1.385, 0.077),
        V(s * 0.124 * W, 1.323, 0.085),
        V(s * 0.135 * W, 1.25, 0.067),
      ],
      [0.009, 0.02, 0.016, 0.004],
    )
    const v = (x, y, z = 0) => hand.base.clone().add(V(x * s, y, z))
    if (s === H) {
      const grip = (y, w) => [y + hand.base.y, w, w, Y, -0.052]
      const rr = (x, y, z = 0) => v(x, y, z - 0.052)
      loft(
        hand,
        ink,
        [
          grip(-0.119, 0.026),
          grip(-0.109, 0.026),
          grip(-0.105, 0.019),
          grip(0.105, 0.021),
          grip(0.133, 0.014),
        ],
        10,
      )
      loft(hand, rCol, [grip(-0.1, 0.02), grip(0.101, 0.022)], 10)
      // Throat, bumper guard, tilted string bed and crossed strings.
      for (const side of [-1, 1])
        tube(
          hand,
          rCol,
          [
            rr(0, 0.107),
            rr(side * 0.017, 0.176),
            rr(side * rW * 0.38, rLen - rH + 0.008),
            rr(side * rW * 0.81, rLen - rH * 0.585),
          ],
          [0.017, 0.012, 0.014, 0.012],
          8,
        )
      const orbit = (a) => rr(rW * cos(a), rLen + rH * sin(a))
      for (let k = 0; k < 8; k++) {
        const arc = Array.from({ length: 7 }, (_, j) => orbit(((k * 6 + j + (j - 3) * 0.025) * PI) / 24))
        tube(
          hand,
          (k % 4 === 1 || k % 4 === 2) !== !!reverseTrim ? rCol : ink,
          arc,
          0.0128 * (racket.power || 1) ** 0.5,
          9,
        )
      }
      for (let k = -7; k <= 7; k++) {
        const t = k / 7.8,
          u = Math.sqrt(1 - t * t)
        tube(hand, white, [rr(rW * t, rLen - rH * u), rr(rW * t, rLen + rH * u)], 0.00155, 4)
      }
      for (let k = -9; k <= 9; k++) {
        const t = k / 9.7,
          u = Math.sqrt(1 - t * t)
        tube(
          hand,
          k % 3 === 0 ? rCol : white,
          [rr(-rW * u, rLen + rH * t), rr(rW * u, rLen + rH * t)],
          0.00155,
          4,
        )
      }
      tube(hand, skin, [v(0, 0, 0.013), v(0.012, 0, -0.013), v(0.021, 0, -0.039)], [0.028, 0.039, 0.036], 10)
      for (let k = -1.5; k <= 1.5; k++) {
        const y = k * 0.02
        tube(
          hand,
          skin,
          [
            v(0.031, y, -0.035),
            v(0.025, y, -0.067),
            v(0.009, y, -0.08),
            v(-0.018, y, -0.075),
            v(-0.027, y, -0.057),
          ],
          [0.012, 0.011, 0.011, 0.009, 0.006],
        )
      }
      tube(
        hand,
        skin,
        [v(-0.013, 0.018, 0), v(-0.026, 0.028, -0.032), v(-0.028, 0.022, -0.059), v(-0.013, 0.004, -0.074)],
        [0.02, 0.014, 0.011, 0.008],
      )
    } else {
      tube(hand, skin, [v(0, 0), v(0, -0.035), v(0, -0.076)], [0.026, 0.038, 0.034], 10)
      for (let j = 0; j < 4; j++)
        tube(
          hand,
          skin,
          [
            v(0, -0.07, (j - 1.5) * 0.017),
            v(-0.006, -0.107, (j - 1.5) * 0.021),
            v(-0.029, -0.156 + Math.abs(j - 1) * 0.01, (j - 1.5) * 0.026),
          ],
          [0.011, 0.01, 0.005],
        )
      tube(
        hand,
        skin,
        [v(0, -0.019, -0.011), v(-0.011, -0.057, -0.043), v(-0.027, -0.076, -0.062)],
        [0.017, 0.014, 0.008],
      )
    }
  }
  const model = finish()
  root.add(model)
  model.scale.setScalar(scale)
  // Curved back panel carries the athlete's own surname and number.
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = [4, 5, 9, 12].includes(i) ? '#142033' : '#ffffff'
  ctx.font = '900 38px Arial,sans-serif'
  ctx.fillText(meta.name.split(' ')[1].toUpperCase(), 128, 54, 222)
  ctx.font = '900 italic 152px Arial,sans-serif'
  ctx.fillText(String(i + 1).padStart(2, '0'), 124, 155, 202)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const panel = new T.PlaneGeometry(0.253, 0.236, 12, 7),
    attr = panel.attributes.position
  for (let j = 0; j < attr.count; j++) {
    const x = attr.getX(j),
      y = attr.getY(j)
    attr.setZ(
      j,
      0.126 * Math.sqrt(1 - (x / (chest + y * 0.18)) ** 2) +
        0.005 -
        (F ? 0.011 : 0) * (1 - Math.abs(y) * 7) -
        Math.max(0, y - 0.05) * 0.24,
    )
  }
  panel.computeVertexNormals()
  const nameplate = new T.Mesh(
    panel,
    new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false }),
  )
  nameplate.position.y = 1.401 - spine.base.y
  spine.add(nameplate)

  // Analytic two-link IK. Pole vectors keep elbows and knees on their
  // anatomical side. Solve the shoulder and hip anchors before the extremities.
  function chain(a, b, end, origin, target, pole, L, M) {
    const direction = target.clone().sub(origin),
      D = Math.max(0.001, direction.length())
    direction.multiplyScalar(1 / D)
    const d = Math.max(Math.abs(L - M) + 0.003, Math.min(L + M - 0.001, D))
    const along = (d * d + L * L - M * M) / (2 * d)
    const height = Math.sqrt(Math.max(0, L * L - along * along))
    pole.addScaledVector(direction, -pole.dot(direction)).normalize()
    const middle = origin
      .clone()
      .addScaledVector(direction, along + ((D - d) * L) / (L + M))
      .addScaledVector(pole, height)
    function link(bone, from, to, len) {
      const dir = to.clone().sub(from)
      bone.position.copy(from)
      bone.scale.y = dir.length() / len
      bone.quaternion.setFromUnitVectors(down, dir.normalize())
    }
    link(a, origin, middle, L)
    link(b, middle, target, M)
    end.position.copy(target)
  }
  function offset(b, x, y, z) {
    return V(x, y, z).applyQuaternion(b.quaternion).add(b.position)
  }
  const racketBone = limbs[H > 0 ? 1 : 0].hand
  const sweetSpot = new T.Object3D()
  sweetSpot.name = 'Sweet spot'
  sweetSpot.position.set(0, rLen, -0.052)
  racketBone.add(sweetSpot)
  let gait = 0,
    prevVx = 0,
    prevVz = 0,
    celebrate = 0,
    slump = 0
  function update(state = {}, dt = 1 / 60) {
    const {
      time = 0,
      vx = 0,
      vz = 0,
      shot = 'flat',
      phase = null,
      contact,
      dive: fall = 0,
      serving = false,
      emotion = '',
      stamina = 1,
    } = state
    const dive = sin(PI * sat(fall))
    const t = time + i * 0.41,
      step = Math.min(0.08, dt || 1 / 60)
    const sprint = Math.hypot(vx, vz),
      moving = sat(sprint / 2.2),
      effort = sat(sprint / 6)
    const tired = 1 - sat(stamina)
    const accel = 1 - Math.exp(-step * 17)
    prevVx += (vx - prevVx) * accel
    prevVz += (vz - prevVz) * accel
    celebrate += ((emotion === 'win' ? 1 : 0) - celebrate) * accel * 0.67
    slump += ((emotion === 'lose' ? 1 : 0) - slump) * accel * 0.67

    const hz = 1.15 + 1.17 * effort
    gait = (gait + step * hz * moving) % 1
    const swing = sin(2 * PI * gait),
      bounce = sin(4 * PI * gait - 0.35),
      idle = sin(4.9 * t)
    const q = phase === null || phase === undefined ? 1 : Math.min(1, Math.max(-1, phase))
    const atk = 1 - blend((Math.abs(q) - 0.4) / 0.6),
      hit = 1 - blend(Math.abs(q) / 0.54)
    const wind = blend(-q / 0.49) * atk,
      follow = blend(q / 0.48) * atk
    const C = contact
      ? V(contact.x, contact.y, contact.z).multiplyScalar(1 / scale)
      : V(0.76 * H, 1.09, -0.55)
    const fore = C.x * H > -0.1,
      side = fall > 0 && Math.abs(vx) > 0.4 && atk < 0.1 ? Math.sign(vx) : fore ? H : -H
    const high = ['serve', 'smash', 'bounce'].includes(shot),
      short = ['volley', 'block', 'drop'].includes(shot),
      slice = shot === 'slice'
    const low = sat((1.17 - C.y) / 0.96) * hit,
      reach = sat((Math.abs(C.x) - 0.82) * 1.48) * hit
    const leaping = sat((C.y - 2.32) * 1.65) * hit
    const lean = sat(Math.abs(C.x) / 1.4) * hit
    const extension = sat((Math.abs(C.z) - 0.66) * 1.54) * hit
    const tilt =
      -(0.15 + 0.23 * effort + 0.035 * tired + 0.4 * low + 0.29 * dive + 0.3 * extension + 0.18 * slump) +
      0.29 * leaping +
      0.1 * celebrate
    const twist =
      H * (fore ? -0.89 : 1.15) * wind + H * (fore ? 0.86 : -0.82) * follow - H * (fore ? 0.06 : -0.99) * hit
    const yaw = twist + 0.1 * swing * moving - 0.032 * prevVx + 0.075 * H * (1 - atk)
    const bank = -0.041 * prevVx - side * (0.16 * lean + 0.19 * reach + 0.48 * dive)
    const splitStep = Math.pow(Math.max(0, sin(3.2 * t)), 10) * (1 - moving) * (1 - atk)
    const hop = 0.036 * splitStep + 0.18 * leaping + 0.06 * celebrate * (0.5 + 0.5 * sin(12 * t))
    const lift = 0.014 * idle * (1 - moving) + 0.04 * bounce * moving
    const squat = 0.16 * low + 0.048 * wind + 0.069 * reach + 0.335 * dive
    pelvis.position.set(
      0.02 * swing * moving + 0.13 * side * reach + 0.3 * side * dive,
      0.892 + lift + hop - squat + 0.045 * (slump + celebrate),
      0.059 + 0.037 * wind - 0.054 * hit - 0.235 * extension,
    )
    pelvis.quaternion.copy(rad(tilt * 0.32, -0.12 * swing * moving + twist * 0.37, bank * 0.35))
    spine.position.copy(offset(pelvis, 0, 0.252, 0))
    spine.quaternion.copy(rad(tilt, yaw, bank))
    head.position.copy(offset(spine, 0, 0.418, -0.021))
    head.quaternion.copy(
      rad(
        -0.045 - 0.43 * low + 0.28 * leaping - 0.42 * slump + 0.16 * celebrate,
        yaw * 0.19 - 0.5 * side * hit - 0.026 * prevVx,
        bank * 0.4,
      ),
    )

    for (const { s, thigh, shin, foot, arm, forearm, hand } of limbs) {
      const anchor = offset(pelvis, s * hip, 0, 0),
        g = (gait + (s < 0 ? 0.5 : 0)) % 1
      const support = 0.46 - 0.2 * effort,
        air = sat((g - support) / (1 - support))
      const timeOffset = (g < support ? support * 0.5 - g : support * (blend(air) - 0.5)) / hz
      const strideX = prevVx * timeOffset,
        strideZ = prevVz * timeOffset
      const footLift = (0.07 + 0.16 * effort) * Math.sin(PI * air) ** 2 * moving
      const plant = s * (0.229 - 0.082 * moving + 0.038 * splitStep)
      const lead = side * s
      const destination = V(
        plant + strideX + s * 0.18 * reach + side * (lead > 0 ? 0.48 : -0.31) * dive,
        0.09 + footLift + hop + 0.175 * dive * (lead < 0 ? 1 : 0),
        strideZ - s * H * (0.072 + 0.104 * atk) * (1 - moving) - 0.095 * hit,
      )
      // Keep heels planted while changing direction, then roll off the toe.
      destination.y = Math.max(0.09, destination.y)
      chain(thigh, shin, foot, anchor, destination, V(0.31 * s + 0.13 * prevVx, 0, -1), 0.445, 0.45)
      foot.quaternion.copy(rad(-footLift * 2.8, -s * 0.19 - 0.078 * prevVx + 0.15 * twist, 0))

      const shoulderPos = offset(spine, s * shoulder, 0.283, 0)
      if (s !== H) {
        const free = offset(
          spine,
          s * (0.21 + 0.07 * moving),
          0.074 + 0.15 * moving * s * swing,
          -0.405 + 0.16 * swing * s * moving,
        )
        if (serving && (q <= 0 || phase == null))
          free.set((-0.33 * H) / scale, 1.04 / scale + 0.095, -0.45 / scale)
        const prep = high ? V(-H * 0.24, 1.84, -0.37) : V(-H * 0.06, 1.34, -0.55)
        free.lerp(prep, wind).lerp(V(-side * 0.69, 1.19 + 0.17 * high - 0.65 * dive, 0.14), hit * 0.91)
        free.lerp(V(-H * 0.44, 1.07, 0.11), follow)
        free.lerp(V(s * 0.43, 1.92 + 0.08 * sin(12 * t), -0.13), celebrate)
        free.lerp(V(s * 0.22, 0.865, -0.15), slump)
        const offsetFromShoulder = free.sub(shoulderPos).clampLength(0.15, 0.611)
        const wrist = offsetFromShoulder.add(shoulderPos)
        chain(arm, forearm, hand, shoulderPos, wrist, V(0.57 * s, -1, 0.76), 0.312, 0.293)
        hand.quaternion.copy(forearm.quaternion)
        if (serving && (q <= 0 || phase == null)) hand.quaternion.slerp(rad(0, 0, 0), 1 - atk)
        continue
      }

      // Blend the preparation and recovery in wrist space. At impact solve the
      // grip backwards from the *actual* ball centre and the racket's face angle.
      const into = C.clone().sub(shoulderPos)
      const sideAxis = V(side * (high ? 0.24 : 1), high ? 1 : slice ? -0.12 : 0.06, -0.22).normalize()
      const stick = sideAxis.lerp(into.clone().normalize(), sat((into.length() - 0.52) * 1.86)).normalize()
      if (!fore && Math.abs(C.x) < 0.4) stick.lerp(V(-H, 0.12, -0.12), 0.23).normalize()
      const torsoReady = offset(
        spine,
        s * (0.145 + 0.087 * moving),
        0.01 + 0.038 * idle - 0.084 * moving * swing,
        -0.397 + 0.091 * moving * swing,
      )
      const wrist = torsoReady.lerp(V(H * 0.59, 1.52 + 0.09 * sin(12 * t), -0.19), celebrate)
      wrist.lerp(V(H * 0.31, 0.91, -0.17), slump)
      const readyAxis = V(H * (0.24 + 0.42 * moving), 0.72 - 0.55 * moving, -0.74)
        .normalize()
        .lerp(up, celebrate)
        .lerp(V(H * 0.4, -1, -0.2), slump)
        .normalize()
      if (serving && (q <= 0 || phase == null)) wrist.set(H * 0.39, 1.08, -0.24)
      const rear = high
        ? V(H * 0.41, 1.65, 0.17)
        : short
          ? V(side * 0.42, 1.28, -0.11)
          : V(side * (fore ? 0.57 : 0.46), slice ? 1.44 : 1.12, fore ? 0.13 : -0.08)
      const after = high
        ? V(-H * 0.18, 1.06, -0.47)
        : V(side * (short ? 0.22 : -0.34), slice ? 1.03 : 1.52, -0.37)
      wrist.lerp(rear, wind).lerp(after, follow)
      readyAxis.lerp(high ? V(H * 0.14, -0.56, 0.87) : V(side * 0.75, 0.38, 0.67), wind)
      readyAxis.lerp(high ? V(-H * 0.53, -0.71, -0.62) : V(-side * 0.79, slice ? -0.27 : 0.43, -0.4), follow)
      const axis = readyAxis.lerp(stick, hit).normalize()
      const normal = V(
        -0.18 * side * hit,
        shot === 'slice' ? 0.28 : shot === 'topspin' ? -0.21 : 0.043,
        1,
      ).normalize()
      const lateral = V().crossVectors(axis, normal).normalize()
      if (lateral.lengthSq() < 1e-8) lateral.set(1, 0, 0)
      const face = V().crossVectors(lateral, axis).normalize()
      hand.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(lateral, axis, face))
      const grip = C.clone().sub(sweetSpot.position.clone().applyQuaternion(hand.quaternion))
      wrist.lerp(grip, hit)
      const diff = wrist.sub(shoulderPos)
      // Shoulder protraction gives a final few centimetres of reach.
      if (diff.length() > 0.602) {
        const extra = diff.clone().setLength(Math.min(0.115, diff.length() - 0.602))
        shoulderPos.add(extra)
        diff.sub(extra)
      }
      diff.clampLength(0.122, 0.626 + 0.082 * hit).add(shoulderPos)
      chain(arm, forearm, hand, shoulderPos, diff, V(0.7 * s, -1, 0.79), 0.312, 0.293)
    }
  }
  update()
  return {
    root,
    update,
    sweetSpot,
    dispose() {
      model.geometry.dispose()
      model.material.dispose()
      model.skeleton.dispose()
      map.dispose()
      panel.dispose()
      nameplate.material.dispose()
      root.removeFromParent()
    },
  }
}
