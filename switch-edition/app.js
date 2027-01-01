const $ = id => document.getElementById(id);
const clamp = (v,a,b) => Math.max(a, Math.min(b, Number(v) || 0));
const PREFIX = 'sportsonline-v3-';
const room = new URLSearchParams(location.search).get('pad');
room ? phone() : host();

function phone() {
  $('menu').hidden = true; $('pad').hidden = false;
  let conn, t0 = 0, peak = 0, tilt = 0, tilt0 = 0, sensed = false;
  const peer = new Peer();
  setTimeout(() => { if (!conn?.open) $('status').textContent = 'Could not reach that game. Check that it is still open on the computer, then scan the code again.'; }, 12000);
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
  const block = $('padblock');
  block.onpointerdown = e => { block.setPointerCapture(e.pointerId); send({t:'block', on:true}); };
  block.onpointerup = block.onpointercancel = () => send({t:'block', on:false});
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
  let cv = $('c'), raf = 0, game = 0, lastList = null, lastOnline = false, call = null, ticker = 0;
  const code = Array.from({length:5}, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.random()*31|0]).join('');
  let players = [], turn = 0, pins = [], ball = null, aim = 0, spin = 0, hold = 0, friend = null, inbox = [], started = false, tennis = false, ballpark = false, golf = false, boxing = false, online = false, watching = false, over = false, pads = 0;

  // Character: saved in this browser
  const opts = {style:['Short','Long','Spiky','Bun','Bald'], head:['Round','Egg','Cube','Can'], body:['Capsule','Box','Round','Cone'], hat:['None','Cap','Top hat','Crown'], glasses:['None','Round','Shades'], shape:V.SHAPES, spot:V.SPOTS};
  for (const [id,list] of Object.entries(opts)) $(id).append(...list.map(v => new Option(v)));
  const fields = ['name','skin','hair','eyes','shirt','pants','style','head','body','hat','glasses','height','width'];
  let parts = [];
  try { const s = JSON.parse(localStorage.getItem('so-me2')); fields.forEach(f => s?.[f] && ($(f).value = s[f])); parts = s?.parts || []; } catch {}
  const look = () => ({...Object.fromEntries(fields.map(f => [f, $(f).value])), parts});
  const show = V.preview($('face'));
  const preview = () => { show(look()); try { localStorage.setItem('so-me2', JSON.stringify(look())); } catch {} };
  fields.forEach(f => $(f).oninput = preview);
  const sliders = ['size','x','y','turn'];
  $('add').onclick = () => { if (parts.length < 20) { parts.push({shape:$('shape').value, spot:$('spot').value, color:$('color').value, size:1, x:0, y:0, turn:0}); sliders.forEach(k => $(k).value = k === 'size' ? 1 : 0); preview(); } };
  sliders.forEach(k => $(k).oninput = () => { const q = parts.at(-1); if (q) { q[k] = +$(k).value; preview(); } });
  $('undo').onclick = () => { parts.pop(); preview(); };
  preview();
  const safe = p => ({...Object.fromEntries(fields.map(f => [f, String(p?.[f] ?? '').slice(0,20)])), name:String(p?.name || 'Friend').slice(0,12), parts:Array.isArray(p?.parts) ? p.parts.slice(0,20) : []});

  // Networking (PeerJS handles the introductions, then data goes peer to peer)
  const peer = new Peer(PREFIX + code);
  peer.on('open', () => {
    $('code').textContent = code;
    new QRCode($('qr'), {text: location.origin + location.pathname + '?pad=' + code, width:160, height:160});
  });
  peer.on('error', e => alert(e.type === 'peer-unavailable' ? 'No room with that code. Check it and try again.' : 'Connection problem: ' + e.type));
  peer.on('connection', c => {
    if (c.metadata?.role === 'pad') {
      c.on('open', () => $('phones').textContent = (c.pad = pads++) + 1 + ' phone(s) connected');
      c.on('data', m => input(m, c.pad));
      c.on('close', () => $('phones').textContent = --pads + ' phone(s) connected');
    } else if (!friend && !started) {
      friend = c;
      c.on('data', m => {
        if (m.t === 'hello' && !started) {
          const me = look(), them = safe(m.me);
          const list = [{...me, type:'local'}, {...them, type:'remote'}];
          startFriend(c, list);
        } else if (m.t === 'roll') inbox.push(m);
        else if (m.t === 'in' && online && m.m) input({t:String(m.m.t), d:clamp(m.m.d,-1,1), power:clamp(m.m.power,0,1), spin:clamp(m.m.spin,-1,1), on:!!m.m.on}, 1, true);
      });
      c.on('close', () => { friend = null; $('again').hidden = true; $('msg').textContent = 'Your friend left. Press Menu.'; });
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
      else if (m.t === 'menu') toMenu(true);
      else if (m.t === 'over' && watching) gameOver(String(m.text));
      else if (m.t === 'watch' && !started) {
        started = watching = true; showControls(['Tennis','Baseball','Golf','Boxing'].includes(m.sport) ? m.sport : 'Tennis');
        $('menu').hidden = true; $('game').hidden = false; cv.hidden = true; $('feed').hidden = false;
        $('scores').textContent = 'You are player 2. Space (hold and release) swings, ← → move or dodge, A / D curve.';
      } else if (m.t === 'text' && watching) { $('msg').textContent = m.msg; $('hud').textContent = m.hud; }
      else if (m.t === 'sfx' && ['roll','pin','racket','bounce','cheer','win','click'].includes(m.n)) SFX.play(m.n);
    });
    friend.on('close', () => $('msg').textContent = 'Your friend left. Press Menu.');
  };
  $('solo').onclick = () => (lastOnline = false) || play([{...look(), type:'local'}, {name:'Bot', skin:'#8fd0e8', hair:'#46607a', shirt:'#6a4c93', style:['Spiky','Bun','Short','Long'][Math.random()*4|0], type:'bot'}]);
  $('local').onclick = () => (lastOnline = false) || play([{...look(), type:'local'}, {name:'Player 2', skin:'#e8b48f', hair:'#111111', shirt:'#2a9d8f', style:['Spiky','Bun','Long'][Math.random()*3|0], hat:'Cap', type:'local'}]);

  peer.on('call', call => {
    if (!friend || call.peer !== friend.peer) return;
    call.answer();
    call.on('stream', stream => { $('feed').srcObject = stream; $('feed').play(); });
  });
  function share(c, list) {
    online = true; lastOnline = true;
    play(list);
    c.send({t:'watch', sport:$('sport').value});
    call = peer.call(c.peer, cv.captureStream(30));
    SFX.play = n => { sound(n); if (c.open) c.send({t:'sfx', n}); };
    ticker = setInterval(() => c.open && c.send({t:'text', msg:$('msg').textContent, hud:$('hud').textContent}), 200);
  }
  let pressed = 0;
  addEventListener('keydown', e => {
    if (!watching || e.repeat) return;
    if (e.code === 'Space') { e.preventDefault(); pressed = performance.now(); }
    const k = {ArrowLeft:{t:'move',d:-1}, ArrowRight:{t:'move',d:1}, KeyA:{t:'throw',power:.9,spin:-1}, KeyD:{t:'throw',power:.9,spin:1}}[e.code];
    if (k) input(k);
    if (e.code === 'ArrowDown') input({t:'block', on:true});
  });
  addEventListener('keyup', e => { if (watching && e.code === 'ArrowDown') input({t:'block', on:false}); });
  addEventListener('keyup', e => {
    if (watching && e.code === 'Space' && pressed) { input({t:'throw', power:Math.min(1,(performance.now()-pressed)/1200), spin:0}); pressed = 0; }
  });
  window.touchInput = (m, i) => input(m, i);
  const sound = SFX.play;
  function startFriend(c, list) {
    if ($('sport').value === 'Bowling') { c.send({t:'start', host: list[0]}); lastOnline = true; begin(list); }
    else share(c, list);
  }
  function toMenu(fromHost) {
    if (watching && !fromHost) { friend?.close(); friend = null; }
    else if (online || lastOnline) { if (!fromHost && friend?.open) friend.send({t:'menu'}); }
    game++; cancelAnimationFrame(raf); clearInterval(ticker); call?.close(); call = null; SFX.play = sound;
    [Tennis, Baseball, Golf, Boxing].forEach(g => g?.stop()); Tennis = Baseball = Golf = Boxing = undefined;
    started = over = tennis = ballpark = golf = boxing = online = watching = false;
    players = []; turn = 0; ball = null; inbox = []; hold = 0;
    const fresh = cv.cloneNode(); cv.replaceWith(fresh); cv = fresh; cv.hidden = false;
    $('feed').hidden = true; $('feed').srcObject = null;
    ['msg','hud','scores'].forEach(id => $(id).textContent = '');
    $('results').hidden = true; $('game').hidden = true; $('menu').hidden = false;
    $('again').hidden = !(friend?.open && lastOnline && !fromHost);
  }
  window.gameOver = text => {
    if (online && friend?.open) friend.send({t:'over', text});
    $('winner').textContent = text; $('rematch').hidden = watching || (lastOnline && !online && lastList.some(p => p.type === 'remote') && !friend?.open);
    $('results').hidden = false;
  };
  function rematch() {
    const list = lastList.map(({frames, over, ...p}) => p), withFriend = list.some(p => p.type === 'remote');
    toMenu(false);
    if (!withFriend) { lastOnline = false; return play(list); }
    if (friend?.open) startFriend(friend, list);
  }
  $('back').onclick = $('done').onclick = () => toMenu(false);
  $('rematch').onclick = rematch;
  $('again').onclick = () => friend?.open && startFriend(friend, lastList.map(({frames, over, ...p}) => p));
  function play(list) {
    const sport = $('sport').value;
    if (started || sport === 'Bowling') return begin(list);
    started = true; window.twoHere = list[1].type === 'local'; showControls(sport); tennis = sport === 'Tennis'; ballpark = sport === 'Baseball'; golf = sport === 'Golf'; boxing = sport === 'Boxing';
    players = list.map(p => ({...p, name: p.name || 'Player 1'}));
    $('menu').hidden = true; $('game').hidden = false;
    lastList = list;
    if (tennis) Tennis = newTennis(); if (ballpark) Baseball = newBaseball(); if (golf) Golf = newGolf(); if (boxing) Boxing = newBoxing();
    (boxing ? Boxing : golf ? Golf : ballpark ? Baseball : Tennis).start(cv, players, +$('level').value, $('hud'), $('msg'));
  }
  addEventListener('keydown', e => { if (tennis && !e.repeat && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); Tennis.swing(e.code === 'Enter' && players[1].type === 'local' ? 1 : 0); } });
  addEventListener('keydown', e => {
    const k = {Space:[.9,0], Enter:[.3,0], KeyA:[.9,-1], KeyD:[.9,1]}[e.code];
    if (ballpark && k && !e.repeat) { e.preventDefault(); Baseball.act(online ? 0 : null, ...k); }
  });
  let swingStart = 0;
  addEventListener('keydown', e => {
    if (!golf) return;
    if (e.code === 'Space') { e.preventDefault(); swingStart ||= performance.now(); window.charging = swingStart; }
    if (e.code === 'ArrowLeft') Golf.act(online ? 0 : null, {t:'move', d:-1});
    if (e.code === 'ArrowRight') Golf.act(online ? 0 : null, {t:'move', d:1});
  });
  addEventListener('keyup', e => {
    if (golf && e.code === 'Space' && swingStart) { window.charging = 0; Golf.act(online ? 0 : null, {t:'throw', power:(performance.now()-swingStart)/1200}); swingStart = 0; }
  });
  let punchStart = [0,0];
  function boxKey(e, down) {
    if (!boxing || e.repeat) return;
    const two = players[1].type === 'local';
    const k = {Space:[0,'punch'], ArrowDown:[0,'block'], ArrowLeft:[0,-1], ArrowRight:[0,1], ...(two && {Enter:[1,'punch'], KeyS:[1,'block'], KeyA:[1,-1], KeyD:[1,1]})}[e.code];
    if (!k) return;
    e.preventDefault();
    const [i, what] = k;
    if (what === 'punch') {
      if (down) punchStart[i] = performance.now();
      else if (punchStart[i]) { Boxing.act(i, {t:'throw', power:(performance.now()-punchStart[i])/700}); punchStart[i] = 0; }
    } else if (what === 'block') Boxing.act(i, {t:'block', on:down});
    else if (down) Boxing.act(i, {t:'move', d:what});
  }
  addEventListener('keydown', e => boxKey(e, true));
  addEventListener('keyup', e => boxKey(e, false));
  addEventListener('pointerdown', () => SFX.unlock());
  addEventListener('click', e => e.target.tagName === 'BUTTON' && SFX.play('click'));
  $('volume').oninput = () => SFX.volume(+$('volume').value);
  function begin(list) {
    if (started) return;
    started = true;
    players = list.map(p => ({...p, name: p.name || 'Player 1', frames: [[]]}));
    $('menu').hidden = true; $('game').hidden = false;
    lastList = list; showControls('Bowling'); V.init(cv); rack(); ready(); last = acc = 0; raf = requestAnimationFrame(loop);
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
    $('msg').textContent = `${p.name}’s turn, frame ${p.frames.length}.` + (p.type === 'remote' ? ' (waiting for your friend)' : '');
    table();
    if (p.type === 'bot') { const g = game; setTimeout(() => g === game && botRoll(), 1200); }
  }
  function botRoll() {
    const err = +$('level').value, up = pins.filter(p => !p.down);
    const target = up.length === 10 ? .07 : up.reduce((s,p) => s+p.x, 0)/up.length;
    aim = clamp(target + (Math.random()-.5)*2*err, -.45, .45);
    roll({x:aim, v:7.5, s:0});
  }
  function input(m, i = 0, fromFriend = false) {
    if (watching) { if (friend.open) friend.send({t:'in', m}); return; }
    if (online) i = fromFriend ? 1 : 0;
    if (boxing) return Boxing.act(i, m);
    if (golf) return Golf.act(online || pads > 1 ? i : null, m);
    if (ballpark) { if (m.t === 'throw') Baseball.act(online || pads > 1 ? i : null, clamp(m.power,0,1), clamp(m.spin,-1,1)); return; }
    if (tennis) { if (m.t === 'throw') Tennis.swing(online || players[i]?.type === 'local' ? i : 0, clamp(m.power,0,1), clamp(m.spin,-1,1)); return; }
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
    SFX.play('roll');
    aim = clamp(r.x,-.45,.45);
    ball = {x:aim, y:0, vx:0, vy:clamp(r.v,5,9), s:clamp(r.s,-1,1), t:0, gutter:false};
  }

  addEventListener('keydown', e => {
    if (!started || tennis || ballpark || golf || boxing || watching) return;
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
    const j = 1.6*rel/(1/ma + 1/mb);
    a.vx -= j*nx/ma; a.vy -= j*ny/ma; b.vx += j*nx/mb; b.vy += j*ny/mb;
    return rel;
  }
  function step(dt) {
    const b = ball; b.t += dt;
    if (!b.gutter && b.y > 7) b.vx += b.s*.5*dt;
    b.x += b.vx*dt; b.y += b.vy*dt;
    if (!b.gutter && Math.abs(b.x) > .53) { b.gutter = true; b.vx = 0; b.x = b.x < 0 ? -.65 : .65; }
    const live = pins.filter(p => !p.gone);
    for (const p of live) {
      if (!b.gutter && b.y < 19.3) if (hit(b, p, .108, .06, 5, 1.5) > .3) SFX.play('pin');
    }
    for (let i=0;i<live.length;i++) for (let j=i+1;j<live.length;j++) if (hit(live[i], live[j], .068, .068, 1.5, 1.5) > .3) SFX.play('pin');
    for (const p of live) {
      p.x += p.vx*dt; p.y += p.vy*dt; p.vx *= .99; p.vy *= .99;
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
    const word = !left.length ? (f.length === 1 || f[f.length-2] === 10 ? `STRIKE by ${p.name}!` : `Spare by ${p.name}!`) : ball.gutter && before === left.length ? `${p.name} threw a gutter ball.` : `${p.name} knocked down ${before-left.length}.`;
    if (!left.length) SFX.play('cheer');
    if (done) {
      if (n < 10) p.frames.push([]); else p.over = true;
      if (players.every(q => q.over)) {
        over = true; ball = null; table();
        const [a,b] = players.map(q => score(q.frames));
        $('msg').textContent = a === b ? `Tie game at ${a}` : `${players[a>b?0:1].name} wins!`;
        gameOver($('msg').textContent);
        return;
      }
      turn = (turn+1) % players.length;
      rack();
    } else if (!left.length) rack();
    ready();
    $('msg').textContent = word + ' ' + $('msg').textContent;
  }
  const score = frames => bowlSheet(frames).total;
  function table() {
    const t = document.createElement('table'); t.className = 'sheet';
    const row = (cells, tag='td') => { const tr = t.insertRow(); cells.forEach(c => { const td = document.createElement(tag); td.textContent = c; tr.append(td); }); };
    row(['', 1,2,3,4,5,6,7,8,9,10], 'th');
    players.forEach(p => { const sh = bowlSheet(p.frames); row([p.name, ...sh.marks]); row(['Total', ...Array.from({length:10}, (_,i) => sh.totals[i] ?? '')]); });
    $('scores').replaceChildren(t);
  }
  let last = 0, acc = 0;
  function loop(now) {
    const dt = Math.min((now - (last || now))/1000, .05); last = now;
    if (!ball && !over && cur().type === 'remote' && inbox.length) roll(inbox.shift());
    const slow = !!ball && !ball.gutter && ball.y > 16.8 && ball.y < 18.8;
    const pace = slow ? .4 : 1;
    acc += dt*pace;
    while (acc >= 1/240) {
      acc -= 1/240;
      if (ball) {
        step(1/240);
        const settled = ball.y > 19.5 && pins.every(p => p.gone || p.vx*p.vx + p.vy*p.vy < .02);
        if (settled || ball.t > 19.6/ball.vy + 1.5) finish();
      }
    }
    V.render({pins, shot:ball, aim, who:cur(), slow, dt:dt*pace});
    $('hud').textContent = (slow ? 'Slow motion  ' : '') + (hold ? 'Power ' + Math.round(100*Math.min((now-hold)/1200,1)) + '%' : 'Curve ' + (spin > 0 ? 'right' : spin < 0 ? 'left' : 'none'));
    raf = requestAnimationFrame(loop);
  }
}
