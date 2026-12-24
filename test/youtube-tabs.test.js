const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const script=fs.readFileSync(require.resolve('../src/chrome/chrome.jxa'),'utf8')

// Run the actual JXA tab-selection code with a fresh bridge per reader session.
function session(tabs,others=[],focus){
 const collection=list=>({
   valueForKey:key=>list.map(x=>x[key]),
   objectWithID:id=>list.find(x=>x.id===id),
   objectAtIndex:i=>list[i]
 })
 const win={id:7,mode:'normal',activeTabIndex:1,tabs:collection(tabs),valueForKey(k){return this[k]},setValueForKey(v,k){this[k]=v}}
 const Application=Object.assign(pid=>({
   frontmost:()=>focus?.front===pid,
   Tab:({url})=>({url,id:()=>99}),
   windows:{byId:()=>({tabs:{push(t){tabs.push(tab(t.id(),t.url));win.activeTabIndex=tabs.length;if(focus)focus.front=5}}})}
 }),{currentApplication:()=>({doShellScript(){focus.front=6;focus.restored++}})})
 const windows=[win,...others.map((list,i)=>({...win,id:8+i,tabs:collection(list)}))]
 const app={valueForKey:()=>collection(windows)}
 const $=Object.assign(x=>x,{
   NSRunningApplication:{runningApplicationsWithBundleIdentifier:name=>({count:name==='com.google.Chrome'||focus?1:0,firstObject:{processIdentifier:6},objectAtIndex:()=>({processIdentifier:5})})},
   NSWorkspace:{sharedWorkspace:{frontmostApplication:{processIdentifier:4}}},
   SBApplication:{applicationWithProcessIdentifier:()=>app}
 })
 return vm.runInNewContext(script+'\nexecute',{$,Application,delay:()=>focus?.tick(),ObjC:{unwrap:$,deepUnwrap:$}})
}
function tab(id,URL){
 return {id,URL,valueForKey(k){return this[k]},performSelectorWithObject(_,code){
   if(code.startsWith('!!'))return false
   if(code.startsWith('(()=>'))return this.reply
   this.URL=JSON.parse(code.match(/^location\.replace\((.*?)\);/)[1])
   return true
 }}
}
const readerTabs=()=>[tab(1,'https://www.threads.com/'),tab(10,'https://www.facebook.com/')]
test('A fresh session reuses the same parked or interrupted tab without touching other tabs',()=>{
 const [reader,facebook]=readerTabs()
 const other=tab(2,'https://www.youtube.com/watch?v=aaaaaaaaaaa')
 const tabs=[reader,facebook,other]
 const open=['ytOpen','7','','bbbbbbbbbbb']
 assert.equal(session([reader,facebook])(open),'["7","99"]')
 assert.equal(session(tabs)(open),'{"reuse":"2"}')
 assert.equal(other.URL,'https://www.youtube.com/watch?v=aaaaaaaaaaa')
 const first=session(tabs)
 assert.equal(first([...open,'2']),'["7","2"]')
 assert.equal(first(['ytPark','7','2',open[3]]),'parked')
 assert.equal(other.URL,'about:blank#threads-ghostty-youtube')
 assert.equal(session(tabs)(open),'["7","2"]')
 assert.equal(session(tabs)(['ytOpen','7','','ccccccccccc']),'["7","2"]')
 assert.match(other.URL,/ccccccccccc#threads-ghostty-youtube$/)
 assert.equal(reader.URL,'https://www.threads.com/')
})
test('Opening YouTube recreates a missing Chrome tab once and reuses it across restarts',()=>{
 const tabs=readerTabs()
 const ensure=['ytEnsure','7']
 session(tabs)(ensure)
 assert.equal(tabs[2].URL,'https://www.youtube.com/#threads-ghostty-youtube')
 session(tabs)(ensure)
 assert.equal(tabs.length,3)
 assert.equal(session(tabs)(['ytOpen','7','','bbbbbbbbbbb']),'["7","99"]')
 tabs.pop()
 assert.equal(session(tabs)(['ytControl','7','99','bbbbbbbbbbb','state']),'closed')
 session(tabs)(ensure)
 assert.equal(tabs.length,3)
 assert.equal(tabs[2].URL,'https://www.youtube.com/#threads-ghostty-youtube')
})
test('An explicit reader window takes precedence over Chrome window order',()=>{
 const other=tab(3,'about:blank#threads-ghostty-youtube')
 const player=tab(4,'about:blank#threads-ghostty-youtube')
 const run=session([...readerTabs(),other],[[...readerTabs(),player]])
 assert.equal(run(['ytOpen','8','','ccccccccccc']),'["8","4"]')
 assert.equal(other.URL,'about:blank#threads-ghostty-youtube')
})
test('Standalone YouTube chooses the shared reader window over another Facebook window',()=>{
 const other=tab(3,'about:blank#threads-ghostty-youtube')
 const player=tab(4,'about:blank#threads-ghostty-youtube')
 const run=session([tab(2,'https://www.facebook.com/'),other],[
   [tab(5,'https://www.threads.com/'),tab(6,'https://www.facebook.com/'),player]
 ])
 assert.equal(run(['ytOpen','','','ccccccccccc']),'["8","4"]')
 assert.equal(other.URL,'about:blank#threads-ghostty-youtube')
})
test('A closed reader or ambiguous windows never redirect playback to the front profile',()=>{
 const a=readerTabs()
 const b=readerTabs()
 const run=session(a,[b])
 for(const win of ['','999']){
   assert.equal(run(['ytOpen',win,'','ccccccccccc']),'profileMissing')
 }
 assert.equal(a.length+b.length,4)
})

test('Both sites must share a window, including when the old player or reader is elsewhere',()=>{
 const [threads,facebook]=readerTabs()
 const old=tab(17,'about:blank#threads-ghostty-youtube')
 const split=session([threads,old],[[facebook]])
 assert.equal(split(['ytEnsure','7']),'profileMissing')
 assert.equal(split(['ytOpen','','','ccccccccccc']),'profileMissing')
 const chosen=tab(11,'about:blank#threads-ghostty-youtube')
 const run=session([threads,old],[[...readerTabs(),chosen]])
 assert.equal(run(['ytEnsure','7']),'8')
 assert.equal(run(['ytOpen','7','','ccccccccccc']),'["8","11"]')
 assert.equal(old.URL,'about:blank#threads-ghostty-youtube')
})

test('A new YouTube tab leaves Ghostty in front even when Chrome comes forward twice',()=>{
 let ticks=0
 const focus={front:6,restored:0,tick(){if(++ticks===4)this.front=5}}
 session(readerTabs(),[],focus)(['ytEnsure','7'])
 assert.equal(focus.front,6)
 assert.equal(focus.restored,2)
 // Do not take the focus when the user was already in another app.
 const away={front:4,restored:0,tick(){}}
 session(readerTabs(),[],away)(['ytEnsure','7'])
 assert.equal(away.restored,0)
})

test('The home page is read from the marked tab, and a parked tab is opened first',()=>{
 const own=tab(2,'https://www.youtube.com/watch?v=aaaaaaaaaaa')
 const parked=tab(3,'about:blank#threads-ghostty-youtube')
 const ask=['ytHome','7','','1-1']
 assert.equal(session(readerTabs())(ask),'missing')
 const tabs=[...readerTabs(),parked]
 assert.equal(session(tabs)(ask),'loading')
 assert.equal(parked.URL,'https://www.youtube.com/#threads-ghostty-youtube')
 parked.reply='data';own.reply='wrong'
 assert.equal(session([...readerTabs(),own,parked])(ask),'data')
 assert.equal(own.URL,'https://www.youtube.com/watch?v=aaaaaaaaaaa')
})
