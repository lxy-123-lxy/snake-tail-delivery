export const MAP = Object.freeze([
'...............',
'...............',
'..B............',
'........##.....',
'........##.....',
'..###...##.....',
'..###..........',
'..###....###...',
'.........###...',
'.....#.........',
'.....#.###.....',
'.....#...#.....',
'.........#.....',
'..###..........',
'..###.......O..',
'..........##...',
'..........##...',
'...............',
'...S...........',
'...............',
'...............'
]);
export const COLS=MAP[0].length, ROWS=MAP.length;
export const START={x:3,y:18};
export const STATIONS={blue:{x:2,y:2},orange:{x:12,y:14}};
export const INTRO=[{x:5,y:18,type:'blue'},{x:8,y:18,type:'orange'},{x:7,y:16,type:'blue'},{x:11,y:13,type:'orange'},{x:5,y:12,type:'blue'},{x:7,y:5,type:'orange'}];
export const key=(x,y)=>y*COLS+x;
export const open=(x,y)=>y>=0&&y<ROWS&&x>=0&&x<COLS&&MAP[y][x]!=='#';
export const DIR={up:[0,-1],right:[1,0],down:[0,1],left:[-1,0]};
export function reachable(start){
 const seen=new Set(), cells=[start];
 for(let i=0;i<cells.length;i++){
  const {x,y}=cells[i],k=key(x,y);
  if(!open(x,y)||seen.has(k))continue;
  seen.add(k);
  for(const [dx,dy] of Object.values(DIR))if(open(x+dx,y+dy)&&!seen.has(key(x+dx,y+dy)))cells.push({x:x+dx,y:y+dy});
 }
 return seen;
}
export const ROADS=reachable(START);
