const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
// A small Facebook: only posts near the viewport exist, and they can all move.
const fb={y:0,shift:0,hidden:false,reloads:0,state:null}
const count=30,top=n=>n*700+fb.shift
const id=require.resolve('../src/chrome/existing')
require.cache[id]={id,filename:id,loaded:true,exports:{call:async(...args)=>{
 const code=args.at(-1)
 if(code.includes('reloadHiddenHome')){
   assert.match(code,/"https:\/\/www\.facebook\.com",true\)\)$/)
   if(fb.state)return JSON.stringify(fb.state)
   fb.reloads++
   return '5'
 }
 if(code.startsWith('String('))return 'true'
 const [,op,key]=vm.runInNewContext('['+code.match(/\)\(("facebook",.*)\)\)$/)[1]+']')
 const read=()=>Array.from({length:count},(_,n)=>n).filter(n=>Math.abs(top(n)-(fb.hidden?0:fb.y))<1500)
   .map(n=>({url:'p'+n,body:fb.open===n?'đủ '+n:'ngắn '+n,expandable:fb.open!==n,top:top(n)}))
 const run={
   read,scroll:()=>fb.y,hidden:()=>fb.hidden,seek:()=>{fb.y=key;return true},
   step:()=>{const posts=read();fb.y+=688;return {posts,state:{}}},
   expand:()=>{const post=read().find(p=>p.url===key);if(!post)return read();fb.open=Number(key.slice(1));return post.body}
 }
 return JSON.stringify(run[op]())
}}}
const {connectSocial}=require('../src/feed/social')
async function scrolled(){
 Object.assign(fb,{y:0,shift:0,hidden:false,reloads:0,state:null,open:null})
 const page=await(await connectSocial('facebook',['1','1'])).newPage()
 for(let i=0;i<25;i++)await page.step()
 return page
}
test('Xem thêm finds a post that Facebook removed, after the page moved, and restores the scroll',async()=>{
 const page=await scrolled()
 fb.shift=-4900
 const y=fb.y
 assert.equal(await page.expand('p12'),'đủ 12')
 assert.equal(fb.y,y)
})
test('Xem thêm explains a hidden tab and gives up on an unknown post',async()=>{
 const page=await scrolled()
 assert.equal(await page.expand('unknown'),null)
 fb.hidden=true
 const y=fb.y
 await assert.rejects(page.expand('p12'),/đang bị ẩn/)
 assert.equal(fb.y,y)
})
test('A manual Facebook reload starts at the top, and stops for a draft or dialog',async()=>{
 const page=await scrolled()
 fb.state='blocked'
 assert.equal(await page.reload(()=>true),'blocked')
 assert.notEqual(fb.y,0)
 fb.state=null
 assert.equal(await page.reload(()=>true),'loaded')
 assert.equal(fb.reloads,1)
 assert.equal(fb.y,0)
})
