const {arrows,canvas,half,paint}=require('./board')
const art=require('./art')
const COLS=20,ROWS=14,POINTS=10
const LEFT=[-1,0],RIGHT=[1,0]
// Without free cells the board is full and there is no food.
function feed(body,random=Math.random){
 const free=Array.from({length:COLS*ROWS},(_,i)=>i).filter(i=>!body.includes(i))
 return free.length?free[Math.floor(random()*free.length)]:null
}
// The head comes first. turns holds up to two arrows pressed before the next step.
function start(variant,old,random){
 const y=ROWS/2*COLS,body=[y+5,y+4,y+3]
 return {body,dir:RIGHT,turns:[],food:feed(body,random),score:0,best:old?.best||0,style:old?.style||0,paused:true,over:false}
}
function step(b,variant,random){
 if(b.over||b.paused)return b
 const dir=b.turns[0]||b.dir,turns=b.turns.slice(1),x=b.body[0]%COLS+dir[0],y=Math.floor(b.body[0]/COLS)+dir[1],to=y*COLS+x
 const eats=to===b.food,rest=eats?b.body:b.body.slice(0,-1)
 // The tail moves away in the same step, so its cell is free.
 if(x<0||y<0||x>=COLS||y>=ROWS||rest.includes(to))return {...b,dir,turns:[],over:true}
 const body=[to,...rest]
 if(!eats)return {...b,body,dir,turns}
 const score=b.score+POINTS,food=feed(body,random)
 return {...b,body,dir,turns,food,score,best:Math.max(b.best,score),over:food==null}
}
// Slow at first, then 4.5% faster with every bite.
const delay=b=>b.over||b.paused?0:Math.max(80,Math.round(320*.955**(b.body.length-3)))
function key(b,k){
 if(k==='t')return {...b,style:1-b.style}
 if(b.over)return b
 if(k==='p'||k==='\r'||k===' ')return {...b,paused:!b.paused}
 const turn=arrows[k]
 if(!turn)return b
 const last=b.turns.at(-1)||b.dir,sideways=turn[0]*last[0]+turn[1]*last[1]===0
 return {...b,paused:false,turns:sideways&&b.turns.length<2?[...b.turns,turn]:b.turns}
}
const count=n=>Number.isSafeInteger(n)&&n>=0
const cell=i=>count(i)&&i<COLS*ROWS
const touching=(a,b)=>Math.abs(a%COLS-b%COLS)+Math.abs(Math.floor(a/COLS)-Math.floor(b/COLS))===1
function restore(raw){
 const {body,dir,food,score}=raw||{},over=!!raw?.over
 if(!Array.isArray(body)||body.length<3||!body.every(cell)||new Set(body).size!==body.length||!body.every((v,i)=>!i||touching(v,body[i-1]))||
   !Array.isArray(dir)||!Object.values(arrows).some(a=>a[0]===dir[0]&&a[1]===dir[1])||!count(score)||!over&&(!cell(food)||body.includes(food)))return null
 return {body,dir,turns:[],food,score,best:Math.max(score,count(raw.best)?raw.best:0),style:raw.style===1?1:0,paused:!over,over}
}
// Plain characters by default, two board rows in one line when there is little
// room. t shows a picture where the window can.
const GROUND='38;5;237'
function view(b,w,h,variant,pictures){
 if(b.style&&pictures&&w>=COLS*2&&h>=ROWS)return canvas(art.snake({...b,cols:COLS,rows:ROWS}),COLS,ROWS,w>=COLS*4&&h>=ROWS*2?2:1)
 const large=w>=COLS*2&&h>=ROWS,look=Array(COLS*ROWS).fill(null),rows=[]
 b.body.forEach((v,i)=>look[v]=i?['38;5;250','o']:b.over?['38;5;174','x']:['38;5;110','@'])
 if(b.food!=null)look[b.food]=['38;5;180','*']
 for(let y=0;y<ROWS;y+=large?1:2)rows.push(Array.from({length:COLS},(_,x)=>{
   const i=y*COLS+x
   return large?(look[i]?paint('1;'+look[i][0],look[i][1]):paint('2','.'))+' ':half(look[i]?.[0]||GROUND,look[i+COLS]?.[0]||GROUND)
 }).join(''))
 return {rows,width:large?COLS*2:COLS,height:rows.length}
}
const begun=b=>b.score>0||b.body[0]!==ROWS/2*COLS+5
module.exports={COLS,ROWS,LEFT,RIGHT,step,delay,
 id:'snake',title:'Rắn săn mồi',about:'Ăn mồi, tránh tường và thân',variants:[{id:'one'}],
 help:'←↑↓→ Rẽ   p Dừng   t Kiểu hình   r Ván mới',
 drawn:true,start,restore,key,view,pause:b=>b.over?b:{...b,paused:true},pauseOnBlur:true,
 started:begun,done:b=>b.over?'over':'',
 info:b=>'Điểm '+b.score+'   ·   Cao nhất '+b.best+'   ·   Dài '+b.body.length,
 status:b=>b.over?b.food==null?'Rắn phủ kín bàn, bạn thắng tuyệt đối!':'Đụng rồi, được '+b.score+' điểm. Nhấn r để chơi ván mới.':b.paused?begun(b)?'Đang tạm dừng. Nhấn p hoặc phím mũi tên để đi tiếp.':'Nhấn phím mũi tên để bắt đầu.':''}
