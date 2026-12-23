const {call}=require('../chrome/existing')
const {randomUUID}=require('node:crypto')
const wait=require('node:timers/promises').setTimeout
const validPath=path=>/^\/messages\/(?:e2ee\/)?t\/[\w-][\w.-]*\/?$/.test(path)

// Run inside the existing Facebook tab. Never open or select a Chrome tab.
function frameAction(id,path,op,message,read){
 if(location.origin!=='https://www.facebook.com'||location.pathname!=='/')return null
 const frame=document.getElementById(id)
 if(op==='open'){
   if(frame)return false
   const el=document.createElement('iframe')
   el.id=id
   el.tabIndex=-1
   el.setAttribute('aria-hidden','true')
   // Messenger loads older messages only while the frame is inside the window.
   el.style.cssText='position:fixed;left:0;top:0;width:1280px;height:900px;opacity:0;pointer-events:none;z-index:-1;border:0'
   el.src=location.origin+path
   document.body.append(el)
   return true
 }
 if(!frame||frame.tagName!=='IFRAME')return null
 if(op==='close'){frame.remove();return true}
 const doc=frame.contentDocument
 return doc?read(path,op,message,doc):null
}

function conversation(path,op,message,document=window.document){
 const location=document.location
 if(location.origin!=='https://www.facebook.com'||location.pathname.replace(/\/$/,'')!==path.replace(/\/$/,''))return null
 const visible=e=>e.getClientRects().length&&(e.offsetWidth||e.offsetHeight)
 const find=(el,s)=>Array.from(el.querySelectorAll(s)).filter(visible)
 const [main,other]=find(document,'[role=main],main')
 if(!main||other||find(document,'[role=dialog]').length)return null
 const editors=find(main,'[contenteditable=true][role=textbox], [contenteditable=true][data-lexical-editor=true]')
 const box=editors.length===1?editors[0]:null
 const normalize=text=>text.replace(/\u00a0/g,' ').replace(/\u200b/g,'').trim().normalize('NFC')
 const content=()=>normalize(box.innerText)
 // Private chats embed pictures as long data addresses. Name them by a short hash.
 const short=src=>{
   if(!src?.startsWith('data:image/'))return src
   let hash=2166136261
   for(let i=0,step=Math.max(1,Math.floor(src.length/4000));i<src.length;i+=step)hash=Math.imul(hash^src.charCodeAt(i),16777619)
   return 'data:'+src.length+'-'+(hash>>>0).toString(36)
 }
 const kept=document.defaultView.ghosttyPictures??=new Map()
 // Private chats use pictures that only this page can read.
 if(op==='picture'){
   const img=Array.from(main.querySelectorAll('img')).find(e=>short(e.currentSrc)===message.src||short(e.src)===message.src)||kept.get(message.src)
   if(!img?.naturalWidth)return null
   const scale=Math.min(1,message.max/Math.max(img.naturalWidth,img.naturalHeight))
   const canvas=document.createElement('canvas')
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale))
   canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
   return canvas.toDataURL('image/webp',.92)
 }
 if(op==='top'||op==='up'||op==='bottom'){
   const row=find(main,'[role=log] [role=article]')[0]||find(main,'[role=row]')[0]
   let list=row?.parentElement
   while(list&&list!==main&&!(list.scrollHeight>list.clientHeight+1&&/auto|scroll/.test(document.defaultView.getComputedStyle(list).overflowY)))list=list.parentElement
   if(!list||list===main)return null
   if(op==='bottom')list.scrollTop=list.scrollHeight
   else if(op==='up')list.scrollTop=Math.max(0,list.scrollTop-list.clientHeight*.8)
   // Leave the top first, so that reaching it again counts as a change.
   else if(message==='again')list.scrollTop=list.clientHeight
   else if(message!=='look')list.scrollTop=0
   return {height:list.scrollHeight,top:list.scrollTop}
 }
 if(op==='read'){
   const flat=s=>s.replace(/\s+/g,' ').trim()
   const picture=row=>{
     for(const el of find(row,'img,[role=img],[style*="background-image"]')){
       const box=el.getBoundingClientRect()
       if(box.width<60||box.height<40)continue
       const style=document.defaultView.getComputedStyle(el)
       const full=el.currentSrc||el.src||style.backgroundImage.match(/^url\("(.+)"\)$/)?.[1]
       const src=short(full)
       if(!/^(?:https:|blob:|data:\d)/.test(src||''))continue
       // Messenger removes rows that scroll away. Keep their pictures.
       if(el.tagName==='IMG'&&!src.startsWith('https:')&&!kept.has(src)){
         const copy=document.createElement('img')
         copy.src=full
         kept.set(src,copy)
         if(kept.size>150)kept.delete(kept.keys().next().value)
       }
       // Animated stickers are one sheet of frames. Keep the first frame.
       const sheet=el.tagName==='IMG'?null:style.backgroundSize.match(/^([\d.]+)px ([\d.]+)px$/)
       const across=sheet?Math.max(1,Math.round(sheet[1]/box.width)):1
       const down=sheet?Math.max(1,Math.round(sheet[2]/box.height)):1
       const hint=[el.alt,el.getAttribute('aria-label'),el.closest('[aria-label]')?.getAttribute('aria-label')].join(' ')
       return {image:src+'#fit='+across+'x'+down,ratio:Math.round(box.width/box.height*100)/100,
         kind:sheet||/nhãn dán|sticker/i.test(hint)?'Nhãn dán':'Ảnh'}
     }
     return find(row,'video').some(e=>e.offsetWidth>=60)?{kind:'Video'}:null
   }
   const articles=find(main,'[role=log] [role=article]')
   const rows=articles.length?articles:find(main,'[role=row]').filter(r=>!r.querySelector('[role=row]'))
   if(!rows.length&&!box)return null
   const posts=rows.flatMap((row,i)=>{
     const fields=find(row,'[dir=auto]').filter(e=>!e.querySelector('[dir=auto]')&&!e.closest('h4,h5,[role=heading],[role=toolbar],button'))
     // Messenger repeats each message in a line for screen readers. It names the sender and time.
     const spoken=/^(?:Nhập|Enter), (?:Tin nhắn do (.+?) gửi lúc (.*?\d{1,2}:\d{2}[^:]*): |Message sent (.*?\d{1,2}:\d{2}.*?) by (.+?): )/
     let sender='',time='',copy=''
     const texts=[],shown=[]
     for(const field of fields){
       const value=field.innerText.replace(/\u00a0/g,' ').trim()
       const match=value.match(spoken)
       if(match){
         sender=match[1]||match[4]
         time=(match[2]||match[3]).match(/\d{1,2}:\d{2}(?: ?[AP]M)?/i)[0]
         copy=value.slice(match[0].length)
       }else if(value){texts.push(value);shown.push(field)}
     }
     const attached=/^(?:Có (?:một|\d+) (?:file|tệp|hình ảnh|ảnh|nhãn dán|video|tin nhắn thoại)(?: \S+){0,3}? đính kèm|.*\battachment\b)/i.test(copy)
     const said=attached?'':flat(copy)
     // A reply row also holds "An replied to you" and the quoted message, above its own text.
     const replied=/^.{1,80}? (?:đã trả lời|replied to) (.{1,80})$/i
     const heading=row.querySelector('h4,h5,[role=heading]')?.textContent.trim()||''
     let target=heading.match(replied)?.[1]||''
     let reply=!!target||!!row.querySelector('[aria-label^="Tin nhắn gốc"],[aria-label^="Original message"]')
     let parts=texts.filter(value=>{
       const same=flat(value)===said
       const match=!same&&value.match(replied)
       if(match&&said){target=match[1];reply=true;return false}
       return same||texts.length<2||!/^(?:Đã gửi|Đã nhận|Đã xem|Sent|Delivered|Seen)(?: .{0,25})?$/i.test(value)
     }).map(value=>{
       const text=value.replace(/^(?:Tin nhắn gốc|Original message):\s*/i,'')
       if(text!==value)reply=true
       return text
     }).filter(Boolean)
     let media=picture(row),quote=''
     if(reply){
       let start=parts.length,room=said.length
       while(start&&said.includes(flat(parts[start-1]))&&flat(parts[start-1]).length<=room){
         start--
         room-=flat(parts[start]).length
       }
       quote=flat(parts.slice(0,start).join(' '))||(said&&media?'['+media.kind+']':'')
       parts=parts.slice(start)
       if(said)media=null
     }
     let body=parts.join('\n')
     // Emoji can be pictures that the visible text leaves out.
     if(said&&!flat(body).includes(said))body=copy
     if(/^(?:Cuộc gọi|Bạn đã bỏ lỡ|Đã bỏ lỡ|Audio call|Video call|Missed)/i.test(parts[0]||'')&&/^(?:Gọi lại|Call (?:back|again))$/i.test(parts.at(-1)))body='☎ '+parts.slice(0,-1).join(' · ')
     if(!body&&!media&&attached){
       if(/ảnh|image|photo/i.test(copy))media={kind:'Ảnh'}
       else if(/nhãn dán|sticker/i.test(copy))media={kind:'Nhãn dán'}
       else body='[Tệp đính kèm]'
     }
     if(!body&&!media)return []
     const label=heading||row.getAttribute('aria-label')||''
     let mine
     if(sender)mine=/^(?:Bạn|You)$/i.test(sender)
     else if(/^(?:Bạn|You)(?:$|:| (?:đã|sent|replied|forwarded|unsent)(?: |$))/i.test(label))mine=true
     else if(heading&&label)mine=false
     else if(shown.length){
       // Without a sender label, use the side of the row that holds the bubble.
       const outer=row.getBoundingClientRect(),inner=shown.at(-1).getBoundingClientRect()
       const shift=(inner.left-outer.left)-(outer.right-inner.right)
       if(outer.width>300&&Math.abs(shift)>outer.width*.15)mine=shift>0
     }
     return [{url:'msg-'+i,body,name:sender||label.replace(/ (?:đã gửi|sent)$/i,'')||'Tin nhắn',mine,time,...media,...(reply?{quote,target}:{})}]
   })
   return {posts,writable:!!box}
 }
 if(!box||box.getAttribute('aria-disabled')==='true')return 'blocked'
 const view=document.defaultView
 const region=box.closest('[role=region]')||main
 const sendButtons=()=>find(region,'[role=button][aria-label],button[aria-label]').filter(e=>
   /^(?:(?:Gửi|Send)(?: (?:tin nhắn|message))?(?: \(Enter\))?|Press Enter to send(?: message)?|Nhấn Enter để gửi(?: tin nhắn)?)$/i.test(e.getAttribute('aria-label').trim())&&!e.disabled&&e.getAttribute('aria-disabled')!=='true')
 // Previews of attached files sit next to the text box, never in the message log.
 const near=selector=>find(region,selector).filter(e=>!box.contains(e)&&!e.closest('[role=log]'))
 const large=()=>near('img,[style*="background-image"]').filter(e=>e.offsetWidth>=40).length
 const attached=()=>near('[aria-label]').some(e=>/^(?:Gỡ|Xóa|Xoá|Remove|Delete)(?: .*)?(?:file|tệp|ảnh|đính kèm|attachment|photo|image)/i.test(e.getAttribute('aria-label')))||
   near('img').some(e=>/^(?:blob|data):/.test(e.currentSrc||e.src)&&e.offsetWidth>=40)||large()>(view.ghosttyLarge??Infinity)
 if(op==='chunk'){
   view.ghosttyData=(message.first?'':view.ghosttyData||'')+message.data
   return view.ghosttyData.length
 }
 if(op==='attach'){
   if(view.ghosttyFile===message.id&&attached())return 'attached'
   if(content()||attached())return 'draft'
   const inputs=Array.from(region.querySelectorAll('input[type=file]'))
   if(inputs.length!==1||!view.ghosttyData)return 'blocked'
   view.ghosttyLarge=large()
   const bytes=Uint8Array.from(atob(view.ghosttyData),c=>c.charCodeAt(0))
   view.ghosttyData=''
   const data=new view.DataTransfer()
   data.items.add(new view.File([bytes],message.name,{type:message.type}))
   inputs[0].files=data.files
   view.ghosttyFile=message.id
   inputs[0].dispatchEvent(new view.Event('change',{bubbles:true}))
   return 'waiting'
 }
 if(op==='attached')return attached()||!content()&&sendButtons().length===1?'attached':'waiting'
 const file=!!message?.file
 const expected=normalize((file?message.text:message)||'')
 if(!expected&&!file)return 'blocked'
 if(file)message=message.text
 if(op==='insert'){
   if(box.querySelector('img,video,[contenteditable=false]'))return 'draft'
   if(content())return content()===expected?'inserted':'draft'
   box.focus({preventScroll:true})
   if(document.activeElement!==box)return 'focus'
   // Use events from the frame's own realm so Lexical can handle the paste.
   const selection=view.getSelection()
   selection.collapse(box.querySelector('p')||box,0)
   if(box.hasAttribute('data-lexical-editor')){
     const data=new view.DataTransfer()
     data.setData('text/plain',message)
     const paste=new view.ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true})
     if(!box.dispatchEvent(paste)||content())return 'inserted'
   }
   document.execCommand('insertText',false,message)
   return 'inserted'
 }
 if(op==='check'){
   if(content()||file&&attached())return 'pending'
   if(file){view.ghosttyFile=null;view.ghosttyLarge=undefined}
   return 'empty'
 }
 if(op!=='send'&&op!=='ready')return 'blocked'
 if(expected&&!content())return op==='ready'?'loading':'blocked'
 if(content()!==expected||box.querySelector('img,video,[contenteditable=false]'))return 'blocked'
 // Never send the caption alone when its picture is missing.
 if(file&&expected&&!attached())return op==='ready'?'waiting':'blocked'
 const buttons=sendButtons()
 if(buttons.length!==1)return 'waiting'
 if(op==='ready')return 'ready'
 buttons[0].click()
 return 'clicked'
}

function chatSession([win,source],request=call,pause=wait){
 const id='ghostty-'+randomUUID()
 let path
 const run=(op,message)=>request('fb',win,source,`JSON.stringify((${frameAction})(${JSON.stringify(id)},${JSON.stringify(path)},"${op}",${JSON.stringify(message)},${conversation}))`).then(JSON.parse)
 async function close(){
   if(path)await run('close').catch(()=>{})
   path=null
 }
 return {
   close,
   async open(next){
     if(!validPath(next))throw Error('Liên kết hội thoại không được hỗ trợ.')
     if(next===path)return
     await close()
     path=next
     if(!await run('open')){path=null;throw Error('Không tải được Messenger trong nền.')}
   },
   async read(){
     if(!path)return null
     return run('read').catch(e=>{
       if(e.message.includes('Tab Facebook đã đổi trang'))return null
       throw e
     })
   },
   // Report each reading from the old top upward, then go back to the newest message.
   // Stop between readings when got() returns false.
   async older(got,pages=3){
     if(!path)return
     const keep=async()=>{
       const result=await run('read')
       return got(result?.posts||[])!==false
     }
     try{
       for(let page=0;page<pages;page++){
         const start=await run('top')
         if(!start)return
         await pause(80)
         if(!await keep())return
         let now=start
         for(let i=0;i<24&&now&&now.height<start.height+30;i++){
           if(i===12){await run('top','again');await pause(100);await run('top')}
           await pause(80)
           now=await run('top','look')
         }
         if(!now||now.height<start.height+30)return
         await pause(80)
         if(!await keep())return
         // Long pages are drawn in parts, so read the rest on the way up.
         for(let i=0;i<4&&now?.top>600;i++){
           now=await run('up')
           await pause(80)
           if(!await keep())return
         }
       }
     }finally{await run('bottom').catch(()=>{})}
   },
   async picture(src,max){return path?run('picture',{src,max}):null},
   async send(next,message,file=null){
     if(!path||next!==path||!message.trim()&&!file||message!==message.trim()||/[\x00-\x1f\x7f]/.test(message))throw Error('Kiểm tra hội thoại và tin nhắn.')
     const fail=reason=>{throw Object.assign(new Error(reason),{unsent:true})}
     if(file){
       const encoded=file.data.toString('base64')
       for(let i=0;i<encoded.length;i+=262144){
         const size=await run('chunk',{first:!i,data:encoded.slice(i,i+262144)})
         if(size!==Math.min(encoded.length,i+262144))fail('Chưa chuyển được hình sang Messenger. Đã giữ lại hình.')
       }
       let state=await run('attach',{id:file.id,name:file.name,type:file.type})
       if(state==='draft')fail('Messenger có bản nháp hoặc tệp khác. Chưa gửi.')
       for(let i=0;i<24&&state==='waiting';i++){await pause(250);state=await run('attached')}
       if(state!=='attached')fail('Messenger chưa nhận hình. Đã giữ lại hình.')
     }
     const content=file?{text:message,file:true}:message
     if(message){
       const state=await run('insert',content)
       if(state==='draft')fail('Messenger có bản nháp khác. Chưa gửi.')
       if(state==='focus')fail('Chưa chọn được ô soạn Messenger.')
       if(state!=='inserted')fail('Messenger chưa nhận nội dung. Đã giữ bản nháp.')
     }
     const tries=file?30:6
     for(let i=0;i<tries;i++){
       if(i)await pause(file?250:100+i*65)
       const result=await run('ready',content)
       if(result==='ready')break
       if(result!=='waiting'&&result!=='loading')fail('Nội dung hoặc hội thoại đã thay đổi. Chưa gửi.')
       if(i===tries-1)fail(result==='loading'?'Messenger chưa nhận nội dung. Đã giữ bản nháp.':'Chưa thấy nút Gửi. Đã giữ bản nháp.')
     }
     // Only this call can click. Never retry a click with an uncertain result.
     if(await run('send',content)!=='clicked')fail('Ô soạn vừa thay đổi. Chưa gửi.')
     for(let i=0;i<(file?16:5);i++){
       if(i)await pause(file?250:100+i*80)
       if(await run('check',content)==='empty')return
     }
     throw Error('Chưa rõ kết quả. Kiểm tra Chrome trước khi gửi lại.')
   }
 }
}
module.exports={chatSession,conversation,validPath,frameAction}
