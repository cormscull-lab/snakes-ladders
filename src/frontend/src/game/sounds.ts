// Web Audio API sound system — all sounds synthesized programmatically
// AudioContext is lazily created on first user interaction (browser autoplay policy)

const MUTE_KEY = "snl_sound_muted";

let ctx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "true";
  } catch {
    return false;
  }
}

export function toggleMute(): void {
  try {
    localStorage.setItem(MUTE_KEY, isMuted() ? "false" : "true");
  } catch {
    // ignore
  }
}

// ─── Dice Roll (~300ms white-noise burst + low rumble) ───────────────────────
export function playDiceRoll(): void {
  if (isMuted()) return;
  const ac = getCtx();
  const now = ac.currentTime;
  const dur = 0.32;

  // White-noise burst
  const bufLen = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, bufLen, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;

  const noise = ac.createBufferSource();
  noise.buffer = buf;

  const noiseGain = ac.createGain();
  noiseGain.gain.setValueAtTime(0.18, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  const bpf = ac.createBiquadFilter();
  bpf.type = "bandpass";
  bpf.frequency.value = 800;
  bpf.Q.value = 0.6;

  noise.connect(bpf);
  bpf.connect(noiseGain);
  noiseGain.connect(ac.destination);
  noise.start(now);
  noise.stop(now + dur);

  // Low rumble oscillator
  const osc = ac.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(80, now);
  osc.frequency.exponentialRampToValueAtTime(40, now + dur);

  const oscGain = ac.createGain();
  oscGain.gain.setValueAtTime(0.12, now);
  oscGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(oscGain);
  oscGain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + dur);
}

// ─── Board Move (~80ms soft tick per step) ───────────────────────────────────
export function playBoardMove(): void {
  if (isMuted()) return;
  const ac = getCtx();
  const now = ac.currentTime;
  const dur = 0.08;

  const osc = ac.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + dur);

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + dur);
}

// ─── Coin Collect (~400ms bright ascending chime) ────────────────────────────
export function playCoinCollect(): void {
  if (isMuted()) return;
  const ac = getCtx();
  const now = ac.currentTime;

  const freqs = [880, 1100, 1320, 1760];
  freqs.forEach((freq, i) => {
    const t = now + i * 0.07;
    const dur = 0.25;

    const osc = ac.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur);
  });
}

// ─── Ladder Climb (~600ms ascending whoosh + scale) ──────────────────────────
export function playLadderClimb(): void {
  if (isMuted()) return;
  const ac = getCtx();
  const now = ac.currentTime;
  const dur = 0.6;

  // Ascending frequency sweep
  const osc = ac.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + dur);

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0, now);
  gain.gain.linearRampToValueAtTime(0.15, now + 0.05);
  gain.gain.setValueAtTime(0.15, now + dur - 0.1);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  // Harmonics
  const osc2 = ac.createOscillator();
  osc2.type = "sine";
  osc2.frequency.setValueAtTime(440, now);
  osc2.frequency.exponentialRampToValueAtTime(1760, now + dur);

  const gain2 = ac.createGain();
  gain2.gain.setValueAtTime(0.0, now);
  gain2.gain.linearRampToValueAtTime(0.07, now + 0.05);
  gain2.gain.setValueAtTime(0.07, now + dur - 0.1);
  gain2.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + dur);

  osc2.connect(gain2);
  gain2.connect(ac.destination);
  osc2.start(now);
  osc2.stop(now + dur);

  // Staccato note hits going up (C major)
  const scale = [261, 294, 329, 392, 523];
  scale.forEach((freq, i) => {
    const t = now + i * 0.1;
    const nd = 0.08;
    const no = ac.createOscillator();
    no.type = "sine";
    no.frequency.value = freq;
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.08, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + nd);
    no.connect(ng);
    ng.connect(ac.destination);
    no.start(t);
    no.stop(t + nd);
  });
}

// ─── Snake Fall (~600ms descending slither slide) ────────────────────────────
export function playSnakeFall(): void {
  if (isMuted()) return;
  const ac = getCtx();
  const now = ac.currentTime;
  const dur = 0.6;

  // Descending pitch sweep
  const osc = ac.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(660, now);
  osc.frequency.exponentialRampToValueAtTime(110, now + dur);

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0, now);
  gain.gain.linearRampToValueAtTime(0.13, now + 0.04);
  gain.gain.setValueAtTime(0.13, now + dur - 0.12);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  const lpf = ac.createBiquadFilter();
  lpf.type = "lowpass";
  lpf.frequency.setValueAtTime(1200, now);
  lpf.frequency.exponentialRampToValueAtTime(300, now + dur);

  osc.connect(lpf);
  lpf.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + dur);

  // Descending chromatic hits
  const descNotes = [523, 440, 370, 294, 220];
  descNotes.forEach((freq, i) => {
    const t = now + i * 0.1;
    const nd = 0.09;
    const no = ac.createOscillator();
    no.type = "triangle";
    no.frequency.value = freq;
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.07, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + nd);
    no.connect(ng);
    ng.connect(ac.destination);
    no.start(t);
    no.stop(t + nd);
  });
}
