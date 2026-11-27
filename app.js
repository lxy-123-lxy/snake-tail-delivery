import {CONFIG,Delivery,LABEL} from './game.js';
import {makeRenderer,SYMBOL} from './render.js';
const $=x=>document.getElementById(x);
const board=$('board'),view=makeRenderer($('map'));
const q=new URLSearchParams(location.search);
const bestKey='snake-tail-delivery.best.v1', soundKey='snake-tail-delivery.sound.v1';
let phase='home',best=0,muted=false,ac=null,game,prev=null,gesture=null,viewKey='',hudKey='';
function restore(){
 try{const x=Number(localStorage.getItem(bestKey));best=Number.isSafeInteger(x)&&x>=0?x:0;muted=localStorage.getItem(soundKey)==='off'}catch{}
}
function stash(k,v){try{localStorage.setItem(k,String(v))}catch{}}
function audioReady(){if(muted)return;try{ac??=new AudioContext();if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}}
function note(kind){
 if(!ac||muted||ac.state!=='running')return;
 const seq={pick:[450],deliver:[520,680,900],crash:[150,87],end:[390,510,670]}[kind];
 if(!seq)return;
 for(const [i,hz] of seq.entries()){
  const a=ac.currentTime+i*.07,g=ac.createGain(),o=ac.createOscillator();
  o.type=kind==='crash'?'triangle':'sine';o.frequency.setValueAtTime(hz,a);
  g.gain.setValueAtTime(.001,a);g.gain.exponentialRampToValueAtTime(.09,a+.012);g.gain.exponentialRampToValueAtTime(.001,a+.13);
  o.connect(g).connect(ac.destination);o.start(a);o.stop(a+.14);
 }
}
function newGame(){
 const seed=q.has('seed')?Number(q.get('seed'))|0:crypto.getRandomValues(new Uint32Array(1))[0];
 return new Delivery({seed});
}
function notice(text,kind=''){$('notice').textContent=text;$('notice').className=kind}
function title(a,b){
 const accent=document.createElement('span');accent.textContent=b;$('title').replaceChildren(document.createTextNode(a),accent);
}
function cover(mode){
 $('cover').hidden=mode==='run';$('pause').hidden=mode!=='run';$('back').hidden=mode==='home';$('report').hidden=mode!=='end';
 if(mode==='home'){
  title('蛇尾','快递');$('strap').textContent='街区快递局 · 第 01 号线路';
  $('description').textContent='绕街收货，到对应颜色的站点交付。多攒一件更赚，但尾巴也更难甩开。';$('play').textContent='开始配送';
 }else if(mode==='pause'){
  title('暂时','休息');$('strap').textContent='配送已暂停';
  $('description').textContent='计时和手上的货都保留，准备好再出发。';$('play').textContent='继续配送';
 }else if(mode==='end'){
  title('配送','完成');$('strap').textContent='街区快递局 · 当班结算';$('description').textContent='同色一起送，多攒一件再进站。';$('play').textContent='再跑一单';
  $('report').replaceChildren(...[['配送积分',game.score],['交付件数',game.delivered],['最大单趟',game.maxBatch],['本机纪录',best]].map(([s,n])=>{
   const e=document.createElement('div'),b=document.createElement('b');b.textContent=n;e.append(b,s);return e
  }));
 }
}
function home(){phase='home';game=newGame();prev=null;gesture=null;hudKey='';notice('同色一起送：第 1 件 10 分，后面每件 15 分。');cover(phase);}
function play(){
 if(phase==='run')return;
 audioReady();gesture=null;prev=performance.now();
 if(phase!=='pause'){game=newGame();hudKey='';notice('先收路上的包裹。蓝菱形进蓝站，橙方形进橙站。')}
 else notice('继续配送。蓝菱形进蓝站，橙方形进橙站。');
 phase='run';cover(phase);
}
function pause(){
 if(phase!=='run')return;
 if(!document.hidden&&prev!==null)process(game.advance(Math.max(0,performance.now()-prev)));
 if(phase!=='run')return;
 phase='pause';prev=null;gesture=null;cover(phase);notice('计时已暂停。');
}
function process(ev){
 for(const e of ev){
  if(e.kind==='pick')notice('收到了'+LABEL[e.type]+'包裹，可以继续攒货。');
  if(e.kind==='full')notice('已满载，先去对应站点卸货。');
  if(e.kind==='empty')notice('没有本站要收的包裹，去另一站看看。');
  if(e.kind==='deliver'){
   notice(`${LABEL[e.type]}包裹 ×${e.count} 已交付 · +${e.add} 分`);
   if(game.score>best){best=game.score;stash(bestKey,best)}
  }
  if(e.kind==='crash')notice(`${e.why}，掉了 ${e.lost} 件。回起点，已得分保留。`,'crash');
  if(e.kind==='end'){
   phase='end';prev=null;gesture=null;cover(phase);notice('下班啦！换条路再刷一次？');
  }
  note(e.kind);
 }
}
function advanceNow(t){
 if(phase==='run'&&!document.hidden){if(prev!==null&&t>prev)process(game.advance(t-prev));prev=Math.max(t,prev??0);}
}
function request(dir){if(phase!=='run'||document.hidden)return;advanceNow(performance.now());if(phase==='run')game.turn(dir)}
const keys={ArrowUp:'up',ArrowRight:'right',ArrowDown:'down',ArrowLeft:'left',KeyW:'up',KeyD:'right',KeyS:'down',KeyA:'left'};
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!e.repeat){if(phase==='run')pause();else if(phase==='pause')play();return}
 if(phase!=='run'||!(e.code in keys)||e.altKey||e.ctrlKey||e.metaKey)return;
 e.preventDefault();if(!e.repeat)request(keys[e.code]);
});
board.addEventListener('pointerdown',e=>{
 if(phase!=='run'||gesture||e.button!==0)return;
 gesture={id:e.pointerId,x:e.clientX,y:e.clientY};board.setPointerCapture(e.pointerId);e.preventDefault();
});
function swipe(e){
 if(gesture?.id!==e.pointerId||gesture.done||phase!=='run')return;
 const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
 if(Math.max(Math.abs(dx),Math.abs(dy))<15)return;
 gesture.done=true;request(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');
}
board.addEventListener('pointermove',swipe);board.addEventListener('pointerup',e=>{swipe(e);if(gesture?.id===e.pointerId)gesture=null});
for(const event of ['pointercancel','lostpointercapture'])board.addEventListener(event,e=>{if(gesture?.id===e.pointerId)gesture=null});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(phase==='run'){if(prev!==null)process(game.advance(Math.max(0,performance.now()-prev)));prev=null;gesture=null;}}
 else if(phase==='run')prev=performance.now();
});
$('play').onclick=play;$('back').onclick=home;$('pause').onclick=pause;
// A genuine touch release inside the button starts without waiting for the browser's
// synthesized click. The phase guard keeps a subsequent click from restarting the clock.
$('play').addEventListener('pointerup',e=>{
 if(e.pointerType!=='touch'||!e.isPrimary)return;
 const box=e.currentTarget.getBoundingClientRect();
 if(e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom)play();
});
function soundUI(){$('sound').textContent='音效 '+(muted?'关':'开');$('sound').setAttribute('aria-pressed',String(!muted));}
$('sound').onclick=()=>{muted=!muted;stash(soundKey,muted?'off':'on');soundUI();audioReady();note('pick');};
function frame(t){
 advanceNow(t);
 const remain=Math.max(0,Math.ceil((CONFIG.durationMs-game.elapsed)/1000)), seconds=remain%60;
 const key=[remain,game.score,best,game.cargo.join()].join('|');
 if(key!==hudKey){
  hudKey=key;$('score').textContent=game.score;$('best').textContent=best;
  $('timer').textContent=Math.floor(remain/60)+':'+String(seconds).padStart(2,'0');$('timer').classList.toggle('warn',remain<=15);
  $('cargoCount').textContent=game.cargo.length+' / '+CONFIG.capacity;
  $('slots').replaceChildren(...Array.from({length:CONFIG.capacity},(_,i)=>{
   const type=game.cargo[i],s=document.createElement('span');s.className=type??'';s.textContent=type?SYMBOL[type]:'·';s.setAttribute('aria-label',type?LABEL[type]:'空');return s;
  }));
 }
 view(game);requestAnimationFrame(frame);
}
restore();soundUI();home();requestAnimationFrame(frame);
