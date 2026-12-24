import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const TL=window.TL,D=TL.dur,B=TL.bar;
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,u)=>a+(b-a)*u;
const ss=(a,b,t)=>{const u=cl((t-a)/(b-a));return u*u*u*(u*(u*6-15)+10)};
const out=(a,d,t)=>{const u=cl((t-a)/d);return 1-Math.pow(1-u,4)};
const back=(a,d,t)=>{const u=cl((t-a)/d)-1;return 1+2.4*u*u*u+1.4*u*u};
function rng(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const R=rng(216);
// ---------- renderer
const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.setPixelRatio(+(new URLSearchParams(location.search).get('pr')||1));r.setSize(1080,1920,false);r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;
r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.34;
document.body.prepend(r.domElement);
const S=new THREE.Scene();S.fog=new THREE.Fog(0xCF9660,70,190);
const cam=new THREE.PerspectiveCamera(40,1080/1920,.5,600);
S.add(new THREE.HemisphereLight(0xFFE3BD,0x5A3A22,1.5));
const sun=new THREE.DirectionalLight(0xFFE2B4,3.1);sun.position.set(-34,46,16);sun.castShadow=true;
sun.shadow.mapSize.set(3072,3072);Object.assign(sun.shadow.camera,{left:-36,right:36,top:40,bottom:-40,near:5,far:130});sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;S.add(sun);
// ---------- sky, ground, river, hills
const sky=new THREE.Mesh(new THREE.SphereGeometry(400,24,24),new THREE.ShaderMaterial({side:1,depthWrite:false,vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p;void main(){float h=clamp(p.y*2.4,0.,1.);vec3 c=mix(vec3(.80,.50,.27),vec3(.42,.20,.12),pow(h,.6));gl_FragColor=vec4(c,1.);}'}));S.add(sky);
function groundTex(){const n=1024,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.fillStyle='#7c6b4c';g.fillRect(0,0,n,n);
 const q=rng(7);for(let i=0;i<900;i++){const x=q()*n,y=q()*n,a=20+q()*110,d=q();const gr=g.createRadialGradient(x,y,0,x,y,a);const col=d<.4?'98,84,56':d<.75?'146,122,82':'92,96,50';gr.addColorStop(0,`rgba(${col},.22)`);gr.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gr;for(const ox of[-n,0,n])for(const oy of[-n,0,n]){if(x+ox+a<0||x+ox-a>n||y+oy+a<0||y+oy-a>n)continue;g.save();g.translate(ox,oy);g.fillRect(x-a,y-a,2*a,2*a);g.restore()}}
 for(let i=0;i<9000;i++){g.fillStyle=q()<.5?'rgba(62,50,28,.35)':'rgba(190,164,112,.3)';const s=1+q()*2.2;g.fillRect(q()*n,q()*n,s,s*(q()<.3?4:1))}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=1000;t.repeat.set(10,10);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const ground=new THREE.Mesh(new THREE.PlaneGeometry(500,500),new THREE.MeshStandardMaterial({map:groundTex(),roughness:1}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;S.add(ground);
{const sh=new THREE.Shape();const L=[],Q=[];for(let i=0;i<=60;i++){const z=-150+i*5,x=-31+3*Math.sin(z*.06)+1.4*Math.sin(z*.17);L.push([x,z]);Q.push([x-7-1.5*Math.sin(z*.09),z])}
 L.forEach((p,i)=>i?sh.lineTo(p[0],-p[1]):sh.moveTo(p[0],-p[1]));Q.reverse().forEach(p=>sh.lineTo(p[0],-p[1]));
 const m=new THREE.Mesh(new THREE.ShapeGeometry(sh),new THREE.MeshStandardMaterial({color:0x2F6A70,roughness:.25,metalness:.1}));m.rotation.x=-Math.PI/2;m.position.y=.03;S.add(m);}
for(let i=0;i<16;i++){const h=new THREE.Mesh(new THREE.SphereGeometry(1,20,10),new THREE.MeshStandardMaterial({color:0x7A5638,roughness:1}));h.position.set(-150+i*20+R()*10,-2,-150-R()*30);h.scale.set(24+R()*18,8+R()*13,14);S.add(h)}
// ---------- figures (vertex-coloured, face +z)
const G=(g,c,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);const k=new THREE.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=k.r;a[i*3+1]=k.g;a[i*3+2]=k.b}g.setAttribute('color',new THREE.BufferAttribute(a,3));return g};
const box=(x,y,z)=>new THREE.BoxGeometry(x,y,z),cyl=(a,b,h,n=6)=>new THREE.CylinderGeometry(a,b,h,n),sph=(a)=>new THREE.IcosahedronGeometry(a,1);
const RED='#C4201A',DR='#8E1411',GOLD='#F2A81D',BR='#C98A2B',SKIN='#D79A6B',STEEL='#D8D2C4',WOOD='#5B3A20',TEAL='#176B73',IVORY='#F6E7C4',PURP='#7A2A8C';
const legs=c=>[G(box(.13,.36,.15),c,-.1,.18),G(box(.13,.36,.15),c,.1,.18)];
const spear=(c,x=.27)=>[G(cyl(.022,.022,1.7,4),WOOD,x,.85,.02,.12),G(new THREE.ConeGeometry(.05,.17,4),c,x,1.76,.13,.12)];
const roman=()=>mergeGeometries([...legs(SKIN),G(cyl(.17,.24,.5,7),RED,0,.6),G(sph(.135),SKIN,0,.98),G(new THREE.SphereGeometry(.16,8,5,0,7,0,1.7),'#D9A441',0,1.0),G(box(.05,.16,.26),RED,0,1.2),G(box(.44,.66,.07),RED,-.05,.6,.27),G(box(.1,.14,.05),'#E8BE55',-.05,.6,.32),G(box(.44,.05,.075),'#E8BE55',-.05,.91,.27),...spear(STEEL)]);
const gaul=()=>mergeGeometries([...legs('#8A5A2A'),G(cyl(.17,.24,.5,7),GOLD,0,.6),G(sph(.14),SKIN,0,.98),G(new THREE.SphereGeometry(.16,8,5,0,7,0,1.5),BR,0,1.0),G(cyl(.25,.25,.06,10),GOLD,-.05,.62,.27,Math.PI/2),G(sph(.08),IVORY,-.05,.62,.31),...spear(STEEL)]);
const afr=()=>mergeGeometries([...legs(SKIN),G(cyl(.18,.25,.5,7),IVORY,0,.6),G(sph(.135),'#8B5A3A',0,.98),G(new THREE.SphereGeometry(.165,8,5,0,7,0,1.7),GOLD,0,1.0),G(cyl(.29,.29,.07,12),TEAL,-.05,.62,.28,Math.PI/2),G(sph(.1),GOLD,-.05,.62,.32),...spear(STEEL)]);
const horse=(h,c,s,cape)=>mergeGeometries([G(box(.34,.4,1.0),h,0,.78),G(box(.18,.5,.24),h,0,1.12,.52,.5),G(box(.17,.2,.4),h,0,1.36,.74,.25),...[[-.11,.36],[.11,.36],[-.11,-.38],[.11,-.38]].map(p=>G(box(.1,.6,.11),h,p[0],.3,p[1])),G(box(.08,.42,.1),'#2A1A10',0,.72,-.55,.25),G(cyl(.16,.22,.5,7),c,0,1.24,-.05),G(cape===2?new THREE.SphereGeometry(.135,20,14):sph(.135),SKIN,0,1.62,-.05),G(new THREE.SphereGeometry(.16,10,5,0,7,0,cape?1.22:1.7),cape?GOLD:s,0,1.645,-.05),G(cyl(.24,.24,.06,10),s,-.24,1.22,.02,0,0,Math.PI/2),G(cyl(.022,.022,1.7,4),WOOD,.26,1.4,.3,1.1),...(cape?[G(sph(.024),'#1B0F08',-.052,1.645,.075),G(sph(.024),'#1B0F08',.052,1.645,.075),...(cape===2?[G(new THREE.SphereGeometry(.112,14,10),'#4A2A16',0,1.535,.0),G(box(.09,.018,.02),'#3A1F10',-.055,1.69,.083,0,0,.12),G(box(.09,.018,.02),'#3A1F10',.055,1.69,.083,0,0,-.12),G(new THREE.SphereGeometry(.028,10,8),'#1B0F08',-.085,1.42,.72),G(new THREE.SphereGeometry(.028,10,8),'#1B0F08',.085,1.42,.72),G(box(.07,.42,.1),'#C9BDA4',0,1.2,.4,.5)]:[G(box(.17,.1,.09),'#2A1A10',0,1.54,.06)]),G(box(.46,.8,.07),PURP,0,1.15,-.32,.35),...(cape===2?[]:[G(cyl(.035,.035,3.2,6),WOOD,.34,1.7,-.3),G(box(1.25,.8,.05),PURP,-.3,2.85,-.3),G(cyl(.22,.22,.08,14),GOLD,.34,3.35,-.3,0,0,Math.PI/2)])]:[])]);
const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.05});
const U=[];const inst={};
function army(k,geo,n){const m=new THREE.InstancedMesh(geo,mat,n);m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;for(let i=0;i<n;i++)m.setColorAt(i,new THREE.Color(1,1,1));inst[k]=m;S.add(m)}
army('R',roman(),800);army('G',gaul(),280);army('A',afr(),120);army('RC',horse('#6A4128',RED,DR),60);army('CC',horse('#3E2A1E',GOLD,TEAL),100);army('H',horse('#F0E6D2',GOLD,PURP,true),1);
// ---------- choreography
const hw=t=>lerp(lerp(11.6,10.6,ss(16.5,21.5,t)),9.3,ss(22,29.3,t));
const amp=t=>-7*ss(11,14.6,t)+15.5*ss(16.2,21.6,t)+.8*ss(21.6,29,t);
const F=(x,t)=>4+amp(t)*(1-cl(x*x/132,0,1));
const slope=(x,t)=>Math.hypot(1,2*amp(t)*cl(x,-11.4,11.4)/132);
const adv=t=>t<8?lerp(-27.6,-17,cl((t+.9)/6.6))-(0):lerp(-17,-17,1);
const advF=t=>{const u=cl((t+.9)/6.9);const a=-28+11*(u<.8?u:.8+.2*(1-Math.pow(1-(u-.8)/.2,2))*.5+ (u-.8)*.5);return a+ 33*ss(15.2,21.6,t)};
const smin=(a,b,k)=>{const h=cl(.5+.5*(b-a)/k);return lerp(b,a,h)-k*h*(1-h)};
const zrear=t=>{const a=advF(t)-18;return lerp(a,-7.6,ss(17,21.8,t))+1.2*ss(24,29.3,t)};
const rom=[];for(let c=0;c<32;c++)for(let w=0;w<25;w++)rom.push({u:(c-15.5)/15.5,w:w/24,row:w,jx:(R()-.5)*.24,jz:(R()-.5)*.24,ph:R()*6.28,sh:.86+R()*.22,q:R()});
{const o=rom.map((s,i)=>[i,Math.min(1-Math.abs(s.u),s.w,1-s.w)*1.0+s.q*.3]).sort((a,b)=>a[1]-b[1]);o.forEach(([i],k)=>rom[i].k=k)}
const F1=482,F2=700;const L0=29.7,L1=33.95,P0=34.7,P1=36.3;
const tFall=k=>k<F1?L0+(L1-L0)*Math.pow((k+1)/F1,.8):k<F2?P0+(P1-P0)*(k-F1+1)/(F2-F1):1e9;
const gauls=[];for(let c=0;c<28;c++)for(let w=0;w<10;w++)gauls.push({x:(c-13.5)*.8,row:w,jx:(R()-.5)*.22,jz:(R()-.5)*(w?.22:.06),ph:R()*6.28,sh:.86+R()*.24,q:R()});
{const o=gauls.map((s,i)=>[i,s.row*.12+s.q]).sort((a,b)=>a[1]-b[1]);o.forEach(([i],k)=>gauls[i].k=k)}
const afrs=[];for(const s of[-1,1])for(let i=0;i<60;i++)afrs.push({s,c:i%4,r0:i/4|0,rk:i%3,fl:i/3|0,ph:R()*6.28,sh:.92+R()*.16,q:R(),jx:(R()-.5)*.14,jz:(R()-.5)*.14});
const cavL=[];for(let i=0;i<65;i++)cavL.push({ox:(i%7-3)*1.25+(R()-.5)*.5,oz:((i/7|0)-4)*1.75+(R()-.5)*.9,c:(i%22),r:i/22|0,ph:R()*6.28,sh:.88+R()*.24,q:R()});
const cavN=[];for(let i=0;i<35;i++)cavN.push({ox:(i%5-2)*1.3+(R()-.5)*.5,oz:((i/5|0)-3)*1.8+(R()-.5)*.9,ph:R()*6.28,sh:.88+R()*.24,q:R()});
const rc=[];for(let i=0;i<60;i++){const l=i<24;const j=l?i:i-24;rc.push({l,ox:(j%(l?4:5)-(l?1.5:2))*1.3,oz:-(j/(l?4:5)|0)*1.8,ph:R()*6.28,sh:.88+R()*.2,q:R()})}
function path(K,t){let i=0;while(i<K.length-2&&t>K[i+1][0])i++;const a=K[i],b=K[i+1],u=ss(a[0],b[0],t);return[lerp(a[1],b[1],u),lerp(a[2],b[2],u)]}
const smoothPath=(K,t)=>{let x=0,z=0;const n=7;for(let i=0;i<n;i++){const p=path(K,t+(i-3)*.16);x+=p[0]/n;z+=p[1]/n}return[x,z]};
const KH=[[-2,-20.2,10],[16.2,-20.2,10],[18.4,-20,-10],[19.9,-20,-14],[22.4,-15,-34],[24.6,14,-33],[26.4,3,-31],[27,0,-30],[40,0,-30]];
const KN=[[-2,19.6,10],[16.4,19.6,10],[18.6,19.8,-9],[23.8,20,-13],[27.4,24,-80],[50,24,-80]];
const pR=(s,t)=>{const h=hw(t),x=s.u*h+s.jx,f=smin(advF(t),F(x,t)-.45-.85*slope(x,t),1.0),zr=zrear(t);return[x,lerp(f,zr,s.w)+s.jz*(1-s.w*.3)]};
const pG=(s,t)=>[s.x*lerp(1,.93,ss(16,22,t))+s.jx,F(s.x,t)+s.row*lerp(.8,.7,ss(16,21,t))+s.jz];
const pA=(s,t)=>{const d=s.q*.5+(1-s.fl/20)*.6;const x0=s.s*(12.9+s.c*.82),z0=5+s.r0*.82;const u=ss(21.5+d,24+d,t),v=ss(22.6+d,25.4+d,t);const x1=s.s*(hw(t)+1.05+s.rk*.78),z1=lerp(-7.4,4.4,s.fl/19);return[lerp(x0+s.s*1.0*Math.sin(u*3.14),x1,v)+s.jx,lerp(z0,z1,u)+s.jz]};
const pL=(s,t)=>{const c=smoothPath(KH,t),v=ss(26.5+s.q*.25,29.33,t);const sc=1-.12*ss(20,24,t);return[lerp(c[0]+s.ox*sc,(s.c-(s.r==2?10:10.5))*.95*(s.r==2?1.02:1),v),lerp(c[1]+s.oz*sc,zrear(t)-1.35-s.r*1.7,v)]};
const pN=(s,t)=>{const c=smoothPath(KN,t);return[c[0]+s.ox,c[1]+s.oz]};
const pRC=(s,t)=>{const bx=s.l?-19.6:19.6;const a=advF(Math.min(t,15))-1;const c0=ss(16.2,18.3,t);const fl=s.l?ss(19+s.q*.8,24+s.q,t):ss(23.6+s.q*.6,28+s.q,t);return[bx+s.ox+(s.l?-2:3)*fl,lerp(a,-14.5-(s.l?1:0),c0)+s.oz+fl*-95]};
const M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v3=new THREE.Vector3(),sc=new THREE.Vector3(),col=new THREE.Color();
function put(m,i,x,y,z,ry,rx,s,c,warm=0){e.set(rx,ry,0,'YXZ');q.setFromEuler(e);v3.set(x,y,z);sc.setScalar(s);m.setMatrixAt(i,M.compose(v3,q,sc));col.setRGB(c,c*(1-warm*.1),c*(1-warm*.12));m.setColorAt(i,col)}
function unit(m,i,s,pf,t,def,fight,opt={}){const a=pf(s,t-.05),b=pf(s,t+.05),p=pf(s,t);let vx=(b[0]-a[0])*10,vz=(b[1]-a[1])*10;const sp=Math.hypot(vx,vz),mv=cl(sp/1.5);
 const back=opt.keep?cl(ss(0,1,mv)*opt.turn??0):1;const dx=Math.sin(def)*(opt.w??1.2)+vx*(opt.keep?0:1),dz=Math.cos(def)*(opt.w??1.2)+vz*(opt.keep?0:1);let ry=Math.atan2(dx,dz);
 const st=opt.cav?9:7.5;let y=Math.abs(Math.sin(t*st+s.ph))*(opt.cav?.16:.09)*mv,rx=(opt.cav?.1*Math.sin(t*st*1+s.ph)*mv:0);
 let x=p[0],z=p[1];if(fight>0){const l=Math.max(0,Math.sin(t*8.5+s.ph*2))*.2*fight;x+=Math.sin(def)*l;z+=Math.cos(def)*l;rx+=l*.9;ry+=Math.sin(t*5+s.ph)*.18*fight}
 let c=s.sh;const tf=opt.tf;if(tf!==undefined&&t>tf){const u=cl((t-tf)/.4),k=u*u;rx=lerp(rx,(s.q<.5?-1:1)*1.5,k);y=lerp(y,.12,k);ry+=k*(s.q-.5)*2.4;c*=lerp(1,.27,cl((t-tf)/.9))}
 put(m,i,x,y,z,ry,rx,opt.s??1,c)}
// ---------- map lines
function ribbon(n,color){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array((n+1)*6),3));const id=[];for(let i=0;i<n;i++)id.push(2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2);g.setIndex(id);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,transparent:true,depthTest:false,side:2,fog:false,toneMapped:false}));m.renderOrder=5;m.frustumCulled=false;m.n=n;S.add(m);return m}
function draw(m,fn,u0,u1,w,a){m.visible=a>.01&&u1-u0>.004;if(!m.visible)return;m.material.opacity=a;const P=m.geometry.attributes.position;for(let i=0;i<=m.n;i++){const u=lerp(u0,u1,i/m.n),p=fn(u),p2=fn(Math.min(1,u+.004)),p1=fn(Math.max(0,u-.004));let dx=p2[0]-p1[0],dz=p2[1]-p1[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const ww=typeof w=='function'?w(i/m.n):w;P.setXYZ(2*i,p[0]-dz*ww,1.35,p[1]+dx*ww);P.setXYZ(2*i+1,p[0]+dz*ww,1.35,p[1]-dx*ww)}P.needsUpdate=true}
const front=ribbon(80,0xFFF4DE),ring=ribbon(200,0xFFC845),arr=[0,1,2,3,4].map(()=>ribbon(40,0xFFF4DE));
const arrowW=w=>u=>u<.7?w:w*2.6*(1-(u-.7)/.3);
function ringPt(t){const h=hw(t)+.45,pts=[];const zt=zrear(t)-.75;for(let i=0;i<=30;i++)pts.push([lerp(-h,h,i/30),F(lerp(-h,h,i/30),t)-.5]);const zb=pts[30][1];for(let i=1;i<=12;i++)pts.push([h,lerp(zb,zt,i/12)]);for(let i=1;i<=20;i++)pts.push([lerp(h,-h,i/20),zt]);for(let i=1;i<=12;i++)pts.push([-h,lerp(zt,zb,i/12)]);const L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));return u=>{const d=((u+.63)%1)*L[L.length-1];let i=1;while(i<L.length-1&&L[i]<d)i++;const k=(d-L[i-1])/(L[i]-L[i-1]||1);return[lerp(pts[i-1][0],pts[i][0],k),lerp(pts[i-1][1],pts[i][1],k)]}}
// ---------- dust
const puffs=[];const add=(t,x,z,s,l,a)=>puffs.push({t,x,z,s,l,a,r:R()*6.28,d:R()-.5});
for(let t=-3;t<6;t+=.09){const x=(R()-.5)*26;add(t,x,advF(t)-1-R()*16,2.2+R()*2,1.8,.26)}
for(let t=15.8;t<29;t+=.1){const x=(R()-.5)*20;add(t,x,Math.min(advF(t),F(x,t)-.5),1.6+R()*1.5,1.5,.2)}
for(let t=16.4;t<29.2;t+=.07){const c=smoothPath(KH,t);const v=ss(26.6,29.3,t);add(t,lerp(c[0]+(R()-.5)*7,(R()-.5)*20,v),lerp(c[1]+4*(R()),zrear(t)-4-R()*3,v),2+R()*2,1.7,.3);if(t<27.2&&R()<.6){const n=smoothPath(KN,t);add(t,n[0]+(R()-.5)*6,n[1]+3*R(),2+R()*2,1.6,.26)}}
for(let i=0;i<46;i++){const x=(R()-.5)*21;add(29.33+R()*.06,x,zrear(29.33)-.8-R(),2.4+R()*2.2,1.5,.42)}
for(let t=29.6;t<37;t+=.12)add(t,(R()-.5)*18,-6+R()*15,1.8+R()*2,2,.17);
const NP=150,pg=new THREE.PlaneGeometry(1,1),pa=new THREE.InstancedBufferAttribute(new Float32Array(NP),1);pg.setAttribute('al',pa);
const pm=new THREE.InstancedMesh(pg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'attribute float al;varying float a;varying vec2 u;void main(){a=al;u=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying float a;varying vec2 u;void main(){vec2 p=u-.5;float d=length(p)*2.;float w=.5+.5*sin(p.x*13.+sin(p.y*11.)*1.7);float k=smoothstep(1.,.1,d+.13*w);gl_FragColor=vec4(.83,.62,.41,a*k);}'}),NP);pm.frustumCulled=false;pm.renderOrder=3;S.add(pm);
// ---------- camera [t, pos, look]
const C=[[4,[0,117,54],[0,0,-7.6]],[10.9,[0,111,52],[0,0,-7.4]],[13.3,[0,47,40],[0,0,1.5]],[16,[0,45,37],[0,0,1]],[18,[7,34,36],[0,0,3.5]],[21.2,[9,31,33],[0,0,3.5]],[23.2,[0,84,42],[0,0,1.5]],[26.5,[0,80,40],[0,0,1]],[28.4,[0,80,25],[0,0,-6]],[31.2,[0,76,25],[0,0,-1]],[33.6,[12,30,36],[0,0,-4.4]],[37.1,[15,26,33],[0,0,-4.4]],[39.6,[0,82,8],[0,0,-1]],[42,[0,78,8],[0,0,-1]],[44.4,[-6,6.6,44],[0,2.95,22.9]],[51,[-1.5,6,42],[0,3.05,22.9]]];
function camera(t){let i=0;while(i<C.length-2&&t>C[i+1][0])i++;const a=C[i],b=C[i+1];const slow=(b[0]-a[0])>2.45;const u=slow?cl((t-a[0])/(b[0]-a[0])):ss(a[0],b[0],t);const p=k=>a[1].map((v,j)=>lerp(v,b[1][j],k)),l=k=>a[2].map((v,j)=>lerp(v,b[2][j],k));return[p(u),l(u)]}
function camS(t){const P=[0,0,0],L=[0,0,0],n=9;for(let i=0;i<n;i++){const c=camera(t+(i-4)*.07);for(let j=0;j<3;j++){P[j]+=c[0][j]/n;L[j]+=c[1][j]/n}}return[P,L]}
const $=x=>document.getElementById(x),show=(el,a)=>{el.style.opacity=a;el.style.visibility=a>.004?'visible':'hidden'};
const nf=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g,' ');
const sub=$('sub');let lastL=-2;
window.renderAt=function(T){
 const time=T,hk0=T>D-.817?T-D:T,hook=hk0<5.333;const h=hk0;const t=hook?15.95+(h+.9)*.46:T;
 // armies
 const fight=ss(16.3,17.2,t)*(1-ss(36.3,37.2,t));let falln=0;
 rom.forEach((s,i)=>{const tf=tFall(s.k);if(t>tf)falln++;const edge=Math.max(s.row<3?1:0,(t>25&&Math.abs(s.u)>.86)?1:0,(t>29.3&&s.row>22)?1:0,t>30?.7:0);let def=0;if(t>24){const k=ss(24.2,25.6,t);if(Math.abs(s.u)>.8)def=Math.sign(s.u)*1.5*k}if(t>28.9&&s.row>21)def=Math.PI*ss(28.9,29.6,t);unit(inst.R,i,s,pR,t,def,fight*edge,{tf,w:2.4})});
 gauls.forEach((s,i)=>{const tf=s.k<57?17+s.k/57*17:undefined;unit(inst.G,i,s,pG,t,Math.PI,fight*(s.row<3?1:0),{keep:true,tf})});
 afrs.forEach((s,i)=>{const k=ss(23.6+s.q*.4,25.3+s.q*.3,t);const def=Math.PI+s.s*k*Math.PI/2;unit(inst.A,i,s,pA,t,def,fight*ss(25,26,t)*(s.rk==0?1:.2),{w:lerp(1.2,4,k)})});
 cavL.forEach((s,i)=>{const k=ss(28.4,29.2,t);unit(inst.CC,i,s,pL,t,k>.5?0:Math.PI,fight*Math.max(ss(18,18.4,t)*(1-ss(19.6,20,t)),ss(29.2,29.4,t)*(s.r==0?1:.2)),{cav:true})});
 cavN.forEach((s,i)=>unit(inst.CC,65+i,s,pN,t,Math.PI,fight*ss(18.2,18.8,t)*(1-ss(23.4,24,t)),{cav:true}));
 rc.forEach((s,i)=>unit(inst.RC,i,s,pRC,t,0,fight*ss(18,18.6,t)*(1-ss(s.l?19:23.4,s.l?19.5:24,t)),{cav:true}));
 const hz=F(0,t)+9.6;put(inst.H,0,0,Math.abs(Math.sin(t*3))*.04,hz,Math.PI*(1-ss(43.1,44.5,t))+.42*ss(43.1,44.5,t)*Math.sin(-.9+(t-44)*.22),0,hook?.001:1.6,1);
 for(const k in inst){inst[k].instanceMatrix.needsUpdate=true;inst[k].instanceColor.needsUpdate=true}
 // camera
 let [p,l]=hook?[[lerp(-6.5,-3.5,(h+.9)/6.3),lerp(6.2,7.4,(h+.9)/6.3),lerp(16.6,19.2,(h+.9)/6.3)],[1.2,lerp(4.6,5.2,(h+.9)/6.3),-9]]:camS(t);const hit=t>29.33&&t<30.2?Math.exp(-(t-29.33)*6):0;if(hit){p=p.map((v,j)=>lerp(v,l[j],.05*hit));l=[l[0]+Math.sin(t*70)*.35*hit,l[1],l[2]+Math.cos(t*61)*.35*hit]}
 cam.position.set(...p);cam.lookAt(...l);cam.updateMatrixWorld();
 S.fog.near=p[1]>30?150:42;S.fog.far=p[1]>30?330:190;const fk=ss(8,60,p[1]);S.fog.near=lerp(42,170,fk);S.fog.far=lerp(170,380,fk);
 // map lines
 draw(front,u=>{const x=lerp(-11,11,u);return[x,F(x,t)-.4-.3*slope(x,t)]},.5-.5*ss(11.2,12.4,t),.5+.5*ss(11.2,12.4,t),.17,hook?0:1-ss(25.2,26.2,t));
 const u=out(29.33,.28,t);draw(ring,ringPt(t),0,t>29.3?u:0,.24+.35*hit,(1-ss(32.2,33,t)*.75+ss(37.5,38.6,t)*.75)*(1-ss(42.1,42.7,t)));
 [-1,1].forEach((s,i)=>{const g=out(21.75+i*.0,1.0,t);draw(arr[i],w=>{const a=lerp(0,1,w);return[s*(17.4-3.4*a*a),lerp(9,-1.5,Math.sin(a*1.57))]},0,g,arrowW(.42),t>21.7?1-ss(24.2,24.9,t):0)});
 [-7,0,7].forEach((x,i)=>{const g=out(27.0+i*.12,.8,t);const z1=zrear(t)-2.2;draw(arr[2+i],w=>[x*(1.25-.25*w),lerp(-25,z1-3.4,w)],0,g,arrowW(.42),t>27?1-ss(28.3,28.8,t):0)});
 // dust
 let n=0;for(const f of puffs){const k=(t-f.t)/f.l;if(k<=0||k>=1||n>=NP)continue;const s=f.s*(.6+1.1*Math.sqrt(k));v3.set(f.x+f.d*k*2,.5+s*.28+k*.8,f.z+f.d*k);q.copy(cam.quaternion);sc.setScalar(s);pm.setMatrixAt(n,M.compose(v3,q,sc));pa.setX(n,f.a*Math.min(1,k*6)*(1-k)*(p[1]>30?.85:1));n++}pm.count=n;pm.instanceMatrix.needsUpdate=true;pa.needsUpdate=true;
 r.render(S,cam);
 // text
 const hk=$('hook'),ho=hook&&(time>D-.47||time<6)?1:0;show(hk,ho);
 [...hk.children].forEach((c,i)=>{const a=i<4?-.42+i*.09:4.02;const b=back(a,.3,h);c.style.transform=`scale(${lerp(.8,1,b)})`;c.style.opacity=cl((h-a)/.1)});
 const pan=(id,a,b,num,cd=.7)=>{const el=$(id);show(el,time>=a?(1-ss(b,b+.3,time)):0);el.style.transform=`translateX(${lerp(-70,0,out(a,.4,time))}px)`;el.children[1].textContent=num(out(a,cd,time))};
 pan('pr',7.33,10.9,k=>nf(80000*k)+' piyoda');pan('pc',8.67,10.9,k=>nf(40000*k)+' piyoda');show($('leg'),ss(7.6,7.9,time)*(1-ss(10.9,11.2,time)));
 pan('kl',32.4,37.2,()=>'48 000 halok');$('kl').children[1].textContent=nf(100*Math.round(480*cl(falln/F1)))+' halok';
 pan('kp',34.67,37.2,()=>'');$('kp').children[1].textContent=nf(100*Math.min(700,falln))+' halok';
 show($('ttl'),time>38.6&&!hook?cl((time-38.67)/.12)*(1-ss(42.1,42.5,time)):0);$('ttl').style.transform=`scale(${lerp(1.25,1,out(38.67,.3,time))})`;
 const tag=(id,x,y,z,a,b)=>{const el=$(id),o=hook?0:cl((t-a)/.12)*(1-cl((t-b)/.2));show(el,o);if(o<=0)return;v3.set(x,y,z).project(cam);const w=el.offsetWidth;el.style.left=cl((v3.x*.5+.5)*1080-w/2,110,970-w)+'px';el.style.top=(-v3.y*.5+.5)*1920-70+'px'};
 tag('t0',0,1.6,F(0,t)-1.4,12.4,15.6);tag('t1',3.6,.4,hz+1,13.4,15.6);tag('t2',-14,1.5,-9.4,23.2,26.2);tag('t3',14,1.5,-9.4,23.2,26.2);tag('t4',0,1.5,-27.5,27.4,29.9);
 // subtitles
 let li=TL.lines.findIndex((L,i)=>time>=L[0][1]-.08&&time<Math.min(42.8,L[L.length-1][2]+.35,TL.lines[i+1]?TL.lines[i+1][0][1]-.08:1e9));
 if(li!==lastL){lastL=li;sub.style.visibility=li<0?'hidden':'visible';sub.innerHTML=li<0?'':'<i></i>'+TL.lines[li].map(w=>`<span>${w[0]}</span>`).join('')}
 if(li>=0)TL.lines[li].forEach((w,i)=>{const on=time>=w[1]-.03&&time<(TL.lines[li][i+1]?.[1]??w[2]+.1)-.03;sub.children[i+1].style.color=on?'#FFC845':'#FFF4DE'});
 const ctaOn=time>42.6&&!hook,ct=$('cta');show(ct,ctaOn?1:0);if(ctaOn){[42.95,43.8,44.7].forEach((a,i)=>{const c=ct.children[0].children[i];c.style.opacity=cl((time-a)/.1);c.style.transform=`scale(${lerp(.8,1,back(a,.3,time))})`});const E=TL.ev;[['ci',E.izoh],['co',E.obuna]].forEach(([id,a])=>{const c=$(id),pr=id=='co'?Math.sin(Math.PI*cl((time-E.press+.1)/.3))*.1:0;c.style.opacity=cl((time-a)/.1);c.style.transform=`scale(${lerp(.6,1,back(a,.33,time))-pr})`});$('co').classList.toggle('on',time>=E.press+.05);$('bell').style.transform=`rotate(${time>E.press?Math.sin((time-E.press)*26)*20*Math.exp(-(time-E.press)*2.6):0}deg)`}
 $('veil').style.opacity=time>D-1.22?ss(D-1.22,D-.827,time)*(1-ss(D-.807,D-.217,time)):0;
 return falln};
await document.fonts.load('700 50px Osw');await document.fonts.load('800 50px Mon','oʻ');
const qp=new URLSearchParams(location.search).get('t');
if(qp!==null){renderAt(+qp)}else{const s=performance.now();(function f(){renderAt(((performance.now()-s)/1000)%D);requestAnimationFrame(f)})()}
window.READY=1;
window.jumps=()=>{const f=1/30,o={};const chk=(n,arr,pf)=>{let m=[0,0],turn=0;arr.forEach(s=>{let a=pf(s,5.34);for(let t=5.34+f;t<41.8;t+=f){const b=pf(s,t);const d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d>m[0])m=[+d.toFixed(2),+t.toFixed(2)];a=b}});o[n]=m};
chk('rom',rom.filter((_,i)=>i%7==0),pR);chk('gaul',gauls,pG);chk('afr',afrs,pA);chk('L',cavL,pL);chk('N',cavN,pN);chk('rc',rc,pRC);let m=[0,0],a=camS(5.34)[0];for(let t=5.34+f;t<41.8;t+=f){const b=camS(t)[0];const d=Math.hypot(...b.map((v,j)=>v-a[j]));if(d>m[0])m=[+d.toFixed(2),+t.toFixed(2)];a=b}o.cam=m;
// rear cavalry vs. Roman rear, Africans vs. Roman flank at the close
const mn=(A,pa,B,pb,t)=>{let d=9;const Q=B.map(s=>pb(s,t));A.forEach(s=>{const p=pa(s,t);Q.forEach(q=>{d=Math.min(d,Math.hypot(p[0]-q[0],p[1]-q[1]))})});return+d.toFixed(2)};
o.min={gaulRom:[18,21,25,30].map(t=>mn(gauls,pG,rom,pR,t)),afrRom:[23,24,25,28,32].map(t=>mn(afrs,pA,rom,pR,t)),afrGaul:[12,20,23,24,25,30].map(t=>mn(afrs,pA,gauls,pG,t)),cavRom:[22,24,28,29,29.4,31].map(t=>mn(cavL,pL,rom,pR,t)),cavAfr:[12,29.4].map(t=>mn(cavL,pL,afrs,pA,t))};return JSON.stringify(o)};
const h0=v=>{renderAt(v);return r.domElement.toDataURL('image/png').length};window.loopCheck=()=>[h0(0),h0(D)];

window.cover=()=>{renderAt(29.36);const m=new THREE.InstancedMesh(horse('#F0E6D2',GOLD,PURP,2),mat,1);m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;inst.H.visible=false;S.add(m);
 const hz=F(0,29.36)+9.6;put(m,0,.1,0,hz+2.2,.5,0,2.5,1.05);ring.visible=false;front.visible=false;pm.visible=false;arr.forEach(x=>x.visible=false);
 cam.fov=40;cam.updateProjectionMatrix();cam.position.set(-2.6,9.6,hz+17);cam.lookAt(-.1,4.55,hz);cam.updateMatrixWorld();r.toneMappingExposure=1.5;r.render(S,cam);
 document.querySelectorAll('#ui>*').forEach(e=>{e.style.visibility='hidden';e.style.opacity=0});
 const v=$('vig');v.style.visibility='visible';v.style.opacity=1;v.style.background='linear-gradient(180deg,rgba(24,8,2,.72) 0,rgba(24,8,2,.45) 40%,transparent 56%),radial-gradient(ellipse 80% 70% at 50% 60%,transparent 60%,rgba(20,8,2,.5) 100%)';
 const d=document.createElement('div');d.className='sh';d.style.cssText='position:absolute;left:0;width:1080px;top:268px;text-align:center;line-height:1.04;white-space:nowrap';
 d.innerHTML='<div class="gold" style="font-size:236px">40 MING</div><div style="font-size:186px"><span class="red">80 MING</span>NI</div><div style="font-size:186px">YUTDI</div>';$('ui').append(d);
 const k=document.createElement('div');k.style.cssText='position:absolute;left:50%;transform:translateX(-50%);top:1536px;background:#C4201A;color:#FFF4DE;font:800 50px Mon;padding:16px 38px;border-radius:14px;white-space:nowrap';k.textContent='Kann jangi, mil. avv. 216';$('ui').append(k)}
