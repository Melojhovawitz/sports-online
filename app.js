const $ = id => document.getElementById(id);
const clamp = (v,a,b) => Math.max(a, Math.min(b, Number(v) || 0));
const PREFIX = 'sportsonline-v1-';
const room = new URLSearchParams(location.search).get('pad');
room ? phone() : host();

function phone() {
  $('menu').hidden = true; $('pad').hidden = false;
  let conn, t0 = 0, peak = 0, tilt = 0, tilt0 = 0, sensed = false;
  const peer = new Peer();
  peer.on('open', () => {
    conn = peer.connect(PREFIX + room, {metadata:{role:'pad'}});
    conn.on('open', () => $('status').textContent = 'Connected. Hold tight and use a wrist strap.');
    conn.on('close', () => $('status').textContent = 'Disconnected. Scan the code again.');
  });
  peer.on('error', () => $('status').textContent = 'Could not connect. Refresh and try again.');
  $('enable').onclick = async () => {
    try {
      for (const E of [window.DeviceMotionEvent, window.DeviceOrientationEvent])
        if (E && E.requestPermission && await E.requestPermission() !== 'granted') throw 0;
      addEventListener('devicemotion', e => {
        let a = e.acceleration, m;
        if (a && a.x != null) m = Math.hypot(a.x, a.y, a.z);
        else { a = e.accelerationIncludingGravity; if (!a || a.x == null) return; m = Math.abs(Math.hypot(a.x, a.y, a.z) - 9.8); }
        sensed = true; if (t0) peak = Math.max(peak, m);
      });
      addEventListener('deviceorientation', e => tilt = e.gamma || 0);
      $('enable').textContent = 'Motion is on';
    } catch { $('status').textContent = 'Motion was blocked. Allow it in your browser settings.'; }
  };
  const send = m => conn && conn.open && conn.send(m);
  $('left').onclick = () => send({t:'move', d:-1});
  $('right').onclick = () => send({t:'move', d:1});
  const sw = $('swing');
  sw.oncontextmenu = e => e.preventDefault();
  sw.onpointerdown = e => { sw.setPointerCapture(e.pointerId); t0 = Date.now(); peak = 0; tilt0 = tilt; };
  sw.onpointercancel = () => t0 = 0;
  sw.onpointerup = () => {
    if (!t0) return;
    const power = sensed ? clamp(peak/30, 0, 1) : clamp((Date.now()-t0)/1200, 0, 1);
    t0 = 0;
    if (sensed && power < .08) return;
    send({t:'throw', power, spin: clamp((tilt - tilt0)/60, -1, 1)});
    if (navigator.vibrate) navigator.vibrate(60);
  };
}

function host() {
  const cv = $('c'), g = cv.getContext('2d');
  const code = Array.from({length:5}, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.random()*31|0]).join('');
  let players = [], turn = 0, pins = [], ball = null, aim = 0, spin = 0, hold = 0, friend = null, inbox = [], started = false, over = false, pads = 0;

  // Character: saved in this browser
  const fields = ['name','skin','hair','shirt','style'];
  try { const s = JSON.parse(localStorage.getItem('so-me')); fields.forEach(f => s?.[f] && ($(f).value = s[f])); } catch {}
  const look = () => Object.fromEntries(fields.map(f => [f, $(f).value]));
  function drawPerson(c, p, x, y, k) {
    c.save(); c.translate(x, y); c.scale(k, k);
    const dot = (x,y,r,col) => { c.fillStyle = col; c.beginPath(); c.arc(x,y,r,0,7); c.fill(); };
    c.fillStyle = '#22304a'; c.fillRect(-24,40,18,45); c.fillRect(6,40,18,45);
    if (p.style === '1') { c.fillStyle = p.hair; c.fillRect(-36,-45,72,70); }
    c.fillStyle = p.shirt; c.beginPath(); c.roundRect(-32,-12,64,62,20); c.fill();
    dot(0,-42,32,p.skin);
    c.fillStyle = p.style === '3' ? p.shirt : p.hair;
    c.beginPath(); c.arc(0,-48,33,Math.PI,0); c.fill();
    if (p.style === '2') for (let i=-2;i<3;i++) { c.beginPath(); c.moveTo(i*13-8,-72); c.lineTo(i*15,-98); c.lineTo(i*13+8,-72); c.fill(); }
    if (p.style === '3') c.fillRect(0,-54,48,9);
    dot(-11,-40,4,'#17202e'); dot(11,-40,4,'#17202e');
    c.restore();
  }
  const preview = () => {
    const f = $('face').getContext('2d'); f.clearRect(0,0,160,200); drawPerson(f, look(), 80, 110, 1);
    try { localStorage.setItem('so-me', JSON.stringify(look())); } catch {}
  };
  fields.forEach(f => $(f).oninput = preview); preview();
  const safe = p => ({name:String(p?.name || 'Friend').slice(0,12), skin:String(p?.skin), hair:String(p?.hair), shirt:String(p?.shirt), style:String(p?.style)});

  // Networking (PeerJS handles the introductions, then data goes peer to peer)
  const peer = new Peer(PREFIX + code);
  peer.on('open', () => {
    $('code').textContent = code;
    new QRCode($('qr'), {text: location.origin + location.pathname + '?pad=' + code, width:160, height:160});
  });
  peer.on('error', e => alert(e.type === 'peer-unavailable' ? 'No room with that code. Check it and try again.' : 'Connection problem: ' + e.type));
  peer.on('connection', c => {
    if (c.metadata?.role === 'pad') {
      c.on('open', () => $('phones').textContent = ++pads + ' phone(s) connected');
      c.on('data', input);
      c.on('close', () => $('phones').textContent = --pads + ' phone(s) connected');
    } else if (!friend && !started) {
      friend = c;
      c.on('data', m => {
        if (m.t === 'hello' && !started) {
          const me = look(), them = safe(m.me);
          c.send({t:'start', host: me});
          begin([{...me, type:'local'}, {...them, type:'remote'}]);
        } else if (m.t === 'roll') inbox.push(m);
      });
      c.on('close', () => $('msg').textContent = 'Your friend left. Press Menu.');
    } else c.on('open', () => c.close());
  });
  $('joinBtn').onclick = () => {
    const id = $('join').value.trim().toUpperCase();
    if (!id || id === code || friend || !peer.open) return;
    friend = peer.connect(PREFIX + id, {metadata:{role:'friend'}});
    friend.on('open', () => friend.send({t:'hello', me: look()}));
    friend.on('data', m => {
      if (m.t === 'start' && !started) begin([{...safe(m.host), type:'remote'}, {...look(), type:'local'}]);
      else if (m.t === 'roll') inbox.push(m);
    });
    friend.on('close', () => $('msg').textContent = 'Your friend left. Press Menu.');
  };
  $('solo').onclick = () => begin([{...look(), type:'local'}, {name:'Bot', skin:'#8fd0e8', hair:'#46607a', shirt:'#6a4c93', style:'2', type:'bot'}]);
  $('local').onclick = () => begin([{...look(), type:'local'}, {name:'Player 2', skin:'#e8b48f', hair:'#111111', shirt:'#2a9d8f', style:'3', type:'local'}]);

  function begin(list) {
    if (started) return;
    started = true;
    players = list.map(p => ({...p, name: p.name || 'Player 1', frames: [[]]}));
    $('menu').hidden = true; $('game').hidden = false;
    rack(); ready(); requestAnimationFrame(loop);
  }
  function rack() {
    pins = [];
    for (let row=0; row<4; row++) for (let i=0; i<=row; i++)
      pins.push({x:(i-row/2)*.305, y:18+row*.264, vx:0, vy:0, down:false});
  }
  const cur = () => players[turn];
  function ready() {
    aim = 0; spin = 0; ball = null;
    const p = cur();
    $('msg').textContent = `${p.name}, frame ${p.frames.length}` + (p.type === 'remote' ? ' (waiting for your friend)' : '');
    table();
    if (p.type === 'bot') setTimeout(botRoll, 1200);
  }
  function botRoll() {
    const err = +$('level').value, up = pins.filter(p => !p.down);
    const target = up.length === 10 ? .07 : up.reduce((s,p) => s+p.x, 0)/up.length;
    aim = clamp(target + (Math.random()-.5)*2*err, -.45, .45);
    roll({x:aim, v:7.5, s:0});
  }
  function input(m) {
    if (!started || over || ball || cur().type !== 'local') return;
    if (m.t === 'move') aim = clamp(aim + Math.sign(m.d)*.05, -.45, .45);
    if (m.t === 'throw') fire(clamp(m.power,0,1), clamp(m.spin,-1,1));
  }
  function fire(power, s) {
    const r = {t:'roll', x:aim, v:5 + 4*power, s};
    if (friend?.open) friend.send(r);
    roll(r);
  }
  function roll(r) {
    aim = clamp(r.x,-.45,.45);
    ball = {x:aim, y:0, vx:0, vy:clamp(r.v,5,9), s:clamp(r.s,-1,1), t:0, gutter:false};
  }

  addEventListener('keydown', e => {
    if (!started) return;
    if (e.code === 'Space') e.preventDefault();
    if (ball || over || cur().type !== 'local') return;
    if (e.code === 'ArrowLeft') input({t:'move', d:-1});
    if (e.code === 'ArrowRight') input({t:'move', d:1});
    if (e.code === 'KeyA') spin = clamp(spin-.25,-1,1);
    if (e.code === 'KeyD') spin = clamp(spin+.25,-1,1);
    if (e.code === 'Space' && !hold) hold = performance.now();
  });
  addEventListener('keyup', e => {
    if (e.code === 'Space' && hold) {
      input({t:'throw', power:(performance.now()-hold)/1200, spin});
      hold = 0;
    }
  });

  // Physics uses only basic maths and sqrt, so both online screens get the same result
  function hit(a, b, ra, rb, ma, mb) {
    const dx = b.x-a.x, dy = b.y-a.y, d = Math.sqrt(dx*dx+dy*dy), min = ra+rb;
    if (!d || d >= min) return;
    const nx = dx/d, ny = dy/d, push = min-d;
    b.x += nx*push; b.y += ny*push;
    const rel = (a.vx-b.vx)*nx + (a.vy-b.vy)*ny;
    if (rel <= 0) return;
    const j = 1.7*rel/(1/ma + 1/mb);
    a.vx -= j*nx/ma; a.vy -= j*ny/ma; b.vx += j*nx/mb; b.vy += j*ny/mb;
  }
  function step(dt) {
    const b = ball; b.t += dt;
    if (!b.gutter && b.y > 7) b.vx += b.s*.5*dt;
    b.x += b.vx*dt; b.y += b.vy*dt;
    if (!b.gutter && Math.abs(b.x) > .53) { b.gutter = true; b.vx = 0; b.x = b.x < 0 ? -.65 : .65; }
    const live = pins.filter(p => !p.gone);
    for (const p of live) {
      if (!b.gutter && b.y < 19.3) hit(b, p, .108, .06, 6, 1.5);
    }
    for (let i=0;i<live.length;i++) for (let j=i+1;j<live.length;j++) hit(live[i], live[j], .075, .075, 1.5, 1.5);
    for (const p of live) {
      p.x += p.vx*dt; p.y += p.vy*dt; p.vx *= .992; p.vy *= .992;
      if (p.vx*p.vx + p.vy*p.vy > .06) p.down = true;
      if (Math.abs(p.x) > .75 || p.y > 19.4) { p.gone = true; p.down = true; }
    }
  }
  function finish() {
    const p = cur(), n = p.frames.length, f = p.frames[n-1];
    const before = pins.filter(q => !q.swept).length;
    pins.filter(q => q.down).forEach(q => { q.swept = q.gone = true; });
    const left = pins.filter(q => !q.swept);
    f.push(before - left.length);
    left.forEach(q => { q.vx = q.vy = 0; });
    const done = n < 10 ? f.length === 2 || f[0] === 10 : f.length === 3 || (f.length === 2 && f[0]+f[1] < 10);
    const word = !left.length ? (f.length === 1 || f[f.length-2] === 10 ? 'Strike!' : 'Spare!') : `${before-left.length} pins`;
    if (done) {
      if (n < 10) p.frames.push([]); else p.over = true;
      if (players.every(q => q.over)) {
        over = true; ball = null; table();
        const [a,b] = players.map(q => score(q.frames));
        $('msg').textContent = a === b ? `Tie game at ${a}` : `${players[a>b?0:1].name} wins!`;
        return;
      }
      turn = (turn+1) % players.length;
      rack();
    } else if (!left.length) rack();
    ready();
    $('msg').textContent = word + ' ' + $('msg').textContent;
  }
  function score(frames) {
    const r = frames.flat(); let i = 0, total = 0;
    for (let f=0; f<10 && i<r.length; f++) {
      const strike = r[i] === 10, two = r[i] + (r[i+1]||0);
      total += strike || two === 10 ? 10 + (strike ? (r[i+1]||0) : 0) + (r[i+2]||0) : two;
      i += strike ? 1 : 2;
    }
    return total;
  }
  function table() {
    $('scores').replaceChildren(...players.map(p => {
      const d = document.createElement('div');
      d.textContent = `${p.name}: ${score(p.frames)}   [ ${p.frames.filter(f => f.length).map(f => f.join(' ')).join(' | ')} ]`;
      return d;
    }));
  }

  let last = 0, acc = 0, cam = 0;
  function loop(now) {
    acc += Math.min((now - (last || now))/1000, .05); last = now;
    if (!ball && !over && cur().type === 'remote' && inbox.length) roll(inbox.shift());
    while (acc >= 1/240) {
      acc -= 1/240;
      if (ball) { step(1/240); if (ball.t > 18/ball.vy + 2) finish(); }
    }
    cam = ball ? Math.max(0, Math.min(ball.y - 1, 13)) : 0;
    draw(); requestAnimationFrame(loop);
  }
  function at(x, y, h=0) {
    const s = 1000/Math.max(y - cam + 3, .6);
    return [480 + x*s, 150 + (1.3-h)*s, s];
  }
  function quad(x1, x2, col) {
    g.fillStyle = col; g.beginPath();
    [[x1,cam-2],[x2,cam-2],[x2,19.4],[x1,19.4]].forEach(([x,y]) => { const [a,b] = at(x,y); g.lineTo(a,b); });
    g.fill();
  }
  function oval(x,y,rx,ry,col) { g.fillStyle = col; g.beginPath(); g.ellipse(x,y,rx,ry,0,0,7); g.fill(); }
  function draw() {
    g.fillStyle = '#0f2d52'; g.fillRect(0,0,960,600);
    quad(-.75,.75,'#33475f'); quad(-.53,.53,'#e8b66b');
    for (let i=-3;i<4;i+=2) quad(i*.13-.005, i*.13+.005, '#c9934a');
    pins.filter(p => !p.gone).sort((a,b) => b.y-a.y).forEach(p => {
      const [x,y,s] = at(p.x,p.y);
      if (p.down) return oval(x, y, .19*s, .05*s, '#ddd');
      oval(x, y-.11*s, .06*s, .11*s, '#fff'); oval(x, y-.27*s, .035*s, .07*s, '#fff');
      g.fillStyle = '#e4572e'; g.fillRect(x-.033*s, y-.25*s, .066*s, .025*s);
    });
    const p = cur(), bx = ball ? ball.x : aim, by = ball ? ball.y : 0;
    if (by < 19.3) { const [x,y,s] = at(bx, by, .108); oval(x, y, .108*s, .108*s, p.shirt); oval(x-.03*s, y-.04*s, .018*s, .018*s, '#111'); oval(x+.02*s, y-.045*s, .018*s, .018*s, '#111'); }
    if (!ball && !over) {
      drawPerson(g, p, ...at(aim - .42, .1, .4).slice(0,2), 1.6);
      g.fillStyle = '#fff'; g.font = '800 20px Nunito';
      g.fillText(`Curve ${spin > 0 ? 'right' : spin < 0 ? 'left' : 'none'}`, 20, 35);
      if (hold) g.fillRect(20, 50, 200*Math.min((performance.now()-hold)/1200, 1), 14);
    }
  }
}
