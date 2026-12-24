const test=require('node:test')
const assert=require('node:assert/strict')
const {youtube:createYoutube,parseResults}=require('../src/feed/youtube')
const {arcade}=require('../src/games/arcade')
const width=require('string-width').default
const youtube=(redraw,lookup)=>createYoutube(redraw,lookup,()=>({done:new Promise(()=>{}),stop(){}}))
const paint=(_,s)=>s
const video=n=>({id:String(n).padStart(11,'0'),title:'Bài '+n,channel:'Kênh',duration:'3:45'})
const input=async (ui,q)=>{ui.key('/');ui.key(q,true);await ui.key('\r')}
test('YouTube reads only metadata, strips terminal control sequences and ignores duplicate IDs',()=>{
 const entry={videoRenderer:{videoId:'abcdefgh_12',title:{runs:[{text:'Title\x1b\n'}]},lengthText:{simpleText:'4:00'}}}
 const data={contents:{twoColumnSearchResultsRenderer:{primaryContents:[entry,entry,{videoRenderer:{...entry.videoRenderer,videoId:'wrong'}}]}}}
 const html='var ytInitialData = '+JSON.stringify(data)+';\n</script>'
 assert.deepEqual(parseResults(html),[{id:'abcdefgh_12',title:'Title',channel:'',duration:'4:00',views:''}])
})
test('Choose by keyboard and mouse, skip in queue order, remove, and return to search',async()=>{
 const ui=youtube(()=>{},async()=>[video(1),video(2),video(3)])
 await input(ui,'nhạc 45')
 ui.key('a');ui.key('j');ui.key('j');ui.key('a');ui.key('a')
 ui.key('\r')
 assert.equal(ui.selected.id,video(3).id)
 ui.key('n')
 assert.equal(ui.selected.id,video(1).id)
 assert.match(ui.draw(70,20,paint).rows[1],/Hàng đợi  +2/)
 ui.key('p');assert.equal(ui.selected.id,video(3).id)
 ui.key('d');ui.key('\t')
 ui.draw(70,20,paint);ui.click(4)
 assert.equal(ui.selected.id,video(2).id)
 for(const w of [20,40,80])for(const h of [7,12,32]){
   const {rows}=ui.draw(w,h,paint)
   assert.equal(rows.length,h)
   for(const row of rows)assert.ok(width(row.replace(/\x1b\]8;;.*?\x1b\\/g,''))<=w)
 }
})
test('A slower search cannot overwrite newer results and digits work in search',async()=>{
 let release
 const ui=youtube(()=>{},async q=>q==='4'?new Promise(resolve=>release=resolve):[video(2)])
 const first=input(ui,'4')
 await input(ui,'5')
 release([video(1)]);await first
 ui.key('\r')
 assert.equal(ui.selected.id,video(2).id)
 assert.equal(ui.key('5'),5)
 assert.equal(ui.key('\x1b'),'back')
})
test('4 leaves the game menu for YouTube and 5 returns to the menu from a game',()=>{
 const game=arcade()
 assert.deepEqual(game.key('4'),{app:4})
 game.key('\r')
 game.key('5')
 assert.equal(game.draw(80,26).title,'Game')
})
test('Opening tab 4 loads videos once, preserves selection and supports browsing by topic',async()=>{
 const queries=[]
 const ui=youtube(()=>{},async q=>{queries.push(q);return [video(1),video(2)]})
 const loading=ui.open()
 assert.match(ui.draw(72,20,paint).rows[2],/Đang tải/)
 await loading
 assert.match(ui.draw(72,20,paint).rows[2],/Bài 1/)
 ui.key('j');ui.key('\r')
 await ui.open()
 assert.equal(ui.selected.id,video(2).id)
 await ui.key('\x1b[C')
 await ui.key('\x1b[D')
 assert.deepEqual(queries,['Nhạc Việt','Lo-fi','Nhạc Việt'])
})
test('An explicit search wins over the automatic opening request',async()=>{
 let release
 const ui=youtube(()=>{},q=>q==='Nhạc Việt'?new Promise(r=>release=r):[video(3)])
 const loading=ui.open()
 await input(ui,'ghostty')
 release([video(1)])
 await loading
 ui.key('\r')
 assert.equal(ui.selected.id,video(3).id)
})
test('Click plays audio, toggles pause, and switches tracks without stale completions',async()=>{
 const tracks=[]
 const ui=createYoutube(()=>{},async()=>[video(1),video(2),video(3)],(id,ready)=>{
   const {promise:done,resolve}=Promise.withResolvers()
   const t={id,ready,done,resolve,pause(v){this.paused=v},stop(){this.stopped=true}}
   tracks.push(t)
   return t
 })
 const draw=()=>ui.draw(80,20,paint)
 await ui.open()
 ui.key('a');ui.key('j');ui.key('a')
 draw();ui.click(3)
 const first=tracks[0]
 assert.equal(first.id,video(1).id)
 first.ready()
 assert.match(draw().rows.at(-2),/Đang phát/)
 ui.click(2);assert.equal(first.paused,true)
 ui.key(' ');assert.equal(first.paused,false)
 assert.equal(ui.key('\x1b'),'back')
 assert.ok(!first.stopped)
 ui.click(6)
 assert.ok(first.stopped)
 first.resolve('');await first.done
 assert.equal(tracks.length,2)
 assert.equal(ui.selected.id,video(3).id)
 ui.click(2)
 tracks[2].ready(false,true)
 tracks[2].resolve('');await tracks[2].done
 assert.equal(tracks[3].id,video(2).id)
 ui.key('s')
 assert.ok(tracks[3].stopped)
 assert.match(draw().status,/Đã dừng/)
 ui.key('\r')
 ui.stop()
 assert.ok(tracks[4].stopped)
})
test('Playback errors leave the selected link available for retry',async()=>{
 const ui=createYoutube(()=>{},async()=>[video(1)],()=>({done:Promise.resolve('Không phát được.')}))
 await ui.open()
 ui.key('\r');await Promise.resolve()
 const page=ui.draw(80,20,paint)
 assert.match(page.status,/Không phát được/)
 assert.ok(page.rows.at(-1).includes(video(1).id))
})
test('Control the dedicated Chrome tab and park it before playing the next video',async()=>{
 const {play}=require('../src/feed/player')
 const events=[],states=[]
 const send=async(op,win,tab,id,cmd)=>{
   events.push([op,win,tab,id,cmd])
   if(op==='ytOpen')return JSON.stringify([win,'42'])
   if(op==='ytControl')return cmd==='pause'?'paused':'playing'
 }
 const started=Promise.withResolvers(),paused=Promise.withResolvers()
 const first=play(video(1).id,state=>{
   states.push(state)
   if(state)paused.resolve()
   else started.resolve()
 },'7',send)
 await started.promise
 first.pause(true)
 await paused.promise
 first.stop()
 const second=play(video(2).id,()=>second.stop(),'7',send)
 await second.done
 assert.deepEqual(states,[false,true])
 assert.deepEqual(events.map(e=>e[0]),['ytOpen','ytControl','ytControl','ytPark','ytOpen','ytControl','ytPark'])
 assert.deepEqual(events[2],['ytControl','7','42',video(1).id,'pause'])
 assert.throws(()=>play('bad id',()=>{}))
})
test('Stopping while Chrome opens still parks the owned tab without playing it',async()=>{
 const {play}=require('../src/feed/player')
 const opened=Promise.withResolvers(),events=[]
 const player=play(video(1).id,()=>assert.fail(),'7',async op=>{
   events.push(op)
   if(op==='ytOpen')return opened.promise
 })
 await Promise.resolve()
 player.stop()
 opened.resolve('["7","42"]')
 await player.done
 assert.deepEqual(events,['ytOpen','ytPark'])
})
test('Enter, skipping and queue advancement reuse one Chrome tab',async()=>{
 const {play}=require('../src/feed/player')
 const calls=[]
 const send=async(op,win,tab,id,arg)=>{
   calls.push([op,win,tab,id,arg])
   if(op==='ytOpen')return '["7","42"]'
   if(op==='ytNext')return 'opened'
   if(op==='ytControl')return id===video(1).id?'ended':'playing'
 }
 const ui=createYoutube(()=>{},async()=>[video(1),video(2),video(3)],
   (id,onState)=>play(id,onState,'7',send))
 await ui.open()
 ui.key('a');ui.key('j');ui.key('a');ui.key('k');ui.key('\r')
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(ui.selected.id,video(2).id)
 ui.key('j');ui.key('j');ui.key('\r')
 await new Promise(resolve=>setImmediate(resolve))
 await ui.stop()
 assert.deepEqual(calls.map(c=>c[0]),['ytOpen','ytControl','ytNext','ytControl','ytNext','ytControl','ytPark'])
 assert.deepEqual(calls[4],['ytNext','7','42',video(2).id,video(3).id])
})
test('Topic buttons and compact arrows are separate from search and follow terminal columns',async()=>{
 const queries=[]
 const ui=youtube(()=>{},async q=>{queries.push(q);return [video(1)]})
 await ui.open()
 const click=async(w,label)=>{
   const row=ui.draw(w,20,paint).rows[0]
   assert.ok(width(row)<=w&&row.includes(label),row)
   await ui.click(0,width(row.slice(0,row.indexOf(label))))
 }
 await click(82,'Công nghệ')
 await click(32,'→')
 await click(20,'←')
 await click(8,'→')
 await click(82,'Nhạc Việt')
 assert.deepEqual(queries,['Nhạc Việt','Công nghệ','Du lịch Việt Nam','Công nghệ','Du lịch Việt Nam','Nhạc Việt'])
 await click(82,'Tìm kiếm')
 assert.ok(ui.editing)
})
test('Failed topic change never leaves old videos selectable',async()=>{
 const ui=youtube(()=>{},async q=>{
   if(q==='Lo-fi')throw Error('offline')
   return [video(1)]
 })
 await ui.open()
 const change=ui.key('\x1b[C')
 assert.match(ui.draw(80,20,paint).rows[2],/Đang tải/)
 await change
 ui.key('\r')
 assert.equal(ui.selected,undefined)
 assert.match(ui.draw(80,20,paint).status,/Không tìm được/)
})
test('Review phim and Audio fit the toolbar and wrap in both directions',async()=>{
 const queries=[]
 const ui=youtube(()=>{},async q=>{queries.push(q);return [video(1)]})
 await ui.open()
 for(const [label,w] of [['Review phim',82],['Audio',74]]){
   const row=ui.draw(w,20,paint).rows[0]
   assert.ok(width(row)<=w&&row.includes(label),row)
   await ui.click(0,width(row.slice(0,row.indexOf(label))))
   assert.ok(ui.draw(32,20,(style,s)=>style==='1;30;46'?'['+s+']':s).rows.some(row=>row.includes('['+label+']')))
 }
 await ui.key('\x1b[C')
 await ui.key('\x1b[D')
 assert.deepEqual(queries,['Nhạc Việt','Review phim','lanh audio','Nhạc Việt','lanh audio'])
 assert.equal(ui.selected,undefined)
})
test('No tab is created on Enter, and only a displayed prompt allows setup',async()=>{
 const {play}=require('../src/feed/player')
 for(const answer of ['null','{"reuse":"42"}']){
   const actions=[]
   const send=async(op,win,tab,id,permission)=>{
     actions.push([op,permission])
     if(op==='ytOpen')return permission?'["7","42"]':answer
     if(op==='ytControl')return 'playing'
   }
   const ui=createYoutube(()=>{},async()=>[video(1)],(id,state,permission)=>play(id,state,'7',send,permission))
   await ui.open()
   ui.key('y')
   ui.key('\r')
   await new Promise(r=>setImmediate(r))
   assert.deepEqual(actions,[['ytOpen','']])
   assert.match(ui.draw(82,20,paint).status,/Nhấn y/)
   ui.key('y')
   await new Promise(r=>setImmediate(r))
   assert.deepEqual(actions[1],['ytOpen',answer==='null'?'create':'42'])
   ui.key('s')
   await ui.stop()
   assert.equal(actions.at(-1)[0],'ytPark')
 }
})
test('Wrapped topics stay clickable after custom search and shortcuts work in tiny terminals',async()=>{
 const queries=[]
 const ui=youtube(()=>{},async q=>{queries.push(q);return [video(1)]})
 for(const w of [20,26,32,44,58,65,70,82]){
   for(const label of ['Review phim','Audio']){
     await input(ui,'custom 67')
     const {rows}=ui.draw(w,18,paint)
     const row=rows.findIndex(s=>s.includes(label))
     assert.ok(row>=0,w+' '+label)
     assert.ok(rows.every(s=>width(s)<=w))
     await ui.click(row,width(rows[row].slice(0,rows[row].indexOf(label))))
     assert.equal(queries.at(-1),label==='Audio'?'lanh audio':label)
   }
 }
 ui.draw(12,7,paint)
 await ui.key('6');await ui.key('7')
 assert.deepEqual(queries.slice(-2),['Review phim','lanh audio'])
 assert.equal(ui.selected,undefined)
})
test('Footer shortcuts trigger a search without selecting a video',async()=>{
 const queries=[]
 const ui=youtube(()=>{},async q=>{queries.push(q);return [video(1)]})
 await ui.open()
 for(const name of ['Review phim','Audio']){
   const page=ui.draw(82,26,paint)
   await ui.click(27,page.help.indexOf(name))
 }
 assert.deepEqual(queries,['Nhạc Việt','Review phim','lanh audio'])
 assert.match(ui.draw(82,26,paint).rows[1],/lanh audio/)
 assert.equal(ui.selected,undefined)
})
test('Lanh audio falls back to the channel video tab when search is empty',async t=>{
 const urls=[]
 const videoCard={lockupViewModel:{contentType:'LOCKUP_CONTENT_TYPE_VIDEO',contentId:'abcdef01234',
   metadata:{lockupMetadataViewModel:{title:{content:'Số 790'}}}}}
 const tabRenderer={selected:true,content:[videoCard,videoCard]}
 t.mock.method(global,'fetch',async url=>{
   urls.push(url.pathname)
   const contents=urls.length===1?{}:{twoColumnBrowseResultsRenderer:{tabs:[{tabRenderer}]}}
   return new Response('var ytInitialData = '+JSON.stringify({contents})+';</script>')
 })
 const results=await require('../src/feed/youtube').search('lanh audio',new AbortController().signal)
 assert.deepEqual(urls,['/results','/@Lanhaudio/videos'])
 assert.equal(results.length,1)
 assert.equal(results[0].title,'Số 790')
 assert.equal(results[0].channel,'Lanh audio')
})
test('Closing a player tab does not trigger a loop, and a new selection can reopen it',async()=>{
 const {play}=require('../src/feed/player')
 for(const change of [false,true]){
   const ids=[]
   const send=async(op,win,tab,id)=>{
     if(op==='ytOpen'){ids.push(id);return JSON.stringify(['7',String(ids.length)])}
     if(op==='ytNext')return 'closed'
     if(op==='ytControl')return change&&ids.length===1?'playing':'closed'
   }
   const p=play(video(1).id,()=>p.change(video(2).id),'7',send)
   assert.match(await p.done,/Đã đóng tab/)
   assert.deepEqual(ids,change?[video(1).id,video(2).id]:[video(1).id])
 }
})
