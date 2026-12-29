import {
  modes,
  buffs,
  skills,
  ballTypes,
  rackets,
  tours,
  rounds,
  keys,
  defaults,
  mergeStats,
  newStats,
  freshCareer,
  clamp,
} from './rules.js'
import { venues } from './stadium.js'
import { roster } from './athletes.js'
import { Display, cameras, reviewViews } from './display.js'
import { Match, shotNames } from './match.js'
import { profile as db } from './engine.js'
import { AudioFX } from './audio.js'

const $ = (s) => document.getElementById(s)
const num = (x) => String(x).padStart(2, '0')
const paths = {
  gear: 'M9.6 3.8 10.2 2h3.6l.6 1.8 2.8 1.6 1.8-.3 2 3.3-1.3 1.5v3.9l1.3 1.6-2 3.3-1.8-.3-2.8 1.6-.6 2h-3.6l-.6-2-2.8-1.6-1.8.3-2-3.3 1.3-1.6V9.9L3 8.4l2-3.3 1.8.3z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  left: 'M14.8 5.5 8.3 12l6.5 6.5',
  right: 'M9 5.5l6.5 6.5L9 18.5',
  down: 'M5 9l7 7 7-7',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  mute: 'M3 9v6h4l5 4V5L7 9z M16 9l6 6m0-6-6 6',
  volume: 'M2 9v6h4l6 5V4L6 9z M16 8a6 6 0 0 1 0 8 M19 4a11 11 0 0 1 0 16',
  tune: 'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h6m4 0h8M6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M9 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  play: 'M6.5 4.5V20l13-8z',
  pause: 'M6 5h3v14H6z M15 5h3v14h-3z',
  close: 'M6 6l12 12M6 18 18 6',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1',
  camera: 'M3 7h5l1-3h6l1 3h5v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  frame: 'M5 5v14l11-7z M19 5v14',
  backframe: 'M19 5v14L8 12z M5 5v14',
}
const ic = (k) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.9" fill="' +
  (['play', 'pause'].includes(k) ? 'currentColor' : 'none') +
  '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>'
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = ic(el.dataset.icon)))
const D = db?.data || {}
const cfg = (D.config = { ...defaults, ...D.config, bindings: { ...keys, ...D.config?.bindings } })
const career = (D.career ??= freshCareer()),
  total = (D.total ??= newStats())
D.cup ??= 0
D.athletes ??= {}
D.history ??= []
D.best ??= {}
const engineAtLoad = cfg.renderer
let toastTimer
function toast(str) {
  $('toast').textContent = str
  $('toast').className = 'visible'
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').className = ''), 2200)
}
let saveTimer
function save(now = false) {
  clearTimeout(saveTimer)
  const write = () => db?.save(D).catch(() => toast('Save unavailable · progress stays in this tab'))
  if (now) write()
  else saveTimer = setTimeout(write, 180)
}
window.addEventListener('pagehide', () => save(true))
const audio = new AudioFX()
const mode = () => modes.find((m) => m[0] === cfg.mode)
const levels = ['Rookie', 'Club', 'Pro', 'Elite']
const qualities = ['Low', 'Medium', 'High', 'Ultra']
const keyLabel = (a) =>
  (cfg.bindings[a] || a).replace('Key', '').replace('ShiftLeft', 'Shift').replace('Arrow', '')
const key = (a) => '<kbd>' + keyLabel(a) + '</kbd>'
const btn = (a, label, primary = false) =>
  '<button data-go="' + a + '" class="' + (primary ? 'primary' : '') + '">' + label + '</button>'
const tile = (label, value) => '<div class="tile"><small>' + label + '</small><b>' + value + '</b></div>'
const meter = (n, color) =>
  '<div class="meter"><i style="width:' +
  clamp(n * 100, 0, 100) +
  '%;' +
  (color ? 'background:' + color : '') +
  '"></i></div>'
const col = (items, n = 2) =>
  '<div class="grid ' + (n === 3 ? 'three' : '') + '">' + items.join('') + '</div>'
const row = (l, r) => '<div class="keys"><span>' + l + '</span><b>' + r + '</b></div>'
const field = (label, id, arr, value = cfg[id]) =>
  '<label class="field">' +
  label +
  '<select data-field="' +
  id +
  '">' +
  arr
    .map((opt, i) => {
      const [x, t] = Array.isArray(opt) ? opt : [i, opt.name || opt]
      return '<option value="' + x + '" ' + (value === x ? 'selected' : '') + '>' + t + '</option>'
    })
    .join('') +
  '</select></label>'
const range = (label, id, min, max, step) =>
  '<label class="field"><span>' +
  label +
  '<output>' +
  cfg[id] +
  '</output></span><input type="range" min="' +
  min +
  '" max="' +
  max +
  '" step="' +
  step +
  '" data-field="' +
  id +
  '" value="' +
  cfg[id] +
  '"></label>'
const check = (label, id) =>
  '<label class="toggle"><input type="checkbox" data-field="' +
  id +
  '" ' +
  (cfg[id] ? 'checked' : '') +
  '>' +
  label +
  '</label>'
const tabs = (arr, active) =>
  '<div class="tabs">' +
  arr
    .map(
      ([id, label]) =>
        '<button data-go="' + id + '" class="' + (id === active ? 'on' : '') + '">' + label + '</button>',
    )
    .join('') +
  '</div>'
let g,
  display,
  paused = false,
  dialog = '',
  film = null,
  bind = null,
  locked = false,
  stash = 0,
  oldVolume = 0.66,
  results,
  recording
let statsIndex = -1,
  hoverPanel = '',
  buttons = {},
  pad = {},
  startTick = 0
const careerIndex = () => career.titles % 5
function actualConfig() {
  const c = { ...cfg, training: career.skills.slice() },
    cup = c.mode === 'cup',
    pro = c.mode === 'career'
  if (cup || pro) {
    const tier = pro ? careerIndex() : 0,
      round = pro ? career.round : D.cup
    c.venue = cup ? [1, 2, 11][round] : [0, 3, 4, 6, 1, 8, 5, 9, 2, 7, 10, 4, 0, 2, 11][tier * 3 + round]
    c.level = cup ? 1 + round : Math.min(3, tier * 0.49 + 0.5 * round)
    c.ai = (c.player + 1 + ((tier * 3 + round) % 15)) % 16
    c.arcade = 0
    c.round = round
    c.tier = tier
    if (pro) {
      c.racket = Math.min(c.racket, 3 + career.wins * 2)
      c.ball = Math.min(c.ball, 2 + career.wins)
    }
  }
  if (c.mode === 'ten') c.arcade = 0
  return c
}
function homeUI() {
  const c = actualConfig(),
    i = modes.indexOf(mode())
  $('counter').textContent = num(i + 1) + ' / ' + modes.length
  $('modeName').textContent = mode()[1]
  $('modeDesc').textContent =
    c.mode === 'cup'
      ? rounds[D.cup] + ' against ' + roster[c.ai].name + '. Win three matches to take the title.'
      : c.mode === 'career'
        ? tours[c.tier] + ' · ' + rounds[c.round] + ' against ' + roster[c.ai].name + '.'
        : mode()[2]
  $('startText').textContent = ['practice', 'trick', 'split', 'speed', 'moving', 'defend'].includes(cfg.mode)
    ? 'Start session'
    : 'Play match'
  $('homeFoot').innerHTML =
    '<span>' +
    ic('pin') +
    venues[c.venue].name +
    '</span><i class="sep"></i><span>' +
    ic('person') +
    roster[c.player].name +
    '</span>'
  const mute = document.querySelector('[data-go="mute"]')
  mute.innerHTML = ic(c.volume ? 'volume' : 'mute')
  mute.setAttribute('aria-label', c.volume ? 'Mute sound' : 'Enable sound')
  audio.set(c.volume, c.voice)
}
function modal(id, title, body, actions = '', small = false) {
  dialog = id
  bind = null
  $('sheet').hidden = false
  $('panel').className = small ? 'small' : ''
  $('panel').innerHTML =
    '<div class="head between"><h2>' +
    title +
    '</h2><button class="icon" aria-label="Close" data-go="close">' +
    ic('close') +
    '</button></div><div class="body">' +
    body +
    '</div>' +
    (actions ? '<div class="bottom actions">' + actions + '</div>' : '')
}
function hide() {
  $('sheet').hidden = true
  dialog = ''
  bind = null
  homeUI()
  save()
}
function setup() {
  const m = cfg.mode,
    lab = m === 'practice',
    cup = m === 'cup',
    pro = m === 'career',
    tour = pro || cup
  const duel = ['rally', 'doubles', 'multi', 'cup', 'career'].includes(m),
    opponent = duel || lab || m === 'defend' || m === 'ten'
  const c = actualConfig()
  const tourBox = tour
    ? '<div class="tile"><span class="label">' +
      (pro ? tours[c.tier] : 'World tournament') +
      ' · ' +
      rounds[c.round] +
      '</span><b>vs ' +
      roster[c.ai].name +
      '</b><p>' +
      venues[c.venue].name +
      ' · ' +
      levels[Math.round(c.level)] +
      '</p></div><br>'
    : ''
  const options = [field('Game mode', 'mode', modes), field('Your athlete', 'player', roster)]
  if (!tour) options.push(field('Venue', 'venue', venues))
  if (opponent && !tour)
    options.push(
      field(
        'Opponent',
        'ai',
        roster.map((a) => a.name + ' · ' + a.style),
      ),
      field('Difficulty', 'level', levels),
    )
  if (duel)
    options.push(
      field(
        'Points per set',
        'target',
        [75, 100, 150, 250, 350].map((n) => [n, String(n)]),
      ),
      field('Match length', 'sets', [
        [1, 'One set'],
        [2, 'Best of three'],
        [3, 'Best of five'],
      ]),
    )
  if (!tour && m !== 'ten') options.push(field('Power-up · ' + keyLabel('buff'), 'arcade', buffs))
  if (lab)
    options.push(
      field('AI behavior', 'opponent', [
        ['none', 'No opponent'],
        ['feed', 'Feed serves'],
        ['rally', 'Rally'],
      ]),
      field(
        'Court surface',
        'surface',
        ['auto', 'hard', 'clay', 'grass', 'synthetic', 'wood', 'rubber', 'ice'].map((s) => [
          s,
          s === 'auto' ? 'Venue default' : s[0].toUpperCase() + s.slice(1),
        ]),
      ),
      range('Net height (m)', 'net', 0.4, 1.6, 0.05),
      range('Court width (m)', 'width', 8, 14, 0.2),
      range('Crosswind (m/s²)', 'wind', -3, 3, 0.1),
      range('Bounce multiplier', 'bounce', 0.45, 1.38, 0.01),
      range('Ball mass (kg)', 'mass', 0.25, 0.6, 0.01),
      range('Racket power', 'force', 0.6, 1.5, 0.05),
    )
  let extra = ''
  if (lab)
    extra =
      '<h3>Target pins</h3><div class="actions" style="flex-wrap:wrap">' +
      Array.from(
        { length: 10 },
        (_, i) =>
          '<button style="padding:0;min-width:2.8em;min-height:2.8em" class="' +
          (cfg.layout.includes(i) ? 'selected' : '') +
          '" data-go="layout-' +
          i +
          '">' +
          (i + 1) +
          '</button>',
      ).join('') +
      '</div>'
  if (pro)
    extra =
      '<h3>Career loadout</h3><p>' +
      rackets[c.racket].name +
      ' · ' +
      ballTypes[c.ball].name +
      ' · ' +
      career.cash +
      ' credits</p><p>Each win opens more equipment. Locked selections use your latest unlock.</p>'
  modal(
    'setup',
    'Match setup',
    tourBox +
      col(options) +
      extra +
      '<h3>Assistance</h3>' +
      col([check('Assisted timing & movement', 'assist'), check('Trajectory preview', 'preview')]),
    btn('locker', 'Locker') + btn('start', ic('play') + ' Start', true),
  )
}
function locker(which = 'locker') {
  const a = roster[cfg.player],
    r = rackets[cfg.racket],
    b = ballTypes[cfg.ball]
  const percent = (n) => Math.round(n * 100) + '%'
  const chart = (items) =>
    items
      .map(
        ([k, n]) => '<div style="margin-top:1rem">' + row(k, percent(n)) + meter((n - 0.5) / 1.1) + '</div>',
      )
      .join('')
  const top = tabs(
    [
      ['locker', 'Athlete'],
      ['gear', 'Equipment'],
      ['training', 'Career'],
    ],
    which,
  )
  let body
  if (which === 'locker')
    body =
      field(
        'Play as',
        'player',
        roster.map((v) => v.name + ' · ' + v.style),
      ) +
      '<h3><i class="swatch" style="background:' +
      a.color +
      '"></i> ' +
      a.name +
      '</h3><p>' +
      a.style +
      '  ·  ' +
      (a.hand > 0 ? 'Right' : 'Left') +
      ' handed  ·  ' +
      a.height.toFixed(2) +
      ' m</p>' +
      col([
        chart([
          ['Speed', a.speed],
          ['Power', a.power],
        ]),
        chart([
          ['Accuracy', a.control],
          ['Spin', a.spin],
        ]),
      ])
  if (which === 'gear')
    body =
      col([
        field('Racket', 'racket', rackets) +
          chart([
            ['Reach', r.reach],
            ['Head size', r.head],
            ['Power', r.power],
            ['Swing speed', r.speed],
            ['Spin', r.spin],
          ]),
        field('Ball', 'ball', ballTypes) +
          chart([
            ['Mass · ' + b.mass + ' kg', b.mass / 0.4],
            ['Bounce', b.bounce],
            ['Friction', b.friction],
            ['Spin', b.spin],
          ]),
      ]) +
      '<p>Percentages compare equipment to the Circuit 01 and Tour Hybrid. All gear is available in exhibition.</p>'
  if (which === 'training') {
    const t = careerIndex(),
      count = Math.min(20, 4 + career.wins * 2)
    body =
      col(
        [
          tile('Tour rank', '#' + Math.max(1, 100 - career.wins * 7)),
          tile('Credits', career.cash),
          tile('Championships', career.titles),
        ],
        3,
      ) +
      '<h3>' +
      tours[t] +
      ' · ' +
      rounds[career.round] +
      '</h3><p>Season ' +
      career.season +
      ' · ' +
      career.wins +
      ' career wins · ' +
      count +
      ' rackets · ' +
      Math.min(15, 3 + career.wins) +
      ' balls. Spend 100 credits per level for a 2.5% boost in career matches.</p>' +
      col(
        skills.map(
          (s, i) =>
            '<button class="card" ' +
            (career.cash < 100 || career.skills[i] >= 4 ? 'disabled' : '') +
            ' data-go="train-' +
            i +
            '">' +
            s +
            '<small>Level ' +
            career.skills[i] +
            ' / 4</small>' +
            meter(career.skills[i] / 4) +
            '</button>',
        ),
        3,
      )
    if (career.current)
      body +=
        '<h3>This season</h3>' +
        row(
          career.current.won + ' wins · ' + career.current.lost + ' losses',
          career.current.pins + ' pins · ' + career.current.earnings + ' credits',
        )
    if (career.seasons)
      body += career.seasons
        .map((item, i) =>
          row(
            'Season ' + (i + 1),
            item.won + ' W / ' + item.lost + ' L · ' + item.pins + ' pins · ' + item.earnings + ' credits',
          ),
        )
        .join('')
    const rivals = Object.entries(career.rivals)
    if (rivals.length)
      body +=
        '<h3>Head to head</h3>' +
        rivals.map(([id, [w, l]]) => row(roster[id].name, w + ' W · ' + l + ' L')).join('')
  }
  modal(which, 'Locker', top + body, btn('setup', 'Match setup') + btn('close', 'Done', true))
}
function records(history = false) {
  const a = statsIndex < 0 ? total : D.athletes[statsIndex] || newStats()
  const pct = (n, t) => (t ? Math.round((100 * n) / t) + '%' : '–')
  let body = tabs(
    [
      ['records', 'Statistics'],
      ['history', 'History'],
    ],
    history ? 'history' : 'records',
  )
  if (history)
    body += D.history.length
      ? D.history
          .slice()
          .reverse()
          .map((v) => row(v.date + ' · ' + v.title, v.summary))
          .join('')
      : '<p>Complete a match to start your history.</p>'
  else
    body +=
      field(
        'Profile',
        'statsIndex',
        [[-1, 'All athletes'], ...roster.map((v, i) => [i, v.name])],
        statsIndex,
      ) +
      '<br>' +
      col(
        [
          tile('Matches', a.matches),
          tile('Wins / losses', a.wins + ' / ' + a.losses),
          tile('Sets won', a.sets),
          tile('Pins down', a.pins),
          tile('Strikes', a.strikes),
          tile('Spares', a.spares),
          tile('Splits', a.splits),
          tile('Legal serves', pct(a.goodServes, a.serves)),
          tile('Legal shots', pct(a.goodShots, a.shots)),
          tile('Longest rally', a.longest),
          tile('Fastest shot', a.fastest + ' km/h'),
          tile('Returns', a.returns),
          tile('Faults', a.errors),
          tile('Titles', a.titles),
          tile('Best ten frames', a.bowling),
        ],
        3,
      ) +
      (statsIndex < 0
        ? Object.entries(D.best)
            .map(([m, v]) => row(modes.find((x) => x[0] === m)[1] + ' best', v))
            .join('')
        : '')
  modal(history ? 'history' : 'records', 'Records', body, btn('close', 'Done', true))
}
function settings(controls = false) {
  const top = tabs(
    [
      ['settings', 'Game'],
      ['bindings', 'Key bindings'],
    ],
    controls ? 'bindings' : 'settings',
  )
  const body = controls
    ? '<p>Select an action, then press a new key. Escape cancels.</p>' +
      col(
        Object.keys(cfg.bindings).map(
          (a) =>
            '<button class="row" data-go="bind-' +
            a +
            '"><span style="text-transform:capitalize">' +
            (shotNames[a] || a) +
            '</span>' +
            key(a) +
            '</button>',
        ),
      )
    : col([
        field('Graphics', 'quality', qualities),
        field('Renderer', 'renderer', [
          ['webgl', 'WebGL 2'],
          ['webgpu', 'WebGPU · auto fallback'],
        ]),
        field('Camera', 'cam', cameras),
        range('Sound volume', 'volume', 0, 1, 0.05),
        check('Local voice announcements', 'voice'),
        check('Adaptive resolution', 'adaptive'),
        check('Crowd', 'crowd'),
        check('Auto highlights', 'autoReplay'),
        check('Fast pin reset', 'fast'),
        check('Assisted timing & movement', 'assist'),
        check('Trajectory preview', 'preview'),
      ]) +
      '<p>Changing renderer reloads the menu. Medium is tuned for laptops. Low reduces the render resolution. High and Ultra add dynamic shadows and more stadium detail. Voice calls need a local English voice.</p>'
  modal(
    controls ? 'bindings' : 'settings',
    'Settings',
    top + body,
    (controls ? btn('defaultKeys', 'Reset keys') : '') + btn('close', 'Done', true),
  )
}
function help() {
  modal(
    'help',
    'How to play',
    '<h3>1 &nbsp; Send the ball through the rack</h3><p>Move the mouse left or right to place the lime target. Aim between the head pin and either neighbor. Hold left click to build power, then release to serve. Use the number keys to pick a pin, with 0 for pin ten. Arrow keys fine-tune aim. Hold Alt while aiming to target the open court.</p><h3>2 &nbsp; Protect your pins</h3><p>Move with ' +
      ['up', 'left', 'down', 'right'].map(key).join(' ') +
      ' and sprint with ' +
      key('sprint') +
      '. Reach the white landing ring and hold your shot as the ball approaches. Assisted play makes short positioning corrections. Use ' +
      key('dive') +
      ' to dive for wide shots.</p><h3>3 &nbsp; Win the set</h3><p>Each pin scores 10. Clear the rack in one scoring shot for a 50-point bonus, two for 25, or more for 15. A net, out, double hit, missed return or entry into the wooden deck costs five. Serves alternate. The default match is best of three sets to 150.</p><h3>Choose a shot</h3>' +
      col(
        Object.entries(shotNames)
          .filter(([a]) => a !== 'serve')
          .map(([a, title]) =>
            row(title + (a === 'flat' ? ' · left click' : a === 'slice' ? ' · right click' : ''), key(a)),
          ),
      ) +
      '<p>Change spin direction with the mouse wheel. Bank shots light up the side rails. Use a bounce smash after a bounce. In advanced play, release just before contact and use [ or ] to tilt the racket. Unassisted positioning requires footwork.</p><h3>Match controls</h3>' +
      col([
        row('Camera', key('camera')),
        row('Scoreboard', key('scores')),
        row('Power-up', key('buff')),
        row('Last replay', key('replay')),
        row('Pause', 'Esc'),
        row('Spin direction', 'Wheel'),
      ]) +
      '<h3>Gamepad</h3><p>Left stick moves, right stick aims. A serves or returns, B slices, X smashes, Y lobs. Use LB for topspin, RB for sidespin, LT for a dive and RT for sprint. Start pauses. Use the keyboard or mouse for menus.</p><h3>Arcade and tours</h3><p>In Match setup choose an optional power-up. Each activation lasts six seconds with a 16-second cooldown. In doubles you control the near baseline player and an AI teammate covers the net. Career and tournament rounds advance after a win. Losing restarts the current bracket.</p>',
    btn('close', 'Got it', true),
  )
}
function gameOver(winner) {
  const m = g.mode,
    c = g.c,
    won = winner === 0,
    draw = winner === 2
  const rank = m === 'cup' || m === 'career',
    league = m === 'career'
  let title = draw ? 'Draw' : won ? 'Victory' : 'Defeat',
    next = 'Play again',
    details = ''
  if (!g.duel && m !== 'ten') {
    const n = g.scores[0]
    title =
      m === 'defend'
        ? 'Rack cleared'
        : m === 'speed'
          ? 'Time up'
          : m === 'trick' && won
            ? 'All tricks cleared'
            : 'Session complete'
    D.best[m] = Math.max(D.best[m] || 0, n)
    details = 'Best score  ·  ' + D.best[m]
  }
  if (rank) {
    const one = league ? career.round : D.cup,
      champ = one === 2 && won
    if (champ) {
      g.stats.titles++
      title = 'Champion!'
      audio.play('strike')
    }
    if (league) {
      const credits = (won ? 150 : 50) + c.tier * 25 + (champ ? 250 : 0)
      career.current ??= { won: 0, lost: 0, earnings: 0, pins: 0 }
      career.current[won ? 'won' : 'lost']++
      career.current.earnings += credits
      career.current.pins += g.stats.pins
      career.cash += credits
      career.earnings += credits
      career.played++
      career.round = won ? (one + 1) % 3 : 0
      const duel = (career.rivals[c.ai] ??= [0, 0])
      duel[won ? 0 : 1]++
      if (won) career.wins++
      if (champ) {
        career.titles++
        if (c.tier === 4) {
          ;(career.seasons ??= []).push(career.current)
          career.current = null
          career.season++
          title = 'Grand champion!'
        }
      }
      details = tours[c.tier] + ' · ' + rounds[one] + ' · +' + credits + ' credits'
    } else {
      D.cup = won ? (one + 1) % 3 : 0
      details = 'World tournament · ' + rounds[one]
    }
    next = champ ? 'Next tournament' : won ? 'Next round' : 'New bracket'
  }
  const lines = g.setLog.length
    ? g.setLog.map((v) => v.join('–')).join('   /   ')
    : m === 'ten'
      ? g.scores.join(' – ')
      : String(g.scores[0])
  D.history.push({
    date: new Date().toLocaleDateString(),
    title:
      (league ? tours[c.tier] : mode()[1]) +
      (rank ? ' · ' + rounds[c.round] : '') +
      (g.duel || m === 'ten' ? ' vs ' + g.names[1] : ''),
    summary: title + ' · ' + lines,
  })
  mergeStats(total, g.stats)
  mergeStats((D.athletes[c.player] ??= newStats()), g.stats)
  save(true)
  results = {
    title,
    body:
      '<p class="acid">' +
      details +
      '</p><h3>' +
      mode()[1] +
      ' &nbsp; ' +
      lines +
      '</h3>' +
      (m === 'ten' ? framesHTML() : '') +
      col(
        [
          tile('Pins down', g.stats.pins),
          tile('Best rally', g.stats.longest),
          tile('Top speed', g.stats.fastest + ' km/h'),
        ],
        3,
      ),
    next,
  }
  audio.play(won ? 'win' : 'lose')
  audio.say(title)
  showResults()
}
function showResults() {
  paused = true
  modal(
    'results',
    results.title,
    results.body,
    btn('exit', 'Main menu') + btn('replay', 'Replay') + btn('start', results.next, true),
  )
}
function report(event, arg, speed) {
  if (event === 'sound') audio.play(arg, speed)
  if (event === 'caption') toast(arg)
  if (event === 'settle' && arg !== -1) display.spark()
  if (event === 'review') {
    display.clipEnd(arg.side)
    audio.say(arg.label)
    if (cfg.autoReplay && g.highlights && !cfg.fast && !['defend', 'speed', 'practice'].includes(g.mode))
      g.auto = true
  }
  if (event === 'ready' && g) {
    display.history = []
    g.auto = false
  }
  if (event === 'over') gameOver(arg)
}
function start() {
  if (locked) return
  if (cfg.renderer !== engineAtLoad && db) {
    save(true)
    location.reload()
    return
  }
  locked = true
  paused = true
  hide()
  $('loading').textContent = 'Preparing the court…'
  $('loading').hidden = false
  audio.unlock()
  buttons = {}
  pad = {}
  stash = 0
  results = null
  requestAnimationFrame(() =>
    requestAnimationFrame(async () => {
      try {
        g = null
        if (!display) {
          display = new Display($('court'))
          if (display.renderer.isWebGPURenderer) await display.renderer.init()
          if (cfg.renderer === 'webgpu' && !display.renderer.backend?.isWebGPUBackend)
            toast('Using WebGL 2 on this device')
        }
        g = new Match(actualConfig(), report)
        $('court').hidden = false
        display.init(g)
        $('home').hidden = true
        $('hud').hidden = false
        $('scorecard').hidden = true
        paused = false
        startTick = performance.now()
        last = startTick
        toast((g.c.round != null ? rounds[g.c.round] + ' · ' : '') + venues[g.c.venue].name)
        audio.play('intro')
        audio.say('Welcome to ' + venues[g.c.venue].name)
        refresh(true)
      } catch (e) {
        console.error(e)
        if (cfg.renderer === 'webgpu' && db) {
          cfg.renderer = 'webgl'
          await db.save(D)
          location.reload()
          return
        }
        exit()
        modal(
          'error',
          'Could not start',
          '<p>Chrome needs WebGL 2 and hardware acceleration. Reload and try again.</p><p id="errorText"></p>',
          btn('close', 'Close', true),
        )
        $('errorText').textContent = e.message
      } finally {
        locked = false
        $('loading').hidden = true
      }
    }),
  )
}
function exit() {
  if (g?.mode === 'practice' && g.state !== 'over') {
    mergeStats(total, g.stats)
    mergeStats((D.athletes[g.c.player] ??= newStats()), g.stats)
  }
  paused = true
  hide()
  display?.clear()
  g = null
  buttons = {}
  $('court').hidden = $('hud').hidden = $('replay').hidden = true
  $('home').hidden = false
}
function pause() {
  if (!g || film || g.state === 'over') return
  buttons = {}
  g.held = g.pending = null
  paused = true
  $('scorecard').hidden = true
  modal(
    'pause',
    'Paused',
    '<p>' +
      mode()[1] +
      ' · ' +
      venues[g.c.venue].name +
      '</p><div class="list actions" style="display:grid">' +
      btn('resume', 'Resume', true) +
      btn('help', 'How to play') +
      (display.clip.length ? btn('replay', 'Last rally') : '') +
      btn('restart', 'Restart match') +
      btn('exit', 'Main menu') +
      '</div>',
    '',
    true,
  )
}
function close() {
  if (bind) {
    bind = null
    settings(true)
    return
  }
  if (dialog === 'results') {
    exit()
    return
  }
  if (cfg.renderer !== engineAtLoad && db) {
    clearTimeout(saveTimer)
    db.save(D)
      .then(() => location.reload())
      .catch(() => toast('Could not save renderer'))
    return
  }
  if (g && dialog === 'help') {
    pause()
    return
  }
  hide()
  if (g) paused = false
}
function framesHTML() {
  return g.frames
    .map(
      (b, i) =>
        '<div>' +
        g.names[i] +
        '<div class="frames">' +
        Array.from({ length: 10 }, (_, j) => {
          const f = b.lines[j]
          return (
            '<div><small>' +
            (j + 1) +
            '</small><br>' +
            (f?.symbols || '·') +
            '<b>' +
            (f?.score ?? '–') +
            '</b></div>'
          )
        }).join('') +
        '</div></div>',
    )
    .join('')
}
function scorecard() {
  return (
    '<h3>' +
    mode()[1] +
    '</h3>' +
    (g.mode === 'ten'
      ? framesHTML()
      : col(g.names.map((n, i) => tile(n, g.scores[i] + ' pts · ' + g.sets[i] + ' sets')))) +
    '<p>' +
    venues[g.c.venue].name +
    ' · ' +
    g.surface +
    ' · ' +
    g.wind +
    ' m/s² wind</p>' +
    col([
      row('Longest rally', g.stats.longest),
      row('Player speed record', g.stats.fastest + ' km/h'),
      row('Returns', g.stats.returns),
      row('Pins', g.stats.pins),
    ])
  )
}
const pinsHTML = (s) =>
  '<div class="pins">' +
  [[6, 7, 8, 9], [3, 4, 5], [1, 2], [0]]
    .map(
      (row) =>
        '<span>' +
        row.map((n) => '<i class="' + (g.ph.pins[s][n].active ? '' : 'off') + '"></i>').join('') +
        '</span>',
    )
    .join('') +
  '</div>'
let lastHUD = -10
function html(id, s) {
  const e = $(id)
  if (e.cache !== s) {
    e.cache = s
    e.innerHTML = s
  }
}
function refresh(force = false) {
  if (!g) return
  const [x, y] = display.project(g.aim.x, 0.46, g.aim.z)
  $('aim').style.left = x + 'px'
  $('aim').style.top = y + 'px'
  $('aim').hidden = !display.target.visible
  if (!force && g.time >= lastHUD && g.time - lastHUD < 0.062) return
  lastHUD = g.time
  const s = g.state,
    m = g.mode,
    p = g.players[0]
  const board = g.names
    .map(
      (n, i) =>
        '<div class="boardrow"><b>' +
        (g.server === i ? '• ' : '') +
        n +
        '</b>' +
        pinsHTML(i) +
        '<span class="muted">' +
        (g.duel ? g.sets[i] : '') +
        '</span><b>' +
        g.scores[i] +
        '</b></div>',
    )
    .join('')
  html('board', board)
  const radar = $('radar')
  radar.hidden = !display.target.visible || g.defend
  if (!radar.hidden) {
    const radius = g.moving ? 4.18 : 1.75
    const px = (x) => 50 + (x / radius) * 50,
      py = (z) => 29 + (z + 13.03) * 31
    const nearDeck = g.aim.z <= -10.55
    html(
      'rack',
      g
        .standing(1)
        .map(
          (pin) =>
            '<i style="left:' +
            px(pin.position.x) +
            '%;top:' +
            py(pin.position.z) +
            '%">' +
            (pin.index + 1) +
            '</i>',
        )
        .join(''),
    )
    $('cross').style.left = clamp(px(g.aim.x), 3, 97) + '%'
    $('cross').style.top = clamp(py(g.aim.z), 25, 96) + '%'
    radar.firstChild.textContent = nearDeck ? 'Target rack' : 'Short shot'
  }
  const turn = g.turn + 1
  const obj = {
    ten: 'Frame ' + g.frames[g.server].frame + ' / 10',
    speed: Math.ceil(g.timer) + ' s',
    defend: 'Round ' + turn,
    moving: 'Shot ' + turn + ' / 10',
    trick: 'Use ' + shotNames[g.call] + ' · ' + turn + ' / 12',
    split: 'Split ' + turn + ' / 6',
    practice: 'Practice · ' + g.surface,
  }
  html(
    'objective',
    obj[m] ||
      (g.c.round !== undefined ? rounds[g.c.round] + ' · ' : '') +
        'Set ' +
        (1 + g.sets[0] + g.sets[1]) +
        ' · First to ' +
        g.c.target,
  )
  html(
    'playerPanel',
    '<div class="between"><b>' + p.racket.name + '</b><small>Stamina</small></div>' + meter(p.stamina),
  )
  const label = shotNames[s === 'live' && !g.nextHit && g.lastShot ? g.lastShot : g.selection] || 'Serve',
    buff = g.c.arcade
  html(
    'shotPanel',
    '<div class="between"><b>' +
      label +
      (g.spin > 0 ? ' ↗' : ' ↖') +
      '</b><small>' +
      (s === 'live' ? g.speed + ' km/h' : g.ball.name) +
      '</small></div>' +
      meter((g.charge - 0.55) / 0.69, '#69d7ff') +
      (buff
        ? '<small>' +
          keyLabel('buff') +
          ' · ' +
          buffs[buff] +
          ' ' +
          (g.activeBuff ? 'active' : g.cool > g.time ? Math.ceil(g.cool - g.time) + 's' : 'ready') +
          '</small>'
        : ''),
  )
  let hint = ''
  if (s === 'ready' && !g.server)
    hint = 'Aim with mouse &nbsp; · &nbsp; Hold & release <b class="acid">left click</b> to serve'
  if (s === 'ready' && g.server) hint = g.players[0].hidden ? 'Opponent serving' : 'Get ready to return'
  if (s === 'live' && g.nextHit)
    hint =
      g.held || g.pending || p.swing?.chosen
        ? '<b class="acid">Swing ready</b>'
        : 'Move to white ring &nbsp; · &nbsp; Hold left click'
  if (g.c.arcade && g.time < g.buffUntil)
    hint = buffs[g.activeBuff] + '  ·  ' + Math.ceil(g.buffUntil - g.time) + 's'
  if (!g.c.assist && s === 'ready')
    hint = 'Racket tilt ' + g.tilt.toFixed(2) + ' &nbsp; · &nbsp; [ / ] adjust'
  html('hint', hint)
  html(
    'message',
    s === 'review' ? '<strong>' + g.review.label + '</strong><span>' + g.review.detail + '</span>' : '',
  )
  if (!$('scorecard').hidden) html('scorecard', scorecard())
}
function showFilm(auto = false) {
  if (!display.clip.length) {
    toast('Finish a rally to unlock replay')
    return
  }
  const from = dialog
  hide()
  buttons = {}
  $('replay').hidden = false
  $('hud').hidden = true
  paused = true
  const max = display.clip.length - 1
  film = { t: auto ? Math.max(0, max - 78) : 0, speed: auto ? 0.65 : 0.5, running: true, auto, from, max }
  $('seek').max = max
  display.view = auto && g.review.side != null ? 0 : 1
  filmUI()
}
function filmUI() {
  $('viewName').textContent = reviewViews[display.view]
  $('playRate').textContent = film.speed + '×'
  document.querySelector('[data-go=toggleFilm]').innerHTML = ic(film.running ? 'pause' : 'play')
  document.querySelector('[data-go=trace]').classList.toggle('selected', display.showPath)
  $('record').hidden = !window.MediaRecorder || !$('court').captureStream
}
function closeFilm() {
  if (recording) recording.stop()
  const from = film.from
  film = null
  $('replay').hidden = true
  $('hud').hidden = false
  if (from === 'results') showResults()
  else if (from === 'pause') pause()
  else {
    paused = false
    last = performance.now()
  }
}
function download(blob, name) {
  if (!blob) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 20000)
}
function record() {
  if (recording) {
    recording.stop()
    return
  }
  try {
    const stream = $('court').captureStream(30),
      parts = []
    recording = new MediaRecorder(stream, { mimeType: 'video/webm' })
    recording.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data)
    }
    recording.onstop = () => {
      download(new Blob(parts, { type: 'video/webm' }), 'Strike-Court.webm')
      stream.getTracks().forEach((t) => t.stop())
      $('record').textContent = 'Record'
      recording = null
    }
    recording.start()
    $('record').textContent = 'Stop'
    film.t = 0
    film.running = true
    film.auto = false
    filmUI()
  } catch {
    toast('WebM recording unavailable')
    recording = null
  }
}
function stepFilm(dir) {
  film.auto = false
  film.running = false
  film.t = clamp(Math.round(film.t) + dir, 0, film.max)
  filmUI()
}
function toggleFilm() {
  film.auto = false
  if (film.t >= film.max) film.t = 0
  film.running = !film.running
  filmUI()
}
const handlers = {
  start,
  restart: start,
  exit,
  home: hide,
  close,
  resume: close,
  pause,
  setup,
  help,
  mute() {
    if (cfg.volume) {
      oldVolume = cfg.volume
      cfg.volume = 0
    } else cfg.volume = oldVolume
    homeUI()
    save()
  },
  prev() {
    changeMode(-1)
  },
  next() {
    changeMode(1)
  },
  modes() {
    modal(
      'modes',
      'Game modes',
      col(
        modes.map(
          ([m, name, d], i) =>
            '<button class="card ' +
            (cfg.mode === m ? 'selected' : '') +
            '" data-go="mode-' +
            m +
            '"><strong>' +
            num(i + 1) +
            ' &nbsp; ' +
            name +
            '</strong><small>' +
            d +
            '</small></button>',
        ),
      ),
    )
  },
  locker: () => locker(),
  gear: () => locker('gear'),
  training: () => locker('training'),
  records: () => records(),
  history: () => records(true),
  settings: () => settings(),
  bindings: () => settings(true),
  defaultKeys() {
    cfg.bindings = { ...keys }
    settings(true)
    save()
  },
  replay: () => showFilm(),
  closeFilm,
  toggleFilm,
  record,
  frame: () => stepFilm(1),
  backframe: () => stepFilm(-1),
  snap() {
    display.update(0, Math.round(film.t))
    $('court').toBlob((blob) => download(blob, 'Strike-Court.png'))
  },
  view() {
    film.auto = false
    display.view = (display.view + 1) % 4
    if (display.view === 3) toast('Drag to orbit · Scroll to zoom')
    filmUI()
  },
  trace() {
    display.showPath = !display.showPath
    filmUI()
  },
  speed() {
    film.auto = false
    const speeds = [0.25, 0.5, 0.65, 1, 1.5]
    film.speed = speeds[(speeds.indexOf(film.speed) + 1) % speeds.length]
    filmUI()
  },
}
function changeMode(d) {
  cfg.mode = modes[(modes.indexOf(mode()) + d + modes.length) % modes.length][0]
  homeUI()
  save()
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('button[data-go]')
  if (!el) {
    if (e.target === $('sheet') && !['pause', 'results'].includes(dialog)) close()
    return
  }
  if (locked) return
  audio.unlock()
  audio.play('click')
  const code = el.dataset.go,
    [a, b] = code.split('-')
  el.blur()
  if (handlers[code]) handlers[code]()
  else if (a === 'mode') {
    cfg.mode = b
    hide()
  } else if (a === 'layout') {
    if (cfg.layout.includes(+b)) {
      if (cfg.layout.length > 1) cfg.layout = cfg.layout.filter((n) => n !== +b)
    } else cfg.layout.push(+b)
    el.classList.toggle('selected', cfg.layout.includes(+b))
    save()
  } else if (a === 'train' && career.cash >= 100 && career.skills[b] < 4) {
    career.skills[b]++
    career.cash -= 100
    save()
    locker('training')
  } else if (a === 'bind') {
    bind = b
    el.innerHTML = 'Press a key…'
  }
})
document.addEventListener('input', (e) => {
  const t = e.target,
    k = t.dataset.field
  if (t.id === 'seek') {
    film.t = +t.value
    stepFilm(0)
    return
  }
  if (!k) return
  if (k === 'renderer' && !db) {
    toast('Saving is required to switch renderer')
    t.value = cfg.renderer
    return
  }
  if (k === 'statsIndex') {
    statsIndex = +t.value
    records()
    return
  }
  cfg[k] = t.type === 'checkbox' ? t.checked : typeof cfg[k] === 'number' ? Number(t.value) : t.value
  if (t.type === 'range') t.parentElement.querySelector('output').textContent = t.value
  if (cfg.ai === cfg.player) cfg[k === 'ai' ? 'player' : 'ai'] = (cfg.ai + 1) % roster.length
  if (dialog === 'setup' && ['mode', 'player', 'ai'].includes(k)) setup()
  if (dialog === 'gear' || dialog === 'locker') locker(dialog)
  save()
  homeUI()
})
const isActive = () => g && !paused && !film && g.state !== 'over'
function command(a, on) {
  if (!isActive()) return
  buttons[a] = on
  if (a === 'scores') {
    $('scorecard').hidden = !on
    if (on) html('scorecard', scorecard())
    return
  }
  if (Object.hasOwn(shotNames, a)) {
    if (on) g.press(a)
    else g.release(a)
    return
  }
  if (!on) return
  if (a === 'camera') {
    display.cameraMode = (display.cameraMode + 1) % cameras.length
    toast(cameras[display.cameraMode])
  }
  if (a === 'buff') g.bonus()
  if (a === 'replay') showFilm()
}
window.addEventListener('keydown', (e) => {
  const k = e.code
  if (bind) {
    e.preventDefault()
    if (k === 'Escape') {
      settings(true)
      return
    }
    if (/^(Digit|Arrow|Alt|Meta|Control|Bracket)/.test(k)) {
      toast('Reserved for aiming or system shortcuts')
      return
    }
    const old = Object.keys(cfg.bindings).find((a) => cfg.bindings[a] === k)
    if (old) cfg.bindings[old] = cfg.bindings[bind]
    cfg.bindings[bind] = k
    save()
    settings(true)
    return
  }
  if (e.ctrlKey || e.metaKey || locked) return
  if (film) {
    if (['Escape', 'Space', 'ArrowLeft', 'ArrowRight'].includes(k)) {
      e.preventDefault()
      if (k === 'Escape') closeFilm()
      else if (k === 'Space') toggleFilm()
      else stepFilm(k === 'ArrowLeft' ? -1 : 1)
    }
    return
  }
  if (k === 'Escape' && !e.repeat) {
    if (dialog) close()
    else if (g) pause()
    return
  }
  if (dialog) return
  if (!g) {
    if (k === 'ArrowLeft' || k === 'ArrowRight') changeMode(k === 'ArrowLeft' ? -1 : 1)
    if (k === 'Enter' && !e.repeat && !e.target.closest('button')) start()
    return
  }
  if (!isActive()) return
  const a = Object.keys(cfg.bindings).find((id) => cfg.bindings[id] === k)
  if (a) {
    e.preventDefault()
    if (!e.repeat) command(a, true)
    return
  }
  if (k.startsWith('Digit')) {
    const id = (+k.slice(-1) + 9) % 10,
      p = g.ph.pins[1][id]
    if (!p.active) {
      toast('Pin ' + (id + 1) + ' is down')
      return
    }
    g.aim = { x: p.position.x, z: p.position.z }
    toast('Target · Pin ' + (id + 1))
  } else if (k.startsWith('Arrow')) {
    e.preventDefault()
    buttons[k] = true
  } else if (k.startsWith('Bracket')) g.tilt = clamp(g.tilt + (k === 'BracketLeft' ? -0.08 : 0.08), -0.9, 0.9)
})
window.addEventListener('keyup', (e) => {
  const a = Object.keys(cfg.bindings).find((id) => cfg.bindings[id] === e.code)
  if (a) command(a, false)
  buttons[e.code] = false
})
window.addEventListener('blur', () => {
  if (isActive()) pause()
})
const canvas = $('court')
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
let drag = null
canvas.addEventListener('pointermove', (e) => {
  if (film && drag && display.view === 3) {
    display.orbit.a -= (e.clientX - drag[0]) * 0.008
    display.orbit.h = clamp(display.orbit.h + (e.clientY - drag[1]) * 0.006, 0.05, 1.45)
    drag = [e.clientX, e.clientY]
    return
  }
  if (!isActive() || performance.now() - startTick < 160) return
  const x = (e.clientX / innerWidth) * 2 - 1,
    y = e.clientY / innerHeight
  if (e.altKey) {
    g.aim.x = (x * g.width) / 2
    g.aim.z = -clamp(12 - y * 11, 0.84, 12.88)
  } else {
    g.aim.x = x * (g.moving ? 4 : 1.85)
    g.aim.z = clamp(-12.94 + y * 2.12, -13.06, -10.84)
  }
})
canvas.addEventListener('pointerdown', (e) => {
  if (film) {
    drag = [e.clientX, e.clientY]
    return
  }
  if (!isActive()) return
  e.preventDefault()
  canvas.setPointerCapture(e.pointerId)
  if (e.button === 0 || e.button === 2) command(e.button === 2 ? 'slice' : 'flat', true)
})
window.addEventListener('pointerup', (e) => {
  drag = null
  if (e.button === 0 || e.button === 2) command(e.button === 2 ? 'slice' : 'flat', false)
})
canvas.addEventListener('wheel', (e) => {
  if (film) {
    display.orbit.r = clamp(display.orbit.r + e.deltaY * 0.015, 2, 15)
    return
  }
  if (isActive()) {
    g.spin = e.deltaY > 0 ? -1 : 1
    toast(g.spin > 0 ? 'Spin right' : 'Spin left')
  }
})
window.addEventListener('resize', () => {
  if (g && display) {
    display.resize()
    display.update(0, film ? Math.round(film.t) : null)
  }
})
function controls(dt) {
  const p = navigator.getGamepads?.()?.[0],
    axis = (i) => (p && Math.abs(p.axes[i]) > 0.15 ? p.axes[i] : 0)
  if (p) {
    for (const [i, a] of [
      'flat',
      'slice',
      'smash',
      'lob',
      'topspin',
      'curve',
      'dive',
      'sprint',
      'camera',
      'pause',
    ].entries()) {
      const active = p.buttons[i]?.pressed
      if (active !== pad[i]) {
        pad[i] = active
        if (a === 'pause' && active) {
          if (dialog === 'pause') close()
          else if (!paused) pause()
        } else command(a, active)
      }
    }
  }
  if (!isActive()) return
  const held = (k) => (buttons[k] ? 1 : 0)
  g.aim.x = clamp(
    g.aim.x + (held('ArrowRight') - held('ArrowLeft') + axis(2)) * dt * 2,
    -g.width * 0.5,
    g.width * 0.5,
  )
  g.aim.z = clamp(g.aim.z + (held('ArrowDown') - held('ArrowUp') + axis(3)) * dt * 3.4, -13.14, -0.92)
  return {
    x: held('right') - held('left') + axis(0),
    z: held('down') - held('up') + axis(1),
    sprint: buttons.sprint,
  }
}
let last = performance.now(),
  sum = 0,
  n = 0
function tick(now) {
  requestAnimationFrame(tick)
  const seconds = (now - last) / 1000,
    dt = Math.min(0.1, seconds)
  last = now
  if (!g || locked) return
  if (film) {
    if (film.running) {
      film.t += dt * 30 * film.speed
      if (film.t >= film.max) {
        film.t = film.max
        film.running = false
        if (recording) recording.stop()
        if (film.auto) {
          closeFilm()
          return
        }
        filmUI()
      }
    }
    $('seek').value = Math.round(film.t)
    display.update(dt, Math.round(film.t))
    return
  }
  const input = controls(dt)
  if (!input) return
  stash += dt * (g.activeBuff === 4 ? 0.48 : g.c.assist && g.nextHit && g.nextHit.position.z > 2 ? 0.83 : 1)
  while (stash >= 1 / 120 && !paused) {
    stash -= 1 / 120
    g.advance(1 / 120, input)
    display.sample()
  }
  display.update(dt)
  refresh()
  if (g.auto && g.elapsed >= 0.68 && g.state === 'review') {
    g.auto = false
    showFilm(true)
  }
  if (g.c.adaptive && now - startTick > 1250) {
    sum += seconds
    n++
    if (n >= 40) {
      const fps = n / sum,
        scale = clamp(display.scale + (fps < 29 ? -0.1 : fps > 53 ? 0.05 : 0), 0.66, 1)
      if (display.scale !== scale) {
        display.scale = scale
        display.resize()
      }
      n = sum = 0
    }
  }
}
homeUI()
$('loading').hidden = true
if (!db) toast('Saving unavailable · session only')
requestAnimationFrame(tick)
