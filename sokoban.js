const {arrows,canvas,paint}=require('./board')
const art=require('./art')
const {campaign}=require('./levels')
// # wall, @ player, $ box, . goal, * box on a goal, + player on a goal.
// Each level was made by pulling boxes away from their goals, so all can be solved.
const LEVELS=[
 ['######','#.   #','###  #','#@$ ##','##  #',' ####'],
 ['  ####','###  #','#+$  ##','###   #','#     #','#######'],
 ['  ####','  #..#','### $#','#  $@#','#   ##','#####'],
 ['######','#.$  #','#    #','# $# #','##+###',' ###'],
 ['#####','#. .#','# $ ##','#  $@#','#  ###','####'],
 ['#####','#  @##','# $$ #','##.  #',' ## .#','  ####'],
 ['  #####','###@  #','#.#$$ #','#.   ##','#    #','######'],
 ['  ####','###  #','#. #.#','#  # #','# $$ #','# @  #','######'],
 ['######','# ##.#','#   .#','#  # #','#    #','##$#$#','#   @#','######'],
 [' ######','##@##.#','#.$  .#','## $$ #','#     #','#######'],
 ['   #####','####  .#','#@$ $  #','##  $. #',' #.    #',' #######'],
 ['######','# ...#','#  # #','# $# #','#@$ $#','#    #','######'],
 ['#######','#. .  #','#   . #','# ##$ #','# $   #','#   $ #','# ##@##','######'],
 ['#######','#.  .@###','# # $$$ #','####.   #',' #      #',' ########'],
 ['#######','#    .#','#   # #','##.$###','# +$  #','#  $  #','#   # #','#######'],
 ['  #####','###  .#','# @#..#','##$   #','#  $  #','#  $ ##','#   ##','#####'],
 ['######','#   .#','#. $ #','# # .#','# #$ #','#  $@#','##  ##',' ####'],
 [' #######','##@ #. #','#.$## ##','#.  #  #','#$$ # ##','#      #','#      #','########'],
 ['#########','# .    .#','#     # #','#  #    #','#.$@$ $ #','#  # ## #','#########'],
 [' ########','##.    .#','#   .   #','#   #####','# $# ####','# $@$   #','#      ##','########'],
 ['#########','# .   @.#','#.   #$##','#  $##  #','#  . $  #','## #$#  #',' #   # ##',' #######'],
 [' #######','##  .  #','#..  #@##','# .  $$ #','# $ $   #','## ##  ##',' #######'],
 ['#########','#  ##   #','#.##@#  #','#  #$$ .#','#..   $$#','#       #','#########'],
 ['######','# #  #','#    ##','## .$@#','# $$$##','# #   #','#. .. #','#######'],
 ['#######','#   . #','#     #','#  # $##','#..#$$ #','##   $+#',' #######'],
 ['#######','#  . .##','# # .  #','# ##   #','#    $$#','##$ #$+#',' #  #  #',' #######'],
 ['#######','#   . ###','# . $$  #','#  ##   #','#  .  # #','##$##$# #','#.@   # #','#########'],
 ['#########','#. ##   #','# . #   #','#. $#   #','##  $$  #',' #   $+ #',' ########'],
 ['########','#@$  . #','####$ ##',' #   $##','##.#   #','# .  $.#','#   #  #','########'],
 ['########','#. . . #','##. ####','##@ $  #','# $$   #','#   $  #','# # #  #','########']
].map(rows=>{
 const cols=Math.max(...rows.map(r=>r.length)),text=rows.map(r=>r.padEnd(cols)).join('')
 const at=marks=>[...text].flatMap((c,i)=>marks.includes(c)?[i]:[])
 const walls=new Set(at('#')),player=at('@+')[0],inside=new Set([player])
 for(const i of inside)for(const n of [i-1,i+1,i-cols,i+cols])if(!walls.has(n))inside.add(n)
 return {cols,rows:rows.length,walls,inside,goals:new Set(at('.*+')),boxes:at('$*'),player}
})
// One letter for each step, a capital when it pushed a box.
const moveOf=(cols,letter)=>({l:-1,r:1,u:-cols,d:cols})[letter.toLowerCase()]
const letterOf=k=>{const [x,y]=arrows[k]||[];return x==null?null:x?x<0?'l':'r':y<0?'u':'d'}
const solved=b=>b.boxes.every(i=>LEVELS[b.level].goals.has(i))
const done=b=>solved(b)?'won':''
const start=(variant,old)=>{
 const kept=map.fields(old),{boxes,player}=LEVELS[kept.level]
 return {...kept,style:old?.style||0,boxes,player,path:''}
}
const map=campaign({total:LEVELS.length,start,begun:b=>b.path.length>0,done,
 goal:(b,i)=>'đẩy '+LEVELS[i].boxes.length+' thùng vào đích.'+(b.best[i]?' Ít nhất '+b.best[i]+' bước.':'')})
function walk(b,letter){
 const {cols,walls}=LEVELS[b.level],d=moveOf(cols,letter),to=b.player+d,push=b.boxes.includes(to)
 if(solved(b)||walls.has(to)||push&&(walls.has(to+d)||b.boxes.includes(to+d)))return b
 const next={...b,player:to,boxes:push?b.boxes.map(i=>i===to?to+d:i):b.boxes,path:b.path+(push?letter.toUpperCase():letter)}
 return solved(next)?map.win(next,next.path.length,Math.min):next
}
function undo(b){
 const last=b.path.at(-1)
 if(!last||solved(b))return b
 const d=moveOf(LEVELS[b.level].cols,last),pushed=last<'a'
 return {...b,player:b.player-d,boxes:pushed?b.boxes.map(i=>i===b.player+d?b.player:i):b.boxes,path:b.path.slice(0,-1)}
}
// Shortest way to a cell without pushing, or null.
function route(b,to){
 const {cols,walls}=LEVELS[b.level],ways=new Map([[b.player,'']])
 for(const [i,way] of ways){
   if(i===to)return way
   for(const letter of 'lrud'){
     const n=i+moveOf(cols,letter)
     if(!ways.has(n)&&!walls.has(n)&&!b.boxes.includes(n))ways.set(n,way+letter)
   }
 }
 return null
}
function click(b,i){
 if(b.map!=null)return map.click(b,i)
 const {cols}=LEVELS[b.level],near=[...'lrud'].find(letter=>b.player+moveOf(cols,letter)===i)
 return near?walk(b,near):[...route(b,i)||''].reduce(walk,b)
}
function key(b,k){
 const moved=map.key(b,k)
 if(moved)return moved
 if(k==='t')return {...b,style:1-b.style}
 if(k==='u')return undo(b)
 const letter=letterOf(k)
 return letter?walk(b,letter):b
}
// The steps are replayed, so a saved position is always a possible one.
function restore(raw){
 if(!raw||typeof raw!=='object')return null
 const fresh=start(null,{...map.restore(raw),style:raw.style===1?1:0})
 if(raw.level!==fresh.level||typeof raw.path!=='string'||!/^[lrud]*$/i.test(raw.path))return fresh
 const b=[...raw.path.toLowerCase()].reduce(walk,fresh)
 return b.path===raw.path?{...b,best:solved(b)?b.best:fresh.best}:fresh
}
// Plain characters by default. t shows a picture where the window can.
const LOOK={out:['0',' '],floor:['0',' '],wall:['2','#'],goal:['0','.'],box:['1','o'],home:['1;32','*'],player:['1;36','@'],arrived:['1;4;36','@']}
function view(b,w,h,variant,pictures){
 if(b.map!=null)return map.view(b,w,h)
 const {cols,rows:lines,walls,goals,inside}=LEVELS[b.level]
 const name=i=>walls.has(i)?'wall':!inside.has(i)?'out':b.boxes.includes(i)?goals.has(i)?'home':'box':i===b.player?'player':goals.has(i)?'goal':'floor'
 const names=Array.from({length:lines},(_,y)=>Array.from({length:cols},(_,x)=>name(y*cols+x)))
 if(b.style&&pictures)return canvas(art.room(names),cols,lines,w>=cols*4&&h>=lines*2?2:1)
 return {...canvas(null,cols,lines,1),rows:names.map((row,y)=>row.map((n,x)=>{
   const [color,mark]=LOOK[n==='player'&&goals.has(y*cols+x)?'arrived':n]
   return paint(color,mark)+' '
 }).join(''))}
}
function info(b){
 if(b.map!=null)return map.info(b)
 const {goals}=LEVELS[b.level],best=b.best[b.level]
 return ['Màn '+(b.level+1),'Thùng '+b.boxes.filter(i=>goals.has(i)).length+'/'+b.boxes.length,'Bước '+b.path.length,...(best?['Ít nhất '+best]:[])].join('   ·   ')
}
// A box in a corner that is not a goal can never move again.
function stuck(b){
 const {cols,walls,goals}=LEVELS[b.level]
 return b.boxes.some(i=>!goals.has(i)&&[-1,1].some(x=>walls.has(i+x))&&[-cols,cols].some(y=>walls.has(i+y)))
}
module.exports={LEVELS,walk,undo,solved,
 id:'sokoban',title:'Đẩy thùng',about:'Sokoban, đẩy thùng vào đích, '+LEVELS.length+' màn',variants:[{id:'one'}],
 help:'←↑↓→ Đi   u Đi lại   s Chọn màn   t Kiểu hình   r Làm lại',
 drawn:true,start,restore,key,click,view,started:b=>b.path.length>0,done,info,
 status:b=>b.map!=null?map.status(b):solved(b)?'Qua màn '+(b.level+1)+' sau '+b.path.length+' bước! '+map.next(b):stuck(b)?'Có thùng kẹt trong góc rồi. Nhấn u để đi lại.':''}
