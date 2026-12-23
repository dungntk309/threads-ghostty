const test=require('node:test')
const assert=require('node:assert/strict')
const s=require('../src/games/snake')
const UP='\x1b[A',DOWN='\x1b[B',RIGHT='\x1b[C',LEFT='\x1b[D'
const fresh=changes=>({...s.start(null,null),paused:false,food:0,...changes})
const steps=(b,n)=>{while(n--)b=s.step(b);return b}

test('It waits for an arrow, moves, eats, grows and speeds up',()=>{
 let b=s.start(null,null)
 assert.equal(s.delay(b),0)
 b=s.key({...b,food:b.body[0]+2},RIGHT)
 const before=s.delay(b)
 assert.ok(before>0)
 b=steps(b,2)
 assert.deepEqual([b.body.length,b.score,b.best],[4,10,10])
 assert.ok(!b.body.includes(b.food)&&s.delay(b)<before)
 assert.equal(steps(b,1).body.length,4)
})
test('It cannot turn back into itself, and two quick turns both count',()=>{
 const b=fresh(),[head]=b.body
 assert.equal(steps(s.key(b,LEFT),1).body[0],head+1)
 const turned=steps(s.key(s.key(s.key(b,UP),LEFT),DOWN),2)
 assert.equal(turned.body[0],head-s.COLS-1)
 assert.equal(turned.over,false)
})
test('Walls and its own body end the game, the leaving tail does not',()=>{
 assert.equal(steps(fresh(),s.COLS).over,true)
 // A square of four cells: the head follows its own tail.
 const chase=fresh({body:[22,21,41,42],dir:s.RIGHT})
 assert.equal(steps(s.key(chase,DOWN),1).over,false)
 const longer=fresh({body:[22,21,41,42,43],dir:s.RIGHT})
 const end=steps(s.key(longer,DOWN),1)
 assert.equal(end.over,true)
 assert.equal(s.key(end,UP),end)
 assert.equal(s.delay(end),0)
})
test('Filling the board wins',()=>{
 // A path that covers every cell, with the last one in front of the head.
 const path=Array.from({length:s.ROWS},(_,y)=>Array.from({length:s.COLS},(_,x)=>y*s.COLS+(y%2?s.COLS-1-x:x))).flat()
 const [food,...body]=path
 const b=steps(fresh({body,dir:s.LEFT,food}),1)
 assert.deepEqual([b.over,b.food,b.body.length],[true,null,s.COLS*s.ROWS])
 assert.match(s.status(b),/thắng/)
 assert.ok(s.restore(JSON.parse(JSON.stringify(b))))
})
test('A save opens paused, a damaged one is dropped, and the board fits',()=>{
 const b=steps(s.key(fresh(),UP),3)
 assert.deepEqual(s.restore(JSON.parse(JSON.stringify(b))),{...b,paused:true})
 for(const bad of [null,{},{...b,body:[1]},{...b,body:[1,2,2]},{...b,body:[1,2,9]},{...b,food:b.body[0]},{...b,dir:[1,1]}])assert.equal(s.restore(bad),null)
 for(const [w,h,height] of [[82,34,14],[32,34,7],[20,8,7]]){
   const v=s.view(b,w,h),drawn=s.view(s.key(b,'t'),w,h,null,true)
   assert.ok(drawn.width<=w&&drawn.height<=h&&!!drawn.image===w>=40)
   assert.ok(v.width<=w&&v.height===height&&!v.image)
   for(const r of v.rows)assert.equal(r.replace(/\x1b\[[\d;]*m/g,'').length,v.width)
 }
})
