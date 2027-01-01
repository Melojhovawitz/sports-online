// 3D baseball: you pitch and bat, fielding and running are automatic.
let Baseball;
function newBaseball() {
  let stopped = false;
  let R, scene, cam, ballMesh, P, men, fielders, marks, hud, msg, level = .1, last = 0;
  let half = 0, runs = [0,0], balls = 0, strikes = 0, outs = 0, bases = [0,0,0], phase = 'wait', t = 0, shot, done = false;
  const bat = () => half%2, arm = () => 1-half%2, inning = () => Math.floor(half/2)+1;
  function add(geo, color, x=0, y=0, z=0) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color, roughness:.85}));
    m.position.set(x,y,z); m.receiveShadow = true; scene.add(m); return m;
  }
  const box = (w,h,d,c,x,y,z) => add(new THREE.BoxGeometry(w,h,d),c,x,y,z);
  function park() {
    box(240,.1,240,'#2e7d3a',0,-.07,-60);
    box(27,.1,27,'#b9804f',0,-.06,-19.4).rotation.y = Math.PI/4;
    box(19,.1,19,'#3a9146',0,-.05,-19.4).rotation.y = Math.PI/4;
    add(new THREE.CylinderGeometry(2.6,3,.25,32),'#b9804f',0,0,-18);
    add(new THREE.CylinderGeometry(3.5,3.5,.05,32),'#b9804f',0,0,0);
    box(.43,.06,.43,'#fff',0,.03,0);
    marks = [[19.4,-19.4],[0,-38.8],[-19.4,-19.4]].map(([x,z]) => box(.9,.15,.9,'#fff',x,.05,z));
    [-1,1].forEach(s => box(.12,.02,120,'#fff',s*42.4,.01,-42.4).rotation.y = -s*Math.PI/4);
    for (let i=-12;i<=12;i++) {
      const a = i*.07, x = Math.sin(a)*85, z = -Math.cos(a)*85;
      box(6.2,3,.5,'#14532d',x,1.5,z).rotation.y = -a;
      for (let r=1;r<5;r++) box(6.5,1.2,2,(i+r)%2 ? '#64748b' : '#c2410c',x*(1+r*.035),2+r*1.3,z*(1+r*.035)).rotation.y = -a;
    }
    [-1,1].forEach(s => { box(.5,20,.5,'#334155',s*55,10,-68); box(7,3,.5,'#fffbe6',s*55,21,-68); });
  }
  function start(canvas, list, lvl, hudEl, msgEl) {
    P = list; level = lvl; hud = hudEl; msg = msgEl;
    R = V.renderer(canvas,960,600); scene = new THREE.Scene(); scene.background = new THREE.Color('#79b8ee');
    cam = new THREE.PerspectiveCamera(45,1.6,.1,300); V.lights(scene,.8); park();
    men = list.map(w => { const m = V.person(w); scene.add(m); return m; });
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(.06,.03,.95,16), new THREE.MeshStandardMaterial({color:'#c8944f'}));
    stick.position.set(0,-.9,.1); men.forEach(m => m.userData.arm.add(stick.clone()));
    fielders = [[15,-22],[7,-33],[-7,-33],[-15,-22],[28,-55],[0,-65],[-28,-55]].map(([x,z]) => { const m = V.person({shirt:'#e2e8f0'}); m.userData.home = [x,z]; m.position.set(x,0,z); scene.add(m); return m; });
    ballMesh = add(new THREE.SphereGeometry(.09,16,12),'#ffffff'); ballMesh.castShadow = true;
    reset(); say('Play ball!'); requestAnimationFrame(loop);
  }
  function say(text) {
    const on = ['1st','2nd','3rd'].filter((_,i) => bases[i]).join(', ') || 'empty';
    msg.textContent = `${text} ${P[0].name} ${runs[0]}, ${P[1].name} ${runs[1]}. ${half%2 ? 'Bottom' : 'Top'} ${inning()}. Balls ${balls}, strikes ${strikes}, outs ${outs}. Bases: ${on}.`;
  }
  function reset() { phase = 'wait'; t = 0; fielders.forEach(f => f.position.set(f.userData.home[0],0,f.userData.home[1])); }
  function act(i, power=.7, spin=0) {
    if (!P || done) return;
    const who = phase === 'wait' ? arm() : bat();
    if (P[who].type === 'bot' || (i != null && P[1].type !== 'bot' && i !== who)) return;
    if (phase === 'wait' && t > 1) pitch(power, spin);
    else if (phase === 'pitch') swing(power);
  }
  function pitch(power, spin) {
    phase = 'pitch'; t = 0;
    shot = {T: power > .5 ? .8 : 1.15, x: (Math.random()-.5)*.6 + spin*.15, curve: spin*.5, swung:false, botAt:null};
    if (P[bat()].type === 'bot' && (Math.abs(shot.x) < .28 || Math.random() < .25)) shot.botAt = shot.T + (Math.random()-.5)*(.3+level);
    SFX.play('click');
  }
  function swing(power) {
    if (shot.swung) return;
    shot.swung = true; shot.swingAt = t;
    const e = t - shot.T;
    if (Math.abs(e) > .15 || Math.abs(shot.x) > .45) return;       // miss
    const q = 1 - Math.abs(e)/.15, dist = 8 + q*q*70 + power*30*q, angle = e*8;
    SFX.play('racket');
    phase = 'fly'; t = 0;
    shot = {dist, angle, foul: Math.abs(angle) > .78, T: 1 + dist/40, x: Math.sin(angle)*dist, z: -Math.cos(angle)*dist, homer: dist >= 86 && Math.abs(angle) <= .78};
    if (shot.homer) SFX.play('cheer');
  }
  function advance(n, walk) {
    let r = 0;
    if (walk) { if (bases[0]) { if (bases[1]) { if (bases[2]) r++; bases[2] = 1; } bases[1] = 1; } bases[0] = 1; }
    else {
      for (let i=2;i>=0;i--) if (bases[i]) { bases[i] = 0; if (i+n > 2) r++; else bases[i+n] = 1; }
      if (n > 3) r++; else bases[n-1] = 1;
    }
    runs[bat()] += r; if (r) SFX.play('cheer');
  }
  function end(text) {
    if (outs === 3) { half++; outs = balls = strikes = 0; bases = [0,0,0]; text += ' Switch sides.'; }
    const walkoff = half%2 === 1 && inning() >= 3 && runs[1] > runs[0];
    if (walkoff || half >= 6) {
      done = true; SFX.play('win');
      msg.textContent = (runs[0] === runs[1] ? 'Tie game' : `${P[runs[0] > runs[1] ? 0 : 1].name} wins`) + `, ${runs[0]} to ${runs[1]}!`; gameOver(msg.textContent);
      return;
    }
    reset(); say(text);
  }
  const next = () => { balls = strikes = 0; };
  function judgePitch() {
    if (shot.swung || Math.abs(shot.x) < .28) { if (++strikes === 3) { outs++; next(); return end('Strikeout!'); } return end('Strike.'); }
    if (++balls === 4) { advance(1, true); next(); return end('Walk.'); }
    end('Ball.');
  }
  function judgeHit() {
    const d = shot.dist;
    if (shot.foul) { if (strikes < 2) strikes++; return end('Foul ball.'); }
    next();
    if (shot.homer) { advance(4); return end('HOME RUN!'); }
    if (d < 35) { outs++; return end('Fielded. Out!'); }
    if (Math.random() < .45) { outs++; return end('Caught. Out!'); }
    const n = d < 60 ? 1 : d < 75 ? 2 : 3;
    advance(n); end(['Single!','Double!','Triple!'][n-1]);
  }
  function step(dt) {
    t += dt;
    if (phase === 'wait') { if (t > 2 && P[arm()].type === 'bot') pitch(Math.random(), Math.random()-.5); }
    else if (phase === 'pitch') {
      if (shot.botAt && !shot.swung && t >= shot.botAt) swing(.4 + Math.random()*.6);
      if (phase === 'pitch' && t > shot.T + .25) judgePitch();
    } else {
      const k = Math.min(t/shot.T, 1);
      if (!shot.foul && !shot.homer) {
        const f = fielders.reduce((a,b) => Math.hypot(a.position.x-shot.x, a.position.z-shot.z) < Math.hypot(b.position.x-shot.x, b.position.z-shot.z) ? a : b);
        f.position.x += (shot.x-f.position.x)*dt*1.5; f.position.z += (shot.z-f.position.z)*dt*1.5;
      }
      if (k === 1 && t > shot.T + .8) judgeHit();
    }
  }
  function draw() {
    let x = 0, y = 1.5, z = -17.4;
    const want = new THREE.Vector3(.4,2.5,5.5), look = new THREE.Vector3(0,1,-14);
    if (phase === 'pitch') {
      const k = t/shot.T;
      x = shot.x*k + shot.curve*Math.sin(Math.min(k,1)*Math.PI); z = -17.4*(1-k); y = 1.8 - .9*k;
    } else if (phase === 'fly') {
      const k = Math.min(t/shot.T, 1);
      x = shot.x*k; z = shot.z*k; y = (1-k) + Math.sin(k*Math.PI)*shot.dist*.22 + (shot.homer ? k*6 : 0);
      want.set(x*.6, 5 + y*.5, z*.6 + 10); look.set(x,y,z);
    }
    ballMesh.position.set(x,y,z);
    const b = men[bat()], p = men[arm()];
    b.position.set(-.85,0,.1); b.rotation.y = Math.PI*.75; p.position.set(0,.12,-18); p.rotation.y = 0;
    const since = phase === 'pitch' && shot.swung ? t - shot.swingAt : phase === 'fly' ? t : -1;
    b.userData.arm.rotation.x = since < 0 ? 2.4 : Math.max(.2, 2.4 - since*14);
    p.userData.arm.rotation.x = phase === 'pitch' ? Math.max(0, 3 - t*10) : .3;
    b.userData.arm.children.at(-1).visible = true; p.userData.arm.children.at(-1).visible = false;
    marks.forEach((m,i) => m.material.color.set(bases[i] ? P[bat()].shirt : '#ffffff'));
    cam.position.lerp(want, .08); cam.lookAt(look);
  }
  function loop(now) {
    if (stopped) return;
    const real = Math.min((now - (last || now))/1000, .05); last = now;
    if (!done) step(phase === 'fly' && shot.homer ? real*.55 : real);
    draw();
    hud.textContent = done ? '' : phase === 'wait' ? `${P[arm()].name} pitches` : phase === 'pitch' ? `${P[bat()].name}, swing!` : '';
    R.render(scene,cam); requestAnimationFrame(loop);
  }
  return {stop() { stopped = true; R?.dispose(); R?.forceContextLoss(); }, start, act};
}
