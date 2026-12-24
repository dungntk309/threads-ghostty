const test=require('node:test')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {gallery,branches,badge,updateInbox}=require('../src/feed/features')
const {sidebar}=require('../src/messenger/messenger-view')
const {browser}=require('../src/feed/social')
const {readDocument}=require('../src/feed/reader')
const {allowed,kitty}=require('../src/ui/pictures')

test('Fold hides all descendants, preserves siblings, and respects explicit levels',()=>{
 const posts=[0,1,2,1,0].map((depth,i)=>({url:String(i),depth}))
 assert.deepEqual(branches(posts).map(p=>p.children),[2,1,0,0,0])
 assert.deepEqual(branches(posts,new Set(['0'])).map(p=>p.post.url),['0','4'])
 assert.deepEqual(branches(posts,new Set(['1'])).map(p=>p.post.url),['0','1','3','4'])
 assert.deepEqual(branches([10,46,82,10].map(offset=>({offset}))).map(p=>p.depth),[0,1,2,0])
})

test('Inbox changes notify once, ignore own messages and keep active chat read',()=>{
 const feed={items:new Map()}
 const items=(body,other)=>[{name:'Anh',url:'a',body},{name:'Em',url:'b',body:other}]
 updateInbox(feed,items('Hi','Hello'))
 assert.deepEqual(updateInbox(feed,items('Chào','Xin chào'),'b').map(p=>p.url),['a'])
 assert.equal(feed.items.get('b').unread,false)
 assert.equal(updateInbox(feed,items('Chào','Xin chào'),'b').length,0)
 assert.equal(updateInbox(feed,items('Bạn: Hi','Xin chào')).length,0)
 const panel=sidebar(feed,'b',8,s=>s)
 assert.deepEqual(panel.hits,['a','a',null,'b','b',null])
 assert.equal(panel.rows.length,8)
})

test('A gallery keeps each picture once, in order, at its largest size',()=>{
 assert.deepEqual(gallery([
   ['https://a/1.jpg?s=1','https://a/1.jpg?s=1 320w, https://a/1.jpg?s=3 1080w, https://a/1.jpg?s=2 640w'],
   ['https://a/1.jpg?s=9',''],['',''],['https://a/2.jpg?x',null],
   ['https://a/safe.php?u=1',''],['https://a/safe.php?u=2','']
 ]),['https://a/1.jpg?s=3','https://a/2.jpg?x','https://a/safe.php?u=1','https://a/safe.php?u=2'])
 assert.deepEqual(gallery(),[])
})

test('Only Meta CDNs can supply pictures, Kitty chunks preserve the bytes',()=>{
 for(const src of ['http://x.fbcdn.net/a','https://fakefbcdn.net/a','https://x.fbcdn.net.evil.com','https://u@fbcdn.net','file:///tmp/data'])assert.equal(allowed(src),false)
 assert.equal(allowed('https://a.cdninstagram.com/img'),true)
 const data=Buffer.alloc(5000,100)
 const seq=kitty(data,1,2,3,20,5)
 assert.match(seq,/a=T,f=100,i=1,c=20,r=5,C=1,q=2,m=1/)
 const encoded=[...seq.matchAll(/m=[01];([A-Za-z0-9+/=]+)/g)].map(m=>m[1])
 assert.ok(encoded.every(part=>part.length<=4096))
 assert.deepEqual(Buffer.from(encoded.join(''),'base64'),data)
})

test('Read a Messenger badge without opening it, expand Facebook post and parse nested comments',async t=>{
 const chrome=await chromium.launch({channel:'chrome'})
 t.after(()=>chrome.close())
 const page=await chrome.newPage()
 await page.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:`
   <div role="banner"><div role="button" aria-label="Messenger" aria-haspopup="dialog" onclick="window.opened=true">3</div></div>
   <div role="main"><section><h3>Tác giả</h3><div data-ad-preview="message">Nội dung <button onclick="this.replaceWith('đầy đủ')">Xem thêm</button></div></section></div>`}))
 await page.goto('https://www.facebook.com/')
 assert.equal(await page.evaluate(badge),3)
 assert.equal(await page.evaluate(()=>window.opened),undefined)
 const run=(op,key)=>page.evaluate(`(${browser})('facebook','${op}',${JSON.stringify(key)})`)
 const [post]=await run('read')
 assert.ok(post.expandable)
 await run('expand',post.url)
 assert.match(await run('expanded',post.url),/đầy đủ/)
 assert.equal((await run('read'))[0].url,post.url)
 await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<div role="dialog"><div role="article"><a role="link"><span>An</span></a><div dir="auto">Root</div><div role="article"><a role="link"><span>B</span></a><div dir="auto">Child</div></div></div></div>'))
 assert.deepEqual((await run('comments')).map(p=>[p.body,p.depth]),[['Root',0],['Child',1]])
 await page.setContent('<article><a href="/@user/post/123"><time>1h</time></a><div dir="auto">Text</div><img src="https://x.fbcdn.net/image" width="200" height="200"><div role="button">See more</div></article>')
 const [thread]=await page.evaluate(readDocument)
 assert.equal(thread.expandable,true)
 assert.equal(thread.image,'https://x.fbcdn.net/image')
 const img=n=>`<img src="https://x.fbcdn.net/${n}" width="200" height="200">`
 await page.setContent(`<article><a href="/@user/post/1"><time>1h</time></a>${img(1)}${img(2)}<div data-pressable-container>${img(3)}</div></article>`)
 assert.deepEqual((await page.evaluate(readDocument))[0].images.map(p=>p[0].at(-1)),['1','2'])
 await page.setContent(`<div role="main"><section><h3>An</h3><div data-ad-preview="message">Bài</div>${img(1)}${img(2)}<div role="article">${img(3)}</div></section></div>`)
 assert.deepEqual((await run('read'))[0].images.map(p=>p[0].at(-1)),['1','2'])
})
