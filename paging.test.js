const test=require('node:test')
const assert=require('node:assert/strict')
const {more}=require('./paging')
const {home}=require('./reader')
function fixture(){
 const post=url=>({url,body:'text'})
 const feed={url:home,items:new Map([['a',post('a')]])}
 const page={
   posts:[post('a')],reloads:0,
   evaluate(fn){return fn.toString().includes('scrollBy')?{hidden:true,bottom:true}:this.posts},
   waitForTimeout(){},isGuest(){return false},
   goto(){this.reloads++;this.posts.push(post('b'))}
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
 const {insert,excludePrevious}=require('./paging')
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
