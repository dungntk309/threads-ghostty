const test=require('node:test')
const assert=require('node:assert/strict')
const t=require('../src/games/tetris')
const empty=()=>({...t.start(null,null),cells:Array(200).fill(0)})
const run=(b,keys)=>keys.reduce((n,k)=>t.key(n,k),b)

test('Every piece turns in place and comes back after four turns',()=>{
 for(let kind=0;kind<7;kind++){
   const sort=c=>c.map(String).sort()
   assert.equal(new Set(sort(t.shape(kind,1))).size,4)
   assert.deepEqual(sort(t.shape(kind,4)),sort(t.shape(kind)))
 }
})
test('Each group of seven pieces has every kind, pieces stay inside the walls',()=>{
 let b=t.start(null,null)
 const seen=[]
 for(let i=0;i<14;i++){
   seen.push(b.kind)
   for(const k of ['\x1b[D','\x1b[C'])for(let n=0;n<12;n++){b=t.key(b,k);assert.ok(t.free(b))}
   b=t.key({...b,cells:Array(200).fill(0)},' ')
 }
 for(const group of [seen.slice(0,7),seen.slice(7)])assert.deepEqual([...group].sort(),[0,1,2,3,4,5,6])
})
test('A full row is removed, rows above fall, and points follow the level',()=>{
 const b={...empty(),kind:0,turn:0,x:0,y:10,lines:10}
 b.cells.fill(3,190,200);b.cells.fill(0,190,194);b.cells[185]=5
 const next=t.key(b,' ')
 assert.equal(next.lines,11)
 assert.equal(next.cells[195],5)
 assert.equal(next.cells.filter(Boolean).length,1)
 assert.equal(next.score,200+2*8)
})
test('A turn next to the wall moves the piece in, a full board ends the game',()=>{
 let b={...empty(),kind:0,turn:1,x:-2,y:5}
 assert.ok(t.free(b))
 b=t.key(b,'\x1b[A')
 assert.equal(b.turn,2);assert.ok(t.free(b))
 b=empty()
 for(let i=0;i<40&&!b.over;i++)b=t.key(b,' ')
 assert.equal(t.done(b),'over')
 assert.equal(t.delay(b),0)
 assert.equal(run(b,[' ','p']),b)
})
test('A saved game opens paused, a damaged one is dropped, and it gets faster',()=>{
 const b=run(t.start(null,null),['\x1b[D',' ','\x1b[A'])
 assert.deepEqual(t.restore(JSON.parse(JSON.stringify(b))),{...b,paused:true})
 for(const bad of [null,{},{...b,bag:[]},{...b,cells:[1]},{...b,x:50},{...b,cells:Array(200).fill(1)}])assert.equal(t.restore(bad),null)
 assert.ok(t.delay({...empty(),lines:50})<t.delay(empty()))
})
test('The board fits normal, narrow and short windows',()=>{
 const b=t.start(null,null)
 for(const [w,h,height] of [[82,34,22],[26,30,22],[26,14,12],[12,12,12]]){
   const v=t.view(b,w,h)
   assert.ok(v.width<=w&&v.height===height,w+'x'+h)
   for(const r of v.rows)assert.ok(r.replace(/\x1b\[[\d;]*m/g,'').length<=v.width+2)
 }
})
