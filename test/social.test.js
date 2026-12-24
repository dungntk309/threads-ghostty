const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
// A small Facebook: only posts near the viewport exist, and they can all move.
const fb={y:0,shift:0,hidden:false,reloads:0,state:null}
const count=30,top=n=>n*700+fb.shift
const id=require.resolve('../src/chrome/existing')
require.cache[id]={id,filename:id,loaded:true,exports:{call:async(...args)=>{
 const code=args.at(-1)
 if(fb.tab)return fb.tab.evaluate(code)
 if(code.includes('reloadHiddenHome')){
   assert.match(code,/"https:\/\/www\.facebook\.com",true\)\)$/)
   if(fb.state)return JSON.stringify(fb.state)
   fb.reloads++
   return '5'
 }
 if(code.startsWith('String('))return 'true'
 const [,op,key]=vm.runInNewContext('['+code.match(/\)\(("facebook",.*)\)\)$/)[1]+']')
 const read=()=>Array.from({length:count},(_,n)=>n).filter(n=>Math.abs(top(n)-(fb.hidden?0:fb.y))<1500)
   .map(n=>({url:'p'+n,body:fb.open===n?'đầy đủ '+n:'ngắn '+n,expandable:fb.open!==n,top:top(n)}))
 const run={
   expanded:()=>read().find(p=>p.url===key&&!p.expandable)?.body||null,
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
 assert.equal(await page.expand('p12'),'đầy đủ 12')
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

test('Xem thêm waits through a missing button and a delayed replacement of a long message',async t=>{
 const chrome=await require('playwright').chromium.launch({channel:'chrome'})
 t.after(()=>chrome.close())
 const tab=await chrome.newPage()
 await tab.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:`
   <div role="main"><section><h3>An</h3><div data-ad-preview="message">Mở đầu… <button onclick="
     const message=this.parentElement
     this.remove()
     setTimeout(()=>message.outerHTML='<div data-ad-preview=message>Mở đầu '+ 'dài '.repeat(10000)+'hết</div>',400)
   ">Xem thêm</button></div></section></div>`}))
 await tab.goto('https://www.facebook.com/')
 fb.tab=tab
 t.after(()=>{fb.tab=null})
 const page=await(await connectSocial('facebook',['1','1'])).newPage()
 const [post]=await tab.evaluate(`(${require('../src/feed/social').browser})('facebook','read')`)
 assert.equal(await page.expand(post.url),'Mở đầu '+'dài '.repeat(10000)+'hết')
})

test('Reload reopens the same Facebook post, reads fresh text and comments and protects a draft',async t=>{
 const chrome=await require('playwright').chromium.launch({channel:'chrome'})
 t.after(()=>chrome.close())
 const tab=await chrome.newPage()
 await tab.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:`
   <div role="main"><section><h3>An</h3><div data-ad-preview="message">Bài</div>
   <button role="button" aria-label="Bình luận" onclick="showPost()"><span data-ad-rendering-role="comment_button">Mở</span></button></section></div>
   <script>
     let count=0
     function showPost(){
       count++
       document.body.insertAdjacentHTML('beforeend','<div role="dialog"><button aria-label="Đóng" role="button" onclick="this.parentNode.remove()">X</button><div data-ad-preview="message">Bài '+count+'</div><div role="article"><a role="link">B</a><div dir="auto">Reply '+count+'</div></div><div contenteditable="true"></div></div>')
     }
   </script>`}))
 await tab.goto('https://www.facebook.com/')
 fb.tab=tab
 t.after(()=>{fb.tab=null})
 const page=await(await connectSocial('facebook',['1','1'])).newPage()
 const [{url}]=await page.read()
 await page.goto(url)
 assert.deepEqual((await page.read()).map(p=>p.body),['Bài 1','Reply 1'])
 await tab.locator('[contenteditable]').fill('Draft')
 await assert.rejects(page.goto(url),/bản nháp/)
 assert.equal(await tab.locator('[contenteditable]').innerText(),'Draft')
 await tab.locator('[contenteditable]').fill('')
 await page.goto(url)
 assert.deepEqual((await page.read()).map(p=>p.body),['Bài 2','Reply 2'])
 await page.back()
 assert.equal((await page.read())[0].url,url)
})
