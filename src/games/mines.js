const {arrows,grid}=require('./board')
const COLORS=['0','34','32','31','35','33','36','0','2']
const zeros=n=>Array(n).fill(0)
function around(i,{cols,rows}){
 const x=i%cols,y=Math.floor(i/cols),found=[]
 for(let b=Math.max(0,y-1);b<=Math.min(rows-1,y+1);b++)
   for(let a=Math.max(0,x-1);a<=Math.min(cols-1,x+1);a++)if(a!==x||b!==y)found.push(b*cols+a)
 return found
}
const near=(board,i,size)=>around(i,size).filter(n=>board.mines[n]).length
// Mines are placed at the first open cell, so it and its neighbours are safe.
function start({cols,rows}){
 const n=cols*rows
 return {mines:null,open:zeros(n),flags:zeros(n),cursor:Math.floor(rows/2)*cols+Math.floor(cols/2),time:0}
}
function place(first,size,random=Math.random){
 const n=size.cols*size.rows,safe=new Set([first,...around(first,size)])
 const free=Array.from({length:n},(_,i)=>i).filter(i=>!safe.has(i)),mines=zeros(n)
 for(let i=0;i<size.count;i++)mines[free.splice(Math.floor(random()*free.length),1)[0]]=1
 return mines
}
function done(board){
 if(!board.mines)return ''
 if(board.mines.some((m,i)=>m&&board.open[i]))return 'lost'
 return board.mines.every((m,i)=>m||board.open[i])?'won':''
}
function reveal(board,i,size,random){
 if(done(board)||board.flags[i])return board
 let queue=[i]
 if(board.open[i]){
   // An open number with all its flags opens the rest around it.
   const next=around(i,size)
   if(next.filter(n=>board.flags[n]).length!==near(board,i,size))return board
   queue=next.filter(n=>!board.flags[n]&&!board.open[n])
   if(!queue.length)return board
 }
 const result={...board,mines:board.mines||place(i,size,random),open:[...board.open]}
 while(queue.length){
   const n=queue.pop()
   if(result.open[n]||result.flags[n])continue
   result.open[n]=1
   if(!result.mines[n]&&!near(result,n,size))queue.push(...around(n,size))
 }
 return result
}
function flag(board,i){
 if(done(board)||board.open[i])return board
 const flags=[...board.flags]
 flags[i]^=1
 return {...board,flags}
}
function key(board,k,size){
 if(arrows[k]){
   const [dx,dy]=arrows[k],x=board.cursor%size.cols+dx,y=Math.floor(board.cursor/size.cols)+dy
   return x<0||y<0||x>=size.cols||y>=size.rows?board:{...board,cursor:y*size.cols+x}
 }
 if(k==='\r'||k===' ')return reveal(board,board.cursor,size)
 if(k==='f')return flag(board,board.cursor)
 return board
}
const click=(board,i,size,right)=>right?flag({...board,cursor:i},i):reveal({...board,cursor:i},i,size)
const bits=(list,n)=>Array.isArray(list)&&list.length===n&&list.every(v=>v===0||v===1)
function restore(raw,{cols,rows,count}){
 const n=cols*rows
 if(!raw||!bits(raw.open,n)||!bits(raw.flags,n)||raw.mines!==null&&(!bits(raw.mines,n)||raw.mines.filter(Boolean).length!==count)||
   raw.mines===null&&raw.open.some(Boolean)||!Number.isInteger(raw.cursor)||raw.cursor<0||raw.cursor>=n||!(raw.time>=0))return null
 const {mines,open,flags,cursor,time}=raw
 return {mines,open,flags,cursor,time}
}
function view(board,w,h,size){
 const end=done(board),lined=h>=size.rows*2+1&&w>=size.cols*4+1
 const cells=board.open.map((open,i)=>{
   const on=i===board.cursor
   if(end&&board.mines[i])return {text:end==='won'||board.flags[i]&&!open?'⚑':'✱',color:open?'1;31':end==='won'?'32':'31',on}
   if(board.flags[i])return {text:end==='lost'?'✗':'⚑',color:'33',on}
   if(!open)return {text:'■',color:'2',on}
   const n=near(board,i,size)
   return {text:n||'',color:COLORS[n],on}
 })
 return grid(cells,{cols:size.cols,width:lined?3:2,every:lined?1:Math.max(size.cols,size.rows)})
}
module.exports={place,reveal,flag,near,around,
 id:'mines',title:'Dò mìn',about:'Mở ô, tránh mìn',timed:true,
 variants:[{id:'easy',name:'Nhỏ 9×9',cols:9,rows:9,count:10},{id:'medium',name:'Lớn 16×16',cols:16,rows:16,count:40}],
 help:'Enter Mở   f Cờ   s Cỡ khác   r Ván mới',
 start,restore,key,click,view,done,started:board=>!!board.mines,
 info:(board,size)=>'Mìn còn '+(size.count-board.flags.filter(Boolean).length),
 status:board=>({won:'Thắng rồi! Nhấn r để chơi ván mới.',lost:'Trúng mìn. Nhấn r để chơi ván mới.'})[done(board)]||''}
