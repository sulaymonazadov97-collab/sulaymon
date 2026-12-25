/* Jang hisob-kitobi: ekran va brauzerga bog'liq emas, Node'da ham ishlaydi.
   Har tomonda 100 ta polk, har polkda 1000 askar. Masofa metrda, vaqt soniyada.
   Qo'shin koordinatasi: r = o'ngga, f = raqib tomonga. 1-tomon 0-tomonning markaziy aksi. */
const Sim = (() => {
  const DT = 0.2, BASE = 650, EDGE = 1750, LIMIT = 330, BREAK = 30000;
  const SPEAR = 0, SWORD = 1, ARCH = 2, CAV = 3;
  const TYPES = [
    { name: 'Nayzachi', speed: 14, reach: 74, files: 50, dx: 2.6, dz: 3.2 },
    { name: 'Qilichboz', speed: 15, reach: 74, files: 50, dx: 2.6, dz: 3.2 },
    { name: 'Kamonchi', speed: 15, reach: 70, files: 50, dx: 2.8, dz: 3.2 },
    { name: 'Otliq', speed: 32, reach: 86, files: 50, dx: 2.9, dz: 4.8 },
  ];
  // Kim kimga qarshi kuchli: [hujumchi][himoyachi]
  const VS = [
    [1.0, 0.85, 1.25, 1.65],
    [1.25, 1.0, 1.5, 0.85],
    [0.5, 0.45, 0.8, 0.4],
    [0.7, 1.15, 1.9, 1.0],
  ];
  const ARROW = [0.75, 1.05, 1.0, 1.0], RANGE = 400;

  // Relyef: har qo'shin o'z qirida turadi, o'rtada vodiy. [x, z, balandlik, kenglik x, kenglik z]
  const HILLS = [
    [0, 720, 46, 1100, 270], [0, -720, 46, 1100, 270],
    [2300, 0, 95, 420, 900], [-2300, 0, 95, 420, 900],
  ];
  // Balandlik va hosilalari: h, hx, hz, hxx, hxz, hzz
  function ground(x, z, o) {
    let h = 0, hx = 0, hz = 0, xx = 0, xz = 0, zz = 0;
    for (const [cx, cz, a, sx, sz] of HILLS) {
      const u = (x - cx) / sx, v = (z - cz) / sz, e = a * Math.exp(-(u * u + v * v));
      const p = -2 * u / sx, q = -2 * v / sz;
      h += e; hx += e * p; hz += e * q;
      xx += e * (p * p - 2 / (sx * sx)); xz += e * p * q; zz += e * (q * q - 2 / (sz * sz));
    }
    if (o) { o[0] = h; o[1] = hx; o[2] = hz; o[3] = xx; o[4] = xz; o[5] = zz; }
    return h;
  }

  /* Taktikalar. row(tur, soni, r markaz, f, buyruq, qatorlar, egilish)
     Har birida jami: 40 nayzachi, 20 qilichboz, 20 kamonchi, 20 otliq; shundan 10 tasi zaxira. */
  const adv = (delay = 0) => ({ k: 'adv', delay });
  const hold = until => ({ k: 'hold', until });
  const path = (delay, ...pts) => ({ k: 'path', delay, pts });
  const res = { k: 'res' };
  function builder() {
    const out = [];
    const row = (type, n, r, f, ord, rows = 1, bend = 0, gap = 142) => {
      const cols = Math.ceil(n / rows);
      for (let i = 0; i < n; i++) {
        const c = i % cols, q = (i / cols) | 0, inRow = Math.min(cols, n - q * cols);
        const o = (c - (inRow - 1) / 2) * gap;
        out.push({ type, r: r + o, f: f - q * (type === CAV ? 125 : 95) + bend * (o / 700) ** 2, ord });
      }
    };
    return { out, row };
  }
  // beats: sinov.js o'lchagan, 60% dan ko'p yutadigan raqiblari
  const TACTICS = [
    {
      id: 'tolgama', beats: ['devor'], name: 'To‘lg‘ama', side: false,
      about: 'Piyoda markazni ushlab turadi, otliqlar ikki qanotdan aylanib o‘tib, raqibga orqadan zarba beradi.',
      arrows: [[[-1250, 0], [-1650, 700], [-900, 1500]], [[1250, 0], [1650, 700], [900, 1500]]],
      make({ row }) {
        row(SPEAR, 34, 0, 60, adv(6), 2);
        row(SWORD, 16, 0, -150, adv(10));
        row(ARCH, 20, 0, -250, adv(6), 2, 0, 150);
        for (const s of [-1, 1]) row(CAV, 10, s * 1480, 40, path(4, [s * 1720, 650], [s * 1450, 1420], [s * 700, 1560]), 4, 0, 160);
        row(SPEAR, 6, -240, -480, res, 1, 0, 150); row(SWORD, 4, 480, -480, res, 1, 0, 150);
      },
    },
    {
      id: 'yarimoy', beats: ['tolgama', 'soxta'], name: 'Yarim oy', side: false,
      about: 'Markaz joyida turib zarbani o‘ziga oladi, kuchli qanotlar esa kechroq chiqib, raqibni ikki yondan qisib oladi.',
      arrows: [[[-1240, 0], [-1240, 600], [-350, 800]], [[1240, 0], [1240, 600], [350, 800]]],
      make({ row }) {
        row(SPEAR, 20, 0, 140, hold(111), 2, 25);
        row(ARCH, 20, 0, -55, hold(111), 2, 16, 130);
        row(SWORD, 2, 0, -250, hold(80), 1, 0, 500);
        for (const s of [-1, 1]) {
          row(SWORD, 8, s * 1180, -55, path(33, [s * 1240, 375], [s * 205, 545]), 2);
          row(SPEAR, 8, s * 1240, -250, path(33, [s * 1320, 335], [s * 205, 545]), 2);
          row(CAV, 8, s * 1600, -195, path(66, [s * 1650, 630], [s * 1200, 1115], [s * 450, 1115]), 2, 0, 160);
        }
        row(CAV, 4, 0, -760, res, 1, 0, 170); row(SPEAR, 4, 0, -640, res); row(SWORD, 2, 0, -640, res, 1, 0, 800);
      },
    },
    {
      id: 'pona', beats: ['qiya', 'devor', 'tolgama'], name: 'Pona', side: false,
      about: 'Butun kuch markazga yig‘iladi: qilichbozlar safni yoradi, otliqlar teshikdan kirib raqibni ikkiga bo‘ladi.',
      arrows: [[[0, 250], [0, 1450]]],
      make({ row }) {
        let f = 330;
        for (const n of [2, 4, 6]) { row(SWORD, n, 0, f, adv(0)); f -= 95; }
        row(SWORD, 4, 0, f, adv(0)); row(SPEAR, 8, 0, f - 95, adv(0)); row(SPEAR, 10, 0, f - 190, adv(0));
        row(CAV, 14, 0, f - 320, path(20, [0, 520], [0, 1150]), 2, 0, 160);
        for (const s of [-1, 1]) {
          row(SPEAR, 9, s * 1000, -30, hold(58), 1);
          row(ARCH, 10, s * 860, -150, hold(58), 2, 0, 150);
        }
        row(CAV, 6, 0, -620, res, 1, 0, 170); row(SPEAR, 4, 0, -740, res); row(SWORD, 4, 0, -440, adv(12));
      },
    },
    {
      id: 'qiya', beats: ['tolgama', 'yarimoy', 'devor'], name: 'Qiya saf', side: true,
      about: 'Bir qanot haddan tashqari kuchaytiriladi va birinchi uradi, zaif qanot esa orqada kutib, jangdan qochadi.',
      arrows: [[[950, 200], [950, 1000], [200, 1250]]],
      make({ row }) {
        row(SWORD, 16, 950, 210, adv(0), 3);
        row(SPEAR, 12, 900, -80, adv(2), 2);
        row(CAV, 12, 1560, 160, path(4, [1640, 700], [1150, 1380], [300, 1400]), 4, 0, 160);
        row(ARCH, 10, 700, -370, adv(4), 2, 0, 150);
        for (let i = 0; i < 22; i++) row(SPEAR, 1, 260 - i * 90, -60 - i * 24, hold(85));
        row(ARCH, 10, -500, -400, hold(70), 1, 0, 150);
        row(CAV, 4, -1650, -480, hold(70), 2);
        row(CAV, 4, 500, -640, res, 1, 0, 170); row(SPEAR, 6, 0, -760, res, 1); row(SWORD, 4, 900, -500, adv(6));
      },
    },
    {
      id: 'devor', beats: ['soxta', 'yarimoy'], name: 'Qalqon devori', side: false,
      about: 'Nayzachilar qir ustida devor bo‘lib turadi, kamonchilar yuqoridan otadi. Raqib charchagach, otliqlar qarshi hujumga o‘tadi.',
      arrows: [[[-1350, -100], [-1350, 450], [-700, 700]], [[1350, -100], [1350, 450], [700, 700]]],
      make({ row }) {
        row(SPEAR, 34, 0, 40, hold(105), 2, -50);
        row(ARCH, 20, 0, -165, hold(105), 1, -40, 135);
        row(SWORD, 16, 0, -290, hold(68), 1, -40, 150);
        for (const s of [-1, 1]) row(CAV, 8, s * 1500, -230, { k: 'path', delay: 92, pts: [[s * 1500, 300], [s * 900, 620]] }, 3, 0, 160);
        row(SPEAR, 6, 0, -520, res); row(CAV, 4, 0, -640, res, 1, 0, 170); row(SWORD, 4, 0, -410, hold(80), 1, 0, 300);
      },
    },
    {
      id: 'soxta', beats: ['pona', 'qiya'], name: 'Soxta chekinish', side: false,
      about: 'Otliqlar hujum qilib, ataylab qochadi. Quvgan raqib safini buzib, uch tomondan tayyor turgan pistirmaga kiradi.',
      arrows: [[[-90, 200], [-90, 800]], [[90, 800], [90, -250]]],
      make({ row }) {
        const lure = { k: 'lure', go: 720, back: -330 };
        row(CAV, 12, 0, 230, lure, 2, 0, 165);
        for (const s of [-1, 1]) {
          row(SPEAR, 12, s * 860, -40, hold(56), 2);
          row(SWORD, 8, s * 1040, -250, { k: 'path', delay: 50, pts: [[s * 1050, 260], [s * 600, 420]] }, 2);
          row(ARCH, 10, s * 640, -260, hold(80), 2, 0, 150);
        }
        row(SPEAR, 14, 0, -400, hold(80));
        row(CAV, 8, 0, -760, res, 2, 0, 170); row(SPEAR, 2, 0, -620, res); row(SWORD, 4, 0, -510, hold(80), 1, 0, 200);
      },
    },
  ];
  function deploy(id, mirror) {
    const b = builder();
    TACTICS.find(t => t.id === id).make(b);
    // Turlar soni har doim bir xil bo'lsin
    const m = mirror ? -1 : 1;
    const flip = o => o.pts ? { ...o, pts: o.pts.map(p => [p[0] * m, p[1]]) } : o;
    return b.out.map(u => ({ type: u.type, r: u.r * m, f: u.f, ord: flip(u.ord) }))
      .sort((a, b) => a.type - b.type || a.r - b.r || a.f - b.f);
  }

  function rng(a) {
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const place = (side, r, f) => side ? [-r, -(BASE - f)] : [r, BASE - f];

  function create({ a, b, mirrorA, mirrorB, seed = 1 }) {
    const R = rng(seed), units = [];
    // Har jangda kichik tasodif: qo'shin ruhi va buyruqlarning kechikishi
    const luck = [0.97 + R() * 0.06, 0.97 + R() * 0.06], late = [R() * 9, R() * 9];
    [[a, mirrorA], [b, mirrorB]].forEach(([id, m], side) => deploy(id, m).forEach(d => {
      const [x, z] = place(side, d.r, d.f);
      units.push({
        i: units.length, side, type: d.type, ord: d.ord, mode: d.ord.k, x, z, px: x, pz: z,
        a: side ? Math.PI : 0, pa: side ? Math.PI : 0, men: 1000, morale: 100, tired: 0, ammo: 65,
        q: (0.9 + R() * 0.2) * luck[side], late: late[side], wp: 0, state: 'idle', tgt: null, contact: 0, lure: 0, lost: 0, gone: false, disorder: 0,
        gx: x, gz: z, sp: 0, v: 0, vol: 0, wait: 0, hit: 0, hurt: 0, n: 0, press: false, fled: false,
      });
    }));
    const side = () => ({ men: 100000, active: 100000, kills: { front: 0, flank: 0, rear: 0, arrow: 0, chase: 0 }, reserve: false, morale: 100 });
    return { t: 0, units, sides: [side(), side()], events: [], winner: null, volleys: [], log: [], rand: R };
  }

  // a burchak: 0 => -z tomonga qaraydi (0-tomon oldinga)
  const dirX = a => Math.sin(a), dirZ = a => -Math.cos(a);
  const len = (x, z) => Math.sqrt(x * x + z * z);
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  function reserve(b, side, sector, auto) {
    const S = b.sides[side];
    if (S.reserve || b.winner !== null) return false;
    S.reserve = true;
    for (const u of b.units) if (u.side === side && u.mode === 'res') {
      u.mode = 'path'; u.wp = 0; u.ord = { k: 'path', delay: 0, pts: [[sector * 1050 + u.i % 5 * 60 - 120, 150]] }; u.press = true;
    }
    b.events.push({ t: b.t, side, k: auto ? 'autores' : 'res', sector });
    return true;
  }

  function step(b) {
    if (b.winner !== null) { after(b); return; }
    b.t += DT; b.volleys.length = 0;
    const us = b.units, live = us.filter(u => !u.gone), fit = [[], []];
    for (const u of live) { u.px = u.x; u.pz = u.z; u.pa = u.a; u.hit = 0; u.hurt = 0; u.n = 0; if (u.state !== 'rout') fit[u.side].push(u); }

    for (const u of live) if (u.state !== 'rout') {
      const foes = fit[1 - u.side]; let e = null, d = 1e9;
      for (let i = 0; i < foes.length; i++) { const o = foes[i], x = o.x - u.x, z = o.z - u.z, q = x * x + z * z; if (q < d) { d = q; e = o; } }
      d = Math.sqrt(d);
      if (u.tgt && (u.tgt.gone || u.tgt.state === 'rout')) u.tgt = null;
      if (u.tgt && u.contact > 0) { const q = len(u.tgt.x - u.x, u.tgt.z - u.z); if (q < reach(u, u.tgt) * 1.25) { e = u.tgt; d = q; } else u.tgt = null; }
      think(b, u, e, d, foes);
    }
    // Zarar bir vaqtda hisoblanadi, tomonlarning navbati ta'sir qilmaydi
    for (const u of live) if (u.state !== 'rout') {
      const e = u.tgt;
      if (u.state === 'fight' && e) {
        const p = power(u) * VS[u.type][e.type] * high(u, e), w = where(u, e);
        let k = 7.2 * p * [1, 1.7, 2.5][w] * (u.mode === 'hold' ? 1.18 : 1) * (e.disorder > 0 ? 1.3 : 1) / (1 + 0.14 * Math.max(0, e.n - 1)); e.n++;
        if (u.type === CAV && u.contact < 7) { const sh = e.type === SPEAR && w === 0 ? 0.6 : 2.1; k *= sh; if (sh > 1) e.hurt += 1.3; }
        const n = Math.min(k * DT, e.men); e.hit += n; e.hurt += [0, 1.5, 2.9][w];
        b.sides[u.side].kills[['front', 'flank', 'rear'][w]] += n;
        u.contact += DT; u.tired = Math.min(1, u.tired + DT / 95);
      } else {
        u.contact = 0;
        if (u.state === 'shoot' && e) {
          const near = fit[u.side].some(o => o !== u && o.state === 'fight' && o.tgt === e);
          const n = Math.min(6 * power(u) * ARROW[e.type] * high(u, e) * (near ? 0.45 : 1) * DT, e.men);
          e.hit += n; e.hurt += 0.25; b.sides[u.side].kills.arrow += n; u.ammo -= DT;
          u.vol -= DT;
          if (u.vol <= 0) { u.vol = 2.4 + (u.i % 7) * 0.13; b.volleys.push([u, e]); }
        }
        u.tired = Math.max(0, Math.min(1, u.tired + (u.state === 'move' && u.type !== CAV ? DT / 260 : -DT / 160)));
      }
      u.disorder = Math.max(0, u.disorder - DT);
    }
    for (const u of live) if (u.state === 'rout') {
      for (const o of fit[1 - u.side]) if (len(o.x - u.x, o.z - u.z) < 115) {
        const n = Math.min((o.type === CAV ? 9 : 4) * power(o) * DT, u.men); u.hit += n; b.sides[o.side].kills.chase += n; break;
      }
    }
    const S = b.sides;
    for (const s of S) s.active = 0;
    for (const u of live) {
      u.lost = u.hit; u.men -= u.hit;
      if (u.state !== 'rout') {
        const shame = 1 - S[u.side].out / 100 || 1;
        u.morale -= u.hit / 10 * 1.5 + u.hurt * DT + Math.max(0, u.n - 1) * 0.55 * DT;
        if (!u.n) u.morale = Math.min(100 * shame, u.morale + 0.7 * DT);
        if (u.morale < 22 || u.men < 180) flee(b, u, live);
      }
      if (u.men < 40) { S[u.side].kills; u.men = 0; u.gone = true; }
    }
    for (const u of live) if (!u.gone) move(b, u, live);
    let men = [0, 0], mor = [0, 0], nn = [0, 0];
    for (const u of us) { men[u.side] += u.men; if (!u.gone && u.state !== 'rout') { S[u.side].active += u.men; mor[u.side] += u.morale * u.men; nn[u.side] += u.men; } }
    S.forEach((s, i) => { s.men = men[i]; s.morale = nn[i] ? mor[i] / nn[i] : 0; s.out = Math.max(0, 1 - s.active / Math.max(1, s.men + (1 - s.men / 1e5) * 4e4)) * 60; });
    if (Math.round(b.t / DT) % 10 === 0) b.log.push([b.t, S[0].active, S[1].active]);

    // Kompyuter zaxirani eng qiyin sektorga kiritadi; o'yinchi unutsa, zaxira o'zi kiradi
    for (const side of [0, 1]) if (!S[side].reserve) {
      const lim = side || b.auto ? 82000 : 62000;
      if (S[side].active < lim) reserve(b, side, weakest(b, side), !side);
    }
    const [p, q] = [S[0].active, S[1].active];
    if (p < BREAK || q < BREAK || b.t > LIMIT) {
      b.winner = p >= q ? 0 : 1; b.events.push({ t: b.t, side: b.winner, k: 'end' });
      for (const u of us) if (!u.gone) { if (u.side !== b.winner) u.state = 'rout'; else { u.state = 'win'; u.tgt = null; } }
    }
  }
  function after(b) {
    b.t += DT; b.volleys.length = 0;
    const live = b.units.filter(u => !u.gone);
    for (const u of live) { u.px = u.x; u.pz = u.z; u.pa = u.a; u.lost = 0; }
    for (const u of live) if (u.state === 'rout') move(b, u, live);
  }
  function weakest(b, side) {
    const v = [0, 0, 0];
    for (const u of b.units) { const r = side ? -u.x : u.x, k = r < -480 ? 0 : r > 480 ? 2 : 1; if (!u.gone && u.state !== 'rout') v[k] += (u.side === side ? 1 : -1) * u.men; }
    return v.indexOf(Math.min(...v)) - 1;
  }
  const reach = (u, e) => (TYPES[u.type].reach + TYPES[e.type].reach) / 2;
  const power = u => u.men / 1000 * (0.55 + 0.45 * u.morale / 100) * (1 - 0.4 * u.tired) * u.q;
  const high = (u, e) => 1 + Math.max(-0.28, Math.min(0.28, (ground(u.x, u.z) - ground(e.x, e.z)) / 45));
  function where(u, e) {
    const dx = u.x - e.x, dz = u.z - e.z, l = len(dx, dz) || 1, c = (dx * dirX(e.a) + dz * dirZ(e.a)) / l;
    return c > 0.45 ? 0 : c > -0.45 ? 1 : 2;
  }
  function flee(b, u, live) {
    u.state = 'rout'; u.tgt = null; u.contact = 0;
    for (const o of live) if (o !== u && o.state !== 'rout' && len(o.x - u.x, o.z - u.z) < 260) o.morale += o.side === u.side ? -4.5 : 4;
    const r = u.side ? -u.x : u.x;
    b.events.push({ t: b.t, side: u.side, k: 'rout', type: u.type, sector: r < -480 ? -1 : r > 480 ? 1 : 0, x: u.x, z: u.z });
  }
  function go(u, x, z, s) { u.state = 'move'; u.gx = x; u.gz = z; u.sp = s; }

  function think(b, u, e, d, foes) {
    const o = u.ord, T = TYPES[u.type], t = b.t;
    u.gx = u.x; u.gz = u.z; u.sp = 0;
    if (!e) { u.state = 'idle'; return; }
    if (u.mode === 'lure') {
      if (u.lure === 0) {
        const [gx, gz] = place(u.side, u.side ? -u.x : u.x, o.go);
        if (d < 120 || Math.abs(gz - u.z) < 25) { u.lure = 1; u.wait = t + 5; } else return go(u, gx, gz, T.speed);
      }
      if (u.lure === 1) { if (t < u.wait) return d < reach(u, e) * 1.1 ? fight(u, e) : void (u.state = 'idle'); u.lure = 2; b.events.push({ t, side: u.side, k: 'lure' }); }
      const [gx, gz] = place(u.side, (u.side ? -u.x : u.x) * 0.98, o.back);
      if (Math.abs(gz - u.z) > 30) {
        for (const f of foes) if (len(f.x - u.x, f.z - u.z) < 420) f.disorder = 24;
        return go(u, gx, gz, T.speed * 0.8);
      }
      u.mode = 'hold'; u.ord = hold(t + 12); return;
    }
    if (d < reach(u, e) * 1.12) return fight(u, e);
    if (u.type === ARCH && u.ammo > 0 && d < RANGE) { u.tgt = e; u.state = 'shoot'; return; }
    u.tgt = null;
    const slow = u.type === CAV ? T.speed : 14;
    if (u.mode === 'res') { if (d < 170) return go(u, e.x, e.z, T.speed); u.state = 'idle'; return; }
    if (u.mode === 'hold') {
      if (t >= u.ord.until + u.late) u.mode = 'hunt';
      else { if (d < 125 && u.type !== ARCH) return go(u, e.x, e.z, T.speed); u.state = 'idle'; return; }
    }
    if (u.mode === 'adv') {
      if (t < o.delay + u.late) { u.state = 'idle'; return; }
      // Saf faqat oldidagi raqibga yuradi, yondagisiga burilmaydi: qanotdan zarba shuning uchun xavfli
      const ahead = (e.z - u.z) * (u.side ? 1 : -1);
      if (d < 270 && ahead > Math.abs(e.x - u.x) * 1.1) return go(u, e.x, e.z, slow);
      const f = u.side ? BASE + u.z : BASE - u.z;
      if (f > 1250) u.mode = 'hunt'; else return go(u, u.x, u.z + (u.side ? 100 : -100), slow);
    }
    if (u.mode === 'path') {
      if (t < o.delay + u.late) { if (d < 180) return go(u, e.x, e.z, T.speed); u.state = 'idle'; return; }
      const p = o.pts[u.wp];
      if (!p || (d < 165 && (u.wp > 0 || u.type !== CAV || u.press))) u.mode = 'hunt';
      else {
        const [gx, gz] = place(u.side, p[0], p[1]);
        const dx = gx - u.x, dz = gz - u.z;
        if (len(dx, dz) < 110) u.wp++;
        return go(u, gx, gz, T.speed);
      }
    }
    // Ov rejimi: eng qulay nishon
    let best = e, s = 1e9;
    for (const f of foes) { const q = len(f.x - u.x, f.z - u.z) / (0.6 + 0.4 * VS[u.type][f.type]) * (f.state === 'fight' ? 0.85 : 1); if (q < s) { s = q; best = f; } }
    go(u, best.x, best.z, T.speed);
  }
  function fight(u, e) { if (u.tgt !== e) { u.tgt = e; u.contact = u.contact > 0 ? 8 : 0; } u.state = 'fight'; u.gx = e.x; u.gz = e.z; u.sp = 8; }

  const G = [0, 0, 0, 0, 0, 0];
  function move(b, u, live) {
    const T = TYPES[u.type]; let vx = 0, vz = 0, want = u.a;
    if (u.state === 'rout') {
      const hz = u.side ? -1 : 1; vx = Math.sin(u.i * 7.3) * 0.35; vz = hz; const l = len(vx, vz), s = T.speed * 1.25; vx *= s / l; vz *= s / l;
      if (Math.abs(u.pz) > EDGE) { u.gone = true; u.fled = true; }
    } else {
      const dx = u.gx - u.x, dz = u.gz - u.z, l = len(dx, dz);
      const stop = u.state === 'fight' ? reach(u, u.tgt) * 0.9 : 6;
      if (u.sp && l > stop) { const s = Math.min(u.sp * (1 - 0.3 * u.tired), (l - stop) / DT); vx = dx / l * s; vz = dz / l * s; }
      if (u.state === 'shoot') want = Math.atan2(u.tgt.x - u.x, -(u.tgt.z - u.z));
      else if (l > 4 && u.sp) want = Math.atan2(dx, -dz);
      else if (u.state === 'idle') want = u.side ? Math.PI : 0;
      if (u.state !== 'fight') for (let i = 0; i < live.length; i++) {
        const o = live[i], ox = u.px - o.px, oz = u.pz - o.pz, m = 100;
        if (ox > m || ox < -m || oz > m || oz < -m || o === u || o.side !== u.side || o.state === 'rout') continue;
        const q = len(ox, oz);
        if (q < m && (u.sp || o.state === 'idle')) { const k = (m - q) / m * (u.sp ? 13 : 4) / (q || 1); vx += ox * k; vz += oz * k; }
      }
    }
    ground(u.px, u.pz, G);
    const v = len(vx, vz), up = v ? (G[1] * vx + G[2] * vz) / v : 0, k = Math.max(0.6, Math.min(1.12, 1 - up * 1.6));
    u.x += vx * k * DT; u.z += vz * k * DT; u.v = v * k;
    u.x = Math.max(-2050, Math.min(2050, u.x));
    if (u.state === 'rout') want = Math.atan2(vx, -vz);
    const da = wrap(want - u.a), tr = (u.state === 'fight' ? 0.35 : u.type === CAV ? 1.8 : 1.2) * DT;
    u.a = u.a + Math.max(-tr, Math.min(tr, da));
  }
  return { DT, BASE, TYPES, TACTICS, HILLS, SPEAR, SWORD, ARCH, CAV, ground, deploy, place, create, step, reserve };
})();
if (typeof module !== 'undefined') module.exports = Sim;
