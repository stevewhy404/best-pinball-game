// All sound is synthesized with WebAudio at play time: short oscillator blips
// and filtered noise, so the game ships no audio files and makes no requests.
// Audio starts on the first user gesture; until then every call is a no-op.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  // Unlock on the first pointer or key gesture, then start the quiet bass loop.
  function unlock() {
    const c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    startMusic();
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 1200;
    filter.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(gain || 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start(t);
  }

  // A slow two-note bass pulse under the game; quiet enough to sit behind play.
  function startMusic() {
    if (musicTimer !== null || muted) return;
    const notes = [55, 55, 65.41, 49];
    musicTimer = window.setInterval(() => {
      if (muted) return;
      const freq = notes[musicStep % notes.length];
      musicStep += 1;
      tone(freq, 0.5, 'triangle', 0.045);
      tone(freq * 2, 0.25, 'sine', 0.02);
    }, 480);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      if (muted && musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      } else if (!muted) {
        startMusic();
      }
      return muted;
    },
    isMuted() {
      return muted;
    },
    flipper() {
      tone(180, 0.07, 'square', 0.08, 320);
    },
    bumper() {
      tone(520, 0.16, 'sine', 0.16, 980);
      noise(0.08, 0.06, 2400);
    },
    sling() {
      tone(240, 0.06, 'square', 0.09, 180);
    },
    rollover() {
      tone(880, 0.12, 'sine', 0.12, 1320);
    },
    spinner() {
      tone(660, 0.05, 'triangle', 0.08, 990);
    },
    target() {
      tone(392, 0.1, 'square', 0.1, 523);
    },
    ramp() {
      noise(0.35, 0.12, 900);
      tone(330, 0.3, 'sine', 0.1, 990);
    },
    launch() {
      noise(0.18, 0.1, 500);
      tone(140, 0.2, 'sawtooth', 0.07, 420);
    },
    drain() {
      tone(220, 0.5, 'sawtooth', 0.12, 55);
    },
    nova() {
      [523, 659, 784, 1047].forEach((f, i) => {
        window.setTimeout(() => tone(f, 0.18, 'sine', 0.12), i * 70);
      });
    },
    skill() {
      [784, 988, 1175, 1568].forEach((f, i) => {
        window.setTimeout(() => tone(f, 0.14, 'triangle', 0.12), i * 60);
      });
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => {
        window.setTimeout(() => tone(f, 0.3, 'triangle', 0.11), i * 160);
      });
    },
  };
}
