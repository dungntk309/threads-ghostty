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
