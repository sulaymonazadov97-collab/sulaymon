/* 3D ko'rinish: maydon, 200 000 askar, o'qlar, chang, bayroqlar va kamera. Three.js r160. */
const Ekran = (() => {
  const { ground, TYPES, DT } = Sim, G = [0, 0, 0, 0, 0, 0];
  const SIDE = [0x0b8fa0, 0xc02a3d], SUN = new THREE.Vector3(-0.55, 0.62, 0.42).normalize(), FOG = 0xe3d6bd;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let R, scene, cam, meshes = [], geo = [], mat, flags, dead, arrows, dust, time = 0, simT = 0, canvas;
  // Sifat darajalari: piksel zichligi, batafsillik masofasi, bitta figura nechta askar
  const LEVELS = [[2, 1, 1], [1.4, 0.8, 1], [1, 0.6, 1], [1, 0.45, 2], [0.8, 0.3, 4]];
  let level = 0, phone = false;
  const rnd = (() => { let a = 7; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  /* ---------- Askar modellari ---------- */
  // Qismlar: 0 tana, 1-2 oyoqlar, 3 qurol, 5 soya. tint=1 bo'lsa tomon rangi bilan bo'yaladi
  function maker() {
    const P = [], N = [], C = [], K = [];
    const tri = (a, b, c, col, tint, part) => {
      const u = new THREE.Vector3().subVectors(b, a), v = new THREE.Vector3().subVectors(c, a), n = u.cross(v).normalize(), k = new THREE.Color(col);
      for (const p of [a, b, c]) { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); C.push(k.r, k.g, k.b); K.push(part, tint); }
    };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    // Kesik piramida: pastki va ustki o'lchamlari alohida
    const block = (x, y, z, w, h, d, col, { tint = 0, part = 0, tw = 1, td = 1, lean = 0, bottom = false, top = true } = {}) => {
      const a = w / 2, b = d / 2, c = a * tw, e = b * td;
      const l = [V(x - a, y, z + b), V(x + a, y, z + b), V(x + a, y, z - b), V(x - a, y, z - b)];
      const t = [V(x - c, y + h, z + e + lean), V(x + c, y + h, z + e + lean), V(x + c, y + h, z - e + lean), V(x - c, y + h, z - e + lean)];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(l[i], l[j], t[j], col, tint, part); if (tw || td) tri(l[i], t[j], t[i], col, tint, part); }
      if (top && tw && td) { tri(t[0], t[1], t[2], col, tint, part); tri(t[0], t[2], t[3], col, tint, part); }
      if (bottom) { tri(l[0], l[2], l[1], col, tint, part); tri(l[0], l[3], l[2], col, tint, part); }
    };
    const shade = (w, l) => { // soya yerda, dunyo o'qlari bo'yicha
      const dx = -SUN.x / SUN.y, dz = -SUN.z / SUN.y, q = Math.hypot(dx, dz), nx = -dz / q * w / 2, nz = dx / q * w / 2, c = 0x7b6b42;
      const a = V(-nx, .12, -nz), b = V(nx, .12, nz), e = V(dx * l + nx * .5, .12, dz * l + nz * .5), f = V(dx * l - nx * .5, .12, dz * l - nz * .5);
      tri(a, b, e, c, 0, 5); if (l > 3) tri(a, e, f, c, 0, 5);
    };
    const done = () => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 105);
      return g;
    };
    return { block, tri, V, shade, done };
  }
  const SKIN = 0xb98256, STEEL = 0xb9c0c4, WOOD = 0x6b4526, DARK = 0x3a2d26, GOLD = 0xd9b45a, BOOT = 0x4a3324;
  function soldier(type, lod) {
    const m = maker(), b = m.block;
    if (type === Sim.CAV) {
      const horse = 0x6f4a2f;
      if (lod === 2) { b(0, 1.2, 0, 1.5, 2, 4.4, horse, { tw: .8 }); b(0, 3.2, .2, 1.3, 2.6, 1.3, 0xffffff, { tint: 1, tw: .3, td: .3, top: false }); m.shade(2.6, 4.2); return m.done(); }
      b(0, 1.9, 0, 1.4, 1.6, 4, horse, { tw: .8, td: .95, bottom: lod === 0 });
      b(0, 2.9, -1.9, .7, 1.9, 1.1, horse, { tw: .7, td: .6, lean: -.8 });
      b(0, 4.2, -3, .55, .75, 1.5, horse, { tw: .8 });
      if (lod === 0) { for (const [x, z, p] of [[-.45, -1.5, 1], [.45, -1.5, 2], [-.45, 1.5, 2], [.45, 1.5, 1]]) b(x, 0, z, .36, 2.1, .42, 0x4b3120, { part: p, tw: 1.3 }); b(0, 1.6, 2.1, .35, 1.6, .4, DARK, { tw: 1 }); b(0, 3.35, .15, 1.6, .3, 1.7, 0xffffff, { tint: 1 }); }
      else for (const z of [-1.5, 1.5]) b(0, 0, z, 1, 2, .4, 0x4b3120, { part: z > 0 ? 1 : 2, top: false });
      b(0, 3.5, .1, 1.15, 1.6, .85, 0xffffff, { tint: 1, tw: 1.1 });
      if (lod === 0) b(0, 5.1, .1, .6, .6, .6, SKIN);
      b(0, lod ? 5.1 : 5.6, .1, .8, lod ? 1.3 : .9, .8, STEEL, { tw: 0, td: 0 });
      b(.85, 3.9, -1.5, .14, .14, 6.4, WOOD, { part: 3 }); b(.85, 3.85, -5, .32, .3, .9, STEEL, { part: 3, tw: .3 });
      if (lod === 0) b(-.8, 3.6, 0, .18, 1.2, 1.2, 0xffffff, { tint: .75, tw: 1, td: .7 });
      m.shade(2.4, 4.6); return m.done();
    }
    if (lod === 2) { b(0, 0, 0, 2.2, 4.4, 1.9, 0xffffff, { tint: .95, tw: 0, td: 0 }); m.shade(2, 2.8); return m.done(); }
    const robe = type === Sim.ARCH ? .82 : 1;
    if (lod === 0) { b(-.28, 0, 0, .38, 1.4, .45, BOOT, { part: 1, tw: 1.2 }); b(.28, 0, 0, .38, 1.4, .45, BOOT, { part: 2, tw: 1.2 }); b(0, 1.75, 0, 1.28, .22, .9, WOOD); }
    b(0, lod ? .3 : 1.05, 0, 1.35, lod ? 2.2 : .8, .95, 0xffffff, { tint: robe, tw: .82, td: .8 });
    if (lod === 0) { b(0, 1.85, 0, 1.05, 1.1, .7, type === Sim.SWORD ? STEEL : 0xffffff, { tint: type === Sim.SWORD ? .35 : robe, tw: 1.15 }); b(0, 2.95, 0, .52, .55, .52, SKIN); }
    b(0, lod ? 2.5 : 3.4, 0, .72, lod ? 1.3 : .85, .72, type === Sim.ARCH ? 0xe9e0cc : STEEL, { tw: type === Sim.ARCH ? .55 : 0, td: type === Sim.ARCH ? .55 : 0 });
    if (type === Sim.SPEAR) {
      b(.72, 0.5, -.3, .13, 5.6, .13, WOOD, { part: 3, lean: -.5, top: false }); b(.72, 6, -.8, .3, .9, .2, STEEL, { part: 3, tw: 0, td: 0 });
      b(-.55, 1.1, -.62, 1.05, 1.75, .16, 0xffffff, { tint: .8, tw: .75 }); if (lod === 0) b(-.55, 1.8, -.76, .3, .35, .12, GOLD);
    } else if (type === Sim.SWORD) {
      b(.72, 1.9, -.9, .12, .2, 1.9, STEEL, { part: 3 });
      b(-.55, 1.3, -.62, 1.15, 1.2, .18, 0xffffff, { tint: .7, tw: .8 }); if (lod === 0) b(-.55, 1.7, -.78, .4, .4, .12, GOLD);
    } else {
      b(-.7, 1, -.65, .12, 1.3, .12, WOOD, { lean: -.35, top: false }); b(-.7, 2.3, -1, .12, 1.3, .12, WOOD, { lean: .35, top: false });
      if (lod === 0) b(.3, 1.8, .5, .35, 1.3, .3, WOOD, { lean: .15 });
    }
    m.shade(1.4, 3.1); return m.done();
  }
  function slots(type) {
    const T = TYPES[type], A = new Float32Array(4000), ranks = 1000 / T.files, order = [...Array(1000).keys()];
    for (let i = 999; i; i--) { const j = rnd() * (i + 1) | 0;[order[i], order[j]] = [order[j], order[i]]; }
    order.forEach((s, i) => { A[i * 4] = (s % T.files - (T.files - 1) / 2) * T.dx; A[i * 4 + 1] = ((s / T.files | 0) - (ranks - 1) / 2) * T.dz; A[i * 4 + 2] = rnd(); A[i * 4 + 3] = rnd(); });
    return new THREE.InstancedBufferAttribute(A, 4);
  }
  const LIGHT = `
    uniform vec3 uSun; varying vec3 vC; varying float vF;
    vec3 lit(vec3 c, vec3 n){ float d=max(0.,dot(n,uSun)); return c*(vec3(.50,.54,.62)*(.75+.25*n.y)+vec3(1.02,.92,.74)*d); }
    float fogF(float d){ return 1.-exp(-pow(d/9000.,2.)); }`;
  const FRAG = `varying vec3 vC; varying float vF; uniform vec3 uFog; void main(){ gl_FragColor=vec4(mix(vC,uFog,vF),1.); 
    #include <colorspace_fragment>
  }`;
  function armyMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: { uSun: { value: SUN }, uFog: { value: new THREE.Color(FOG) }, uT: { value: 0 }, uP: { value: new THREE.Vector4() }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uS: { value: new THREE.Vector4() }, uC: { value: new THREE.Color() } },
      vertexShader: `attribute vec3 color; attribute vec2 aK; attribute vec4 aS; uniform float uT; uniform vec4 uP,uS; uniform vec3 uA,uB,uC; ${LIGHT}
      // uP: x, z, burchak, ot(1)  uS: yurish, jang, tarqoqlik, g'alaba
      vec2 rot(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(v.x*c-v.y*s, v.x*s+v.y*c); }
      void main(){
        vec3 p=position, n=normal; float r=aS.z, q=aS.w, part=aK.x, horse=uP.w;
        float ph=uT*mix(8.5,11.,horse)+r*6.283, st=sin(ph+(part>1.5?3.1416:0.));
        if(part>.5&&part<2.5) p.z+=st*uS.x*(1.7-p.y*.7)*.62;
        if(part>2.5&&part<3.5){ float k=max(0.,sin(uT*5.+q*40.)); p.z-=k*uS.y*1.5; p.y+=uS.w*(1.+sin(uT*6.+q*20.))*.7-k*uS.y*.6*(1.-horse); }
        if(part<4.5) p.y+=abs(sin(ph))*uS.x*.28+uS.w*max(0.,sin(uT*5.+q*30.))*.5;
        vec2 s=aS.xy; vec2 j=vec2(r,q)-.5;
        s+=j*(1.1+uS.y*4.)+j.yx*uS.z*vec2(95.,150.);
        s.y-=uS.y*sin(uT*1.4+r*30.)*1.6;
        float a=uP.z+(r-.5)*(.22+uS.y*.9+uS.z*.8);
        if(part<4.5){ p.xz=rot(p.xz,a); n.xz=rot(n.xz,a); }
        vec2 o=rot(s,uP.z)+p.xz*(.94+q*.12);
        float y=uA.x+uA.y*o.x+uA.z*o.y+.5*(uB.x*o.x*o.x+2.*uB.y*o.x*o.y+uB.z*o.y*o.y);
        vec4 mv=viewMatrix*vec4(uP.x+o.x, y+p.y*(.94+r*.12)+.25, uP.y+o.y,1.);
        vec3 c=mix(color,uC*(.82+.36*q),aK.y); if(aK.y<.5) c*=.8+.4*r;
        vC=part>4.5?color:lit(c,n); vF=fogF(-mv.z); gl_Position=projectionMatrix*mv;
      }`, fragmentShader: FRAG, side: THREE.DoubleSide,
    });
  }

  /* ---------- Maydon ---------- */
  const noise = (() => {
    const g = Array.from({ length: 4096 }, rnd), at = (x, y) => g[(x & 63) + (y & 63) * 64], f = t => t * t * (3 - 2 * t);
    return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = f(x - i), v = f(y - j); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  })();
  function world() {
    // Osmon
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(11000, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: SUN }, uFog: { value: new THREE.Color(FOG) } },
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 uSun,uFog; void main(){ vec3 n=normalize(d); float h=max(0.,n.y);
        vec3 c=mix(uFog,vec3(.36,.60,.70),smoothstep(.02,.34,h)); c=mix(c,vec3(.13,.36,.52),smoothstep(.3,1.,h));
        float s=max(0.,dot(n,uSun)); c+=vec3(1.,.8,.5)*(pow(s,24.)*.25+pow(s,900.)*2.); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    })));
    // Yer: o'rtasi zich, chetlari siyrak to'r
    const n = phone ? 120 : 170, g = new THREE.PlaneGeometry(2, 2, n, n), p = g.attributes.position, col = new Float32Array(p.count * 3), k = new THREE.Color();
    const far = t => Math.sign(t) * (0.42 * Math.abs(t) + 0.58 * Math.abs(t) ** 3) * 8500;
    const straw = new THREE.Color(0xc9ae6c), olive = new THREE.Color(0x98985a), bare = new THREE.Color(0xd8c294), uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = far(p.getX(i)), z = far(-p.getY(i)); p.setXYZ(i, x, ground(x, z), z); uv.setXY(i, x / 90, z / 90);
      const a = noise(x / 420 + 9, z / 420), b = noise(x / 130, z / 130 + 5), h = ground(x, z);
      k.copy(straw).lerp(olive, Math.min(1, Math.max(0, a * 1.7 - .45 + (b - .5) * .5))).lerp(bare, Math.max(0, h / 60 * (b - .15)) * .7);
      col.set([k.r, k.g, k.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#e8e8e8'; q.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) { const v = 170 + rnd() * 85 | 0; q.fillStyle = `rgba(${v},${v},${v * .92 | 0},.55)`; q.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 1.5, 1 + rnd() * 5); }
    const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 4; tx.colorSpace = THREE.SRGBColorSpace;
    scene.add(new THREE.Mesh(g, solid({ map: tx })));

    // Tog'lar, teraklar, chodirlar, shahar: hammasi bitta geometriyaga yig'iladi
    const m = maker(), b = (x, z, y, w, h, d, c, o) => m.block(x, ground(x, z) + y, z, w, h, d, c, o);
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * 6.283 + rnd() * .1, r = 6200 + rnd() * 1300, x = Math.sin(a) * r, z = Math.cos(a) * r, w = 1500 + rnd() * 1300, h = 420 + rnd() * 800;
      const s = .32; m.block(x, -20, z, w, h * (1 - s), w * .8, 0x8a8a86, { tw: s, td: s, top: false }); m.block(x, -20 + h * (1 - s), z, w * s, h * s, w * .8 * s, 0xf2ede2, { tw: 0, td: 0 });
    }
    for (let i = 0; i < 620; i++) {
      const a = rnd() * 6.283, r = 2350 + rnd() ** 1.5 * 2300, x = Math.sin(a) * r * 1.1, z = Math.cos(a) * r; if (noise(x / 300, z / 300) < .45 || (Math.abs(x) < 1500 && z < -2100)) continue;
      const h = 34 + rnd() * 34; b(x, z, 0, 3, 8, 3, WOOD, { top: false }); b(x, z, 6, 11, h * .45, 11, 0x5f7440, { tw: 1.25, td: 1.25, top: false }); b(x, z, 6 + h * .45, 13.75, h * .6, 13.75, 0x6f8549, { tw: 0, td: 0 });
    }
    for (const s of [0, 1]) for (let i = 0; i < 90; i++) { // ikki qo'shin qarorgohi
      const r = (i % 18 - 8.5) * 92 + rnd() * 34, f = -900 - (i / 18 | 0) * 78 - rnd() * 24, [x, z] = Sim.place(s, r, f), big = i === 44, w = big ? 70 : 26 + rnd() * 8, c = big ? SIDE[s] : i % 5 ? 0xece2cc : SIDE[s];
      b(x, z, 0, w, w * .34, w, c, { tw: .96, td: .96, top: false }); b(x, z, w * .34, w * 1.08, w * .4, w * 1.08, big ? GOLD : 0xf6efdf, { tw: 0, td: 0 });
    }
    city(m, b);
    const geoW = m.done(); const plain = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) plain.setAttribute(k, geoW.attributes[k]);
    scene.add(new THREE.Mesh(plain, solid({})));
  }
  function city(m, b) {
    const Z = -3150, wall = 0xd3b684, brick = 0xc39c66, tile = 0x149aa6, deep = 0x0e6f8c, y0 = -4;
    const box = (x, z, w, h, d, c, o) => m.block(x, y0, z, w, h, d, c, o);
    for (const [x, z, w, d] of [[0, Z + 420, 1900, 26], [0, Z - 420, 1900, 26], [-950, Z, 26, 840], [950, Z, 26, 840]]) box(x, z, w, 74, d, wall);
    for (let x = -950; x <= 950; x += 190) for (const z of [Z + 420, Z - 420]) { box(x, z, 58, 96, 58, brick, { tw: .82, td: .82 }); }
    for (let i = 0; i < 150; i++) { const x = (rnd() - .5) * 1750, z = Z + (rnd() - .5) * 720; box(x, z, 45 + rnd() * 50, 34 + rnd() * 46, 45 + rnd() * 50, rnd() < .5 ? 0xdcc497 : 0xcfae7a); }
    const dome = (x, z, r, base, c) => {
      box(x, z, r * 2.5, base, r * 2.5, wall); const S = 14, prof = [[.86, 0], [.86, .5], [1.04, .8], [1, 1.2], [.72, 1.72], [.3, 2.1], [0, 2.4]];
      for (let i = 0; i < S; i++) for (let j = 0; j < prof.length - 1; j++) {
        const p = (t, [q, h]) => m.V(x + Math.sin(t / S * 6.2832) * q * r, y0 + base + h * r, z + Math.cos(t / S * 6.2832) * q * r), k = j < 1 ? wall : i % 2 ? c : deep;
        const a = p(i, prof[j]), d = p(i + 1, prof[j]), e = p(i + 1, prof[j + 1]), f = p(i, prof[j + 1]); m.tri(a, d, e, k, 0, 0); if (prof[j + 1][0]) m.tri(a, e, f, k, 0, 0);
      }
    };
    dome(-60, Z, 92, 150, tile); dome(-420, Z + 90, 56, 105, tile); dome(360, Z - 40, 66, 120, tile); dome(640, Z + 160, 42, 84, tile);
    for (const x of [-230, 110, 235, 490]) { box(x, Z + 60, 34, 330, 34, brick, { tw: .72, td: .72 }); m.block(x, y0 + 330, Z + 60, 36, 26, 36, tile); m.block(x, y0 + 356, Z + 60, 26, 30, 26, deep, { tw: 0, td: 0 }); }
    box(0, Z + 432, 190, 150, 50, brick); m.block(0, y0, Z + 459, 96, 112, 4, deep, { tw: .8 });
  }
  function solid({ map }) {
    return new THREE.ShaderMaterial({
      uniforms: { uSun: { value: SUN }, uFog: { value: new THREE.Color(FOG) }, map: { value: map || null } }, vertexColors: true, defines: map ? { M: 1 } : {},
      vertexShader: `${LIGHT} varying vec2 vU; void main(){ vec4 mv=viewMatrix*vec4(position,1.); vU=uv; vC=lit(color,normal); vF=fogF(-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vF; varying vec2 vU; uniform vec3 uFog; uniform sampler2D map;
        void main(){ vec3 c=vC;
        #ifdef M
          c*=.55+.5*texture2D(map,vU).r*(.6+.4*texture2D(map,vU*.13).r)*1.15;
        #endif
        gl_FragColor=vec4(mix(c,uFog,vF),1.);
        #include <colorspace_fragment>
      }`,
    });
  }

  /* ---------- Bayroq, jasad, o'q, chang ---------- */
  const inst = (g, name, n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
  function part(i, a) { a.clearUpdateRanges && a.clearUpdateRanges(); a.addUpdateRange && a.addUpdateRange(i[0] * a.itemSize, (i[1] - i[0]) * a.itemSize); a.needsUpdate = true; }
  function ring(count) { // halqa xotira: faqat yangi qismi videokartaga yuboriladi
    return { at: 0, from: 0, wrap: false, next() { const i = this.at++; if (this.at >= count) { this.at = 0; this.wrap = true; } return i; }, flush(...as) { if (this.at === this.from && !this.wrap) return; const r = this.wrap ? [0, count] : [this.from, this.at]; as.forEach(a => part(r, a)); this.from = this.at; this.wrap = false; }, reset() { this.at = this.from = 0; this.wrap = false; } };
  }
  function makeFlags() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const q = c.getContext('2d'); q.strokeStyle = q.fillStyle = '#fff'; q.lineWidth = 11; q.lineCap = q.lineJoin = 'round';
    const L = (...p) => { q.beginPath(); p.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); q.stroke(); };
    L([34, 100], [94, 28]); q.beginPath(); q.moveTo(104, 16); q.lineTo(98, 48); q.lineTo(74, 28); q.fill();                       // nayza
    L([160, 100], [222, 34]); L([164, 74], [188, 96]);                                                                             // qilich
    q.beginPath(); q.arc(300, 64, 42, -1.2, 1.2); q.stroke(); L([315, 25], [315, 103]); L([288, 64], [360, 64]); L([288, 64], [300, 54]);  // kamon
    q.beginPath(); q.moveTo(412, 106); q.quadraticCurveTo(424, 66, 414, 52); q.lineTo(440, 24); q.lineTo(446, 34); q.quadraticCurveTo(478, 44, 488, 72); q.lineTo(474, 84); q.lineTo(450, 70); q.quadraticCurveTo(452, 90, 466, 106); q.fill(); // ot
    const tx = new THREE.CanvasTexture(c), g = new THREE.InstancedBufferGeometry(), P = [], K = [], I = [];
    P.push(-.5, 0, 0, .5, 0, 0, .5, 46, 0, -.5, 46, 0); K.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); I.push(0, 1, 2, 0, 2, 3);
    for (let i = 0; i <= 5; i++) for (const y of [0, 1]) { P.push(.5 + i * 6.6, 26 + y * 20, 0); K.push(1, i / 5, y); }
    for (let i = 0; i < 5; i++) { const a = 4 + i * 2; I.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I);
    const a = inst(g, 'aP', 200, 4), b = inst(g, 'aQ', 200, 2); g.instanceCount = 200;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, map: { value: tx }, uZ: { value: 1 }, c0: { value: new THREE.Color(SIDE[0]).multiplyScalar(.9) }, c1: { value: new THREE.Color(SIDE[1]).multiplyScalar(.95) }, uFog: { value: new THREE.Color(FOG) } },
      vertexShader: `attribute vec3 aK; attribute vec4 aP; attribute vec2 aQ; uniform float uT,uZ; varying vec3 vK; varying vec2 vQ; varying float vS;
        void main(){ vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), cu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vec3 up=normalize(mix(vec3(0.,1.,0.),cu,smoothstep(.75,.3,cu.y))); float w=aK.x*sin(uT*4.-aK.y*5.+aP.x)*aK.y; vec3 p=position*uZ*aP.w; vS=1.+w*.22;
        vec3 q=aP.xyz+r*p.x*(1.-.06*abs(w))+up*(p.y+w*1.6*uZ)+vec3(0.,3.,0.); vK=aK; vQ=aQ; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 c0,c1; varying vec3 vK; varying vec2 vQ; varying float vS;
        void main(){ vec3 c=vec3(.16,.10,.06); if(vK.x>.5){ if(vK.y>.82&&abs(vK.z-.5)<(vK.y-.82)*2.6) discard; c=mix(c0,c1,vQ.y)*vS; float m=texture2D(map,vec2((vQ.x+clamp(vK.y*1.12,0.,1.))/4.,vK.z)).a; c=mix(c,vec3(1.),m*.95);} gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }));
    m.frustumCulled = false; scene.add(m); return { m, a, b };
  }
  function makeDead(n) {
    const k = maker(); k.block(0, .1, 0, 1.2, .5, 2.3, 0xffffff, { tint: 1, tw: .7 }); k.block(0, .1, -1.6, .6, .45, .6, STEEL, { tw: .5, td: .5 }); k.block(.9, .1, .3, .12, .12, 3.4, WOOD, { top: true });
    const g = k.done(), a = inst(g, 'aP', n, 4), b = inst(g, 'aQ', n, 1); g.instanceCount = 0;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uSun: { value: SUN }, uFog: { value: new THREE.Color(FOG) }, c0: { value: new THREE.Color(SIDE[0]) }, c1: { value: new THREE.Color(SIDE[1]) } }, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 color; attribute vec2 aK; attribute vec4 aP; attribute float aQ; uniform vec3 c0,c1; ${LIGHT}
        void main(){ float c=cos(aP.w),s=sin(aP.w); vec3 p=position; p.xz=vec2(p.x*c-p.z*s,p.x*s+p.z*c); vec3 k=mix(color,mix(c0,c1,aQ),aK.y)*.72+vec3(.10,.08,.05);
        vec4 mv=viewMatrix*vec4(p+aP.xyz,1.); vC=lit(k,normal); vF=fogF(-mv.z); gl_Position=projectionMatrix*mv; }`, fragmentShader: FRAG,
    }));
    m.frustumCulled = false; scene.add(m); return { m, g, a, b, n, r: ring(n) };
  }
  function makeArrows(n) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = inst(g, 'aA', n, 4), b = inst(g, 'aB', n, 4); a.array.fill(-99); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uW: { value: 1 } },
      vertexShader: `attribute vec4 aA,aB; uniform float uT,uW; void main(){ float k=(uT-aA.w)/2.3; if(k<0.||k>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float H=aB.w; vec3 p=mix(aA.xyz,aB.xyz,k); p.y+=H*4.*k*(1.-k); vec3 v=normalize(aB.xyz-aA.xyz+vec3(0.,H*4.*(1.-2.*k),0.));
        vec4 c=viewMatrix*vec4(p,1.); vec3 d=normalize((viewMatrix*vec4(v,0.)).xyz); vec2 s=normalize(vec2(-d.y,d.x)+1e-4); float w=max(.16,-c.z*.0011)*uW;
        c.xyz+=d*position.y*7.; c.xy+=s*position.x*w; gl_Position=projectionMatrix*c; }`,
      fragmentShader: 'void main(){ gl_FragColor=vec4(.17,.12,.09,1.); }',
    }));
    m.frustumCulled = false; scene.add(m); return { m, a, b, n, r: ring(n) };
  }
  function makeDust(n) {
    const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(new Float32Array(n * 4), 4), b = new THREE.BufferAttribute(new Float32Array(n * 3), 3); a.array.fill(-99);
    a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', b); g.setAttribute('aA', a);
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uH: { value: 800 } },
      vertexShader: `attribute vec4 aA; uniform float uT,uH; varying float vA; void main(){ float k=(uT-aA.x)/aA.y; vec4 mv=viewMatrix*vec4(position+vec3(k*14.,k*aA.z*.35,0.),1.); vA=(k<0.||k>1.)?0.:aA.w*sin(3.14*sqrt(k))*smoothstep(20.,120.,-mv.z);
        gl_Position=projectionMatrix*mv; gl_PointSize=vA<.004?0.:min(260.,aA.z*(.5+k)*uH/-mv.z); }`,
      fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(.86,.77,.60,vA*pow(max(0.,1.-d),1.4));
        #include <colorspace_fragment>
      }`,
    }));
    m.frustumCulled = false; scene.add(m); return { m, a, b, n, r: ring(n) };
  }
  function puff(x, z, size, life, alpha) { const i = dust.r.next(); dust.b.setXYZ(i, x, ground(x, z) + size * .16, z); dust.a.setXYZW(i, simT, life, size, alpha); }

  /* ---------- Kamera ---------- */
  const view = { x: 0, z: 420, d: 1500, yaw: 0, pitch: .44 }; let fly = null;
  const clampView = () => { view.x = Math.max(-2300, Math.min(2300, view.x)); view.z = Math.max(-2100, Math.min(2100, view.z)); view.d = Math.max(38, Math.min(4200, view.d)); view.pitch = Math.max(.05, Math.min(1.5, view.pitch)); };
  function flyTo(v, t = 1.6) { const w = canvas.clientWidth / canvas.clientHeight; if (v.d > 600 && w < 1) v = { ...v, d: Math.min(4200, v.d * (1 + (1 - w) * 1.15)) }; if (still) { Object.assign(view, v); fly = null; } else fly = { a: { ...view }, b: { ...view, ...v }, t: 0, T: t }; }
  function controls() {
    const ps = new Map(); let last = null;
    const pan = (dx, dy) => { const k = view.d * .0016, s = Math.sin(view.yaw), c = Math.cos(view.yaw); view.x -= (dx * c + dy * s * 1.4) * k; view.z -= (dy * c * 1.4 - dx * s) * k; };
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch { } ps.set(e.pointerId, [e.clientX, e.clientY]); last = null; fly = null; });
    canvas.addEventListener('pointermove', e => {
      const p = ps.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ps.set(e.pointerId, [e.clientX, e.clientY]);
      if (ps.size === 1) { if (e.buttons & 2 || e.shiftKey) { view.yaw -= dx * .005; view.pitch += dy * .004; } else pan(dx, dy); }
      else if (ps.size === 2) {
        const [a, b] = [...ps.values()], n = { l: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]), y: (a[1] + b[1]) / 2 };
        if (last) { view.d *= last.l / Math.max(20, n.l); view.yaw += Math.atan2(Math.sin(n.a - last.a), Math.cos(n.a - last.a)); view.pitch += (n.y - last.y) * .004; } last = n;
      }
      clampView();
    });
    const up = e => { ps.delete(e.pointerId); last = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); fly = null; view.d *= Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * .0016); clampView(); }, { passive: false });
    const keys = {}; canvas.addEventListener('keydown', e => { keys[e.key.toLowerCase()] = 1; if (/^arrow/i.test(e.key)) e.preventDefault(); }); addEventListener('keyup', e => delete keys[e.key.toLowerCase()]); canvas.addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
    return dt => { const k = 620 * dt, h = (keys.arrowleft || keys.a ? 1 : 0) - (keys.arrowright || keys.d ? 1 : 0), v = (keys.arrowup || keys.w ? 1 : 0) - (keys.arrowdown || keys.s ? 1 : 0); if (h || v) { fly = null; pan(h * k, v * k); } if (keys.q) view.yaw += dt; if (keys.e) view.yaw -= dt; if (keys['+'] || keys['=']) view.d *= 1 - dt; if (keys['-']) view.d *= 1 + dt; clampView(); };
  }
  let keysTick;
  function aim(dt) {
    keysTick(dt);
    if (fly) { fly.t = Math.min(1, fly.t + dt / fly.T); const e = fly.t < .5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2; for (const k in fly.b) view[k] = k === 'd' ? fly.a.d * (fly.b.d / fly.a.d) ** e : fly.a[k] + (fly.b[k] - fly.a[k]) * e; if (fly.t >= 1) fly = null; }
    const y = ground(view.x, view.z) + 3, c = Math.cos(view.pitch) * view.d;
    cam.position.set(view.x + Math.sin(view.yaw) * c, y + Math.sin(view.pitch) * view.d, view.z + Math.cos(view.yaw) * c);
    cam.position.y = Math.max(cam.position.y, ground(cam.position.x, cam.position.z) + 7);
    cam.lookAt(view.x, y, view.z);
  }

  /* ---------- Asosiy ---------- */
  function resize() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, L = LEVELS[level]; R.setPixelRatio(Math.min(devicePixelRatio || 1, L[0])); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 56 : 44; cam.updateProjectionMatrix(); dust.m.material.uniforms.uH.value = h * R.getPixelRatio() * 1.1; }
  function init(cv) {
    canvas = cv; phone = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
    R = new THREE.WebGLRenderer({ canvas, antialias: !phone, powerPreference: 'high-performance' });
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(44, 1, 4, 13000);
    world(); mat = armyMaterial();
    for (let t = 0; t < 4; t++) { const s = slots(t); geo.push([0, 1, 2].map(l => { const g = soldier(t, l); g.setAttribute('aS', s); g.instanceCount = 1000; return g; })); }
    for (let i = 0; i < 200; i++) {
      const m = new THREE.Mesh(geo[0][2], mat), v = { x: 0, z: 0, a: 0, walk: 0, fight: 0, dis: 0, win: 0, men: 1000, side: i < 100 ? 0 : 1, type: 0 }; m.userData = v; m.visible = false;
      m.onBeforeRender = () => {
        const u = mat.uniforms; ground(v.x, v.z, G); u.uP.value.set(v.x, v.z, v.a, v.type === 3 ? 1 : 0); u.uA.value.set(G[0], G[1], G[2]); u.uB.value.set(G[3], G[4], G[5]);
        u.uS.value.set(v.walk, v.fight, v.dis, v.win); u.uC.value.set(SIDE[v.side]); u.uT.value = time; mat.uniformsNeedUpdate = true;
        m.geometry.instanceCount = Math.max(1, Math.ceil(v.men / LEVELS[level][2]));
      };
      scene.add(m); meshes.push(m);
    }
    flags = makeFlags(); dead = makeDead(phone ? 16000 : 44000); arrows = makeArrows(phone ? 3000 : 6000); dust = makeDust(phone ? 900 : 2200);
    keysTick = controls(); level = self.SIFAT ?? (phone ? 1 : 0); new ResizeObserver(resize).observe(canvas); resize();
  }
  function clear() { dead.r.reset(); dead.g.instanceCount = 0; dead.count = 0; arrows.a.array.fill(-99); arrows.a.clearUpdateRanges?.(); arrows.a.needsUpdate = true; dust.a.array.fill(-99); dust.a.clearUpdateRanges?.(); dust.a.needsUpdate = true; for (const m of meshes) m.userData.owed = 0; }

  // Jangning har bir qadamidan keyin: yiqilganlar, o'qlar, chang
  function tick(b) {
    simT = b.t; const each = phone ? 3 : 1;
    for (const u of b.units) {
      const v = meshes[u.i].userData; if (u.gone) continue; const T = TYPES[u.type], c = Math.cos(u.a), s = Math.sin(u.a);
      v.owed = (v.owed || 0) + u.lost / each;
      while (v.owed >= 1) {
        v.owed--; const lx = (Math.random() - .5) * T.files * T.dx, lz = (Math.random() ** 1.6 - .56) * 1000 / T.files * T.dz * 1.1, x = u.x + lx * c - lz * s, z = u.z + lx * s + lz * c, i = dead.r.next();
        dead.a.setXYZW(i, x, ground(x, z) + .1, z, Math.random() * 6.283); dead.b.setX(i, u.side); dead.count = Math.min(dead.n, (dead.count || 0) + 1);
      }
      const r = Math.random();
      if (u.type === 3 && u.v > 12 && r < .3) puff(u.x - s * -20 + (Math.random() - .5) * 100, u.z + c * 40, 55 + Math.random() * 45, 5, .34);
      else if (u.state === 'fight' && r < .11) puff(u.x + s * 30 + (Math.random() - .5) * 110, u.z - c * 30, 60 + Math.random() * 50, 6, .3);
      else if (u.v > 6 && r < .05) puff(u.x + (Math.random() - .5) * 110, u.z, 45, 5, .2);
    }
    dead.g.instanceCount = dead.count || 0; dead.r.flush(dead.a, dead.b);
    for (const [u, e] of b.volleys) for (let i = 0, n = phone ? 26 : 55; i < n; i++) {
      const k = arrows.r.next(), x = u.x + (Math.random() - .5) * 120, z = u.z + (Math.random() - .5) * 50, X = e.x + (Math.random() - .5) * 130, Z = e.z + (Math.random() - .5) * 70;
      arrows.a.setXYZW(k, x, ground(x, z) + 4, z, simT + Math.random() * .5); arrows.b.setXYZW(k, X, ground(X, Z), Z, 34 + Math.hypot(X - x, Z - z) * .16);
    }
    arrows.r.flush(arrows.a, arrows.b); dust.r.flush(dust.a, dust.b);
  }
  const ease = (a, b, k) => a + (b - a) * k;
  // f: 0..1, oxirgi ikki qadam orasidagi o'rin
  function sync(units, f, dt) {
    const k = 1 - Math.exp(-dt * 6);
    for (const u of units) {
      const m = meshes[u.i], v = m.userData; m.visible = !u.gone; if (u.gone) continue;
      v.type = u.type; v.x = ease(u.px, u.x, f); v.z = ease(u.pz, u.z, f); v.a = ease(u.pa, u.a, f); v.men = u.men;
      const rout = u.state === 'rout'; v.walk = ease(v.walk, Math.min(1, u.v / 9), k); v.fight = ease(v.fight, u.state === 'fight' ? 1 : 0, k); v.dis = ease(v.dis, rout ? 1 : u.disorder > 0 ? .16 : 0, k * .4); v.win = ease(v.win, u.state === 'win' ? 1 : 0, k); v.rout = rout;
    }
  }
  function stage(list, dt) { // jangdan oldin: polklar yangi joyiga yurib boradi
    const k = still ? 1 : 1 - Math.exp(-dt * 3.2);
    list.forEach((u, i) => {
      const m = meshes[i], v = m.userData, first = !m.visible, dx = u.x - v.x, dz = u.z - v.z; m.visible = true; v.type = u.type; v.men = 1000; v.rout = false;
      if (first) { v.x = u.x; v.z = u.z; } else { v.x += dx * k; v.z += dz * k; }
      const l = Math.hypot(dx, dz); v.a = u.a; v.walk = Math.min(1, l / 40); v.fight = v.win = 0; v.dis = Math.min(.12, l / 900);
    });
  }
  let slow = 0, seen = 0;
  function draw(dt, running) {
    time += Math.min(dt, .1); aim(dt); const q = LEVELS[level][1] * (phone ? .8 : 1), F = flags, cp = cam.position, z = Math.max(.32, Math.min(2.1, view.d / 1250)) * (canvas.clientWidth < 700 && view.d > 900 ? .72 : 1);
    meshes.forEach((m, i) => {
      const v = m.userData, h = ground(v.x, v.z); m.position.set(v.x, h, v.z);
      const d = Math.hypot(cp.x - v.x, cp.y - h, cp.z - v.z); m.geometry = geo[v.type][d < 210 * q + 40 ? 0 : d < 760 * q ? 1 : 2];
      F.a.setXYZW(i, v.x, h, v.z, m.visible && !v.rout ? 1 : 0); F.b.setXY(i, v.type, v.side);
    });
    F.a.needsUpdate = F.b.needsUpdate = true; F.m.material.uniforms.uT.value = time; F.m.material.uniforms.uZ.value = z;
    arrows.m.material.uniforms.uT.value = dust.m.material.uniforms.uT.value = Ekran.clock; R.render(scene, cam);
    // Sekin qurilmada sifat o'zi pasayadi
    if (self.SIFAT === undefined && dt < .5 && !document.hidden) { seen++; if (dt > .036) slow++; if (seen >= 70) { if (slow > 45 && level < LEVELS.length - 1) { level++; resize(); } seen = slow = 0; } }
  }
  return { init, stage, sync, tick, draw, clear, flyTo, view, SIDE, clock: 0, per: () => LEVELS[level][2], info: () => R.info.render };
})();
