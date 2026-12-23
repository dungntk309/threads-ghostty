const test=require('node:test')
const assert=require('node:assert/strict')
const s=require('../src/games/sokoban')
const ARROW={u:'\x1b[A',d:'\x1b[B',r:'\x1b[C',l:'\x1b[D'}
const run=(b,path)=>[...path.toLowerCase()].reduce((n,c)=>s.key(n,ARROW[c]),b)
const upTo=level=>s.LEVELS.map((_,i)=>i<level?500:0)
// One full solution for each level.
const SOLUTIONS=[
 'RdrUUruLL',
 'RRurDlddrruLdlUruLL',
 'LdlluRdrUrUdlU',
 'UluuRDDurruLL',
 'LLruulldRddlUrrUldlU',
 'DulldRdRluurDrDL',
 'DurrdLdLLrruulDrdLdllUdrruL',
 'URlluurDlddrruLrdrUlldlUrrrUdlllU',
 'UdllUdrruUddlluUrrUdllUluRddrruUddlluuR',
 'DrrrddlUdllURuRlddrUrUdlluRlL',
 'RdrdrruLruulDrddllluuRDuRurrddldlLrruUlldRuuR',
 'RdrrUdlluUddrruLdlluurUldddrUrrUdllUdrruUddllluuuRlddrU',
 'UluLrdrruLUddlluRdrruulUrdddlUlldlUrrrUdlllUdrrruruuLrddldllluU',
 'DulldRdRluurDlddrrruuLLrrddlUruLddlluUddrruuLuLLrrdrddlluUrrdLulluL',
 'RUldddrUluurUldddrUdrruLLUlDuuuRDDldlddrUUdrruLuuuR',
 'DrrddLUddlluuRuRRddldlUrUdlluRuRlddrrurUUddldlluurRddlUluRdrrUdlU',
 'LUruuulllddddRluuuurrrdLrddlUruulllddddrdrUruulUrdddllluuuRldddrrruuuuLrddddllluuurRurDDlulldddrrUUruLdddrUldlluuuuRlddddrruuuLuR',
 'DldDRluurDrDulldRdRRlluurDlddrruLrdrUlldlUdlUrrrrUdlllUdlUUdrruLrddrruUU',
 'LuurrrddLurrrdLullulldddlUUrurrddLruulldlddrUrruullulDrrrddllUUrrrdrdLLuullluRdddlUrurrddLruulldlddrUrruullulDDurrrddllUluurRRRRlllllddrU',
 'RldlluRUddrruLrdrruLLdllluurUldddrUUddrruLdlluuuuRlddrUldddrUluurrUdllddrUluuRRluRldlddrUruuRRRlllddlU',
 'DDrddlULLLrrrUdlllUdrrruUddlllulldRRRRlllddrrUdlluuuuurrrRddrddlUlLddlluuuuurrrrdDrdLuuulllldddddrruuLrddlluUluuurrrrrdddLruuullllldddrruLuurrrrdddlLddlluulUrrUruL',
 'DLddrUluLrdrruLuullddLdRluullddRRuuurrrddLruulllddLuurrrrddlLrrddlUruuulllldddrRuLuurrrddLLrrddlUruLdllUdrruruulldLddrUldllUdrrurU',
 'DRdLrdrrULrULuurDDlddlluLruRlddrruLrUruulDDlddlluLrdrruLrdrrULulldLrurrdLdllllUUddrruLrdrruLL',
 'LDDuuLrddlUddlluuRRUruulDlDurrdLdddlluuRlddrrurUUddldlluurRuulDrdddlluuRlddrrurrdLLuUluurDrDDldLrurrdLuuuluurDDDDlU',
 'LLUUUruLddddrruLUlulldddRRlluuurrurDllldddrrUdlluuurruLdldddrruUddlluuururrdLLrdddlluluuuRDrrddrrdLLuuurDlddrruLululllddrdRRRuulullDurrrdddlUUruLLLulDDuurR',
 'ULLrrddlUUluurrDulllulldddrRlluuurrrrdrdLddrUluullulldddrrRllluuurrrrddDrddlUUlllluuurrrrdrDulllulldddrrddlUrurUUlulldddRRlluuurrdrrrdLddrUluullulldddrrRllluuurrdrrdDrddlUUlllluuurrdrrrDDuuluLrdrddlUdlUrU',
 'UUluuurrrrDLullldddrrrrUdlllddrrrUdllluuluurDldRuuurrdRlLrrdrruLLullllddrdddrrruUddllluuluuurDurrrdLullldddrddrrruuUdddllluuluurDDDuuuurrdRddddllLrrruuurruLdldddllluuuuurrdLullddrdddrrruuuruLLulllddrUddddrrruuuulLrrddddllluuluuuRR',
 'LULLdRRlllUUluurDrDulldRdRRRllluurDlddrruLrrUrrdLLLdllUUddrruLrruruulDDrdLdlluuuLdlUrrdddrruLdllUdrruLuLrddlUU',
 'RRRDDDrrddlULLrrruLdlldlluRuurrurDDrddlUlLrUdrruLuLrddlldlluRRRUruulDDrrddlULuurDldLdlluRuuRRddLdlUrrurrdLLuuurDDldRlL',
 'DRdRluuRDrrddlUruuLLdldRlulldRRuUrrrdLLrrddlUUlullddrRurrddlUruuLLLUluRddrddlluUrrdLrdrUruLdlluuuRlddlUruLrdddrruLdldlUrUdlUrU'
]
test('Every level has one player, as many boxes as goals, closed walls and a solution',()=>{
 assert.equal(SOLUTIONS.length,s.LEVELS.length)
 s.LEVELS.forEach((level,i)=>{
   assert.equal(level.boxes.length,level.goals.size)
   let b=s.start(null,{level:i,best:upTo(i)})
   assert.equal(s.done(b),'')
   b=run(b,SOLUTIONS[i])
   assert.equal(b.path,SOLUTIONS[i])
   assert.equal(s.done(b),'won','level '+(i+1))
   assert.equal(b.best[i],SOLUTIONS[i].length)
   assert.equal(s.key(b,ARROW.l),b)
   if(i+1<s.LEVELS.length)assert.equal(s.key(b,'\r').level,i+1)
   else assert.equal(s.key(b,'\r').map,i)
 })
})
test('Undo returns through every step, and a worse result keeps the best',()=>{
 const path=SOLUTIONS[12].slice(0,-1),first=s.start(null,{level:12,best:upTo(12)}),seen=[first]
 for(const c of path)seen.push(run(seen.at(-1),c))
 let b=seen.at(-1)
 while(seen.length){assert.deepEqual(b,seen.pop());b=s.key(b,'u')}
 assert.deepEqual(b,first)
 assert.equal(run({...s.start(null,null),best:[3,...upTo(0).slice(1)]},SOLUTIONS[0]).best[0],3)
})
test('Walls and two boxes in a row block the way',()=>{
 for(let i=0;i<s.LEVELS.length;i++){
   let b=s.start(null,{level:i,best:upTo(i)})
   const {walls}=s.LEVELS[i]
   for(let n=0;n<400;n++){
     b=run(b,'lrud'[Math.floor(Math.random()*4)])
     assert.ok(!walls.has(b.player)&&!b.boxes.includes(b.player)&&!b.boxes.some(x=>walls.has(x)))
     assert.equal(new Set(b.boxes).size,b.boxes.length)
   }
 }
})
test('A click walks to a free cell and pushes only the box next to the player',()=>{
 const b=s.start(null,{level:12,best:upTo(12)}),{walls,cols}=s.LEVELS[12]
 for(let i=0;i<cols*s.LEVELS[12].rows;i++){
   const next=s.click(b,i),near=[1,-1,cols,-cols].includes(i-b.player)
   if(walls.has(i))assert.equal(next,b)
   else if(!near){assert.deepEqual(next.boxes,b.boxes);assert.ok(next.player===i||next===b)}
 }
})
test('Saves are replayed, damaged ones keep the levels already won',()=>{
 const b=run(s.start(null,{level:4,best:upTo(4)}),SOLUTIONS[4].slice(0,8))
 assert.deepEqual(s.restore(JSON.parse(JSON.stringify(b))),b)
 for(const path of [null,'xyz','LLLLLLLLLLLL']){
   const again=s.restore({...b,path})
   assert.deepEqual([again.level,again.path,again.best],[4,'',b.best])
 }
 assert.equal(s.restore(null),null)
})
test('Every level and the map fit their window',()=>{
 for(let i=0;i<s.LEVELS.length;i++)for(const [w,h] of [[82,34],[32,20],[18,10]]){
   const b=s.start(null,{level:i,best:upTo(i)})
   for(const v of [s.view(b,w,h),s.view({...b,style:1},w,h,null,true),s.view(s.key(b,'s'),w,h)]){
     assert.ok(v.width<=w&&v.height<=h,[i,w,h,v.width,v.height].join())
     for(const r of v.rows)assert.equal(r.replace(/\x1b\[[\d;]*m/g,'').length,v.width)
   }
 }
})
