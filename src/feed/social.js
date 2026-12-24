const {call}=require('../chrome/existing')
const {home}=require('./reader')
const {refreshHidden}=require('../chrome/recovery')
const wait=require('node:timers/promises').setTimeout

// Runs only on the Facebook homepage. The inbox path never clicks a row or link.
function browser(mode,op,key){
 if(location.origin!=='https://www.facebook.com'||(location.pathname!=='/'&&(mode==='messenger'||!['close','comments','advance','reopen','closed','expandRoot','readRoot'].includes(op))))return null
 if(mode==='facebook'&&op==='step'){
   return {posts:browser(mode,'read',null),state:browser(mode,'advance',null)}
 }
 const all=(el,s)=>Array.from(el.querySelectorAll(s))
 const visible=el=>el.getClientRects().length&&el.offsetWidth
 const text=el=>el?.innerText?.trim()||''
 const scroll=el=>{
   if(!el)return {bottom:true,hidden:document.hidden}
   let box=el.parentElement
   while(box&&!(box.scrollHeight>box.clientHeight&&/auto|scroll/.test(getComputedStyle(box).overflowY)))box=box.parentElement
   if(!box&&(mode==='messenger'||op==='advance'&&key!==null))return {bottom:true,hidden:true}
   box ||=document.scrollingElement
   box.scrollBy(0,Math.floor(box.clientHeight*.8))
   return {bottom:box.scrollTop+box.clientHeight>=box.scrollHeight-2,hidden:document.hidden}
 }
 if(mode==='messenger'){
   const toggle=all(document,'[role=banner] [role=button][aria-label*=Messenger][aria-haspopup=dialog]').find(visible)
   const grid=all(document,'[role=banner] [role=dialog] [role=grid]').find(visible)
   if(op==='open'){
     if(grid)return 'existing'
     if(!toggle||toggle.getAttribute('aria-expanded')!=='false'||all(document,'[role=dialog]').some(visible))return 'blocked'
     toggle.click()
     return 'opened'
   }
   if(op==='close'){
     if(grid&&toggle?.getAttribute('aria-expanded')==='true')toggle.click()
     return true
   }
   if(op==='advance')return scroll(grid?.querySelector('[role=row]'))
   if(!grid)return []
   return all(grid,'[role=row]').flatMap(row=>{
     const a=row.querySelector('a[href*="/messages/"]')
     if(!a||!visible(row))return []
     const fields=all(row,'[dir=auto]').filter(e=>!e.querySelector('[dir=auto]')&&visible(e)).map(text).filter(Boolean)
     if(!fields.length)return []
     const [name,preview,...rest]=fields
     const unread=all(row,'[aria-label], [role=img]').some(e=>/^(Chưa đọc|Tin nhắn chưa đọc|Unread(?: message)?s?)$/i.test(e.getAttribute('aria-label')||''))||
       /(?:^|\n)(?:Chưa đọc|Unread)(?:$|\n)/i.test(text(row))||
       Number(getComputedStyle(all(row,'[dir=auto]').filter(e=>!e.querySelector('[dir=auto]')&&visible(e))[1]||row).fontWeight)>=600
     return [{url:a.pathname,name,unread,time:rest.at(-1)||'',body:preview||'Không có bản xem trước'}]
   })
 }
 const modal=all(document,'[role=dialog]').filter(d=>visible(d)&&!d.closest('[role=banner]')).at(-1)
 if(op==='closed')return !modal&&location.pathname==='/'
 if(op==='reopen'&&!modal)return location.pathname==='/'?'closed':'blocked'
 if(op==='close'||op==='reopen'){
   if(op==='reopen'&&(modal.__ghosttyPost!==key||
     all(modal,'textarea,input').some(e=>e.value&&visible(e))))return 'blocked'
   const close=modal?.querySelector('[role=button][aria-label="Đóng"],[role=button][aria-label="Close"]')
   if(!close||all(modal,'[contenteditable=true]').some(e=>text(e)||e.querySelector('img,video')))return 'blocked'
   close.click()
   return 'closing'
 }
 if(op==='visible')return !document.hidden&&!modal
 if(op==='locate'){
   const state=browser(mode,'open',key.url)
   if(state!=='missing'||modal||!Number.isFinite(key.top))return {state}
   const restore=scrollY
   window.scrollTo({top:Math.max(0,key.top-90),behavior:'instant'})
   return {state,restore}
 }
 if(op==='scroll')return scrollY
 if(op==='hidden')return document.hidden
 if(op==='seek'){
   if(modal||!Number.isFinite(key))return false
   window.scrollTo({top:Math.max(0,key),behavior:'instant'})
   return true
 }
 if(op==='advance'){
   if(key!==null)return scroll(modal?.querySelector('[role=article]'))
   if(modal)return {bottom:true,hidden:true}
   const main=document.querySelector('[role=main]')
   return scroll(main?.querySelector('[data-ad-rendering-role=story_message],[data-ad-preview=message]')||main)
 }
 const moreButton=message=>all(message,'[role=button],button').find(e=>
   /^(Xem thêm|See more)$/i.test(text(e)||e.getAttribute('aria-label'))&&visible(e)&&!e.closest('a'))
 const rootMessage=()=>modal?.querySelector('[data-ad-rendering-role=story_message],[data-ad-preview=message]')
 if(op==='expandRoot'||op==='readRoot'){
   const message=rootMessage()
   if(!message||modal.__ghosttyPost!==key)return null
   const button=moreButton(message)
   if(op==='readRoot')return button?null:text(message)
   const preview=text(message).replace(/(?:Xem thêm|See more)\s*$/i,'').replace(/[.\s…]+$/,'')
   if(!button)return null
   button.click()
   return preview
 }
 if(op==='comments'){
   if(!modal)return key?null:[]
   if(key)modal.__ghosttyPost=key
   const replies=all(modal,'[role=article]').filter(visible).flatMap((a,i)=>{
     const author=a.querySelector('a[role=link] span[dir=auto],a[role=link] span')
     const name=text(author)||text(a.querySelector('a[role=link]'))
     const body=all(a,'div[dir=auto]').filter(el=>el.closest('[role=article]')===a&&!el.closest('a,[role=button]')&&!el.querySelector('div[dir=auto]')).map(text).filter(v=>v&&v!==name).join('\n')
     let depth=0
     for(let p=a.parentElement.closest('[role=article]');p&&modal.contains(p);p=p.parentElement.closest('[role=article]'))depth++
     const offset=author?.getBoundingClientRect().left??a.getBoundingClientRect().left
     return name&&body?[{name,body,depth,offset,time:'',url:'reply-'+name+'-'+body}]:[]
   })
   const message=rootMessage()
   if(key&&text(message)&&visible(message))replies.unshift({url:key,body:text(message),expandable:!!moreButton(message)})
   return replies
 }
 const result=[]
 for(const message of all(document,'[role=main] [data-ad-rendering-role=story_message],[role=main] [data-ad-preview=message]')){
   if(!visible(message)||message.closest('[role=dialog]'))continue
   if(message.matches('[data-ad-preview]')&&message.closest('[data-ad-rendering-role=story_message]'))continue
   let box=message
   while(box&&!box.querySelector('[data-ad-rendering-role=profile_name],h3,h4'))box=box.parentElement
   if(!box||box.querySelectorAll('[data-ad-rendering-role=story_message]').length>1)continue
   const name=text(box.querySelector('[data-ad-rendering-role=profile_name],h3,h4')).split('\n')[0]
   let body=text(message)
   if(!name||!body)continue
   let id=0
   for(const char of name+'\n'+body)id=(id*31+char.codePointAt(0))>>>0
   const saved=message.__ghosttyExpanded||box.__ghosttyExpanded
   const url=saved&&saved.name===name&&body.startsWith(saved.prefix)?saved.url:'fb-'+id
   const expand=moreButton(message)
   if(op==='expanded'){
     if(key===url){
       const content=body.replace(/[.\s…]+$/,'')
       return !expand&&content.length>saved?.preview?.length?body:null
     }
     continue
   }
   if(op==='expand'&&key===url){
     if(modal)return null
     if(!expand)return saved?.url===url?saved.preview:null
     const preview=body.replace(/(?:Xem thêm|See more)\s*$/i,'').replace(/[.\s…]+$/,'')
     box.__ghosttyExpanded=message.__ghosttyExpanded={url,name,preview,prefix:preview.slice(0,48)}
     expand.click()
     return preview
   }
   const button=box.querySelector('[data-ad-rendering-role=comment_button]')?.closest('[role=button]')
   const label=button?.getAttribute('aria-label')||''
   if(op==='open'&&key===url){
     if(modal||!button||!visible(button)||!(/^(Bình luận|Comment)/i.test(label)))return 'blocked'
     button.click()
     return 'opened'
   }
   // Scroll the matching post into view before Chrome comes to the front.
   if(op==='reveal'&&key===url){
     if(modal)return 'blocked'
     const target=box.querySelector('video')||box
     target.scrollIntoView({block:'center',behavior:'instant'})
     return 'shown'
   }
   const video=box.querySelector('video')
   const large=all(box,'img').filter(e=>e.width>=130&&e.height>=60)
   const image=large[0]
   // Pictures inside a comment belong to another article.
   const images=large.filter(e=>e.closest('[role=article]')===image.closest('[role=article]')).map(e=>[e.currentSrc||e.src,e.srcset])
   result.push({name,body,url,image:image?.currentSrc||image?.src,images,video:video?(Number.isFinite(video.duration)?Math.round(video.duration):0):undefined,expandable:!!expand,top:Math.round(box.getBoundingClientRect().top+scrollY),time:'',replies:label.match(/([\d.,]+) (?:bình luận|comments?)/i)?.[1]})
 }
 if(op==='expanded')return null
 return op==='open'||op==='reveal'?'missing':result
}

async function connectSocial(mode,target){
 target ||=JSON.parse(await call('findFB'))
 if(!target)throw Error('Mở trang chủ www.facebook.com trong Chrome rồi quay lại Ghostty.')
 const chat=mode==='messenger'?require('../messenger/chat').chatSession(target):null
 const positions=new Map()
 let restore=null
 let url=home,owned=false,done=false,nav=Promise.resolve()
 const run=(op,key=null)=>call('fb',...target,`JSON.stringify((${browser})(${JSON.stringify(mode)},${JSON.stringify(op)},${JSON.stringify(key)}))`).then(JSON.parse)
 const queue=fn=>nav=nav.catch(()=>{}).then(fn)
 // Facebook removes posts far from the viewport, and saved positions drift as
 // the page changes. Try the saved position, then follow the nearest neighbours.
 async function bring(key){
   const order=[...positions.keys()],index=order.indexOf(key)
   if(index<0)return false
   let next=positions.get(key)
   const tried=new Set()
   for(let n=0;n<8&&!done;n++){
     tried.add(next)
     if(!await run('seek',Math.max(0,next-90)))return false
     let posts=[]
     for(let i=0;i<4&&!done;i++){
       await wait(150)
       posts=await run('read')||[]
       if(posts.some(p=>p.url===key))return true
     }
     const near=posts.map(p=>({top:p.top,gap:Math.abs(order.indexOf(p.url)-index),known:positions.has(p.url)}))
       .filter(p=>p.known&&Number.isFinite(p.top)&&!tried.has(p.top)).sort((a,b)=>a.gap-b.gap)[0]
     if(!near)return false
     next=near.top
   }
   return false
 }
 const page={
  expand:key=>queue(async()=>{
    if(done||mode!=='facebook'||url!==home&&url!==key)return null
    const detail=url!==home
    let body=await run(detail?'expandRoot':'expand',key),back=null
    try{
      if(Array.isArray(body)){
        back=await run('scroll')
        if(await bring(key))body=await run('expand',key)
        // Chrome draws nothing in a hidden tab, so the post cannot come back.
        else if(!done&&await run('hidden'))throw Error('Tab Facebook đang bị ẩn. Để lộ tab trong Chrome rồi bấm Xem thêm lại.')
      }
      if(typeof body!=='string')return null
      // Facebook may replace the message node or render the full text later.
      let previous=null
      for(let i=0;i<16&&!done;i++){
        await wait(i<2?90:200)
        if(done)return null
        const full=await run(detail?'readRoot':'expanded',key)
        if(full&&full.replace(/[.\s…]+$/,'').length>body.length&&full===previous)return full
        previous=full
      }
      if(!done)throw Error('Facebook chưa hiện đủ nội dung. Nhấn x để thử lại.')
      return null
    }finally{
      // Later reads continue from where the feed stopped.
      if(Number.isFinite(back)&&!done)await run('seek',back)
    }
  }),
  watch:key=>queue(async()=>{
    if(done||mode!=='facebook')return
    // The open comment dialog already shows its own post.
    if(url===home){
      let state=await run('reveal',key)
      if(state==='missing'&&positions.has(key)){
        await run('seek',Math.max(0,positions.get(key)-90))
        for(let i=0;i<6&&state==='missing';i++){await wait(250);state=await run('reveal',key)}
      }
      if(state==='missing')throw Error('Bài đã rời khỏi trang Facebook. Chưa mở được video.')
      if(state!=='shown')throw Error('Facebook đang có hộp thoại. Kiểm tra trong Chrome.')
    }
    await call('showFB',...target)
  }),
  openChat:path=>queue(()=>!done&&chat.open(path)),
  readChat:()=>queue(()=>!done&&chat.read()),
  olderChat:got=>queue(()=>!done&&chat.older(got)),
  sendChat:(path,message,file)=>queue(()=>!done&&chat.send(path,message,file)),
  picture:(src,max)=>queue(()=>!done&&chat?chat.picture(src,max):null),
  leaveChat:()=>queue(()=>chat.close()),
  goto(next,{valid=()=>true}={}){return queue(async()=>{
    if(done||!valid())return
    if(mode==='messenger'||next!==home){
      if(next===url&&owned&&mode==='facebook'){
        const state=await run('reopen',next)
        if(state!=='closing'&&state!=='closed')throw Error('Chưa tải lại được. Kiểm tra bản nháp hoặc hộp thoại Facebook.')
        if(state==='closing'){
          for(let i=0;i<16;i++){
            await wait(100)
            if(done||!valid())return
            if(await run('closed'))break
            if(i===15)throw Error('Facebook chưa đóng bài. Nhấn r để thử lại.')
          }
        }
        owned=false
      }
      let state
      if(mode==='facebook'){
        const result=await run('locate',{url:next,top:positions.get(next)})
        if(!result)throw Error('Tab Facebook đã đổi trang.')
        state=result.state
        if(Number.isFinite(result.restore)){
          restore??=result.restore
          for(const delay of [0,60,150,300,500,650]){
            if(state!=='missing')break
            if(delay)await wait(delay)
            if(done||!valid())return
            state=await run('open',next)
          }
        }
      }else state=await run('open',next)
      if(state==='missing')throw Error('Bài đã rời khỏi trang Facebook. Esc để quay lại.')
      if(state==='blocked')throw Error('Không mở được. Kiểm tra hộp thoại trên Facebook.')
      owned=owned||state==='opened'
    }
    url=next
  })},
  social:true,url:()=>url,
  waitForTimeout:wait,
  async read(){
    await nav
    if(done)return []
    const items=url===home?await run('read'):await run('comments',url)
    if(!items)return []
    for(const item of items)if(Number.isFinite(item.top))positions.set(item.url,item.top)
    return items
  },
  async step(){
    await nav
    if(done||mode!=='facebook'||url!==home)return null
    const sample=await run('step')
    for(const item of sample?.posts||[])if(Number.isFinite(item.top))positions.set(item.url,item.top)
    return sample
  },
  async advance(){await nav;return done?null:run('advance',url===home?null:url)},
  recover(valid){
    return queue(()=>refreshHidden(code=>call('fb',...target,code),'https://www.facebook.com',
      ()=>!done&&mode==='facebook'&&url===home&&!owned&&valid(),wait))
  },
  reload(valid){
    return queue(async()=>{
      const result=await refreshHidden(code=>call('fb',...target,code),'https://www.facebook.com',
        ()=>!done&&mode==='facebook'&&url===home&&!owned&&valid(),wait,true)
      if(result==='loaded'){positions.clear();await run('seek',0)}
      return result
    })
  },
  async visible(){return !done&&await run('visible')},
  async isGuest(){return false},
  back(){return queue(async()=>{
    if(chat)await chat.close()
    if(owned)await run('close')
    owned=false;url=home
    if(restore!==null){
      await wait(400)
      await run('seek',restore)
      restore=null
    }
  })}
 }
 return {newPage:async()=>page,async close(){done=true;await page.back()}}
}
module.exports={connectSocial,browser}
