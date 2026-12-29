export const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
export const modes = [
  ['rally', 'Rally Bowling', 'Break their rack. Defend yours. First to two sets wins.'],
  ['ten', 'Traditional Strike', 'Take turns serving for a perfect 300 over ten frames.'],
  ['doubles', 'Doubles', 'Team up with an AI partner on a wider court.'],
  ['defend', 'Pin Defender', 'Return a rising tide of serves. Keep at least one pin standing.'],
  ['trick', 'Trick Shot Arena', 'Beat six trick shots in twelve attempts. Follow each shot call.'],
  ['speed', 'Speed Strike', 'Score as many pins as you can in sixty seconds.'],
  ['split', 'Split Master', 'Six tricky splits. One ball to convert each one.'],
  ['moving', 'Moving Pins', 'Lead the sliding target. Ten deliveries to set your record.'],
  ['multi', 'Multi-Ball Madness', 'Two live balls. Defend your end and attack theirs.'],
  ['cup', 'Tournament', 'Survive three knockout rounds to lift the world trophy.'],
  ['career', 'Career', 'Rise from the local tour to a grand championship.'],
  ['practice', 'Practice Lab', 'Set the conditions, pick your pins and experiment freely.'],
]
export const tours = [
  'Local series',
  'Regional championship',
  'Pro invitational',
  'International open',
  'Grand championship',
]
export const rounds = ['Quarterfinal', 'Semifinal', 'Final']
export const buffs = [
  'Off',
  'Power shot',
  'Curve shot',
  'Super spin',
  'Slow motion',
  'Extended reach',
  'Quick recovery',
  'Double ball',
  'Pin shield',
  'Heavy strike',
  'Super volley',
  'Precision assist',
  'Energy boost',
]
export const skills = [
  'Footwork',
  'Agility',
  'Stamina',
  'Power',
  'Accuracy',
  'Serve',
  'Spin',
  'Reach',
  'Recovery',
]
export const ballTypes = [
  ['Tour Hybrid', '#ddff27', 0.4, 1, 1, 1],
  ['Swift Lite', '#fff174', 0.26, 1.05, 0.9, 0.88],
  ['Hammer', '#ff8048', 0.5, 0.85, 1, 1],
  ['Sky High', '#70fbea', 0.32, 1.32, 1, 0.95],
  ['Skimmer', '#ffb846', 0.44, 0.55, 1.1, 1],
  ['Cyclone', '#bbff5c', 0.37, 0.94, 1, 1.52],
  ['Glaze', '#8cdcff', 0.39, 0.94, 0.55, 0.96],
  ['Grip Pro', '#ffadcc', 0.4, 1.02, 1.6, 1.16],
  ['Trainer', '#fffdd3', 0.34, 0.86, 1.06, 0.75],
  ['Pure Line', '#ffffff', 0.42, 0.93, 0.93, 0.6],
  ['Thunder X', '#ffa155', 0.62, 0.9, 1.16, 1.09],
  ['Vector', '#f1ff63', 0.35, 1.08, 1.13, 1.15],
  ['Hot Wire', '#ff5561', 0.29, 0.72, 0.82, 1.35],
  ['Glacier', '#a9d6ff', 0.48, 0.68, 0.5, 0.69],
  ['Comet', '#e3adff', 0.36, 1.21, 1.24, 1.4],
].map(([name, color, mass, bounce, friction, spin]) => ({ name, color, mass, bounce, friction, spin }))
export const rackets = [
  ['Circuit', '#dbff38', 1, 1, 1, 1, 1],
  ['Aero', '#7ee9ff', 0.98, 0.93, 0.9, 1.1, 1.2],
  ['Rebar', '#ff604c', 1.02, 1.02, 1.17, 0.9, 0.83],
  ['Sight', '#fffbea', 1, 1.14, 0.95, 0.86, 1.02],
  ['Swerve', '#41ff9e', 0.95, 0.97, 0.94, 1.35, 1.04],
  ['Atlas', '#ffa0d1', 1, 1.21, 0.94, 1, 0.9],
  ['Extend', '#ffbd59', 1.16, 0.94, 0.98, 0.99, 0.88],
  ['Titan Forge', '#ff763a', 1.05, 0.98, 1.22, 0.87, 0.78],
  ['Carbon', '#89a3b6', 1.04, 0.98, 1.02, 1.04, 1.09],
  ['Rally', '#93f8cb', 0.97, 1.07, 0.96, 1.1, 1.1],
].flatMap(([name, color, reach, head, power, spin, speed], i) => [
  { name: name + ' 01', color, reach, head, power, spin, speed },
  {
    name: name + ' RS',
    color: ['#f5adfc', '#ffcb64', '#9c94ff', '#00eeff', '#ff778c'][i % 5],
    reach: reach * 0.98,
    head: head * 0.98,
    power: power * 1.04,
    spin: spin * 1.05,
    speed: speed * 0.97,
  },
])
export const keys = {
  up: 'KeyW',
  left: 'KeyA',
  down: 'KeyS',
  right: 'KeyD',
  sprint: 'ShiftLeft',
  flat: 'KeyZ',
  smash: 'Space',
  topspin: 'KeyQ',
  curve: 'KeyE',
  lob: 'KeyR',
  volley: 'KeyF',
  slice: 'KeyX',
  drive: 'KeyV',
  drop: 'KeyG',
  pass: 'KeyT',
  bank: 'KeyB',
  bounce: 'KeyH',
  block: 'KeyJ',
  dive: 'KeyL',
  camera: 'KeyC',
  scores: 'Tab',
  buff: 'KeyU',
  replay: 'KeyP',
}
export const defaults = {
  mode: 'rally',
  player: 0,
  ai: 1,
  venue: 0,
  level: 1,
  target: 150,
  sets: 2,
  racket: 0,
  ball: 0,
  quality: 1,
  renderer: 'webgl',
  crowd: true,
  adaptive: true,
  assist: true,
  preview: true,
  volume: 0.66,
  voice: false,
  autoReplay: true,
  fast: false,
  arcade: 0,
  bindings: { ...keys },
  surface: 'auto',
  wind: 0,
  net: 0.93,
  width: 10.8,
  bounce: 1,
  mass: 0.4,
  force: 1,
  opponent: 'none',
  layout: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  angle: 0,
  cam: 0,
}
export const freshCareer = () => ({
  wins: 0,
  earnings: 0,
  cash: 0,
  points: 0,
  round: 0,
  titles: 0,
  skills: skills.map(() => 0),
  rivals: {},
  played: 0,
  season: 1,
})
export const newStats = () => ({
  matches: 0,
  wins: 0,
  losses: 0,
  sets: 0,
  pins: 0,
  strikes: 0,
  spares: 0,
  splits: 0,
  serves: 0,
  goodServes: 0,
  shots: 0,
  goodShots: 0,
  longest: 0,
  fastest: 0,
  returns: 0,
  errors: 0,
  titles: 0,
  bowling: 0,
})
export function mergeStats(total, delta) {
  for (const k in delta)
    total[k] = ['longest', 'fastest', 'bowling'].includes(k)
      ? Math.max(total[k] || 0, delta[k])
      : (total[k] || 0) + delta[k]
  return total
}
export function award(pins, left, shots) {
  const clear = pins > 0 && !left,
    bonus = clear ? (shots === 1 ? 50 : shots === 2 ? 25 : 15) : 0
  return {
    points: pins * 10 + bonus,
    bonus,
    label: !pins
      ? 'No pins'
      : clear
        ? shots === 1
          ? 'Strike!'
          : shots === 2
            ? 'Spare!'
            : 'Rack cleared'
        : pins === 1
          ? '1 pin'
          : pins + ' pins',
  }
}
export class TenFrames {
  constructor() {
    this.frames = [[]]
    this.done = false
  }
  get frame() {
    return this.frames.length
  }
  roll(n) {
    if (this.done) throw Error('Game complete')
    const f = this.frames.at(-1),
      i = this.frame,
      last = f.at(-1)
    const fresh =
      !f.length || (i === 10 && (last === 10 || (f.length === 2 && f[0] + f[1] === 10 && f[0] !== 10)))
    if (n < 0 || n > (fresh ? 10 : 10 - last) || !Number.isInteger(n)) throw Error('Invalid pin count')
    f.push(n)
    const strike = fresh && n === 10,
      spare = !fresh && n + last === 10
    const complete =
      i === 10 ? f.length === 3 || (f.length === 2 && f[0] + f[1] < 10) : strike || f.length === 2
    if (complete) {
      if (i < 10) this.frames.push([])
      else this.done = true
    }
    return { strike, spare, complete, reset: complete || strike || spare }
  }
  get lines() {
    const all = this.frames.flat()
    let pos = 0,
      total = 0
    return this.frames.map((f, i) => {
      let score = null
      const n = i === 9 ? f.length : f[0] === 10 || f[0] + f[1] === 10 ? 3 : 2
      if (i === 9 ? this.done : pos + n <= all.length) {
        total += all.slice(pos, pos + n).reduce((a, b) => a + b, 0)
        score = total
      }
      pos += f.length
      return {
        score,
        symbols: f
          .map((v, j) =>
            j && f[j - 1] !== 10 && (j === 1 || f[0] === 10) && f[j - 1] + v === 10
              ? '/'
              : v === 10
                ? 'X'
                : v || '–',
          )
          .join(' '),
      }
    })
  }
  get total() {
    return this.lines.reduce((s, f) => f.score ?? s, 0)
  }
}
export function openSave() {
  return new Promise((resolve) => {
    let req
    try {
      req = indexedDB.open('strike-court-v1', 1)
    } catch {
      return resolve(null)
    }
    req.onupgradeneeded = () => req.result.createObjectStore('profile')
    req.onerror = () => resolve(null)
    req.onsuccess = () => {
      const db = req.result
      const r = db.transaction('profile').objectStore('profile').get('local')
      r.onsuccess = () =>
        resolve({
          data: r.result || {},
          save: (data) =>
            new Promise((ok, no) => {
              const tx = db.transaction('profile', 'readwrite')
              tx.oncomplete = ok
              tx.onabort = () => no(tx.error)
              tx.objectStore('profile').put(data, 'local')
            }),
        })
      r.onerror = () => resolve(null)
    }
  })
}
