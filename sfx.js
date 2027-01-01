// All sounds are generated in code, so there are no audio files to license.
const SFX = (() => {
  let a, out, noise, lastPin = 0, volume = .7;
  function unlock() {
    if (a) return a.resume();
    a = new AudioContext(); out = a.createGain(); out.gain.value = volume; out.connect(a.destination);
    noise = a.createBuffer(1, a.sampleRate*3, a.sampleRate);
    const d = noise.getChannelData(0); for (let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
  }
  function env(src, level, attack, len, at) {
    const g = a.createGain(), t = a.currentTime + at;
    g.gain.setValueAtTime(.001,t); g.gain.linearRampToValueAtTime(level,t+attack); g.gain.exponentialRampToValueAtTime(.001,t+len);
    src.connect(g).connect(out); src.start(t); src.stop(t+len);
  }
  function hiss(type, freq, level, attack, len, at=0) {
    const s = a.createBufferSource(), f = a.createBiquadFilter(); s.buffer = noise; f.type = type; f.frequency.value = freq;
    s.connect(f); env({connect:g => f.connect(g), start:t => s.start(t), stop:t => s.stop(t)}, level, attack, len, at);
  }
  function tone(freq, level, len, at=0, type='triangle') {
    const o = a.createOscillator(); o.type = type; o.frequency.value = freq*(.96+Math.random()*.08); env(o, level, .005, len, at);
  }
  const sounds = {
    roll: () => hiss('lowpass', 220, .8, .2, 2.4),
    pin: () => { if (a.currentTime - lastPin < .07) return; lastPin = a.currentTime; hiss('bandpass', 1800+Math.random()*1200, .7, .003, .18); tone(420+Math.random()*300, .25, .12); },
    racket: () => { tone(320, .6, .12); hiss('highpass', 2500, .3, .002, .07); },
    bounce: () => tone(150, .5, .1, 0, 'sine'),
    cheer: () => { hiss('bandpass', 900, .5, .4, 2.2); hiss('bandpass', 1500, .3, .6, 2); },
    win: () => [523,659,784,1047].forEach((f,i) => tone(f, .35, .5, i*.15)),
    click: () => tone(700, .2, .07)
  };
  return {unlock, play:n => a && sounds[n](), volume:v => { volume = v; if (out) out.gain.value = v; }};
})();
