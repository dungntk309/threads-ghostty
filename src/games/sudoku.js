const {arrows,grid}=require('./board')
const boxOf=i=>Math.floor(i/27)*3+Math.floor(i%9/3)
function shuffle(list,random){
 for(let i=list.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
 return list
}
// Find up to "limit" solutions, always filling the cell with the fewest choices.
function solve(cells,limit=2,random){
 const rows=Array(9).fill(0),cols=Array(9).fill(0),boxes=Array(9).fill(0),grid=[...cells],found=[]
 const put=(i,bit)=>{rows[Math.floor(i/9)]^=bit;cols[i%9]^=bit;boxes[boxOf(i)]^=bit}
 grid.forEach((v,i)=>v&&put(i,1<<v))
 const step=()=>{
   let best=-1,choices
   for(let i=0;i<81;i++)if(!grid[i]){
     const used=rows[Math.floor(i/9)]|cols[i%9]|boxes[boxOf(i)],free=[]
     for(let v=1;v<=9;v++)if(!(used&1<<v))free.push(v)
     if(best<0||free.length<choices.length){best=i;choices=free}
     if(free.length<2)break
   }
   if(best<0){found.push([...grid]);return}
   for(const v of random?shuffle(choices,random):choices){
     grid[best]=v;put(best,1<<v)
     step()
     grid[best]=0;put(best,1<<v)
     if(found.length>=limit)return
   }
 }
 step()
 return found
}
function start({clues},old,random=Math.random){
 const puzzle=solve(Array(81).fill(0),1,random)[0]
 let left=81
 // Remove numbers only while the puzzle still has a single solution.
 for(const i of shuffle(Array.from({length:81},(_,n)=>n),random)){
   if(left<=clues)break
   const value=puzzle[i]
   puzzle[i]=0
   if(solve(puzzle).length===1)left--
   else puzzle[i]=value
 }
 return {puzzle,values:[...puzzle],notes:Array(81).fill(0),noting:false,cursor:40,time:0,history:[]}
}
function conflicts(values){
 const bad=new Set()
 for(let i=0;i<81;i++)for(let j=i+1;j<81;j++)
   if(values[i]&&values[i]===values[j]&&(Math.floor(i/9)===Math.floor(j/9)||i%9===j%9||boxOf(i)===boxOf(j)))bad.add(i).add(j)
 return bad
}
const done=board=>board.values.every(Boolean)&&!conflicts(board.values).size?'won':''
function set(board,value,note){
 const i=board.cursor
 if(value===board.values[i]&&note===board.notes[i])return board
 const values=[...board.values],notes=[...board.notes]
 values[i]=value;notes[i]=note
 return {...board,values,notes,history:[...board.history,[i,board.values[i],board.notes[i]]].slice(-200)}
}
function key(board,k){
 if(arrows[k]){
   const [dx,dy]=arrows[k],x=board.cursor%9+dx,y=Math.floor(board.cursor/9)+dy
   return x<0||y<0||x>8||y>8?board:{...board,cursor:y*9+x}
 }
 if(done(board))return board
 if(k==='n')return {...board,noting:!board.noting}
 if(k==='u'){
   if(!board.history.length)return board
   const [i,value,note]=board.history.at(-1),values=[...board.values],notes=[...board.notes]
   values[i]=value;notes[i]=note
   return {...board,values,notes,cursor:i,history:board.history.slice(0,-1)}
 }
 const i=board.cursor
 if(board.puzzle[i])return board
 if(/^[1-9]$/.test(k)){
   if(board.noting)return board.values[i]?board:set(board,0,board.notes[i]^1<<Number(k))
   return set(board,Number(k),0)
 }
 return ['0','x',' ','\x7f','\b','\x1b[3~'].includes(k)?set(board,0,0):board
}
const list=(a,max)=>Array.isArray(a)&&a.length===81&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=max)
function restore(raw){
 if(!raw||!list(raw.puzzle,9)||!list(raw.values,9)||!list(raw.notes,1022)||raw.puzzle.some((v,i)=>v&&v!==raw.values[i])||
   !Number.isInteger(raw.cursor)||raw.cursor<0||raw.cursor>80||!(raw.time>=0)||solve(raw.puzzle).length!==1)return null
 const {puzzle,values,notes,cursor,time}=raw
 return {puzzle,values,notes,noting:!!raw.noting,cursor,time,history:[]}
}
const noted=mask=>[1,2,3,4,5,6,7,8,9].filter(v=>mask&1<<v)
function view(board,w,h){
 const bad=conflicts(board.values),lined=h>=19&&w>=37
 return grid(board.values.map((v,i)=>({
   text:v||(board.notes[i]?'…':''),
   color:bad.has(i)?'1;31':board.puzzle[i]?'1':v?'36':'2',on:i===board.cursor
 })),{cols:9,width:lined?3:2,every:lined?1:3,strong:3})
}
module.exports={solve,conflicts,noted,
 id:'sudoku',title:'Sudoku',about:'Điền 1–9 không trùng',timed:true,digits:true,
 variants:[{id:'easy',name:'Dễ',clues:42},{id:'medium',name:'Vừa',clues:34},{id:'hard',name:'Khó',clues:27}],
 help:'1–9 Điền   x Xoá   n Nháp   u Đi lại   s Mức khác   r Ván mới',
 start,restore,key,click:(board,i)=>({...board,cursor:i}),view,done,started:board=>board.values.some((v,i)=>v!==board.puzzle[i])||board.notes.some(Boolean),
 info:board=>'Còn '+board.values.filter(v=>!v).length+' ô'+(board.noting?'   ·   Đang ghi nháp':''),
 status:board=>{
   if(done(board))return 'Giải xong! Nhấn r để chơi ván mới.'
   if(conflicts(board.values).size)return 'Có số bị trùng, đang tô đỏ.'
   const notes=noted(board.notes[board.cursor])
   return notes.length?'Nháp ở ô này: '+notes.join(' '):''
 }}
