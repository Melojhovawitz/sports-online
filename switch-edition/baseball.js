// 3D baseball: you pitch and bat, fielding and running are automatic.
let Baseball;
function newBaseball() {
  let stopped = false;
  const HOMES = [[15,-22],[7,-33],[-7,-33],[-15,-22],[28,-52],[0,-62],[-28,-52]], BASES = [[0,0],[19.4,-19.4],[0,-38.8],[-19.4,-19.4],[0,0]];
  let spots = HOMES.map(h => [...h]), runners = [], pool = [], trail = [], frame = 0;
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
    V.stadiumLights(scene,[[-58,24,-68],[58,24,-68],[-58,24,12],[58,24,12]]);
    V.addStadiumSign(scene,'SPORTS ONLINE • BALLPARK',0,24,-69,'#168fc8');
    const scorePanel = new THREE.Mesh(new THREE.BoxGeometry(20,5,.8),new THREE.MeshStandardMaterial({color:'#12344d',roughness:.5,metalness:.25}));
    scorePanel.position.set(0,13,-82); scene.add(scorePanel);
    const scoreGlow = new THREE.PointLight('#38c8ff',1.2,28); scoreGlow.position.set(0,13,-79); scene.add(scoreGlow);
    men = list.map(w => { const m = V.person(w); scene.add(m); return m; });
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(.06,.03,.95,16), new THREE.MeshStandardMaterial({color:'#c8944f'}));
    stick.position.set(0,-.9,.1); men.forEach(m => m.userData.arm.add(stick.clone()));
    fielders = HOMES.map(([x,z]) => { const m = V.person({shirt:'#e2e8f0'}); m.position.set(x,0,z); scene.add(m); return m; });
    pool = [0,1,2,3,4].map(() => { const m = V.person({shirt:'#ffd23f', hat:'Cap'}); m.visible = false; scene.add(m); return m; });
    const zone = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(.56,.75)), new THREE.LineBasicMaterial({color:'#ffffff'}));
    zone.position.set(0,.95,0); scene.add(zone);
    trail = [...Array(8)].map((_,i) => add(new THREE.SphereGeometry(.13-i*.012,8,6),'#ffe066'));
    ballMesh = add(new THREE.SphereGeometry(.17,16,12),'#ffffff'); ballMesh.castShadow = true;
    reset(); say('Play ball!'); requestAnimationFrame(loop);
  }
  function say(text) {
    const on = ['1st','2nd','3rd'].filter((_,i) => bases[i]).join(', ') || 'empty';
    msg.textContent = `${text} ${P[0].name} ${runs[0]}, ${P[1].name} ${runs[1]}. ${half%2 ? 'Bottom' : 'Top'} ${inning()}. Balls ${balls}, strikes ${strikes}, outs ${outs}. Bases: ${on}.`;
  }
  function reset() { phase = 'wait'; t = 0; spots = HOMES.map(h => [...h]); }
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
    shot = {dist, angle, early: e < 0, foul: Math.abs(angle) > .78, T: .8 + dist/35, x: Math.sin(angle)*dist, z: -Math.cos(angle)*dist, homer: dist >= 99 && Math.abs(angle) <= .78};
    let best = 0, gap = 1e9;
    HOMES.forEach(([x,z],i) => { const d = Math.hypot(x-shot.x, z-shot.z); if (d < gap) { gap = d; best = i; } });
    shot.who = best; shot.caught = !shot.homer && !shot.foul && gap <= 1.2 + Math.max(0, shot.T-.5)*6;
    SFX.play(shot.homer ? 'cheer' : 'pin');
  }
  function advance(n, walk) {
    let r = 0, forced = true;
    for (let base=1; base<=3; base++) {
      const who = runners.find(q => q.goal === base);
      if (!walk) continue;
      if (!who) forced = false; else if (forced) who.goal++;
    }
    if (!walk) runners.forEach(q => q.goal += n);
    runners.push({at:0, goal: walk ? 1 : n});
    if (walk) { if (bases[0]) { if (bases[1]) { if (bases[2]) r++; bases[2] = 1; } bases[1] = 1; } bases[0] = 1; }
    else {
      for (let i=2;i>=0;i--) if (bases[i]) { bases[i] = 0; if (i+n > 2) r++; else bases[i+n] = 1; }
      if (n > 3) r++; else bases[n-1] = 1;
    }
    runs[bat()] += r; if (r) SFX.play('cheer');
  }
  function end(text) {
    if (outs === 3) { half++; outs = balls = strikes = 0; bases = [0,0,0]; runners = []; text += ' Switch sides.'; }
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
    if (shot.swung || Math.abs(shot.x) < .28) { if (++strikes === 3) { outs++; next(); return end('Strikeout!'); } return end(!shot.swung ? 'Strike.' : shot.swingAt < shot.T - .15 ? 'Too early! Strike.' : shot.swingAt > shot.T + .15 ? 'Too late! Strike.' : 'Missed! Strike.'); }
    if (++balls === 4) { advance(1, true); next(); return end('Walk.'); }
    end('Ball.');
  }
  function judgeHit() {
    const d = shot.dist;
    if (shot.foul) { if (strikes < 2) strikes++; return end('Foul ball.'); }
    next();
    if (shot.homer) { advance(4); return end('HOME RUN!'); }
    if (shot.caught) { outs++; return end(d < 35 ? 'Ground out!' : 'Caught! Out!'); }
    const n = d < 55 ? 1 : d < 85 ? 2 : 3;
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
      if (!shot.foul && !shot.homer && t > .45) {
        const f = spots[shot.who], dx = shot.x-f[0], dz = shot.z-f[1], d = Math.hypot(dx,dz), go = Math.min(d, 6*dt);
        if (d > .01) { f[0] += dx/d*go; f[1] += dz/d*go; }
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
      x = shot.x*k; z = shot.z*k; y = (1-k) + Math.sin(k*Math.PI)*(shot.dist < 35 ? 1.5 : shot.dist*.15) + (shot.homer ? k*6 : 0) + .15;
      want.set(x*.55, 7 + y*.6, z*.55 + 14); look.set(x, y*.7, z);
    }
    ballMesh.position.set(x,y,z);
    const b = men[bat()], p = men[arm()];
    b.position.set(-.85,0,.1); b.rotation.y = Math.PI*.75; p.position.set(0,.12,-18); p.rotation.y = 0;
    const since = phase === 'pitch' && shot.swung ? t - shot.swingAt : phase === 'fly' ? t : -1;
    b.userData.arm.rotation.x = since < 0 ? 2.4 : Math.max(.2, 2.4 - since*14);
    p.userData.arm.rotation.x = phase === 'pitch' ? Math.max(0, 3 - t*10) : .3;
    b.userData.arm.children.at(-1).visible = true; p.userData.arm.children.at(-1).visible = false;
    marks.forEach((m,i) => m.material.color.set(bases[i] ? P[bat()].shirt : '#ffffff'));
    cam.position.lerp(want, .12); cam.lookAt(look);
    fielders.forEach((m,i) => {
      m.position.set(spots[i][0], Math.abs(Math.sin(t*2.1+i))*.012, spots[i][1]);
      m.rotation.z = Math.sin(t*1.4+i)*.012;
    });
    men.forEach((m,i) => {
      if (i !== bat() && phase === 'wait') m.rotation.z = Math.sin(t*1.8+i)*.018;
    });
    trail.forEach((m,i) => { const prev = i ? trail[i-1] : ballMesh; m.visible = phase !== 'wait'; if (frame % 2 === 0) m.position.copy(prev.position); });
    frame++;
    runners = runners.filter(q => q.at < 4);
    pool.forEach((m,i) => {
      const q = runners[i]; m.visible = !!q; if (!q) return;
      q.at = Math.min(q.goal, q.at + .025, 4);
      const n = Math.min(3, Math.floor(q.at)), k = q.at - n, a = BASES[n], b = BASES[n+1];
      m.position.set(a[0] + (b[0]-a[0])*k + .8, q.goal > q.at ? Math.abs(Math.sin(q.at*18))*.15 : 0, a[1] + (b[1]-a[1])*k);
      m.rotation.y = Math.atan2(b[0]-a[0], b[1]-a[1]);
    });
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
