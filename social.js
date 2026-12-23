const {call}=require('./existing')
const {home}=require('./reader')
const {refreshHidden}=require('./recovery')
const wait=require('node:timers/promises').setTimeout

// Runs only on the Facebook homepage. The inbox path never clicks a row or link.
function browser(mode,op,key){
 if(location.origin!=='https://www.facebook.com'||(location.pathname!=='/'&&(mode==='messenger'||!['close','comments','advance'].includes(op))))return null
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
   const toggle=all(document,'[role=banner] [role=button][aria-label=Messenger][aria-haspopup=dialog]').find(visible)
   const grid=document.querySelector('[role=banner] [role=dialog] [role=grid]')
   if(op==='open'){
     if(grid)return 'existing'
     if(!toggle||toggle.getAttribute('aria-expanded')!=='false'||document.querySelector('[role=dialog]'))return 'blocked'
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
     return [{url:a.pathname,name,time:rest.at(-1)||'',body:preview||'Không có bản xem trước'}]
   })
 }
 const modal=all(document,'[role=dialog]').filter(d=>visible(d)&&!d.closest('[role=banner]')).at(-1)
 if(op==='close'){
   const close=modal?.querySelector('[role=button][aria-label="Đóng"],[role=button][aria-label="Close"]')
   if(close&&!all(modal,'[contenteditable=true]').some(e=>text(e)))close.click()
   return true
 }
 if(op==='visible')return !document.hidden&&!modal
 if(op==='position')return scrollY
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
 if(op==='comments'){
   if(!modal)return []
   return all(modal,'[role=article]').filter(visible).flatMap((a,i)=>{
     const author=a.querySelector('a[role=link] span[dir=auto],a[role=link] span')
     const name=text(author)||text(a.querySelector('a[role=link]'))
     const body=all(a,'div[dir=auto]').filter(el=>el.closest('[role=article]')===a&&!el.closest('a,[role=button]')&&!el.querySelector('div[dir=auto]')).map(text).filter(v=>v&&v!==name).join('\n')
     return name&&body?[{name,body,time:'',url:'reply-'+name+'-'+body}]:[]
   })
 }
 const result=[]
 for(const message of all(document,'[role=main] [data-ad-rendering-role=story_message],[role=main] [data-ad-preview=message]')){
   if(!visible(message)||message.closest('[role=dialog]'))continue
   if(message.matches('[data-ad-preview]')&&message.closest('[data-ad-rendering-role=story_message]'))continue
   let box=message
   while(box&&!box.querySelector('[data-ad-rendering-role=profile_name],h3,h4'))box=box.parentElement
   if(!box||box.querySelectorAll('[data-ad-rendering-role=story_message]').length>1)continue
   const name=text(box.querySelector('[data-ad-rendering-role=profile_name],h3,h4')).split('\n')[0]
   const body=text(message)
   if(!name||!body)continue
   let id=0
   for(const char of name+'\n'+body)id=(id*31+char.codePointAt(0))>>>0
   const url='fb-'+id
   const button=box.querySelector('[data-ad-rendering-role=comment_button]')?.closest('[role=button]')
   const label=button?.getAttribute('aria-label')||''
   if(op==='open'&&key===url){
     if(modal||!button||!visible(button)||!(/^(Bình luận|Comment)/i.test(label)))return 'blocked'
     button.click()
     return 'opened'
   }
   result.push({name,body,url,top:Math.round(box.getBoundingClientRect().top+scrollY),time:'',replies:label.match(/([\d.,]+) (?:bình luận|comments?)/i)?.[1]})
 }
 return op==='open'?'missing':result
}

async function connectSocial(mode,target){
 target ||=JSON.parse(await call('findFB'))
 if(!target)throw Error('Mở trang chủ www.facebook.com trong Chrome rồi quay lại Ghostty.')
 const positions=new Map()
 let restore=null
 let url=home,owned=false,done=false,nav=Promise.resolve()
 const run=(op,key=null)=>call('fb',...target,`JSON.stringify((${browser})(${JSON.stringify(mode)},${JSON.stringify(op)},${JSON.stringify(key)}))`).then(JSON.parse)
 const queue=fn=>nav=nav.catch(()=>{}).then(fn)
 const page={
  goto(next){return queue(async()=>{
    if(done)return
    if(mode==='messenger'||next!==home){
      if(next===url&&owned&&mode!=='messenger')return
      let state=await run('open',next)
      if(mode==='facebook'&&state==='missing'&&positions.has(next)){
        restore=await run('position')
        if(await run('seek',positions.get(next)-90)){
          for(let i=0;i<5&&state==='missing'&&!done;i++){
            await wait(380)
            state=await run('open',next)
          }
        }
      }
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
    const items=await run(url===home?'read':'comments')||[]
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
  async visible(){return !done&&await run('visible')},
  async isGuest(){return false},
  back(){return queue(async()=>{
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
module.exports={connectSocial}
