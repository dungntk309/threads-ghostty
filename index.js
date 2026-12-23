#!/usr/bin/env node
const {launch,read,home}=require('./reader')
const {more,LOW,RESERVE,BATCH,insert,excludePrevious}=require('./paging')
const wrap=require('wrap-ansi').default
const input=process.stdin,out=process.stdout
const {connect,choose}=require('./existing')
const modes=['facebook','threads','messenger']
const labels=['Facebook','Threads','Messenger']
let command,inbox,social,facebook,batchSize,brand
function setMode(mode){
 command=mode
 inbox=mode==='messenger'
 facebook=mode==='facebook'
 social=inbox||facebook
 batchSize=facebook?5:BATCH
 brand=labels[modes.indexOf(mode)]
}
const invoked=require('node:path').basename(process.argv[1])
setMode(modes.includes(invoked)?invoked:'threads')
const sessions=new Map()
let switching=false
const separate=!social&&process.argv.includes('--separate')
const arg=process.argv.slice(2).find(a=>a!=='--separate'&&a!=='--chrome')
const clean=s=>s.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'')
const paint=(code,s)=>'\x1b['+code+'m'+s+'\x1b[0m'
let lastClick,ctx,closed=false,active=false,current,parent
function feed(url){return {url,items:new Map(),pos:0,status:'Đang mở '+brand+'…',busy:false,queued:0,starts:[],limit:0}}
function render(){
 if(closed)return
 const f=current,w=Math.max(8,Math.min(out.columns-6,82)),h=Math.max(1,out.rows-4)
 f.left=Math.max(0,Math.floor((out.columns-w-2)/2))
 f.right=f.left+w+2
 const pad=' '.repeat(f.left)
 const fit=s=>wrap(s,w,{hard:true}).split('\n')[0]
 const lines=[]
 f.starts=[]
 const original=parent&&(f.items.get(f.url)||parent.items.get(f.url))
 const replies=[...f.items.values()].filter(post=>post.url!==f.url)
 const posts=original?[original,...replies]:replies
 for(const post of posts){
   if(!post.body)continue
   const root=post===original,reply=parent&&!root
   const indent=reply?4:0
   const rail=reply?paint('2','  │ '):''
   const label=root?'  ·  Bài gốc':reply&&post.name===original?.name?'  ·  Tác giả':''
   const start={line:lines.length,url:post.url}
   f.starts.push(start)
   const header=clean(post.name+'  '+post.time+label)
   lines.push((reply?paint('2','  ╭ '):'')+paint(root?'1;35':'1;36',wrap(header,w-indent,{hard:true}).split('\n')[0]))
   if(post.width!==w-indent){
     post.width=w-indent
     post.lines=wrap(clean(post.body),post.width,{hard:true}).split('\n')
   }
   lines.push(...post.lines.map(line=>rail+line))
   const metrics=[post.likes&&'♡ '+post.likes,post.replies&&'↩ '+post.replies].filter(Boolean)
   if(metrics.length)lines.push(rail+paint('2',clean(metrics.join('    ')).slice(0,w-indent)))
   start.end=lines.length
   if(root){
     lines.push('',paint('1','Phản hồi')+paint('2',('  ·  '+replies.length+' đã tải').slice(0,w-8)),paint('2','─'.repeat(w)))
     if(!replies.length)lines.push(paint('2',fit(f.busy?'Đang tải bình luận…':'Chưa thấy bình luận có chữ.')))
   }else if(reply)lines.push(paint('2','  ╰'+'─'.repeat(w-3)))
   else lines.push(paint('2','─'.repeat(w)),'')
 }
 f.limit=Math.max(0,lines.length-h,f.starts.at(-1)?.line||0)
 f.pos=Math.max(0,Math.min(f.pos,f.limit))
 const at=line=>f.starts.findLast(x=>x.line<=line)
 const chosen=f.starts.find(x=>x.url===f.selected)
 if(!chosen||chosen.line>=f.pos+h||chosen.line<(at(f.pos)?.line??0))f.selected=at(f.pos)?.url
 const view=lines.slice(f.pos,f.pos+h).map((line,i)=>{
   const post=at(f.pos+i)
   if(!post||post.url!==f.selected||f.pos+i>=post.end)return '  '+line
   return paint('1;32',i===0||post.line===f.pos+i?'▶ ':'│ ')+line
 })
 while(view.length<h)view.push('')
 const title=parent?'← Quay lại   ·   '+clean(original?.name||'Bình luận'):brand+(inbox?'  ·  Xem trước':'  ·  Trang chủ')
 const button=social?'[ Đọc lại ]':'[ ↻ Tải lại ]'
 const label=fit(title)
 f.reloadX=parent?null:f.left+Math.max(0,w-button.length)+1
 const heading=parent?paint('1',label):paint('1',label.slice(0,Math.max(0,w-button.length-1)).padEnd(Math.max(0,w-button.length)))+paint('1;36;7',button)
 const status=f.status || (parent ? 'Bình luận   ·   Esc quay lại' : f.starts.length+(inbox?' trò chuyện':' bài')+'   ·   Cuộn để xem thêm')
 const keys=inbox?'↑ ↓ Cuộn   j/k Chọn   r Đọc lại   q Thoát':parent?'Esc Quay lại   ↑ ↓ Cuộn   q Thoát':'Nhấp đúp hoặc Enter xem bình luận   j/k Chọn   q Thoát'
 let nav=''
 f.tabs=[]
 if(!separate){
   let col=0
   for(let i=0;i<modes.length;i++){
     const title=(i+1)+' '+(w>=41?labels[i]:['FB','TH','MS'][i])
     if(col+title.length>w)break
     f.tabs.push({start:f.left+1+col,end:f.left+col+title.length,key:String(i+1)})
     nav+=paint(command===modes[i]?'1;36':'2',title)+'  '
     col+=title.length+2
   }
 }
 out.write('\x1b[H'+[heading,nav,...view,paint('33',fit(status)),paint('2',fit(keys))].map(s=>'\x1b[2K'+pad+s).join('\r\n'))
}
function ahead(f){
 const end=f.pos+Math.max(1,out.rows-4)
 return f.starts.length-1-f.starts.findLastIndex(x=>x.line<end)
}
function prefetch(f){
 if(switching||inbox||closed||current!==f||f.url!==home||f.busy||!f.items.size||ahead(f)>=(facebook?5:RESERVE))return
 load(f)
}
// Never scroll a different tab or a discussion after leaving a paused feed.
function waitForFeed(f,token){
 const valid=()=>!closed&&!switching&&current===f&&f.token===token&&!inbox&&!parent
 const check=async()=>{
   if(!valid())return
   try{
     const ready=await f.page.visible()
     if(!valid())return
     if(ready)return load(f)
     if(f.retryPending&&Date.now()>=(f.retryAt||0)&&ahead(f)<=2){
       f.retryPending=false
       return load(f)
     }
   }catch(e){
     if(!valid())return
     if(!e.message.includes('Quay lại Ghostty')){
       f.status='Không thấy trang '+brand+'. Nhấn '+(facebook?1:2)+' để kết nối lại.'
       render()
       return
     }
   }
   f.wake=setTimeout(check,3000).unref()
 }
 if(f.recovery==='blocked')f.status='Tạm dừng tải lại. Kiểm tra bản nháp, hộp thoại hoặc đăng nhập.'
 else if(f.recovery==='cooldown'||f.misses)f.status=f.items.size+' bài · '+(f.retryPending?'Đang chờ thử lại…':'Chưa có thêm bài. Cuộn tiếp để thử lại.')
 else if(!f.status)f.status=f.items.size+' bài · Chờ tab '+brand+' hiện lại.'
 f.wake=setTimeout(check,2200).unref()
}
async function load(f,first=false){
 if(f.busy||closed)return
 clearTimeout(f.wake)
 const token=f.token=Symbol()
 let refill=false,paused=false
 f.busy=true
 f.status=first?(f.excluded?'Đang tìm bài chưa đọc…':'Đang mở '+brand+'…'):'Đang tải thêm…'
 render()
 try{
   if(!f.page)f.page=await ctx.newPage()
   const p=f.page
   if(first)await p.goto(f.url,{waitUntil:'domcontentloaded',timeout:25000})
   f.source=''
   f.hidden=false
   f.recovery=null
   const count=f.items.size
   if(!first||f.excluded&&f.url===home)await more(p,f,()=>!closed&&token===f.token,status=>{f.status=status;if(current===f)render()},{
     target:first?1:f.url===home&&!inbox?batchSize:1,
     allowRefresh:()=>!first&&!inbox&&ahead(f)<=(facebook?2:LOW),
     progress:added=>{
       if(f.queued){f.pos+=f.queued;f.queued=0}
       f.status=inbox?'Đang đọc…':f.items.size+' bài  ·  +'+added+'  ·  Đang tải thêm…'
       if(current===f)render()
     }
   })
   else for(let i=0;i<14&&!closed&&token===f.token;i++){
     await p.waitForTimeout(400)
     if(token!==f.token)return
     const posts=(await read(p))||[]
     if(token!==f.token)return
     insert(f,posts)
     if(f.items.size>count){
       if(first&&f.url!==home&&f.items.size===1&&f.items.has(f.url)&&i<5)continue
       break
     }
     if(facebook&&f.url===home&&i%2===1){
       f.hidden=!!(await p.advance())?.hidden
       if(f.hidden)break
     }
     if(p.url().includes('/login'))break
   }
   if(token!==f.token)return
   if(f.resume){f.pos=f.resume;f.resume=0}
   refill=f.items.size>count&&(first||f.items.size-count>=batchSize)
   paused=!inbox&&p.visible&&f.url===home&&f.hidden&&f.items.size-count<batchSize
   if(first&&!count&&!f.items.size&&facebook&&f.hidden){paused=false;refill=true}
   if(f.recovery==='blocked'||f.items.size>count)f.retryPending=false
   if(paused&&f.items.size===count&&ahead(f)>(facebook?2:LOW)){
     f.status=f.items.size+' bài · Cuộn tiếp để đọc các bài đã tải.'
   }else if(f.items.size===count&&f.excluded){
     f.status='Chưa thấy bài khác. Cuộn tiếp hoặc nhấn r để thử lại.'
   }else if(f.items.size===count&&social){
     f.status=inbox?'Hết bản xem trước đang hiển thị. Nhấn r để đọc lại.':f.url===home?f.items.size+' bài · Chưa có thêm bài. Cuộn tiếp để thử lại.':'Chưa có thêm bình luận. Esc để quay lại.'
   }else if(f.items.size===count){
     const guest=p.isGuest?await p.isGuest():await p.locator('a[href*="/login"],input[type=password]').count()
     f.status=guest?'Chưa có thêm bài. Thoát bằng q rồi chạy threads login': f.source==='reload'?'Tab bị ẩn, tải lại chưa có bài mới. Để lộ trang chủ rồi cuộn tiếp.':'Chưa có thêm nội dung. Cuộn xuống để thử lại.'
   }else f.status=!inbox&&!first&&f.url===home?f.items.size+' bài  ·  +'+(f.items.size-count)+(f.source==='reload'?' sau khi tải lại':' khi cuộn'):''
 }catch(e){
   if(token!==f.token)return
   if(e.message.includes('AppleScript is turned off')){
     await quit()
     console.error('Chrome đang chặn Apple Events. Trong Chrome, chọn View → Developer → Allow JavaScript from Apple Events rồi chạy lại threads. Quyền áp dụng cho toàn trình duyệt.')
     return
   }
   paused=!inbox&&f.page?.visible&&f.url===home&&e.message.includes('Quay lại Ghostty')
   f.status=clean((e.stderr||e.message).split("\n")[0])
 }finally{
   if(token===f.token){
     f.busy=false;f.queued=0
     if(current===f){
       if(paused)waitForFeed(f,token)
       render()
       if(refill&&!paused){if(!f.items.size)load(f);else prefetch(f)}
     }
   }
 }
}
async function switchTo(next){
 if(switching||closed||separate)return
 switching=true
 lastClick=null
 const prior=command
 const old=parent||current
 current.token=null
 current.queued=0
 current.busy=false
 current.status='Đang chuyển sang '+labels[modes.indexOf(next)]+'…'
 render()
 try{
   if(ctx&&(parent||inbox))await current.page?.back()
   if(parent){parent=null;current=old}
   old.status=''
   let session=sessions.get(next)
   const linked=next==='threads'?null:sessions.get(next==='facebook'?'messenger':'facebook')
   let target
   try{target=await choose(next!=='threads',session?.target||linked?.target)}
   catch(e){
     if(!session&&!linked)throw e
     target=await choose(next!=='threads')
     session=null
   }
   if(closed)return
   if(!session){
     const connection=next==='threads'?await connect(target):await require('./social').connectSocial(next,target)
     session={target,ctx:connection,feed:feed(home)}
     sessions.set(next,session)
   }
   if(closed)return
   if(sessions.has(prior)&&ctx===sessions.get(prior).ctx)sessions.get(prior).feed=old
   setMode(next)
   ctx=session.ctx
   current=session.feed
   current.status=''
   switching=false
   if(inbox||!current.items.size){
     if(inbox){
       const previous=current
       current=feed(home)
       current.resume=previous.pos
       current.page=previous.page
       session.feed=current
     }
     load(current,true)
   }else{
     render()
     prefetch(current)
   }
 }catch(e){
   switching=false
   current.status=clean(e.message.split('\n')[0])
   render()
 }
}
async function quit(){
 if(closed)return
 closed=true
 if(active){
   input.setRawMode(false); input.pause()
   out.write('\x1b[?1000l\x1b[?1006l\x1b[?25h\x1b[?1049l')
 }
 await ctx?.close().catch(()=>{})
}
function key(k){
 if(k==='q'||k==='\x03')return quit()
 if(closed||switching)return
 if(!separate&&/^[123]$/.test(k))return switchTo(modes[Number(k)-1])
 const f=current
 const navClick=k.match(/^\x1b\[<0;(\d+);2M$/)
 if(navClick){
   const x=Number(navClick[1])
   const tab=f.tabs.find(t=>x>=t.start&&x<=t.end)
   if(tab)return key(tab.key)
   return
 }
 if(!ctx)return
 if(k==='\x1b'||k==='\x1b[D'||k==='b'){
   if(parent){
     lastClick=null
     f.token=null
     current=parent;parent=null
     if(separate)f.page?.close().catch(()=>{})
     else f.page.back().catch(()=>{})
     render()
     prefetch(current)
   }
   return
 }
 if(!f.page)return
 if(k==='r'&&(!f.busy||f.items.size)){
   f.token=null
   f.busy=false
   if(facebook&&!parent){f.retryPending=true;return load(f)}
   current=feed(f.url)
   current.page=f.page
   if(!social&&!parent)current.excluded=excludePrevious(f)
   return load(current,true)
 }
 const click=k.match(/^\x1b\[<0;(\d+);(\d+)M$/)
 if(click){
   const x=Number(click[1]),y=Number(click[2])
   const left=f.left
   if(y===1&&f.reloadX&&x>=f.reloadX&&x<=f.right-2)return key('r')
   if(parent&&y===1&&x>left&&x<=left+10)return key('b')
   const line=f.pos+y-3
   const hit=y>=3&&y<=out.rows-2&&x>left&&x<=f.right&&f.starts.find(s=>line>=s.line&&line<s.end)
   if(!hit){lastClick=null;return}
   const now=performance.now()
   const twice=lastClick?.url===hit.url&&now-lastClick.time<=500&&Math.abs(lastClick.x-x)<=2&&Math.abs(lastClick.y-y)<=1
   f.selected=hit.url
   lastClick={url:hit.url,x,y,time:now}
   if(twice&&!parent)return key('\r')
   render()
   return
 }
 if(k.endsWith('m')&&k.startsWith('\x1b[<'))return
 lastClick=null
 if(k==='\r'&&!parent&&!inbox){
   const item=f.starts.find(x=>x.url===f.selected)
   if(item){
     parent=f;current=feed(item.url)
     if(!separate){
       f.token=null;f.busy=false;f.queued=0;f.status=''
       current.page=f.page
     }
     load(current,true)
   }
   return
 }
 const step=Math.max(1,out.rows-6)
 const d={'\x1b[A':-1,'\x1b[B':1,' ':step}
 if(k==='j'||k==='k'){
   const index=f.starts.findIndex(x=>x.url===f.selected)
   const next=f.starts[index+(k==='j'?1:-1)]
   if(next){f.selected=next.url;f.pos=next.line}
 } else if(k==='g')f.pos=0
 else if(k==='G')f.pos=f.limit
 else if(k==='\x1b[6~')f.pos+=step
 else if(k==='\x1b[5~')f.pos-=step
 else if(k in d)f.pos+=d[k]
 else if(/^\x1b\[<6[45];/.test(k))f.pos+=k.startsWith('\x1b[<64;')?-3:3
 else return
 const extra=Math.max(0,f.pos-f.limit)
 if(k!=='j'&&k!=='k')f.selected=null
 render()
 const down=k==='G'||k==='j'||k===' '||k==='\x1b[B'||k==='\x1b[6~'||k.startsWith('\x1b[<65;')
 if(!down){f.queued=0;f.retryPending=false}
 else if(!inbox&&f.url===home?ahead(f)<=(facebook?2:LOW):f.limit-f.pos<out.rows){
   if(!inbox&&!parent)f.retryPending=true
   if(f.starts.length)f.queued=Math.min(6,f.queued+extra)
   if(!f.busy)load(f)
 }
}
async function main(){
 if(arg==='chrome'&&!separate)return require('./chrome-start').start()
 if(social&&(arg||!input.isTTY||!out.isTTY))return console.log(brand+' · Mở www.facebook.com trong Chrome rồi chạy '+command+' trong Ghostty.')
 if(arg==='login'){
   if(!separate)return console.log('Đăng nhập trên www.threads.com rồi quay lại Ghostty.')
   ctx=await launch(true)
   console.log('Đăng nhập trên Chrome, sau đó đóng cửa sổ Chrome vừa mở và chạy threads.')
   await ctx.pages()[0].goto(home+'login',{waitUntil:'domcontentloaded'})
   return
 }
 if(arg||!input.isTTY||!out.isTTY)return console.log('threads  •  Đọc trong Ghostty\nthreads chrome  •  Khởi động Chrome để đọc khi cửa sổ bị che\nthreads login  •  Hướng dẫn đăng nhập\nthreads --separate  •  Dùng hồ sơ riêng')
 current=feed(home)
 input.setRawMode(true);active=true
 out.write('\x1b[?1049h\x1b[?25l\x1b[?1000h\x1b[?1006h')
 input.setEncoding('utf8')
 input.on('data',s=>{for(const k of s.match(/\x1b\[<?[\d;]*[A-Za-z~]|[\s\S]/g)||[])key(k)})
 out.on('resize',render)
 render()
 if(!separate)return switchTo(command)
 ctx=await launch()
 if(closed)return ctx.close()
 await load(current,true)
}
process.on('SIGTERM',quit)
process.on('SIGINT',quit)
main().catch(async e=>{await quit();console.error((e.stderr||e.message).split('\n')[0]);process.exitCode=1})
