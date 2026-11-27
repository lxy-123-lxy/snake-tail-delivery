import {MAP,COLS,ROWS,START,STATIONS,DIR} from './map.js';
const SIZE=30,W=COLS*SIZE,H=ROWS*SIZE, C={blue:'#91dcfc',orange:'#ffba76'};
export const SYMBOL={blue:'◆',orange:'■'};
export function makeRenderer(canvas){
 const ctx=canvas.getContext('2d',{alpha:false});
 const ground=document.createElement('canvas');ground.width=W;ground.height=H;
 const b=ground.getContext('2d');
 const rr=(c,x,y,w,h,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
 const dot=(c,x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 const xof=p=>(p.x+.5)*SIZE,yof=p=>(p.y+.5)*SIZE;
 const glyph=(c,k,x,y,r,color)=>{c.fillStyle=color;
  if(k==='orange'){c.fillRect(x-r,y-r,r*2,r*2);return}
  c.beginPath();c.moveTo(x,y-r*1.3);c.lineTo(x+r*1.15,y);c.lineTo(x,y+r*1.3);c.lineTo(x-r*1.15,y);c.closePath();c.fill()
 };
 b.fillStyle='#253d35';b.fillRect(0,0,W,H);
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
  const ax=x*SIZE,ay=y*SIZE;
  b.fillStyle=(x+y)%2?'#304a41':'#2d473e';b.fillRect(ax,ay,SIZE-1,SIZE-1);
  if((x*31+y*17)%9<2){dot(b,ax+5,ay+20,1,'#77916b70');dot(b,ax+9,ay+24,1,'#77916b57');}
  if(MAP[y][x]==='#'){
   rr(b,ax+1,ay+3,28,27,4,'#152923');rr(b,ax+1,ay+1,28,24,4,'#52655a');
   b.fillStyle='#778776';b.fillRect(ax+5,ay+5,20,2);b.fillStyle='#33473c';b.fillRect(ax+5,ay+13,20,8);
   if((x+y)%3===0){b.fillStyle='#a7a777';b.fillRect(ax+7,ay+15,5,3);b.fillRect(ax+17,ay+15,5,3)}
  }
 }
 // Road markings indicate the roomy outer route and the narrower central shortcut.
 b.strokeStyle='#a4b89153';b.lineWidth=1.4;b.setLineDash([5,7]);b.beginPath();
 b.moveTo(15,75);b.lineTo(15,585);b.lineTo(435,585);b.lineTo(435,75);
 b.moveTo(195,120);b.lineTo(195,285);b.lineTo(285,285);b.stroke();b.setLineDash([]);
 rr(b,xof(START)-13,yof(START)-13,26,26,6,'#718762');b.fillStyle='#e5efb7';b.font='900 13px system-ui';b.textAlign='center';b.textBaseline='middle';b.fillText('↗',xof(START),yof(START)+.5);
 for(const [k,p] of Object.entries(STATIONS)){
  const x=xof(p),y=yof(p);rr(b,x-14,y-14,28,28,6,C[k]);rr(b,x-11,y-9,22,20,4,k==='blue'?'#234c62':'#6e472d');
  glyph(b,k,x,y+1,5,C[k]);b.fillStyle='#fff0ce';b.fillRect(x-8,y-13,16,2);
  rr(b,x+15,y-10,36,19,4,'#193026');b.fillStyle=C[k];b.font='800 10px system-ui';b.fillText(k==='blue'?'蓝站':'橙站',x+33,y-.5);
 }
 function resize(){const scale=Math.min(3,devicePixelRatio||1);canvas.width=Math.max(1,Math.round(canvas.clientWidth*scale));canvas.height=Math.max(1,Math.round(canvas.clientHeight*scale));}
 new ResizeObserver(resize).observe(canvas);resize();
 return function draw(g){
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);ctx.drawImage(ground,0,0);
  if(!g)return;
  for(const p of g.packages){
   const x=xof(p),y=yof(p);dot(ctx,x,y+2,11,'#152a22b0');
   rr(ctx,x-8,y-8,16,16,3,p.type==='blue'?'#285c71':'#805633');glyph(ctx,p.type,x,y,4.5,C[p.type]);
  }
  const path=[g.head,...g.trail];ctx.strokeStyle='#9da95c';ctx.lineWidth=10;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
  path.forEach((p,i)=>i?ctx.lineTo(xof(p),yof(p)):ctx.moveTo(xof(p),yof(p)));ctx.stroke();
  g.trail.forEach((p,i)=>{const x=xof(p),y=yof(p),k=g.cargo[i];rr(ctx,x-10,y-10,20,22,5,'#182d23');rr(ctx,x-10,y-11,20,19,5,C[k]??'#c4d37d');glyph(ctx,k,x,y-1,4.1,k==='blue'?'#224e64':'#684525');});
  const x=xof(g.head),y=yof(g.head),[dx,dy]=DIR[g.direction];
  dot(ctx,x,y+2,12,'#20342b');dot(ctx,x,y,12,g.elapsed<g.crashUntil?'#f5b078':'#d8f087');
  for(const side of [-1,1])dot(ctx,x+dx*4+dy*4*side,y+dy*4-dx*4*side,1.8,'#223625');
  dot(ctx,x+dx*8,y+dy*8,1.15,'#37513b');
 };
}
