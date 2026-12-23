const {paint,arrows}=require('./board')
const COLS=10,ROWS=20
const NAMES='IOTSZJL',COLORS=['0','36','33','35','32','31','34','38;5;215']
// Cells of each piece inside a square box of the given size.
const PIECES=[[4,[[0,1],[1,1],[2,1],[3,1]]],[2,[[0,0],[1,0],[0,1],[1,1]]],[3,[[1,0],[0,1],[1,1],[2,1]]],[3,[[1,0],[2,0],[0,1],[1,1]]],[3,[[0,0],[1,0],[1,1],[2,1]]],[3,[[0,0],[0,1],[1,1],[2,1]]],[3,[[2,0],[0,1],[1,1],[2,1]]]]
function shape(kind,turn=0){
 const [size,cells]=PIECES[kind]
 let turned=cells
 for(let i=0;i<turn;i++)turned=turned.map(([x,y])=>[size-1-y,x])
 return turned
}
const placed=(b,dx=0,dy=0,turn=b.turn)=>shape(b.kind,turn).map(([x,y])=>[x+b.x+dx,y+b.y+dy])
const free=(b,dx,dy,turn)=>placed(b,dx,dy,turn).every(([x,y])=>x>=0&&x<COLS&&y<ROWS&&(y<0||!b.cells[y*COLS+x]))
// Every seven pieces contain each kind once.
function refill(bag,random){
 const next=[...bag]
 if(next.length<2){
   const kinds=[0,1,2,3,4,5,6]
   while(kinds.length)next.push(kinds.splice(Math.floor(random()*kinds.length),1)[0])
 }
 return next
}
function spawn(b,random=Math.random){
 const [kind,...rest]=refill(b.bag,random)
 const next={...b,kind,turn:0,x:Math.floor((COLS-PIECES[kind][0])/2),y:kind===0?-1:0,bag:refill(rest,random)}
 return free(next)?next:{...next,over:true}
}
const start=(variant,old,random)=>spawn({cells:Array(COLS*ROWS).fill(0),bag:[],score:0,lines:0,best:old?.best||0,paused:false,over:false},random)
const level=b=>Math.floor(b.lines/10)+1
const grounded=b=>!free(b,0,1)
const scored=(b,points)=>({...b,score:b.score+points,best:Math.max(b.best,b.score+points)})
function lock(b,random){
 const cells=[...b.cells]
 let outside=false
 for(const [x,y] of placed(b))if(y<0)outside=true;else cells[y*COLS+x]=b.kind+1
 const kept=[]
 for(let y=0;y<ROWS;y++){
   const row=cells.slice(y*COLS,y*COLS+COLS)
   if(!row.every(Boolean))kept.push(...row)
 }
 const cleared=ROWS-kept.length/COLS
 const next=scored({...b,cells:[...Array(cleared*COLS).fill(0),...kept],lines:b.lines+cleared},[0,100,300,500,800][cleared]*level(b))
 return outside?{...next,over:true}:spawn(next,random)
}
const step=(b,variant,random)=>b.over||b.paused?b:grounded(b)?lock(b,random):{...b,y:b.y+1}
// A piece on the ground can still be moved for a moment before it locks.
function delay(b){
 if(b.over||b.paused)return 0
 const speed=Math.max(90,Math.round(800*.84**(level(b)-1)))
 return grounded(b)?Math.max(450,speed):speed
}
function key(b,k,variant,random){
 if(b.over)return b
 if(k==='p'||k==='\r')return {...b,paused:!b.paused}
 if(b.paused)return b
 if(k===' '){
   let drop=0
   while(free(b,0,drop+1))drop++
   return lock(scored({...b,y:b.y+drop},drop*2),random)
 }
 const [dx,dy]=arrows[k]||[]
 if(dx)return free(b,dx)?{...b,x:b.x+dx}:b
 if(dy===1)return grounded(b)?lock(b,random):scored({...b,y:b.y+1},1)
 if(dy===-1){
   const turn=(b.turn+1)%4
   for(const [x,y] of [[0,0],[-1,0],[1,0],[0,-1],[-2,0],[2,0]])if(free(b,x,y,turn))return {...b,turn,x:b.x+x,y:b.y+y}
 }
 return b
}
const count=n=>Number.isSafeInteger(n)&&n>=0
const kinds=(a,max)=>Array.isArray(a)&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=max)
function restore(raw){
 if(!raw||!kinds(raw.cells,7)||raw.cells.length!==COLS*ROWS||!kinds(raw.bag,6)||!raw.bag.length||raw.bag.length>14||!kinds([raw.kind],6)||!kinds([raw.turn],3)||
   !Number.isInteger(raw.x)||!Number.isInteger(raw.y)||raw.y<-3||!count(raw.score)||!count(raw.lines))return null
 const {cells,bag,kind,turn,x,y,score,lines}=raw,over=!!raw.over
 const b={cells,bag,kind,turn,x,y,score,lines,best:Math.max(score,count(raw.best)?raw.best:0),paused:!over,over}
 return over||free(b)?b:null
}
function view(b,w,h){
 const cells=b.cells.map(v=>({v}))
 if(!b.over){
   let drop=0
   while(free(b,0,drop+1))drop++
   for(const [dy,ghost] of [[drop,true],[0,false]])for(const [x,y] of placed(b,0,dy))if(y>=0)cells[y*COLS+x]={v:b.kind+1,ghost}
 }
 const large=h>=ROWS+2&&w>=COLS*2+2,rows=[]
 if(large){
   for(let y=0;y<ROWS;y++)rows.push(cells.slice(y*COLS,y*COLS+COLS).map(({v,ghost})=>v?paint(ghost?'2':'1;'+COLORS[v],ghost?'··':'[]'):'  ').join(''))
 }else{
   // Two board rows share one line, so a short window still gets square cells.
   const color=c=>c.v&&!c.ghost?COLORS[c.v]:null
   for(let y=0;y<ROWS;y+=2)rows.push(Array.from({length:COLS},(_,x)=>{
     const a=cells[y*COLS+x],z=cells[(y+1)*COLS+x],top=color(a),low=color(z)
     if(top&&low)return top===low?paint(top,'█'):paint(top+';'+low.replace(/^3/,'4'),'▀')
     if(top||low)return paint(top||low,top?'▀':'▄')
     return a.ghost||z.ghost?paint('2','·'):' '
   }).join(''))
 }
 const inner=large?COLS*2:COLS,bar='─'.repeat(inner),side=w>=inner+12
 let lines=['┌'+bar+'┐',...rows.map(r=>paint('2','│')+r+paint('2','│')),'└'+bar+'┘'].map((r,i,a)=>i===0||i===a.length-1?paint('2',r):r)
 if(side){
   const next=shape(b.bag[0]),cell=['  ','[]']
   const panel=['','Tiếp theo','',...[0,1].map(y=>paint('1;'+COLORS[b.bag[0]+1],[0,1,2,3].map(x=>cell[+next.some(([a,c])=>a===x&&c===y+(b.bag[0]===0?1:0))]).join('')))]
   lines=lines.map((r,i)=>r+'  '+(panel[i]||''))
 }
 return {rows:lines,width:inner+2+(side?11:0),height:lines.length}
}
module.exports={shape,free,lock,step,delay,grounded,
 id:'tetris',title:'Tetris',about:'Xếp kín hàng để ghi điểm',variants:[{id:'one'}],
 help:'←→ Đi   ↑ Xoay   ↓ Xuống   Space Thả   p Dừng   r Ván mới',
 start,restore,key,view,pause:b=>b.over?b:{...b,paused:true},pauseOnBlur:true,
 started:b=>b.score>0||b.cells.some(Boolean),done:b=>b.over?'over':'',
 info:(b,v,w)=>['Điểm '+b.score,'Cao nhất '+b.best,'Cấp '+level(b),...(w<COLS*2+12?['Tiếp '+NAMES[b.bag[0]]]:[])].join('   ·   '),
 status:b=>b.over?'Hết chỗ rồi. Nhấn r để chơi ván mới.':b.paused?'Đang tạm dừng. Nhấn p để chơi tiếp.':''}
