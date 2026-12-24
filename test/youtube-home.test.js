const test=require('node:test')
const assert=require('node:assert/strict')
const {home}=require('../src/feed/youtube-home')
const {youtube}=require('../src/feed/youtube')
const signal=new AbortController().signal
const pause=async()=>{}
const card=(contentId,type='VIDEO')=>({richItemRenderer:{content:{lockupViewModel:{contentType:'LOCKUP_CONTENT_TYPE_'+type,contentId,
 metadata:{lockupMetadataViewModel:{title:{content:'Bài '+contentId},metadata:{contentMetadataViewModel:{metadataRows:[
   {metadataParts:[{text:{content:'Kênh A'}}]},{metadataParts:[{text:{content:'5 N lượt xem'}},{text:{content:'2 ngày trước'}}]}]}}}}}}}})
const page='var ytInitialData = '+JSON.stringify({contents:{twoColumnBrowseResultsRenderer:{tabs:[{tabRenderer:{selected:true,content:{richGridRenderer:{contents:[
 card('abcdefgh_12'),card('PL123','PLAYLIST'),{richItemRenderer:{content:{adSlotRenderer:card('adadadadada')}}}]}}}}]}}})+';</script>'

test('Home opens a missing tab once, waits, and lists videos without ads or playlists',async()=>{
 const replies=['missing','loading',page],ops=[]
 const list=await home(signal,'7',async op=>{ops.push(op);return op==='ytHome'?replies.shift():'7'},pause)
 assert.deepEqual(ops,['ytHome','ytEnsure','ytHome','ytHome'])
 assert.deepEqual(list,[{id:'abcdefgh_12',title:'Bài abcdefgh_12',channel:'Kênh A',duration:'',views:'5 N lượt xem · 2 ngày trước'}])
})
test('Home explains a signed-out account or a missing Chrome window',async()=>{
 await assert.rejects(home(signal,'',async()=>'guest',pause),/Đăng nhập YouTube/)
 await assert.rejects(home(signal,'',async()=>'profileMissing',pause),/Threads và Facebook/)
})
test('Home is the first topic, h returns to it, and its button fits',async()=>{
 const seen=[]
 const ui=youtube(()=>{},async q=>{seen.push(q);return []},undefined,async()=>{seen.push('home');throw Error('Đăng nhập YouTube')})
 await ui.open()
 assert.match(ui.draw(82,20,(_,s)=>s).status,/Đăng nhập YouTube/)
 await ui.key('\x1b[C')
 await ui.key('h')
 assert.deepEqual(seen,['home','Nhạc Việt','home'])
 for(const w of [20,44,70,82])assert.ok(ui.draw(w,20,(_,s)=>s).rows.some(row=>row.includes('Trang chủ')))
})

const video=n=>({id:String(n).padStart(11,'0'),title:'Bài '+n,channel:'Kênh',duration:'3:45',views:''})
const range=(from,to)=>Array.from({length:to-from},(_,i)=>video(from+i))
const settle=()=>new Promise(resolve=>setImmediate(resolve))
const tracks=()=>{
 const list=[]
 const start=(id,onState)=>{
   const track={ids:[id],done:new Promise(()=>{}),change(v){this.ids.push(v);return true},stop(){},end:()=>onState(false,true)}
   list.push(track)
   return track
 }
 return {list,start}
}
test('Scrolling near the end of Home appends only new videos, then rests when there are none',async()=>{
 const pages=[range(0,10),range(5,14),range(8,20)]
 let loads=0
 const ui=youtube(()=>{},async()=>[video(99)],tracks().start,async()=>{loads++;return pages.shift()||range(0,20)})
 const total=()=>Number(ui.draw(82,30,(_,s)=>s).rows[1].match(/Kết quả +(\d+)/)[1])
 await ui.open()
 ui.key('j');assert.equal(loads,1)
 for(let i=0;i<4;i++)ui.key('j')
 assert.match(ui.draw(82,30,(_,s)=>s).rows[1],/Đang tải thêm/)
 await settle()
 assert.equal(loads,3)
 assert.equal(total(),20)
 for(let i=0;i<9;i++)ui.key('j')
 await settle()
 assert.equal(loads,6)
 assert.match(ui.draw(82,30,(_,s)=>s).status,/Chưa có gợi ý mới/)
 ui.key('j');await settle()
 assert.equal(loads,6)
})
test('A topic change drops videos that Home was still loading',async()=>{
 let release,loads=0
 const ui=youtube(()=>{},async()=>[video(99)],tracks().start,async()=>loads++?new Promise(r=>release=r):[video(1)])
 await ui.open()
 ui.key('j')
 await ui.key('\x1b[C')
 release([video(2)]);await settle()
 assert.match(ui.draw(82,30,(_,s)=>s).rows[1],/Kết quả +1 /)
})
test('Autoplay follows the list where playback started, after the queue',async()=>{
 const {list,start}=tracks()
 const ui=youtube(()=>{},async q=>q==='Lo-fi'?range(50,53):range(0,3),start)
 await ui.open()
 ui.key('\r');list[0].end()
 assert.deepEqual(list[0].ids,[video(0).id])
 ui.key('t');list[0].end()
 assert.equal(ui.selected.id,video(1).id)
 await ui.key('\x1b[C')
 list[0].end()
 assert.equal(ui.selected.id,video(2).id)
 list[0].end()
 assert.equal(ui.selected.id,video(2).id)
 ui.key('a');ui.key('j');ui.key('j');ui.key('a');ui.key('k');ui.key('k');ui.key('\r')
 list[0].end()
 assert.equal(ui.selected.id,video(52).id)
})
test('Queue and autoplay survive a restart, and a damaged file is ignored',async()=>{
 let file
 const store={load:()=>file&&JSON.parse(file),save:data=>file=JSON.stringify(data)}
 const open=()=>youtube(()=>{},async()=>range(0,3),tracks().start,undefined,store)
 let ui=open()
 await ui.open()
 ui.key('a');ui.key('j');ui.key('a');ui.key('t')
 ui=open()
 ui.key('\t')
 const screen=()=>ui.draw(82,20,(_,s)=>s).rows.join('\n')
 assert.match(screen(),/Hàng đợi +2/)
 assert.match(screen(),/Bài 1/)
 ui.key('d')
 assert.equal(JSON.parse(file).queue.length,1)
 assert.equal(JSON.parse(file).auto,true)
 file=JSON.stringify({queue:[null,{id:'bad'},{...video(7),title:'A\x1b[31m'}],auto:'x'})
 ui=open();ui.key('\t')
 assert.match(screen(),/Hàng đợi +1/)
 assert.ok(!screen().includes('\x1b[31m'))
 file='{"queue":5}'
 assert.doesNotThrow(open)
})
