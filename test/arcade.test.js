const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const mines=require('../src/games/mines'),sudoku=require('../src/games/sudoku'),{arcade}=require('../src/games/arcade')
const small=mines.variants[0]
const plain=rows=>rows.map(r=>r.replace(/\x1b\[[\d;]*m/g,'')).join('\n')

test('The first cell and its neighbours are never mines, for every start',()=>{
 for(const size of mines.variants)for(let i=0;i<size.cols*size.rows;i++){
   const board=mines.reveal(mines.start(size),i,size)
   assert.equal(board.mines.filter(Boolean).length,size.count)
   assert.ok([i,...mines.around(i,size)].every(n=>!board.mines[n]&&board.open[n]))
 }
})
test('Flags block opening, a number opens its neighbours, a mine loses, the rest wins',()=>{
 const layout=Array(81).fill(0)
 layout[0]=layout[80]=1
 const base={...mines.start(small),mines:layout}
 const flagged=mines.flag(base,0)
 assert.equal(mines.reveal(flagged,0,small),flagged)
 const one=mines.reveal(flagged,10,small)
 assert.equal(one.open.filter(Boolean).length,1)
 assert.equal(mines.done(mines.reveal(one,10,small)),'won')
 const wrong=mines.reveal(mines.flag(mines.reveal(base,10,small),1),10,small)
 assert.equal(mines.done(wrong),'lost')
 assert.equal(mines.reveal(wrong,50,small),wrong)
})
test('Every level gives a puzzle with one solution',()=>{
 for(const level of sudoku.variants)for(let n=0;n<5;n++){
   const {puzzle}=sudoku.start(level)
   assert.equal(sudoku.solve(puzzle).length,1)
   assert.ok(puzzle.filter(Boolean).length>=level.clues)
 }
})
test('Sudoku keeps given numbers, marks duplicates, undoes and detects the end',()=>{
 let board=sudoku.start(sudoku.variants[0])
 const answer=sudoku.solve(board.puzzle)[0]
 const given=board.puzzle.findIndex(Boolean),empty=board.puzzle.indexOf(0)
 board={...board,cursor:given}
 assert.equal(sudoku.key(board,'x'),board)
 board={...board,cursor:empty}
 const wrong=board.puzzle.slice(empty-empty%9,empty-empty%9+9).find(Boolean)
 const bad=sudoku.key(board,String(wrong))
 assert.ok(sudoku.conflicts(bad.values).has(empty))
 assert.deepEqual(sudoku.key(bad,'u').values,board.values)
 const note=sudoku.key(sudoku.key(sudoku.key(board,'n'),'3'),'7')
 assert.deepEqual([note.values[empty],sudoku.noted(note.notes[empty])],[0,[3,7]])
 answer.forEach((v,i)=>{if(!board.puzzle[i])board=sudoku.key({...board,cursor:i},String(v))})
 assert.equal(sudoku.done(board),'won')
})
test('Games are saved, time counts only while open, and progress needs a second r',t=>{
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ghostty-game-'))
 t.after(()=>fs.rmSync(dir,{recursive:true}))
 const read=id=>JSON.parse(fs.readFileSync(path.join(dir,id+'.json')))
 // A board from the first version of 2048.
 fs.writeFileSync(path.join(dir,'2048.json'),JSON.stringify({cells:[2,2,...Array(14).fill(0)],score:8,best:50,prev:null}))
 let time=0,games=arcade(dir,()=>time)
 games.key('\r')
 assert.match(plain(games.draw(80,30).rows),/Điểm 8 .*Cao nhất 50/)
 assert.deepEqual(games.key('2'),{app:2})
 games.key('m');games.key('j');games.key('\r')
 games.key('\r')
 const first=read('mines').boards.easy
 time+=5000
 games.key('r')
 assert.match(games.draw(80,30).status,/Nhấn r lần nữa/)
 assert.deepEqual(read('mines').boards.easy.open,first.open)
 games.leave()
 time+=60000
 games.resume();time+=1000
 assert.match(plain(games.draw(80,30).rows),/0:06/)
 games.key('m');games.key('j');games.key('\r')
 assert.equal(games.key('1'),undefined)
 games.leave()
 games=arcade(dir,()=>time)
 assert.match(plain(games.draw(80,30).rows),/▶ Sudoku/)
 games.key('k');games.key('\r')
 assert.match(plain(games.draw(80,30).rows),/0:06/)
 games.key('r');games.key('r')
 assert.equal(read('mines').boards.easy.mines,null)
})
test('Falling keeps its own time, pauses on leave or blur, and resumes with p',t=>{
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ghostty-game-'))
 t.after(()=>fs.rmSync(dir,{recursive:true}))
 let time=0
 const games=arcade(dir,()=>time)
 const saved=()=>JSON.parse(fs.readFileSync(path.join(dir,'tetris.json'))).boards.one
 for(const k of ['j','j','j','\r'])games.key(k)
 games.draw(80,40)
 assert.equal(games.wait(),800)
 time+=500
 games.key('\x1b[D');games.step()
 assert.equal(games.wait(),300)
 time+=300
 games.step()
 assert.equal(games.wait(),800)
 games.leave()
 assert.equal(games.wait(),null)
 const {y}=saved()
 games.resume()
 assert.match(games.draw(80,40).status,/tạm dừng/)
 time+=9000;games.step()
 games.key('p')
 assert.equal(games.wait(),800)
 games.blur()
 assert.equal(games.wait(),null)
 assert.equal(saved().y,y)
 games.key('p');games.key(' ');games.key('r')
 assert.match(games.draw(80,40).status,/Nhấn r lần nữa/)
})
test('z hides any game behind test output, stops its clock, and only z returns',t=>{
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ghostty-game-'))
 t.after(()=>fs.rmSync(dir,{recursive:true}))
 let time=0
 const games=arcade(dir,()=>time)
 for(const k of ['j','\r','\r'])games.key(k)
 time+=3000
 const before=plain(games.draw(80,34).rows)
 games.key('z')
 for(const k of ['\x1b','q','1','m','\r'])assert.equal(games.key(k),undefined)
 const page=games.draw(80,34)
 assert.equal(page.cover,true)
 assert.doesNotMatch(plain(page.rows)+page.title+page.help,/Dò mìn|Game|■/)
 assert.deepEqual([games.running(),games.wait()],[false,null])
 time+=60000
 games.key('z')
 assert.equal(plain(games.draw(80,34).rows),before)
})
test('A click reaches the cell under it, right click flags, a small window blocks input',t=>{
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ghostty-game-'))
 t.after(()=>fs.rmSync(dir,{recursive:true}))
 const games=arcade(dir)
 games.key('j');games.key('\r')
 for(const [w,h] of [[82,36],[60,13]]){
   const page=games.draw(w,h),cells=page.hits.filter(x=>x.cell!=null)
   assert.equal(new Set(cells.map(x=>x.cell)).size,81)
   games.click(cells.find(x=>x.cell===20),true)
   const shown=plain(games.draw(w,h).rows).split('\n'),at=cells.filter(x=>x.cell===20)
   assert.equal(shown[at[0].y1-1].slice(at[0].x1-1,at.at(-1).x2).trim(),w===82?'⚑':'■')
 }
 games.key('s')
 assert.match(plain(games.draw(60,13).rows),/quá nhỏ/)
 games.key('\r')
 assert.equal(games.running(),false)
})
