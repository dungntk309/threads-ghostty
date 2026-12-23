const test=require('node:test')
const assert=require('node:assert/strict')
const t=require('../src/games/tubes')
const upTo=level=>Array.from({length:t.TOTAL},(_,i)=>i<level?99:0)
const pour=(b,[from,to])=>t.click(t.click(b,from),to)

test('Every level has four of each color, is always the same and can be solved by playing',()=>{
 for(let level=0;level<t.TOTAL;level++){
   let b=t.start(null,{level,best:upTo(level)})
   assert.deepEqual(b.tubes,t.deal(level))
   const all=b.tubes.flat()
   for(const kind of new Set(all))assert.equal(all.filter(v=>v===kind).length,t.DEPTH)
   assert.equal(b.tubes.length,new Set(all).size+2)
   const path=t.solve(b.tubes)
   for(const move of path)b=pour(b,move)
   assert.equal(t.done(b),'won','level '+(level+1))
   assert.equal(b.best[level],path.length)
   assert.equal(t.click(b,0),b)
   if(level+1<t.TOTAL)assert.equal(t.key(b,'\r').level,level+1)
 }
})
test('A pour moves the whole top color as far as it fits, wrong pours change nothing',()=>{
 assert.deepEqual(t.pour([[1,2,2],[3,2],[]],0,1),[[1],[3,2,2,2],[]])
 assert.deepEqual(t.pour([[2,2,2],[3,1,2],[]],0,1),[[2,2],[3,1,2,2],[]])
 for(const [a,b] of [[0,0],[2,0],[0,1]])assert.equal(t.pour([[1,2],[2,1],[]],a,b),null)
 assert.equal(t.pour([[1],[2,2,2,1]],0,1),null)
 const b={...t.start(null,null),tubes:[[0,1],[1,0],[]]},next=pour(b,[0,1])
 assert.deepEqual([next.tubes,next.moves,next.picked],[b.tubes,[],1])
 assert.match(t.status(next),/Chỉ rót/)
})
test('Undo, hints and saves follow the pours',()=>{
 const first=t.start(null,{level:20,best:upTo(20)})
 let b=first
 for(let i=0;i<6;i++){
   const hinted=t.key(b,'g')
   assert.match(t.status(hinted),/Rót ống/)
   b=pour(hinted,hinted.hint)
 }
 assert.equal(b.moves.length,6)
 const saved=t.restore(JSON.parse(JSON.stringify(b)))
 assert.deepEqual([saved.tubes,saved.moves,saved.best],[b.tubes,b.moves,b.best])
 for(const moves of [null,[[0,0]],[null],[[99,1]]]){
   const again=t.restore({...b,moves})
   assert.deepEqual([again.level,again.tubes,again.best],[20,first.tubes,first.best])
 }
 for(let i=0;i<6;i++)b=t.key(b,'u')
 assert.deepEqual(b.tubes,first.tubes)
 const lost={...first,tubes:[[0,1,0,1],[1,0,1,0]]}
 assert.match(t.status(lost),/Hết nước/)
 assert.match(t.status(t.key(lost,'g')),/không giải được/)
})
test('All levels, both looks and both map pages fit, and every tube can be clicked',()=>{
 for(const level of [0,30,59])for(const style of [0,1])for(const [w,h] of [[82,34],[50,20],[32,20]]){
   const b=t.click({...t.start(null,{level,best:upTo(level)}),style},0)
   for(const v of [t.view(b,w,h),t.view(t.key(b,'s'),w,h)]){
     assert.ok(v.width<=w&&v.height<=h,[level,w,h].join())
     for(const r of v.rows)assert.equal(r.replace(/\x1b\[[\d;]*m/g,'').length,v.width)
   }
   const v=t.view(b,w,h),cells=new Set(v.ys.flatMap(y=>v.xs.filter(x=>x!=null).map(x=>y*v.cols+x)))
   for(let i=0;i<b.tubes.length;i++)assert.ok(cells.has(i))
 }
 // The second page of the map starts at level 31.
 const b=t.key(t.start(null,{level:35,best:upTo(40)}),'s')
 assert.equal(t.click(b,0).level,30)
})
