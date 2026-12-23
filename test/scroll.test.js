const test=require('node:test')
const assert=require('node:assert/strict')
const {pacer,screen}=require('../src/ui/screen')
const {placements,placeholders}=require('../src/ui/pictures')

test('Scroll events draw at once, then share one frame, and flush before other keys',t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 let time=0,draws=0
 const pace=pacer(()=>{draws++;pace.drawn()},16,()=>time)
 pace.request()
 assert.equal(draws,1)
 time=4
 for(let i=0;i<20;i++)pace.request()
 assert.equal(draws,1)
 t.mock.timers.tick(12)
 assert.equal(draws,2)
 pace.request();pace.flush();pace.flush()
 assert.equal(draws,3)
 t.mock.timers.tick(100)
 assert.equal(draws,3)
})

test('A frame rewrites only changed rows and redraws everything after a reset',()=>{
 const s=screen()
 assert.match(s.frame(['a','b','c']),/^\x1b\[\?2026h.*\x1b\[\?2026l$/)
 assert.equal(s.frame(['a','b','c']),'')
 assert.equal(s.frame(['a','x','c']),'\x1b[?2026h\x1b[2;1H\x1b[2Kx\x1b[?2026l')
 s.reset()
 assert.match(s.frame(['a','x','c']),/a.*x.*c/)
})

test('Scrolling moves a picture without sending its bytes again',()=>{
 const p=placements(),data=Buffer.alloc(9000,1)
 const area={src:'u',x:3,y:5,cols:20,rows:5}
 assert.match(p.draw([{...area,data}]),/a=T/)
 const moved=p.draw([{...area,y:4,data}])
 assert.match(moved,/^\x1b\[4;3H\x1b_Ga=p,i=310000,p=1,/)
 assert.ok(moved.length<100)
 assert.match(p.draw([]),/a=d,d=i,i=310000/)
 assert.equal(p.draw([]),'')
 assert.match(p.draw([{...area,data}]),/a=p/)
 assert.match(p.clear(),/a=d,d=I,i=310000/)
 assert.match(p.draw([{...area,data}]),/a=T/)
})

test('tmux gets wrapped picture commands once and one placeholder per cell',()=>{
 const p=placeholders(),area={src:'u',cols:8,rows:2,data:Buffer.alloc(9000,1)}
 const rows=p.cells('u',8,2)
 assert.equal(rows.length,2)
 assert.equal([...rows[1].matchAll(/\u{10EEEE}\u030D/gu)].length,8)
 assert.match(rows[0],/^\x1b\[38;2;4;186;240m/)
 const seq=p.draw([area])
 assert.match(seq,/^\x1bPtmux;\x1b\x1b_Gp=1,U=1,a=T,f=100,i=310000,/)
 assert.equal(seq.replace(/\x1bPtmux;\x1b\x1b_G[^\x1b]*\x1b\x1b\\\x1b\\/g,''),'')
 assert.equal(p.draw([area]),'')
 assert.match(p.draw([{...area,cols:4}]),/a=p,U=1,i=310000/)
 assert.match(p.forget('u'),/a=d,d=I,i=310000/)
 assert.equal(p.clear(),'')
})

test('A video length that arrives late fills in without adding or replacing posts',()=>{
 const {insert}=require('../src/feed/paging')
 const feed={items:new Map()},post={url:'https://www.threads.com/@a/post/1',body:'Bài'}
 insert(feed,[{...post,video:0}])
 insert(feed,[{...post,body:'Khác',video:93}])
 assert.deepEqual([...feed.items.values()],[{...post,video:93}])
 const plain={items:new Map([[post.url,{...post}]])}
 insert(plain,[{...post,video:93}])
 assert.equal(plain.items.get(post.url).video,undefined)
})
