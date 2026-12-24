#!/usr/bin/env node
const {parseLink,linkedPage}=require('./src/feed/link')
const {launch,read,home}=require('./src/feed/reader')
const {firstComments,more,LOW,RESERVE,BATCH,insert,excludePrevious}=require('./src/feed/paging')
const {keys,edit,oneLine}=require('./src/messenger/composer')
const {readClipboard}=require('./src/messenger/clipboard')
const stringWidth=require('string-width').default
const wrap=require('wrap-ansi').default
const input=process.stdin,out=process.stdout
const {connect,choose,call,useBridge,closeBridge}=require('./src/chrome/existing')
const {branches,badge,updateInbox}=require('./src/feed/features')
const {view:messengerView}=require('./src/messenger/messenger-view')
const {sync}=require('./src/feed/history')
const {pictures:pictureCache,original}=require('./src/ui/pictures')
const pictures=pictureCache(render,undefined,(src,max)=>current.page?.picture?.(src,max))
const preview=require('./src/ui/preview')
const {pacer,screen}=require('./src/ui/screen')
const frame=pacer(render),display=screen()
let images=false,badgeCount=0,notice='',noticeTimer,checking=false,watchTarget
const modes=['facebook','threads','messenger']
const labels=['Facebook','Threads','Messenger']
const tabs=[...labels,'YouTube','Game']
let onYoutube=false,youtubeTabs=[],youtubeLeft=0,youtubeWidth=0
const {play,profileHint}=require('./src/feed/player')
let youtubeWindow,profileWarning=''
const readerWindow=()=>sessions.get(command)?.target[0]||''
const {FOLDER,readJSON,writeJSON}=require('./src/store')
const youtubeFile=require('node:path').join(FOLDER,'youtube.json')
const videos=require('./src/feed/youtube').youtube(()=>{if(onYoutube)render()},undefined,
 (id,onState,permission)=>play(id,onState,youtubeWindow||readerWindow(),call,permission),
 signal=>require('./src/feed/youtube-home').home(signal,youtubeWindow||readerWindow()),
 {load:()=>readJSON(youtubeFile),save:data=>writeJSON(youtubeFile,data)})
const {arcade}=require('./src/games/arcade')
const easel=require('./src/games/art').easel(render,!!process.env.TMUX)
const {pack}=require('./src/games/board')
// The game covers the current page, which stays as it is underneath.
let games=null,playing=false,gameHits=[],gameTimer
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
const markedUnread=new Set()
// Unsent text and picture per conversation. Memory only.
const drafts=new Map()
const keepDraft=f=>drafts.set(f.url,{draft:f.draft,file:f.file})
let switching=false
const separate=!social&&process.argv.includes('--separate')
const arg=process.argv.slice(2).find(a=>a!=='--separate'&&a!=='--chrome')
const direct=['youtube','game'].includes(invoked)?invoked:null
const startPage=direct||(!social&&['youtube','game'].includes(arg)?arg:null)
const clean=s=>s.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'')
const paint=(code,s)=>'\x1b['+code+'m'+s+'\x1b[0m'
let linkInput,lastClick,ctx,closed=false,active=false,current,parent
function feed(url){return {url,folded:new Set(),items:new Map(),pos:0,status:'Đang mở '+brand+'…',busy:false,starts:[],limit:0}}
function render(){
 if(closed)return
 frame.drawn()
 if(playing)return renderGame()
 if(onYoutube)return renderYoutube()
 const f=current
 if(inbox)return renderMessenger(f)
 const w=Math.max(8,Math.min(out.columns-6,82)),h=Math.max(1,out.rows-4)
 f.left=Math.max(0,Math.floor((out.columns-w-2)/2))
 f.right=f.left+w+2
 const pad=' '.repeat(f.left)
 const fit=s=>wrap(s,w,{hard:true}).split('\n')[0]
 const lines=[],areas=[]
 f.starts=[]
 const detail=parent&&!f.link
 const original=detail&&(f.items.get(f.url)||parent.items.get(f.url))
 const replies=f.preview||[...f.items.values()].filter(post=>post.url!==f.url)
 const posts=original?[{post:original},...branches(replies,f.folded)]:replies.map(post=>({post}))
 for(const {post,depth=0,children=0} of posts){
   if(!post.body)continue
   const root=post===original,reply=detail&&!root
   const indent=reply?Math.min(w-4,4+3*depth):0
   const prefix=reply?' '.repeat(indent-4):''
   const rail=reply?paint('2',prefix+'  │ '):''
   const label=root?'  ·  Bài gốc':reply&&post.name===original?.name?'  ·  Tác giả':''
   const start={line:lines.length,url:post.url,children}
   f.starts.push(start)
   const marker=children?(f.folded.has(post.url)?'▸ ':'▾ ')+children+' · ':''
   const header=marker+clean(post.name+'  '+post.time+label)
   lines.push((reply?paint('2',prefix+'  ╭ '):'')+paint(root?'1;35':'1;36',wrap(header,w-indent,{hard:true}).split('\n')[0]))
   if(post.width!==w-indent){
     post.width=w-indent
     const body=post.expandable?post.body.replace(/(?:Xem thêm|See more)\s*$/i,'').trimEnd():post.body
     post.lines=wrap(clean(body),post.width,{hard:true}).split('\n')
   }
   const long=(!detail&&(post.lines.length>6||post.expandable))||(root&&facebook&&post.expandable)
   const shown=!detail&&long&&!post.expanded?post.lines.slice(0,6):post.lines
   lines.push(...shown.map(line=>rail+line))
   if(long){
     start.expand=lines.length
     lines.push(paint('1;36',post.expanding?'[ Đang mở… ]':post.expanded?'[ Thu gọn ]':'[ Xem thêm ]'))
   }
   if(post.image){
     const from=lines.length,x1=f.left+3+indent
     const all=post.images?.length?post.images:[post.image]
     const name=all.length>1?'Ảnh 1/'+all.length:'Ảnh'
     let cells
     if(images&&!pictures.failed(post.image)){
       const rows=Math.min(9,Math.max(2,Math.floor(h/2)),Math.max(2,Math.floor((w-indent)/4)))
       const cols=Math.min(w-indent,rows*4)
       cells=cols
       areas.push({src:post.image,x:x1,line:from,cols,rows})
       lines.push(...pictures.cells(post.image,cols,rows).map(row=>row&&' '.repeat(indent)+row))
       if(all.length>1){
         const label=('['+name+' · p để mở hết]').slice(0,w-indent)
         cells=Math.max(cols,label.length)
         lines.push(rail+paint('2',label))
       }
     }else{
       const label=(images?'[Ảnh không tải được]':'['+name+' · Ctrl+P để hiện]').slice(0,w-indent)
       cells=label.length
       lines.push(rail+paint('2',label))
     }
     start.picture={all,from,to:lines.length,x1,x2:x1+cells-1}
   }
   if(post.video!=null&&!f.link){
     start.video=lines.length
     const time=post.video?' · '+Math.floor(post.video/60)+':'+String(post.video%60).padStart(2,'0'):''
     lines.push(rail+paint('1;35',('[▶ Video'+time+' · o để xem]').slice(0,w-indent)))
   }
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
 const title=f.link?'← Quay lại   ·   '+(f.link.fb?'Facebook':'Threads'):parent?'← Quay lại   ·   '+clean(original?.name||'Bình luận'):brand+'  ·  Trang chủ'
 const button='[ ↻ Tải lại ]'
 const label=fit(title)
 const showReload=!(parent||f.link)||w>=button.length+13
 f.reloadX=!showReload?null:f.left+Math.max(0,w-button.length)+1
 const room=Math.max(0,w-button.length)
 const short=wrap(label,Math.max(1,room-1),{hard:true}).split('\n')[0]
 const heading=!showReload?paint('1',label):paint('1',short+' '.repeat(Math.max(0,room-stringWidth(short))))+paint('1;36;7',button)
 const status=f.status||(f.link?'Đang đọc liên kết   ·   Esc quay lại':parent?'Bình luận   ·   Esc quay lại':f.starts.length+' bài   ·   Cuộn để xem thêm')
 const keys=f.link?'Esc Quay lại   r Tải lại   x Xem thêm   ↑↓ Cuộn':parent?'l Link   r Tải lại   Click ▾ để gọn nhánh   Esc Quay lại   Ctrl+P Ảnh   p Mở ảnh   o Video':'l Link   Enter Bình luận   x Thêm   Ctrl+P Ảnh   p Mở ảnh   o Video   r Tải lại   q Thoát'
 const toggle=w>=14?(images?'[ Ảnh bật ]':'[ Ảnh tắt ]'):''
 let {nav,col,hits}=tabBar(f.left,w-toggle.length,modes.indexOf(command))
 f.tabs=hits
 if(toggle){
   f.tabs.push({start:f.left+w-toggle.length+1,end:f.left+w,key:'\x10'})
   nav+=' '.repeat(w-toggle.length-col)+paint(images?'1;32':'1;36',toggle)
 }
 const prompt=linkInput&&('Link › '+clean(linkInput.draft).slice(-Math.max(1,w-9))+'▏')
 const hint=linkInput&&(linkInput.error||'Dán link Facebook hoặc Threads   Enter Mở   Esc Hủy   Ctrl+U Xóa')
 const rows=[heading,nav,...view,paint('33',fit(prompt||notice||status)),paint('2',fit(hint||keys))]
 const visible=areas.filter(a=>pictures.inline?a.line<f.pos+h&&a.line+a.rows>f.pos:a.line>=f.pos&&a.line+a.rows<=f.pos+h).map(a=>({...a,y:3+a.line-f.pos}))
 const seq=display.frame(rows.map(s=>pad+s),pictures.draw(visible))
 if(seq)out.write(seq)
}
function tabBar(left,w,active){
 let nav='',col=0
 const hits=[]
 if(!separate)for(let i=0;i<tabs.length;i++){
   const total=Math.max(badgeCount,markedUnread.size)
   const title=(i+1)+' '+(w>=60?tabs[i]:['FB','TH','MS','YT','GM'][i])+(i===2&&total?' ('+total+')':'')
   if(col+title.length+2>w)break
   hits.push({start:left+1+col,end:left+col+title.length,key:String(i+1)})
   nav+=paint(i===active?'1;36':'2',title)+'  '
   col+=title.length+2
 }
 return {nav,col,hits}
}
function openYoutube(){
 if(inbox&&parent&&!switching)key('b')
 onYoutube=true
 // The bridge serializes this check with a click made while Chrome starts.
 youtubeWindow=readerWindow()
 profileWarning=''
 call('ytEnsure',youtubeWindow).then(result=>{
   if(!onYoutube||closed)return
   if(result==='profileMissing')profileWarning=profileHint
   else if(/^\d+$/.test(result))youtubeWindow=result
   render()
 }).catch(()=>{})
 videos.open()
 lastClick=null
 render()
}
function renderYoutube(){
 const w=youtubeWidth=Math.max(8,Math.min(out.columns-6,82))
 const left=youtubeLeft=Math.max(0,Math.floor((out.columns-w-2)/2))
 const {nav,hits}=tabBar(left,w,3)
 youtubeTabs=hits
 const page=videos.draw(w,Math.max(1,out.rows-4),paint)
 if(startPage&&!ctx)page.help=page.help.replace('Esc Về','Esc Thoát')
 const rows=[paint('1;31','▶ ')+paint('1','YouTube'),nav,...page.rows,paint('33',profileWarning&&!videos.editing?profileWarning.slice(0,w):page.status),paint('2',page.help)]
 const seq=display.frame(rows.slice(0,out.rows).map(row=>' '.repeat(left)+row),pictures.draw([]))
 if(seq)out.write(seq)
}
function youtubeKey(k,paste){
 const mouse=!paste&&k.match(/^\x1b\[<(0|64|65);(\d+);(\d+)M$/)
 if(mouse){
   const [,button,x,y]=mouse.map(Number)
   if(button)return videos.editing?undefined:videos.key(button===64?'k':'j')
   if(y===2){
     const tab=youtubeTabs.find(hit=>x>=hit.start&&x<=hit.end)
     if(!tab)return
     if(videos.editing)videos.key('\x1b')
     k=tab.key
   }else if(x>youtubeLeft&&x<=youtubeLeft+youtubeWidth)return videos.click(y-3,x-youtubeLeft-1)
   else return
 }
 if(!paste&&k==='4'&&!videos.editing)return openYoutube()
 const result=videos.key(k,paste)
 if(result==='quit')return quit()
 if(result==='back'||typeof result==='number'){
   if(result==='back'&&startPage&&!ctx)return quit()
   onYoutube=false
   if(result===5)return openGame()
   if(result!=='back'&&(modes[result-1]!==command||!ctx))return switchTo(modes[result-1])
   render()
 }
}
function renderGame(){
 const w=Math.max(8,Math.min(out.columns-6,82)),h=Math.max(1,out.rows-4)
 const left=Math.max(0,Math.floor((out.columns-w-2)/2))
 const {nav,hits}=tabBar(left,w,4)
 const page=games.draw(w,h)
 if(startPage&&!ctx&&page.help)page.help=page.help.replace('Esc Đọc tiếp','Esc Thoát')
 if(page.cover){
   gameHits=[]
   const rows=page.rows.concat(Array(out.rows).fill('')).slice(0,out.rows)
   const seq=display.frame(rows,pictures.draw([])+easel.clear())
   if(seq)out.write(seq)
   clearTimeout(gameTimer)
   return
 }
 const back=page.back?(w>=page.title.length+32?'← Game khác   ·   ':'← '):''
 const title=(back+page.title).slice(0,w)
 const button=page.back&&w>=title.length+14?'[ ↻ Ván mới ]':''
 gameHits=hits.map(t=>({x1:t.start,x2:t.end,y1:2,y2:2,tab:Number(t.key)}))
 if(page.back)gameHits.push({x1:left+1,x2:left+(back.length>2?11:title.length),y1:1,y2:1,key:'m'})
 if(button)gameHits.push({x1:left+w-button.length+1,x2:left+w,y1:1,y2:1,key:'r'})
 for(const t of page.hits)if(t.y1<=h)gameHits.push({...t,x1:left+t.x1,x2:left+t.x2,y1:t.y1+2,y2:t.y2+2})
 const image=page.image
 let drawn=''
 if(image){
   if(pictures.inline)pictures.enable()
   drawn=easel.draw({...image,x:left+image.x,y:image.y+2})
   easel.cells(image)?.forEach((row,i)=>{page.rows[image.y-1+i]=' '.repeat(image.x-1)+row})
 }else drawn=easel.clear()
 // tmux needs the picture before the cells that point to it.
 if(pictures.inline&&drawn){out.write(drawn);drawn=''}
 const body=page.rows.slice(0,h)
 while(body.length<h)body.push('')
 // A long message uses the empty lines below the board.
 const message=pack((notice||page.status).split(' '),w,' ')
 const extra=message.length-1
 if(extra>0&&body.slice(-extra).every(line=>!line))body.splice(-extra,extra,...message.splice(0,extra).map(line=>paint('33',line)))
 const rows=[paint('1',title)+' '.repeat(w-title.length-button.length)+(button&&paint('1;36;7',button)),nav,
   ...body,paint('33',message[0]||''),paint('2',pack(page.help.split('   '),w,'   ')[0])]
 const seq=display.frame(rows.slice(0,out.rows).map(s=>' '.repeat(left)+s),pictures.draw([])+drawn)
 if(seq)out.write(seq)
 clearTimeout(gameTimer)
 const wait=games.wait()
 if(wait!=null)gameTimer=setTimeout(()=>{
   if(!playing||closed)return
   games.step()
   render()
 },wait).unref()
}
function openGame(){
 // Leave a conversation first, so new messages are not marked as read.
 if(inbox&&parent&&!switching)key('b')
 if(!games){
   games=arcade(undefined,undefined,easel.works)
   setInterval(()=>{if(playing&&games.running())render()},1000).unref()
 }
 games.resume()
 playing=true
 // Report when another window or tab takes the focus, to pause Tetris.
 out.write('\x1b[?1004h')
 lastClick=null
 render()
}
function closeGame(next=command){
 games.leave()
 playing=false
 clearTimeout(gameTimer)
 out.write(easel.clear()+'\x1b[?1004l')
 if(next==='youtube')return openYoutube()
 if(!switching&&(next!==command||!ctx))return switchTo(next)
 render()
}
function gameKey(k){
 const mouse=k.match(/^\x1b\[<([02]);(\d+);(\d+)M$/)
 let result
 if(mouse){
   const x=Number(mouse[2]),y=Number(mouse[3])
   const hit=gameHits.find(t=>x>=t.x1&&x<=t.x2&&y>=t.y1&&y<=t.y2)
   if(!hit)return
   if(hit.tab)result=hit.tab<=4?{app:hit.tab}:games.key('m')
   else result=games.click(hit,mouse[1]==='2')
 }else if(k.startsWith('\x1b[<')||k==='\x1b[I')return
 else if(k==='\x1b[O')games.blur()
 else result=games.key(k)
 if(result==='quit')return quit()
 if(result==='close')return startPage&&!ctx?quit():closeGame()
 if(result?.app===4)return closeGame('youtube')
 if(result?.app)return closeGame(modes[result.app-1])
 render()
}
function renderMessenger(f){
 if(!parent)for(const item of f.items.values())if(markedUnread.has(item.url))item.unread=true
 const {rows,areas}=messengerView(f,parent,{cols:out.columns,rows:out.rows,notice,labels:tabs,clean,images,pictures})
 const seq=display.frame(rows,pictures.draw(areas))
 if(seq)out.write(seq)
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
async function load(f,first=false,refresh=false){
 if(f.busy||closed)return
 clearTimeout(f.wake)
 const token=f.token=Symbol()
 let refill=false,paused=false
 f.busy=true
 if(first&&f.url!==home&&!refresh){
   const saved=parent?.comments?.get(f.url)
   if(saved&&Date.now()-saved.time<60000)f.preview=saved.replies
 }
 f.status=refresh?'Đang tải lại bài và bình luận…':f.preview?'Bình luận đã lưu · Đang cập nhật…':first&&f.url!==home?'Đang tải bình luận…':first?(f.excluded?'Đang tìm bài chưa đọc…':'Đang mở '+brand+'…'):'Đang tải thêm…'
 render()
 try{
   if(!f.page)f.page=await ctx.newPage()
   const p=f.page
   await p.resume?.()
   if(closed||token!==f.token)return
   if(first){
     if(facebook&&f.url!==home)await p.goto(f.url,{valid:()=>!closed&&token===f.token})
     else await p.goto(f.url,{waitUntil:'domcontentloaded',timeout:25000})
     if(closed||token!==f.token)return
   }
   f.source=''
   f.hidden=false
   f.recovery=null
   const count=refresh?0:f.items.size
   if(!first||f.excluded&&f.url===home)await more(p,f,()=>!closed&&token===f.token,status=>{f.status=status;if(current===f)render()},{
     target:first?1:f.url===home&&!inbox?batchSize:1,
     allowRefresh:()=>!first&&!inbox&&ahead(f)<=(facebook?2:LOW),
     progress:added=>{
       f.status=inbox?'Đang đọc…':f.items.size+' bài  ·  +'+added+'  ·  Đang tải thêm…'
       if(current===f)render()
     }
   })
   else if(f.url!==home){
     const target=feed(f.url)
     await firstComments(p,target,()=>!closed&&token===f.token)
     if((current===f||current?.previous===f)&&parent&&token===f.token){
       if(facebook){
         const root=target.items.get(f.url)
         const original=parent.items.get(f.url)
         if(root&&original)target.items.set(f.url,{...original,...root,width:null,expanded:false})
       }
       if(refresh&&!target.items.size)throw Error('Chưa đọc được bài. Nhấn r để thử lại.')
       f.items=target.items
       if(refresh){
         f.pos=0
         f.selected=f.url
         f.folded.clear()
       }
       const cache=parent.comments??=new Map()
       cache.delete(f.url)
       const replies=[...f.items.values()].filter(post=>post.url!==f.url).slice(0,30)
       if(replies.length)cache.set(f.url,{time:Date.now(),replies})
       if(cache.size>8)cache.delete(cache.keys().next().value)
     }
   }
   else for(let i=0;i<14&&!closed&&token===f.token;i++){
     if(i)await p.waitForTimeout(i<4?160:450)
     if(token!==f.token)return
     const posts=(await read(p))||[]
     if(token!==f.token)return
     insert(f,posts)
     if(f.items.size>count)break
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
     f.preview=null
     f.busy=false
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
     const connection=next==='threads'?await connect(target):await require('./src/feed/social').connectSocial(next,target)
     session={target,ctx:connection,feed:feed(home)}
     sessions.set(next,session)
   }
   if(closed)return
   if(sessions.has(prior)&&ctx===sessions.get(prior).ctx)sessions.get(prior).feed=old
   setMode(next)
   notice=''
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
 const audioStopped=videos.stop()
 if(playing)games.leave()
 preview.clear()
 if(active){
   input.setRawMode(false); input.pause()
   out.write(pictures.clear()+easel.clear()+'\x1b[?1004l\x1b[?2004l\x1b[?1000l\x1b[?1006l\x1b[?25h\x1b[?1049l')
   if(pictures.inline&&images)await new Promise(done=>setTimeout(done,60))
   pictures.restore()
   pictures.clicks(false)
 }
 if(current?.link)await current.page.back()
 await ctx?.close().catch(()=>{})
 await audioStopped
 closeBridge()
}
function notifyInbox(text){
 notice=text
 clearTimeout(noticeTimer)
 noticeTimer=setTimeout(()=>{notice='';render()},4200).unref()
}
async function pollInbox(){
 if(checking||closed||switching||!ctx||current.sending)return
 checking=true
 const f=parent||current
 try{
   if(inbox){
     if(!f.page||f.busy)return
     const items=await f.page.read()
     if(closed||switching||!inbox||f!==(parent||current)||f.busy)return
     const changed=updateInbox(f,items,current.chat?current.url:null)
     if(!items.length)return
     badgeCount=[...f.items.values()].filter(p=>p.unread).length
     if(changed.length)notifyInbox('Tin mới · '+clean(changed[0].name))
     render()
   }else{
     if(facebook)watchTarget=sessions.get('facebook')?.target||watchTarget
     if(!watchTarget)watchTarget=JSON.parse(await call('findFB'))
     if(!watchTarget||closed||switching||inbox)return
     const n=JSON.parse(await call('fb',...watchTarget,`JSON.stringify((${badge})())`))
     if(closed||switching||inbox||n==null||n===badgeCount)return
     if(n>badgeCount)notifyInbox('Messenger · Có tin chưa đọc · Nhấn 3 để xem')
     badgeCount=n
     render()
   }
 }catch{watchTarget=null}
 finally{checking=false}
}
function openChat(f,url){
 const item=f.items.get(url)
 if(!item)return
 markedUnread.delete(url)
 item.unread=false
 f.selected=url
 f.token=null
 f.busy=false
 f.status=''
 parent=f
 current=feed(url)
 current.chat=item.name
 Object.assign(current,drafts.get(url)||{draft:'',file:null})
 // Focus at once, so early typing is text instead of shortcuts.
 current.composing=true
 current.page=f.page
 lastClick=null
 return refreshChat(current,true)
}
// Keep the old list until Chrome has really reloaded the page.
async function reloadFacebook(f){
 clearTimeout(f.wake)
 const token=f.token=Symbol()
 const valid=()=>!closed&&!switching&&current===f&&f.token===token
 f.busy=true
 f.status='Đang tải lại Facebook…'
 render()
 let result,failed=''
 try{result=await f.page.reload(valid)}catch(e){failed=clean(e.message.split('\n')[0])}
 if(!valid())return
 f.busy=false
 if(result==='loaded'){
   current=feed(home)
   current.page=f.page
   return load(current,true)
 }
 f.status=failed||(result==='blocked'?'Chưa tải lại. Kiểm tra bản nháp, hộp thoại hoặc đăng nhập trong Chrome.':'Facebook chưa tải xong. Nhấn r để thử lại.')
 render()
}
async function expandPost(f,post){
 if(!post||post.expanding)return
 if(post.expandable&&!f.page.expand){
   f.selected=post.url
   return key('\r')
 }
 if(post.expandable&&!post.expanded&&f.page.expand){
   post.expanding=true
   render()
   try{
     const body=await f.page.expand(post.url)
     if(!body||body===post.body){
       if(current===f){
         if(parent||f.link){f.status='Chưa mở được nội dung. Nhấn r để tải lại bài.';return}
         f.selected=post.url;return key('\r')
       }
       return
     }
     post.body=body;post.width=null;post.expandable=false
   }catch(e){f.status=/^(Tab Facebook|Facebook chưa hiện đủ)/.test(e.message)?clean(e.message):'Chưa mở được bài. Nhấn Enter để xem.';return}
   finally{post.expanding=false;render()}
 }
 post.expanded=!post.expanded
 if(current===f)render()
}
async function watch(f,post){
 // Videos can load after a post was read, so allow posts without a label.
 if(!post)return
 if(!f.page?.watch)f.status='Chế độ này chưa mở được video.'
 else{
   if(!parent){
     // Stop loading, otherwise the page could scroll away from the video.
     f.token=null;f.busy=false
     clearTimeout(f.wake)
   }
   f.status='Đang mở bài trong Chrome…'
   render()
   try{
     await f.page.watch(post.url)
     f.status='Đã mở trong Chrome · Quay lại đây để đọc tiếp'
   }catch(e){f.status=clean(e.message.split('\n')[0])}
 }
 if(current===f)render()
}
// Keep the same message at the top of the screen when lines are added above it.
function holdPlace(f){
 const first=f.starts.find(s=>s.end>f.pos)
 if(first)f.anchor={url:first.url,offset:f.pos-first.line}
}
// Keep two screens of older messages ready above the visible part.
const LOADING='Đang tải tin cũ hơn…'
async function loadOlder(f){
 const wanted=()=>current===f&&!closed&&!switching&&f.pos<=2*f.height
 if(f.older||f.busy||!wanted()||!f.items.size||Date.now()<(f.olderAt||0))return
 f.older=true
 const count=f.items.size
 let failed=''
 const atTop=()=>f.pos<=3&&f.limit>0
 if(atTop()){f.status=LOADING;render()}
 try{
   await f.page.olderChat(posts=>{
     if(current!==f||closed||switching)return false
     const bottom=f.pos===f.limit
     if(sync(f,posts,true)){
       if(bottom)f.bottom=true
       else holdPlace(f)
       render()
     }
     return !f.busy
   })
   if(f.items.size===count)failed='Chưa thấy tin cũ hơn. Cuộn lên để thử lại.'
 }catch{failed='Chưa tải được tin cũ. Cuộn lên để thử lại.'}
 f.older=false
 if(f.status===LOADING)f.status=''
 if(failed){
   f.olderAt=Date.now()+4000
   if(atTop())f.status=failed
 }
 if(current===f)render()
 if(!failed)loadOlder(f)
}
async function pollChat(){
 const f=current
 if(!f?.chat||closed||switching||f.busy||f.polling||f.older||!f.writable)return
 f.polling=true
 try{
   const result=await f.page.readChat()
   if(f!==current||closed||switching||f.busy||!result?.writable)return
   if(f.status.startsWith('Tạm mất kết nối')){f.status='Đã kết nối lại';render()}
   const bottom=f.pos===f.limit
   if(!sync(f,result.posts))return
   if(bottom)f.bottom=true
   else holdPlace(f)
   f.status=f.bottom?'Đã cập nhật':'Hội thoại đã thay đổi · G để đến cuối'
   render()
 }catch{
   if(current===f&&!f.busy&&!switching){
     f.status='Tạm mất kết nối · Đang thử đọc lại…'
     render()
   }
 }finally{f.polling=false}
}
async function refreshChat(f,open=false,message=null,file=null){
 const sent=message!==null
 if(f.busy)return
 f.busy=true
 f.status=sent?(file?'Đang gửi hình…':'Đang gửi…'):'Đang đọc hội thoại…'
 render()
 try{
   if(open)await f.page.openChat(f.url)
   if(sent)await f.page.sendChat(f.url,message,file)
   for(let i=0;i<16&&current===f&&!closed&&!switching;i++){
     const result=await f.page.readChat()
     if(result&&(i>=10||result.posts.length&&result.writable)){
       if(open)f.items.clear()
       sync(f,result.posts)
       f.bottom=true
       f.writable=result.writable
       if(!result.writable)f.composing=false
       f.status=(sent?'Đã bấm gửi · ':'')+(result.writable?(f.items.size?'Tự cập nhật':'Chưa thấy tin nhắn chữ.'):'Không thấy ô soạn. Kiểm tra Chrome.')
       return
     }
     await f.page.waitForTimeout(450)
   }
   f.status='Chưa tải được chat. Kiểm tra đăng nhập hoặc PIN Messenger rồi nhấn r.'
 }catch(e){
   if(sent&&e.unsent){
     // Keep anything typed while this message was being sent.
     f.draft=[message,f.draft].filter(Boolean).join(' ')
     f.file||=file
     keepDraft(f)
     f.composing=true
     f.composeError=e.message
     f.status='Chưa gửi'
     return
   }
   f.status=sent?'Kiểm tra Chrome trước khi gửi lại. '+clean(e.message.split('\n')[0]):'Chưa đọc được hội thoại. Kiểm tra Chrome rồi nhấn r.'
 }finally{
   f.busy=false;f.sending=false
   if(open&&!f.writable)f.composing=false
   if(current===f){render();if(open&&f.writable)loadOlder(f)}
 }
}
// 1.2 lines per wheel event. Carry the remainder in fifths of a line.
let fifths=0
function wheel(direction){
 if(fifths*direction<0)fifths=0
 fifths+=direction*6
 const lines=Math.trunc(fifths/5)
 fifths-=lines*5
 return lines
}
function toggleImages(f){
 images=!images
 try{if(images)pictures.enable()}
 catch{images=false;f.status='tmux chưa cho hiện ảnh. Kiểm tra allow-passthrough.'}
 // Turning pictures off and on again also resends them after a reattach.
 if(!images)out.write(pictures.clear())
 // Extra picture rows should not push the newest message out of view.
 if(f.chat)f.bottom=f.pos===f.limit
 render()
}
// Takes the pictures of a post, one from a message, or a pasted one that is not sent yet.
async function openPreview(f,target){
 if(f.previewing)return
 f.previewing=true
 const status=f.status
 f.status='Đang mở hình…'
 render()
 let failed=''
 try{
   const wanted=[target].flat()
   const results=await Promise.allSettled(wanted.map(item=>item.data?{data:item.data,type:item.name.split('.').at(-1)}:
     original(item,(src,max)=>f.page.picture(src,max))))
   if(closed)return
   const ready=results.filter(r=>r.status==='fulfilled').map(r=>r.value)
   if(!ready.length)throw Error('image')
   await preview.show(ready)
   if(ready.length<wanted.length)notifyInbox('Chỉ mở được '+ready.length+'/'+wanted.length+' ảnh.')
 }catch{failed='Không mở được hình. Nhấn r '+(f.chat?'khi không soạn ':'')+'để đọc lại rồi thử lại.'}
 finally{
   f.previewing=false
   if(f.status==='Đang mở hình…')f.status=failed||status
   if(current===f)render()
 }
}
// The picture stays in this process until the message is sent.
async function pasteImage(f){
 if(f.pasting||f.sending||!f.busy&&!f.writable)return
 f.pasting=true
 f.composing=true
 f.composeError=''
 f.status='Đang đọc clipboard…'
 render()
 try{
   const {file,text}=await readClipboard()
   if(file)f.file=file
   else if(text)f.draft+=oneLine(text)
   else f.composeError='Clipboard không có hình.'
   keepDraft(f)
 }catch(e){f.composeError=clean(e.message.split('\n')[0])}
 finally{
   f.pasting=false
   if(f.status==='Đang đọc clipboard…')f.status=''
   if(current===f)render()
 }
}
function compose(f){
 if(f.busy||!f.writable)return
 notice=''
 f.status=''
 f.composing=true
 render()
}
function messengerMouse(f,button,x,y){
 const target=f.hits?.find(t=>x>=t.x1&&x<=t.x2&&y>=t.y1&&y<=t.y2)
 if(button>=64){
   if(!target?.side)return false
   parent.sideStart+=button===64?-1:1
   frame.request()
   return true
 }
 if(button||f.sending)return true
 if(target?.edit){key(target.key);return true}
 if(target?.preview){openPreview(f,target.preview);return true}
 if(target?.images){toggleImages(f);return true}
 if(target?.compose){compose(f);return true}
 if(target?.idle)return true
 // Any click outside the composer leaves it. The draft stays.
 if(f.composing){f.composing=false;render()}
 if(target?.key)key(target.key)
 else if(target?.open){if(target.open!==f.url&&!f.busy)openChat(parent,target.open)}
 else if(target?.select){
   const now=performance.now()
   const twice=lastClick?.url===target.select&&now-lastClick.time<=500&&Math.abs(lastClick.x-x)<=2&&Math.abs(lastClick.y-y)<=1
   f.selected=target.select
   lastClick={url:target.select,x,y,time:now}
   if(twice)key('\r')
   else render()
 }else lastClick=null
 return true
}
async function readLink(f,next=false){
 if(f.busy)return
 f.busy=true
 f.status=next?'Đang tải thêm…':'Đang mở liên kết…'
 render()
 try{
   const posts=await f.page.load(next)
   if(current!==f||closed)return
   if(!posts.length)throw Error('Chưa đọc được nội dung. Kiểm tra link hoặc quyền xem. Nhấn r để thử lại.')
   if(!next){f.items.clear();f.pos=0;f.selected=null}
   const count=f.items.size
   insert(f,posts)
   f.status=f.items.size===count?'Chưa thấy thêm nội dung.':''
 }catch(e){f.status=clean(e.message.split('\n')[0])}
 finally{f.busy=false;if(current===f)render()}
}
function linkKey(k,pasted){
 if(pasted){linkInput.draft+=k;linkInput.error='';return render()}
 if(k==='\r'){
   const link=parseLink(linkInput.draft)
   if(!link){linkInput.error='Cần link facebook.com hoặc threads.com. Ctrl+U để xóa.';return render()}
   const target=sessions.get(command)?.target
   if(!target){linkInput.error='Kết nối lại Chrome trước khi mở link.';return render()}
   linkInput=null
   const previous=current
   clearTimeout(previous.wake)
   previous.token=null
   previous.busy=false
   previous.preview=null
   current=feed(link.url)
   current.previous=previous
   current.link=link
   current.page=linkedPage(target,link)
   return readLink(current)
 }
 linkInput.error=''
 edit(linkInput,k)
 if(!linkInput.composing)linkInput=null
 render()
}
function key(k,pasted=false){
 // Other keys need current positions, so finish any pending scroll frame.
 const rolling=!pasted&&/^\x1b\[(?:[AB]$|<6[45];)/.test(k)
 if(!rolling)frame.flush()
 if(!pasted&&k==='\x03')return quit()
 if(onYoutube)return youtubeKey(k,pasted)
 if(linkInput)return linkKey(k,pasted)
 if(pasted){
   if(!playing&&current.composing){current.draft+=k;keepDraft(current);render()}
   return
 }
 if(playing)return gameKey(k)
 if(inbox&&!switching){
   const mouse=k.match(/^\x1b\[<(\d+);(\d+);(\d+)([Mm])$/)
   if(mouse&&(mouse[4]==='m'||messengerMouse(current,+mouse[1],+mouse[2],+mouse[3])))return
 }
 if(k==='\x10'&&(current.chat||!inbox&&!switching))return toggleImages(current)
 if(current.chat&&k==='\x16')return pasteImage(current)
 // With nothing typed, one Esc goes straight back to the list.
 if(current.composing&&!current.draft&&!current.file&&k==='\x1b')current.composing=false
 // Scrolling keeps working while a message is being written.
 if(current.composing&&!/^\x1b\[(?:[AB]$|[56]~|<6[45];)/.test(k)){
   if(!k.startsWith('\x1b['))current.composeError=''
   const f=current
   if(k==='\r'&&(f.pasting||f.busy||!f.writable))return
   const message=edit(f,k)
   if(message!=null){
     const {file}=f
     f.sending=true
     f.draft='';f.file=null
     drafts.delete(f.url)
     return refreshChat(f,false,message,file)
   }
   keepDraft(f)
   return render()
 }
 if(current.chat&&current.busy&&current.sending)return
 if(k==='q')return quit()
 if(current.link){
   if(k==='\x1b'||k==='b'||k==='\x1b[D'){
     const old=current
     current=old.previous
     render()
     old.page.back().then(()=>{
       if(!parent&&current===old.previous)prefetch(current)
     }).catch(()=>{})
     return
   }
   if(k==='r')return readLink(current)
   if(k==='\r')return key('x')
   if(/^[123o]$/.test(k))return
 }else if(k==='l'&&!inbox&&!separate&&!switching){
   linkInput={draft:'',composing:true}
   return render()
 }
 if(k==='4'&&!separate&&!closed)return openYoutube()
 if(k==='5'&&!separate&&!closed)return openGame()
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
 if(k==='v'&&(!inbox||f.chat))return toggleImages(f)
 if(k==='u'&&inbox&&!parent){
   const item=f.items.get(f.selected)
   if(item){
     item.unread=!item.unread
     if(item.unread)markedUnread.add(item.url)
     else markedUnread.delete(item.url)
     badgeCount=[...f.items.values()].filter(p=>p.unread).length
     f.status=item.unread?'Đã đánh dấu chưa đọc trong Ghostty':'Đã bỏ dấu chưa đọc'
     render()
   }
   return
 }
 if(k==='x'&&!inbox){
   const selected=f.starts.find(p=>p.url===f.selected)
   return selected?.expand!=null?expandPost(f,f.items.get(f.selected)):f.link?undefined:key('\r')
 }
 if(k==='p'&&!inbox){
   const picture=f.starts.find(s=>s.url===f.selected)?.picture
   if(picture)return openPreview(f,picture.all)
   notifyInbox('Bài đang chọn không có ảnh.')
   return render()
 }
 if(k==='o'&&!inbox)return watch(f,f.items.get(f.selected)||parent?.items.get(f.selected))
 if(k==='\x1b'||k==='\x1b[D'||k==='b'){
   if(parent){
     lastClick=null
     f.token=null
     current=parent;parent=null
     if(f.chat)f.page.leaveChat().catch(()=>{})
     else if(separate)f.page?.close().catch(()=>{})
     else f.page.back().catch(()=>{})
     render()
     prefetch(current)
   }
   return
 }
 if(!f.page)return
 if(f.chat){
   if(k==='r')return refreshChat(f)
   if(k==='i'||k==='\t')return compose(f)
 }
 if(k==='r'&&(parent||!f.busy||f.items.size)){
   f.token=null
   f.busy=false
   if(parent)return load(f,true,true)
   if(facebook)return reloadFacebook(f)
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
   if((parent||f.link)&&y===1&&x>left&&x<=left+10)return key('b')
   const line=f.pos+y-3
   const hit=y>=3&&y<=out.rows-2&&x>left&&x<=f.right&&f.starts.find(s=>line>=s.line&&line<s.end)
   if(!hit){lastClick=null;return}
   const picture=hit.picture
   if(picture&&line>=picture.from&&line<picture.to&&x>=picture.x1&&x<=picture.x2){
     lastClick=null
     f.selected=hit.url
     return openPreview(f,picture.all)
   }
   if(hit.video===line){
     lastClick=null
     f.selected=hit.url
     return watch(f,f.items.get(hit.url)||parent?.items.get(hit.url))
   }
   if(hit.expand===line){
     f.selected=hit.url
     lastClick=null
     return expandPost(f,f.items.get(hit.url))
   }
   if(hit.children&&line===hit.line){
     if(f.folded.has(hit.url))f.folded.delete(hit.url)
     else f.folded.add(hit.url)
     f.selected=hit.url
     return render()
   }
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
 if(k==='\r'&&!parent){
   const item=f.starts.find(x=>x.url===f.selected)
   if(item){
     if(inbox){f.sideStart=null;return openChat(f,item.url)}
     parent=f;current=feed(item.url)
     if(!separate){
       f.token=null;f.busy=false;f.status=''
       current.page=f.page
     }
     load(current,true)
   }
   return
 }
 const step=Math.max(1,out.rows-6)
 const d={'\x1b[A':-1,'\x1b[B':1,' ':step}
 if(inbox&&!f.chat&&/^(?:[jkgG]|\x1b\[[AB])$/.test(k)){
   const index=f.starts.findIndex(x=>x.url===f.selected)
   const next=k==='g'?f.starts[0]:k==='G'?f.starts.at(-1):f.starts[index+(k==='j'||k==='\x1b[B'?1:-1)]
   if(next){
     f.selected=next.url
     if(next.line<f.pos)f.pos=next.line
     else if(next.end>f.pos+f.height)f.pos=next.end-f.height
   }
 } else if(k==='j'||k==='k'){
   const index=f.starts.findIndex(x=>x.url===f.selected)
   const next=f.starts[index+(k==='j'?1:-1)]
   if(next){f.selected=next.url;f.pos=next.line}
 } else if(k==='g')f.pos=0
 else if(k==='G')f.pos=f.limit
 else if(k==='\x1b[6~')f.pos+=step
 else if(k==='\x1b[5~')f.pos-=step
 else if(k in d)f.pos+=d[k]
 else if(/^\x1b\[<6[45];/.test(k))f.pos+=wheel(k.startsWith('\x1b[<64;')?-1:1)
 else return
 f.pos=Math.max(0,Math.min(f.pos,f.limit))
 if(k!=='j'&&k!=='k'&&!inbox)f.selected=null
 if(rolling)frame.request()
 else render()
 if(f.chat){
   const up=k==='g'||k==='k'||k==='\x1b[A'||k==='\x1b[5~'||k.startsWith('\x1b[<64;')
   // Start before the top, so that scrolling does not stop there.
   if(up)loadOlder(f)
   return
 }
 if(f.preview)return
 const down=k==='G'||k==='j'||k===' '||k==='\x1b[B'||k==='\x1b[6~'||k.startsWith('\x1b[<65;')
 if(f.link){if(down&&f.limit-f.pos<out.rows)return readLink(f,true);return}
 if(!down)f.retryPending=false
 else if(!inbox&&f.url===home?ahead(f)<=(facebook?2:LOW):f.limit-f.pos<out.rows){
   if(!inbox&&!parent)f.retryPending=true
   if(!f.busy)load(f)
 }
}
async function main(){
 if(startPage&&(separate||!input.isTTY||!out.isTTY||process.argv.length>(direct?2:3)))
   return console.log(startPage+'  •  '+(startPage==='game'?'Mở danh sách game':'Mở YouTube')+' trong Ghostty')
 if(arg==='chrome'&&!separate)return require('./src/chrome/chrome-start').start()
 if(social&&(arg||!input.isTTY||!out.isTTY))return console.log(brand+' · Mở www.facebook.com trong Chrome rồi chạy '+command+' trong Ghostty.')
 if(arg==='login'){
   if(!separate)return console.log('Đăng nhập trên www.threads.com rồi quay lại Ghostty.')
   ctx=await launch(true)
   console.log('Đăng nhập trên Chrome, sau đó đóng cửa sổ Chrome vừa mở và chạy threads.')
   await ctx.pages()[0].goto(home+'login',{waitUntil:'domcontentloaded'})
   return
 }
 if(!startPage&&(arg||!input.isTTY||!out.isTTY))return console.log('threads  •  Đọc trong Ghostty\nyoutube  •  Mở YouTube\ngame  •  Mở danh sách game\nthreads chrome  •  Khởi động Chrome để đọc khi cửa sổ bị che\nthreads login  •  Hướng dẫn đăng nhập\nthreads --separate  •  Dùng hồ sơ riêng')
 current=feed(home)
 input.setRawMode(true);active=true
 pictures.clicks(true)
 try{preview.sweep()}catch{}
 out.write('\x1b[?1049h\x1b[?25l\x1b[?2004h\x1b[?1000h\x1b[?1006h')
 input.setEncoding('utf8')
 input.on('data',keys(key))
 if(!separate){
   useBridge()
   setInterval(pollChat,1800).unref()
   setInterval(pollInbox,3000).unref()
 }
 out.on('resize',()=>{display.reset();render()})
 if(startPage==='youtube')return openYoutube()
 if(startPage==='game')return openGame()
 render()
 if(!separate)return switchTo(command)
 ctx=await launch()
 if(closed)return ctx.close()
 await load(current,true)
}
process.on('SIGTERM',quit)
process.on('SIGINT',quit)
process.on('SIGHUP',quit)
process.on('exit',preview.clear)
main().catch(async e=>{await quit();console.error((e.stderr||e.message).split('\n')[0]);process.exitCode=1})
