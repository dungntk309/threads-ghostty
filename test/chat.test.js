const test=require('node:test')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {edit,keys}=require('../src/messenger/composer')
const {validPath,conversation,frameAction}=require('../src/messenger/chat')

test('Only dedicated Messenger thread paths are accepted',()=>{
 for(const p of ['/messages/t/123/','/messages/e2ee/t/456','/messages/t/name.dev'])assert.ok(validPath(p))
 for(const p of ['/messages/','/messages/t/..','/messages/t/1?x','https://evil.test/messages/t/1','/messages/t/1/foo'])assert.ok(!validPath(p))
})

test('Vietnamese composition, grapheme deletion and Enter to send',()=>{
 const f={draft:'',composing:true}
 assert.equal(edit(f,'\r'),undefined)
 for(const k of ' Chào q123👩‍💻')edit(f,k)
 edit(f,'\x7f')
 assert.equal(f.draft,' Chào q123')
 assert.equal(edit(f,'\r'),'Chào q123')
 for(const k of ['\x1b','\t']){
   f.composing=true
   edit(f,k)
   assert.equal(f.composing,false)
   assert.equal(f.draft,' Chào q123')
 }
})

test('Bracketed paste never submits embedded returns',()=>{
 const got=[]
 const receive=keys((...args)=>got.push(args))
 for(const s of ['i\x1b[20','0~Chào\r\r','q\x1b[20','1~\x1b[A'])receive(s)
 assert.deepEqual(got,[['i',false],['Chào q',true],['\x1b[A',false]])
})

test('Offline Chrome reads text, preserves drafts and sends only to the selected conversation',async t=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 t.after(()=>browser.close())
 const page=await browser.newPage()
 const path='/messages/e2ee/t/123/'
 await page.route('**/*',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:`
   <main><div role="row"><h4>An</h4><div dir="auto">Chào</div></div>
   <div contenteditable="true" role="textbox">Nháp</div>
   <button aria-label="Gửi" onclick="window.sent.push(box.innerText);box.innerText=''">Gửi</button>
   </main><script>window.sent=[];window.box=document.querySelector('[role=textbox]')</script>`}))
 await page.goto('https://www.facebook.com'+path)
 const message='Xin chào "An" 👋'
 const run=(op,p=path)=>page.evaluate(`(${conversation})(${JSON.stringify(p)},"${op}",${JSON.stringify(message)})`)
 assert.equal((await run('read')).posts[0].body,'Chào')
 assert.equal(await run('insert'),'draft')
 assert.equal(await page.evaluate(()=>box.innerText),'Nháp')
 await page.evaluate(()=>box.innerText='')
 assert.equal(await run('insert'),'inserted')
 assert.equal(await run('send','/messages/t/999/'),null)
 await page.evaluate(()=>box.innerText='Đã thay đổi')
 assert.equal(await run('send'),'blocked')
 assert.deepEqual(await page.evaluate(()=>sent),[])
 await page.evaluate(()=>box.innerText='')
 assert.equal(await run('insert'),'inserted')
 assert.equal(await run('send'),'clicked')
 assert.equal(await run('check'),'empty')
 assert.equal(await run('send'),'blocked')
 assert.deepEqual(await page.evaluate(()=>sent),[message])
})

test('Embedded Messenger reads log articles and sends without opening or navigating tabs',async t=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 t.after(()=>browser.close())
 const page=await browser.newPage()
 const home='https://www.facebook.com/'
 const path='/messages/e2ee/t/456/'
 await page.route('**/*',route=>route.fulfill({contentType:'text/html; charset=utf-8',
   body:route.request().url()===home?'<body>Home</body>':`
    <main><div role="log"><div role="article"><h4>An</h4><span dir="auto"><div dir="auto">Tin mới</div></span></div></div>
    <div role="textbox" contenteditable="true"></div>
    <button aria-label="Gửi" onclick="const box=document.querySelector('[role=textbox]');parent.sent=box.innerText;box.innerText=''">Gửi</button></main>`}))
 await page.goto(home)
 const run=op=>page.evaluate(`(${frameAction})('test','${path}','${op}','Chào',${conversation})`)
 assert.equal(await run('open'),true)
 await page.frameLocator('#test').locator('[role=article]').waitFor()
 assert.equal((await run('read')).posts[0].body,'Tin mới')
 assert.equal(await run('insert'),'inserted')
 assert.equal(await run('send'),'clicked')
 assert.equal(await page.evaluate(()=>window.sent),'Chào')
 assert.equal(await run('close'),true)
 assert.equal(page.frames().length,1)
 assert.equal(page.context().pages().length,1)
 assert.equal(page.url(),home)
})

test('Delayed Lexical paste waits for matching text and only sends once',async t=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 t.after(()=>browser.close())
 const page=await browser.newPage()
 const path='/messages/e2ee/t/123/'
 await page.route('**/*',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:`
   <main><div role="region">
   <div role="textbox" contenteditable="true" data-lexical-editor="true"><p><br></p></div>
   <div role="button" aria-label="Gửi ✨">Emoji</div>
   </div></main><script>
   const box=document.querySelector('[role=textbox]')
   const button=document.querySelector('[role=button]')
   window.sent=0
   button.onclick=()=>{window.sent++;box.innerText=''}
   box.onpaste=e=>{
     e.preventDefault()
     const text=e.clipboardData.getData('text/plain')
     window.commit=()=>box.innerText=text
   }
   </script>`}))
 await page.goto('https://www.facebook.com/')
 const run=op=>page.evaluate(`(${frameAction})('test','${path}','${op}','Chào bạn',${conversation})`)
 await run('open')
 await page.frameLocator('#test').locator('[role=textbox]').waitFor()
 const frame=page.frames()[1]
 assert.equal(await run('insert'),'inserted')
 assert.equal(await run('ready'),'loading')
 await frame.evaluate(()=>window.commit())
 assert.equal(await run('ready'),'waiting')
 assert.equal(await run('insert'),'inserted')
 await frame.evaluate(()=>document.querySelector('[role=button]').setAttribute('aria-label','Nhấn Enter để gửi'))
 assert.equal(await run('ready'),'ready')
 assert.equal(await frame.evaluate(()=>window.sent),0)
 assert.equal(await run('send'),'clicked')
 assert.equal(await run('send'),'blocked')
 assert.equal(await frame.evaluate(()=>window.sent),1)
})

test('A pasted picture is attached once, sent with its caption, and never replaces a draft',async t=>{
 const {chatSession}=require('../src/messenger/chat')
 const {prepare}=require('../src/messenger/clipboard')
 const sharp=require('sharp')
 const file=await prepare(await sharp(require('node:crypto').randomBytes(1200*900*3),{raw:{width:1200,height:900,channels:3}}).png().toBuffer())
 assert.deepEqual([file.type,file.width,file.height],['image/jpeg',1200,900])
 assert.ok(file.data.length>262144)
 const browser=await chromium.launch({channel:'chrome',headless:true})
 t.after(()=>browser.close())
 const page=await browser.newPage()
 const home='https://www.facebook.com/',path='/messages/e2ee/t/7/'
 await page.route('**/*',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:route.request().url()===home?'<body>Home</body>':`
   <main><div role="log"></div><div role="region"><div id="tray"></div><input type="file" multiple hidden>
   <div role="textbox" contenteditable="true"></div><div role="button" aria-label="Gửi ✨" style="width:20px;height:20px"></div></div></main><script>
   parent.sent??=[];parent.picked??=0
   const input=document.querySelector('input'),box=document.querySelector('[role=textbox]'),button=document.querySelector('[role=button]')
   let files=[]
   const update=()=>button.setAttribute('aria-label',files.length||box.innerText.trim()?'Nhấn Enter để gửi':'Gửi ✨')
   box.oninput=update
   input.onchange=()=>{parent.picked++;const picked=[...input.files];if(!parent.accept)return;setTimeout(()=>{files=picked;tray.innerHTML='<img width=60 height=60 src="'+URL.createObjectURL(files[0])+'">';update()},100)}
   button.onclick=async()=>{const f=files[0];parent.sent.push([box.innerText.trim(),f?.name,f?.type,f?.size]);files=[];tray.innerHTML='';box.innerText='';update()}
   </script>`}))
 await page.goto(home)
 const chat=chatSession(['1','2'],async(op,win,tab,code)=>page.evaluate(code),ms=>new Promise(done=>setTimeout(done,ms/4)))
 await chat.open(path)
 await page.frameLocator('iframe').locator('[role=textbox]').waitFor()
 const frame=page.frames()[1],sent=()=>page.evaluate(()=>window.sent)
 await page.evaluate(()=>window.accept=true)
 await frame.evaluate(()=>document.querySelector('[role=textbox]').innerText='Nháp cũ')
 await assert.rejects(chat.send(path,'',file),e=>e.unsent)
 assert.deepEqual(await sent(),[])
 await frame.evaluate(()=>document.querySelector('[role=textbox]').innerText='')
 await chat.send(path,'Xem hình nè',file)
 await chat.send(path,'',{...file,id:'second'})
 assert.deepEqual(await sent(),[['Xem hình nè','image.jpg','image/jpeg',file.data.length],['','image.jpg','image/jpeg',file.data.length]])
 await page.evaluate(()=>window.accept=false)
 await assert.rejects(chat.send(path,'Chữ không đi một mình',{...file,id:'third'}),e=>e.unsent)
 assert.equal((await sent()).length,2)
})
