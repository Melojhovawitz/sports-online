// 3D golf on three original holes. Forward is -z, distances are in metres.
let Golf;
function newGolf() {
  let stopped = false;
  const HOLES = [
    {par:3, pin:[0,-120], sand:[[-11,-112,7]], water:[]},
    {par:4, pin:[14,-270], sand:[[2,-255,9],[28,-272,7]], water:[[-18,-150,16]]},
    {par:4, pin:[-20,-300], sand:[[-6,-292,8]], water:[[6,-190,20]]}];
  let marker, trail = [], card = [[],[]], swung = 9, power = 0, frame = 0;
  let R, scene, cam, land, P, man, ballMesh, line, hud, msg, level = .1;
  let hole = 0, turn = 0, strokes = 0, totals = [0,0], aim = 0, b, from, moving = false, done = false, wait = 0, last = 0, wind;
  const H = () => HOLES[hole], far = () => Math.hypot(H().pin[0]-b.x, H().pin[1]-b.z);
  const inside = list => list.some(([x,z,r]) => Math.hypot(b.x-x, b.z-z) < r);
  const lie = () => inside(H().sand) ? 'sand' : far() < 14 ? 'green' : Math.abs(b.x - H().pin[0]*b.z/H().pin[1]) > 20 ? 'rough' : 'fairway';
  const club = () => lie() === 'green' ? ['Putter',0] : far() > 140 ? ['Driver',200] : far() > 65 ? ['Iron',130] : ['Wedge',65];
  const reach = () => club()[1] * ({sand:.55, rough:.8}[lie()] || 1);
  function add(geo, color, x=0, y=0, z=0) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color, roughness:.9}));
    m.position.set(x,y,z); m.receiveShadow = true; land.add(m); return m;
  }
  const disc = (x,z,r,c,y) => add(new THREE.CylinderGeometry(r,r,.04,40), c, x, y, z);
  function build() {
    if (land) scene.remove(land); land = new THREE.Group(); scene.add(land);
    const [px,pz] = H().pin, len = Math.hypot(px,pz);
    add(new THREE.BoxGeometry(600,.1,800), '#2f6b32', 0,-.1,-200);
    add(new THREE.BoxGeometry(40,.04,len), '#4e9a3f', px/2,-.04,pz/2).rotation.y = Math.atan2(px,pz);
    disc(px,pz,14,'#73c256',0); disc(0,0,4,'#73c256',0);
    H().sand.forEach(([x,z,r]) => disc(x,z,r,'#e6d3a0',.01));
    H().water.forEach(([x,z,r]) => disc(x,z,r,'#2a78c9',.015).material.roughness = .05);
    add(new THREE.CylinderGeometry(.25,.25,.06,24), '#111', px,.03,pz);
    add(new THREE.CylinderGeometry(.04,.04,3,8), '#eee', px,1.5,pz);
    add(new THREE.BoxGeometry(1,.6,.04), '#e4572e', px+.5,2.7,pz);
    for (let i=0;i<90;i++) {
      const side = i%2 ? 1 : -1, x = side*(34 + (i*13)%25), z = -(i*37)%340, h = 5 + i%5;
      add(new THREE.CylinderGeometry(.3,.42,2.4,10), '#795536', x,1.1,z);
      const foliage = i%3 ? '#277b43' : '#3c914b';
      add(new THREE.ConeGeometry(2.5,h,12), foliage, x,2+h/2,z);
      add(new THREE.ConeGeometry(1.9,h*.72,12), i%2 ? '#3d9b50' : '#2f8548', x,2+h*.55,z);
    }
    // Distant tree line and course markers add depth without expensive assets.
    for (let i=0;i<36;i++) {
      const x=-90+i*5.1, z=-350-(i%4)*8, h=7+(i%5);
      add(new THREE.CylinderGeometry(.18,.28,2.5,8),'#765238',x,1.2,z);
      add(new THREE.SphereGeometry(h*.34,12,10),i%2?'#3c9251':'#2c7843',x,2.5+h*.38,z);
    }
  }
  function start(canvas, list, lvl, hudEl, msgEl) {
    P = list; level = lvl; hud = hudEl; msg = msgEl;
    R = V.renderer(canvas,960,600); scene = new THREE.Scene(); scene.background = new THREE.Color('#9fd3f5'); scene.fog = new THREE.Fog('#9fd3f5',150,500);
    cam = new THREE.PerspectiveCamera(50,1.6,.1,900); V.lights(scene,.8); V.stadiumLights(scene,[[-46,18,-90],[46,18,-90]]);
    ballMesh = new THREE.Mesh(new THREE.SphereGeometry(.12,20,16), new THREE.MeshStandardMaterial({color:'#fff'})); scene.add(ballMesh);
    line = new THREE.Mesh(new THREE.BoxGeometry(.06,.02,5), new THREE.MeshBasicMaterial({color:'#ffd23f'})); scene.add(line);
    marker = new THREE.Mesh(new THREE.TorusGeometry(1.4,.18,8,32), new THREE.MeshBasicMaterial({color:'#ff2d55'})); marker.rotation.x = Math.PI/2; marker.visible = false; scene.add(marker);
    trail = [...Array(14)].map((_,i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.1,8,6), new THREE.MeshBasicMaterial({color:'#ffffff', transparent:true, opacity:.7-i*.045})); scene.add(m); return m; });
    build(); tee(); requestAnimationFrame(loop);
  }
  function tee() {
    strokes = 0; b = {x:0,y:0,z:0,vx:0,vy:0,vz:0};
    wind = [Math.round(Math.random()*8-4), Math.round(Math.random()*6-3)];
    if (man) scene.remove(man); man = V.person(P[turn]); scene.add(man);
    const club3d = new THREE.Group(), metal = new THREE.MeshStandardMaterial({color:'#cfd6dd', metalness:.8, roughness:.25});
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.75,8), metal); shaft.position.y = -.88;
    const head = new THREE.Mesh(new THREE.BoxGeometry(.2,.08,.1), metal); head.position.set(.05,-1.26,0);
    club3d.add(shaft, head); man.userData.arm.add(club3d);
    ready(`${P[turn].name} tees off.`);
  }
  function ready(text) {
    moving = false; wait = 1.5; if (marker) marker.visible = false; b.vx = b.vy = b.vz = b.y = 0;
    aim = Math.atan2(H().pin[0]-b.x, b.z-H().pin[1]);
    msg.textContent = [text, `Hole ${hole+1}, par ${H().par}. Strokes ${strokes}.`, `Totals: ${P.map((p,i) => p.name + ' ' + totals[i]).join(', ')}.`].filter(Boolean).join(' ');
  }
  function hit(strength) {
    if (moving || done) return;
    power = strength; swung = 0;
    const dx = Math.sin(aim), dz = -Math.cos(aim);
    from = {x:b.x, z:b.z};
    if (club()[0] === 'Putter') { b.vx = dx*power*12; b.vz = dz*power*12; }
    else { const c = reach()*power, T = 1.5 + c/70; b.vx = dx*c/T; b.vz = dz*c/T; b.vy = 4.9*T; b.y = .01;
      marker.position.set(b.x + b.vx*T + wind[0]*.175*T*T, .1, b.z + b.vz*T - wind[1]*.175*T*T); marker.visible = true; }
    strokes++; moving = true; SFX.play('racket');
  }
  function act(i, m) {
    if (!P || done || moving || P[turn].type === 'bot' || (i != null && P[1] && P[1].type !== 'bot' && i !== turn)) return;
    if (m.t === 'move') aim += Math.sign(m.d) * (club()[0] === 'Putter' ? .012 : .035);
    if (m.t === 'throw') hit(Math.max(.05, Math.min(1, m.power)));
  }
  function holed(sunk) {
    totals[turn] += strokes; card[turn][hole] = strokes; SFX.play(sunk ? 'cheer' : 'bounce');
    const d = strokes - H().par;
    const word = !sunk ? 'Stroke limit.' : strokes === 1 ? 'Hole in one!' : ({'-2':'Eagle!','-1':'Birdie!',0:'Par.',1:'Bogey.',2:'Double bogey.'}[d] || `${strokes} strokes.`);
    if (++turn === P.length) { turn = 0; hole++; if (hole < HOLES.length) build(); }
    if (hole === HOLES.length) {
      done = true; moving = false; SFX.play('win');
      msg.textContent = `${word} Scorecard: ${P.map((p,i) => `${p.name} ${card[i].join(' + ')} = ${totals[i]}`).join('; ')}. Lowest score wins.`; gameOver(msg.textContent); return;
    }
    tee(); msg.textContent = word + ' ' + msg.textContent;
  }
  function step(dt) {
    const air = b.y > 0 || b.vy > 0;
    b.x += b.vx*dt; b.z += b.vz*dt;
    if (air) {
      b.vx += wind[0]*.35*dt; b.vz -= wind[1]*.35*dt; b.vy -= 9.8*dt; b.y += b.vy*dt;
      if (b.y > 0) return;
      b.y = 0; SFX.play('bounce');
      const soft = lie() === 'sand';
      b.vy = b.vy < -8 && !soft ? -b.vy*.3 : 0; b.vx *= soft ? 0 : .4; b.vz *= soft ? 0 : .4;
    }
    if (inside(H().water) || Math.abs(b.x) > 70 || b.z < H().pin[1]-60 || b.z > 30) {
      if (b.y > 0 || b.vy > 0) return;
      strokes++; b.x = from.x; b.z = from.z;
      return strokes >= 10 ? holed(false) : ready('Penalty! Replay from the last spot.');
    }
    const v = Math.hypot(b.vx,b.vz);
    if (far() < .5 && v < 6 && b.y === 0 && b.vy === 0) return holed(true);
    if (b.vy > 0) return;
    const slow = Math.max(0, v - ({green:2.2, fairway:5, rough:9, sand:30}[lie()])*dt);
    if (slow < .05) return strokes >= 10 ? holed(false) : ready('');
    b.vx *= slow/v; b.vz *= slow/v;
  }
  function bot() {
    const e = () => (Math.random()-.5)*level;
    aim += e()*.4;
    const putt = club()[0] === 'Putter';
    hit(Math.min(1, (putt ? Math.sqrt(4.4*(far()+.6))/12 : (far()-4)/reach()) * (1 + e()*.8)));
  }
  function loop(now) {
    if (stopped) return;
    const dt = Math.min((now - (last || now))/1000, .05); last = now;
    if (!done) {
      if (moving) for (let i=0;i<4 && moving;i++) step(dt/4);
      else if ((wait -= dt) < 0 && P[turn].type === 'bot') bot();
    }
    const dx = Math.sin(aim), dz = -Math.cos(aim), putt = !done && club()[0] === 'Putter';
    ballMesh.position.set(b.x, b.y+.12, b.z);
    line.visible = !moving && !done; line.position.set(b.x+dx*4, .06, b.z+dz*4); line.rotation.y = -aim;
    if (!moving) {
      man.position.set(b.x - .9*Math.cos(aim), Math.abs(Math.sin(now/540))*.012, b.z - .9*Math.sin(aim));
      man.rotation.y = Math.PI/2 - aim; man.rotation.z = Math.sin(now/620)*.012;
    }
    const held = !moving && window.charging ? Math.min(1, (performance.now()-window.charging)/1200) : 0;
    swung += dt;
    const arm = man.userData.arm;
    arm.rotation.x = -.45;
    arm.rotation.z = held ? -2.3*held : swung < .35 ? -2.3*power + (2.3*power + 2.2)*(swung/.35) : moving ? 2.2 : 0;
    const meter = document.getElementById('meter'); meter.hidden = !held; meter.firstElementChild.style.width = held*100 + '%';
    const back = moving ? (putt ? 4 : 11) : putt ? 4 : 8;
    cam.position.lerp(new THREE.Vector3(b.x - dx*back, (putt ? 2.2 : 3.5) + b.y*.8, b.z - dz*back), moving ? .12 : .08);
    cam.lookAt(b.x + (moving ? 0 : dx*8), b.y, b.z + (moving ? 0 : dz*8));
    ballMesh.scale.setScalar(Math.max(1, cam.position.distanceTo(ballMesh.position)/9));
    if (frame++ % 3 === 0) for (let i=trail.length-1;i>=0;i--) trail[i].position.copy(i ? trail[i-1].position : ballMesh.position);
    trail.forEach(m => m.visible = moving && b.y > .5);
    hud.textContent = done ? '' : `${moving ? 'Power ' + Math.round(power*100) + '%. ' : ''}${club()[0]}. ${Math.round(far())} m to the hole. Lie: ${lie()}. Wind: ${Math.abs(wind[0])} ${wind[0] < 0 ? 'left' : 'right'}, ${Math.abs(wind[1])} ${wind[1] < 0 ? 'against' : 'behind'}.`;
    R.render(scene,cam); requestAnimationFrame(loop);
  }
  return {stop() { stopped = true; document.getElementById('meter').hidden = true; R?.dispose(); R?.forceContextLoss(); }, start, act};
}
