const test=require('node:test')
const assert=require('node:assert/strict')
const {slide,over,start,move,undo,restore,view}=require('../src/games/game')
const row=(...line)=>[...line,...Array(12).fill(0)]
const first=(cells,d)=>slide(cells,d).cells.slice(0,4)

test('Each tile merges once per move, starting from the side it moves to',()=>{
 assert.deepEqual(first(row(2,2,2,0),'left'),[4,2,0,0])
 assert.deepEqual(first(row(2,2,2,0),'right'),[0,0,2,4])
 assert.deepEqual(first(row(2,2,4,0),'left'),[4,4,0,0])
 assert.deepEqual(first(row(2,0,2,4),'left'),[4,4,0,0])
 assert.equal(slide(row(2,2,4,4),'left').gained,12)
 const column=Array(16).fill(0);column[0]=column[4]=column[8]=2
 assert.deepEqual([0,4,8,12].map(i=>slide(column,'up').cells[i]),[4,2,0,0])
 assert.deepEqual([0,4,8,12].map(i=>slide(column,'down').cells[i]),[0,0,2,4])
})
test('A move adds one tile, a blocked move changes nothing, undo goes back one step',()=>{
 const game={cells:row(2,2,0,0),score:0,best:3,prev:null}
 assert.equal(move(game,'up'),game)
 const next=move(game,'left',()=>0)
 assert.deepEqual([next.cells.filter(Boolean).length,next.score,next.best],[2,4,4])
 assert.deepEqual(undo(next),{...game,best:4})
 assert.deepEqual(undo(start(null,next)).cells,next.cells)
 assert.equal(over([2,4,2,4,4,2,4,2,2,4,2,4,4,2,4,2]),true)
 assert.equal(over([2,4,2,4,4,2,4,2,2,4,2,4,4,2,4,4]),false)
})
test('Only a real position is restored, and the board fits its space',()=>{
 const game=move({cells:row(2,2,0,0),score:0,best:9,prev:null},'left')
 assert.deepEqual(restore(JSON.parse(JSON.stringify(game))),game)
 for(const bad of [null,{cells:[3],score:0},{cells:row(3,0,0,0),score:0}])assert.equal(restore(bad),null)
 const big={cells:row(131072,2,4,8),score:1,best:1,prev:null}
 for(const [w,h] of [[82,34],[40,17],[30,9],[24,6]]){
   const shown=view(big,w,h)
   assert.ok(shown.width<=w&&shown.height<=h,w+'x'+h)
   assert.equal(shown.rows[0].replace(/\x1b\[[\d;]*m/g,'').length,shown.width)
   // Lines and colored numbers only, never a filled background.
   assert.doesNotMatch(shown.rows.join(''),/48;5|\x1b\[(?:4|10)\d/)
 }
})
test('Cells stay close to square at every window size',()=>{
 const game={cells:row(2,4,8,16),score:0,best:0,prev:null}
 for(let w=21;w<=82;w++)for(let h=9;h<=40;h++){
   const {width,height}=view(game,w,h)
   assert.ok(width<=w&&height<=h,w+'x'+h)
   // Measured in Ghostty: one character is 17 by 37 pixels.
   const ratio=(width-1)*17/((height-1)*37)
   assert.ok(ratio>.87&&ratio<1.17,w+'x'+h+' '+ratio)
 }
})
