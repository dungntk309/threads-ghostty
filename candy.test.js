const test=require('node:test')
const assert=require('node:assert/strict')
const c=require('./candy')
// No match and no ready move: neighbours always differ in a repeating pattern.
const calm=Array.from({length:64},(_,i)=>1+(i%8+Math.floor(i/8)*2)%5)
const board=cells=>({...c.start(null,null),cells})

test('New boards have no ready match but always a move',()=>{
 for(let i=0;i<200;i++){
   const {cells}=c.start(null,null)
   assert.equal(c.matches(cells).length,0)
   const pair=c.hint(cells)
   assert.ok(c.matches(c.swapped(cells,pair)).length>=3)
 }
})
test('Matches cover rows, columns and crossings, but never wrap to the next line',()=>{
 let cells=[...calm]
 for(const i of [0,1,2,8,16])cells[i]=6
 assert.deepEqual(c.matches(cells),[0,1,2,8,16])
 cells=[...calm]
 for(const i of [6,7,8])cells[i]=6
 assert.deepEqual(c.matches(cells),[])
})
test('A useless swap goes back for free, a match scores, falls and costs one move',()=>{
 const start=c.start(null,null),pair=c.hint(start.cells)
 let bad
 for(let i=0;i<63&&!bad;i++)if(i%8<7&&start.cells[i]!==start.cells[i+1]&&!c.matches(c.swapped(start.cells,[i,i+1])).length)bad=i
 let b=c.click(c.click(start,bad),bad+1)
 assert.ok(c.delay(b)>0)
 b=c.step(b)
 assert.deepEqual([b.cells,b.moves,c.delay(b)],[start.cells,30,0])
 b=c.click(c.click(start,pair[0]),pair[1])
 assert.equal(b.moves,29)
 assert.equal(c.click(b,5),b)
 let falls=0
 while(c.delay(b)){b=c.step(b);falls++;assert.equal(b.cells.length,64)}
 assert.ok(falls>=2&&b.score>=30&&b.best===b.score)
 assert.ok(!b.cells.includes(0)&&!c.matches(b.cells).length&&c.hint(b.cells))
})
test('Enter and an arrow swap, a full game ends after 30 moves, resting boards are restored',()=>{
 for(let game=0;game<20;game++){
   let b=c.start(null,null)
   while(!c.done(b)){
     const [from,to]=c.hint(b.cells)
     b=c.settle(c.key(c.key({...b,cursor:from},'\r'),to-from===1?'\x1b[C':'\x1b[B'))
     const saved=c.restore(JSON.parse(JSON.stringify(b)))
     assert.deepEqual(saved.cells,b.cells)
   }
   assert.equal(b.moves,0)
   assert.equal(c.click(b,3),b)
 }
 for(const bad of [null,{},{...c.start(null,null),cells:Array(64).fill(1)},{...c.start(null,null),moves:99}])assert.equal(c.restore(bad),null)
})
test('The board fits its window',()=>{
 for(const [w,h] of [[82,34],[34,17],[26,12],[18,10]]){
   const v=c.view(board(calm),w,h)
   assert.ok(v.width<=w&&v.height<=h,w+'x'+h)
 }
})
