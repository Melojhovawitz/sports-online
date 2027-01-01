// 3D boxing: hold and release to punch, hold block to guard, move to dodge.
let Boxing;
function newBoxing() {
  let stopped = false, R, scene, cam, F, ref, spark, hud, msg, level = .1, round = 1, clock = 45, rest = 2, done = false, last = 0, shake = 0;
  const mat = (color, o={}) => new THREE.MeshStandardMaterial({color, roughness:.7, ...o});
  function add(geo, m, x=0, y=0, z=0) { const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m); o.position.set(x,y,z); o.receiveShadow = true; scene.add(o); return o; }
  const box = (w,h,d,c,x,y,z) => add(new THREE.BoxGeometry(w,h,d),c,x,y,z);
  function arena() {
    box(5,.3,5,'#eaf4ff',0,-.15,0); box(5.4,.5,5.4,'#009ac7',0,-.56,0); box(40,.1,40,'#c98f5a',0,-.85,0);
    for (const x of [-2.4,2.4]) for (const z of [-2.4,2.4]) {
      add(new THREE.CylinderGeometry(.09,.09,1.65,20), x*z > 0 ? '#ff7968' : '#258ed0', x,.82,z);
      box(.3,.38,.22,x*z>0?'#ff7968':'#258ed0',x,.92,z);
    }
    [.48,.82,1.16,1.48].forEach((y,i) => {
      [-2.4,2.4].forEach(side => {
        const rope=add(new THREE.CylinderGeometry(.025,.025,4.8,10),'#f8fbff',0,y,-2.4);
        rope.rotation.z=Math.PI/2;
        const rope2=add(new THREE.CylinderGeometry(.025,.025,4.8,10),'#f8fbff',side,y,0);
        rope2.rotation.x=Math.PI/2;
      });
    });
    box(3.8,.025,3.8,'#dceeff',0,.018,0);
    const head = new THREE.SphereGeometry(.22,12,8), body = new THREE.CylinderGeometry(.18,.26,.5,10);
    const shirts = ['#e4572e','#ffd23f','#009ac7','#7b5ea7','#5fae5a'].map(c => mat(c)), skin = mat('#d9a47a');
    for (let i=0;i<110;i++) {
      const row = i%3, a = Math.PI*.55 + (i/110)*Math.PI*1.25, r = 6 + row*1.1, x = Math.cos(a)*r, z = Math.sin(a)*r, y = -.4 + row*.6;
      add(body, shirts[i%5], x,y,z); add(head, skin, x,y+.45,z);
    }
  }
  function start(canvas, list, lvl, hudEl, msgEl) {
    level = lvl; hud = hudEl; msg = msgEl;
    R = V.renderer(canvas,960,600); scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe6ff');
    cam = new THREE.PerspectiveCamera(45,1.6,.1,80); V.lights(scene,1); arena();
    V.stadiumLights(scene,[[-7,8,-7],[7,8,-7],[-7,8,7],[7,8,7]]);
    V.addStadiumSign(scene,'SPORTS ONLINE • ARENA',0,5.5,-8,'#168fc8');
    F = list.map((who,i) => {
      const man = V.person(who); scene.add(man);
      const arms = man.children.filter(c => c.type === 'Group'), color = i ? '#2563eb' : '#e4572e';
      arms.forEach(a => { const g = new THREE.Mesh(new THREE.SphereGeometry(.16,20,16), mat(color,{roughness:.25})); g.position.y = -.54; a.add(g); });
      const bar = (c,h) => add(new THREE.BoxGeometry(.8,h,.02), new THREE.MeshBasicMaterial({color:c}));
      return {name:who.name, bot:who.type === 'bot', man, arms, hpBar:bar('#3ecf5a',.09), staBar:bar('#ffb000',.05),
        hp:100, sta:100, downs:0, down:0, punch:0, dodge:0, dodgeWait:0, side:1, lean:0, hit:0, block:false, guardTime:0, hand:0, score:0, next:1};
    });
    ref = V.person({shirt:'#f8fafc', pants:'#111827', style:'Bald'}); ref.position.set(-1.7,0,0); ref.rotation.y = Math.PI/2; scene.add(ref);
    spark = add(new THREE.IcosahedronGeometry(.25,0), new THREE.MeshBasicMaterial({color:'#ffe600', wireframe:true})); spark.visible = false;
    msg.textContent = 'Round 1. Get ready!'; requestAnimationFrame(loop);
  }
  function act(i, m) {
    const a = F?.[i], o = F?.[1-i];
    if (!a) return;
    if (m.t === 'block') { a.block = !!m.on; return; }
    if (done || rest > 0 || a.down > 0 || o.down > 0) return;
    if (m.t === 'move' && a.dodgeWait <= 0) { a.dodge = .45; a.dodgeWait = .9; a.side = Math.sign(m.d) || 1; }
    if (m.t === 'throw' && a.punch <= 0 && !a.block) {
      const power = Math.max(.1, Math.min(1, m.power));
      a.power = (3 + power*13) * (a.sta < 20 ? .4 : 1); a.sta = Math.max(0, a.sta - 5 - power*14);
      a.punch = .35 + power*.2; a.full = a.punch; a.landed = false; a.hand ^= 1; SFX.play('click');
      if (o.bot) {   // the bot reacts by slipping or covering up
        const r = Math.random();
        if (r < .3 - level && o.dodgeWait <= 0) { o.dodge = .45; o.dodgeWait = .9; o.side = Math.random() < .5 ? -1 : 1; }
        else if (r < .6 - level*1.5) o.guardTime = .6;
      }
    }
  }
  function land(a, o) {
    a.landed = true;
    if (o.dodge > 0) { msg.textContent = `${o.name} dodges!`; return; }
    const dmg = a.power * (o.block ? .2 : 1);
    o.hp -= dmg; a.score += dmg; SFX.play(o.block ? 'bounce' : 'pin');
    msg.textContent = o.block ? `${o.name} blocks!` : a.power > 11 ? `BIG HIT by ${a.name}!` : `${a.name} lands a punch.`;
    if (!o.block) { o.hit = .35; shake = a.power/16; spark.position.set(o.man.position.x, 1.55, o.man.position.z*.7); spark.visible = true; }
    if (o.hp > 0) return;
    o.hp = 0; SFX.play('cheer');
    if (++o.downs === 3) return finish(`K.O.! ${a.name} wins.`);
    o.down = 3; o.block = false;
  }
  function finish(text) { done = true; msg.textContent = text; SFX.play('win'); gameOver(text); }
  function step(dt) {
    if (rest > 0) { if ((rest -= dt) <= 0) { SFX.play('racket'); msg.textContent = 'Fight!'; } return; }
    const counting = F.some(f => f.down > 0);
    if (!counting) clock -= dt;
    F.forEach((a,i) => {
      if (a.down > 0) {
        msg.textContent = `${a.name} is down! ${Math.min(8, 1 + Math.floor((3-a.down)*2.7))}...`;
        if ((a.down -= dt) <= 0) { a.hp = 50; msg.textContent = 'Back up. Fight!'; }
        return;
      }
      a.punch -= dt; a.dodge -= dt; a.dodgeWait -= dt; a.sta = Math.max(0, Math.min(100, a.sta + (a.block ? -4 : 14)*dt));
      if (a.bot) { a.guardTime -= dt; a.block = a.guardTime > 0; }
      if (!done && a.punch > 0 && a.punch < a.full*.5 && !a.landed) land(a, F[1-i]);
      if (a.bot && !counting && (a.next -= dt) <= 0) { a.next = .4 + Math.random()*(.8 + level*8); act(i, {t:'throw', power:.2 + Math.random()*.8}); }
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
      const dir = i ? 1 : -1, reach = a.punch > 0 ? Math.sin((1 - a.punch/a.full)*Math.PI) : 0;
      a.hit = Math.max(0, a.hit - dt);
      a.lean += ((a.dodge > 0 ? a.side : 0) - a.lean)*Math.min(1, dt*14);
      const fallen = a.down > 0 || (done && !a.hp);
      a.man.position.set(a.lean*.38, fallen ? .15 : Math.abs(Math.sin(now/220+i))*.03, -dir*(.72 - reach*.2 + a.hit*.25));
      a.man.rotation.set(fallen ? -1.45 : -a.hit*.9, i ? 0 : Math.PI, fallen ? 0 : -a.lean*.25*dir, 'YXZ');
      a.arms.forEach((arm,k) => {
        const punching = k === a.hand && reach;
        arm.rotation.x = a.block ? -2.35 : punching ? -.9 - reach*.8 : -.75;
        arm.rotation.z = (k ? 1 : -1) * (a.block ? -.45 : .15);
      });
      [[a.hpBar, a.hp, 2.25], [a.staBar, a.sta, 2.14]].forEach(([bar,v,y]) => { bar.position.set(0, y, -dir*.72); bar.lookAt(cam.position); bar.scale.x = Math.max(.01, v/100); });
    });
    shake *= .85; if (shake < .25) spark.visible = false;
    cam.position.set(3.5 + (Math.random()-.5)*shake*.2, 2.6 + (Math.random()-.5)*shake*.2, 2.7); cam.lookAt(0,1.15,0);
    hud.textContent = `Round ${round}  ${Math.max(0, Math.ceil(clock))}s  |  ` + F.map(f => `${f.name}: health ${Math.ceil(f.hp)}${f.sta < 20 ? ' (tired!)' : ''}`).join('  |  ');
    R.render(scene,cam); requestAnimationFrame(loop);
  }
  return {stop() { stopped = true; R?.dispose(); R?.forceContextLoss(); }, start, act};
}
