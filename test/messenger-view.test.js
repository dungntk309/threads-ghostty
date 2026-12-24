const test=require('node:test')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const width=require('string-width').default
const {view}=require('../src/messenger/messenger-view')
const {edit}=require('../src/messenger/composer')
const {conversation}=require('../src/messenger/chat')
const clean=s=>s
const labels=['Facebook','Threads','Messenger','YouTube','Game']
const plain=s=>s.replace(/\x1b\[[\d;]*m/g,'')
const feed=(url,items)=>({url,items:new Map(items.map(p=>[p.url,p])),pos:0,starts:[],limit:0,status:'',busy:false})
function data(){
 const list=feed('home',Array.from({length:12},(_,i)=>({url:'c'+i,name:'Nguyễn Thị Ánh Tuyết '+i,body:'Bạn ơi 👩‍💻 chiều nay họp lúc mấy giờ vậy nhỉ?',time:i+' giờ',unread:i%3===0})))
 const chat=feed('c1',[
   {url:'m0',body:'Chào 👋',name:'An',mine:false},{url:'m1',body:'Đi họp chưa?',name:'An',mine:false},
   {url:'m2',body:'Rồi nha '.repeat(20).trim(),name:'Bạn',mine:true},{url:'m3',body:'Không rõ',name:'Tin nhắn'}])
 Object.assign(chat,{chat:'An',draft:'',writable:true})
 return {list,chat}
}
const pictures={failed:()=>false,cells:(_,c,r)=>Array(r).fill('')}
const full=(f,parent,cols,rows,images)=>view(f,parent,{cols,rows,notice:'',labels,clean,images,pictures})
const draw=(f,parent,cols,rows=30,images=false)=>full(f,parent,cols,rows,images).rows.map(plain)
const at=(f,x,y)=>f.hits.find(h=>x>=h.x1&&x<=h.x2&&y>=h.y1&&y<=h.y2)
const find=(rows,s)=>{const y=rows.findIndex(r=>r.includes(s));return [width(rows[y].slice(0,rows[y].indexOf(s)))+1,y+1]}

test('Every Messenger screen fits the terminal at common sizes',()=>{
 for(const cols of [40,60,81,82,100,140])for(const height of [12,30])for(const state of [{},{draft:'nháp'},{composing:true,draft:'Dài '.repeat(150)},{busy:true},{composing:true,draft:'Chào',file:{width:1200,height:800}},{draft:'',file:{width:1200,height:800}},{writable:false}]){
   const {list,chat}=data()
   Object.assign(chat,state)
   for(const rows of [draw(list,null,cols,height),draw(chat,list,cols,height)]){
     assert.equal(rows.length,height)
     for(const row of rows)assert.ok(width(row)<=cols,cols+': '+row)
   }
 }
})

test('Own messages sit on the right, groups name the sender once, unsure ones stay left',()=>{
 const {list,chat}=data()
 const rows=draw(chat,list,100)
 const main=rows.map(r=>r.slice(r.indexOf(' │ ')+3))
 assert.equal(main.filter(r=>r.trim()==='An').length,1)
 assert.ok(main.some(r=>/^┃ Đi họp chưa\?/.test(r)))
 assert.ok(main.some(r=>/^ {10,}Rồi nha.* ┃$/.test(r)))
 assert.ok(main.some(r=>/^┃ Không rõ/.test(r)))
})

test('Click targets match the drawn text',()=>{
 for(const cols of [60,82,140]){
   const {list,chat}=data()
   let rows=draw(list,null,cols)
   assert.equal(at(list,...find(rows,'Tuyết 2')).select,'c2')
   assert.equal(at(list,...find(rows,'2 T')).key,'2')
   assert.equal(at(list,...find(rows,'4 Y')).key,'4')
   assert.equal(at(list,...find(rows,'5 G')).key,'5')
   assert.equal(at(list,...find(rows,'↻')).key,'r')
   rows=draw(chat,list,cols)
   assert.equal(at(chat,...find(rows,'Esc Quay')).key,'b')
   const [x,y]=find(rows,'Tab hoặc click')
   for(const dy of [-1,0,1])assert.ok(at(chat,x,y+dy).compose)
   if(cols>=82)assert.equal(at(chat,...find(rows,'2 giờ')).open,'c2')
 }
})

test('The send button returns the draft and the picture button is separate',()=>{
 const {list,chat}=data()
 Object.assign(chat,{composing:true,draft:'Chào'})
 const rows=draw(chat,list,100)
 assert.equal(edit(chat,at(chat,...find(rows,'[ Gửi ]')).key),'Chào')
 assert.ok(at(chat,...find(rows,'[ Ảnh tắt ]')).images)
})

test('Chrome tells own messages by label first, then by side',async t=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 t.after(()=>browser.close())
 const page=await browser.newPage()
 const row=(side,label,text)=>`<div role="row" style="display:flex;justify-content:${side}">${label&&`<h5>${label}</h5>`}<div dir="auto">${text}</div></div>`
 await page.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<main style="width:900px">'+
   row('start','Bạn đã gửi','a')+row('end','An','b')+row('end','','c')+row('start','','d')+row('center','','e')+'</main>'}))
 const path='/messages/t/1/'
 await page.goto('https://www.facebook.com'+path)
 const {posts}=await page.evaluate(`(${conversation})("${path}","read")`)
 assert.deepEqual(posts.map(p=>p.mine),[true,false,true,false,undefined])
})

test('The screen reader copy becomes sender and time, never message text',async t=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 t.after(()=>browser.close())
 const page=await browser.newPage()
 const row=(...parts)=>'<div role="row">'+parts.map(p=>`<div dir="auto">${p}</div>`).join('')+'</div>'
 await page.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<main style="width:900px">'+
   row('Chợ ẹ','Nhập, Tin nhắn do An ✂️ gửi lúc 18:14: Chợ ẹ')+
   row('Mai 9:30 nha: ok','Nhập, Tin nhắn do Bạn gửi lúc 18:18: Mai 9:30 nha: ok')+
   row('Cuộc gọi thoại','40 giây','Gọi lại','Nhập, Tin nhắn do An ✂️ gửi lúc 19:27: Có một file đính kèm nội dung phong phú')+
   row('Hi','Enter, Message sent Today at 6:14 PM by You: Hi')+'</main>'}))
 const path='/messages/t/1/'
 await page.goto('https://www.facebook.com'+path)
 const {posts}=await page.evaluate(`(${conversation})("${path}","read")`)
 assert.deepEqual(posts.map(p=>[p.name,p.mine,p.time,p.body]),[
   ['An ✂️',false,'18:14','Chợ ẹ'],['Bạn',true,'18:18','Mai 9:30 nha: ok'],
   ['An ✂️',false,'19:27','☎ Cuộc gọi thoại · 40 giây'],['You',true,'6:14 PM','Hi']])
 for(const cols of [40,82,140]){
   const {list,chat}=data()
   chat.items=new Map(posts.map(p=>[p.url,p]))
   const rows=draw(chat,list,cols)
   for(const r of rows)assert.ok(width(r)<=cols)
   assert.ok(rows.some(r=>r.includes('An ✂️ · 18:14')))
   assert.ok(rows.some(r=>/ Bạn · 18:18$/.test(r)))
   assert.ok(rows.some(r=>/ Mai 9:30 nha: ok ┃$/.test(r)))
 }
})

test('A new time heading appears after five minutes, not for every message',()=>{
 const {list,chat}=data()
 chat.items=new Map(['18:14','18:16','18:18','18:19','19:26'].map((time,i)=>['m'+i,{url:'m'+i,name:'An',mine:false,body:'Tin '+i,time}]))
 const text=draw(chat,list,100).join('\n')
 assert.deepEqual(text.match(/An · [\d:]+/g),['An · 18:14','An · 18:19','An · 19:26'])
})

test('Replies split the quote, stickers and private photos are kept, status text is dropped',async t=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 t.after(()=>browser.close())
 const page=await browser.newPage()
 const say=(who,time,text)=>`<span dir="auto">Nhập, Tin nhắn do ${who} gửi lúc ${time}: ${text}</span>`
 const row=html=>`<div role="article">${html}</div>`,d=s=>`<div dir="auto">${s}</div>`
 const file='Có một file đính kèm nội dung phong phú'
 await page.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<main style="width:900px"><div role="log">'+
   row('<h4>An đã trả lời bạn</h4>'+d('An đã trả lời bạn')+d('ok')+d('ok nha')+say('An','20:01','ok nha'))+
   row('<h4>Bạn đã trả lời An</h4>'+d('Tin nhắn gốc: Mấy giờ họp?')+d('3 giờ')+say('Bạn','20:02','3 giờ 😂'))+
   row('<div role="img" aria-label="Nhãn dán mèo" style="width:120px;height:120px;background-image:url(https://x.fbcdn.net/s.png);background-size:480px 360px"></div>'+say('An','20:03',file))+
   row('<img id="p" width="200" height="100">'+say('Bạn','20:04',file))+
   row(d('xong')+d('Đã gửi')+say('Bạn','20:05','xong'))+
   row(d('An đã trả lời chưa?')+say('Bạn','20:06','An đã trả lời chưa?'))+'</div></main>'}))
 const path='/messages/e2ee/t/1/'
 await page.goto('https://www.facebook.com'+path)
 await page.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=800;c.height=400
   c.getContext('2d').fillRect(0,0,800,400)
   p.src=URL.createObjectURL(await new Promise(r=>c.toBlob(r)));await p.decode()
 })
 const run=(op,m)=>page.evaluate(`(${conversation})("${path}","${op}",${JSON.stringify(m)})`)
 const {posts}=await run('read')
 assert.deepEqual(posts.slice(0,2).map(p=>[p.name,p.mine,p.target,p.quote,p.body]),[['An',false,'bạn','ok','ok nha'],['Bạn',true,'An','Mấy giờ họp?','3 giờ 😂']])
 assert.deepEqual([posts[2].kind,posts[2].image,posts[2].ratio,posts[2].body],['Nhãn dán','https://x.fbcdn.net/s.png#fit=4x3',1,''])
 assert.match(posts[3].image,/^blob:.*#fit=1x1$/)
 assert.deepEqual(posts.slice(4).map(p=>[p.body,p.quote]),[['xong',undefined],['An đã trả lời chưa?',undefined]])
 const {thumbnail,original}=require('../src/ui/pictures')
 const load=(src,max)=>run('picture',{src,max})
 const big=await original(posts[3].image,load)
 const size=await require('sharp')(big.data).metadata()
 assert.deepEqual([big.type,size.width,size.height],['webp',800,400])
 const png=await require('sharp')(await thumbnail(posts[3].image,load)).metadata()
 assert.deepEqual([png.width,png.height],[480,240])
 for(const cols of [40,82,140])for(const images of [false,true]){
   const {list,chat}=data()
   list.items=new Map([['c1',{url:'c1',name:'An',body:'ok'}]])
   chat.items=new Map(posts.map(p=>[p.url,p]))
   const {rows,areas}=full(chat,list,cols,50,images)
   for(const r of rows)assert.ok(width(r)<=cols)
   assert.ok(rows.some(r=>r.includes('↩ Trả lời bạn: ok')))
   assert.equal(rows.some(r=>r.includes('[Nhãn dán')),!images)
   assert.equal(areas.length,images?2:0)
   for(const a of areas)assert.equal(at(chat,a.x+a.cols-1,a.y+a.rows-1).preview,a.src)
   if(!images){
     assert.equal(at(chat,...find(rows.map(plain),'[Nhãn dán')).preview,posts[2].image)
     assert.equal(at(chat,...find(rows.map(plain),'[Ảnh ·')).preview,posts[3].image)
   }
   for(const a of areas)for(let i=0;i<a.rows;i++){
     const line=plain(rows[a.y-1+i])
     assert.equal(line.padEnd(cols).slice(a.x-1,a.x-1+a.cols).trim(),'')
     assert.match(line,/[┃│]/)
   }
 }
})
