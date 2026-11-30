// Synthesised sound effects (WebAudio, no audio files): a chop, a pickup, a
// build thunk, a wolf's growl, a hurt yelp, eating, and the campfire's crackle.
// Created on the first user gesture; silent until then, and silent in
// screenshot mode, where no gesture ever happens.
export function createAudio() {
  const audio = { context: null, master: null, fireNodes: null, muted: false };

  function ensure() {
    if (audio.context) {
      if (audio.context.state === 'suspended') audio.context.resume();
      return true;
    }
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      audio.context = new Context();
      audio.master = audio.context.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ensure() || audio.muted) return;
    const now = audio.context.currentTime;
    const osc = audio.context.createOscillator();
    const gain = audio.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  function noise(seconds, volume, filterFreq) {
    if (!ensure() || audio.muted) return;
    const now = audio.context.currentTime;
    const length = Math.max(1, Math.floor(audio.context.sampleRate * seconds));
    const buffer = audio.context.createBuffer(1, length, audio.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = audio.context.createBufferSource();
    source.buffer = buffer;
    const filter = audio.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = audio.context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    source.start(now);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
      return audio.muted;
    },
    chop() { noise(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.35, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.3, 990); },
    build() { noise(0.16, 0.5, 500); tone(90, 0.18, 'sine', 0.5, 55); },
    eat() { tone(300, 0.07, 'square', 0.18, 220); tone(380, 0.07, 'square', 0.15, 260); },
    hurt() { tone(220, 0.25, 'sawtooth', 0.4, 90); },
    wolfDie() { tone(160, 0.4, 'sawtooth', 0.35, 50); noise(0.3, 0.25, 400); },
    growl() { tone(75, 0.7, 'sawtooth', 0.3, 55); },
    daybreak() { tone(523, 0.16, 'sine', 0.25); setTimeout(() => tone(659, 0.2, 'sine', 0.25), 140); },
    nightfall() { tone(196, 0.5, 'sine', 0.3, 130); },
    gameOver() { tone(392, 0.3, 'triangle', 0.3, 370); setTimeout(() => tone(311, 0.5, 'triangle', 0.3, 280), 260); },
    /** Start or stop the campfire's looping crackle, quiet under everything else. */
    setFireCrackle(on) {
      if (!on) {
        if (audio.fireNodes) {
          try { audio.fireNodes.source.stop(); } catch { /* already stopped */ }
          audio.fireNodes = null;
        }
        return;
      }
      if (!ensure() || audio.fireNodes) return;
      const length = audio.context.sampleRate * 2;
      const buffer = audio.context.createBuffer(1, length, audio.context.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const source = audio.context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = audio.context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.6;
      const gain = audio.context.createGain();
      gain.gain.value = 0.05;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(audio.master);
      source.start();
      audio.fireNodes = { source };
    },
  };
}
