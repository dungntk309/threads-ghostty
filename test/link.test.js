const test=require('node:test')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {parseLink,linkedPage}=require('../src/feed/link')
const {browser}=require('../src/feed/social')

test('Link input accepts social pages and posts only on known domains',()=>{
 assert.equal(parseLink(' m.facebook.com/share/p/123/?a=2 ').url,'https://www.facebook.com/share/p/123/?a=2')
 assert.equal(parseLink('https://threads.net/@abc/post/1').url,'https://www.threads.com/@abc/post/1')
 for(const raw of ['javascript:alert(1)','facebook.com.example.org','https://threads.com@fake.org','https://a@facebook.com','facebook.com/l.php?u=x','facebook.com:123/a','facebook.com/logout.php',''])assert.equal(parseLink(raw),null)
})

test('Reader reuses the connected tab and goes back after refresh',async t=>{
 const chrome=await chromium.launch({channel:'chrome'})
 t.after(()=>chrome.close())
 for(const link of [parseLink('facebook.com/user/posts/123'),parseLink('threads.net/@user/post/123')]){
   let tab,opened=0,closed=0
   const page=linkedPage(['w','home'],link,async(op,w,id,arg)=>{
     assert.equal(w,'w')
     if(op==='openReader'){
       assert.equal(id,'home')
       tab=await chrome.newPage()
       await tab.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:link.fb?
         '<div role="main"><h3>An</h3><div data-ad-preview="message">Hello <button onclick="this.replaceWith(12345)">Xem thêm</button></div></div>':
         '<article><a href="/@user/post/123"><time>1h</time></a><div dir="auto">Threads body</div></article>'}))
       await tab.goto(arg)
       opened++;return 'https://www.threads.com/'
     }
     assert.equal(id,'home')
     if(op==='reloadReader')return tab.reload()
     if(op==='readLink')return tab.evaluate(arg)
     assert.equal(op,'closeReader')
     assert.equal(arg,link.url)
     await tab.close()
     closed++
   })
   const [post]=await page.load()
   if(link.fb)assert.equal(await page.expand(post.url),'Hello 12345')
   else assert.equal(post.body,'Threads body')
   await page.load()
   await page.back()
   assert.equal(opened,1)
   assert.equal(closed,1)
 }
})

test('Facebook detail expands the post even on a permalink, without touching comments',async t=>{
 const chrome=await chromium.launch({channel:'chrome'})
 t.after(()=>chrome.close())
 const tab=await chrome.newPage()
 await tab.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:`
   <div role="dialog"><div data-ad-preview="message">Hello… <button onclick="this.replaceWith('world')">Xem thêm</button></div>
   <div role="article"><button onclick="window.clicked=true">Xem thêm</button></div></div>`}))
 await tab.goto('https://www.facebook.com/user/posts/123')
 const run=op=>tab.evaluate(`(${browser})('facebook','${op}','fb-1')`)
 assert.equal((await run('comments'))[0].expandable,true)
 assert.equal(await run('expandRoot'),'Hello')
 assert.equal(await run('readRoot'),'Hello… world')
 assert.equal(await tab.evaluate(()=>window.clicked),undefined)
})
