// 3D boxing: swing to punch, move buttons to dodge, hold still to guard.
let Boxing;
function newBoxing() {
  let stopped = false;
  let R, scene, cam, F, ref, hud, msg, level = .1, round = 1, clock = 45, rest = 2, done = false, last = 0;
  function add(geo, color, x=0, y=0, z=0) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color, roughness:.7}));
    m.position.set(x,y,z); m.receiveShadow = true; scene.add(m); return m;
  }
  const box = (w,h,d,c,x,y,z) => add(new THREE.BoxGeometry(w,h,d),c,x,y,z);
  function arena() {
    box(5,.3,5,'#c9d4e5',0,-.15,0); box(5.4,.5,5.4,'#1e293b',0,-.56,0); box(40,.1,40,'#0f172a',0,-.85,0);
    for (const x of [-2.4,2.4]) for (const z of [-2.4,2.4]) add(new THREE.CylinderGeometry(.08,.08,1.5,16), x*z > 0 ? '#e4572e' : '#2563eb', x,.75,z);
    [.55,.9,1.25].forEach(y => [-2.4,2.4].forEach(s => { box(4.8,.035,.035,'#fff',0,y,-2.4); box(.035,.035,4.8,'#fff',s,y,0); }));
    for (let i=0;i<180;i++) { const a = i*.21, r = 7 + i%4*1.3; add(new THREE.SphereGeometry(.3,10,8), `hsl(${i*47%360},45%,45%)`, Math.cos(a)*r, .1+i%4*.55, Math.sin(a)*r-2); }
  }
  function start(canvas, list, lvl, hudEl, msgEl) {
    level = lvl; hud = hudEl; msg = msgEl;
    R = V.renderer(canvas,960,600); scene = new THREE.Scene(); scene.background = new THREE.Color('#0b1020');
    cam = new THREE.PerspectiveCamera(45,1.6,.1,80); cam.position.set(3.4,2.5,2.6); cam.lookAt(0,1,-.1);
    V.lights(scene,.9); arena();
    F = list.map((who,i) => {
      const man = V.person(who); scene.add(man);
      const arms = man.children.filter(c => c.type === 'Group');
      arms.forEach(a => { const g = new THREE.Mesh(new THREE.SphereGeometry(.14,20,16), new THREE.MeshStandardMaterial({color: i ? '#2563eb' : '#e4572e', roughness:.25})); g.position.y = -.52; a.add(g); });
      return {name:who.name, bot:who.type === 'bot', man, arms, hp:100, sta:100, downs:0, down:0, punch:0, idle:1, dodge:0, dodgeWait:0, side:1, hand:0, score:0, next:1};
    });
    ref = V.person({shirt:'#f8fafc', pants:'#111827', style:'Bald'}); ref.position.set(-1.7,0,0); ref.rotation.y = Math.PI/2; scene.add(ref);
    msg.textContent = 'Round 1. Get ready!'; requestAnimationFrame(loop);
  }
  function act(i, m) {
    const a = F?.[i], o = F?.[1-i];
    if (!a || done || rest > 0 || a.down > 0 || o.down > 0) return;
    if (m.t === 'move' && a.dodgeWait <= 0) { a.dodge = .45; a.dodgeWait = .9; a.side = Math.sign(m.d) || 1; }
    if (m.t === 'throw' && a.punch <= 0) {
      const power = Math.max(.1, Math.min(1, m.power));
      a.power = (5 + power*10) * (a.sta < 20 ? .4 : 1); a.sta = Math.max(0, a.sta - 6 - power*10);
      a.punch = .45; a.landed = false; a.idle = 0; a.hand ^= 1;
      if (o.bot && o.dodgeWait <= 0 && Math.random() < .5 - level*1.5) { o.dodge = .45; o.dodgeWait = .9; o.side = Math.random() < .5 ? -1 : 1; }
    }
  }
  function land(a, o) {
    a.landed = true;
    if (o.dodge > 0) { msg.textContent = `${o.name} dodges!`; return; }
    const guard = o.idle > .6, dmg = a.power * (guard ? .4 : 1);
    o.hp -= dmg; a.score += dmg; SFX.play(guard ? 'bounce' : 'pin');
    msg.textContent = guard ? `${o.name} blocks.` : `${a.name} lands a hit!`;
    if (o.hp > 0) return;
    o.hp = 0; SFX.play('cheer');
    if (++o.downs === 3) return finish(`Knockout! ${a.name} wins.`);
    o.down = 3; msg.textContent = `${o.name} is down!`;
  }
  function finish(text) { done = true; msg.textContent = text; gameOver(msg.textContent); SFX.play('win'); }
  function step(dt) {
    if (rest > 0) { if ((rest -= dt) <= 0) { SFX.play('racket'); msg.textContent = 'Fight!'; } return; }
    const counting = F.some(f => f.down > 0);
    if (!counting) clock -= dt;
    F.forEach((a,i) => {
      if (a.down > 0) { if ((a.down -= dt) <= 0) { a.hp = 50; msg.textContent = 'Fight!'; } return; }
      a.punch -= dt; a.dodge -= dt; a.dodgeWait -= dt; a.idle += dt; a.sta = Math.min(100, a.sta + 12*dt);
      if (!done && a.punch > 0 && a.punch < .23 && !a.landed) land(a, F[1-i]);
      if (a.bot && !counting && (a.next -= dt) <= 0) { a.next = .4 + Math.random()*(.8 + level*8); act(i, {t:'throw', power:.3 + Math.random()*.7}); }
    });
    if (clock <= 0 && !done) {
      SFX.play('racket');
      if (round === 3) { const [a,b] = F; return finish(Math.round(a.score) === Math.round(b.score) ? 'Draw!' : `${(a.score > b.score ? a : b).name} wins on points.`); }
      round++; clock = 45; rest = 3; F.forEach(f => { f.hp = Math.min(100, f.hp+25); f.sta = 100; });
      msg.textContent = `Round ${round}. Get ready!`;
    }
  }
  function loop(now) {
    if (stopped) return;
    const dt = Math.min((now - (last || now))/1000, .05); last = now;
    if (!done) step(dt);
    F.forEach((a,i) => {
      const dir = i ? 1 : -1, reach = a.punch > 0 ? Math.sin((1 - a.punch/.45)*Math.PI) : 0;
      a.man.position.set(a.dodge > 0 ? a.side*.4 : 0, a.down > 0 ? .15 : Math.abs(Math.sin(now/220+i))*.03, -dir*(.65 - reach*.15));
      a.man.rotation.set(a.down > 0 || (done && !a.hp) ? -1.45 : 0, i ? 0 : Math.PI, 0, 'YXZ');
      a.arms.forEach((arm,k) => arm.rotation.x = k === a.hand && reach ? -1.1 - reach*.55 : a.idle > .6 ? -1.15 : -.5);
    });
    hud.textContent = `Round ${round}  ${Math.max(0, Math.ceil(clock))}s  |  ` + F.map(f => `${f.name}: health ${Math.ceil(f.hp)}, stamina ${Math.round(f.sta)}`).join('  |  ');
    R.render(scene,cam); requestAnimationFrame(loop);
  }
  return {stop() { stopped = true; R?.dispose(); R?.forceContextLoss(); }, start, act};
}
