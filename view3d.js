// 3D graphics. Game x = across the lane, game y = down the lane (-z here).
const V = (() => {
  THREE.ColorManagement.legacyMode = false;
  const mat = (color, o={}) => new THREE.MeshStandardMaterial({color, roughness:.45, ...o});
  function add(parent, geo, m, x=0, y=0, z=0) {
    const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m);
    o.position.set(x,y,z); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  }
  const ball = r => new THREE.SphereGeometry(r, 32, 24), box = (x,y,z) => new THREE.BoxGeometry(x,y,z);
  const cyl = (a,b,h) => new THREE.CylinderGeometry(a,b,h,32), ring = (r,t) => new THREE.TorusGeometry(r,t,12,40);
  const SHAPES = {Ball:() => ball(.09), Cube:() => box(.15,.15,.15), Cone:() => new THREE.ConeGeometry(.08,.22,32),
    Ring:() => ring(.09,.025), Tube:() => cyl(.04,.04,.24), Gem:() => new THREE.OctahedronGeometry(.11), Knot:() => new THREE.TorusKnotGeometry(.07,.022,64,8)};
  const SPOTS = {'Top of head':[0,1.86,0], Face:[0,1.55,.24], Chest:[0,1.1,.24], Back:[0,1.1,-.26], 'Left side':[-.36,1.15,0], 'Right side':[.36,1.15,0], 'Left ear':[-.27,1.6,0], 'Right ear':[.27,1.6,0]};

  function person(p) {
    const g = new THREE.Group(), skin = mat(p.skin || '#c98b63'), shirt = mat(p.shirt || '#e4572e'), hair = mat(p.hair || '#3a2418', {roughness:.8});
    [-.11,.11].forEach(x => { add(g, new THREE.CapsuleGeometry(.08,.46,8,16), p.pants || '#22304a', x,.36,0); add(g, box(.15,.09,.27), '#eeeeee', x,.05,.05); });
    if (p.body === 'Box') add(g, box(.46,.6,.28), shirt, 0,1.02,0);
    else if (p.body === 'Round') add(g, ball(.31), shirt, 0,1,0).scale.y = 1.1;
    else if (p.body === 'Cone') add(g, cyl(.14,.34,.62), shirt, 0,1.02,0);
    else add(g, new THREE.CapsuleGeometry(.22,.26,8,24), shirt, 0,1.02,0);
    const arms = [-1,1].map(s => {
      const a = new THREE.Group(); a.position.set(s*.3,1.24,0); a.rotation.z = s*.18; g.add(a);
      add(a, new THREE.CapsuleGeometry(.065,.36,8,16), shirt, 0,-.22,0); add(a, ball(.075), skin, 0,-.5,0); return a;
    });
    const head = p.head === 'Cube' ? box(.44,.44,.42) : p.head === 'Can' ? cyl(.22,.22,.46) : ball(.25);
    const h = add(g, head, skin, 0,1.58,0); if (p.head === 'Egg') h.scale.set(.9,1.18,.9);
    [-.085,.085].forEach(x => { add(g, ball(.045), '#ffffff', x,1.61,.215); add(g, ball(.024), p.eyes || '#17202e', x,1.61,.255); });
    add(g, ring(.06,.012), '#7a2e2e', 0,1.49,.235).rotation.z = Math.PI; g.children[g.children.length-1].geometry = new THREE.TorusGeometry(.06,.012,8,24,Math.PI);
    const top = (r) => new THREE.SphereGeometry(r,32,16,0,Math.PI*2,0,Math.PI*.42);
    if (p.style !== 'Bald') add(g, top(.27), hair, 0,1.59,-.015);
    if (p.style === 'Long') add(g, new THREE.CapsuleGeometry(.2,.28,8,16), hair, 0,1.46,-.13);
    if (p.style === 'Spiky') for (let i=-2;i<3;i++) add(g, new THREE.ConeGeometry(.06,.2,12), hair, i*.09,1.86-Math.abs(i)*.03,0).rotation.z = -i*.25;
    if (p.style === 'Bun') add(g, ball(.12), hair, 0,1.87,-.06);
    if (p.hat === 'Cap') { add(g, top(.285), shirt, 0,1.62,0); add(g, box(.26,.025,.2), shirt, 0,1.74,.29); }
    if (p.hat === 'Top hat') { add(g, cyl(.32,.32,.03), '#1b1b25', 0,1.79,0); add(g, cyl(.19,.19,.3), '#1b1b25', 0,1.95,0); }
    if (p.hat === 'Crown') add(g, new THREE.CylinderGeometry(.2,.17,.15,8,1,true), mat('#ffd23f',{metalness:.9,roughness:.25,side:THREE.DoubleSide}), 0,1.86,0);
    if (p.glasses === 'Round' || p.glasses === 'Shades') [-.09,.09].forEach(x => p.glasses === 'Round' ? add(g, ring(.065,.01), '#111111', x,1.61,.28) : add(g, box(.15,.09,.02), mat('#08080c',{metalness:.8,roughness:.1}), x,1.61,.285));
    (p.parts || []).slice(0,20).forEach(q => {
      const at = SPOTS[q.spot]; if (!SHAPES[q.shape] || !at) return;
      const o = add(g, SHAPES[q.shape](), mat(q.color,{metalness:.35,roughness:.3}), ...at);
      o.position.x += +q.x || 0; o.position.y += +q.y || 0; o.scale.setScalar(Math.min(Math.max(+q.size || 1,.3),3)); o.rotation.z = (+q.turn || 0)*Math.PI/180;
    });
    g.scale.set(+p.width || 1, +p.height || 1, +p.width || 1);
    g.userData.arm = arms[1]; return g;
  }

  function lights(scene, amount) {
    scene.add(new THREE.HemisphereLight('#dfeaff', '#30241c', amount));
    const sun = new THREE.DirectionalLight('#fff2dd', .9); sun.position.set(2,5,2); scene.add(sun); return sun;
  }
  function renderer(canvas, w, h) {
    const r = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
    r.setPixelRatio(Math.min(devicePixelRatio,2)); r.setSize(w,h,false); r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; return r;
  }
  function preview(canvas) {
    const r = renderer(canvas,300,380), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(32,300/380,.1,20);
    c.position.set(0,1.25,4.4); c.lookAt(0,1.05,0); lights(s,.9);
    let man;
    r.setAnimationLoop(t => { if (canvas.offsetParent && man) { man.rotation.y = Math.sin(t/1400)*1.2; r.render(s,c); } });
    return p => { if (man) { s.remove(man); man.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } s.add(man = person(p)); };
  }

  let arrow, R, scene, cam, sun, orb, man, manOf, pinMeshes = [], lastZ = 0, thrown = 0;
  function wood() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d');
    for (let i=0;i<32;i++) { g.fillStyle = `hsl(${30+Math.random()*6},55%,${52+Math.random()*12}%)`; g.fillRect(i*16,0,15.5,1024);
      g.strokeStyle = '#6b3d1830'; for (let j=0;j<12;j++) { g.beginPath(); const x=i*16+Math.random()*15, y=Math.random()*1024; g.moveTo(x,y); g.lineTo(x+2,y+120); g.stroke(); } }
    g.fillStyle = '#5a2d14'; for (let i=-3;i<=3;i++) { const x=256+i*56, y=760+Math.abs(i)*35; g.beginPath(); g.moveTo(x,y-50); g.lineTo(x-9,y); g.lineTo(x+9,y); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 16; return t;
  }
  function makePin() {
    const g = new THREE.Group(), white = mat('#f7f3ea',{roughness:.2});
    const pts = [[0,0],[.035,0],[.058,.07],[.06,.12],[.045,.19],[.024,.26],[.024,.29],[.034,.33],[.028,.37],[0,.385]].map(p => new THREE.Vector2(...p));
    add(g, new THREE.LatheGeometry(pts,32), white);
    [.255,.285].forEach(y => add(g, ring(.025,.005), '#c1121f', 0,y,0).rotation.x = Math.PI/2);
    scene.add(g); return g;
  }
  function init(canvas) {
    R?.dispose(); man = manOf = null; pinMeshes = []; lastZ = thrown = 0;
    R = renderer(canvas,960,600); scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe6ff'); scene.fog = new THREE.Fog('#bfe6ff',22,60);
    cam = new THREE.PerspectiveCamera(45,1.6,.05,80); sun = lights(scene,1);
    add(scene, box(1.06,.1,22), mat('#ffffff',{map:wood(),roughness:.16,metalness:.1}), 0,-.05,-8.5);
    [-1,1].forEach(s => {
      add(scene, box(.24,.04,22), '#20242c', s*.65,-.12,-8.5);
      add(scene, box(.12,.16,22), '#5b3a22', s*.83,-.02,-8.5);
      add(scene, box(.03,.02,22), mat('#000000',{emissive: s<0 ? '#ff2d95' : '#22d3ee'}), s*.83,.08,-8.5);
      for (let i=0;i<3;i++) add(scene, box(1.06,.1,22), mat('#8a6238',{roughness:.3}), s*(1.5+i*1.25),-.06,-8.5);
    });
    add(scene, box(9,3,.2), '#2f86c8', 0,1.2,-20.4);
    add(scene, box(2,.08,.05), mat('#000',{emissive:'#ffd23f'}), 0,.85,-20.2);
    const lamp = new THREE.SpotLight('#ffffff',1.6,12,.6,.6); lamp.position.set(0,3.5,-16.5); lamp.target.position.set(0,0,-18.5); lamp.castShadow = true; lamp.shadow.mapSize.set(1024,1024); scene.add(lamp, lamp.target);
    arrow = new THREE.Group(); scene.add(arrow);
    for (let i=1;i<6;i++) add(arrow, new THREE.ConeGeometry(.04,.16,3), mat('#009ac7',{emissive:'#006c90'}), 0,.012,-i*.7).rotation.x = -Math.PI/2;
    orb = add(scene, ball(.108), mat('#e4572e',{roughness:.08,metalness:.35}));
    [[-.025,.1],[.025,.1],[0,.105]].forEach(([x,y],i) => add(orb, ball(.014), '#050505', x,y-.002,i===2 ? .03 : 0));
  }
  function render({pins, shot, aim, who, slow, dt}) {
    if (manOf !== who) { if (man) scene.remove(man); man = person(manOf = who); man.rotation.y = Math.PI; man.scale.multiplyScalar(.65); scene.add(man); orb.material.color.set(who.shirt); }
    const x = shot ? shot.x : aim, z = shot ? -shot.y : 0;
    if (!shot) thrown = 0; else { thrown += dt; orb.rotation.x -= Math.abs(z-lastZ)/.108; orb.rotation.z += shot.s*dt*4; }
    arrow.visible = !shot; arrow.position.x = aim;
    lastZ = z; orb.position.set(x, shot?.gutter ? 0 : .108, z); orb.visible = z > -19.4;
    man.position.set((shot ? man.position.x : aim - .68), 0, .35);
    man.userData.arm.rotation.x = shot ? Math.min(thrown*6,2.2) : -.35;
    pins.forEach((p,i) => {
      let m = pinMeshes[i] || (pinMeshes[i] = makePin());
      if (m.userData.pin !== p) { m.userData = {pin:p, fall:0}; m.rotation.set(0,0,0); }
      const u = m.userData; m.visible = !p.swept && p.y < 19.4;
      if (p.down) { if (!u.dir) u.dir = new THREE.Vector3(-(p.vy||.1), 0, -(p.vx||0)).normalize(); u.fall = Math.min(1.5, u.fall + dt*(1+u.fall*6)); m.quaternion.setFromAxisAngle(u.dir, u.fall); }
      m.position.set(p.x, Math.sin(u.fall)*.05, -p.y);
    });
    const want = slow ? new THREE.Vector3(1.15,.7,-15.6) : new THREE.Vector3(shot ? x*.4 : aim*.5, 2.15, shot ? Math.min(3.4, z+3.6) : 3.4);
    cam.position.lerp(want, 1 - Math.exp(-dt*(slow ? 7 : 9)));
    cam.lookAt(0, .15, slow ? -18.4 : Math.min(-9, z-5));
    R.render(scene,cam);
  }
  return {init, render, preview, person, renderer, lights, SHAPES:Object.keys(SHAPES), SPOTS:Object.keys(SPOTS)};
})();
