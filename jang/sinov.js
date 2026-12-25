/* Taktikalar muvozanati: node sinov.js [takror]. Jadvalda satrdagi taktikaning g'alaba foizi.
   Juftliklar protsessor yadrolari bo'yicha parallel hisoblanadi. */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const Sim = require('./sim.js'), ids = Sim.TACTICS.map(t => t.id);
function pair(a, b, N) {
  let w = 0, first = 0, T = 0, L = [0, 0];
  for (let s = 0; s < N; s++) {
    const swap = s % 2, g = Sim.create({ a: swap ? b : a, b: swap ? a : b, mirrorA: !!(s & 2), mirrorB: !!(s & 4), seed: s * 977 + 5 });
    g.auto = true; while (g.winner === null) Sim.step(g);
    if (g.winner === (swap ? 1 : 0)) w++;
    if (g.winner === 0) first++;
    T += g.t; L[0] += 1e5 - g.sides[g.winner].men; L[1] += 1e5 - g.sides[1 - g.winner].men;
  }
  return { a, b, w, first, T, L };
}
if (!isMainThread) parentPort.on('message', ([a, b, N]) => parentPort.postMessage(pair(a, b, N)));
else {
  const N = +process.argv[2] || 16;
  for (const t of Sim.TACTICS) {
    const c = [0, 0, 0, 0], d = Sim.deploy(t.id); d.forEach(u => c[u.type]++);
    const r = d.filter(u => u.ord.k === 'res').length;
    if (c.join() !== '40,20,20,20' || r !== 10) { console.error('XATO', t.id, c.join(), 'zaxira', r); process.exit(1); }
  }
  const jobs = [], out = []; ids.forEach((a, i) => ids.slice(i).forEach(b => jobs.push([a, b, N])));
  const total = jobs.length;
  for (let i = 0; i < Math.min(4, require('os').cpus().length); i++) {
    const w = new Worker(__filename), next = () => jobs.length ? w.postMessage(jobs.shift()) : w.terminate();
    w.on('message', r => { out.push(r); next(); if (out.length === total) report(); }); next();
  }
  function report() {
    const M = {}; let T = 0, L = [0, 0], f = 0;
    for (const r of out) { M[r.a + r.b] = r.w / N; if (r.a !== r.b) M[r.b + r.a] = 1 - r.w / N; T += r.T; L[0] += r.L[0]; L[1] += r.L[1]; f += r.first; }
    console.log(' '.repeat(10) + ids.map(i => i.padStart(9)).join('') + '  o‘rtacha');
    for (const a of ids) console.log(a.padEnd(10) + ids.map(b => (a === b ? '-' : (M[a + b] * 100).toFixed(0)).padStart(9)).join('') + (ids.filter(b => b !== a).reduce((s, b) => s + M[a + b], 0) / (ids.length - 1) * 100).toFixed(0).padStart(10));
    const n = total * N;
    console.log(`1-tomon g‘alabasi ${(f / n * 100).toFixed(0)}% | o‘rtacha ${(T / n).toFixed(0)} s | yo‘qotish: g‘olib ${(L[0] / n).toFixed(0)}, mag‘lub ${(L[1] / n).toFixed(0)}`);
  }
}
