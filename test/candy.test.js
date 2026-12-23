const test=require('node:test')
const assert=require('node:assert/strict')
const c=require('../src/games/candy')
// No match and no ready move: neighbours always differ in a repeating pattern.
const calm=Array.from({length:64},(_,i)=>1+(i%8+Math.floor(i/8)*2)%5)
// Level 11 has six kinds and only asks for points.
const LEVEL=10,MOVES=c.LEVELS[LEVEL].moves
const board=cells=>({...c.start(null,{level:LEVEL}),cells})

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
 assert.deepEqual([b.cells,b.moves,c.delay(b)],[start.cells,c.LEVELS[0].moves,0])
 b=c.click(c.click(start,pair[0]),pair[1])
 assert.equal(b.moves,c.LEVELS[0].moves-1)
 assert.equal(c.click(b,5),b)
 let falls=0
 while(c.delay(b)){b=c.step(b);falls++;assert.equal(b.cells.length,64)}
 assert.ok(falls>=2&&b.score>=30)
 assert.ok(!b.cells.includes(0)&&!c.matches(b.cells).length&&c.hint(b.cells))
})
test('Enter and an arrow swap, every level can be played to its end, resting boards are restored',()=>{
 for(let level=0;level<c.LEVELS.length;level++){
   const best=c.LEVELS.map((_,i)=>i<level?1:0)
   let b=c.start(null,{level,best})
   while(!c.done(b)){
     const [from,to]=c.hint(b.cells)
     b=c.settle(c.key(c.key({...b,cursor:from},'\r'),to-from===1?'\x1b[C':'\x1b[B'))
     const saved=c.restore(JSON.parse(JSON.stringify(b)))
     assert.deepEqual([saved.cells,saved.level,saved.jelly,saved.got],[b.cells,b.level,b.jelly,b.got])
   }
   assert.equal(b.moves,0)
   assert.equal(c.done(b),c.met(b)?'won':'over')
   assert.equal(b.best[level],c.met(b)?b.score:0)
   assert.equal(c.click(b,3),b)
 }
 for(const bad of [null,{}])assert.equal(c.restore(bad),null)
 // A damaged board starts again without losing the levels already won.
 const best=c.LEVELS.map((_,i)=>i<3?900:0),good=c.start(null,{level:2,best})
 for(const bad of [{cells:Array(64).fill(1)},{moves:99},{power:[9]},{jelly:null},{got:[]}]){
   const b=c.restore({...good,...bad})
   assert.deepEqual([b.level,b.best,b.moves,b.score],[2,best,c.LEVELS[2].moves,0])
 }
 // A level that is still locked cannot be opened through a save.
 assert.equal(c.restore({...good,level:20}).level,3)
})
test('The board fits its window',()=>{
 for(const [w,h] of [[82,34],[34,17],[26,12],[18,10]]){
   const v=c.view(board(calm),w,h)
   assert.ok(v.width<=w&&v.height<=h,w+'x'+h)
 }
})

const set=(changes,power={})=>{
 const b=board([...calm])
 for(const [i,v] of Object.entries(changes))b.cells[i]=v
 for(const [i,v] of Object.entries(power))b.power[i]=v
 return b
}
const swap=(b,from,to)=>c.click(c.click(b,from),to)
test('Four, five and L shapes leave the right special candy where the player moved',()=>{
 // Each case moves the candy at 'from' into a gap in the pattern.
 for(const [cells,from,to,cell,power] of [
   [[24,25,27,18],18,26,6,c.ROW],
   [[2,10,26,19],19,18,6,c.COLUMN],
   [[24,25,27,28,18],18,26,c.RAINBOW,0],
   [[24,25,34,42,18],18,26,6,c.BOMB]
 ]){
   const start=set(Object.fromEntries(cells.map(i=>[i,6])))
   assert.equal(c.matches(start.cells).length,0)
   const next=c.step(swap(start,from,to))
   assert.deepEqual([next.cells[to],next.power[to]],[cell,power])
   assert.equal(next.moves,MOVES-1)
   assert.ok(next.note)
 }
})
test('Powers clear a row, a column or a square, and set each other off',()=>{
 const popped=power=>swap(set({24:6,25:6,18:6},power),18,26).pop
 assert.deepEqual(popped({}),[24,25,26])
 assert.deepEqual(popped({24:c.ROW}),[24,25,26,27,28,29,30,31])
 assert.deepEqual(popped({24:c.COLUMN}),[0,8,16,24,25,26,32,40,48,56])
 assert.deepEqual(popped({25:c.BOMB}),[16,17,18,24,25,26,32,33,34])
 assert.deepEqual(popped({24:c.ROW,30:c.COLUMN}),[6,14,22,24,25,26,27,28,29,30,31,38,46,54,62])
})
test('Special candies react when swapped with each other, without a match',()=>{
 let b=set({27:c.RAINBOW})
 const kind=b.cells[28],same=b.cells.flatMap((v,i)=>v===kind&&i!==28?[i]:[])
 assert.deepEqual(swap(b,27,28).pop,[...same,27,28].sort((x,y)=>x-y))
 assert.equal(swap(set({27:c.RAINBOW,28:c.RAINBOW}),27,28).pop.length,64)
 assert.ok(swap(set({27:c.RAINBOW},{28:c.ROW}),27,28).pop.length>same.length+2)
 b=swap(set({},{27:c.ROW,28:c.ROW}),27,28)
 assert.equal(b.pop.length,15)
 assert.equal(b.moves,MOVES-1)
 b=swap(set({},{27:c.ROW}),27,28)
 assert.equal(b.pop,null)
 b=c.step(b)
 assert.equal(b.power[27],c.ROW)
})
test('Special candies survive a save, show their mark, and old saves still open',()=>{
 const b={...set({10:c.RAINBOW},{0:c.ROW,1:c.COLUMN,2:c.BOMB}),style:1,best:c.LEVELS.map((_,i)=>i<LEVEL?1:0),note:''}
 assert.deepEqual(c.restore(JSON.parse(JSON.stringify(b))),b)
 // Saves from before levels hold one game with a single best score.
 const old=c.restore({cells:calm,power:Array(64).fill(0),cursor:3,moves:12,score:400,best:5000,style:2})
 assert.deepEqual([old.level,old.style,old.score,old.best.some(Boolean)],[0,2,0,false])
 for(const [w,h,marks] of [[80,34,[/←..→/,/↑..↓/,/\(..\)/,/🌈/]],[26,12,[/..↔/,/..↕/,/..\)/,/🌈/]]]){
   const v=c.view({...b,cursor:60},w,h),text=v.rows[1].replace(/\x1b\[[\d;]*m/g,'')+v.rows[w===80?3:2]
   for(const mark of marks)assert.match(text,mark)
 }
})

test('t changes only the pictures, keeps them for the next game, and all fit two columns',()=>{
 const width=require('string-width').default
 for(const {icons} of c.THEMES){
   assert.equal(new Set(icons).size,8)
   for(const icon of icons)assert.deepEqual([icon.length,width(icon)],[2,2],icon)
 }
 const first=c.start(null,null)
 let b=first
 for(let i=1;i<=c.THEMES.length;i++){
   b=c.key(b,'t')
   assert.deepEqual([b.cells,b.moves,b.style],[first.cells,c.LEVELS[0].moves,i%c.THEMES.length])
   for(const [w,h] of [[80,34],[26,12],[18,10]]){
     const v=c.view(b,w,h)
     for(const line of v.rows)assert.equal(width(line),v.width)
   }
 }
 b=c.key(b,'t')
 assert.equal(c.start(null,b).style,1)
 assert.equal(c.restore(JSON.parse(JSON.stringify(b))).style,1)
 assert.equal(c.restore({...b,style:99}).style,0)
 // Saves from before the test table became the default had a 'theme'.
 const {style,...older}=b
 assert.deepEqual([c.restore({...older,theme:3}).style,first.style],[0,0])
})

const plain=rows=>rows.map(row=>row.replace(/\x1b\[[\d;]*m/g,''))
test('Goals count candies and jelly, and spare moves turn into striped candies and points',()=>{
 // Level 2 collects candies of kind 1, level 4 clears jelly in the middle.
 let b={...c.start(null,{level:1}),cells:[...calm]}
 for(const i of [24,25,18])b.cells[i]=1
 b=c.step(swap(b,18,26))
 assert.equal(b.got[1],3)
 b={...c.start(null,{level:3}),cells:[...calm]}
 const layers=b.jelly.reduce((a,n)=>a+n)
 for(const i of [24,25,18])b.cells[i]=6
 b=c.step(swap(b,18,26))
 assert.deepEqual([b.jelly[26],b.jelly.reduce((a,n)=>a+n)],[0,layers-1])
 // Meeting the goal ends the level at rest, whatever is left.
 b={...c.start(null,{level:3}),cells:[...calm],jelly:Array(64).fill(0),moves:7,score:100}
 assert.ok(c.delay(b)>0)
 assert.equal(c.click(b,0),b)
 const end=c.step(b)
 assert.deepEqual([end.moves,end.score],[0,100+7*50])
 b=c.settle(end)
 assert.equal(c.done(b),'won')
 assert.equal(b.best[3],b.score)
 assert.match(c.status(b),/Qua màn 4.*Enter để sang màn 5/)
})
test('Enter goes on after a win and tries again after a loss, a worse score keeps the best',()=>{
 const best=c.LEVELS.map((_,i)=>i<5?9999:0),jelly=Array(64).fill(0)
 const last={...c.start(null,{level:3,best}),cells:[...calm],jelly,moves:1}
 const won=c.settle(last)
 assert.equal(won.best[3],9999)
 assert.deepEqual([c.key(won,'\r').level,c.key(won,'\r').score],[4,0])
 const lost={...last,jelly:Array(64).fill(1),moves:0}
 assert.equal(c.done(lost),'over')
 assert.deepEqual([c.key(lost,'\r').level,c.key(lost,'\r').moves],[3,c.LEVELS[3].moves])
 const end={...won,level:c.LEVELS.length-1,score:99999,got:Array(8).fill(99)}
 assert.match(c.status(end),/phá đảo/)
 assert.notEqual(c.key(end,'\r').map,null)
})
test('The map opens only reached levels and asks before dropping a game',()=>{
 const width=require('string-width').default
 const best=c.LEVELS.map((_,i)=>i<8?99999:0)
 let b=c.key({...c.start(null,{level:8,best}),moves:5},'s')
 assert.equal(b.map,8)
 assert.match(c.info(b),/8\/30 màn.*24\/90/)
 assert.equal(c.click(b,9).level,8)
 assert.match(c.status(c.click(b,9)),/chưa mở/)
 assert.equal(c.click(b,8).map,null)
 const asked=c.click(b,2)
 assert.deepEqual([asked.level,asked.moves],[8,5])
 assert.match(c.status(asked),/lần nữa/)
 const opened=c.click(asked,2)
 assert.deepEqual([opened.level,opened.map,opened.best],[2,null,best])
 b=c.key(c.key(b,'\x1b[A'),'\x1b[D')
 assert.equal(b.map,1)
 assert.equal(c.key(b,'s').map,null)
 for(const [w,h] of [[82,34],[34,17],[26,12],[18,10]]){
   const v=c.view(b,w,h)
   assert.ok(v.width<=w&&v.height<=h,w+'x'+h)
   for(const line of v.rows)assert.equal(width(line),v.width)
   assert.match(plain(v.rows).join(''),/30/)
 }
})
test('Every level has goals to reach and stars that go up',()=>{
 c.LEVELS.forEach((l,i)=>{
   assert.ok(l.score||l.collect||l.jelly)
   assert.ok(l.two>(l.score||0)&&l.three>l.two,'level '+(i+1))
   assert.deepEqual([c.stars(i,0),c.stars(i,1),c.stars(i,l.two),c.stars(i,l.three)],[0,1,2,3])
 })
})
