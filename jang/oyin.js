/* O'yin jarayoni: taktika tanlash -> jang -> natija */
{
  const $ = id => document.getElementById(id), T = Sim.TACTICS, by = id => T.find(t => t.id === id);
  const fmt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0'), SEC = { '-1': 'chap qanotda', 0: 'markazda', 1: 'o‘ng qanotda' };
  let mode = 'plan', tac = 'tolgama', mir = false, foe = { pick: '', id: 'pona', mir: false }, seed = 1, B = null, speed = 2, acc = 0, seenEv = 0, lastNews = 0, score = { w: 0, l: 0 }, list = [];
  try { score = JSON.parse(localStorage.getItem('jang-hisob')) || score; } catch { }
  const any = a => a[Math.random() * a.length | 0];
  const newFoe = () => { foe.id = foe.pick || any(T.filter(t => t.id !== foe.id)).id; foe.mir = Math.random() < .5; seed = Math.random() * 1e9 | 0; };

  // Taktika sxemasi: tepada raqib tomoni
  function map(id, m, side) {
    const s = m ? -1 : 1, c = side ? ['#d13a4e', '#ef8391', '#f7c9cf', '#fff'] : ['#12a5b5', '#6fd3dc', '#c3eef1', '#fff'], x = r => 1900 + r * s, y = f => 1650 - f;
    const u = Sim.deploy(id, false).map(d => `<rect x="${x(d.r) - 58}" y="${y(d.f) - 32}" width="116" height="64" fill="${c[d.type]}"${d.ord.k === 'res' ? ' opacity=".5"' : ''}/>`).join('');
    const a = by(id).arrows.map(p => { const [a, b] = p.slice(-2).map(([r, f]) => [x(r), y(f)]), t = Math.atan2(b[1] - a[1], b[0] - a[0]), h = k => `${b[0] + Math.cos(t + k) * 170},${b[1] + Math.sin(t + k) * 170}`;
      return `<polyline points="${p.map(([r, f]) => x(r) + ',' + y(f)).join(' ')}" fill="none" stroke="#f0cf7e" stroke-width="42" stroke-linejoin="round"/><polygon points="${h(0)} ${h(2.3)} ${h(-2.3)}" fill="#f0cf7e"/>`; }).join('');
    return `<svg viewBox="0 -110 3800 2610" aria-hidden="true">${u}${a}</svg>`;
  }
  function cards() {
    $('cards').innerHTML = T.map(t => `<button type="button" data-t="${t.id}" aria-pressed="${t.id === tac}">${map(t.id, t.side && mir, 0)}${t.name}</button>`).join('');
    const t = by(tac); $('info').innerHTML = `${t.about} <b>Odatda yengadi: ${t.beats.map(i => by(i).name).join(', ')}.</b>`;
    $('mir').hidden = !t.side; $('mir').textContent = `Asosiy zarba: ${mir ? 'chap' : 'o‘ng'}`;
  }
  function lay() {
    list = []; [[tac, by(tac).side && mir], [foe.id, foe.mir]].forEach(([id, m], s) => Sim.deploy(id, m).forEach(d => { const [x, z] = Sim.place(s, d.r, d.f); list.push({ x, z, a: s ? Math.PI : 0, type: d.type }); }));
  }
  const CAM = { plan: { x: 0, z: 120, d: 2050, yaw: 0, pitch: .33 }, all: { x: 0, z: 40, d: 2250, yaw: 0, pitch: .5 }, top: { x: 0, z: 0, d: 3000, yaw: 0, pitch: 1.45 }, foe: { x: 0, z: -900, d: 1650, yaw: 0, pitch: .8 } };
  // Maydon panellar orasidagi bo'sh joyni egallaydi
  const pad = () => { const c = $('cv').style; c.top = $('hud').offsetHeight + 'px'; c.height = innerHeight - $('hud').offsetHeight - $('plan').offsetHeight - $('cmd').offsetHeight + 'px'; };
  function plan() {
    mode = 'plan'; B = null; Ekran.clear(); lay(); cards();
    for (const i of ['hud', 'cmd', 'end', 'back']) $(i).hidden = true; $('plan').hidden = $('title').hidden = false; $('news').innerHTML = ''; hum(0);
    pad(); Ekran.flyTo(CAM.plan, 1.4); peeking = false; $('peek').textContent = 'Raqibni ko‘rish';
  }
  function war() {
    mode = 'war'; B = Sim.create({ a: tac, b: foe.id, mirrorA: by(tac).side && mir, mirrorB: foe.mir, seed }); acc = seenEv = 0; lastNews = -9; Ekran.clear();
    $('plan').hidden = $('title').hidden = true; $('hud').hidden = $('cmd').hidden = false; $('resT').innerHTML = 'Zaxira<span class="wide">, 10 000 askar</span>:';
    document.querySelectorAll('[data-res]').forEach(b => { b.disabled = false; b.hidden = false; }); setSpeed(speed || 2); bars(); pad(); Ekran.flyTo(CAM.all, 2.4); say('Jang boshlandi'); hum(.2);
  }
  const mood = m => m > 80 ? 'ruhi baland' : m > 60 ? 'bardam' : m > 42 ? 'charchagan' : 'sinish arafasida';
  function bars() {
    const [a, b] = B.sides, s = Math.floor(B.t);
    $('nA').textContent = fmt(Math.round(a.active / 100) * 100); $('nB').textContent = fmt(Math.round(b.active / 100) * 100);
    $('mA').textContent = 'Siz, ' + mood(a.morale); $('mB').textContent = 'Raqib, ' + mood(b.morale); $('bA').style.width = a.active / 1000 + '%'; $('bB').style.width = b.active / 1000 + '%';
    const per = Ekran.per(); $('clock').textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if (per > 1) $('clock').textContent += ` · 1 figura = ${per} askar`;
  }
  function say(t, bad) { const p = document.createElement('p'); p.textContent = t; if (bad) p.className = 'foe'; $('news').prepend(p); while ($('news').children.length > 3) $('news').lastChild.remove(); setTimeout(() => p.remove(), 5200); }
  function news() {
    const N = ['nayzachilar', 'qilichbozlar', 'kamonchilar', 'otliqlar'];
    for (; seenEv < B.events.length; seenEv++) {
      const e = B.events[seenEv], we = e.side === 0;
      if (e.k === 'rout' && B.t - lastNews > 5) { lastNews = B.t; const s = we ? e.sector : -e.sector; say(we ? `${cap(SEC[s])} ${N[e.type]}imiz chekindi` : `${cap(SEC[s])} raqib ${N[e.type]}i qochdi`, we); }
      if (e.k === 'lure') { if (!B['l' + e.side]) say(we ? 'Otliqlarimiz soxta chekinishni boshladi' : 'Raqib otliqlari to‘satdan chekinmoqda', !we); B['l' + e.side] = 1; }
      if (e.k === 'res' || e.k === 'autores') { if (we) { used(e.sector); say(e.k === 'res' ? `Zaxira ${SEC[e.sector]} jangga kirdi` : `Zaxira buyruqsiz ${SEC[e.sector]} jangga kirdi`); } else say(`Raqib zaxirasi ${SEC[-e.sector]} jangga kirdi`, 1); }
    }
  }
  const cap = s => s[0].toUpperCase() + s.slice(1);
  function used(s) { $('resT').textContent = `Zaxira ${SEC[s]} jangda`; document.querySelectorAll('[data-res]').forEach(b => b.hidden = true); pad(); }

  const HOW = [['front', 'Oldma-old'], ['flank', 'Qanotdan'], ['rear', 'Orqadan'], ['arrow', 'O‘q bilan'], ['chase', 'Quvib yetib']];
  function result() {
    mode = 'end'; const w = B.winner === 0, [a, b] = B.sides, W = B.sides[B.winner].kills, L = B.sides[1 - B.winner].kills; score[w ? 'w' : 'l']++; try { localStorage.setItem('jang-hisob', JSON.stringify(score)); } catch { }
    const who = w ? 'Qo‘shiningiz' : 'Raqib';
    const [k] = HOW.map(([k]) => [k, W[k] - L[k]]).filter(x => x[0] !== 'chase').sort((x, y) => y[1] - x[1])[0];
    const why = { front: 'yuzma-yuz jangda ustun keldi: to‘g‘ri qo‘shin to‘g‘ri joyda edi', flank: 'saflarning yon tomoniga chiqib, qanotdan ko‘proq zarba berdi', rear: 'raqib orqasiga o‘tib, safini ichkaridan buzdi', arrow: 'kamonchilardan yaxshiroq foydalandi, raqib safiga yetguncha siyraklashdi' }[k];
    $('verdict').textContent = w ? 'G‘alaba' : 'Mag‘lubiyat';
    $('why').textContent = `${who} ${why}. ` + (w ? '' : `«${by(foe.id).name}»ga qarshi odatda ${T.filter(t => t.beats.includes(foe.id)).map(t => `«${t.name}»`).join(' yoki ') || 'boshqa taktika'} yaxshi ishlaydi.`);
    const side = (s, i, n, id, m) => `<div>${map(id, m, i)}<h3>${n}: ${by(id).name}</h3><p>Halok bo‘ldi: ${fmt(1e5 - s.men)}<br>Tark etdi: ${fmt(Math.max(0, s.men - s.active))}<br>Safda qoldi: ${fmt(s.active)}</p></div>`;
    $('duel').innerHTML = side(a, 0, 'Siz', tac, by(tac).side && mir) + side(b, 1, 'Raqib', foe.id, foe.mir);
    const M = Math.max(...HOW.flatMap(([k]) => [a.kills[k], b.kills[k]])), cell = v => `<span class="n"><i style="width:calc((100% - 4.4em)*${(v / M).toFixed(3)})"></i>${fmt(v)}</span>`;
    $('how').innerHTML = '<p>Raqibga yetkazilgan talafot, askar</p>' + HOW.map(([k, n]) => `<div>${cell(a.kills[k])}<span>${n}</span>${cell(b.kills[k])}</div>`).join('');
    $('score').textContent = `${score.w} g‘alaba, ${score.l} mag‘lubiyat`; hum(0);
    setTimeout(() => { if (mode === 'end') { $('cmd').hidden = true; pad(); $('end').hidden = false; $('again').focus({ preventScroll: true }); } }, 3500);
  }

  /* Ovoz: nog'ora va jang shovqini, brauzerning o'zida hosil qilinadi */
  let ac, din, drumAt = 0, sound = true, level = 0;
  function hum(v) {
    level = v; if (!ac) { if (!v || !sound) return; try { ac = new (window.AudioContext || webkitAudioContext)(); } catch { sound = false; return; }
      const n = ac.sampleRate * 3, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .002 ? 3 : .55);
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = buf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .5; din = ac.createGain(); din.gain.value = 0; s.connect(f).connect(din).connect(ac.destination); s.start(); }
    din.gain.setTargetAtTime(sound ? v * .13 : 0, ac.currentTime, .6);
  }
  function drum() {
    if (!ac || !sound || mode !== 'war' || !speed || ac.currentTime < drumAt) return; const t = ac.currentTime; drumAt = t + (level > .4 ? .42 : .68);
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(42, t + .22); g.gain.setValueAtTime(.34, t); g.gain.exponentialRampToValueAtTime(.001, t + .36); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .4);
  }

  function setSpeed(s) { speed = s; document.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === s)); hum(s && mode === 'war' ? Math.max(.2, level) : 0); }
  let peeking = false;
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.t) { tac = d.t; const x = $('cards').scrollLeft; cards(); $('cards').scrollLeft = x; $('cards').querySelector(`[data-t=${tac}]`).focus({ preventScroll: true }); lay(); pad(); }
    else if (b.id === 'mir') { mir = !mir; cards(); lay(); }
    else if (b.id === 'peek') { peeking = !peeking; b.textContent = peeking ? 'O‘z safimga qaytish' : 'Raqibni ko‘rish'; Ekran.flyTo(peeking ? CAM.foe : CAM.plan); }
    else if (b.id === 'go') war();
    else if (d.res) { Sim.reserve(B, 0, +d.res); news(); }
    else if (d.s) setSpeed(+d.s);
    else if (d.cam === 'in') { // eng qizg'in joyga tushish
      let best = null, s = -1; const f = B.units.filter(u => !u.gone && u.state === 'fight'); for (const u of f) { const n = f.filter(o => Math.hypot(o.x - u.x, o.z - u.z) < 260).length + Math.random() * 3; if (n > s) { s = n; best = u; } }
      best = best || B.units.find(u => u.side === 0 && !u.gone); const o = best.tgt || best, dx = o.x - best.x, dz = o.z - best.z, now = Ekran.view.yaw, near = a => now + Math.atan2(Math.sin(a - now), Math.cos(a - now));
      // Kamera ikki saf to'qnashgan chiziq bo'ylab qaraydi: ikkala tomon ham ko'rinadi
      const yaw = o === best ? now : [near(Math.atan2(dz, -dx)), near(Math.atan2(-dz, dx))].sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0];
      Ekran.flyTo({ x: (best.x + o.x) / 2, z: (best.z + o.z) / 2, d: 130, pitch: .26, yaw }, 2.2);
    }
    else if (d.cam) Ekran.flyTo(CAM[d.cam]);
    else if (b.id === 'snd') { sound = !sound; b.textContent = sound ? 'Ovoz' : 'Ovozsiz'; hum(level || .2); }
    else if (b.id === 'again') { seed = Math.random() * 1e9 | 0; plan(); }
    else if (b.id === 'fresh') { newFoe(); plan(); }
    else if (b.id === 'look') { $('end').hidden = true; $('back').hidden = false; Ekran.flyTo({ x: 0, z: 0, d: 700, pitch: .4 }); }
    else if (b.id === 'back') { $('end').hidden = false; b.hidden = true; }
  });
  $('foe').innerHTML = '<option value="">Yashirin raqib</option>' + T.map(t => `<option value="${t.id}">Raqib: ${t.name}</option>`).join('');
  $('foe').onchange = e => { foe.pick = e.target.value; newFoe(); lay(); };

  let last = 0, hudAt = 0;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.25, (now - last) / 1000 || 0); last = now;
    if (mode === 'plan') Ekran.stage(list, dt);
    else {
      acc += dt * (mode === 'end' ? 1 : speed); let n = 0;
      while (acc >= Sim.DT && n++ < 8) { acc -= Sim.DT; Sim.step(B); Ekran.tick(B); if (mode === 'war') { news(); if (B.winner !== null) { bars(); result(); } } }
      acc = Math.min(acc, Sim.DT); Ekran.clock = B.t - Sim.DT + acc; Ekran.sync(B.units, acc / Sim.DT, dt * Math.max(1, speed));
      if (mode === 'war' && now - hudAt > 250) { hudAt = now; bars(); const f = B.units.filter(u => u.state === 'fight').length; if (speed) hum(Math.min(1, .2 + f / 45)); }
      drum();
    }
    Ekran.draw(dt);
  }
  const start = s => {
    if (s && by(s.tac)) { tac = s.tac; mir = !!s.mir; if (s.foe && by(s.foe.id)) foe = s.foe; if (s.seed) seed = s.seed; } else { newFoe(); }
    $('foe').value = foe.pick;
    if (!window.THREE) { $('msg').textContent = '3D kutubxona yuklanmadi. Internetni tekshirib, sahifani yangilang.'; return; }
    try { Ekran.init($('cv')); } catch (e) { console.error(e); $('msg').textContent = 'Bu brauzer 3D grafikani (WebGL) ochmadi. Chrome yoki Safari’ning yangi versiyasida oching.'; return; }
    $('msg').hidden = true; { const ro = new ResizeObserver(pad); for (const i of ['plan', 'cmd', 'hud']) ro.observe($(i)); addEventListener('resize', pad); } plan(); requestAnimationFrame(frame);
  };
  cards(); window.claude?.hot?.snapshot?.(() => ({ tac, mir, foe, seed }));
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
  self.JANG = { get b() { return B; }, get mode() { return mode; }, setSpeed, view: () => Ekran.view };
}
