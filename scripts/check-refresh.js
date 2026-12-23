// Explicit live test. Only counts are printed; no posts are saved.
const assert=require('node:assert/strict')
const {choose,connect}=require('../src/chrome/existing')
const {home,read}=require('../src/feed/reader')
const {more,insert,excludePrevious}=require('../src/feed/paging')
;(async()=>{
 const ctx=await connect(await choose(false))
 const p=await ctx.newPage()
 try{
   let feed={url:home,items:new Map()}
   const seen=new Set()
   for(let i=0;i<3;i++){
     if(i)feed={url:home,items:new Map(),excluded:excludePrevious(feed)}
     await p.goto(home)
     await p.waitForTimeout(900)
     insert(feed,await read(p))
     await more(p,feed,()=>true,()=>{},{target:4,allowRefresh:()=>false})
     const ids=[...feed.items.keys()].map(url=>url.split('/post/')[1].split('/')[0])
     const repeats=ids.filter(id=>seen.has(id)).length
     console.log({round:i,posts:ids.length,repeats})
     assert.equal(repeats,0)
     assert.ok(ids.length>0)
     for(const id of ids)seen.add(id)
   }
 }finally{await ctx.close()}
})()
