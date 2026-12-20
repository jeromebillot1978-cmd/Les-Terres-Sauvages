// Monde : terrain texturé, 5 zones reliées par des chemins, végétation, bâtiments, ciel, jour/nuit, météo.
import {THREE,S,R,rnd,clamp,lerp,V,fbm,ridge,smooth,hash2,emit,MOBILE,mulberry32} from './core.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- textures ---------- */
const TL=new THREE.TextureLoader(),TEXC={};
export function T(name,rep=1,linear=false){const k=name+'@'+rep;if(TEXC[k])return TEXC[k];const mx=S.Q?S.Q.maxTex:1024;
  const t=TL.load('tex/'+name+'.jpg',tx=>{const im=tx.image;if(im&&im.width>mx){const c=document.createElement('canvas');c.width=c.height=mx;c.getContext('2d').drawImage(im,0,0,mx,mx);tx.image=c;tx.needsUpdate=true}});
  t.colorSpace=linear?THREE.NoColorSpace:THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=mx>=1024?8:2;return TEXC[k]=t}

/* ---------- géographie ---------- */
export const WR=318;
export const SITES={
  den:{x:-82,z:-28,ang:1.1},
  farm:{x:112,z:30},henhouse:{x:132,z:6,ang:-.6},pond:{x:86,z:58,r:9},goatPen:{x:80,z:4,r:10},paddock:{x:150,z:64,r:17},
  pastA:{x:38,z:168,r:34},pastB:{x:-72,z:152,r:30},fold:{x:-18,z:192,ang:Math.PI},
  ranch:{x:186,z:-112,r:46},ranchB:{x:240,z:-88},
  rivalDen:{x:-52,z:-252,ang:.2},bearCave:{x:96,z:-262,ang:-.3},
  station:{x:-50,z:-4},towers:[{x:-28,z:-104},{x:52,z:-58},{x:-12,z:108},{x:150,z:-196}],
};
export const ZONES={foret:'La forêt sombre',ferme:'La ferme',paturages:'Les pâturages',elevage:'Le grand élevage',montagnes:'Les montagnes'};
export function zoneAt(x,z){if(z<-178)return'montagnes';if(Math.hypot(x-186,z+110)<88)return'elevage';if(Math.hypot(x-110,z-32)<78)return'ferme';if(z>112)return'paturages';return'foret'}
const FLATS=[[-50,-4,15,1],[-28,-104,6,1],[52,-58,6,1],[-12,108,6,1],[150,-196,6,1],[112,30,64,1],[-82,-28,13,1],[38,168,40,.7],[-72,152,35,.7],[-18,194,12,1],[188,-106,62,1],[-52,-252,14,1],[96,-262,12,1]].map(([x,z,r,k])=>({x,z,r,k,h:0}));
function rawH(x,z){let h=(fbm(x*.009+3,z*.009-7)-.5)*30+(fbm(x*.035,z*.035)-.5)*4;const m=smooth(-140,-225,z);if(m>0)h+=m*(24+ridge(x*.0085+9,z*.0085)*70);const d=Math.hypot(x,z);if(d>285)h+=(d-285)**2*.06;return h}
FLATS.forEach(f=>f.h=rawH(f.x,f.z));
export function H(x,z){let h=rawH(x,z);for(const f of FLATS){const d=Math.hypot(x-f.x,z-f.z);if(d<f.r+30){const k=d<f.r?1:1-(d-f.r)/30;h+=(f.h-h)*k*k*(3-2*k)*f.k}}return h}
const PATHS=[[SITES.station,SITES.den],[SITES.station,SITES.towers[1]],[SITES.den,SITES.towers[0]],[SITES.pastB,SITES.towers[2]],[SITES.den,SITES.farm],[SITES.farm,SITES.pastA],[SITES.pastA,SITES.pastB],[SITES.pastB,SITES.den],[SITES.farm,SITES.ranch],[SITES.den,{x:-40,z:-150}],[{x:-40,z:-150},SITES.rivalDen],[SITES.ranch,SITES.bearCave],[SITES.pastA,SITES.fold]];
function segD(px,pz,a,b){const vx=b.x-a.x,vz=b.z-a.z,t=clamp(((px-a.x)*vx+(pz-a.z)*vz)/(vx*vx+vz*vz),0,1);return Math.hypot(px-a.x-vx*t,pz-a.z-vz*t)}
export function pathDist(x,z){let m=1e9;for(const[a,b]of PATHS)m=Math.min(m,segD(x,z,a,b));return m}
export const FENCES=[{...SITES.goatPen,id:'goat',gate:.5},{...SITES.paddock,id:'paddock',gate:3.6},{...SITES.pastA,id:'pastA',gate:2.74},{...SITES.pastB,id:'pastB',gate:.64},{...SITES.ranch,r:46,id:'ranch',gate:.42}];
function blocked(x,z,pad){if(Math.hypot(x-SITES.station.x,z-SITES.station.z)<17+pad)return true;for(const t of SITES.towers)if(Math.hypot(x-t.x,z-t.z)<12+pad)return true;for(const k of['farm']){if(Math.hypot(x-SITES.farm.x,z-SITES.farm.z)<34+pad)return true}
for(const f of FENCES)if(Math.hypot(x-f.x,z-f.z)<f.r+pad)return true;
for(const k of['den','henhouse','fold','ranchB','rivalDen','bearCave'])if(Math.hypot(x-SITES[k].x,z-SITES[k].z)<12+pad*.6)return true;
if(Math.hypot(x-SITES.ranch.x-30,z-SITES.ranch.z-20)<30)return true;return pathDist(x,z)<3.5}

/* ---------- collisions ---------- */
const GRID=new Map(),CS=8;
export function addCol(x,z,r){const k=Math.floor(x/CS)+','+Math.floor(z/CS);if(!GRID.has(k))GRID.set(k,[]);GRID.get(k).push([x,z,r])}
export function removeCol(x,z){const a=GRID.get(Math.floor(x/CS)+','+Math.floor(z/CS));if(!a)return;for(let i=a.length-1;i>=0;i--)if(Math.abs(a[i][0]-x)<.01&&Math.abs(a[i][1]-z)<.01)a.splice(i,1)}
export function pushOut(p,rad){const cx=Math.floor(p.x/CS),cz=Math.floor(p.z/CS);let hit=false;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=GRID.get((cx+i)+','+(cz+j));if(!a)continue;for(const c of a){const dx=p.x-c[0],dz=p.z-c[1],d=Math.hypot(dx,dz),m=c[2]+rad;if(d<m&&d>1e-4){p.x=c[0]+dx/d*m;p.z=c[1]+dz/d*m;hit=true}}}
const dc=Math.hypot(p.x,p.z);if(dc>WR){p.x*=WR/dc;p.z*=WR/dc}return hit}
function colBox(x,z,ry,w,d){const L=Math.max(w,d),r=Math.min(w,d)/2,n=Math.max(1,Math.round(L/(r*2)));const ax=w>=d?1:0;for(let i=0;i<n;i++){const t=(i+.5)/n-.5,lx=ax?t*w:0,lz=ax?0:t*d;addCol(x+lx*Math.cos(ry)+lz*Math.sin(ry),z-lx*Math.sin(ry)+lz*Math.cos(ry),r*1.05)}}

/* ---------- hautes herbes (cachettes) ---------- */
export const GRASS_PATCHES=[];
export function inTallGrass(x,z){for(const p of GRASS_PATCHES)if((x-p.x)**2+(z-p.z)**2<p.r*p.r)return true;return false}

/* ---------- aides géométrie ---------- */
export function vc(geo,hex,j=.06){const g=geo.index?geo.toNonIndexed():geo;const c=new THREE.Color(hex),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){const r=1+(rnd()-.5)*j*2;a[i*3]=c.r*r;a[i*3+1]=c.g*r;a[i*3+2]=c.b*r}g.setAttribute('color',new THREE.BufferAttribute(a,3));return g}
function uvBox(g,w,h,d,t=2.5){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++){const f=Math.floor(i/4);const[su,sv]=f<2?[d,h]:f<4?[w,d]:[w,h];uv.setXY(i,uv.getX(i)*su/t,uv.getY(i)*sv/t)}return g}
function uvScale(g,s){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*s,uv.getY(i)*s);return g}
function prism(w,h,d){const sh=new THREE.Shape();sh.moveTo(-w/2,0);sh.lineTo(w/2,0);sh.lineTo(0,h);sh.lineTo(-w/2,0);const g=new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);g.deleteAttribute('normal');g.computeVertexNormals();return uvScale(g,1/2.4)}
const vcMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,flatShading:true});
export const TERRAIN={uWet:{value:0},uSnow:{value:0}};
export const FADE_TGT={value:new THREE.Vector3()},FADE_R={value:2.8};
export const WIND={uTime:{value:0},uWind:{value:1}};
function fadeNear(m,dist,wind=0){m.onBeforeCompile=sh=>{sh.uniforms.uFade={value:dist};sh.uniforms.uTgt=FADE_TGT;sh.uniforms.uR=FADE_R;sh.uniforms.uTime=WIND.uTime;sh.uniforms.uWind=WIND.uWind;
  sh.vertexShader='uniform float uTime,uWind;varying vec3 vFW;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec4 ipw=instanceMatrix[3];\n#else\nvec4 ipw=vec4(0.);\n#endif\nfloat hh=max(position.y-2.,0.);transformed.x+='+wind.toFixed(3)+'*hh*hh*.012*uWind*sin(uTime*1.3+ipw.x*.21+ipw.z*.13);transformed.z+='+wind.toFixed(3)+'*hh*hh*.008*uWind*cos(uTime*1.1+ipw.z*.17);\n#ifdef USE_INSTANCING\nvFW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvFW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif');
  sh.fragmentShader='uniform float uFade,uR;uniform vec3 uTgt;varying vec3 vFW;\n'+sh.fragmentShader.replace('void main() {','void main() {\nvec3 ab=uTgt-cameraPosition;float tt=clamp(dot(vFW-cameraPosition,ab)/max(dot(ab,ab),.001),0.,1.);if(distance(vFW,cameraPosition)<uFade||(tt<.94&&distance(vFW,cameraPosition+ab*tt)<uR))discard;')};m.customProgramCacheKey=()=>'fade'+dist+'w'+wind;return m}
const foliageMat=fadeNear(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,flatShading:true}),5.5,1);
export {vcMat};
const BUCKET={wall:[],roof:[],wood:[],plain:[]};
function placer(x,z,ry){const y=H(x,z),m=new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromAxisAngle(V(0,1,0),ry),V(1,1,1));
return(b,g,lx,ly,lz,lry=0)=>{g=g.index?g.toNonIndexed():g;if(b==='plain'&&!g.attributes.color)vc(g,'#444');if(lry)g.rotateY(lry);g.translate(lx,ly,lz);g.applyMatrix4(m);if(b!=='plain'&&g.attributes.color)g.deleteAttribute('color');BUCKET[b].push(g)}}
export const WINDOWS=[];
function win(x,z,ry,lx,ly,lz,lry=0,w=1.1,h=1.1){const p=new THREE.Mesh(new THREE.PlaneGeometry(w,h),winMat);const y=H(x,z);const o=new THREE.Object3D();o.position.set(x,y,z);o.rotation.y=ry;o.add(p);p.position.set(lx,ly,lz);p.rotation.y=lry;S.scene.add(o)}
const winMat=new THREE.MeshStandardMaterial({color:0x2a1a08,emissive:0xffaa48,emissiveIntensity:1.2});

/* ---------- bâtiments ---------- */
function farmhouse(x,z,ry){const P=placer(x,z,ry);
P('wall',uvBox(new THREE.BoxGeometry(10,5,7),10,5,7),0,2.5,0);P('roof',prism(11.6,3.4,8.2),0,5,0,Math.PI/2*0);
P('wall',uvBox(new THREE.BoxGeometry(1,3,1),1,3,1),2.8,7,1.2);P('plain',vc(new THREE.BoxGeometry(1.4,2.4,.2),'#3a2616'),0,1.2,3.52);
for(const lx of[-3,3])win(x,z,ry,lx,2.7,3.52);for(const lx of[-3,0,3])win(x,z,ry,lx,2.7,-3.52,Math.PI);
P('wood',uvBox(new THREE.BoxGeometry(4,.2,2),4,.2,2),0,2.6,4.4);for(const lx of[-1.8,1.8])P('wood',uvBox(new THREE.BoxGeometry(.2,2.6,.2),.2,2.6,.2),lx,1.3,5.2);
colBox(x,z,ry,10.5,7.5)}
function barn(x,z,ry,w=9,d=12,h=6){const P=placer(x,z,ry);P('wood',uvBox(new THREE.BoxGeometry(w,h,d),w,h,d),0,h/2,0);const r=prism(w+1.2,h*.55,d+.8);r.rotateY(Math.PI/2);P('roof',r,0,h,0,Math.PI/2);
P('plain',vc(new THREE.BoxGeometry(3.4,4,.2),'#2a1a10'),0,2,d/2+.02,0);for(let i=0;i<3;i++)P('plain',vc(new THREE.CylinderGeometry(.8,.8,1.5,12),'#c9a64a',.1),w/2+1.6,.75,-d/3+i*1.8,0);colBox(x,z,ry,w+.5,d+.5)}
function henhouse(s){const P=placer(s.x,s.z,s.ang);for(const[lx,lz]of[[-1.3,-1],[1.3,-1],[-1.3,1],[1.3,1]])P('wood',uvBox(new THREE.BoxGeometry(.2,.8,.2),.2,.8,.2),lx,.4,lz);
P('wood',uvBox(new THREE.BoxGeometry(3,2,2.6),3,2,2.6),0,1.8,0);const r=prism(3.5,1.4,3);r.rotateY(Math.PI/2);P('roof',r,0,2.8,0,Math.PI/2);P('plain',vc(new THREE.BoxGeometry(.8,.9,.1),'#0c0806'),0,1.35,1.32);
const rp=new THREE.BoxGeometry(.7,.06,1.6);rp.rotateX(.55);P('wood',uvBox(rp,.7,.06,1.6),0,.45,2);s.door={x:s.x+Math.sin(s.ang)*2.8,z:s.z+Math.cos(s.ang)*2.8};colBox(s.x,s.z,s.ang,3,2.6)}
function sheepfold(s){const P=placer(s.x,s.z,s.ang);P('wall',uvBox(new THREE.BoxGeometry(14,3.4,6),14,3.4,6),0,1.7,0);const r=prism(7,2.4,15);P('roof',r,0,3.4,0,Math.PI/2);
P('plain',vc(new THREE.BoxGeometry(2.6,2.6,.2),'#0c0806'),0,1.3,3.02);s.door={x:s.x+Math.sin(s.ang)*4.5,z:s.z+Math.cos(s.ang)*4.5};colBox(s.x,s.z,s.ang,14,6);win(s.x,s.z,s.ang,4,2,3.02,0,.8,.6);win(s.x,s.z,s.ang,-4,2,3.02,0,.8,.6)}
function silo(x,z){const P=placer(x,z,0);P('plain',vc(new THREE.CylinderGeometry(2.4,2.4,10,16),'#8a8f94',.04),0,5,0);P('plain',vc(new THREE.ConeGeometry(2.6,2,16),'#6a6e72'),0,11,0);addCol(x,z,2.6)}
function doghouse(x,z,ry){const P=placer(x,z,ry);P('wood',uvBox(new THREE.BoxGeometry(1.4,1.1,1.6),1.4,1.1,1.6),0,.55,0);const r=prism(1.7,.8,1.8);r.rotateY(Math.PI/2);P('roof',r,0,1.1,0,Math.PI/2);P('plain',vc(new THREE.BoxGeometry(.6,.7,.05),'#080605'),0,.4,.82)}
/* ---------- eau : ondulations, transparence selon la profondeur, reflet de ciel (fresnel), anneaux d'ondes ---------- */
export const WATER={rip:Array.from({length:8},()=>new THREE.Vector4(0,0,-99,0)),ri:0,sky:new THREE.Color(),sun:new THREE.Vector3(0,1,0),sunCol:new THREE.Color()};
export function addRipple(x,z,amp=1){const v=WATER.rip[WATER.ri++%8];v.set(x,z,S.time,amp)}
function waterMat(s){const hi=S.Q.water!=='low';return new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:true,
  uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uT:{value:0},uC:{value:new THREE.Vector2(s.x,s.z)},uR:{value:s.r},uSky:{value:WATER.sky},uSun:{value:WATER.sun},uSunC:{value:WATER.sunCol},uRip:{value:WATER.rip},uWet:TERRAIN.uWet}]),
  vertexShader:`varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
  fragmentShader:`uniform float uT,uR,uWet;uniform vec2 uC;uniform vec3 uSky,uSun,uSunC;uniform vec4 uRip[8];varying vec3 vW;\n#include <common>\n#include <fog_pars_fragment>\n
  vec2 wav(vec2 p){float t=uT;vec2 g=vec2(0.);g+=vec2(cos(p.x*.9+t*1.1),cos(p.y*.7+t*.9))*.10;g+=vec2(cos(dot(p,vec2(1.7,-1.3))+t*1.9))*vec2(1.7,-1.3)*.035;${hi?"g+=vec2(cos(dot(p,vec2(-3.1,2.3))+t*2.7))*vec2(-3.1,2.3)*.012;":""}g*=1.+uWet*1.5;return g;}
  void main(){vec2 p=vW.xz;vec2 g=wav(p);
    for(int i=0;i<8;i++){vec4 r=uRip[i];float age=uT-r.z;if(age<0.||age>3.)continue;vec2 d=p-r.xy;float dist=length(d);float front=age*2.4;float k=exp(-pow((dist-front)*2.2,2.))*(1.-age/3.)*r.w;g+=normalize(d+1e-4)*sin((dist-front)*9.)*k*.45;}
    vec3 n=normalize(vec3(-g.x,1.,-g.y));vec3 v=normalize(cameraPosition-vW);float fr=.04+.96*pow(1.-max(dot(n,v),0.),5.);
    float dc=length(p-uC)/uR;float depth=1.-smoothstep(.0,1.,dc);
    vec3 deep=vec3(.03,.07,.08),shal=vec3(.12,.16,.11);vec3 col=mix(shal,deep,depth);
    vec3 refl=mix(uSky*.9,uSky*1.15,n.x*.5+.5);col=mix(col,refl,clamp(fr*1.25,0.,1.));
    vec3 h=normalize(normalize(uSun)+v);col+=uSunC*pow(max(dot(n,h),0.),220.)*2.2;
    float a=mix(.55,.92,depth)*smoothstep(1.03,.9,dc);a=max(a,fr*smoothstep(1.03,.95,dc));
    gl_FragColor=vec4(col,a);\n#include <fog_fragment>\n}`})}
/* ---------- brume de vallée : grandes nappes horizontales qui dérivent ---------- */
const FOGC=[];const fogTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');for(let i=0;i<40;i++){const x=20+Math.random()*88,y=20+Math.random()*88,r=14+Math.random()*30,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.22)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128)}const t=new THREE.CanvasTexture(c);return t})();
function fogCards(){const n=S.Q.fogCards;for(let i=0;i<n*6&&FOGC.length<n;i++){const x=R(-WR*.85,WR*.85),z=R(-WR*.85,WR*.85);const y=H(x,z);let lo=0;for(const[dx,dz]of[[25,0],[-25,0],[0,25],[0,-25]])lo+=H(x+dx,z+dz)-y;if(lo<6&&i<n*5)continue;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:fogTex,transparent:true,depthWrite:false,opacity:0,color:0xdfe6ee,fog:true}));m.rotation.x=-Math.PI/2;m.rotation.z=rnd()*6;const s=R(45,80);m.scale.set(s,s,1);m.position.set(x,y+R(1.5,4),z);m.userData={bx:x,bz:z,ph:rnd()*6};m.renderOrder=3;S.scene.add(m);FOGC.push(m)}}
const fenceSets=[];
/* ---------- détails de ferme : murets de pierre irréguliers, outils, charrette, tonneaux, paille, boue, lanternes ---------- */
const GLOWS=[];
function stoneWall(x1,z1,x2,z2){const L=Math.hypot(x2-x1,z2-z1),n=Math.ceil(L/.7),ry=Math.atan2(x2-x1,z2-z1);for(let i=0;i<n;i++){const t=(i+.5)/n,x=lerp(x1,x2,t),z=lerp(z1,z2,t),P=placer(x,z,ry+R(-.15,.15));for(let r=0;r<3;r++){if(rnd()<.12*r)continue;const w=R(.5,.8),h=R(.3,.45),g=new THREE.DodecahedronGeometry(.5,0);g.scale(w,h,R(.6,.9));P('wall',g,R(-.08,.08),.2+r*.36,R(-.1,.1))}addCol(x,z,.5)}}
function farmDetails(F,RB){
  // murets de pierre sèche
  stoneWall(F.x-26,F.z-14,F.x-10,F.z-24);stoneWall(F.x-10,F.z-24,F.x+8,F.z-26);stoneWall(RB.x-30,RB.z-26,RB.x-8,RB.z-34);
  const props=(x,z,ry)=>{const P=placer(x,z,ry);
    // charrette
    P('wood',uvBox(new THREE.BoxGeometry(2,.15,3.2),2,.15,3.2),0,.9,0);for(const s of[-1,1]){P('wood',uvBox(new THREE.BoxGeometry(.1,.5,3.2),.1,.5,3.2),s*.95,1.2,0);const wh=new THREE.TorusGeometry(.6,.07,6,14);wh.rotateY(Math.PI/2);P('plain',vc(wh,'#3a2a1a'),s*1.1,.62,-.6);}
    P('wood',uvBox(new THREE.BoxGeometry(.12,.12,2.4),.12,.12,2.4),.4,.75,2.6,.08);P('wood',uvBox(new THREE.BoxGeometry(.12,.12,2.4),.12,.12,2.4),-.4,.75,2.6,-.08);
    for(let i=0;i<3;i++)P('plain',vc(new THREE.CylinderGeometry(.5,.5,.9,10),'#c9a64a',.12),R(-.4,.4),1.4,-1+i*.9,Math.PI/2*0);
    // tonneaux
    for(let i=0;i<3;i++){const g=new THREE.CylinderGeometry(.42,.42,1,12,3),p=g.attributes.position;for(let k=0;k<p.count;k++){const y=p.getY(k),f=1+(.25-y*y)*.4;p.setX(k,p.getX(k)*f);p.setZ(k,p.getZ(k)*f)}P('plain',vc(g,'#5a3a22',.1),3.2+i*.9,.5,R(-.3,.3))}
    // fourche et pelle appuyées
    for(const[o,c]of[[0,'#6a5034'],[.5,'#5a4430']]){const h=new THREE.CylinderGeometry(.03,.03,1.9,5);h.rotateX(.3);P('plain',vc(h,c),5.4+o,.95,-1.1+o*.2)}
    // paille éparse
    for(let i=0;i<26;i++){const g=new THREE.BoxGeometry(R(.3,.7),.02,.04);g.rotateY(rnd()*6.28);P('plain',vc(g,'#d8b660',.2),R(-4,6),.04,R(-3,4))}
    addCol(x,z,2.2)};
  props(F.x+9,F.z+8,-.3);props(RB.x+6,RB.z+16,.6);
  // boue devant les granges et l'enclos
  const mud=[];for(const[cx,cz,n]of[[F.x+20,F.z+24,9],[F.x-14,F.z+27,7],[SITES.paddock.x,SITES.paddock.z,12],[RB.x,RB.z+12,10],[SITES.goatPen.x,SITES.goatPen.z,6]])for(let i=0;i<n;i++){const x=cx+R(-6,6),z=cz+R(-6,6),r=R(1,2.6),g=new THREE.CircleGeometry(r,12);const p=g.attributes.position;for(let k=1;k<p.count;k++){const f=.7+hash2(x+k,z)*.5;p.setX(k,p.getX(k)*f);p.setY(k,p.getY(k)*f)}g.rotateX(-Math.PI/2);const c=g.attributes.position;for(let k=0;k<c.count;k++){const px=c.getX(k)+x,pz=c.getZ(k)+z;c.setXYZ(k,px,H(px,pz)+.04,pz)}mud.push(vc(g,'#2a1e14',.15))}
  if(mud.length){const m=new THREE.Mesh(mergeGeometries(mud),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,depthWrite:false,transparent:true,opacity:.82}));m.receiveShadow=true;S.scene.add(m);S.mudMesh=m}
  // lanternes (émissives + halo additif, aucune ombre projetée)
  const lantern=(x,z,ly=2.2)=>{const y=H(x,z),P=placer(x,z,0);P('plain',vc(new THREE.CylinderGeometry(.05,.07,ly,6),'#2a2420'),0,ly/2,0);const b=new THREE.Mesh(new THREE.BoxGeometry(.22,.3,.22),winMat);b.position.set(x,y+ly+.1,z);S.scene.add(b);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xffa850,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));sp.scale.setScalar(3.2);sp.position.copy(b.position);S.scene.add(sp);GLOWS.push(sp)};
  for(const[x,z]of[[F.x+4,F.z+6],[F.x-6,F.z+5],[F.x+20,F.z+22],[F.x-15,F.z+26],[RB.x+4,RB.z+11],[RB.x-8,RB.z+30],[SITES.fold.x+3,SITES.fold.z+4],[SITES.henhouse.x+3,SITES.henhouse.z+3]])lantern(x,z);
}
const glowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,220,160,1)');gr.addColorStop(.35,'rgba(255,160,70,.35)');gr.addColorStop(1,'rgba(255,120,40,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
/* ---------- falaises de montagne (dalles rocheuses instanciées sur les pentes raides) ---------- */
function cliffs(){const g=new THREE.BoxGeometry(1,1,1,3,4,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=Math.sin(x*7+y*5)*Math.cos(z*6+y*3);p.setXYZ(i,x*(1+n*.18),y+n*.06,z*(1+Math.sin(y*9+x*4)*.15))}g.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({map:T('roche',1),normalMap:T('roche_n',1,true),roughness:.95,color:0x8a8780});const Q=S.Q,N=Math.round(260*Q.trees+60),M=new THREE.InstancedMesh(g,mat,N),m4=new THREE.Matrix4(),q=new THREE.Quaternion();let n=0;
  for(let t=0;t<N*12&&n<N;t++){const x=R(-WR,WR),z=R(-WR,-150);if(zoneAt(x,z)!=='montagnes'||Math.hypot(x,z)>WR-6)continue;const y=H(x,z),gx=H(x+2,z)-H(x-2,z),gz=H(x,z+2)-H(x,z-2),sl=Math.hypot(gx,gz)/4;if(sl<.55||blocked(x,z,4))continue;
    const s=R(3,7);q.setFromEuler(new THREE.Euler(R(-.2,.2),Math.atan2(gx,gz)+R(-.4,.4),R(-.2,.2)));m4.compose(V(x,y+s*.15,z),q,V(s*R(1,1.8),s*R(1.4,2.6),s*R(.6,1)));M.setMatrixAt(n++,m4);addCol(x,z,s*.6)}
  M.count=n;M.castShadow=Q.shadow&&!MOBILE;M.receiveShadow=true;S.scene.add(M);S.cliffMesh=M}
function fence(f,gateAng=null){const segs=Math.round(f.r*2*Math.PI/3);for(let i=0;i<segs;i++){const a=i/segs*6.283,a2=(i+1)/segs*6.283;const x=f.x+Math.cos(a)*f.r,z=f.z+Math.sin(a)*f.r,x2=f.x+Math.cos(a2)*f.r,z2=f.z+Math.sin(a2)*f.r;fenceSets.push({x,z,x2,z2,gate:gateAng!==null&&Math.abs(((a+a2)/2-gateAng+Math.PI*3)%(Math.PI*2)-Math.PI)<.09})}}
function rockMound(x,z,ry,big=1,dark=false){const parts=[];for(let i=0;i<16;i++){const a=Math.PI*.17+i/15*Math.PI*1.66,r=R(4,5.5)*big,g=new THREE.IcosahedronGeometry(1,1);const s=R(1.6,3)*big;g.scale(s,s*R(.9,1.5),s);g.translate(Math.sin(a)*r,s*.6,Math.cos(a)*r-1);parts.push(g)}
for(let i=0;i<5;i++){const g=new THREE.IcosahedronGeometry(1,1);const s=R(2.4,3.2)*big;g.scale(s,s*.8,s);g.translate(R(-3,3)*big,(5+R(0,1.5))*big,R(-5,-1)*big);parts.push(g)}
const m=new THREE.Mesh(mergeGeometries(parts),rockMat);m.position.set(x,H(x,z),z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;S.scene.add(m);
const hole=new THREE.Mesh(new THREE.SphereGeometry(3.2*big,16,10,0,6.3,0,1.6),new THREE.MeshBasicMaterial({color:0x020203,side:THREE.BackSide}));hole.scale.set(1,.85,1.1);m.add(hole);
const mouth=new THREE.Mesh(new THREE.CircleGeometry(2.5*big,20,0,Math.PI),new THREE.MeshBasicMaterial({color:0x020203}));mouth.position.set(0,.05,2.1*big);m.add(mouth);
for(let i=0;i<10;i++){const a=Math.PI*.17+i/9*Math.PI*1.66;addCol(x+Math.sin(a+ry)*5*big,z+Math.cos(a+ry)*5*big-0,1.6*big)}return m}
let rockMat;

/* ---------- ciel ---------- */
const SKY_VS=`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`;
const SKY_FS=`uniform sampler2D tN,tS;uniform float uNight,uSun,uStorm,uFlash,uCloud;uniform vec3 uTop,uHor;varying vec3 vDir;
void main(){vec3 d=normalize(vDir);float u=atan(d.z,d.x)/6.2831853+.5;float v=asin(clamp(d.y,-1.,1.))/3.14159265+.5;vec2 tc=vec2(u,max(v,.505));
vec3 day=mix(uHor,uTop,pow(max(d.y,0.),.55));vec3 sun=texture2D(tS,tc).rgb*1.1;vec3 nig=texture2D(tN,tc).rgb*1.25;
vec3 c=mix(day,sun,uSun);c=mix(c,nig*(1.-uCloud*.55),uNight);float l=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(l)*.5,uStorm);c+=uFlash*vec3(.75,.8,.95);
if(d.y<0.)c*=1.+d.y*2.;gl_FragColor=vec4(max(c,0.),1.);
#include <colorspace_fragment>
}`;
export const MOON_DIR=V(.566,.66,.493).normalize();
const SUN_HIGH=V(-.3,.9,.25).normalize(),SUN_LOW=V(.97,.18,0).normalize();

/* ---------- environnement (jour/nuit/météo) ---------- */
export const ENV={day:.40,nights:0,weather:'clair',rain:0,fog:0,storm:0,flash:0,label:'',night:0,fullMoon:true,wT:180,lT:8};
const WEATHERS=[['clair',4],['brouillard',2],['pluie',2],['orage',1],['tempete',.7],['neige',.8]];
const WTARGET={clair:[0,0,0,0],brouillard:[0,1,0,0],pluie:[1,.3,0,0],orage:[1,.4,1,0],tempete:[.45,.25,.75,0],neige:[0,.45,0,1]};
let sky,hemi,key,rain,rainPos,farmLight,ranchLight,grassMats=[];
const bell=(x,c,w)=>Math.max(0,1-Math.abs(x-c)/w);
export function nightAmt(d=ENV.day){if(d<.4)return 0;if(d<.48)return(d-.4)/.08;if(d<.94)return 1;return 1-(d-.94)/.06}
function sunAmt(d){return Math.max(bell(d,.44,.06),bell(d,.995,.06),bell(d,-.005,.06))}
export function phaseLabel(){const d=ENV.day;if(d>.94||d<.06)return'Lever du soleil';if(d<.4)return'Journée';if(d<.48)return'Coucher du soleil';return ENV.fullMoon?'Nuit de pleine lune':'Nuit noire'}
export const WEATHER_LABEL={clair:'Ciel clair',brouillard:'Brouillard',pluie:'Pluie',orage:'Orage',tempete:'Tempête',neige:'Neige'};

const cDay=new THREE.Color('#9fbbd8'),cDayH=new THREE.Color('#c9d6e0'),cSet=new THREE.Color('#c07a5a'),cNight=new THREE.Color('#131c30'),tmpC=new THREE.Color(),tmpV=V();
export function updateEnv(dt,focus){
  const prev=ENV.day;ENV.day=(ENV.day+dt/480)%1;if(prev<.47&&ENV.day>=.47){ENV.nights++;ENV.fullMoon=ENV.nights%2===1;emit('nightfall',ENV.fullMoon)}
  ENV.wT-=dt;if(ENV.wT<=0){let tot=WEATHERS.reduce((a,w)=>a+w[1],0),r=Math.random()*tot;for(const[w,p]of WEATHERS){r-=p;if(r<=0){if(w!==ENV.weather){ENV.weather=w;emit('weather',w)}break}}ENV.wT=150+Math.random()*130}
  const tg=WTARGET[ENV.weather];ENV.rain=lerp(ENV.rain,tg[0],dt*.25);ENV.fog=lerp(ENV.fog,tg[1],dt*.2);ENV.storm=lerp(ENV.storm,tg[2],dt*.25);ENV.snow=lerp(ENV.snow||0,tg[3]||0,dt*.15);
  if(ENV.storm>.5&&ENV.weather!=='tempete'){ENV.lT-=dt;if(ENV.lT<=0){ENV.flash=1;ENV.lT=5+Math.random()*10;setTimeout(()=>emit('thunder'),600+Math.random()*1800)}}
  ENV.flash=Math.max(0,ENV.flash-dt*3.5);const fl=ENV.flash>0.2&&Math.random()<.5?ENV.flash:ENV.flash*.3;
  const n=nightAmt(),s=sunAmt(ENV.day)*(1-n*.6);ENV.night=n;
  const u=sky.material.uniforms;u.uNight.value=n;u.uSun.value=s;u.uStorm.value=Math.max(ENV.storm*.8,ENV.rain*.35,ENV.fog*.3);u.uFlash.value=fl;u.uCloud.value=ENV.fullMoon?0:1;
  sky.position.copy(S.camera.position);
  // couleur du brouillard ≈ horizon
  tmpC.copy(cDayH).lerp(cSet,s).lerp(cNight,n);const g=Math.max(ENV.storm*.8,ENV.fog*.4,ENV.rain*.3);const l=tmpC.r*.3+tmpC.g*.59+tmpC.b*.11;tmpC.lerp(new THREE.Color(l,l,l).multiplyScalar(.8),g);
  S.scene.fog.color.copy(tmpC);const far=S.Q.far*(1-n*.25)*(1-ENV.rain*.35)*(1-ENV.fog*.72);S.scene.fog.far=far;S.scene.fog.near=lerp(25,2,ENV.fog);
  // lumières
  const dir=tmpV.copy(SUN_HIGH).lerp(SUN_LOW,clamp(s*1.4,0,1));if(n>.5)dir.copy(MOON_DIR);dir.normalize();
  key.position.copy(focus).addScaledVector(dir,90);key.target.position.copy(focus);
  key.color.set(n>.5?'#b9c8ee':'#fff2dc').lerp(new THREE.Color('#ffb070'),n>.5?0:s);
  key.intensity=(n>.5?(ENV.fullMoon?2.1:1.0):lerp(2.7,1.6,s))*(1-ENV.storm*.55)*(1-ENV.fog*.3)+fl*2;
  hemi.color.copy(cDay).lerp(cSet,s*.5).lerp(new THREE.Color('#5068a0'),n);hemi.groundColor.set('#4a4a34').lerp(new THREE.Color('#1a2234'),n);hemi.intensity=lerp(1.05,ENV.fullMoon?1.35:1.0,n)*(1-ENV.storm*.3)+fl*1.5;
  // étalonnage cinéma : matin orangé + brume, journée contrastée, nuit lunaire bleutée lisible
  const mo=Math.max(bell(ENV.day,0,.09),bell(ENV.day,1,.09)),ev=bell(ENV.day,.44,.06);ENV.morning=mo;
  if(n<.5){key.intensity=lerp(3.1,1.9,Math.max(mo,ev))*(1-ENV.storm*.55)*(1-ENV.fog*.3)+fl*2;key.color.set('#fff4e0').lerp(new THREE.Color(mo>ev?'#ffb27a':'#ff9a5a'),Math.max(mo,ev));hemi.intensity=lerp(.8,1.0,Math.max(mo,ev))*(1-ENV.storm*.3)}
  else{key.color.set(ENV.fullMoon?'#a9bdf2':'#8090b8');hemi.color.set('#4a5f94')}
  if(mo>.05){S.scene.fog.color.lerp(new THREE.Color('#d8a886'),mo*.55);S.scene.fog.near=lerp(S.scene.fog.near,4,mo);S.scene.fog.far*=1-mo*.35}
  if(S.renderer)S.renderer.toneMappingExposure=lerp(1.12,1.45,n)+mo*.08-ENV.storm*.1;
  TERRAIN.uSnow.value=ENV.snow||0;WIND.uTime.value=S.time;WIND.uWind.value=.55+ENV.rain*.6+ENV.storm*1.4;
  ENV.wet=clamp((ENV.wet||0)+(ENV.rain>.3?dt*.05:-dt*.008),0,1);TERRAIN.uWet.value=ENV.wet*(S.Q.weatherFx?1:.6);
  WATER.sky.copy(S.scene.fog.color).lerp(new THREE.Color(n>.5?'#1a2640':'#9fb4c8'),.5);WATER.sun.copy(key.position).sub(key.target.position).normalize();WATER.sunCol.copy(key.color).multiplyScalar(key.intensity*.5);if(S.water)S.water.material.uniforms.uT.value=S.time;
  {const fo=clamp(ENV.fog*.9+ENV.morning*.7+n*.35+ENV.rain*.2,0,1)*.75;for(const c of FOGC){const u=c.userData;c.position.x=u.bx+Math.sin(S.time*.02+u.ph)*12;c.position.z=u.bz+Math.cos(S.time*.017+u.ph)*12;const cd=Math.hypot(S.camera.position.x-c.position.x,S.camera.position.z-c.position.z),near=cd<c.scale.x*.5&&Math.abs(S.camera.position.y-c.position.y)<4?.35:1;c.material.opacity=fo*near;c.material.color.copy(S.scene.fog.color).lerp(new THREE.Color(1,1,1),.25)}}
  winMat.emissiveIntensity=.2+n*1.6;for(const g of GLOWS)g.material.opacity=n*.85*(1-ENV.fog*.3);if(S.mudMesh)S.mudMesh.material.roughness=.35-ENV.wet*.3;if(farmLight){farmLight.intensity=n*16;ranchLight.intensity=n*16}
  for(const m of grassMats)if(m.userData.u)m.userData.u.uTime.value=S.time,m.userData.u.uWind.value=.6+ENV.rain*.8+ENV.storm*1.2;
  // pluie
  const sn=ENV.snow||0;rain.visible=ENV.rain>.05||sn>.05;if(rain.visible){rain.material.opacity=Math.max(ENV.rain*.55,sn);rain.material.color.setRGB(.75+sn*.25,.8+sn*.2,.9+sn*.1);const p=rainPos,c=S.camera.position,fall=28*(1-sn)+2.5*sn,len=.9*(1-sn)+.22*sn;for(let i=0;i<p.count;i+=2){let x=p.getX(i)+(sn?Math.sin(S.time+i)*dt*.6:0),y=p.getY(i)-dt*fall,z=p.getZ(i);if(y<c.y-14||Math.abs(x-c.x)>32||Math.abs(z-c.z)>32){x=c.x+(Math.random()-.5)*64;z=c.z+(Math.random()-.5)*64;y=c.y+10+Math.random()*16}p.setXYZ(i,x,y,z);p.setXYZ(i+1,x+.05,y+len,z)}p.needsUpdate=true}
  ENV.label=phaseLabel();
}

/* ---------- construction ---------- */
export function buildWorld(){
  const scene=S.scene,Q=S.Q;
  scene.fog=new THREE.Fog(0x0b1220,20,Q.far);
  hemi=new THREE.HemisphereLight(0x3a4d78,0x0a0d14,1);scene.add(hemi);
  key=new THREE.DirectionalLight(0xbfd0ff,1.4);key.castShadow=Q.shadow;if(Q.shadow){key.shadow.mapSize.set(Q.map,Q.map);const sd=Q.shadowDist||30;Object.assign(key.shadow.camera,{left:-sd,right:sd,top:sd,bottom:-sd,near:1,far:220});key.shadow.bias=-.0006;key.shadow.normalBias=.04}
  scene.add(key,key.target);
  // ciel
  sky=new THREE.Mesh(new THREE.SphereGeometry(900,48,24),new THREE.ShaderMaterial({vertexShader:SKY_VS,fragmentShader:SKY_FS,side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{tN:{value:T('ciel_nuit')},tS:{value:T('ciel_couchant')},uNight:{value:1},uSun:{value:0},uStorm:{value:0},uFlash:{value:0},uCloud:{value:0},uTop:{value:new THREE.Color('#5d86b8')},uHor:{value:new THREE.Color('#c9d6e0')}}}));
  sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);
  rockMat=fadeNear(new THREE.MeshStandardMaterial({map:T('roche',1),roughness:.95}),3.2);
  // terrain texturé (mélange herbe / sol forestier / chemin / roche / neige)
  const TS=660,TN=Q.res,tg=new THREE.PlaneGeometry(TS,TS,TN,TN);tg.rotateX(-Math.PI/2);
  const p=tg.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,H(p.getX(i),p.getZ(i)));tg.computeVertexNormals();
  const nm=tg.attributes.normal,W=new Float32Array(p.count*4),SN=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),y=p.getY(i),sl=1-nm.getY(i),zn=zoneAt(x,z);
    let g=1,f=0,d=0,r=0;if(zn==='foret'||zn==='montagnes'){f=.6+fbm(x*.05,z*.05)*.8;g=.5-f*.3}
    if(zn==='paturages')g=1.3;const pd=pathDist(x,z);d=smooth(4.5,1.2,pd)*1.6+(Math.hypot(x-SITES.farm.x,z-SITES.farm.z)<26?.7+fbm(x*.2,z*.2)*.5:0)+(Math.hypot(x-SITES.den.x,z-SITES.den.z)<14?1:0);
    r=smooth(.18,.42,sl)*3+(zn==='montagnes'?smooth(20,40,y)*1.2:0);let t=g+f+d+r;g/=t;f/=t;d/=t;r/=t;W.set([Math.max(g,0),f,d,r],i*4);SN[i]=smooth(46,60,y)*(1-smooth(.5,.75,sl))}
  tg.setAttribute('aW',new THREE.BufferAttribute(W,4));tg.setAttribute('aSnow',new THREE.BufferAttribute(SN,1));
  const gm=new THREE.MeshStandardMaterial({roughness:1,color:0xffffff,normalMap:T('herbe_n',1,true),normalScale:new THREE.Vector2(1,1)});
  gm.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{tG:{value:T('herbe')},tF:{value:T('sol_foret')},tD:{value:T('chemin')},tR:{value:T('roche')},tS:{value:T('neige')},
      nG:{value:T('herbe_n',1,true)},nF:{value:T('sol_foret_n',1,true)},nD:{value:T('chemin_n',1,true)},nR:{value:T('roche_n',1,true)},nS:{value:T('neige_n',1,true)},
      rG:{value:T('herbe_r',1,true)},rD:{value:T('chemin_r',1,true)},rR:{value:T('roche_r',1,true)},uWet:TERRAIN.uWet,uSnowAll:TERRAIN.uSnow});
    sh.vertexShader='attribute vec4 aW;attribute float aSnow;varying vec4 vW;varying float vSnow,vFlat;varying vec3 vWp;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvW=aW;vSnow=aSnow;vWp=position;vFlat=normal.y;');
    sh.fragmentShader='uniform sampler2D tG,tF,tD,tR,tS,nG,nF,nD,nR,nS,rG,rD,rR;uniform float uWet,uSnowAll;varying vec4 vW;varying float vSnow,vFlat;varying vec3 vWp;\n'+
      'vec3 tx(sampler2D t,vec2 p){return mix(texture2D(t,p*.16).rgb,texture2D(t,p*.037+.31).rgb,.4);}\nvec3 tn(sampler2D t,vec2 p){return texture2D(t,p*.16).rgb;}\n'+
      sh.fragmentShader.replace('#include <map_fragment>',`vec2 q=vWp.xz;vec4 w=vW;
        vec3 col=tx(tG,q)*w.x+tx(tF,q)*w.y+tx(tD,q)*w.z+tx(tR,q*.7)*w.w;float sn=max(vSnow,uSnowAll*smoothstep(.55,.85,vFlat)*.9);col=mix(col,tx(tS,q),sn);
        vec3 tN=tn(nG,q)*w.x+tn(nF,q)*w.y+tn(nD,q)*w.z+tn(nR,q*.7)*w.w;tN=mix(tN,tn(nS,q),sn);
        float tR=texture2D(rG,q*.16).r*(w.x+w.y)+texture2D(rD,q*.16).r*w.z+texture2D(rR,q*.112).r*w.w;tR=mix(tR,.55,sn);
        float pud=smoothstep(.55,.72,texture2D(rD,q*.021).r)*smoothstep(.985,.998,vFlat)*(1.-sn)*(w.x+w.z+w.y*.5)*uWet;
        float wet=uWet*(1.-sn);col*=mix(1.,.62,wet*.85);col=mix(col,col*.35,pud);tR=mix(tR,.42,wet*.6);tR=mix(tR,.04,pud);tN=mix(tN,vec3(.5,.5,1.),pud*.9);
        diffuseColor.rgb*=col;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(tR,.03,1.);').replace('#include <normal_fragment_maps>','vec3 mapN=tN*2.-1.;mapN.xy*=normalScale*1.4;normal=normalize(tbn*mapN);')};
  gm.customProgramCacheKey=()=>'terrainPBR';
  const ground=new THREE.Mesh(tg,gm);ground.receiveShadow=true;scene.add(ground);
  // montagnes lointaines
  {const parts=[];for(let i=0;i<60;i++){const a=i/60*6.283+R(-.05,.05),r=R(430,560),h=R(90,220),g=new THREE.ConeGeometry(R(60,120),h,7,4);g.translate(0,h/2-20,0);const gg=g.toNonIndexed(),pp=gg.attributes.position,c=new Float32Array(pp.count*3),cc=new THREE.Color();for(let k=0;k<pp.count;k++){const t=(pp.getY(k)+20)/h;cc.set(t>.68?'#dfe6f0':t>.55?'#7a8496':'#1e2636');c.set([cc.r,cc.g,cc.b],k*3)}gg.setAttribute('color',new THREE.BufferAttribute(c,3));gg.rotateY(rnd()*6);gg.translate(Math.cos(a)*r,0,Math.sin(a)*r);parts.push(gg)}
   const m=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1}));scene.add(m)}
  // arbres : 3 sapins irréguliers, 2 chênes, arbres morts, fougères, buissons, rondins
  const bark=fadeNear(new THREE.MeshStandardMaterial({map:T('bois_grange',1),vertexColors:true,color:0x8a7a6a,roughness:1,normalMap:T('roche_n',1,true),normalScale:new THREE.Vector2(.6,.6)}),3);
  const jit=(g,a,seed)=>{g=g.index?g.toNonIndexed():g;const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=(Math.sin(x*3.1+seed)*Math.cos(z*2.7+y*1.3+seed)+Math.sin(y*5.3+seed*2))*a;const r=Math.hypot(x,z)||1;p.setXYZ(i,x+x/r*n,y+n*.3,z+z/r*n)}g.computeVertexNormals();return g};
  const colorize=(g,fn)=>{const p=g.attributes.position,c=new Float32Array(p.count*3),cc=new THREE.Color();for(let i=0;i<p.count;i++){fn(cc,p.getX(i),p.getY(i),p.getZ(i));c.set([cc.r,cc.g,cc.b],i*3)}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g};
  const pineVar=(seed,tiers,droop)=>{const parts=[];let y=3.4;for(let k=0;k<tiers;k++){const t=k/(tiers-1),r=lerp(2.2,.35,t)*(1+Math.sin(seed+k)*.12),h=lerp(3.2,1.4,t);const g=new THREE.ConeGeometry(r,h,11,2,true);g.translate(0,h/2,0);
      const p=g.attributes.position;for(let i=0;i<p.count;i++){if(p.getY(i)<.05){p.setY(i,p.getY(i)-droop*(.5+Math.sin(i*1.7+seed)*.5))}}g.translate(Math.sin(seed*3+k)*.12,y,Math.cos(seed*2+k)*.12);parts.push(jit(g,.18,seed+k));y+=h*.52}
    return colorize(mergeGeometries(parts),(c,x,yy,z)=>{c.set('#0d1c15').lerp(new THREE.Color('#2b4a33'),clamp(yy/11,0,1)*.8+(Math.sin(x*9+z*7)*.5+.5)*.25)})};
  const pines=[pineVar(1,6,.35),pineVar(4,7,.5),pineVar(9,5,.25)];
  const oakVar=seed=>{const parts=[];const rr=mulberry32(seed);for(let i=0;i<13;i++){const g=new THREE.IcosahedronGeometry(1.2+rr()*1.4,1);g.scale(1,.75,1);g.translate((rr()-.5)*5,4.2+rr()*3.5,(rr()-.5)*5);parts.push(jit(g,.25,seed+i))}
    return colorize(mergeGeometries(parts),(c,x,y,z)=>{c.set('#24401c').lerp(new THREE.Color('#5f7e2f'),clamp((y-3.5)/5,0,1)*.8+(Math.sin(x*5+z*3)*.5+.5)*.2)})};
  const oaks=[oakVar(11),oakVar(23)];
  const mossy=(g,top)=>colorize(g.index?g.toNonIndexed():g,(c,x,y,z)=>{c.set('#ffffff').lerp(new THREE.Color('#6a8a3a'),clamp(1-y/(top*.45),0,1)*.75*(Math.sin(x*12+z*9)*.3+.7))});
  const trunkG=mossy(jit(new THREE.CylinderGeometry(.14,.38,4.6,8,4).translate(0,2.3,0),.05,3),4.6);
  const deadG=mossy((()=>{const parts=[new THREE.CylinderGeometry(.1,.3,6,7,3).translate(0,3,0)];const rr=mulberry32(5);for(let i=0;i<6;i++){const a=rr()*6.28,h=2+rr()*3.5,l=1+rr()*1.6,b=new THREE.CylinderGeometry(.03,.08,l,5);b.translate(0,l/2,0);b.rotateZ(.9+rr()*.5);b.rotateY(a);b.translate(0,h,0);parts.push(b)}return jit(mergeGeometries(parts.map(g=>g.toNonIndexed())),.03,7)})(),6);
  const logG=mossy(jit(new THREE.CylinderGeometry(.32,.38,5,9,3).rotateZ(Math.PI/2).translate(0,.3,0),.04,5),1.2);
  const fernTex=(()=>{const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d');g.strokeStyle='#cfe8b0';g.lineWidth=3;g.beginPath();g.moveTo(64,256);g.quadraticCurveTo(70,120,60,8);g.stroke();for(let i=0;i<22;i++){const t=i/22,y=250-t*235,x=64+Math.sin(t*1.5)*4,l=(1-t)*48+8;g.lineWidth=7*(1-t)+2;for(const s of[-1,1]){g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+s*l*.6,y-8,x+s*l,y+6);g.stroke()}}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
  const fernG=(()=>{const parts=[];for(let i=0;i<5;i++){const g=new THREE.PlaneGeometry(.7,1.4,1,3);const p=g.attributes.position;for(let k=0;k<p.count;k++){const y=p.getY(k)+.7;p.setZ(k,y*y*.35)}g.translate(0,.7,0);g.rotateX(-.35);g.rotateY(i/5*6.28+.3);parts.push(g)}return mergeGeometries(parts)})();
  const fernMat=fadeNear(new THREE.MeshStandardMaterial({map:fernTex,alphaTest:.45,side:THREE.DoubleSide,roughness:.9,color:0x6f9a4a}),4.5,3);
  const bushG=colorize(mergeGeometries(Array.from({length:6},(_,i)=>jit(new THREE.IcosahedronGeometry(.6+(i%3)*.15,1).translate(Math.cos(i)*.6,.5+(i%2)*.3,Math.sin(i*1.3)*.6),.12,i))),(c,x,y)=>c.set('#1e3418').lerp(new THREE.Color('#4a6a2a'),clamp(y/1.4,0,1)));
  const NP=Math.round(2600*Q.trees),NO=Math.round(260*Q.trees),ND=Math.round(120*Q.trees),NF=Math.round(2200*Q.ferns),NB=Math.round(500*Q.ferns),NL=Math.round(70*Q.trees);
  const fP=pines.map(g=>new THREE.InstancedMesh(g,foliageMat,Math.ceil(NP/3)+1)),fO=oaks.map(g=>new THREE.InstancedMesh(g,foliageMat,Math.ceil(NO/2)+1)),tP=new THREE.InstancedMesh(trunkG,bark,NP+NO),dM=new THREE.InstancedMesh(deadG,bark,ND),lM=new THREE.InstancedMesh(logG,bark,NL),fM=new THREE.InstancedMesh(fernG,fernMat,NF),bM=new THREE.InstancedMesh(bushG,foliageMat,NB);
  const cnt={p:[0,0,0],o:[0,0],t:0,d:0,l:0,f:0,b:0};const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=V(),ps=V(),col=new THREE.Color();
  for(let t=0;t<(NP+NO)*5&&cnt.t<NP+NO;t++){const a=rnd()*6.283,r=Math.sqrt(rnd())*WR,x=Math.cos(a)*r,z=Math.sin(a)*r,zn=zoneAt(x,z),y=H(x,z);
    let dens=zn==='foret'?.95:zn==='montagnes'?(y<44?.4:0):zn==='paturages'?.1:.06;if(zn==='foret'&&fbm(x*.02+11,z*.02)<.36)dens*=.25;if(rnd()>dens||blocked(x,z,8))continue;
    const oak=zn!=='foret'&&zn!=='montagnes'?rnd()<.75:rnd()<.04,dead=zn!=='paturages'&&rnd()<.04;
    const s=oak?R(.75,1.25):zn==='foret'?R(1.1,2.1):R(.8,1.4);ps.set(x,y-.2,z);q.setFromEuler(new THREE.Euler(R(-.06,.06),rnd()*6.28,R(-.06,.06)));sc.set(s*R(.85,1.15),s*R(.85,1.25),s*R(.85,1.15));m4.compose(ps,q,sc);
    if(dead){if(cnt.d<ND){dM.setMatrixAt(cnt.d++,m4);addCol(x,z,.35*s)}continue}
    if(oak){const v=cnt.o[0]<=cnt.o[1]?0:1;if(cnt.o[v]>=fO[v].count)continue;fO[v].setMatrixAt(cnt.o[v],m4);col.setHSL(R(.22,.3),R(.3,.5),R(.75,1.05));fO[v].setColorAt(cnt.o[v]++,col)}
    else{const v=Math.floor(rnd()*3);if(cnt.p[v]>=fP[v].count)continue;fP[v].setMatrixAt(cnt.p[v],m4);col.setHSL(R(.36,.45),R(.1,.3),R(.75,1.1));fP[v].setColorAt(cnt.p[v]++,col)}
    tP.setMatrixAt(cnt.t++,m4);addCol(x,z,.42*s);
    // sous-bois autour des arbres de la forêt
    if(zn==='foret'||zn==='montagnes'&&y<40){for(let k=0;k<3;k++)if(cnt.f<NF&&rnd()<.75){const fx=x+R(-4,4),fz=z+R(-4,4);if(pathDist(fx,fz)<3)continue;const fs=R(.7,1.5);m4.compose(V(fx,H(fx,fz)-.05,fz),q.setFromAxisAngle(V(0,1,0),rnd()*6),V(fs,fs,fs));fM.setMatrixAt(cnt.f++,m4)}
      if(cnt.b<NB&&rnd()<.25){const bx=x+R(-3,3),bz=z+R(-3,3),bs=R(.7,1.6);m4.compose(V(bx,H(bx,bz)-.1,bz),q.setFromAxisAngle(V(0,1,0),rnd()*6),V(bs,bs*R(.7,1.1),bs));bM.setMatrixAt(cnt.b,m4);col.setHSL(R(.2,.3),R(.3,.5),R(.7,1));bM.setColorAt(cnt.b++,col)}
      if(cnt.l<NL&&rnd()<.03){const lx=x+R(-5,5),lz=z+R(-5,5);m4.compose(V(lx,H(lx,lz),lz),q.setFromAxisAngle(V(0,1,0),rnd()*6),V(R(.8,1.3),1,1));lM.setMatrixAt(cnt.l++,m4);addCol(lx,lz,1)}}}
  S.treeMeshes=[...fP,...fO];S.treeAll=[...fP,...fO,tP,dM,bM,fM];fP.forEach((m,i)=>m.count=cnt.p[i]);fO.forEach((m,i)=>m.count=cnt.o[i]);tP.count=cnt.t;dM.count=cnt.d;lM.count=cnt.l;fM.count=cnt.f;bM.count=cnt.b;
  for(const m of[...fP,...fO,tP,dM,lM]){m.castShadow=Q.shadow&&!MOBILE;m.receiveShadow=true;scene.add(m)}fM.receiveShadow=bM.receiveShadow=true;scene.add(fM,bM);
  // rochers
  {const N=320,M=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),rockMat,N);let n=0;for(let t=0;t<N*5&&n<N;t++){const a=rnd()*6.283,r=Math.sqrt(rnd())*WR,x=Math.cos(a)*r,z=Math.sin(a)*r;if(blocked(x,z,5))continue;const zn=zoneAt(x,z),s=(zn==='montagnes'?R(1,5):rnd()<.15?R(1.8,3.6):R(.4,1.3));q.setFromEuler(new THREE.Euler(R(-.3,.3),rnd()*6,R(-.3,.3)));m4.compose(V(x,H(x,z)-s*.3,z),q,V(s,s*R(.6,1),s));M.setMatrixAt(n++,m4);if(s>1)addCol(x,z,s*.85)}M.count=n;M.castShadow=Q.shadow;M.receiveShadow=true;scene.add(M)}
  // herbe courte + hautes herbes (cachettes), ondulant au vent
  const windMat=hex=>{const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide});m.onBeforeCompile=sh=>{sh.uniforms.uTime={value:0};sh.uniforms.uWind={value:1};m.userData.u=sh.uniforms;sh.vertexShader='uniform float uTime,uWind;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 ip=instanceMatrix[3];transformed.x+=sin(uTime*1.7+ip.x*.35+ip.z*.2)*.12*uWind*position.y;transformed.z+=cos(uTime*1.3+ip.z*.3)*.08*uWind*position.y;')};grassMats.push(m);return m};
  const blade=(h,w)=>{const g=new THREE.PlaneGeometry(w,h,1,2);g.translate(0,h/2,0);const p2=g.attributes.position;for(let i=0;i<p2.count;i++)if(p2.getY(i)>h*.9)p2.setX(i,0);return vc(g,'#ffffff',0)};
  {const tries=[[SITES.pastA,16],[SITES.pastB,14],[SITES.farm,10],[SITES.ranch,8],[SITES.den,6]];for(const[s,n]of tries)for(let i=0;i<n;i++){const a=rnd()*6.28,r=R(s.r?s.r+8:22,s.r?s.r+40:70),x=s.x+Math.cos(a)*r,z=s.z+Math.sin(a)*r;if(!blocked(x,z,2)&&Math.hypot(x,z)<WR-20)GRASS_PATCHES.push({x,z,r:R(4,8)})}
   for(let i=0;i<18;i++){const a=rnd()*6.28,r=R(40,200),x=Math.cos(a)*r-20,z=Math.sin(a)*r*.6;if(zoneAt(x,z)==='foret'&&!blocked(x,z,2))GRASS_PATCHES.push({x,z,r:R(4,7)})}
   let tot=0;GRASS_PATCHES.forEach(p=>tot+=Math.round(p.r*p.r*7*Q.grass));const M=new THREE.InstancedMesh(blade(1.3,.18),windMat(),tot);let n=0;
   for(const pt of GRASS_PATCHES){const c=Math.round(pt.r*pt.r*7*Q.grass);for(let i=0;i<c;i++){const a=rnd()*6.28,r=Math.sqrt(rnd())*pt.r,x=pt.x+Math.cos(a)*r,z=pt.z+Math.sin(a)*r,s=R(.7,1.3);q.setFromEuler(new THREE.Euler(R(-.2,.2),rnd()*6.28,R(-.2,.2)));m4.compose(V(x,H(x,z)-.05,z),q,V(s,s*R(.8,1.2),s));M.setMatrixAt(n,m4);col.setHSL(R(.12,.22),R(.35,.55),R(.3,.5));M.setColorAt(n++,col)}}
   M.count=n;scene.add(M)}
  {const N=Math.round(16000*Q.grass),M=new THREE.InstancedMesh(blade(.5,.12),windMat(),N);let n=0;for(let t=0;t<N*2&&n<N;t++){const a=rnd()*6.28,r=Math.sqrt(rnd())*WR*.92,x=Math.cos(a)*r,z=Math.sin(a)*r,y=H(x,z);if(y>44||pathDist(x,z)<2)continue;const s=R(.6,1.4);q.setFromEuler(new THREE.Euler(R(-.3,.3),rnd()*6,R(-.3,.3)));m4.compose(V(x,y-.03,z),q,V(s,s,s));M.setMatrixAt(n,m4);const zn=zoneAt(x,z);col.setHSL(zn==='foret'?R(.14,.24):R(.18,.28),R(.3,.5),zn==='foret'?R(.15,.3):R(.25,.42));M.setColorAt(n++,col)}M.count=n;scene.add(M)}
  {const N=Math.round(1400*Q.grass),M=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.07,0),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8}),N);let n=0;for(let t=0;t<N*4&&n<N;t++){const s=[SITES.pastA,SITES.pastB,SITES.farm][t%3],a=rnd()*6.28,r=Math.sqrt(rnd())*60,x=s.x+Math.cos(a)*r,z=s.z+Math.sin(a)*r;m4.compose(V(x,H(x,z)+.18,z),q.identity(),V(1,1,1));M.setMatrixAt(n,m4);col.set(rnd()<.8?'#f4f1e6':'#f2d24a');M.setColorAt(n++,col)}M.count=n;scene.add(M)}
  // ferme
  const F=SITES.farm;farmhouse(F.x,F.z,-.3);barn(F.x+20,F.z+16,-.3);barn(F.x-16,F.z+20,.4,7,9,5);henhouse(SITES.henhouse);doghouse(F.x+6,F.z-10,-.3);
  {const P=placer(F.x-4,F.z-14,0);P('plain',vc(new THREE.CylinderGeometry(1,1,1,14),'#6b6b66'),0,.5,0);P('wood',uvBox(new THREE.BoxGeometry(.2,2.4,.2),.2,2.4,.2),-1,1.2,0);P('wood',uvBox(new THREE.BoxGeometry(.2,2.4,.2),.2,2.4,.2),1,1.2,0);P('wood',uvBox(new THREE.BoxGeometry(2.4,.2,.2),2.4,.2,.2),0,2.4,0);addCol(F.x-4,F.z-14,1.2)}
  fence(FENCES[0],FENCES[0].gate);fence(FENCES[1],FENCES[1].gate);fence({x:SITES.henhouse.x,z:SITES.henhouse.z,r:7},null);
  // mare
  {const s=SITES.pond,w=new THREE.Mesh(new THREE.CircleGeometry(s.r+.4,Q.water==='low'?32:64,),waterMat(s));w.rotation.x=-Math.PI/2;w.position.set(s.x,H(s.x,s.z)+.1,s.z);w.renderOrder=2;scene.add(w);S.water=w;const P=placer(s.x,s.z,0);for(let i=0;i<40;i++){const a=rnd()*6.28,r=s.r+R(-.5,1),g=new THREE.ConeGeometry(.05,R(.8,1.6),3);P('plain',vc(g,'#4a5a2a'),Math.cos(a)*r,.5,Math.sin(a)*r)}}
  // pâturages + bergerie
  fence(FENCES[2],FENCES[2].gate);fence(FENCES[3],FENCES[3].gate);sheepfold(SITES.fold);
  // grand élevage
  const RB=SITES.ranchB;fence(FENCES[4],FENCES[4].gate);barn(RB.x,RB.z,.6,12,18,7.5);barn(RB.x-10,RB.z+24,.6,10,14,6.5);silo(RB.x+12,RB.z-14);silo(RB.x+17,RB.z-8);doghouse(RB.x-14,RB.z-4,.6);
  {const P=placer(SITES.ranch.x,SITES.ranch.z+10,0);P('wood',uvBox(new THREE.BoxGeometry(6,.8,1.2),6,.8,1.2),0,.4,0)}
  // tanière + grottes des montagnes
  S.denRock=rockMound(SITES.den.x,SITES.den.z,SITES.den.ang,1);rockMound(SITES.rivalDen.x,SITES.rivalDen.z,SITES.rivalDen.ang,1.2);rockMound(SITES.bearCave.x,SITES.bearCave.z,SITES.bearCave.ang,1.5);
  SITES.den.door={x:SITES.den.x+Math.sin(SITES.den.ang)*7,z:SITES.den.z+Math.cos(SITES.den.ang)*7};
  // clôtures (instanciées, bois)
  {const woodMat=new THREE.MeshStandardMaterial({map:T('bois_grange',1),roughness:1});const post=uvBox(new THREE.BoxGeometry(.2,1.4,.2),.2,1.4,.2,1.4);post.translate(0,.7,0);const rail=uvBox(new THREE.BoxGeometry(.09,.16,1),.09,.16,1,1.4);
   const PM=new THREE.InstancedMesh(post,woodMat,fenceSets.length),RM=new THREE.InstancedMesh(rail,woodMat,fenceSets.length*2);let k=0;
   fenceSets.forEach((f,i)=>{const hz=hash2(f.x*1.3,f.z*.7);q.setFromEuler(new THREE.Euler((hz-.5)*.16,hz*6,(hash2(f.z,f.x)-.5)*.16));m4.compose(V(f.x,H(f.x,f.z)-.05,f.z),q,V(1,.85+hz*.3,1));PM.setMatrixAt(i,m4);if(f.gate)return;const mx=(f.x+f.x2)/2,mz=(f.z+f.z2)/2,len=Math.hypot(f.x2-f.x,f.z2-f.z),yy=H(mx,mz);q.setFromAxisAngle(V(0,1,0),Math.atan2(f.x2-f.x,f.z2-f.z));const sag=hash2(mx,mz);for(const hh of[.55,1.1]){if(hh>1&&sag>.9)continue;const qq=q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((sag-.5)*.12,0,(sag-.5)*.2)));m4.compose(V(mx,yy+hh-(sag>.75?.12:0),mz),qq,V(1,1,len));RM.setMatrixAt(k++,m4)}});
   RM.count=k;PM.castShadow=RM.castShadow=Q.shadow&&!MOBILE;scene.add(PM,RM)}
  farmDetails(F,RB);cliffs();fogCards();
  // fusion des bâtiments par matériau
  const mats={wall:new THREE.MeshStandardMaterial({map:T('mur_pierre'),roughness:.95}),roof:new THREE.MeshStandardMaterial({map:T('tuiles'),roughness:.9}),wood:new THREE.MeshStandardMaterial({map:T('bois_grange'),roughness:.95}),plain:vcMat};
  for(const k in BUCKET){if(!BUCKET[k].length)continue;const m=new THREE.Mesh(mergeGeometries(BUCKET[k]),mats[k]);m.castShadow=Q.shadow;m.receiveShadow=true;scene.add(m)}
  farmLight=new THREE.PointLight(0xffa850,0,40,1.6);farmLight.position.set(F.x,H(F.x,F.z)+3,F.z+5);ranchLight=new THREE.PointLight(0xffa850,0,40,1.6);ranchLight.position.set(RB.x,H(RB.x,RB.z)+4,RB.z+10);scene.add(farmLight,ranchLight);
  // pluie
  const N=MOBILE?700:1600,rg=new THREE.BufferGeometry();rainPos=new THREE.BufferAttribute(new Float32Array(N*6),3);rg.setAttribute('position',rainPos);rain=new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0xa8b8d0,transparent:true,opacity:.5,fog:false}));rain.frustumCulled=false;scene.add(rain);
}
