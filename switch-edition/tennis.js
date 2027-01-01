// 3D tennis: players position themselves, you time the swing.
let Tennis;
function newTennis() {
  let stopped = false, R, scene, cam, ballMesh, shadow, P, hud, msg, level = .1, b = null, wait = 1, done = false, last = 0, fault = 0;
  let points = [0,0], games = [0,0], server = 0;
  const other = i => 1-i, side = i => i ? -1 : 1, clamp = (v,a,z) => Math.max(a, Math.min(z,v));
  const mat = (color, o={}) => new THREE.MeshStandardMaterial({color, roughness:.8, ...o});
  function add(geo, m, x=0, y=0, z=0) { const o = new THREE.Mesh(geo, m); o.position.set(x,y,z); o.receiveShadow = true; scene.add(o); return o; }
  const flat = (w,d,c,x=0,y=0,z=0,h=.02) => add(new THREE.BoxGeometry(w,h,d), mat(c), x,y,z);
  function court() {
    flat(40,50,'#5fae5a',0,-.03); flat(8.23,23.77,'#2f86c8');
    [-4.115,4.115].forEach(x => flat(.09,23.77,'#fff',x,.012));
    [-11.885,-6.4,6.4,11.885].forEach(z => flat(8.23,.09,'#fff',0,.012,z));
    flat(.09,12.8,'#fff',0,.012,0);
    add(new THREE.BoxGeometry(9.4,.86,.03), mat('#1d3247',{transparent:true,opacity:.5}), 0,.45,0);
    flat(9.4,.07,'#fff',0,.92,0,.08); [-4.7,4.7].forEach(x => flat(.14,.14,'#333',x,.52,0,1.08));
    const head = new THREE.SphereGeometry(.28,12,8), body = new THREE.CylinderGeometry(.22,.3,.5,10);
    const shirts = ['#e4572e','#ffd23f','#009ac7','#7b5ea7','#ffffff'].map(c => mat(c)), skin = mat('#d9a47a');
    for (let r=0;r<5;r++) {
      flat(24,1.2,'#dfe8f0',0,.25+r*.55,-16-r*1.2,.5);
      for (let i=0;i<30;i++) { const x = (i-14.5)*.75; add(body, shirts[(i*7+r*3)%5], x,.75+r*.55,-16-r*1.2); add(head, skin, x,1.22+r*.55,-16-r*1.2); }
    }
  }
  function racket() {
    const g = new THREE.Group(), grip = mat('#222'), frame = mat('#e4572e');
    const part = (geo, m, z) => { const o = new THREE.Mesh(geo,m); o.position.z = z; g.add(o); return o; };
    part(new THREE.CylinderGeometry(.03,.03,.3,10), grip, .12).rotation.x = Math.PI/2;
    const hoop = part(new THREE.TorusGeometry(.19,.028,8,28), frame, .45); hoop.rotation.x = Math.PI/2; hoop.scale.y = 1.25;
    g.position.y = -.52; return g;
  }
  function start(canvas, list, lvl, hudEl, msgEl) {
    level = lvl; hud = hudEl; msg = msgEl;
    R = V.renderer(canvas,960,600); scene = new THREE.Scene(); scene.background = new THREE.Color('#aee0ff');
    cam = new THREE.PerspectiveCamera(42,1.6,.1,120); cam.position.set(0,5.5,19);
    V.lights(scene,.9).castShadow = true; court();
    P = list.map((who,i) => {
      const man = V.person(who); man.rotation.y = i ? 0 : Math.PI; scene.add(man); man.userData.arm.add(racket());
      return {name:who.name, bot:who.type === 'bot', man, x:0, z:11.8*side(i), swing:0, cool:0, back:false};
    });
    ballMesh = add(new THREE.SphereGeometry(.17,18,14), mat('#dcff2e',{emissive:'#5c7000'})); ballMesh.castShadow = true;
    shadow = add(new THREE.CylinderGeometry(.2,.2,.005,20), new THREE.MeshBasicMaterial({color:'#000', transparent:true, opacity:.35}));
    say(); requestAnimationFrame(loop);
  }
  function score() {
    const [a,c] = points;
    if (a >= 3 && c >= 3) return a === c ? 'Deuce' : 'Advantage ' + P[a > c ? 0 : 1].name;
    return `${[0,15,30,40][a]} - ${[0,15,30,40][c]}`;
  }
  function say(t='') {
    msg.textContent = [t, `Games: ${P[0].name} ${games[0]}, ${P[1].name} ${games[1]}.`, `Points: ${score()}.`, `${P[server].name} to serve${fault ? ' (second serve)' : ''}.`].filter(Boolean).join(' ');
  }
  function point(w, why) {
    b = null; wait = 1.6; fault = 0; points[w]++; SFX.play('cheer');
    if (points[w] >= 4 && points[w]-points[other(w)] >= 2) {
      games[w]++; points = [0,0]; server = other(server);
      if (games[w] === 3) { done = true; SFX.play('win'); msg.textContent = `${P[w].name} wins the match ${games[w]} : ${games[other(w)]}!`; gameOver(msg.textContent); return; }
    }
    say(`${why} Point to ${P[w].name}.`);
  }
  function badServe(why) {
    if (fault) return point(other(server), 'Double fault!');
    fault = 1; b = null; wait = 1.2; say(why);
  }
  const serveX = () => 1.6*side(server)*((points[0]+points[1])%2 ? -1 : 1);
  // Launch towards a landing spot. A clean hit gets an arc that clears the net.
  function strike(i, x, y, z, tx, tz, power, dip, serve) {
    let T = 1.35 - power*.55, vy, vz;
    for (;;) {
      vz = (tz-z)/T; vy = (.11 - y + 4.9*T*T)/T;
      const n = -z/vz;
      if (y + vy*n - 4.9*n*n > 1.15 || T > 2.5) break;
      T += .04;
    }
    b = {x, y, z, vx:(tx-x)/T, vy:vy-dip, vz, by:i, bounces:0, serve};
    SFX.play('racket');
  }
  // seconds until the ball is level with the player (negative once it has passed)
  const timeTo = p => (p.z - b.z)/b.vz;
  function swing(i, power=.6, spin=0) {
    const p = P?.[i];
    if (!p || done || p.cool > 0) return;
    p.swing = .3; p.cool = .35; SFX.play('click');
    if (!b) {
      if (i !== server || wait > 0) return;
      const wild = Math.max(0, power-.75) * (fault ? .35 : 1);
      const tx = -Math.sign(serveX())*(2 + spin*1.6) + (Math.random()-.5)*wild*10;
      return strike(i, p.x, 2.4, p.z, tx, -side(i)*(4.6 + power + Math.random()*wild*9), power, 0, true);
    }
    if (b.by === i) return;
    const t = timeTo(p);
    if ((b.serve && !b.bounces) || Math.abs(t) > .17 || Math.abs(b.x-p.x) > 1.9 || b.y > 2.8) { p.cool = .9; return; }   // a whiff costs you
    const poor = Math.abs(t) > .11;
    p.back = (b.x - p.x)*side(i) < 0;
    const tx = (-t*22 + spin*2.5)*side(i) + (poor ? (Math.random()-.5)*4 : 0);   // early pulls across, late pushes wide
    strike(i, b.x, Math.max(b.y,.4), b.z, tx, -side(i)*(power > .93 ? 12.4 : 7 + power*4.2), power, poor ? Math.random()*1.6 : 0, false);
  }
  function move(p, x, z, dt) {
    p.x += clamp(x-p.x, -5.5*dt, 5.5*dt); p.z += clamp(z-p.z, -4.5*dt, 4.5*dt);
  }
  function step(dt) {
    P.forEach(p => { p.cool -= dt; p.swing = Math.max(0, p.swing-dt); });
    if (!b) {
      wait -= dt;
      P.forEach((p,i) => move(p, i === server ? serveX() : -serveX(), 11.8*side(i), dt*2));
      if (wait < -.8 && P[server].bot) swing(server, .45 + Math.random()*.4);
      return;
    }
    const was = b.z;
    b.vy -= 9.8*dt; b.x += b.vx*dt; b.y += b.vy*dt; b.z += b.vz*dt;
    if (was*b.z <= 0 && b.y < .98) return b.serve ? badServe('Net! Fault.') : point(other(b.by), 'Into the net!');
    const i = other(b.by), r = P[i];
    // stay by the baseline, stepping in only for short balls
    const fall = (b.vy + Math.sqrt(b.vy*b.vy + 19.6*Math.max(0,b.y-.11)))/9.8;
    const land = b.bounces ? 9 : Math.abs(b.z + b.vz*fall);
    const depth = land < 6 ? Math.max(4, land+2.2) : clamp(land+2.8, 10, 12.4);
    const reachT = Math.max(0, timeTo(r));
    move(r, clamp(b.x + b.vx*reachT, -5.5, 5.5), depth*side(i), dt);
    if (r.bot && !b.tried && (!b.serve || b.bounces) && timeTo(r) < .03) {
      b.tried = true;
      if (Math.random() > level*1.2) { r.cool = 0; swing(i, .3 + Math.random()*.5, (Math.random()-.5)*1.2); }
    }
    if (b && b.y < .11 && b.vy < 0) {
      b.y = .11; b.vy *= -.72; b.vx *= .82; b.vz *= .82; b.bounces++; SFX.play('bounce');
      if (b.bounces === 2) return point(b.by, '');
      if (b.serve) {
        const ok = Math.abs(b.z) <= 6.48 && b.z*side(b.by) < 0 && b.x*serveX() <= 0 && Math.abs(b.x) <= 4.18;
        if (!ok) badServe('Fault!'); else fault = 0;
      } else if (Math.abs(b.x) > 4.2 || Math.abs(b.z) > 11.97 || b.z*side(b.by) > 0) point(other(b.by), 'Out!');
    }
  }
  function loop(now) {
    if (stopped) return;
    const dt = Math.min((now - (last || now))/1000, .05); last = now;
    if (!done) for (let i=0;i<4;i++) step(dt/4);
    P.forEach((p,i) => {
      const idle = Math.sin(now/520 + i*1.7);
      p.man.position.set(p.x - .5*side(i), Math.abs(idle)*.012, p.z);
      p.man.rotation.z = idle*.012;
      const arm = p.man.userData.arm, k = p.swing ? 1 - p.swing/.3 : -1;
      arm.rotation.x = k < 0 ? -.48 + idle*.035 : 1.1 - 3*k;
      arm.rotation.z = k < 0 ? .25 : (p.back ? -.9 + 1.8*k : 1.2 - 1.2*k);
    });
    const s = P[server];
    ballMesh.position.set(b ? b.x : s.x, b ? b.y : 1.3, b ? b.z : s.z - .4*side(server));
    shadow.position.set(ballMesh.position.x, .02, ballMesh.position.z);
    cam.position.x += (P[0].x*.35 - cam.position.x)*.06; cam.lookAt(cam.position.x*.5, 0, -1);
    hud.textContent = !b && !done && wait <= 0 ? `${s.name}, swing to serve` : '';
    R.render(scene,cam); requestAnimationFrame(loop);
  }
  return {stop() { stopped = true; R?.dispose(); R?.forceContextLoss(); }, start, swing};
}
