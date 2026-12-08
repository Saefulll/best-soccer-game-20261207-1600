// All sound is synthesised with WebAudio: no audio files, no network.
// The context is created on the first user gesture (browsers block it before).

export function createAudio() {
  let ctx = null;
  let muted = false;
  let cheerNodes = null;

  const ensure = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  };

  const tone = (freq, dur, type, vol, slideTo) => {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  };

  const noiseBurst = (dur, vol, filterFreq) => {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
  };

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (muted && cheerNodes) {
        try { cheerNodes.stop(); } catch { /* already stopped */ }
        cheerNodes = null;
      }
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** Short thump when a foot meets the ball. */
    kick(power = 1) {
      tone(150 + power * 60, 0.09, 'sine', 0.25 + power * 0.2, 70);
      noiseBurst(0.05, 0.12, 900);
    },
    /** Referee's whistle: two short blasts. */
    whistle(long = false) {
      tone(2350, long ? 0.7 : 0.18, 'square', 0.06);
      setTimeout(() => tone(2350, long ? 0.5 : 0.18, 'square', 0.06), long ? 750 : 220);
    },
    /** Crowd roar after a goal: a rising noise swell. */
    cheer() {
      noiseBurst(1.6, 0.35, 700);
      setTimeout(() => noiseBurst(1.2, 0.22, 1100), 250);
    },
    /** Soft tick when the ball hits a post or the crossbar frame. */
    post() {
      tone(620, 0.12, 'triangle', 0.2, 420);
    },
  };
}
