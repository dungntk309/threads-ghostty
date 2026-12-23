const {arrows,grid}=require('./board')
const {campaign}=require('./levels')
const SIZE=8,KINDS=6,SPARE=50
// Every picture takes two columns, which is also its JavaScript length.
// Order: explosion, the six kinds, rainbow.
const THEMES=[
 // The default looks like a table of test results.
 {name:'Bảng test',icons:['..','OK','NG','SK','NA','TO','--','**'],colors:['2','32','31','33','35','36','2','1']},
 {name:'Trái cây',icons:['💥','🍎','🍋','🍀','💎','🍇','🍩','🌈']},
 {name:'Bi màu',icons:['💥','🔴','🟡','🟢','🔵','🟣','🟠','🌈']},
 {name:'Thú cưng',icons:['💥','🐷','🐥','🐸','🐳','🐼','🦊','🌈']},
 {name:'Thiên nhiên',icons:['💥','🌸','🌻','🌵','🌊','🍄','🌙','🌈']},
 {name:'Hình khối',icons:['··','◖◗','◢◣','██','◀▶','◥◤','▶◀','★★'],colors:['2','31','33','32','34','35','36','1']}
]
// Special candies keep their kind and also have a power. A rainbow has no kind.
const ROW=1,COLUMN=2,BOMB=3,RAINBOW=7
// Marks around the candy, then the single mark for narrow cells.
const MARKS=[null,['←','→','↔'],['↑','↓','↕'],['(',')',')']],NOTES={[ROW]:'Ghép 4! Kẹo ← → nổ cả hàng ngang.',[COLUMN]:'Ghép 4! Kẹo ↑ ↓ nổ cả cột dọc.',[BOMB]:'Ghép chữ L/T! Kẹo ( ) nổ các ô xung quanh.',[RAINBOW]:'Ghép 5! Đổi kẹo mới với kẹo nào thì nổ hết màu đó.'}
// Jelly lies under the candies. Each pop on a cell removes one layer.
const SHAPES={
 box:(x,y)=>x>1&&x<6&&y>1&&y<6,
 cross:(x,y)=>x===3||x===4||y===3||y===4,
 corners:(x,y)=>(x<2||x>5)&&(y<2||y>5),
 stripes:(x,y)=>y%3===1,
 diamond:(x,y)=>Math.abs(x-3.5)+Math.abs(y-3.5)<=4,
 frame:(x,y)=>x===0||y===0||x===7||y===7,
 checks:(x,y)=>(x+y)%2===0,
 all:()=>true
}
// moves, points for two and three stars, then the goals. All goals must be met.
// collect maps a kind to a number of candies, jelly is [shape, layers].
const LEVELS=[
 [14,2000,2700,{score:600},5],
 [16,2400,3200,{collect:{1:15}},5],
 [18,3000,3600,{score:1500},5],
 [20,3000,4100,{jelly:['box',1]},5],
 [18,2900,3900,{collect:{2:18,3:18}},5],
 [25,4300,5600,{jelly:['cross',1]},5],
 [20,3800,4600,{score:2500},5],
 [30,4700,6200,{jelly:['corners',1]},5],
 [20,3300,4100,{collect:{1:20,4:20,5:20}},5],
 [27,4600,6000,{jelly:['diamond',1],score:2000},5],
 [22,2500,3100,{score:1500}],
 [24,2700,3400,{collect:{3:20,6:20}}],
 [34,5300,6900,{jelly:['stripes',1]},5],
 [28,3100,3900,{jelly:['box',2]}],
 [25,2800,3500,{collect:{1:18,2:18,5:18}}],
 [33,3600,4400,{jelly:['cross',1],collect:{4:20}}],
 [27,3300,3800,{score:2300}],
 [38,5700,7600,{jelly:['frame',1]},5],
 [36,5900,7600,{jelly:['checks',1]},5],
 [30,3400,4100,{collect:{1:28,6:28}}],
 [48,7800,10200,{jelly:['corners',2]},5],
 [36,3800,4600,{jelly:['diamond',1],collect:{2:24}}],
 [24,2700,3400,{collect:{1:16,2:16,3:16,4:16}}],
 [30,4000,4600,{score:3000}],
 [38,4400,5200,{jelly:['cross',2]}],
 [46,4900,5800,{jelly:['all',1]}],
 [46,7500,9700,{jelly:['stripes',2],collect:{5:24}},5],
 [28,3100,3800,{collect:{1:20,2:20,3:20,4:20,5:20}}],
 [52,8200,10400,{jelly:['frame',2]},5],
 [50,5100,6200,{jelly:['all',1],collect:{3:28,6:28}}]
].map(([moves,two,three,goal,kinds=KINDS])=>({moves,two,three,kinds,...goal}))
const jellyOf=({jelly})=>Array.from({length:SIZE*SIZE},(_,i)=>jelly&&SHAPES[jelly[0]](i%SIZE,Math.floor(i/SIZE))?jelly[1]:0)
const met=b=>{
 const {score=0,collect={}}=LEVELS[b.level]
 return b.score>=score&&Object.entries(collect).every(([kind,n])=>b.got[kind]>=n)&&!b.jelly.some(Boolean)
}
const stars=(level,score)=>score?1+(score>=LEVELS[level].two)+(score>=LEVELS[level].three):0
const drawStars=n=>'★'.repeat(n)+'☆'.repeat(3-n)
function goalText(level,style){
 const {score,collect={},jelly}=LEVELS[level],{icons}=THEMES[style]
 const kinds=Object.entries(collect).map(([kind,n])=>n+' '+icons[kind])
 return [kinds.length&&'gom '+kinds.join(', '),jelly&&'phá '+jellyOf(LEVELS[level]).filter(Boolean).length+' ô thạch'+(jelly[1]>1?' '+jelly[1]+' lớp':''),score&&'đạt '+score+' điểm'].filter(Boolean).join(' và ')
}
// What is still missing, for the line above the board.
function left(b){
 const {score,collect={},jelly}=LEVELS[b.level],{icons}=THEMES[b.style]
 return [...Object.entries(collect).map(([kind,n])=>icons[kind]+' '+(b.got[kind]>=n?'✓':n-b.got[kind])),
   jelly&&'Thạch '+(b.jelly.filter(Boolean).length||'✓'),'Điểm '+b.score+(score?'/'+score:'')].filter(Boolean)
}
const pick=(random,kinds)=>1+Math.floor(random()*kinds)
function runs(cells){
 const found=[]
 for(const [line,next] of [[SIZE,1],[1,SIZE]])for(let n=0;n<SIZE;n++)for(let i=0;i<SIZE;){
   let end=i+1
   const at=p=>n*line+p*next
   while(end<SIZE&&cells[at(end)]===cells[at(i)])end++
   if(cells[at(i)]&&cells[at(i)]!==RAINBOW&&end-i>=3)found.push({across:next===1,at:Array.from({length:end-i},(_,p)=>at(i+p))})
   i=end
 }
 return found
}
const sorted=set=>[...set].sort((a,b)=>a-b)
const matches=cells=>sorted(new Set(runs(cells).flatMap(run=>run.at)))
const lineOf=(i,across)=>Array.from({length:SIZE},(_,n)=>across?Math.floor(i/SIZE)*SIZE+n:n*SIZE+i%SIZE)
// Add everything that special candies in the set blow up, and so on.
function blast(cells,power,first,spent=[]){
 const gone=new Set(first),queue=[...gone].filter(i=>!spent.includes(i))
 while(queue.length){
   const i=queue.pop(),x=i%SIZE,y=Math.floor(i/SIZE)
   let hit=[]
   if(cells[i]===RAINBOW){
     const count=Array(KINDS+1).fill(0)
     cells.forEach((v,n)=>{if(v&&v!==RAINBOW&&!gone.has(n))count[v]++})
     const most=count.indexOf(Math.max(...count))
     hit=cells.flatMap((v,n)=>v&&v===most?[n]:[])
   }else if(power[i]===ROW||power[i]===COLUMN)hit=lineOf(i,power[i]===ROW)
   else if(power[i]===BOMB)hit=cells.flatMap((_,n)=>Math.abs(n%SIZE-x)<2&&Math.abs(Math.floor(n/SIZE)-y)<2?[n]:[])
   for(const n of hit)if(!gone.has(n)){gone.add(n);queue.push(n)}
 }
 return sorted(gone)
}
// Longer matches leave one special candy, where the player moved if possible.
function rewards(cells,moved=[]){
 const left=runs(cells),made=[]
 const place=run=>run.at.find(i=>moved.includes(i))??run.at[run.at.length>>1]
 const take=(list,i,cell,power)=>{for(const run of list)left.splice(left.indexOf(run),1);made.push({i,cell,power})}
 for(const run of left.filter(run=>run.at.length>=5))take([run],place(run),RAINBOW,0)
 for(const run of left.filter(run=>run.across)){
   const cross=left.find(other=>!other.across&&other.at.some(i=>run.at.includes(i)))
   if(cross)take([run,cross],run.at.find(i=>cross.at.includes(i)),cells[run.at[0]],BOMB)
 }
 for(const run of left.filter(run=>run.at.length===4))take([run],place(run),cells[run.at[0]],run.across?ROW:COLUMN)
 return made.filter((m,n)=>made.findIndex(o=>o.i===m.i)===n)
}
function explode(b,moved){
 const pop=blast(b.cells,b.power,matches(b.cells)),make=rewards(b.cells,moved)
 const best=make[0]
 return {...b,pop,make,chain:b.chain+1,note:best?NOTES[best.cell===RAINBOW?RAINBOW:best.power]:b.note}
}
function swapped(cells,[a,b]){
 const next=[...cells]
 next[a]=cells[b];next[b]=cells[a]
 return next
}
const adjacent=(a,b)=>Math.abs(a%SIZE-b%SIZE)+Math.abs(Math.floor(a/SIZE)-Math.floor(b/SIZE))===1
const special=(cells,power,a,b)=>cells[a]===RAINBOW||cells[b]===RAINBOW||!!power[a]&&!!power[b]
function hint(cells,power=[]){
 for(let i=0;i<SIZE*SIZE;i++)for(const j of [i+1,i+SIZE])
   if(j<SIZE*SIZE&&adjacent(i,j)&&(special(cells,power,i,j)||cells[i]!==cells[j]&&matches(swapped(cells,[i,j])).length))return [i,j]
 return null
}
// A resting board has no ready match and at least one possible move.
function fresh(random,kinds){
 for(;;){
   const cells=[]
   for(let i=0;i<SIZE*SIZE;i++){
     let kind
     do kind=pick(random,kinds)
     while(i%SIZE>1&&cells[i-1]===kind&&cells[i-2]===kind||i>=2*SIZE&&cells[i-SIZE]===kind&&cells[i-2*SIZE]===kind)
     cells.push(kind)
   }
   if(hint(cells))return cells
 }
}
// A new game keeps the level, the best score of every level and the pictures.
function start(variant,old,random=Math.random){
 const kept=map.fields(old),{level}=kept,style=old?.style||0,{moves,kinds}=LEVELS[level]
 return {...kept,style,cells:fresh(random,kinds),power:Array(SIZE*SIZE).fill(0),jelly:jellyOf(LEVELS[level]),got:Array(RAINBOW+1).fill(0),
   make:[],cursor:27,picked:null,hint:null,pop:null,back:null,chain:0,moves,score:0,note:'Màn '+(level+1)+': '+goalText(level,style)+'.'}
}
// Goals met with moves to spare: every spare move sets off one striped candy.
function party(b,random){
 const power=[...b.power],plain=b.cells.flatMap((v,i)=>v!==RAINBOW&&!power[i]?[i]:[]),first=b.cells.flatMap((v,i)=>v===RAINBOW||power[i]?[i]:[])
 for(let n=0;n<b.moves&&plain.length;n++){
   const [i]=plain.splice(Math.floor(random()*plain.length),1)
   power[i]=random()<.5?ROW:COLUMN
   first.push(i)
 }
 return {...b,power,pop:blast(b.cells,power,first),make:[],chain:1,moves:0,score:b.score+b.moves*SPARE,picked:null,hint:null,note:'Đủ mục tiêu! Dư '+b.moves+' lượt, thưởng '+b.moves*SPARE+' điểm.'}
}
// The board rests. A level that ends with its goals met keeps its best score.
const rest=b=>b.moves||!met(b)?b:map.win(b,b.score,Math.max)
// One short animation step: undo a useless swap, remove a match, or fall one row.
function step(b,variant,random=Math.random){
 if(b.back)return {...b,cells:swapped(b.cells,b.back),power:swapped(b.power,b.back),back:null}
 if(b.pop){
   const cells=[...b.cells],power=[...b.power],jelly=[...b.jelly],got=[...b.got]
   for(const i of b.pop){got[cells[i]]++;if(jelly[i])jelly[i]--;cells[i]=power[i]=0}
   for(const m of b.make){cells[m.i]=m.cell;power[m.i]=m.power}
   return {...b,cells,power,jelly,got,pop:null,make:[],score:b.score+b.pop.length*10*b.chain}
 }
 if(!b.cells.includes(0))return delay(b)?party(b,random):b
 const cells=[...b.cells],power=[...b.power]
 for(let x=0;x<SIZE;x++){
   let y=SIZE-1
   while(y>=0&&cells[y*SIZE+x])y--
   if(y<0)continue
   for(;y>0;y--)for(const list of [cells,power])list[y*SIZE+x]=list[(y-1)*SIZE+x]
   cells[x]=pick(random,LEVELS[b.level].kinds);power[x]=0
 }
 const next={...b,cells,power}
 if(cells.includes(0))return next
 if(matches(cells).length)return explode(next)
 // Special candies stay where they are when the board is mixed again.
 if(b.moves&&!met(next)&&!hint(cells,power))return {...next,cells:fresh(random,LEVELS[b.level].kinds),note:'Hết nước đi nên bàn đã xáo lại.'}
 return rest(next)
}
const delay=b=>b.back||b.pop?240:b.cells.includes(0)?70:b.moves&&met(b)?500:0
function settle(b,random){
 while(delay(b))b=step(b,null,random)
 return b
}
const busy=b=>!!delay(b)
function swap(b,to){
 const pair=[b.picked,to],cells=swapped(b.cells,pair),power=swapped(b.power,pair)
 const next={...b,cells,power,cursor:to,picked:null,hint:null,note:'',chain:0}
 const paid={...next,moves:b.moves-1}
 if(special(cells,power,...pair)){
   const rainbows=pair.filter(i=>cells[i]===RAINBOW)
   let first=[...pair,...lineOf(to,true),...lineOf(to,false)]
   if(rainbows.length===2)first=cells.map((_,i)=>i)
   else if(rainbows.length){
     const other=pair.find(i=>i!==rainbows[0])
     first=[rainbows[0],...cells.flatMap((v,i)=>v===cells[other]?[i]:[])]
     // The power of the other candy spreads to all candies of its kind.
     if(power[other])for(const i of first)if(i!==rainbows[0])power[i]=power[other]
   }
   return {...paid,pop:blast(cells,power,first,rainbows),make:[],chain:1}
 }
 return matches(cells).length?explode(paid,[to,b.picked]):{...next,back:pair,note:'Đổi vậy chưa ra hàng 3.'}
}
const begun=b=>b.moves<LEVELS[b.level].moves
const done=b=>b.moves||busy(b)?'':met(b)?'won':'over'
const map=campaign({total:LEVELS.length,start,begun,done,
 medal:(score,i)=>{const n=stars(i,score);return n?{text:drawStars(n),color:n===3?'1;33':'32'}:null},
 goal:(b,i)=>goalText(i,b.style)+' trong '+LEVELS[i].moves+' lượt.'+(b.best[i]?' '+drawStars(stars(i,b.best[i]))+' '+b.best[i]+' điểm':'')})
function choose(b,i){
 if(b.map!=null)return map.click(b,i)
 if(busy(b)||!b.moves)return b
 if(b.picked!=null&&adjacent(b.picked,i))return swap(b,i)
 return {...b,cursor:i,picked:b.picked===i?null:i,note:''}
}
function key(b,k){
 const moved=k==='s'&&busy(b)?b:map.key(b,k)
 if(moved)return k==='s'?{...moved,picked:null}:moved
 if(arrows[k]){
   const [dx,dy]=arrows[k],x=b.cursor%SIZE+dx,y=Math.floor(b.cursor/SIZE)+dy
   if(x<0||y<0||x>=SIZE||y>=SIZE)return b
   const to=y*SIZE+x
   return b.picked===b.cursor&&!busy(b)?swap(b,to):{...b,cursor:to}
 }
 if(k==='\r'||k===' ')return choose(b,b.cursor)
 if(k==='t'){
   const style=(b.style+1)%THEMES.length
   return {...b,style,note:'Kiểu '+(style+1)+'/'+THEMES.length+': '+THEMES[style].name+'. Nhấn t để xem kiểu khác.'}
 }
 if(k==='g'&&!busy(b)&&b.moves)return {...b,hint:hint(b.cells,b.power),picked:null}
 return b
}
const count=n=>Number.isSafeInteger(n)&&n>=0
const list=(raw,length,ok)=>Array.isArray(raw)&&raw.length===length&&raw.every(ok)
function restore(raw){
 if(!Array.isArray(raw?.cells))return null
 const kept=map.restore(raw),{level}=kept,style=THEMES[raw.style]?raw.style:0,{cells,power,jelly,got,cursor,moves,score}=raw
 const b={...kept,style,cells,power,jelly,got,make:[],cursor,picked:null,hint:null,pop:null,back:null,chain:0,moves,score,note:''}
 const good=level===raw.level&&list(cells,SIZE*SIZE,v=>Number.isInteger(v)&&v>0&&v<=RAINBOW)&&!matches(cells).length&&
   list(power,SIZE*SIZE,v=>[0,ROW,COLUMN,BOMB].includes(v))&&list(jelly,SIZE*SIZE,v=>[0,1,2].includes(v))&&list(got,RAINBOW+1,count)&&
   count(moves)&&moves<=LEVELS[level].moves&&count(score)&&count(cursor)&&cursor<SIZE*SIZE&&(!moves||!met(b)&&hint(cells,power))
 // Games from before levels, or damaged ones, restart but keep what was won.
 return good?b:start(null,b)
}
function view(b,w,h){
 if(b.map!=null)return map.view(b,w,h)
 const lined=h>=SIZE*2+1&&w>=SIZE*5+1,width=lined?4:w>=SIZE*3+2?3:2,gone=new Set(b.pop),{icons,colors}=THEMES[b.style]
 return grid(b.cells.map((v,i)=>{
   const picked=i===b.picked,hinted=b.hint?.includes(i)
   const mark=!v||gone.has(i)?null:picked?['[',']',']']:hinted?['›','‹','‹']:MARKS[b.power[i]]
   const look=gone.has(i)?0:v,icon=v?icons[look]:''
   return {text:!mark?icon:width===4?mark[0]+icon+mark[1]:width===3?icon+mark[2]:icon,
     color:(colors&&v?(b.jelly[i]?colors[look].replace(/^3/,'9'):colors[look])+(mark?';1':''):mark?'1;33':'0')+(mark&&width===2?';4':'')+['',';48;5;19',';48;5;54'][b.jelly[i]],on:i===b.cursor||picked}
 }),{cols:SIZE,width,every:lined?1:SIZE})
}
function status(b){
 if(b.map!=null)return map.status(b)
 const end=done(b)
 if(end==='won')return 'Qua màn '+(b.level+1)+'! '+drawStars(stars(b.level,b.score))+' '+b.score+' điểm. '+map.next(b)
 if(end)return 'Hết lượt mà chưa đủ mục tiêu. Enter để chơi lại màn '+(b.level+1)+'.'
 return b.pop&&b.chain>1?'Nổ dây chuyền ×'+b.chain+'!':b.note
}
function info(b){
 if(b.map==null)return ['Màn '+(b.level+1),'Còn '+b.moves+' lượt',...left(b)].join('   ·   ')
 return map.info(b)+'   ·   '+b.best.reduce((sum,v,i)=>sum+stars(i,v),0)+'/'+LEVELS.length*3+' ★'
}
module.exports={THEMES,LEVELS,SIZE,ROW,COLUMN,BOMB,RAINBOW,matches,hint,swapped,settle,stars,met,
 id:'candy',title:'Xếp kẹo',about:'Ghép 3 kẹo, qua '+LEVELS.length+' màn',variants:[{id:'one'}],
 help:'Enter Chọn   ←↑↓→ Đổi chỗ   s Chọn màn   g Gợi ý   t Kiểu hình   r Chơi lại',
 start,restore,key,click:choose,view,step,delay,pause:b=>settle(b),started:begun,done,info,status}
