// 3D tennis: players run on their own, you time the swing.
let Tennis;
function newTennis() {
  let stopped = false;
  let R, scene, cam, ballMesh, P, points = [0,0], games = [0,0], server = 0, level = .1, hud, msg, b = null, wait = 1, done = false, last = 0;
  const other = i => 1-i, side = i => i ? -1 : 1;
  function flat(w, d, color, x=0, y=0, z=0, h=.02) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshStandardMaterial({color, roughness:.85}));
    m.position.set(x,y,z); m.receiveShadow = true; scene.add(m); return m;
  }
  function court() {
    flat(40,50,'#2f7d4a',0,-.03); flat(8.23,23.77,'#2d6cb5');
    [-4.115,4.115].forEach(x => flat(.07,23.77,'#fff',x,.012));
    [-11.885,-6.4,6.4,11.885].forEach(z => flat(8.23,.07,'#fff',0,.012,z));
    flat(.07,12.8,'#fff',0,.012,0);
    flat(9.4,.03,'#223',0,.48,0,.86).material.opacity = .55; scene.children.at(-1).material.transparent = true;
    flat(9.4,.06,'#fff',0,.94,0,.07); [-4.7,4.7].forEach(x => flat(.12,.12,'#222',x,.5,0,1.05));
    for (let r=0;r<5;r++) flat(24,1.2,'#596579',0,.3+r*.55,-16-r*1.2,.5);
    const crowd = new THREE.InstancedMesh(new THREE.SphereGeometry(.28,12,8), new THREE.MeshStandardMaterial(), 200), o = new THREE.Object3D();
    for (let i=0;i<200;i++) { const r = i%5; o.position.set((Math.floor(i/5)-20)*.57, .85+r*.55, -16-r*1.2); o.updateMatrix(); crowd.setMatrixAt(i,o.matrix); crowd.setColorAt(i, new THREE.Color().setHSL(Math.random(),.6,.6)); }
    scene.add(crowd);
  }
  function start(canvas, list, lvl, hudEl, msgEl) {
    level = lvl; hud = hudEl; msg = msgEl;
    R = V.renderer(canvas,960,600); scene = new THREE.Scene(); scene.background = new THREE.Color('#87c3f0');
    cam = new THREE.PerspectiveCamera(45,1.6,.1,120); cam.position.set(0,6,20); cam.lookAt(0,0,-2);
    V.lights(scene,.8).castShadow = true; court();
    P = list.map((who,i) => {
      const man = V.person(who); man.rotation.y = i ? 0 : Math.PI; scene.add(man);
      const racket = new THREE.Mesh(new THREE.TorusGeometry(.17,.025,8,24), new THREE.MeshStandardMaterial({color:'#222'}));
      racket.position.y = -.72; man.userData.arm.add(racket);
      return {name:who.name, bot:who.type === 'bot', man, x:0, z:11.5*side(i), swung:0};
    });
    ballMesh = new THREE.Mesh(new THREE.SphereGeometry(.11,16,12), new THREE.MeshStandardMaterial({color:'#d7ff32'}));
    ballMesh.castShadow = true; scene.add(ballMesh);
    say(); requestAnimationFrame(loop);
  }
  function say(t='') {
    const n = [0,15,30,40];
    let s = `${n[Math.min(points[0],3)]} : ${n[Math.min(points[1],3)]}`;
    if (points[0] >= 3 && points[1] >= 3) s = points[0] === points[1] ? 'Deuce' : 'Advantage ' + P[points[0] > points[1] ? 0 : 1].name;
    msg.textContent = `${t} ${P[0].name} ${games[0]}, ${P[1].name} ${games[1]}. ${s}. ${P[server].name} serves.`;
  }
  function point(w) {
    b = null; wait = 1.6; points[w]++; SFX.play('cheer');
    if (points[w] >= 4 && points[w]-points[other(w)] >= 2) {
      games[w]++; points = [0,0]; server = other(server);
      if (games[w] === 3) { done = true; SFX.play('win'); msg.textContent = `${P[w].name} wins the match ${games[w]} : ${games[other(w)]}!`; gameOver(msg.textContent); return; }
    }
    say(`Point to ${P[w].name}.`);
  }
  // Aim at a landing spot, then pick the fastest arc that clears the net
  function strike(i, tx, tz, power) {
    const p = P[i], x = b ? b.x : p.x, y = b ? b.y : 1.4, z = b ? b.z : p.z;
    let T = 1.5 - power*.6, vy, vz;
    for (;;) {
      vz = (tz-z)/T; vy = (-y + 4.9*T*T)/T;
      const n = -z/vz;
      if (y + vy*n - 4.9*n*n > 1.1 || T > 2.5) break;
      T += .05;
    }
    b = {x, y, z, vx:(tx-x)/T, vy, vz, by:i, bounces:0};
    p.swung = .35; SFX.play('racket');
  }
  function swing(i, power=.6, spin=0) {
    if (!P || done || !P[i]) return;
    const p = P[i]; p.swung = .35;
    if (!b) { if (i === server && wait <= 0) strike(i, -p.x + spin*2, -5*side(i), power); return; }
    if (b.by === i || b.z*side(i) < 0 || Math.abs(b.z-p.z) > 2.2 || Math.abs(b.x-p.x) > 1.8 || b.y > 2.8) return;
    const early = (p.z-b.z)*side(i);            // early pulls across, late pushes wide
    strike(i, (-early*1.7 + spin*2)*side(i), -side(i)*(power > .93 ? 12.6 : 6 + power*5), power);
  }
  function step(dt) {
    if (!b) {
      wait -= dt;
      P.forEach((p,i) => { p.x += ((i === server ? 1.5*side(i) : -1.5*side(server)) - p.x)*dt*4; p.z = 11.5*side(i); });
      if (wait < -.8 && P[server].bot) swing(server, .5);
      return;
    }
    b.vy -= 9.8*dt; b.x += b.vx*dt; b.y += b.vy*dt; b.z += b.vz*dt;
    const r = P[other(b.by)];
    const dx = b.x + b.vx*.35 - r.x; r.x += Math.sign(dx)*Math.min(Math.abs(dx), 5.5*dt);
    const deep = Math.max(7, Math.min(12.5, Math.abs(b.z + b.vz*.15)))*side(other(b.by));
    r.z += Math.sign(deep-r.z)*Math.min(Math.abs(deep-r.z), 5*dt);
    if (r.bot && b.bounces === 1 && !b.tried && Math.abs(b.z-r.z) < .5) {
      b.tried = true;
      if (Math.random() > level*1.3) swing(other(b.by), .35+Math.random()*.4, (Math.random()-.5)*1.4);
    }
    if (b && b.y < .11 && b.vy < 0) {
      b.y = .11; b.vy *= -.72; b.vx *= .85; b.vz *= .85; b.bounces++; SFX.play('bounce');
      const out = Math.abs(b.x) > 4.2 || Math.abs(b.z) > 11.97 || b.z*side(b.by) > 0;
      if (b.bounces === 1 && out) point(other(b.by));
      else if (b.bounces === 2) point(b.by);
    }
  }
  function loop(now) {
    if (stopped) return;
    const dt = Math.min((now - (last || now))/1000, .05); last = now;
    if (!done) for (let i=0;i<4;i++) step(dt/4);
    P.forEach(p => { p.swung = Math.max(0, p.swung-dt); p.man.position.set(p.x - .45*(p.z > 0 ? 1 : -1), 0, p.z); p.man.userData.arm.rotation.x = p.swung ? 2.4*(1-p.swung/.35) + .3 : .3; });
    ballMesh.position.set(b ? b.x : P[server].x, b ? b.y : 1.2, b ? b.z : P[server].z - .3*side(server));
    hud.textContent = !b && !done ? 'Swing to serve' : '';
    R.render(scene,cam); requestAnimationFrame(loop);
  }
  return {stop() { stopped = true; R?.dispose(); R?.forceContextLoss(); }, start, swing};
}
