// 西雅图收高达模拟器 — first playable prototype. Stylized fiction; all "Gundams" are wrapped toys.
import {build,axes} from './world.mjs';
const $=id=>document.getElementById(id),mobile=()=>innerWidth<810;
const w=build($('street'));
let seed=1,time=0,last=performance.now(),soundOn=true,audio=null,lastW=innerWidth,lastH=innerHeight;
const keys=new Set();
const PACKS=[
 {id:'g1',type:'real',name:'无主高达',x:-5.0,z:-.55,price:88},
 {id:'g2',type:'real',name:'无主高达',x:-.5,z:1.15,price:68},
 {id:'g3',type:'real',name:'无主高达',x:2.0,z:-.85,price:98},
 {id:'g4',type:'real',name:'无主高达',x:4.9,z:.75,price:118},
 {id:'g5',type:'real',name:'无主高达',x:-8.3,z:-.2,price:86},
 {id:'g6',type:'real',name:'无主高达',x:8.6,z:.1,price:108},
 {id:'g7',type:'real',name:'无主高达',x:11.9,z:-.65,price:128},
 {id:'g8',type:'real',name:'无主高达',x:-11.5,z:.9,price:100},
 {id:'g9',type:'real',name:'无主高达',x:15.2,z:.5,price:138},
 {id:'g10',type:'real',name:'无主高达',x:18.6,z:-.3,price:158},
 {id:'s1',type:'sleeper',name:'无主高达',x:-3.2,z:1.5,price:88},
 {id:'s2',type:'sleeper',name:'无主高达',x:6.4,z:-1.45,price:112},
 {id:'s3',type:'sleeper',name:'无主高达',x:-14.7,z:.2,price:96},
 {id:'s4',type:'sleeper',name:'无主高达',x:13.4,z:1.45,price:122},
 {id:'s5',type:'sleeper',name:'无主高达',x:-19.9,z:.4,price:106},
];
const TARGET=10,LIMIT=90;
let s,labels=new Map(),target=null,path=[],endAt=0,comboUntil=0,toastTimer=0,pausedMode='pause';
function fresh(){return {phase:'playing',x:-1.8,z:.2,count:0,cash:0,timeLeft:LIMIT,streak:0,maxStreak:0,sleepers:0,tide:false,claimed:new Set(),items:new Map(),startedAt:time,startTime:time}}
function setupWorld(){
 for(const p of PACKS)w.clearProp(p.id);
 for(const p of PACKS)w.setProp(p.id,{type:p.type,x:p.x,z:p.z,angle:p.type==='real'?(p.x*.37):(p.x*.19),visible:true,state:'sleep',ring:true});
 for(const b of labels.values())b.remove();labels.clear();
 for(const p of PACKS){const b=document.createElement('button');b.id='pkg-'+p.id;b.className='pkg';b.type='button';b.innerHTML=`${p.name} · <span></span>`;b.onclick=e=>{e.stopPropagation();go(p)};$('labels').append(b);labels.set(p.id,b)}
}
function reset(){s=fresh();target=null;path=[];keys.clear();endAt=0;comboUntil=0;$('modal').hidden=true;$('hook').hidden=false;$('toast').className='';$('combo').className='';$('tide').className='';$('floaters').innerHTML='';$('guide').innerHTML='点黄色包裹，自动去收　·　也可 <kbd>WASD</kbd> 走过去';setupWorld()}
function ac(){if(!soundOn)return null;try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();return audio}catch{return null}}
function blip(freq=520,duration=.12,type='triangle',gain=.045,delay=0){const a=ac();if(!a)return;const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(freq,a.currentTime+delay);g.gain.setValueAtTime(.0001,a.currentTime+delay);g.gain.exponentialRampToValueAtTime(gain,a.currentTime+delay+.012);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+delay+duration);o.connect(g).connect(a.destination);o.start(a.currentTime+delay);o.stop(a.currentTime+delay+duration+.03)}
function cashSound(n=2){for(let i=0;i<n;i++){blip(660+i*220,.14,'triangle',.055,i*.07);blip(1320+i*330,.11,'sine',.02,i*.07)}}
function sleeperSound(){blip(170,.22,'sawtooth',.06);blip(115,.34,'square',.035,.17)}
function winSound(){[523,659,784,1047].forEach((f,i)=>blip(f,.28,'triangle',.06,i*.11))}
function floatText(text,x,y,color='#fff18b'){const d=document.createElement('div');d.className='float';d.textContent=text;d.style.left=x+'px';d.style.top=y+'px';if(color)d.style.color=color;d.addEventListener('animationend',()=>d.remove());$('floaters').append(d)}
function pulse(ms,cls=''){const t=$('toast');t.innerHTML=ms;t.className='';void t.offsetWidth;t.className=cls+' show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.className=cls},3600)}
function showCombo(){const el=$('combo');el.textContent=`连收 ×${s.streak}`;el.className='';void el.offsetWidth;el.className='on';comboUntil=time+2.0}
function tideOn(){s.tide=true;w.resize();$('tide').className='on';pulse('涨潮了！','海景高达上线 · 从这一单开始，价格 <b>×2</b>','tide');blip(330,.24,'sine',.07);blip(495,.3,'sine',.07,.13);$('guide').innerHTML='涨潮加价中 · 黄色包裹的 <b style="color:#ffdf65">$</b> 已翻倍'}
function payoutFor(p){const n=s.count+(s.claimed.has(p.id)?0:1);return p.price*(s.tide||n>=5?2:1)}
function go(p){if(s.phase!=='playing'||s.claimed.has(p.id))return;ac();target=p;path=walkway(p.x,p.z);if(!path.length)path=[{x:p.x,z:p.z}];for(const [id,b] of labels)b.classList.toggle('target',id===p.id)}
function walkway(x,z){const unit=.37,at=(i,j)=>({x:s.x+i*unit,z:s.z+j*unit});let q=[{i:0,j:0}],seen=new Set(['0,0']),best,closest=Infinity;
 for(let k=0;k<q.length;k++){const n=q[k],p=at(n.i,n.j),d=Math.hypot(p.x-x,p.z-z);if(d<closest){best=n;closest=d;if(d<.3)break}
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const i=n.i+a,j=n.j+b,key=i+','+j;if(seen.has(key))continue;const m=at(i,j);if(!w.clear(m.x,m.z))continue;seen.add(key);q.push({i,j,prev:n})}}
 let out=[];while(best?.prev){out.push(at(best.i,best.j));best=best.prev}if(!best)return [];return out.reverse()}
function claim(p){
 if(p.type==='real'){
  const pay=payoutFor(p);s.claimed.add(p.id);s.count++;s.streak++;s.maxStreak=Math.max(s.maxStreak,s.streak);s.cash+=pay;
  w.setProp(p.id,{visible:false});labels.get(p.id).hidden=true;target=null;path=[];
  const [sx,sy]=w.project(p.x,p.z,1.5);floatText(`+$${pay}`,sx,sy);
  $('wash').classList.remove('flash');void $('wash').offsetWidth;$('wash').classList.add('flash');
  cashSound(Math.min(4,1+Math.floor(s.streak/2)));if(s.streak>=2)showCombo();if(s.count===4&&!s.tide)tideOn();
  if(s.count>=TARGET){s.phase='finishing';endAt=time+.72;target=null;path=[]}
 }else{
  s.claimed.add(p.id);s.sleepers++;s.streak=0;showComboOff();s.timeLeft=Math.max(0,s.timeLeft-5);
  w.setProp(p.id,{state:'wake',ring:false});labels.get(p.id).hidden=true;target=null;path=[];const [sx,sy]=w.project(p.x,p.z,2.0);floatText('活的！',sx,sy,'#fff1af');sleeperSound();pulse('活的！','大哥只是在这儿睡一觉　·　倒扣 <b>5 秒</b>','wake');
  if(s.timeLeft<=0)end('time');
 }
 $('hook').hidden=true;
}
function showComboOff(){const el=$('combo');el.className='';comboUntil=0}
function end(reason){if(['over','paused','finishing'].includes(s.phase)&&reason!=='finishing'){}if(reason==='time'&&s.phase==='over')return;if(s.phase==='over')return;s.phase='over';keys.clear();showComboOff();pausedMode=reason;if(reason==='win')winSound();$('modal').hidden=false;renderPanel()}
function durationUsed(){return Math.min(LIMIT,Math.max(0,LIMIT-s.timeLeft)).toFixed(1)}
function renderPanel(){
 const el=$('panel'),used=durationUsed();
 if(pausedMode==='win'){el.innerHTML=`<div class="eyebrow">SEATTLE · 今日战绩 / 提前下班</div><h2>这条街，被你收干净了。</h2><div class="bigscore"><strong>$${s.cash}</strong><span>今日营收</span></div><div class="facts"><div class="fact"><small>收满的高达</small><b>${s.count} / ${TARGET} 个</b></div><div class="fact"><small>用时</small><b>${used} 秒</b></div><div class="fact"><small>最高连收</small><b>×${s.maxStreak} 单</b></div><div class="fact"><small>误收的睡汉</small><b>${s.sleepers} 位</b></div></div><p>${s.tide?'涨潮也拦不住你。':'全程风平浪静，手速够快。'}${s.sleepers?'那几个被吵醒的大哥，已经在找你了。':'一个真人都没收到，专业。'}</p><button id="again">再收一车</button><p class="fine">虚构街头恶搞游戏。“高达”指裹着玩具的白色包裹，所有睡汉都是虚构造型，不是真人。本页不收款、不提供现实服务。若在现实里遇到露宿者，请勿为玩梗去打扰。</p>`}
 else if(pausedMode==='time'){el.innerHTML=`<div class="eyebrow">SEATTLE · 下班铃响了 / 未完成</div><h2>收不完，根本收不完。</h2><div class="bigscore"><strong>$${s.cash}</strong><span>今日营收 · ${s.count}/${TARGET} 个</span></div><div class="facts"><div class="fact"><small>最高连收</small><b>×${s.maxStreak} 单</b></div><div class="fact"><small>吵醒的睡汉</small><b>${s.sleepers} 位</b></div><div class="fact"><small>剩余时间</small><b>0.0 秒</b></div><div class="fact"><small>离下班最近的一次</small><b>${TARGET-s.count} 个</b></div></div><p>黄色包裹不全是高达，下次绕开路边那几个鼓鼓的睡袋。手快，但眼也要快。</p><button id="again">再收一车</button><p class="fine">本局只有 90 秒。收满 10 个真高达提前下班；收满 4 个后会涨潮，价格翻倍。误收睡汉会倒扣 5 秒。</p>`}
 else{el.innerHTML=`<div class="eyebrow">PAUSED · 海风都停了</div><h2>先歇一会儿？</h2><p>先把游戏暂停了，别让高达跑咯。</p><div class="facts"><div class="fact"><small>今日营收</small><b>$${s.cash}</b></div><div class="fact"><small>已收高达</small><b>${s.count} / ${TARGET}</b></div><div class="fact"><small>剩余时间</small><b>${s.timeLeft.toFixed(1)} 秒</b></div><div class="fact"><small>涨潮加价</small><b>${s.tide?'已触发 ×2':'还没涨'}</b></div></div><div class="rules"><b>怎么收：</b>点黄色包裹，角色会自动走过去收货；也可以 WASD / 方向键移动。<br><b>注意：</b>路边有些“包裹”其实是睡觉的人，走到旁边会坐起来。误收扣 5 秒、无收入、连收清零。<br><b>涨潮：</b>收满 4 个后街道涨水，后面的价格全部翻倍。</div><button id="again">重新来一局</button><button id="resume" class="ghost">继续收高达</button><p class="fine">虚构街头恶搞游戏 · 试玩初版　/　“高达”是玩具包裹，睡汉是虚构造型。现实中请勿打扰露宿者。</p>`}
 $('panel').querySelector('#again').onclick=()=>reset();const rs=$('panel').querySelector('#resume');if(rs)rs.onclick=resumePanel;if(pausedMode==='win'||pausedMode==='time'){const again=$('again');again.focus({preventScroll:true})}
}
function resumePanel(){if(s.phase!=='paused')return;$('modal').hidden=true;s.phase='playing';last=performance.now();keys.clear();$('street').focus?.()}
function pauseGame(){if(s.phase!=='playing')return;s.phase='paused';keys.clear();target=null;path=[];pausedMode='pause';$('modal').hidden=false;renderPanel()}
$('pause').onclick=()=>{if(s.phase==='playing')pauseGame();else if(s.phase==='paused')resumePanel();else if(s.phase==='over')reset()};
$('sound').onclick=()=>{soundOn=!soundOn;$('sound').textContent=soundOn?'♪ 声音：开':'♪ 声音：关';if(soundOn)blip(660,.09,'triangle',.04)};
$('modal').onclick=e=>{if(e.target===$('modal')&&s.phase==='paused')resumePanel()};
function startClickSound(){ac()}
document.addEventListener('pointerdown',startClickSound,{passive:true});
addEventListener('resize',()=>w.resize());
addEventListener('keydown',e=>{if(e.ctrlKey||e.altKey||e.metaKey)return;const k=e.code;if(k==='Escape'){if(s.phase==='playing')pauseGame();else if(s.phase==='paused')resumePanel();return}if(s.phase!=='playing')return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){e.preventDefault();keys.add(k);target=null;path=[];for(const [,b] of labels)b.classList.remove('target')}});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
function updateHud(){
 $('cash').textContent='$'+s.cash; $('count').textContent=s.count; $('timer').textContent=`00:${String(Math.max(0,Math.ceil(s.timeLeft))).padStart(2,'0')}`;
 $('timer').parentElement.classList.toggle('urgent',s.timeLeft<=10);
 if(time>comboUntil&&comboUntil){$('combo').className='';comboUntil=0}
 const safeTop=mobile()?124:136,inset=mobile()?44:58,top=safeTop+34,bottom=innerHeight-94;
 const edges={left:[],right:[]};
 for(const p of PACKS){const b=labels.get(p.id);if(!b||s.claimed.has(p.id)){if(b)b.hidden=true;continue}
  const [sx,sy]=w.project(p.x,p.z,1.8);
  let x=sx,y=sy,side='';
  if(sx<inset){side='left';edges.left.push({p,sy})}
  else if(sx>innerWidth-inset){side='right';edges.right.push({p,sy})}
  y=Math.max(top,Math.min(bottom,y));
  b.hidden=false;b.style.left=x+'px';b.style.top=y+'px';b.classList.toggle('edge',!!side);b.classList.toggle('edge-left',side==='left');b.classList.toggle('edge-right',side==='right');
  b.title=side?(side==='left'?'左边街角':'右边街角'):p.name;
  b.firstChild.nodeValue=mobile()?'':'无主高达 · ';
  b.querySelector('span').textContent='$'+payoutFor(p);
  b.classList.toggle('target',target===p);
 }
 for(const side of ['left','right']){const arr=edges[side].sort((a,b)=>a.sy-b.sy),n=arr.length;
  arr.forEach(({p},i)=>{const b=labels.get(p.id),step=n>1?Math.min(64,(bottom-top)/(n-1)):0;
   const start=Math.min(top+step*i,(top+bottom)/2-step*(n-1)/2);
   b.style.left=(side==='left'?inset:innerWidth-inset)+'px';b.style.top=Math.max(top,Math.min(bottom,start))+'px';
  })
 }
}
function movePlayer(dt){
 const key=(a,b)=>+(keys.has(a)||keys.has(b));let [dx,dz]=axes(key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),key('KeyS','ArrowDown')-key('KeyW','ArrowUp'));
 const speed=4.9;const moveInput=dx||dz;
 if(target){const goal=path[0]??target;let gx=goal.x-s.x,gz=goal.z-s.z,d=Math.hypot(gx,gz);if(path.length&&d<.2){path.shift();return movePlayer(dt)}if(d>0){dx=gx/d;dz=gz/d;const step=Math.min(speed*dt,d);const nx=s.x+dx*step,nz=s.z+dz*step;if(w.clear(nx,nz)){s.x=nx;s.z=nz}else if(w.clear(nx,s.z)){s.x=nx}else if(w.clear(s.x,nz)){s.z=nz}else{path=walkway(target.x,target.z);if(!path.length)path=[{x:target.x,z:target.z}]}}}
 else if(moveInput){const d=Math.hypot(dx,dz);dx/=d;dz/=d;const step=speed*dt*1.06;const nx=s.x+dx*step,nz=s.z+dz*step;if(w.clear(nx,s.z))s.x=nx;if(w.clear(s.x,nz))s.z=nz}
 // Walk-by pickups. Auto-route also uses this, so a nearby package always resolves.
 for(const p of PACKS){if(s.claimed.has(p.id)||s.phase!=='playing')continue;if(Math.hypot(p.x-s.x,p.z-s.z)<1.08)claim(p)}
 return [dx,dz];
}
function frame(now){
 const dt=Math.min((now-last)/1000,.06);last=now;time+=dt;
 if(innerWidth!==lastW||innerHeight!==lastH){lastW=innerWidth;lastH=innerHeight;w.resize()}
 if(s.phase==='playing'){
  s.timeLeft-=dt;const [dx,dz]=movePlayer(dt);const fw=s.tide?Math.min(.76,(time-(s.startTime)+(s.timeLeft<70?1:0))*.18+.34):0;
  w.render(s,{light:s.tide?.77:.87,rain:.68,flood:fw},time,dt,dx,dz);if(s.timeLeft<=0)end('time');
 }else if(s.phase==='finishing'){
  w.render(s,{light:s.tide?.77:.87,rain:.68,flood:s.tide?.76:0},time,dt,0,0);if(time>=endAt)end('win');
 }else{w.render(s,{light:s.tide?.77:.87,rain:.68,flood:s.tide?.76:0},time,0,0,0)}
 updateHud();requestAnimationFrame(frame)
}
window.__gundam={get state(){return {phase:s.phase,x:s.x,z:s.z,count:s.count,cash:s.cash,timeLeft:s.timeLeft,streak:s.streak,maxStreak:s.maxStreak,sleepers:s.sleepers,tide:s.tide,claimed:[...s.claimed]}},packs:PACKS,target:()=>target?.id,clear:id=>{if(w.clear(id.x,id.z))return true;return false}};
reset();requestAnimationFrame(frame);
