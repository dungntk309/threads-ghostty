const {arrows,paint}=require('./board')
const {campaign}=require('./levels')
const TOTAL=60,DEPTH=4,EMPTY=2
const CODES=['OK','NG','SK','NA','TO','ER','RC','WA','QA','DB'],COLORS=['32','31','33','35','36','34','38;5;208','38;5;141','38;5;175','38;5;250']
const kindsOf=level=>Math.min(CODES.length,3+Math.floor(level/6))
// Small seeded generator: a level is the same every time it is opened.
function seeded(seed){
 return ()=>{
   seed=seed+0x6D2B79F5|0
   let t=Math.imul(seed^seed>>>15,1|seed)
   t=t+Math.imul(t^t>>>7,61|t)^t
   return ((t^t>>>14)>>>0)/4294967296
 }
}
const full=tube=>tube.length===DEPTH&&tube.every(v=>v===tube[0])
const finished=tubes=>tubes.every(t=>!t.length||full(t))
const canPour=(tubes,a,b)=>a!==b&&tubes[a]?.length>0&&tubes[b]?.length<DEPTH&&(!tubes[b].length||tubes[b].at(-1)===tubes[a].at(-1))
// All of the top color moves, as far as there is room.
function pour(tubes,a,b){
 if(!canPour(tubes,a,b))return null
 const from=[...tubes[a]],to=[...tubes[b]],color=from.at(-1)
 while(from.at(-1)===color&&to.length<DEPTH)to.push(from.pop())
 return tubes.map((t,i)=>i===a?from:i===b?to:t)
}
// Moves that can help: no finished tube, no single color into an empty tube, one empty tube only.
function moves(tubes){
 const found=[],empty=tubes.findIndex(t=>!t.length)
 for(let a=0;a<tubes.length;a++)if(tubes[a].length&&!full(tubes[a]))for(let b=0;b<tubes.length;b++)
   if(canPour(tubes,a,b)&&(tubes[b].length||b===empty&&tubes[a].some(v=>v!==tubes[a][0])))found.push([a,b])
 return found.sort((x,y)=>!tubes[x[1]].length-!tubes[y[1]].length)
}
// Depth first. Returns the moves, null when there are none, undefined when it takes too long.
function solve(tubes,limit=60000){
 const seen=new Set
 function visit(now,path){
   if(finished(now))return path
   const id=now.map(t=>t.join('')).sort().join('|')
   if(seen.has(id))return null
   if(seen.size>=limit)return undefined
   seen.add(id)
   for(const [a,b] of moves(now)){
     const found=visit(pour(now,a,b),[...path,[a,b]])
     if(found!==null)return found
   }
   return null
 }
 return visit(tubes,[])
}
function deal(level){
 const kinds=kindsOf(level)
 for(let seed=level*1000+7;;seed++){
   const random=seeded(seed),all=Array.from({length:kinds*DEPTH},(_,i)=>i%kinds)
   for(let i=all.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[all[i],all[j]]=[all[j],all[i]]}
   const tubes=Array.from({length:kinds+EMPTY},(_,i)=>i<kinds?all.slice(i*DEPTH,i*DEPTH+DEPTH):[])
   if(!tubes.some(full)&&solve(tubes))return tubes
 }
}
const done=b=>finished(b.tubes)?'won':''
const start=(variant,old)=>{
 const kept=map.fields(old)
 return {...kept,style:old?.style||0,tubes:deal(kept.level),moves:[],cursor:0,picked:null,hint:null,note:''}
}
const map=campaign({total:TOTAL,start,begun:b=>b.moves.length>0,done,
 goal:(b,i)=>'xếp '+kindsOf(i)+' màu.'+(b.best[i]?' Ít nhất '+b.best[i]+' lần rót.':'')})
function move(b,to){
 const tubes=pour(b.tubes,b.picked,to)
 if(!tubes)return {...b,cursor:to,picked:b.picked===to||!b.tubes[to].length?null:to,hint:null,note:b.picked===to?'':'Chỉ rót được vào ống còn chỗ, trống hoặc cùng màu trên cùng.'}
 const next={...b,tubes,moves:[...b.moves,[b.picked,to]],cursor:to,picked:null,hint:null,note:''}
 return done(next)?map.win(next,next.moves.length,Math.min):next
}
function choose(b,i){
 if(b.map!=null)return map.click(b,i)
 if(done(b)||i>=b.tubes.length)return b
 if(b.picked!=null)return move(b,i)
 return b.tubes[i].length?{...b,cursor:i,picked:i,hint:null,note:''}:{...b,cursor:i}
}
const replay=(level,list)=>list.reduce((tubes,m)=>tubes&&Array.isArray(m)&&pour(tubes,m[0],m[1]),deal(level))
function key(b,k){
 const moved=map.key(b,k)
 if(moved)return moved
 if(k==='t')return {...b,style:1-b.style}
 if(done(b))return b
 if(k==='\r'||k===' ')return choose(b,b.cursor)
 if(k==='u'){
   if(b.picked!=null)return {...b,picked:null}
   if(!b.moves.length)return b
   const list=b.moves.slice(0,-1)
   return {...b,moves:list,tubes:replay(b.level,list),hint:null,note:''}
 }
 if(k==='g'){
   const path=solve(b.tubes)
   return path?{...b,hint:path[0],picked:null,cursor:path[0][0],note:'Rót ống '+(path[0][0]+1)+' sang ống '+(path[0][1]+1)+'.'}:{...b,note:path===null?'Thế này không giải được nữa. Nhấn u để đi lại.':'Chưa tìm ra gợi ý.'}
 }
 if(arrows[k]){
   const [dx,dy]=arrows[k],to=b.cursor+dx+dy*Math.ceil(b.tubes.length/2)
   return to<0||to>=b.tubes.length?b:{...b,cursor:to}
 }
 return b
}
// The pours are replayed, so a saved position is always a possible one.
function restore(raw){
 if(!raw||typeof raw!=='object')return null
 const fresh=start(null,{...map.restore(raw),style:raw.style===1?1:0})
 if(raw.level!==fresh.level||!Array.isArray(raw.moves))return fresh
 const tubes=replay(fresh.level,raw.moves)
 return tubes?{...fresh,tubes,moves:raw.moves}:fresh
}
// One or two rows of tubes. The picked color is lifted above its tube.
function view(b,w,h){
 if(b.map!=null)return map.view(b,w,h)
 const n=b.tubes.length,wide=w>=n*7-1?4:2,step=wide+3,cols=w>=n*step-1?n:Math.ceil(n/2),lines=Math.ceil(n/cols)
 const rows=[],ys=[],xs=Array.from({length:cols*step-1},(_,x)=>x%step===step-1?null:Math.floor(x/step))
 const cell=v=>v==null?' '.repeat(wide):b.style?paint(COLORS[v],'█'.repeat(wide)):paint('1;'+COLORS[v],wide===4?' '+CODES[v]+' ':CODES[v])
 for(let line=0;line<lines;line++)for(let y=DEPTH;y>=-1;y--){
   const parts=[]
   for(let i=line*cols;i<(line+1)*cols;i++){
     const tube=b.tubes[i]
     if(!tube){parts.push(' '.repeat(step-1));continue}
     const lifted=i===b.picked,glass=lifted||b.hint?.includes(i)?'1;33':i===b.cursor?'1;36':full(tube)?'32':'2'
     if(y===DEPTH)parts.push(' '+cell(lifted?tube.at(-1):null)+' ')
     else if(y<0)parts.push(paint(glass,'╰'+(i===b.cursor?'━':'─').repeat(wide)+'╯'))
     else parts.push(paint(glass,'│')+cell(lifted&&y===tube.length-1?null:tube[y])+paint(glass,'│'))
   }
   rows.push(parts.join(' '));ys.push(line)
 }
 return {rows,xs,ys,cols,width:xs.length,height:rows.length}
}
function info(b){
 if(b.map!=null)return map.info(b)
 const best=b.best[b.level]
 return ['Màn '+(b.level+1),'Xong '+b.tubes.filter(full).length+'/'+kindsOf(b.level),'Rót '+b.moves.length,...(best?['Ít nhất '+best]:[])].join('   ·   ')
}
const blocked=b=>!b.tubes.some((_,x)=>b.tubes.some((_,y)=>canPour(b.tubes,x,y)))
module.exports={TOTAL,DEPTH,CODES,deal,solve,pour,
 id:'tubes',title:'Xếp màu vào ống',about:'Mỗi ống một màu, '+TOTAL+' màn',variants:[{id:'one'}],
 help:'←→ Chọn ống   Enter Rót   u Đi lại   g Gợi ý   s Chọn màn   t Kiểu hình   r Làm lại',
 start,restore,key,click:choose,view,started:b=>b.moves.length>0,done,info,
 status:b=>b.map!=null?map.status(b):done(b)?'Qua màn '+(b.level+1)+' sau '+b.moves.length+' lần rót! '+map.next(b):b.note||(blocked(b)?'Hết nước đi. Nhấn u để đi lại hoặc r để làm lại.':'')}
