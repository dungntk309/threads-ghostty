const {launch,read,home,advance}=require('../src/feed/reader')
const assert=require('node:assert/strict')
;(async()=>{
 const ctx=await launch(false,true)
 try{
   const p=ctx.pages()[0]
   await p.goto(home,{waitUntil:'domcontentloaded'})
   await p.waitForSelector('[data-pressable-container] time',{timeout:15000})
   const items=await read(p)
   assert(items.some(i=>i.body))
   assert(items.every(i=>i.url.startsWith(home+'@')))
   await advance(p)
   await p.waitForTimeout(1600)
   console.log('Feed:',items.length,'→',(await read(p)).length)
 }finally{await ctx.close()}
})()
