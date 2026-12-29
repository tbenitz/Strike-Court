// Original procedural effects. Clips are synthesised locally on the first
// gesture, so there is no streaming, audio decoding or microphone access.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const rand = (a, b) => a + (b - a) * Math.random()
const tau = Math.PI * 2
const silence = 0.0001

export class AudioFX {
  constructor() {
    this.volume = 0.65
    this.voice = false
    this.last = Object.create(null)
    this.speaking = null
  }
  unlock() {
    try {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
        return
      }
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Context) return
      const c = (this.ctx = new Context({ latencyHint: 'interactive' }))
      const bus = (this.bus = c.createGain()),
        out = (this.out = c.createGain()),
        limiter = c.createDynamicsCompressor()
      out.gain.value = this.volume
      limiter.threshold.value = -12
      limiter.knee.value = 11
      limiter.ratio.value = 5
      limiter.attack.value = 0.003
      limiter.release.value = 0.13
      bus.connect(limiter)
      limiter.connect(out).connect(c.destination)
      // A filtered, decorrelated pair of early reflections. Keep the initial
      // racket/transient attack dry and preserve feedback on small speakers.
      for (const pan of [-1, 1]) {
        const delay = c.createDelay(0.3),
          filter = c.createBiquadFilter(),
          returnGain = c.createGain()
        delay.delayTime.value = pan < 0 ? 0.073 : 0.119
        filter.type = 'lowpass'
        filter.frequency.value = 3700
        returnGain.gain.value = 0.118
        bus.connect(delay).connect(filter).connect(returnGain)
        if (c.createStereoPanner) {
          const spread = c.createStereoPanner()
          spread.pan.value = pan * 0.76
          returnGain.connect(spread).connect(limiter)
        } else returnGain.connect(limiter)
      }
      this.noise = c.createBuffer(1, 2 * c.sampleRate, c.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = rand(-1, 1)
      this.crowd = this.makeStand()
      if (c.state === 'suspended') c.resume().catch(() => {})
    } catch {
      // Audio can be disabled by the browser. Input stays usable in silence.
      this.ctx = null
    }
  }
  // Short layered vowel-like calls with independent pitch, swell and fall,
  // embedded in diffuse crowd noise. Reuse the buffer for every reaction.
  makeStand() {
    const rate = 22050,
      length = rate * 3
    const buf = this.ctx.createBuffer(1, length, rate),
      d = buf.getChannelData(0)
    let lp = 0,
      hp = 0
    for (let i = 0; i < length; i++) {
      lp += 0.59 * (rand(-1, 1) - lp)
      hp += 0.1 * (lp - hp)
      d[i] = 0.56 * (lp - hp)
    }
    const wave = new Float32Array(2048)
    for (let i = 0; i < wave.length; i++) {
      const p = (tau * i) / wave.length
      wave[i] =
        0.038 * (Math.sin(p) + 0.85 * Math.sin(p * 2) + 0.5 * Math.sin(p * 3) + 0.25 * Math.sin(p * 5))
    }
    for (let voice = 0; voice < 48; voice++) {
      const start = Math.floor(rand(0, 2.4) * rate),
        n = Math.floor(rand(0.25, 1.2) * rate)
      const pitch = rand(170, 470),
        detune = rand(-0.22, 0.22)
      let phase = 0
      for (let j = 0; j < n && j + start < length; j++) {
        const x = j / n,
          swell = 4 * x * (1 - x)
        phase += (2048 * pitch * (1 + detune * x + 0.27 * swell)) / rate
        d[start + j] += swell * wave[phase & 2047]
      }
    }
    return buf
  }
  set(volume, voice) {
    this.volume = clamp(Number(volume) || 0, 0, 1)
    this.voice = !!voice
    if (this.ctx) this.out.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015)
    if (this.speaking && (!this.voice || !this.volume)) {
      globalThis.speechSynthesis?.cancel()
      this.speaking = null
    }
  }
  say(text) {
    if (!this.voice || !this.volume || !text) return
    const speech = globalThis.speechSynthesis
    if (!speech || !globalThis.SpeechSynthesisUtterance) return
    // Keep announcements on the device. Never fall back to a network voice.
    try {
      const available = speech.getVoices().filter((v) => v.localService && /^en\b/i.test(v.lang))
      if (!available.length) return
      if (this.speaking) speech.cancel()
      const call = (this.speaking = new SpeechSynthesisUtterance(String(text)))
      call.voice = available.find((v) => v.default) || available[0]
      call.volume = this.volume * 0.9
      call.lang = call.voice.lang
      call.rate = 1.02
      call.pitch = 0.94
      call.onend = call.onerror = () => {
        if (this.speaking === call) this.speaking = null
      }
      speech.speak(call)
    } catch {}
  }
  // A short attack followed by a decaying modal resonance.
  tone(t, f, end, duration, amplitude, wave = 'sine', attack = 0.002) {
    const c = this.ctx,
      g = c.createGain(),
      osc = c.createOscillator()
    osc.type = wave
    osc.frequency.setValueAtTime(f, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + duration)
    g.gain.setValueAtTime(silence, t)
    g.gain.linearRampToValueAtTime(amplitude, t + attack)
    g.gain.exponentialRampToValueAtTime(silence, t + duration)
    osc.connect(g).connect(this.bus)
    osc.start(t)
    osc.stop(t + duration + 0.01)
  }
  air(t, f, q, duration, amplitude, attack = 0.002, end = f) {
    const c = this.ctx,
      g = c.createGain(),
      filter = c.createBiquadFilter(),
      src = c.createBufferSource()
    filter.type = 'bandpass'
    filter.Q.value = q
    filter.frequency.setValueAtTime(f, t)
    filter.frequency.exponentialRampToValueAtTime(end, t + duration)
    g.gain.setValueAtTime(silence, t)
    g.gain.linearRampToValueAtTime(amplitude, t + attack)
    g.gain.exponentialRampToValueAtTime(silence, t + duration)
    src.buffer = this.noise
    src.connect(filter).connect(g).connect(this.bus)
    src.start(t, rand(0, Math.max(0, 1.97 - duration)), duration)
  }
  stand(t, strength, length) {
    const c = this.ctx,
      src = c.createBufferSource(),
      g = c.createGain()
    src.buffer = this.crowd
    src.playbackRate.value = rand(0.91, 1.05)
    g.gain.setValueAtTime(silence, t)
    g.gain.linearRampToValueAtTime(0.61 * strength, t + 0.16)
    g.gain.linearRampToValueAtTime(0.46 * strength, t + length * 0.48)
    g.gain.exponentialRampToValueAtTime(silence, t + length)
    src.connect(g).connect(this.bus)
    src.start(t)
    src.stop(t + length + 0.03)
    for (let i = 0; i < 14; i++)
      this.air(
        t + rand(0.04, 0.7) * length,
        rand(950, 3200),
        1,
        rand(0.028, 0.095),
        strength * rand(0.08, 0.21),
      )
    if (strength > 0.85) {
      this.tone(t + 0.32, 1540, 2270, 0.33, 0.028, 'sine', 0.13)
      this.tone(t + 0.5, 2130, 1180, 0.42, 0.025, 'sine', 0.09)
    }
  }
  pins(t, strength) {
    const r = rand(0.86, 1.12)
    this.air(t, 2300 * r, 1, 0.064, 0.53 * strength)
    for (const [hz, level, decay] of [
      [284, 0.19, 0.125],
      [680, 0.17, 0.124],
      [1170, 0.145, 0.175],
      [1830, 0.066, 0.095],
    ]) {
      this.tone(t, hz * r, hz * r * 0.96, decay, strength * level)
    }
  }
  play(type, speed) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.volume) return
    const t = this.ctx.currentTime + 0.003
    const gap =
      {
        pin: 0.038,
        clack: 0.041,
        bounce: 0.035,
        foot: 0.105,
        cheer: 0.85,
        strike: 0.9,
        win: 0.65,
        click: 0.025,
        setter: 0.4,
      }[type] || 0.018
    if (t - (this.last[type] ?? -1) < gap) return
    this.last[type] = t
    const r = rand(0.93, 1.07),
      s = Number.isFinite(speed) ? Math.abs(speed) : null
    switch (type) {
      case 'hit': {
        const a = clamp((s ?? 72) / 89, 0.31, 1.15)
        this.air(t, 3550, 1, 0.055, 0.76 * a)
        this.tone(t, 248 * r, 86, 0.13, 0.43 * a)
        this.tone(t, 503 * r, 473 * r, 0.16, 0.21 * a, 'triangle')
        this.tone(t + 0.002, 802 * r, 771 * r, 0.145, 0.091 * a)
        this.air(t + 0.009, 1750, 1, 0.19, 0.23 * a, 0.016, 530)
        break
      }
      case 'bounce': {
        const a = clamp((s ?? 6) / 8, 0.11, 0.95)
        this.tone(t, 192 * r, 89, 0.122, 0.42 * a)
        this.tone(t, 376 * r, 295, 0.07, 0.18 * a)
        this.air(t, 1140, 0.85, 0.078, 0.38 * a)
        break
      }
      case 'bank':
        this.air(t, 2400, 1, 0.08, 0.4)
        this.tone(t, 318, 181, 0.17, 0.27)
        this.tone(t, 1210, 1185, 0.32, 0.13)
        break
      case 'net':
        this.air(t, 1200, 0.6, 0.24, 0.46, 0.004, 310)
        this.tone(t, 190, 67, 0.34, 0.23)
        this.tone(t + 0.014, 314, 232, 0.24, 0.083, 'triangle')
        break
      case 'pin':
      case 'clack':
        this.pins(t, clamp((s ?? 12) / 14, 0.24, 1.08))
        break
      case 'foot': {
        const a = clamp((s ?? 4) / 6, 0.2, 1)
        this.tone(t, 125 * r, 73, 0.088, 0.13 * a)
        this.air(t, 560, 0.61, 0.124, 0.22 * a, 0.008, 1210)
        if (a > 0.59 && Math.random() < 0.36) this.air(t + 0.017, 1580 * r, 20, 0.105, 0.35 * a, 0.017, 720)
        break
      }
      case 'setter':
        this.air(t, 690, 0.8, 0.88, 0.29, 0.18, 210)
        this.tone(t, 108, 155, 0.62, 0.085, 'triangle', 0.12)
        this.tone(t + 0.29, 155, 57, 0.45, 0.072, 'triangle', 0.073)
        for (const when of [0, 0.045, 0.46, 0.515]) {
          this.air(t + when, 970, 1.3, 0.078, 0.26)
          this.tone(t + when, 148, 91, 0.1, 0.15)
        }
        break
      case 'power':
        this.air(t, 240, 3, 0.62, 0.45, 0.22, 3300)
        this.tone(t, 155, 930, 0.54, 0.135, 'triangle', 0.145)
        this.tone(t + 0.16, 495, 1480, 0.38, 0.074)
        break
      case 'cheer':
        this.stand(t, 0.62, 1.53)
        break
      case 'strike':
        this.stand(t, 1, 2.52)
        this.tone(t, 121, 48, 0.45, 0.32)
        for (const [i, hz] of [392, 587, 784, 988].entries())
          this.tone(t + i * 0.069, hz, hz, 0.52, 0.108, 'triangle', 0.012)
        break
      case 'intro':
      case 'win': {
        const win = type === 'win'
        this.stand(t, win ? 0.92 : 0.48, win ? 2.48 : 1.7)
        const notes = win ? [392, 494, 587, 784, 988, 1175] : [294, 392, 587]
        notes.forEach((hz, i) => this.tone(t + 0.08 + i * 0.112, hz, hz, 0.52, 0.092, 'triangle', 0.018))
        break
      }
      case 'lose':
        this.tone(t, 330, 325, 0.43, 0.082, 'triangle', 0.018)
        this.tone(t + 0.19, 247, 221, 0.66, 0.09, 'triangle', 0.028)
        break
      case 'fault':
        this.tone(t, 941, 855, 0.17, 0.09, 'triangle', 0.012)
        this.tone(t + 0.095, 648, 630, 0.23, 0.074, 'triangle', 0.01)
        break
      case 'click':
        this.tone(t, 940, 725, 0.055, 0.083)
        this.air(t, 2450, 1.6, 0.035, 0.114)
        break
    }
  }
}
