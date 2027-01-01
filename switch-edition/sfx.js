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
    roll: () => { hiss('lowpass', 260, .48, .16, 2.1); tone(82,.12,.8,.04,'sine'); },
    pin: () => {
      if (a.currentTime - lastPin < .055) return; lastPin = a.currentTime;
      hiss('bandpass', 1550+Math.random()*1500, .58, .002, .2);
      tone(260+Math.random()*420, .24, .13);
      tone(95+Math.random()*80,.22,.2,.012,'triangle');
    },
    racket: () => {
      tone(250+Math.random()*110,.48,.1);
      tone(720+Math.random()*240,.16,.055,.008,'sine');
      hiss('highpass', 2300+Math.random()*900, .26, .001, .075);
    },
    bounce: () => { tone(125+Math.random()*55,.42,.11,0,'sine'); hiss('lowpass',420,.13,.002,.06); },
    cheer: () => {
      hiss('bandpass', 850+Math.random()*250, .35, .28, 2.1);
      hiss('bandpass', 1450+Math.random()*300, .23, .42, 1.8,.08);
      [392,494,587].forEach((f,i)=>tone(f,.09,.45,.12+i*.08));
    },
    win: () => [523,659,784,1047].forEach((f,i) => tone(f, .28, .48, i*.14)),
    click: () => { tone(620,.15,.055,0,'sine'); tone(930,.07,.04,.012,'triangle'); }
  };
  return {unlock, play:n => a && sounds[n](), volume:v => { volume = v; if (out) out.gain.value = v; }};
})();
