interface SoundEngine {
  context: AudioContext
  master: GainNode
  whiteNoise: AudioBuffer
}

interface Envelope {
  peak: number
  attack: number
  duration: number
}

interface NoiseBurst extends Envelope {
  frequency: number
  delay?: number
}

interface Tone extends Envelope {
  from: number
  to: number
}

const MASTER_VOLUME = 0.17
const NOISE_SECONDS = 0.6

let engine: SoundEngine | null = null

export function unlockSound() {
  engine ??= createEngine()

  if (engine?.context.state === "suspended") {
    void engine.context.resume()
  }
}

export function playClick() {
  const running = getRunningEngine()
  if (running === null) {
    return
  }

  playNoiseBurst(running, {
    frequency: 8000,
    peak: 0.42,
    attack: 0.0005,
    duration: 0.012,
  })
  playTone(running, {
    from: 1020,
    to: 900,
    peak: 0.028,
    attack: 0.0005,
    duration: 0.012,
  })
  playNoiseBurst(running, {
    frequency: 8000,
    peak: 0.028,
    attack: 0.0005,
    duration: 0.008,
    delay: 0.11,
  })
}

function createEngine(): SoundEngine | null {
  if (typeof AudioContext === "undefined") {
    return null
  }

  const context = new AudioContext()
  const master = context.createGain()

  master.gain.value = MASTER_VOLUME
  master.connect(context.destination)

  return { context, master, whiteNoise: createWhiteNoise(context) }
}

function createWhiteNoise(context: AudioContext): AudioBuffer {
  const length = Math.round(context.sampleRate * NOISE_SECONDS)
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const samples = buffer.getChannelData(0)

  for (let index = 0; index < samples.length; index++) {
    samples[index] = Math.random() * 2 - 1
  }

  return buffer
}

function getRunningEngine(): SoundEngine | null {
  return engine?.context.state === "running" ? engine : null
}

function playNoiseBurst(running: SoundEngine, burst: NoiseBurst) {
  const now = running.context.currentTime + (burst.delay ?? 0)
  const source = running.context.createBufferSource()
  const filter = running.context.createBiquadFilter()
  const envelope = createEnvelope(running.context, now, burst)

  source.buffer = running.whiteNoise
  filter.type = "bandpass"
  filter.frequency.setValueAtTime(burst.frequency, now)
  filter.Q.value = 0.8

  source.connect(filter).connect(envelope).connect(running.master)
  source.start(now, Math.random() * 0.1)
  source.stop(now + burst.duration + 0.02)
}

function playTone(running: SoundEngine, tone: Tone) {
  const now = running.context.currentTime
  const oscillator = running.context.createOscillator()
  const envelope = createEnvelope(running.context, now, tone)

  oscillator.frequency.setValueAtTime(tone.from, now)
  oscillator.frequency.exponentialRampToValueAtTime(
    tone.to,
    now + tone.duration,
  )

  oscillator.connect(envelope).connect(running.master)
  oscillator.start(now)
  oscillator.stop(now + tone.duration + 0.02)
}

function createEnvelope(
  context: AudioContext,
  now: number,
  envelope: Envelope,
): GainNode {
  const gain = context.createGain()

  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(envelope.peak, now + envelope.attack)
  gain.gain.exponentialRampToValueAtTime(0.001, now + envelope.duration)

  return gain
}
