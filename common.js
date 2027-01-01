// Shared hub and touch controls.
(() => {
  const $ = id => document.getElementById(id);
  const touch = matchMedia('(pointer:coarse)').matches;
  const HELP = {   // [keyboard, touch]
    Bowling: ['← → move, A / D curve, hold Space and release to bowl', 'Drag the lane to move. Hold Bowl, slide sideways to curve, let go'],
    Tennis: ['Press Space just as the ball reaches you (Enter: player 2)', 'Release Swing just as the ball reaches you. Hold longer to hit harder'],
    Baseball: ['Space swings or throws fast, Enter throws slow, A / D curve', 'Tap to swing. Pitching: hold longer for a fastball, slide to curve'],
    Golf: ['← → aim, hold Space and release', 'Drag to aim. Hold Swing and let go'],
    Boxing: ['Hold Space longer for a harder punch, ↓ blocks, ← → dodge (player 2: Enter, S, A / D)', 'Hold Punch longer to hit harder. Hold Block to guard, arrows dodge']
  };
  let held = null;
  window.showControls = sport => {
    $('help').textContent = HELP[sport][touch ? 1 : 0];
    $('touch').hidden = !touch;
    $('swing1').textContent = sport === 'Bowling' ? 'Bowl' : sport === 'Boxing' ? 'Punch' : 'Swing';
    $('block').hidden = sport !== 'Boxing';
    $('swing2').hidden = !(window.twoHere && (sport === 'Tennis' || sport === 'Boxing'));
  };
  const send = (m, i=0) => window.touchInput && window.touchInput(m, i);
  [['swing1',0],['swing2',1]].forEach(([id,i]) => {
    const b = $(id);
    b.onpointerdown = e => { b.setPointerCapture(e.pointerId); held = {t:performance.now(), x:e.clientX}; window.charging = held.t; };
    b.onpointercancel = () => { held = null; window.charging = 0; };
    b.onpointerup = e => {
      window.charging = 0;
      if (!held) return;
      send({t:'throw', power:Math.max(.15, Math.min(1, (performance.now()-held.t)/1200)), spin:Math.max(-1, Math.min(1, (e.clientX-held.x)/80))}, i);
      held = null;
    };
    b.oncontextmenu = e => e.preventDefault();
  });
  const bl = $('block');
  bl.onpointerdown = e => { bl.setPointerCapture(e.pointerId); send({t:'block', on:true}); };
  bl.onpointerup = bl.onpointercancel = () => send({t:'block', on:false});
  bl.oncontextmenu = e => e.preventDefault();
  $('tl').onclick = () => send({t:'move', d:-1});
  $('tr').onclick = () => send({t:'move', d:1});
  for (const el of [$('view')]) {   // drag sideways to aim
    let x = null;
    el.onpointerdown = e => x = e.clientX;
    el.onpointerup = el.onpointercancel = () => x = null;
    el.onpointermove = e => { if (x !== null && Math.abs(e.clientX-x) > 24) { send({t:'move', d:Math.sign(e.clientX-x)}); x = e.clientX; } };
  }
  const icons = {Bowling:'🎳', Tennis:'🎾', Baseball:'⚾', Golf:'⛳', Boxing:'🥊'};
  const pick = name => { $('sport').value = name; for (const b of $('tiles').children) b.classList.toggle('on', b.dataset.s === name); };
  for (const name in icons) {
    const b = document.createElement('button'); b.dataset.s = name; b.innerHTML = `<span>${icons[name]}</span>${name}`;
    b.onclick = () => pick(name); $('tiles').append(b);
  }
  pick('Bowling');
})();
