// PROTOTYPE - NOT FOR PRODUCTION
// Question: 能否从雨中的街景读出活下去的路线？
// Date: 2026-12-24
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const PI=Math.PI, V=T.Vector3, clamp=T.MathUtils.clamp;
const yaw=.56,co=Math.cos(yaw),si=Math.sin(yaw);
/** Screen-relative directions on the street plane. */
export const axes=(x,y)=>[co*x+si*y,co*y-si*x];
/** Build the miniature street, returning the camera, collision and frame interfaces. */
export function build(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 const scene=new T.Scene(), camera=new T.OrthographicCamera(-16,16,9,-9,.1,140), mirror=camera.clone();
 scene.background=new T.Color(0x8ba5c0);scene.fog=new T.Fog(0x92aac2,52,83);
 const sky=new T.HemisphereLight(0xd5e6ff,0x9c9cad,1.65),sun=new T.DirectionalLight(0xffdebf,1.35);sun.position.set(-20,35,13);scene.add(sky,sun);
 let seed=73;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[Math.floor(rnd()*a.length)];
 const obstacles=[],houses=[],batches=new Map(),geo={},mats={},dummy=new T.Object3D();
 const cube=new T.BoxGeometry(),round=new RoundedBoxGeometry(1,1,1,1,.14),ball=new T.DodecahedronGeometry(.5),tube=new T.CylinderGeometry(.5,.5,1,10),sheet=new T.PlaneGeometry();
 const taper=(a,b,n=8)=>geo[[a,b,n]]??=new T.CylinderGeometry(a,b,1,n);
 const dark=0x1c2a35,metal=0x405468,cream=0xe5cdac,rust=0x9e5036,teal=0x13757a;
 let batch='city',actor=null;
 function mat(c){if(c?.isMaterial)return c;return mats[c]??=(typeof c==='string'&&c[0]==='!'?new T.MeshBasicMaterial({color:c.slice(1)}):new T.MeshStandardMaterial({color:c,roughness:.8,flatShading:true}));}
 function part(g,x,y,z,w,h,d,c,rx=0,ry=0,rz=0){const m=mat(c);if(actor){const o=new T.Mesh(g,m);actor.add(o);o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);return o;}
  const k=batch+'_'+g.id+'_'+(m.transparent||m.map||m.isMeshBasicMaterial?m.id:'lit');let a=batches.get(k);if(!a){a={g,m:m.isMeshStandardMaterial&&!m.map?mat(0xffffff):m,group:batch,items:[]};batches.set(k,a)}
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();a.items.push([dummy.matrix.clone(),m.color]);}
 const box=(...a)=>part(cube,...a),soft=(...a)=>part(round,...a),orb=(...a)=>part(ball,...a),cyl=(...a)=>part(tube,...a);
 function flush(){for(const {g,m,items,group} of batches.values()){const mesh=new T.InstancedMesh(g,m,items.length);items.forEach(([t,c],i)=>{mesh.setMatrixAt(i,t);if(m.isMeshStandardMaterial)mesh.setColorAt(i,c)});mesh.name=group;scene.add(mesh);if(group!=='city')houses.find(h=>h.key===group).meshes.push(mesh)}batches.clear()}
 function block(x,z,w,d){obstacles.push([x-w/2-.26,z-d/2-.26,x+w/2+.26,z+d/2+.26])}
 function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
 const glowMap=texture(128,128,g=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'#ffffff');r.addColorStop(.3,'#ffffff70');r.addColorStop(1,'#ffffff00');g.fillStyle=r;g.fillRect(0,0,128,128)});
 const glowM={};function spot(x,y,z,w,d,col=0xff9b3a,op=.5,upright=false){const m=glowM[[col,op]]??=new T.MeshBasicMaterial({map:glowMap,color:col,transparent:true,opacity:op,depthWrite:false,blending:col===0?T.NormalBlending:T.AdditiveBlending});part(sheet,x,y,z,w,d,1,m,upright?0:-PI/2,upright?yaw:0)}
 function shade(x,z,w,d){spot(x,.036,z,w,d,0,.83)}
 function sign(x,y,z,w,h,text,bg='#183939',ink='#ffdf9a',rot=0){const t=texture(512,Math.round(512*h/w),(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle=ink;g.lineWidth=4;g.strokeRect(6,6,W-12,H-12);g.fillStyle=ink;g.font=`900 ${Math.floor(H*.65)}px Arial`;g.textAlign='center';g.textBaseline='middle';g.fillText(text,W/2,H*.54,W*.91)});part(sheet,x,y,z,w,h,1,new T.MeshBasicMaterial({map:t}),0,rot)}
 // Offscreen reflected street. Only the wet surface samples this buffer.
 const reflection=new T.WebGLRenderTarget(800,450,{minFilter:T.LinearFilter});
 const floorMat=new T.ShaderMaterial({uniforms:{refl:{value:reflection.texture},vp:{value:new T.Matrix4()},light:{value:1},time:{value:0},rain:{value:1}},vertexShader:`varying vec3 pos;void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
 fragmentShader:`uniform sampler2D refl;uniform mat4 vp;uniform float light,time,rain;varying vec3 pos;
 float hash(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec2 p=pos.xz;vec4 uv=vp*vec4(pos,1.);vec2 q=uv.xy/uv.w*.5+.5;
 float grain=hash(floor(p*42.));float smoothness=noise(p*1.2)*.4+noise(p*.42)*.6;float puddle=smoothstep(.48,.61,smoothness);
 float r=noise(p*vec2(15.,34.)+time*.6);q+=vec2(r-.5,noise(p*vec2(8.,26.)+time*.5)-.5)*(.028-.017*puddle);
 vec3 ref=texture2D(refl,q).rgb;float edge=min(abs(p.x),abs(p.y));bool road=edge<3.4;bool park=p.x>4.&&p.y>6.&&p.y<14.;
 vec3 base=road||park?vec3(.052,.08,.122):vec3(.19,.225,.27);if(!road&&!park){vec2 tile=fract(p/1.52);base*=(min(tile.x,tile.y)<.018?.65:1.)*(.86+.26*hash(floor(p/1.52)));}
 base*=.7+grain*.27+smoothness*.27;float shine=(road?.28:.08)+puddle*.34;vec3 color=base*light*(1.-shine*.54)+ref*shine*(.7+rain*.3);
 vec2 cell=floor(p*1.6);float t=fract(time*1.8+hash(cell));float ring=abs(length(fract(p*1.6)-.5)-t*.39);color+=vec3(.18,.25,.3)*(1.-smoothstep(.0,.028,ring))*(1.-t)*rain*step(.72,hash(cell+2.));
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`});
 const ground=new T.Mesh(new T.PlaneGeometry(145,145),floorMat);ground.rotation.x=-PI/2;scene.add(ground);
 for(const s of [-1,1])for(const t of [-1,1]){box(s*3.41,.035,t*20,.18,.075,33.2,0x859099);box(s*20,.035,t*3.41,33.2,.075,.18,0x859099);for(let j=0;j<9;j++){box(s*.105,.016,t*(7+j*3),.08,.018,2.3,0xe8af4d);box(t*(7+j*3),.016,s*.105,2.3,.018,.08,0xe8af4d)}}
 for(const s of [-1,1])for(let j=-4;j<=4;j++){box(j*.7,.017,s*4,.4,.021,1.68,0xc2cbca);box(s*4,.017,j*.7,1.68,.021,.4,0xc2cbca)}
 for(let x=5;x<=22;x+=2.78)box(x,.019,10,.07,.02,5,0xaab8bc);
 for(let i=0;i<590;i++){let x=rnd()*52-26,z=rnd()*34-15;if(Math.min(Math.abs(x),Math.abs(z))<2.9&&rnd()<.85)continue;box(x,.055,z,.07+rnd()*.11,.018,.096,pick([0xa05229,0xdc8229,0x834227,0xffbc50,0xae6432]),0,rnd()*6)}
 function building(x,z,w,d,floors,color,title,accent,church=false){const f=z+d/2,H=3.55+floors*2.8;block(x,z,w,d);shade(x,f-.2,w*1.75,4);batch='h'+houses.length;houses.push({key:batch,x,z,w,d,H,meshes:[]});
  box(x,H/2,z,w,H,d,color);box(x,.32,z,w+.14,.64,d+.14,metal);box(x,H,z,w+.38,.22,d+.38,cream);box(x,H+.13,z,w,.12,d,metal);
  for(const s of [-1,1]){box(x+s*w*.5,H+.27,z,.17,.32,d+.2,dark);box(x,H+.27,z+s*d*.5,w,.32,.18,dark);box(x+s*(w/2-.22),H/2,f,.27,H,.17,cream)}
  for(let i=0;i<155;i++){const yy=.45+rnd()*(H-.7);box(x+(rnd()-.5)*(w-.4),yy,f,.26+rnd()*.26,.12,.025,new T.Color(color).multiplyScalar(.65+rnd()*.69).getHex())}
  for(let i=0;i<2;i++){const a=x+(i-.5)*w*.54;box(a,H+.54,z,1.64,.76,1.45,0x849399);cyl(a,H+.95,z,.94,.08,.94,dark);for(let k=-2;k<=2;k++)box(a+k*.15,H+1,z,.04,.04,.84,metal);for(let k=0;k<5;k++)box(a,H+.31+k*.1,z+.74,1.3,.05,.035,dark)}
  const count=Math.floor(w/1.85);for(let i=0;i<count;i++)for(let j=0;j<floors;j++){const a=x+(i-(count-1)/2)*(w-.65)/count,y=4.93+j*2.8;box(a,y,f+.055,1.31,1.94,.16,dark);box(a,y,f+.15,1.09,1.63,.055,pick(['!#ffc177','!#ffd39a',0x324652,0x28415a]));box(a,y,f+.2,.058,1.71,.05,dark);box(a,y+.25,f+.195,1.13,.065,.05,dark);box(a,y-.96,f+.16,1.5,.14,.38,cream);box(a,y+.91,f+.15,1.47,.16,.29,cream)}
  for(let j=0;j<floors+1;j++)for(let i=-1;i<=1;i++){const a=x+w/2,y=1.94+j*2.8,b=z+i*1.93;box(a,y,b,.2,1.88,1.28,dark);box(a+.13,y,b,.05,1.6,1.07,pick(['!#ffc987',0x334758]));box(a+.16,y,b,.06,1.72,.065,dark);box(a+.12,y-.91,b,.36,.14,1.5,cream)}
  if(floors>0&&!church){const a=x-w*.24;for(let j=0;j<floors;j++){const y=4+j*2.8;box(a,y,f+.68,2.82,.1,1.14,dark);box(a,y+.76,f+1.2,2.86,.07,.067,dark);for(let k=-5;k<=5;k++)box(a+k*.254,y+.42,f+1.2,.045,.8,.05,dark);for(const s of [-1,1])box(a+1.06+s*.26,y+1.42,f+.89,.06,2.84,.06,dark);for(let k=0;k<9;k++)box(a+1.06,y+k*.32,f+.89,.56,.05,.06,dark)}}
  if(church){box(x,H+.5,z,3.1,4,3.2,color);part(taper(.02,.74,4),x,H+4,z,3.4,3.6,3.4,0x294f54,0,PI/4);box(x,H+6,z,.14,1.54,.14,'!#ffd589');box(x,H+6.26,z,.85,.14,.14,'!#ffd589');box(x,4.93,f+.25,.19,2,.12,'!#ffe4ab');box(x,5.23,f+.25,1.32,.18,.12,'!#ffe4ab')}
  box(x,1.67,f+.11,w-.76,2.99,.23,dark);for(const s of [-1,1]){const a=x+s*w*.26,ww=w*.45-.58;box(a,1.63,f+.25,ww,2.25,.06,'!#ffb665');for(let k=0;k<13;k++){const hh=.1+rnd()*.74;box(a+(rnd()-.5)*ww*.88,.54+hh/2,f+.29,.18,hh,.06,pick([rust,0x6c4735,0xb37339,0x583422]))}box(a,1.67,f+.34,.074,2.49,.12,dark);box(a,2.32,f+.34,ww,.085,.1,dark);box(a,.48,f+.34,ww+.15,.12,.28,cream);spot(a,.046,f+.86,ww*2,5.8,0xff8822,.62)}
  box(x,1.46,f+.24,1.32,2.75,.18,accent);box(x,1.84,f+.36,1.05,1.71,.066,'!#ffd89a');box(x+.43,1.2,f+.42,.05,.48,.08,cream);
  box(x,3.44,f+.24,w-.68,.98,.36,dark);sign(x,3.44,f+.431,w-.82,.86,title,'#'+accent.toString(16).padStart(6,'0'));
  const n=Math.ceil(w/.46);for(let i=0;i<n;i++){const a=x+(i-(n-1)/2)*(w-.58)/n,c=i%2?accent:(church?accent:cream);box(a,2.85,f+.85,(w-.55)/n,.09,1.66,c,.24);box(a,2.56,f+1.64,(w-.55)/n,.28,.1,c)}
  for(const s of [-1,1]){const a=x+s*(w/2-.62);box(a,2.1,f+.5,.2,.43,.24,'!#ffe598');spot(a,2.14,f+.62,1.62,1.62,0xff9038,.6,true)}
  batch='city';}
 building(-9.5,-10.6,8,7,2,0x994c3d,'RAIN CITY   DINER',0x9f3426);building(-18,-10.6,7.7,7,1,0x997963,'ST. ANNE   +   KITCHEN',0x325759,true);
 building(8.6,-10.6,7.5,7,1,0x587e89,'WASH  &  DRY',0x146579);building(17.1,-10.6,8.7,7,2,0x8a695b,'NIGHT   SHELTER',0x28526d);
 building(-26,-10.6,7.3,7,2,0x657a81,'ELM   APARTMENTS',0x283944);building(26,-10.6,7.8,7,1,0xa04b32,'MARKET',0x71622b);
 for(const s of [-1,1]){building(s*26,8,7,9,2,0x805344,'C E D A R',0x174041);for(let i=0;i<6;i++){const a=s*(5+i*5.5),h=7+rnd()*10;box(a,h/2,-22,5.4,h,8,pick([0x697886,0x526573,0x716568]));for(let y=2;y<h;y+=2.45)for(let k=-1;k<=1;k++)box(a+k*1.6,y,-17.96,.8,1.25,.1,rnd()>.78?'!#ffe4b0':dark)}}
 function lamp(x,z,dir=1){shade(x,z,1.6,1.6);cyl(x,2.26,z,.115,4.52,.115,dark);cyl(x,.38,z,.32,.75,.32,metal);box(x,4.48,z+dir*.5,.13,.14,1.14,metal);soft(x,4.43,z+dir,.63,.22,.88,dark);box(x,4.3,z+dir,.54,.11,.69,'!#ffedb7');spot(x,4.19,z+dir,3.6,3.6,0xffad53,.85,true);spot(x,.05,z+dir,6.3,6.3,0xffb24d,.6)}
 for(const x of [-20,-12.8,-3.8,4,13.8,21]){lamp(x,-3.87);lamp(x+.15,4,-1)}
 for(const [x,z] of [[-4,3.7],[4,-3.7]]){box(x,2.9,z,.16,5.8,.16,dark);box(x*.5,5.6,z,Math.abs(x)+.16,.15,.16,dark);for(const a of [x*.3,x*.77]){box(a,5,z,.48,1.27,.44,0xbd7724);for(let j=-1;j<=1;j++)cyl(a,4.98+j*.36,z+.24,.29,.13,.29,j===1?'!#ff4326':dark,PI/2)}sign(x,3.38,z+.14,2.1,.48,'E  PINE  ST','#186650','#ffffff')}
 function tree(x,z,h){shade(x,z,4.5,3.2);box(x,.068,z,1.35,.08,1.35,metal);cyl(x,h*.4,z,.29,h*.8,.29,0x423735);for(let j=0;j<5;j++){let a=j*2.4;const u=Math.cos(a),v=Math.sin(a);cyl(x+u*.38,h*.61,z+v*.38,.14,h*.45,.14,0x4e3932,v*.55,0,-u*.55);for(let k=0;k<5;k++)orb(x+u*(.4+rnd()),h*.95+rnd()*1.5-.79,z+v*(.5+rnd()),1.18+rnd(),1.25+rnd(),1.24+rnd(),pick([0x914324,0xc35825,0xe8852a,0xffb83c,0x9e5120]),0,rnd()*2)}}
 for(const [x,z] of [[-21,-4.7],[-14.1,-5.2],[12.56,-4.85],[21.2,-4.6],[-20,7],[-13,5.2],[20,5.5],[4.6,13],[-5,12]])tree(x,z,3.5+rnd()*1.2);
 function car(x,z,col,along=false,van=false){block(x,z,along?4.4:1.99,along?2:4.42);shade(x,z,along?6:3.6,along?3.6:6.1);function piece(a,b,c,w,h,d,m,fn=box){fn(x+(along?c:a),b,z+(along?-a:c),along?d:w,h,along?w:d,m)}
  piece(0,.65,0,1.98,.79,4.42,col,soft);piece(0,.34,0,2,.18,4.26,dark);piece(0,1.2,-.24,1.76,van?1.46:.8,van?3.67:2.65,0x233a4a,soft);piece(0,van?1.98:1.62,-.26,1.79,.13,van?3.71:2.43,col,soft);if(van)piece(0,1.44,-.75,1.83,1.04,2.72,col);
  for(const s of [-1,1]){piece(s*.86,1.25,-.4,.1,.7,.12,col);piece(s*1.04,1.12,.81,.23,.2,.23,col);piece(0,.43,s*2.23,1.97,.17,.11,metal);piece(0,.6,s*2.24,.58,.19,.03,cream);piece(s*.66,.81,2.21,.48,.24,.06,'!#fff2c2');piece(s*.68,.8,-2.21,.42,.24,.06,'!#ff4231');for(const t of [-1,1]){const a=x+(along?t*1.42:s*.95),b=z+(along?s*.95:t*1.42);cyl(a,.37,b,.74,.27,.74,0x111721,along?PI/2:0,0,along?0:PI/2);cyl(a,.37,b,.42,.29,.42,0x8b9095,along?PI/2:0,0,along?0:PI/2)}}}
 car(-16,-2.45,0x386a75,true);car(9,-2.42,0xd98632,true);car(-8,2.31,0x854538,true);car(6.4,10,0xe3dbcf,false,true);car(12,10,0x23646d);car(17.5,10,0xa94d36);car(20.25,10,0x6f8491,false,true);
 function parcels(x,z){for(let i=0;i<6;i++){const a=x+(i%3-1)*.6,y=i>2?.65:.23,b=z+rnd()*.31;box(a,y,b,.55,.45,.56,pick([0x9b653c,0xc69153,0xb58957]));box(a,y+.23,b,.11,.02,.55,cream);box(a,y,b+.29,.23,.13,.012,cream)}shade(x,z,3,2)}
 parcels(-5,-6.58);parcels(-11.8,9);parcels(14,-6.3);
 for(const [x,z] of [[-6.2,-6.43],[-20.6,5.35],[4.5,-6.2],[15,6.4]]){block(x,z,1.56,.89);soft(x,.64,z,1.61,1.19,.97,0x27605a);box(x,1.28,z,1.73,.16,1.07,dark);box(x,.78,z+.5,.54,.32,.03,cream);for(let i=0;i<4;i++)orb(x+rnd()*1.3,.31,z+.82,.68,.72,.68,dark);shade(x,z,3,2.5)}
 for(const x of [-10,5.2,18]){cyl(x,.46,-3.88,.37,.77,.37,0xd53b22);orb(x,.86,-3.88,.45,.32,.45,0xe24726);cyl(x,.58,-3.88,.24,.63,.24,0xa62919,0,0,PI/2)}
 // Bus stop with a bench and a posted timetable.
 for(const x of [6,10])for(const z of [4.3,5.8])box(x,1.33,z,.08,2.66,.08,metal);box(8,2.68,5.05,4.5,.18,1.95,teal);box(8,.5,5.61,3.3,.13,.46,rust);box(8,.92,5.78,3.3,.4,.08,rust);box(9.5,1.46,5.83,.77,1.82,.13,'!#a5deeb');sign(9.5,1.56,5.91,.68,.64,'49','#114b60','#fff');sign(8,2.72,6.04,3,.4,'METRO    /    49');shade(8,5,6,3);
 // Viaduct and low ground. The deck cuts away as the player walks underneath.
 batch='bridge';houses.push({key:batch,x:0,z:18,w:72,d:6,H:5.6,meshes:[]});box(0,5.28,18,76,.65,6.34,0x526574);for(let s of [-1,1]){box(0,5.8,18+s*3,76,.64,.28,0x869197);box(0,4.84,18+s*2.7,76,.48,.28,dark)}for(let x=-35;x<37;x+=4)box(x,5.63,18,2,.02,.12,cream);batch='city';
 for(let x=-23;x<29;x+=8){block(x,18,1.15,2);box(x,2.33,18,1.15,4.66,2,0x687984);box(x,4.62,18,1.56,.72,5.6,0x788b94);shade(x,18,7,7);spot(x-1,3.9,16,2.6,2.6,0xffaa52,.63,true);spot(x-1,.06,16,5,5,0xf88c3c,.46)}
 for(let i=0;i<6;i++){const x=-18+(i%3)*4.42,z=8.46+Math.floor(i/3)*3.98,c=pick([0x287998,0x2c60a1,0x987344,0x58735a]);block(x,z,3,2.7);shade(x,z,5,5);for(const s of [-1,1]){box(x+s*.77,.86,z,2.31,.09,3.2,c,0,0,-s*.82);box(x+s*1.05,.55,z+1.61,1.16,.08,.12,cream,0,0,-s*.82)}part(taper(0,.59,3),x,.78,z,3.15,1.56,3.24,dark);box(x,.081,z,3.55,.12,3.53,0x224366);cyl(x,.32,z+1.44,.51,1.64,.51,0x8799a1,0,0,PI/2)}
 for(const x of [-16,-8])cyl(x,1.46,10.4,.08,2.92,.08,metal);box(-12,2.78,10.4,8,.04,.04,dark);for(let i=0;i<15;i++)orb(-15.7+i*.53,2.68,10.4,.14,.21,.14,'!#ffdf86');
 function cart(x,z){shade(x,z,2.7,1.5);for(const s of [-1,1]){for(const t of [-1,1])cyl(x+s*.51,.15,z+t*.29,.24,.1,.24,dark,PI/2);for(let j=0;j<4;j++)box(x,.53+j*.15,z+s*.37,1.28,.034,.04,0xa9bac0);for(let j=0;j<8;j++)box(x-.63+j*.18,.73,z+s*.37,.035,.61,.04,0xa9bac0)}box(x-.64,1.1,z,.08,.09,.9,rust);orb(x,.75,z,.84,.88,.82,dark);box(x+.25,1.06,z,.58,.58,.46,0x996949)}cart(-7.45,-4.75);cart(-7.2,8.8);cart(-4.2,16.8);
 for(const [x,z] of [[-8,-6.37],[-17,-6.3],[10,-6.4],[-13,-6.4]]){for(let i=0;i<8;i++)orb(x+Math.sin(i*PI/4)*.18,.32,z+Math.cos(i*PI/4)*.18,.4,.59,.38,0xf17c19);cyl(x,.65,z,.1,.18,.1,0x49582e);for(const s of [-1,1])box(x+s*.125,.39,z+.35,.09,.09,.05,'!#fff199',0,0,PI/4);box(x,.23,z+.37,.25,.05,.04,dark)}
 // Cardboard beds, a makeshift windbreak, bags and rolled sleeping pads under the spans.
 for(const [x,z] of [[-5.76,16.94],[3.42,17.39],[-12.5,17.25]]){
  shade(x,z,5,5);box(x,.056,z,2.8,.07,2.02,0x8f623e,0,.06);box(x,.098,z,2.34,.064,1.24,0xc4945a,0,-.06);
  soft(x-.27,.209,z,1.78,.22,.87,0x596f69);soft(x+.79,.24,z,.49,.23,.77,0xb4b2a4);
  for(let i=0;i<7;i++)soft(x-.97+i*.23,.32,z,.27,.084,.882,0x526466);
  box(x,.69,z-.99,3.35,1.57,.08,0x315784,-.27);box(x,1.54,z-1.22,3.55,.08,.08,0x85969f);
  for(const s of [-1,1])cyl(x+s*1.5,.82,z-1.24,.066,1.64,.066,metal);
  for(let i=0;i<3;i++)orb(x+1.32,.3,z+i*.38-.47,.57,.68,.49,0x233546);
 }
 // Retain the underside beams to make the cutaway legible.
 for(let x=-23;x<=25;x+=8){box(x,1.15,18,1.18,.25,2.05,0xc7a963);box(x,.92,18,1.19,.12,2.06,0x282d36);box(x,3.9,16.91,.61,.23,.18,'!#ffe3a4');sign(x,2.53,16.976,.84,.94,'I-5','#284f6a','#d9e8ef')}
 flush();
 function person(coat,hat,umbrella=false,hero=false){const root=actor=new T.Group();(hero?foreground:scene).add(root);const legs=[],arms=[];const skin=pick([0xe9ad79,0xbd8056,0xffc68d]);
  for(const s of [-1,1]){const leg=new T.Group();leg.position.set(.137*s,.84,0);root.add(leg);actor=leg;soft(0,-.34,0,.228,.71,.26,0x253448);soft(0,-.707,.063,.248,.21,.4,0x161e24);legs.push(leg);const arm=actor=new T.Group();root.add(arm);arm.position.set(.327*s,1.33,0);soft(0,-.23,0,.178,.55,.245,coat);soft(0,-.545,.01,.157,.2,.187,dark);arms.push(arm)}
  actor=root;soft(0,1.095,0,.615,.74,.41,coat);box(0,1.09,.207,.03,.65,.02,dark);soft(0,1.6,.045,.422,.44,.4,skin);soft(0,1.62,-.074,.46,.43,.33,0x452d26);soft(0,1.74,.015,.496,.25,.49,hat);soft(0,1.675,.02,.515,.088,.5,hat);soft(0,1.44,.04,.55,.133,.481,hero?0x943921:dark);for(const s of [-1,1])box(.102*s,1.59,.25,.042,.05,.014,dark);
  if(hero){soft(0,1.11,-.277,.524,.662,.31,0x254150);soft(0,1.03,-.45,.435,.29,.105,0x31586a);box(0,1.22,-.447,.164,.087,.03,cream);for(const s of [-1,1])soft(s*.217,1.26,.209,.063,.46,.08,0x433122);cyl(0,.804,-.393,.21,.66,.21,0x985032,0,0,PI/2)}
  if(umbrella){arms[1].rotation.x=-1.2;cyl(.29,1.88,.37,.032,1.66,.032,dark);part(taper(.06,.52,10),.13,2.356,.14,1.91,.46,1.91,hat);orb(.13,2.591,.14,.134,.145,.134,dark)}
  const shadow=new T.Mesh(sheet,glowM['0,0.83']);shadow.scale.set(1.7,1.4,1);shadow.rotation.x=-PI/2;shadow.position.y=.063;root.add(shadow);actor=null;
  return (x,z,a,walk)=>{root.position.set(x,.035,z);root.rotation.y=a;legs[0].rotation.x=Math.sin(walk)*.59;legs[1].rotation.x=-legs[0].rotation.x;arms[0].rotation.x=-legs[0].rotation.x;if(!umbrella)arms[1].rotation.x=legs[0].rotation.x;root.position.y+=Math.abs(Math.sin(walk))*.055}}
 const foreground=new T.Scene();foreground.add(new T.HemisphereLight(0xf3f6ff,0xa1b7ce,1.85));const keyLight=new T.DirectionalLight(0xffe5b7,1.65);keyLight.position.set(2,8,3);foreground.add(keyLight);
 const hero=person(0xffac20,0xffbf38,false,true),ped=[];for(let i=0;i<10;i++){const p=person(pick([0x864733,0x456977,0x443c56,0x384c42]),pick([0xb63626,0x338593,0x34445c,0x9e4558]),i<7);ped.push(p)}
 const ring=new T.Mesh(new T.RingGeometry(.64,.695,48),new T.MeshBasicMaterial({color:0xffd06f,side:T.DoubleSide}));ring.rotation.x=-PI/2;scene.add(ring);
 const rainGeo=new T.BufferGeometry(),drops=new Float32Array(6*1900),dropSeed=Float32Array.from(drops,()=>rnd());rainGeo.setAttribute('position',new T.BufferAttribute(drops,3));const lines=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xcfeaff,transparent:true,opacity:.32,depthWrite:false}));lines.frustumCulled=false;scene.add(lines);
 const waterMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform float time;varying vec2 vUv;
 void main(){float n=sin(vUv.x*92.+sin(vUv.y*19.+time*.8)*3.2+time*1.1);float foam=smoothstep(.72,.98,n*.5+.5);float n2=sin(vUv.x*33.-vUv.y*42.+time*.55);vec3 col=mix(vec3(.075,.28,.43),vec3(.30,.58,.69),n2*.5+.5);col=mix(col,vec3(.86,.96,.98),foam*.7);float edge=smoothstep(0.,.035,vUv.x)*smoothstep(0.,.035,1.-vUv.x)*smoothstep(0.,.025,vUv.y)*smoothstep(0.,.025,1.-vUv.y);gl_FragColor=vec4(col,(.48+foam*.22)*edge);
  #include <colorspace_fragment>
}`});
 const water=new T.Mesh(new T.PlaneGeometry(68,6.1),waterMat);water.rotation.x=-PI/2;water.position.set(0,.109,18);scene.add(water);
 let view=16.6,aspect,walk=0,angle=1.06,lastReflection=-1,floodWater=0;
 function resize(factor=1){aspect=innerWidth/innerHeight;view=clamp(view*factor,10,33);const h=Math.max(view,view*.86/aspect);Object.assign(camera,{left:-h*aspect/2,right:h*aspect/2,top:h/2,bottom:-h/2});camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight,false);reflection.setSize(Math.min(1100,Math.ceil(innerWidth*.65)),Math.min(900,Math.ceil(innerHeight*.65)));lastReflection=-1}
 resize();const at=new V(),v=new V();
 function render(s,env,t,dt,dx,dz){const {light,rain,flood}=env;sky.intensity=1.85*light+.22;sun.intensity=light*1.46;scene.background.setRGB(.23*light,.365*light,.51*light);scene.fog.color.copy(scene.background);const fw=flood===true?1:Math.max(0,Math.min(1,+flood||0));water.visible=fw>.002;floodWater+=(fw-floodWater)*Math.min(1,dt*1.7);const wz=20.4-floodWater*7.4;water.position.z=Math.min(24,wz+3.05);water.scale.y=Math.max(.01,floodWater);waterMat.uniforms.time.value=t;
  for(const p of props.values()){if(!p.root.visible||!p.ring)continue;const pulse=1+Math.sin(t*3.1+p.phase)*.07;p.ring.scale.setScalar(pulse);p.halo.scale.setScalar(pulse);p.root.position.y=.03+(fw>.05?Math.sin(t*2.1+p.phase)*.055*floodWater:0)}
  if(dx||dz){angle=Math.atan2(dx,dz);walk+=dt*10}else walk=0;hero(s.x,s.z,angle,walk);ring.position.set(s.x,.135,s.z);
  ped.forEach((p,i)=>{const phase=(t*(i%2?.95:1.22)+i*9.21)%72;const x=(phase<36?phase:72-phase)-18;if(i<6)p(x,-4.23-(i%3)*.56,phase<36?PI/2:-PI/2,t*6+i);else if(i<8)p(x,3.67+(i%2)*.44,phase<36?PI/2:-PI/2,t*6);else if(i===8)p(-17.18,-5.99,1,0);else p(-8,9.82,2,0)});
  at.set(s.x,1.08,s.z);camera.position.copy(at).add(v.set(si*39,32,co*39));camera.lookAt(at);camera.updateMatrixWorld();
  for(const h of houses){const distance=(h.z-s.z)*co+(h.x-s.x)*si,side=Math.abs((h.x-s.x)*co-(h.z-s.z)*si);const hidden=h.key==='bridge'?s.z>4.8:distance>0&&distance<h.H*1.32+4&&side<(h.w*co+h.d*si)/2+.22;for(const o of h.meshes)o.visible=!hidden}
  const count=Math.floor(1900*rain);for(let i=0;i<count*6;i+=6){const y=(dropSeed[i+1]*18+18-(t*15)%18)%18;const x=at.x+(dropSeed[i]-.5)*46+y*.16,z=at.z+(dropSeed[i+2]-.5)*46;drops[i]=x;drops[i+1]=y;drops[i+2]=z;drops[i+3]=x-.076;drops[i+4]=y-.46;drops[i+5]=z+.036}rainGeo.setDrawRange(0,count*2);rainGeo.attributes.position.needsUpdate=true;
  const u=floorMat.uniforms;u.light.value=light;u.rain.value=rain;u.time.value=t;
  if(lastReflection<0||t-lastReflection>.08||dx||dz){lastReflection=t;mirror.copy(camera);mirror.position.y*=-1;mirror.lookAt(s.x,-1.08,s.z);mirror.updateMatrixWorld();u.vp.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);ground.visible=lines.visible=false;renderer.setRenderTarget(reflection);renderer.render(scene,mirror);renderer.setRenderTarget(null);ground.visible=lines.visible=true}
  renderer.render(scene,camera);renderer.autoClear=false;renderer.clearDepth();renderer.render(foreground,camera);renderer.autoClear=true}
 function project(x,z,y=0){v.set(x,y,z).project(camera);return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]}
 function unproject(x,y){v.set(x/innerWidth*2-1,1-y/innerHeight*2,0).unproject(camera);return [v.x-v.y*si*39/32,v.z-v.y*co*39/32]}
 const clear=(x,z)=>x>=-21.9&&x<=21.9&&z>=-12.8&&z<=20.3&&!obstacles.some(([l,b,r,t])=>x>l&&x<r&&z>b&&z<t);
 // Collectible props. White wrapped "Gundams" with a toy head, and real sleepers who sit up.
 const props=new Map();
 const propMat=(color,emissive=0,opacity=1)=>new T.MeshStandardMaterial({color,roughness:.62,flatShading:true,emissive,emissiveIntensity:emissive?.55:0,transparent:opacity<1,opacity});
 const pm={white:propMat(0xf5f2df),tape:propMat(0x3d9ca1),blue:propMat(0x285b9b),yellow:propMat(0xffc83d,0x8b5700),red:propMat(0xcc4534),dark:propMat(0x263645),green:propMat(0x56785f),orange:propMat(0xf29b3a),skin:propMat(0xc38a5b),beard:propMat(0x594236),black:propMat(0x172129),ring:new T.MeshBasicMaterial({color:0xffd268,transparent:true,opacity:.92,side:T.DoubleSide}),halo:new T.MeshBasicMaterial({color:0xffbb43,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false})};
 function pp(parent,g,x,y,z,w,h,d,m,rx=0,ry=0,rz=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);parent.add(o);return o}
 function makeProp(id,type){
  const root=new T.Group();root.visible=false;scene.add(root);const p={root,type,phase:Math.abs([...id].reduce((a,c)=>a+c.charCodeAt(0),0))*0.13};props.set(id,p);
  const ring=new T.Mesh(new T.RingGeometry(.86,.94,40),pm.ring);ring.rotation.x=-PI/2;ring.position.y=.065;root.add(ring);const halo=new T.Mesh(new T.CircleGeometry(1.12,32),pm.halo);halo.rotation.x=-PI/2;halo.position.y=.058;root.add(halo);p.ring=ring;p.halo=halo;
  if(type==='sleeper'){
   const lie=new T.Group();root.add(lie);p.lie=lie;
   pp(lie,round,0,.21,0,1.92,.42,.84,pm.green,0,0,.05);pp(lie,round,-.42,.42,0,.82,.1,.83,pm.tape);pp(lie,round,.55,.37,0,.43,.39,.39,pm.skin);pp(lie,round,.55,.52,-.07,.49,.26,.46,pm.orange);pp(lie,round,.29,.44,-.28,.1,.09,.06,pm.beard);pp(lie,round,.74,.46,.2,.08,.24,.14,pm.green,0,0,-.5);
   const sit=new T.Group();sit.visible=false;root.add(sit);p.sit=sit;
   pp(sit,round,0,.25,0,.64,.5,.46,pm.green);pp(sit,round,0,.69,0,.48,.76,.4,pm.green);pp(sit,round,-.34,.62,.08,.18,.62,.22,pm.green,0,0,.38);pp(sit,round,.34,.62,.08,.18,.62,.22,pm.green,0,0,-.38);pp(sit,round,0,1.2,.03,.44,.44,.42,pm.skin);pp(sit,round,0,1.36,-.04,.5,.28,.46,pm.orange);pp(sit,round,-.1,1.19,.24,.065,.08,.035,pm.black);pp(sit,round,.1,1.19,.24,.065,.08,.035,pm.black);pp(sit,round,0,1.06,.2,.25,.13,.11,pm.beard);pp(sit,round,0,.92,.02,.51,.14,.45,pm.orange);
  }else{
   const body=new T.Group();root.add(body);p.body=body;
   pp(body,round,0,.28,0,1.92,.46,.84,pm.white);pp(body,round,-.53,.28,0,.15,.5,.88,pm.tape);pp(body,round,.44,.28,0,.15,.5,.88,pm.tape);pp(body,round,-.74,.53,.08,.34,.09,.67,pm.blue);
   const head=new T.Group();head.position.set(.93,.5,0);head.rotation.y=.48;body.add(head);
   pp(head,ball,0,.06,0,.52,.46,.48,pm.white);pp(head,round,.1,.01,.19,.3,.24,.17,pm.blue);pp(head,cube,.2,.09,.039,.045,.26,.14,pm.dark);pp(head,round,.13,-.105,.15,.15,.08,.12,pm.red);
   pp(head,cube,.11,.245,.27,.1,.055,.6,pm.yellow,0,0,.32);pp(head,cube,.11,.245,.27,.1,.055,.6,pm.yellow,0,0,-.32);pp(head,round,-.06,.3,0,.34,.22,.36,pm.blue);
  }
  return root;
 }
 function setProp(id,st={}){
  let p=props.get(id);if(!p){makeProp(id,st.type||'sleeper');p=props.get(id)}
  if(st.x!==undefined)p.root.position.x=st.x;if(st.z!==undefined)p.root.position.z=st.z;
  if(st.angle!==undefined)p.root.rotation.y=st.angle;
  if(st.visible!==undefined)p.root.visible=st.visible;
  if(st.state==='wake'&&p.sit){p.lie.visible=false;p.sit.visible=true;}else if(st.state==='sleep'&&p.sit){p.lie.visible=true;p.sit.visible=false;}
  if(st.ring!==undefined){p.ring.visible=st.ring;p.halo.visible=st.ring;}
  return p.root;
 }
 const clearProp=id=>{const p=props.get(id);if(p){scene.remove(p.root);props.delete(id)}};
 return {render,resize,project,unproject,clear,setProp,clearProp};
}
