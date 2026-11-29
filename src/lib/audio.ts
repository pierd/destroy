import type { ToolId } from './tools'

export interface SoundHandle {
  stop: () => void
}

/**
 * Tiny Web Audio synth. Everything is generated on the fly, so there are no
 * asset files to load. The context is created lazily on the first user gesture
 * (browsers block audio until then).
 */
class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noise: AudioBuffer | null = null
  private _muted = false

  get muted() {
    return this._muted
  }

  setMuted(value: boolean) {
    this._muted = value
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(value ? 0 : 0.9, this.ctx.currentTime, 0.02)
    }
  }

  /**
   * Must be called from a user gesture at least once. Note that on touch
   * devices `pointerdown`/`touchstart` don't count as activation; only
   * `pointerup`/`touchend`/`click` do — see `installUnlock`.
   */
  resume() {
    const ctx = this.ensure()
    // iOS can also leave the context "interrupted" after a call or backgrounding
    if (ctx.state !== 'running') {
      void ctx.resume()
      // older iOS only truly unlocks once something is played inside the gesture
      const silent = ctx.createBufferSource()
      silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
      silent.connect(ctx.destination)
      silent.start()
    }
  }

  /** Resume audio on any activating gesture anywhere on the page. */
  installUnlock() {
    if (typeof window === 'undefined') return
    // Let sound play even when the iPhone's silent switch is on (Safari 16.4+);
    // the in-app mute button is the way to silence it.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'playback'

    const unlock = () => this.resume()
    for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
      window.addEventListener(type, unlock, { capture: true, passive: true })
    }
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      const ctx = new AudioContext()
      const master = ctx.createGain()
      master.gain.value = this._muted ? 0 : 0.9
      master.connect(ctx.destination)
      this.ctx = ctx
      this.master = master
      this.noise = this.buildNoise(ctx)
    }
    return this.ctx
  }

  private buildNoise(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
    return buffer
  }

  private noiseSource(loop: boolean): AudioBufferSourceNode {
    const ctx = this.ensure()
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = loop
    return src
  }

  // --- one-shot sounds -----------------------------------------------------

  playOneShot(tool: ToolId) {
    if (this._muted) return
    switch (tool) {
      case 'hammer':
        return this.hammer()
      case 'phaser':
        return this.phaser()
      case 'stamp':
        return this.stamp()
      case 'termite':
        return this.termite()
      default:
        return
    }
  }

  private hammer() {
    const ctx = this.ensure()
    const t = ctx.currentTime
    // impact thump
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(150, t)
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.14)
    g.gain.setValueAtTime(0.55, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
    osc.connect(g).connect(this.master!)
    osc.start(t)
    osc.stop(t + 0.2)
    // initial shatter crunch (bright broadband noise)
    this.burst(0.11, 5200, 0.4)
    this.burst(0.05, 3200, 0.3)
    // tinkling glass shards: short noise bursts through high-Q bandpass give a
    // glassy metallic "tink" with no tonal pitch-glide (which sounded like birds)
    const shards = 16
    for (let i = 0; i < shards; i++) {
      const st = t + 0.005 + Math.random() * 0.33
      this.glassTick(
        st,
        2800 + Math.random() * 4200,
        14 + Math.random() * 22,
        0.025 + Math.random() * 0.05,
        0.05 + Math.random() * 0.08,
      )
    }
  }

  /** A short resonant noise burst - the tinkle of a glass shard. */
  private glassTick(st: number, freq: number, q: number, dur: number, gain: number) {
    const ctx = this.ensure()
    const src = this.noiseSource(false)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = freq
    bp.Q.value = q
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, st)
    g.gain.exponentialRampToValueAtTime(gain, st + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur)
    src.connect(bp).connect(g).connect(this.master!)
    src.start(st)
    src.stop(st + dur + 0.02)
  }

  private phaser() {
    const ctx = this.ensure()
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(1400, t)
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.28)
    g.gain.setValueAtTime(0.5, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3)
    osc.connect(g).connect(this.master!)
    osc.start(t)
    osc.stop(t + 0.32)
  }

  private stamp() {
    const ctx = this.ensure()
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'square'
    osc.frequency.setValueAtTime(320, t)
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.09)
    g.gain.setValueAtTime(0.4, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12)
    osc.connect(g).connect(this.master!)
    osc.start(t)
    osc.stop(t + 0.14)
    this.burst(0.05, 600, 0.35)
  }

  private termite() {
    // quick high chitter
    const ctx = this.ensure()
    for (let i = 0; i < 3; i++) {
      const t = ctx.currentTime + i * 0.05
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'square'
      osc.frequency.setValueAtTime(1800 + Math.random() * 900, t)
      g.gain.setValueAtTime(0.12, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.04)
      osc.connect(g).connect(this.master!)
      osc.start(t)
      osc.stop(t + 0.05)
    }
  }

  private burst(duration: number, freq: number, gain: number) {
    const ctx = this.ensure()
    const t = ctx.currentTime
    const src = this.noiseSource(false)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + duration)
    src.connect(filter).connect(g).connect(this.master!)
    src.start(t)
    src.stop(t + duration + 0.02)
  }

  // --- looping sounds ------------------------------------------------------

  startLoop(tool: ToolId): SoundHandle {
    if (this._muted) return { stop: () => {} }
    switch (tool) {
      case 'gun':
        return this.gunLoop()
      case 'flame':
        return this.flameLoop()
      case 'chainsaw':
        return this.chainsawLoop()
      case 'washer':
        return this.sprayLoop(2600, 0.18)
      case 'paint':
        return this.sprayLoop(1500, 0.14)
      default:
        return { stop: () => {} }
    }
  }

  private gunLoop(): SoundHandle {
    const interval = window.setInterval(() => {
      if (this._muted) return
      this.burst(0.05, 700 + Math.random() * 200, 0.5)
      const ctx = this.ensure()
      const t = ctx.currentTime
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'square'
      osc.frequency.setValueAtTime(120, t)
      osc.frequency.exponentialRampToValueAtTime(40, t + 0.05)
      g.gain.setValueAtTime(0.35, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06)
      osc.connect(g).connect(this.master!)
      osc.start(t)
      osc.stop(t + 0.07)
    }, 80)
    return { stop: () => window.clearInterval(interval) }
  }

  private flameLoop(): SoundHandle {
    const ctx = this.ensure()
    const src = this.noiseSource(true)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 900
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 250
    const g = ctx.createGain()
    g.gain.value = 0
    g.gain.setTargetAtTime(0.35, ctx.currentTime, 0.05)
    src.connect(lp).connect(hp).connect(g).connect(this.master!)
    src.start()
    // flicker
    const flicker = window.setInterval(() => {
      lp.frequency.setTargetAtTime(700 + Math.random() * 600, ctx.currentTime, 0.05)
    }, 90)
    return {
      stop: () => {
        window.clearInterval(flicker)
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
        src.stop(ctx.currentTime + 0.2)
      },
    }
  }

  private chainsawLoop(): SoundHandle {
    const ctx = this.ensure()
    const now = ctx.currentTime

    // Two detuned saws for the engine body, a square an octave up, and a
    // higher sawtooth whine give the harmonic-rich scream of a two-stroke motor.
    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const osc3 = ctx.createOscillator()
    const osc4 = ctx.createOscillator()
    osc1.type = 'sawtooth'
    osc2.type = 'sawtooth'
    osc3.type = 'square'
    osc4.type = 'sawtooth'
    osc1.frequency.value = 118
    osc2.frequency.value = 121
    osc3.frequency.value = 236
    osc4.frequency.value = 472
    const oscMix = ctx.createGain()
    oscMix.gain.value = 0.4
    const highGain = ctx.createGain()
    highGain.gain.value = 0.18
    osc1.connect(oscMix)
    osc2.connect(oscMix)
    osc3.connect(oscMix)
    osc4.connect(highGain).connect(oscMix)

    // grit / distortion
    const shaper = ctx.createWaveShaper()
    shaper.curve = this.distortionCurve(120)
    oscMix.connect(shaper)

    // raspy exhaust noise
    const noise = this.noiseSource(true)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1600
    bp.Q.value = 0.8
    const noiseGain = ctx.createGain()
    noiseGain.gain.value = 0.12
    noise.connect(bp).connect(noiseGain)

    // tame the harshness (kept high enough to let the whine through)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 4600
    lp.Q.value = 4
    shaper.connect(lp)
    noiseGain.connect(lp)

    // amplitude "chop": a fast sawtooth tremolo is what makes it read as a saw
    const amp = ctx.createGain()
    amp.gain.value = 0.0001
    amp.gain.setTargetAtTime(0.24, now, 0.04)
    lp.connect(amp).connect(this.master!)

    const lfo = ctx.createOscillator()
    lfo.type = 'sawtooth'
    lfo.frequency.value = 42
    const lfoDepth = ctx.createGain()
    lfoDepth.gain.value = 0.16
    lfo.connect(lfoDepth).connect(amp.gain)

    osc1.start()
    osc2.start()
    osc3.start()
    osc4.start()
    noise.start()
    lfo.start()

    // subtle RPM flutter so it feels alive rather than a static tone
    const flutter = window.setInterval(() => {
      const t = ctx.currentTime
      const f = 110 + Math.random() * 20
      osc1.frequency.setTargetAtTime(f, t, 0.05)
      osc2.frequency.setTargetAtTime(f + 3, t, 0.05)
      osc3.frequency.setTargetAtTime(f * 2, t, 0.05)
      osc4.frequency.setTargetAtTime(f * 4 + Math.random() * 40, t, 0.05)
      lfo.frequency.setTargetAtTime(38 + Math.random() * 12, t, 0.05)
    }, 120)

    return {
      stop: () => {
        window.clearInterval(flutter)
        const t = ctx.currentTime
        amp.gain.cancelScheduledValues(t)
        amp.gain.setTargetAtTime(0, t, 0.05)
        osc1.stop(t + 0.25)
        osc2.stop(t + 0.25)
        osc3.stop(t + 0.25)
        osc4.stop(t + 0.25)
        noise.stop(t + 0.25)
        lfo.stop(t + 0.25)
      },
    }
  }

  private sprayLoop(freq: number, gain: number): SoundHandle {
    const ctx = this.ensure()
    const src = this.noiseSource(true)
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = freq
    const g = ctx.createGain()
    g.gain.value = 0
    g.gain.setTargetAtTime(gain, ctx.currentTime, 0.03)
    src.connect(hp).connect(g).connect(this.master!)
    src.start()
    return {
      stop: () => {
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
        src.stop(ctx.currentTime + 0.2)
      },
    }
  }

  private distortionCurve(amount: number) {
    const n = 44100
    const curve = new Float32Array(n)
    const deg = Math.PI / 180
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1
      curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x))
    }
    return curve
  }
}

export const audio = new AudioEngine()
audio.installUnlock()
