const width=require('string-width').default
const {edit}=require('../messenger/composer')
const {execFile}=require('node:child_process')
const clean=s=>String(s||'').replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,' ').trim()
const link=id=>'https://www.youtube.com/watch?v='+id
const audioQuery='lanh audio'
const homeTopic='Trang chủ'
function parseResults(html,channel=''){
 const marker='var ytInitialData = '
 const start=html.indexOf(marker)
 if(start<0)throw Error('YouTube chưa trả kết quả. Nhấn r thử lại.')
 const data=JSON.parse(html.slice(start+marker.length,html.indexOf('</script>',start)).trim().replace(/;$/,''))
 const list=[],seen=new Set()
 const text=o=>clean(o?.simpleText||o?.runs?.map(x=>x.text).join(''))
 function visit(obj){
   if(!obj||typeof obj!=='object'||obj.adSlotRenderer)return
   const card=obj.lockupViewModel
   if(card?.contentType==='LOCKUP_CONTENT_TYPE_VIDEO'){
     const id=card.contentId,title=clean(card.metadata?.lockupMetadataViewModel?.title?.content)
     if(!/^[\w-]{11}$/.test(id)||seen.has(id)||!title)return
     seen.add(id)
     const badges=card.contentImage?.thumbnailViewModel?.overlays?.find(o=>o.thumbnailBottomOverlayViewModel)?.thumbnailBottomOverlayViewModel.badges
     // On the home page each card names its channel first, then views and age.
     const parts=channel?[]:(card.metadata.lockupMetadataViewModel.metadata?.contentMetadataViewModel?.metadataRows||[])
       .flatMap(row=>row.metadataParts||[]).map(part=>clean(part.text?.content)).filter(Boolean)
     list.push({id,title,channel:channel||parts[0]||'',duration:clean(badges?.[0]?.thumbnailBadgeViewModel?.text),views:parts.slice(1).join(' · ')})
     return
   }
   const v=obj.videoRenderer
   if(!v){for(const child of Object.values(obj))visit(child);return}
   const id=v.videoId,title=text(v.title)
   if(!/^[\w-]{11}$/.test(id)||seen.has(id)||!title)return
   seen.add(id)
   list.push({id,title,channel:channel||text(v.ownerText||v.longBylineText),duration:text(v.lengthText),views:text(v.shortViewCountText)})
 }
 if(data.contents?.twoColumnBrowseResultsRenderer)visit(data.contents.twoColumnBrowseResultsRenderer?.tabs?.find(t=>t.tabRenderer?.selected)?.tabRenderer.content)
 else visit(data.contents?.twoColumnSearchResultsRenderer?.primaryContents)
 return list
}
async function search(query,signal){
 const url=new URL('https://www.youtube.com/results')
 url.searchParams.set('search_query',query)
 async function load(address,channel){
   const response=await fetch(address,{signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),headers:{'Accept-Language':'vi,en;q=0.8'}})
   if(!response.ok)throw Error('YouTube HTTP '+response.status)
   return parseResults(await response.text(),channel)
 }
 if(query.toLowerCase()!==audioQuery)return load(url)
 let found=[]
 try{
   found=await load(url)
   if(found.some(v=>v.channel.toLowerCase()===audioQuery))return found
 }catch(e){
   if(signal.aborted||e.message.startsWith('YouTube HTTP 4'))throw e
 }
 signal.throwIfAborted()
 const uploads=await load(new URL('https://www.youtube.com/@Lanhaudio/videos'),'Lanh audio')
 return uploads.length?uploads:found
}
function clip(text,n){
 if(n<=0)return ''
 if(width(text)<=n)return text
 let out='',size=0
 for(const ch of text){
   size+=width(ch)
   if(size>=n)break
   out+=ch
 }
 return out+'…'
}
function youtube(redraw,lookup=search,start=(id,onState,permission)=>require('./player').play(id,onState,'',undefined,permission),home,store){
 let player,paused=false,ready=false,confirmation,stopping
 // Check the saved file, because its text goes to the terminal.
 const saved=store?.load()
 const queue=(Array.isArray(saved?.queue)?saved.queue:[]).filter(v=>/^[\w-]{11}$/.test(v?.id)).slice(0,500)
   .map(v=>({id:v.id,title:clean(v.title),channel:clean(v.channel),duration:clean(v.duration),views:clean(v.views)}))
 let auto=saved?.auto===true,source=[],extra,dry=false
 function save(){
   try{store?.save({queue,auto})}catch{status='Chưa lưu được hàng đợi.'}
 }
 const labels=['Nhạc Việt','Lo-fi','Podcast Việt','Công nghệ','Du lịch','Review phim','Audio']
 if(home)labels.unshift(homeTopic)
 const searches={'Du lịch':'Du lịch Việt Nam',Audio:audioQuery}
 const topics=labels.map(label=>searches[label]||label)
 let topic=0
 let results=[],query='',draft,controller,selected,showQueue=false,index=0,status='',hits=[]
 const list=()=>showQueue?queue:results
 function open(){
   if(!controller&&!results.length&&!showQueue&&!draft)return find(query||topics[topic])
 }
 async function find(q){
   if(!q)return
   controller?.abort()
   extra?.abort()
   extra=null;dry=false
   const request=controller=new AbortController()
   if(topics.includes(q))topic=topics.indexOf(q)
   results=[];index=0
   const atHome=home&&q===homeTopic
   query=q;status=atHome?'Đang tải trang chủ YouTube…':'Đang tìm trên YouTube…';showQueue=false
   redraw()
   try{
     const found=await (atHome?home(request.signal):lookup(q,request.signal))
     if(controller!==request)return
     results=found;index=0
     status=found.length?'':'Không thấy video. Nhấn / để tìm từ khác.'
   }catch(e){if(controller===request)status=atHome?e.message:'Không tìm được video. Nhấn r để thử lại.'}
   finally{if(controller===request){controller=null;redraw()}}
 }
 // YouTube suggests some other videos on each load of the home page.
 async function more(){
   if(!home||query!==homeTopic||controller||extra||!results.length)return
   const request=extra=new AbortController(),target=results
   const count=target.length
   redraw()
   try{
     for(let i=0;i<3&&target.length<count+8;i++){
       const found=await home(request.signal)
       if(extra!==request)return
       const known=new Set(target.map(v=>v.id))
       target.push(...found.filter(v=>!known.has(v.id)))
     }
     dry=target.length===count
     if(dry)status='Chưa có gợi ý mới. Nhấn r để tải lại.'
   }catch(e){if(extra===request){dry=true;status=e.message}}
   finally{if(extra===request){extra=null;redraw()}}
 }
 // After a load without new videos, try again only from the last row.
 const nearEnd=pos=>pos>=results.length-(dry?1:6)
 function next(){
   const pos=queue.findIndex(v=>v.id===selected.id)
   if(pos>=0&&queue[pos+1]){
     if(showQueue)index=pos+1
     return queue[pos+1]
   }
   if(!auto)return
   const at=source.findIndex(v=>v.id===selected.id)
   if(at<0)return
   if(source===results){
     if(nearEnd(at+1))more()
     // Follow the playing row unless the user moved to another one.
     if(!showQueue&&index===at&&source[at+1])index=at+1
   }
   return source[at+1]
 }
 function choose(item,permission){
   if(!item)return
   if(results.includes(item))source=results
   confirmation=null
   selected=item
   ready=paused=false
   status=''
   if(player?.change?.(item.id))return
   player?.stop()
   const current=player=start(item.id,(isPaused=false,ended=false)=>{
     if(player===current&&ended){
       const following=next()
       if(following){choose(following);redraw()}
       return
     }
     if(player===current&&(!ready||paused!==isPaused)){ready=true;paused=isPaused;redraw()}
   },permission)
   current.done.then(message=>{
     if(player!==current)return
     player=null
     if(message?.permission){
       confirmation=message
       status=message.message
     }else status=message||'Đã phát xong.'
     redraw()
   })
 }
 function stopAudio(){
   const last=player
   player=null
   status='Đã dừng.'
   if(last)stopping=last.stop()
   return stopping
 }
 function key(k,paste=false){
   if(draft){
     if(paste)draft.draft+=k
     else if(k==='\r'){
       const q=clean(draft.draft)
       draft=null
       if(q)return find(q)
     }else{edit(draft,k);if(!draft.composing)draft=null}
     return redraw()
   }
   if(paste)return
   if(k==='q')return 'quit'
   if(k==='\x1b'||k==='b')return 'back'
   if(/^[1235]$/.test(k))return Number(k)
   const items=list()
   if(k==='y'&&confirmation&&status===confirmation.message)choose(selected,confirmation.permission)
   else if(k==='/')draft={draft:'',composing:true}
   else if(k==='h'&&home)return find(homeTopic)
   else if(k==='6')return find('Review phim')
   else if(k==='7')return find(searches.Audio)
   else if(k==='r')return find(query||topics[topic])
   else if(k==='\x1b[D'||k==='\x1b[C'){
     topic=(topic+(k==='\x1b[D'?-1:1)+topics.length)%topics.length
     return find(topics[topic])
   }
   else if(k==='\t'){showQueue=!showQueue;index=0;status=''}
   else if(k==='j'||k==='\x1b[B'){
     index=Math.max(0,Math.min(items.length-1,index+1))
     if(!showQueue&&nearEnd(index))more()
   }
   else if(k==='k'||k==='\x1b[A')index=Math.max(0,index-1)
   else if(player&&(k===' '||(k==='\r'&&items[index]?.id===selected.id))){
     paused=!paused
     player.pause(paused)
   }else if(k==='\r')choose(items[index])
   else if(k==='s'&&player)stopAudio()
   else if(k==='t'){auto=!auto;status=auto?'Tự phát: bật. Hết bài sẽ phát bài kế tiếp.':'Tự phát: tắt.';save()}
   else if(k==='a'&&items[index]){
     const item=items[index]
     if(queue.some(v=>v.id===item.id))status='Đã có trong hàng đợi.'
     else{queue.push(item);status='Đã thêm vào hàng đợi · '+queue.length+' video';save()}
   }else if(k==='d'&&showQueue){
     queue.splice(index,1);index=Math.max(0,Math.min(index,queue.length-1));status='';save()
   }else if(k==='n'||k==='p'){
     const order=queue.length?queue:results
     if(order.length){
       const pos=order.findIndex(v=>v.id===selected?.id)
       const next=pos<0?(k==='n'?0:order.length-1):(pos+(k==='n'?1:-1)+order.length)%order.length
       choose(order[next])
       showQueue=order===queue;index=next
     }
   }else if(k==='c'&&selected){
     const child=execFile('/usr/bin/pbcopy',err=>{status=err?'Chưa sao chép được.':'Đã sao chép link.';redraw()})
     child.stdin.on('error',()=>{})
     child.stdin.end(link(selected.id))
   }
   redraw()
 }
 function draw(w,h,paint){
   hits=[]
   const rows=[],items=list()
   const put=(style,s,action)=>{if(action)hits.push({row:rows.length,action});rows.push(paint(style,clip(s,w)))}
   if(draft)put('1;36','Tìm › '+clean(draft.draft).slice(-Math.max(1,w-8))+'▏')
   else{
     let line='',col=0
     function button(label,action,style='1'){
       const start=col
       line+=paint(style,label)
       col+=width(label)
       hits.push({row:rows.length,start,end:col,action})
     }
     const needed=width(' '+labels.join(' '))
     const searchLabel=['[ / Tìm kiếm ]','[ / Tìm ]','/ Tìm','/'].find(s=>width(s)+needed<=w)
     const wrapTopics=!searchLabel&&w>=12&&h>=12
     if(searchLabel)button(searchLabel,'/')
     else{
       button(w>=32?'[ / Tìm ]':'/','/')
       button(' ← ','\x1b[D','1;36')
       const caption=wrapTopics?'Chủ đề':topics.includes(query)?labels[topic]:query||labels[topic]
       button(clip(caption,w-col-2),'\x1b[C')
       button(' →','\x1b[C','1;36')
     }
     // Wrap the topic buttons, keeping space for results and playback controls.
     if(searchLabel||wrapTopics){
       const gap=searchLabel?' ':'  '
       labels.forEach((label,i)=>{
         if(col&&col+gap.length+width(label==='Review phim'?'Review phim'+gap+'Audio':label)>w){
           rows.push(line);line='';col=0
         }
         if(col){line+=gap;col+=gap.length}
         button(label,()=>find(topics[i]),topics[i]===query?'1;30;46':'1;36')
       })
     }
     rows.push(line)
   }
   const resultLabel=query&&(!topics.includes(query)||query===audioQuery)?'Kết quả “'+clip(query,Math.max(1,w-15))+'”':'Kết quả'
   put('36',(showQueue?'Hàng đợi':resultLabel)+'  '+items.length+'    ·    Tab  '+(showQueue?'Kết quả':'Hàng đợi  '+queue.length)+(extra&&!showQueue?'    ·    Đang tải thêm…':''),'\t')
   const available=h-rows.length-3
   const step=h>=13&&available>=2?2:1
   const count=Math.max(1,Math.floor(available/step))
   const offset=Math.max(0,Math.min(index-Math.floor(count/2),items.length-count))
   for(let i=offset;i<Math.min(items.length,offset+count);i++){
     const v=items[i],active=i===index
     const num=String(i+1).padStart(2,'0')
     const title=clip((active?'▶ ':'  ')+num+'  '+v.title,Math.max(1,w-v.duration.length-2))
     put(active?'1;30;46':selected?.id===v.id?'1;32':'1',title+' '.repeat(Math.max(0,w-width(title)-v.duration.length))+v.duration,i+1)
     if(step===2)put('2','      '+[v.channel,v.views].filter(Boolean).join('   ·   '),i+1)
   }
   if(!items.length){
     if(showQueue)put('2','Nhấn Tab về kết quả rồi dùng a để thêm video.','\t')
     else if(controller)put('36','Đang tải video · '+query+'…')
     else put('33',status||'Nhấn / rồi nhập tên video hoặc kênh.','/')
   }
   while(rows.length<h-3)rows.push('')
   put('2','─'.repeat(w))
   const state=!player?'Đã chọn':paused?'Tạm dừng':ready?'Đang phát':'Đang tải'
   put('1;32',selected?state+(auto?'  ·  Tự phát':'')+'  ·  '+selected.title:'Bấm hoặc Enter để nghe   ·   a thêm vào hàng đợi')
   if(selected){
     const url=link(selected.id)
     rows.push('\x1b]8;;'+url+'\x1b\\'+paint('4;36',clip(url,w))+'\x1b]8;;\x1b\\')
   }else rows.push('')
   // The help line follows the status line below the content rows.
   const shortcuts=['6 Review phim','7 Audio']
   let col=0
   for(const label of shortcuts){
     hits.push({row:h+1,start:col,end:col+width(label),action:label[0]})
     col+=width(label)+2
   }
   return {rows:rows.slice(0,h),status:clip(draft?'Enter Tìm   Esc Hủy   Ctrl+U Xóa':status||(player?'Space Tạm dừng/tiếp tục   s Dừng   n/p Đổi bài   c Sao chép link   t Tự phát':'↑↓ Chọn dòng   Enter Phát   Tab Đổi danh sách'),w),
     help:clip(shortcuts.join('  ')+'  / Tìm  ←→ Chủ đề  a Thêm  d Xóa  Tab Hàng đợi  Esc Về',w)}
 }
 function click(row,col=0){
   const action=hits.find(h=>h.row===row&&(h.start===undefined||col>=h.start&&col<h.end))?.action
   if(draft||!action)return
   if(typeof action==='function')return action()
   if(typeof action==='number'){index=action-1;return key('\r')}
   return key(action)
 }
 return {open,draw,key,click,get editing(){return !!draft},get selected(){return selected},stop(){controller?.abort();extra?.abort();return stopAudio()}}
}
module.exports={youtube,parseResults,search}
