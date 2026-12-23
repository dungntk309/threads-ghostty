const {arrows,grid}=require('./board')
const SIZE=8,KINDS=6,MOVES=30
const LOOK=[['✦','1'],['●','31'],['◆','33'],['▲','32'],['■','34'],['★','35'],['♥','36']]
const pick=random=>1+Math.floor(random()*KINDS)
function matches(cells){
 const found=new Set()
 for(const [line,next] of [[SIZE,1],[1,SIZE]])for(let n=0;n<SIZE;n++)for(let i=0;i<SIZE;){
   let end=i+1
   const at=p=>n*line+p*next
   while(end<SIZE&&cells[at(end)]===cells[at(i)])end++
   if(cells[at(i)]&&end-i>=3)for(let p=i;p<end;p++)found.add(at(p))
   i=end
 }
 return [...found].sort((a,b)=>a-b)
}
function swapped(cells,[a,b]){
 const next=[...cells]
 next[a]=cells[b];next[b]=cells[a]
 return next
}
const adjacent=(a,b)=>Math.abs(a%SIZE-b%SIZE)+Math.abs(Math.floor(a/SIZE)-Math.floor(b/SIZE))===1
function hint(cells){
 for(let i=0;i<SIZE*SIZE;i++)for(const j of [i+1,i+SIZE])
   if(j<SIZE*SIZE&&adjacent(i,j)&&cells[i]!==cells[j]&&matches(swapped(cells,[i,j])).length)return [i,j]
 return null
}
// A resting board has no ready match and at least one possible move.
function fresh(random){
 for(;;){
   const cells=[]
   for(let i=0;i<SIZE*SIZE;i++){
     let kind
     do kind=pick(random)
     while(i%SIZE>1&&cells[i-1]===kind&&cells[i-2]===kind||i>=2*SIZE&&cells[i-SIZE]===kind&&cells[i-2*SIZE]===kind)
     cells.push(kind)
   }
   if(hint(cells))return cells
 }
}
const start=(variant,old,random=Math.random)=>({cells:fresh(random),cursor:27,picked:null,hint:null,pop:null,back:null,chain:0,moves:MOVES,score:0,best:old?.best||0,note:''})
// One short animation step: undo a useless swap, remove a match, or fall one row.
function step(b,variant,random=Math.random){
 if(b.back)return {...b,cells:swapped(b.cells,b.back),back:null}
 if(b.pop){
   const cells=[...b.cells],score=b.score+b.pop.length*10*b.chain
   for(const i of b.pop)cells[i]=0
   return {...b,cells,pop:null,score,best:Math.max(b.best,score)}
 }
 if(!b.cells.includes(0))return b
 const cells=[...b.cells]
 for(let x=0;x<SIZE;x++){
   let y=SIZE-1
   while(y>=0&&cells[y*SIZE+x])y--
   if(y<0)continue
   for(;y>0;y--)cells[y*SIZE+x]=cells[(y-1)*SIZE+x]
   cells[x]=pick(random)
 }
 if(cells.includes(0))return {...b,cells}
 const pop=matches(cells)
 if(pop.length)return {...b,cells,pop,chain:b.chain+1}
 if(b.moves&&!hint(cells))return {...b,cells:fresh(random),note:'Hết nước đi nên bàn đã xáo lại.'}
 return {...b,cells}
}
const delay=b=>b.back||b.pop?240:b.cells.includes(0)?70:0
function settle(b,random){
 while(delay(b))b=step(b,null,random)
 return b
}
const busy=b=>!!delay(b)
function swap(b,to){
 const pair=[b.picked,to],cells=swapped(b.cells,pair),pop=matches(cells)
 const next={...b,cells,cursor:to,picked:null,hint:null,note:''}
 return pop.length?{...next,pop,chain:1,moves:b.moves-1}:{...next,back:pair,note:'Đổi vậy chưa ra hàng 3.'}
}
function choose(b,i){
 if(busy(b)||!b.moves)return b
 if(b.picked!=null&&adjacent(b.picked,i))return swap(b,i)
 return {...b,cursor:i,picked:b.picked===i?null:i,note:''}
}
function key(b,k){
 if(arrows[k]){
   const [dx,dy]=arrows[k],x=b.cursor%SIZE+dx,y=Math.floor(b.cursor/SIZE)+dy
   if(x<0||y<0||x>=SIZE||y>=SIZE)return b
   const to=y*SIZE+x
   return b.picked===b.cursor&&!busy(b)?swap(b,to):{...b,cursor:to}
 }
 if(k==='\r'||k===' ')return choose(b,b.cursor)
 if(k==='g'&&!busy(b)&&b.moves)return {...b,hint:hint(b.cells),picked:null}
 return b
}
const count=n=>Number.isSafeInteger(n)&&n>=0
function restore(raw){
 if(!raw||!Array.isArray(raw.cells)||raw.cells.length!==SIZE*SIZE||!raw.cells.every(v=>Number.isInteger(v)&&v>0&&v<=KINDS)||matches(raw.cells).length||
   !count(raw.moves)||raw.moves>MOVES||raw.moves&&!hint(raw.cells)||!count(raw.score)||!count(raw.cursor)||raw.cursor>=SIZE*SIZE)return null
 const {cells,cursor,moves,score}=raw
 return {cells,cursor,moves,score,picked:null,hint:null,pop:null,back:null,chain:0,best:Math.max(score,count(raw.best)?raw.best:0),note:''}
}
function view(b,w,h){
 const lined=h>=SIZE*2+1&&w>=SIZE*4+1,width=lined?3:2,gone=new Set(b.pop)
 return grid(b.cells.map((v,i)=>{
   const [text,color]=!v?['','0']:LOOK[gone.has(i)?0:v]
   const picked=i===b.picked
   return {text:picked?(width===3?'['+text+']':'›'+text):text,color:color+(b.hint?.includes(i)?';4;1':''),on:i===b.cursor||picked}
 }),{cols:SIZE,width,every:lined?1:SIZE})
}
module.exports={SIZE,matches,hint,swapped,settle,
 id:'candy',title:'Xếp kẹo',about:'Đổi chỗ để ghép 3 kẹo',variants:[{id:'one'}],
 help:'Enter Chọn   ←↑↓→ Đổi chỗ   g Gợi ý   r Ván mới',
 start,restore,key,click:choose,view,step,delay,pause:b=>settle(b),
 started:b=>b.moves<MOVES,done:b=>!b.moves&&!busy(b)?'over':'',
 info:b=>'Điểm '+b.score+'   ·   Còn '+b.moves+' lượt   ·   Cao nhất '+b.best,
 status:b=>!b.moves&&!busy(b)?'Hết lượt, được '+b.score+' điểm. Nhấn r để chơi ván mới.':b.pop&&b.chain>1?'Nổ dây chuyền ×'+b.chain+'!':b.note}
