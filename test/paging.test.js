const test=require('node:test')
const assert=require('node:assert/strict')
const {more}=require('../src/feed/paging')
const {home}=require('../src/feed/reader')
function fixture(){
 const post=url=>({url,body:'text'})
 const feed={url:home,items:new Map([['a',post('a')]])}
 const page={
   posts:[post('a')],reloads:0,
   evaluate(fn){return fn.toString().includes('scrollBy')?{hidden:true,bottom:true}:this.posts},
   waitForTimeout(){},isGuest(){return false},
   async recover(valid){if(!valid()||await this.isGuest())return 'blocked';this.reloads++;this.posts.push(post('b'));return 'loaded'}
 }
 return {page,feed,post,run:(valid=()=>true)=>more(page,feed,valid,()=>{})}
}
test('hidden feed recovers, deduplicates, and accepts late posts',async()=>{
 const {page,feed,post,run}=fixture()
 await run()
 assert.deepEqual([...feed.items.keys()],['a','b'])
 page.posts.push(post('c'))
 await run()
 assert.equal(page.reloads,1)
 assert.equal(feed.items.size,3)
})
test('no refresh in discussion, logged out or cancelled',async()=>{
 const {page,feed,run}=fixture()
 feed.url=home+'@a/post/1'
 await run()
 feed.url=home
 page.isGuest=()=>true
 await run()
 page.isGuest=()=>false
 await run(()=>false)
 assert.equal(page.reloads,0)
})
test('native scroll returns new content without reloading the page',async()=>{
 const {page,feed,post,run}=fixture()
 let scrolls=0
 page.evaluate=fn=>{
   if(!fn.toString().includes('scrollBy'))return page.posts
   if(++scrolls===3)page.posts.push(post('new'))
   return {hidden:false,bottom:true}
 }
 await run()
 assert.equal(page.reloads,0)
 assert.equal(scrolls,3)
 assert.deepEqual([...feed.items.keys()],['a','new'])
})
test('batch reports new posts immediately, ignores duplicates and stops at 12',async()=>{
 const {page,feed,post}=fixture()
 let steps=0
 const updates=[]
 page.evaluate=fn=>{
   if(!fn.toString().includes('scrollBy'))return page.posts
   page.posts=[post('a'),post(String(++steps))]
   return {hidden:false,bottom:false}
 }
 await more(page,feed,()=>true,()=>{},{target:12,progress:n=>updates.push(n)})
 assert.deepEqual(updates,Array.from({length:12},(_,i)=>i+1))
 assert.equal(steps,12)
 assert.equal(feed.items.size,13)
})
test('opening a discussion cancels prefetch before another scroll',async()=>{
 const {page,feed,post}=fixture()
 let active=true,steps=0
 page.evaluate=fn=>{
   if(!fn.toString().includes('scrollBy'))return page.posts
   page.posts.push(post(String(++steps)))
   return {bottom:false}
 }
 await more(page,feed,()=>active,()=>{},{target:12,progress:()=>{active=false}})
 assert.equal(steps,1)
 assert.equal(feed.items.size,2)
})
test('no page reload when enough posts remain',async()=>{
 const {page,feed}=fixture()
 await more(page,feed,()=>true,()=>{},{target:12,allowRefresh:()=>false})
 assert.equal(page.reloads,0)
})
test('Threads refresh skips old IDs across reloads, including when auto-scrolling',async()=>{
 const {insert,excludePrevious}=require('../src/feed/paging')
 const {page,feed,post}=fixture()
 const old=post(home+'@test/post/old')
 const fresh=post(home+'@test/post/new')
 insert(feed,[old])
 const next={url:home,items:new Map(),excluded:excludePrevious(feed)}
 let scrolls=0
 page.evaluate=fn=>{
   if(fn.toString().includes('scrollBy')){scrolls++;return {bottom:false,hidden:false}}
   return scrolls<2?[old,post(old.url+'/')]:[old,fresh]
 }
 await more(page,next,()=>true,()=>{})
 assert.equal(scrolls,2)
 assert.deepEqual([...next.items.keys()],[fresh.url])
 const after={items:new Map(),excluded:excludePrevious(next)}
 insert(after,[old,fresh,post(home+'@xyz/post/old'),post(home+'@xyz/post/third')])
 assert.deepEqual([...after.items.keys()],[home+'@xyz/post/third'])
})
test('Facebook keeps previous items when hidden and resumes after exposure',async()=>{
 const {page,feed,post}=fixture()
 await more(page,feed,()=>true,()=>{},{target:5,allowRefresh:()=>false})
 assert.equal(feed.hidden,true)
 page.evaluate=fn=>fn.toString().includes('scrollBy')?{hidden:false,bottom:false}:[post('a'),post('b')]
 await more(page,feed,()=>true,()=>{},{target:1})
 assert.deepEqual([...feed.items.keys()],['a','b'])
 assert.equal(page.reloads,0)
})
test('hidden tab stalls away from the bottom and only reloads once per cooldown',async()=>{
 const {page,feed,run}=fixture()
 page.evaluate=fn=>fn.toString().includes('scrollBy')?{hidden:true,bottom:false}:page.posts
 await run()
 assert.equal(feed.source,'reload')
 await run()
 assert.equal(feed.recovery,'cooldown')
 assert.equal(page.reloads,1)
})
test('repeated empty results back off and leave earlier items untouched',async()=>{
 const {page,feed,run}=fixture()
 page.recover=async()=>{page.reloads++;return 'loaded'}
 for(const seconds of [12,24,48,60]){
   feed.retryAt=0
   const start=Date.now()
   await run()
   assert.ok(feed.retryAt-start>=seconds*1000)
   assert.equal(feed.items.size,1)
 }
 assert.equal(page.reloads,4)
})
test('hidden home checks drafts, modals, domain and visibility before reloading',()=>{
 const vm=require('node:vm')
 const {reloadHiddenHome}=require('../src/chrome/recovery')
 for(const overrides of [{dialog:true},{open:true},{draft:true},{hidden:false},{wrong:true},{offline:true},{route:'/messages/'},{}]){
   let calls=0
   const origin='https://www.facebook.com'
   const context={
     location:{origin:overrides.wrong?'https://example.org':origin,pathname:overrides.route||'/',reload(){calls++}},
     navigator:{onLine:!overrides.offline},performance:{timeOrigin:123},
     document:{readyState:'complete',hidden:overrides.hidden!==false,querySelector:()=>overrides.dialog,
       querySelectorAll:s=>s==='[role=dialog]'?[{getClientRects:()=>overrides.open?[1]:[],querySelector:()=>null}]:overrides.draft?[{textContent:'unsent'}]:[]}
   }
   vm.runInNewContext('('+reloadHiddenHome+')('+JSON.stringify(origin)+')',context)
   assert.equal(calls,Object.keys(overrides).length?0:1)
 }
})
test('recovery aborts before navigation or during readiness polling',async()=>{
 const {refreshHidden}=require('../src/chrome/recovery')
 let calls=0,active=false
 const send=async()=>{calls++;return '123'}
 const run=()=>refreshHidden(send,'https://www.threads.com',()=>active,async()=>{active=false})
 assert.equal(await run(),'cancelled')
 assert.equal(calls,0)
 active=true
 assert.equal(await run(),'cancelled')
 assert.equal(calls,1)
})
test('combined read and scroll streams a batch without a separate read for each step',async()=>{
 const {feed,post}=fixture()
 const changes=[]
 let calls=0
 const page={step:async()=>({posts:[post('a'),post(String(++calls))],state:{bottom:false,hidden:false}}),waitForTimeout:async()=>{}}
 await more(page,feed,()=>true,()=>{},{target:5,progress:n=>changes.push(n)})
 assert.deepEqual(changes,[1,2,3,4,5])
 assert.equal(calls,5)
 assert.equal(feed.items.size,6)
})
test('switching feeds discards an in-flight batch',async()=>{
 const {feed,post}=fixture()
 let active=true
 const page={step:async()=>{active=false;return {posts:[post('late')],state:{hidden:false}}}}
 await more(page,feed,()=>active,()=>{},{target:5})
 assert.deepEqual([...feed.items.keys()],['a'])
})
test('Chrome launcher distinguishes main Chrome from temporary profiles',()=>{
 const {status}=require('../src/chrome/chrome-start')
 const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
 const flag=' --disable-backgrounding-occluded-windows'
 const temp=chrome+flag+' --user-data-dir=/tmp/test'
 assert.equal(status(temp),'closed')
 assert.equal(status(temp+'\n'+chrome),'normal')
 assert.equal(status(chrome+flag+' --restore-last-session'),'enabled')
})

test('Facebook displays a ready comment without a timer or extra read',async()=>{
 const {firstComments}=require('../src/feed/paging')
 const feed={url:'fb-1',items:new Map()}
 let reads=0
 await firstComments({social:true,read(){reads++;return [{url:'reply',body:'Hi'}]}},feed,()=>true)
 assert.equal(reads,1)
 assert.ok(feed.items.has('reply'))
})

test('Threads counts the Chrome round trip toward the delay and waits past the root',async()=>{
 const {firstComments}=require('../src/feed/paging')
 const feed={url:home+'@a/post/1',items:new Map()}
 const root={url:feed.url,body:'Post'}
 let ms=0,reads=0
 const page={url:()=>feed.url,evaluate(){
   ms+=200
   return ++reads===1?[root]:[root,{url:'reply',body:'Hi'}]
 },waitForTimeout(n){ms+=n}}
 await firstComments(page,feed,()=>true,()=>ms)
 assert.equal(ms,400)
 assert.equal(feed.items.size,2)
})

test('Fast empty reads are paced and cancellation discards stale comments',async()=>{
 const {firstComments}=require('../src/feed/paging')
 const feed={url:'fb-1',items:new Map()}
 let valid=true,ms=0
 const page={url:()=>feed.url,social:true,read(){
   if(!ms)return []
   valid=false
   return [{url:'late',body:'Hi'}]
 },waitForTimeout(n){ms+=n}}
 await firstComments(page,feed,()=>valid,()=>ms)
 assert.equal(ms,160)
 assert.equal(feed.items.size,0)
})

test('Skipped posts count as progress, so a hidden refresh scrolls past them',async()=>{
 const {excludePrevious}=require('../src/feed/paging')
 const {page,feed,post}=fixture()
 const old=Array.from({length:20},(_,i)=>post(home+'@a/post/'+i))
 feed.items=new Map(old.map(p=>[p.url,p]))
 const next={url:home,items:new Map(),excluded:excludePrevious(feed)}
 const fresh=post(home+'@a/post/fresh')
 let scrolls=0
 page.evaluate=fn=>{
   if(fn.toString().includes('scrollBy')){scrolls++;return {hidden:true,bottom:false}}
   return [...old,fresh].slice(scrolls,scrolls+1)
 }
 await more(page,next,()=>true,()=>{})
 assert.equal(page.reloads,0)
 assert.deepEqual([...next.items.keys()],[fresh.url])
})
