const fs=require('node:fs'),path=require('node:path')
const {pack,paint,clock}=require('./board')
const list=[require('./game'),require('./mines'),require('./sudoku'),require('./tetris'),require('./candy'),require('./sokoban'),require('./tubes'),require('./snake')]
const FOLDER=process.env.THREADS_GAME_DIR||path.join(require('node:os').homedir(),'Library/Application Support/threads-ghostty')

const COVER=[
 '$ npm test','','> test','> node --test','',
 ...['api/auth.test.js','api/session.test.js','api/orders.test.js','api/refund.test.js','api/webhook.test.js','db/migrate.test.js','db/snapshot.test.js','ui/filter.test.js','ui/table.test.js','ui/export.test.js']
   .map((name,i)=>'✔ '+name+' ('+(18+i*37%91)+'.'+(204+i*83)+'ms)'),
 '','ℹ tests 10','ℹ pass 10','ℹ fail 0','ℹ skipped 0','','Watching for file changes…'
]
function readJSON(file){try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch{return null}}
function writeJSON(file,value){
 fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700})
 const temp=file+'.'+process.pid
 fs.writeFileSync(temp,JSON.stringify(value),{mode:0o600})
 fs.renameSync(temp,file)
}
// Holds the game list and the open game. key and click return what the reader
// has to do: 'quit', 'close', { app }, or nothing when only the screen changed.
// pictures tells whether the window can show a board as a picture.
function arcade(folder=FOLDER,now=()=>performance.now(),pictures=()=>false){
 const stores=new Map()
 let game=null,pick=Math.max(0,list.findIndex(g=>g.id===readJSON(path.join(folder,'last.json')))),since=now(),armed=false,error='',fits=true,due=null,pace=0,covered=false
 const file=g=>path.join(folder,g.id+'.json')
 function store(g){
   if(stores.has(g.id))return stores.get(g.id)
   const raw=readJSON(file(g)),saved={variant:0,boards:{},best:{}}
   // The first version of 2048 saved the board alone.
   const boards=raw?.cells?{one:raw}:raw?.boards
   for(const v of g.variants){
     const board=g.restore(boards?.[v.id],v),best=raw?.best?.[v.id]
     if(board)saved.boards[v.id]=board
     if(best>0)saved.best[v.id]=best
   }
   if(g.variants[raw?.variant])saved.variant=raw.variant
   stores.set(g.id,saved)
   return saved
 }
 const variant=()=>game.variants[store(game).variant]
 function board(){
   const {boards}=store(game),v=variant()
   return boards[v.id]||=game.start(v)
 }
 // Tetris falls, the snake moves and candies drop by themselves. Keep the time of the next step,
 // so that drawing or moving in between does not delay it.
 function schedule(again){
   const next=game?.delay?.(board())||0
   if(!next)due=null
   else if(again||due==null||next!==pace)due=now()+next
   pace=next
 }
 const unfinished=()=>!!game.started?.(board())&&!game.done(board())
 const running=()=>!covered&&!!game?.timed&&game.started(board())&&!game.done(board())
 function tick(){
   const time=now()
   if(running())board().time+=time-since
   since=time
 }
 function save(){
   try{writeJSON(file(game),store(game));error=''}catch{error='Chưa lưu được ván này.'}
 }
 function change(next){
   const saved=store(game),v=variant(),old=saved.boards[v.id]
   if(next===old)return
   const ended=game.timed&&game.done(next)==='won'&&!game.done(old)
   if(ended&&!(saved.best[v.id]<=next.time))saved.best[v.id]=next.time
   saved.boards[v.id]=next
   // Moving pieces are saved once they rest, pause or end.
   if(!game.delay?.(next))save()
   schedule()
 }
 function open(index){
   pick=index;game=list[index];since=now();armed=false;error='';due=null
   schedule()
   try{writeJSON(path.join(folder,'last.json'),game.id)}catch{}
 }
 function leave(){
   if(!game)return
   tick()
   if(game.pause)store(game).boards[variant().id]=game.pause(board())
   if(game.timed||game.pause)save()
   due=null
   armed=false
 }
 function menu(){leave();game=null}
 // Hide any game at once behind plain test output. Only z brings it back.
 function cover(){leave();covered=true}
 function key(k){
   if(covered){
     if(k==='z'){covered=false;since=now();schedule()}
     return
   }
   if(k==='z')return cover()
   if(k==='q')return 'quit'
   if(k==='\x1b'||k==='b')return 'close'
   if(!game?.digits&&/^[1234]$/.test(k))return {app:Number(k)}
   if(!game){
     if(k==='k'||k==='\x1b[A')pick=Math.max(0,pick-1)
     else if(k==='j'||k==='\x1b[B')pick=Math.min(list.length-1,pick+1)
     else if(k==='\r'||k===' ')open(pick)
     return
   }
   if(k==='m'||k==='5'&&!game.digits)return menu()
   tick()
   const again=armed
   armed=false
   if(k==='r'){
     // Only 2048 can undo this. The other games ask once before dropping progress.
     if(unfinished()&&!again){armed=true;return}
     return change(game.start(variant(),board()))
   }
   if(k==='s'&&game.variants.length>1){
     const saved=store(game)
     saved.variant=(saved.variant+1)%game.variants.length
     board()
     return save()
   }
   if(fits)change(game.key(board(),k,variant()))
 }
 function click(hit,right){
   if(covered)return
   if(hit.open!=null)return open(hit.open)
   if(hit.key)return key(hit.key)
   if(hit.cell==null||!game.click||!fits)return
   tick();armed=false
   change(game.click(board(),hit.cell,variant(),right))
 }
 function draw(w,h){
   const rows=[],hits=[]
   if(covered)return {cover:true,rows:COVER.slice(-h).map(line=>line.slice(0,w)),hits,status:'',help:'',title:''}
   if(!game){
     rows.push(paint('2','Chọn game để chơi'.slice(0,w)),'')
     const gap=h>=list.length*3+2,short=h<list.length*2+2
     list.forEach((g,i)=>{
       hits.push({x1:1,x2:w,y1:rows.length+1,y2:rows.length+(short?1:2),open:i})
       rows.push(paint(i===pick?'1;36':'1',((i===pick?'▶ ':'  ')+g.title).slice(0,w)),...(short?[]:[paint('2',('  '+g.about).slice(0,w))]),...(gap?['']:[]))
     })
     return {title:'Game',rows,hits,status:'',help:'↑↓ Chọn   Enter Chơi   Esc Đọc tiếp   q Thoát'}
   }
   tick()
   const v=variant(),b=board(),best=store(game).best[v.id]
   const info=[v.name,game.info(b,v,w),game.timed&&clock(b.time),game.timed&&best&&'Nhanh nhất '+clock(best)].filter(Boolean).flatMap(s=>s.split('   ·   '))
   const wide=info.join('   ·   '),head=wide.length<=w?[wide]:pack(info,w,' · ').slice(0,2)
   const view=game.view(b,w,h-2,v,pictures())
   fits=view.width<=w&&view.height<=h-2
   rows.push(paint('1',head[0]),paint('1',head[1]||''))
   let image=null
   if(fits){
     const left=Math.floor((w-view.width)/2)
     if(view.image)image={svg:view.image,x:left+1,y:rows.length+1,cols:view.width,rows:view.height}
     view.rows.forEach((row,y)=>{
       if(game.click&&view.ys[y]!=null)view.xs.forEach((c,x)=>c!=null&&hits.push({x1:left+x+1,x2:left+x+1,y1:rows.length+1,y2:rows.length+1,cell:view.ys[y]*view.cols+c}))
       rows.push(' '.repeat(left)+row)
     })
   }else rows.push(...pack(('Cửa sổ quá nhỏ cho bàn này. Phóng to'+(game.variants.length>1?' hoặc nhấn s để đổi bàn.':'.')).split(' '),w,' '))
   return {title:game.title,back:true,rows,hits,image,help:game.help+'   z Che   m Game khác   Esc Đọc tiếp',
     status:error||(armed?'Nhấn r lần nữa để bỏ ván đang chơi.':game.status(b)||(game.drawn&&b.style&&b.map==null&&!image?'Chưa hiện được hình vẽ'+(pictures()?' vì cửa sổ nhỏ quá.':'.'):''))}
 }
 return {key,click,draw,leave,running,
   resume(){since=now();schedule()},
   // Milliseconds until the next automatic step, or null when nothing moves.
   wait:()=>due==null||!fits?null:Math.max(0,due-now()),
   step(){
     if(due==null||now()<due)return
     change(game.step(board(),variant()))
     schedule(true)
   },
   blur(){if(game?.pauseOnBlur)change(game.pause(board()))}
 }
}
module.exports={arcade}
