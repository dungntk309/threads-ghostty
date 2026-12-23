const {arrows,grid}=require('./board')
const SIZE=4
// Only the numbers have a color.
const COLORS={2:'0',4:'36',8:'32',16:'33',32:'38;5;215',64:'38;5;209',128:'35',256:'38;5;141',512:'34',1024:'38;5;45',2048:'1;32'}

function spawn(cells,random=Math.random){
 const empty=cells.flatMap((v,i)=>v?[]:[i])
 if(!empty.length)return cells
 const next=[...cells]
 next[empty[Math.floor(random()*empty.length)]]=random()<.9?2:4
 return next
}
function slide(cells,direction){
 const next=Array(SIZE*SIZE).fill(0)
 let gained=0
 for(let n=0;n<SIZE;n++){
   // Positions of one line, starting at the side the tiles move towards.
   const at=Array.from({length:SIZE},(_,i)=>{
     const far=direction==='right'||direction==='down'?SIZE-1-i:i
     return direction==='left'||direction==='right'?n*SIZE+far:far*SIZE+n
   })
   const line=at.map(i=>cells[i]).filter(Boolean)
   for(let i=0,to=0;i<line.length;i++,to++){
     if(line[i]===line[i+1]){next[at[to]]=line[i]*2;gained+=line[i]*2;i++}
     else next[at[to]]=line[i]
   }
 }
 return {cells:next,gained,moved:next.some((v,i)=>v!==cells[i])}
}
const over=cells=>!['left','right','up','down'].some(d=>slide(cells,d).moved)
// prev holds one earlier position, or the game that "r" replaced.
const start=(variant,old,random)=>({cells:spawn(spawn(Array(SIZE*SIZE).fill(0),random),random),score:0,best:old?.best||0,prev:old?{cells:old.cells,score:old.score}:null})
function move(game,direction,random){
 const {cells,gained,moved}=slide(game.cells,direction)
 if(!moved)return game
 const score=game.score+gained
 return {cells:spawn(cells,random),score,best:Math.max(game.best,score),prev:{cells:game.cells,score:game.score}}
}
const undo=game=>game.prev?{...game,...game.prev,prev:null}:game

const number=n=>Number.isSafeInteger(n)&&n>=0
const position=p=>Array.isArray(p?.cells)&&p.cells.length===SIZE*SIZE&&p.cells.some(Boolean)&&p.cells.every(v=>v===0||number(v)&&v>1&&Number.isInteger(Math.log2(v)))&&number(p.score)
function restore(raw){
 if(!position(raw))return null
 const {cells,score,best,prev}=raw
 return {cells,score,best:Math.max(score,number(best)?best:0),prev:position(prev)?{cells:prev.cells,score:prev.score}:null}
}
function key(game,k){
 if(k==='u')return undo(game)
 const [x,y]=arrows[k]||[]
 return x==null?game:move(game,x?x<0?'left':'right':y<0?'up':'down')
}
function view(game,w,h){
 // In Ghostty a character is about 2.2 times as tall as it is wide. These
 // sizes, with their lines, are the ones that come out close to square.
 const digits=String(Math.max(...game.cells)).length
 const [width,tall]=[[8,3],[6,2],[5,2]].find(([a,b])=>w>=(a+1)*SIZE+1&&h>=(b+1)*SIZE+1&&digits<=a)||[Math.min(Math.max(4,digits),Math.floor((w-2)/SIZE)),1]
 const every=h>=SIZE*2+1&&w>=(width+1)*SIZE+1?1:SIZE
 return grid(game.cells.map(v=>({text:v||'',color:COLORS[v]||'1;35'})),{cols:SIZE,width,tall,every})
}
module.exports={slide,spawn,over,move,undo,
 id:'2048',title:'2048',about:'Dồn ô để lên 2048',variants:[{id:'one'}],help:'←↑↓→ Đi   u Đi lại   r Ván mới',
 start,restore,key,view,
 info:game=>'Điểm '+game.score+'   ·   Cao nhất '+game.best,
 status:game=>over(game.cells)?'Hết nước đi. Nhấn u để đi lại hoặc r để chơi ván mới.':Math.max(...game.cells)>=2048?'Đã đạt 2048! Cứ chơi tiếp để lên điểm.':''}
