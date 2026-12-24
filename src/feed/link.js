const {call}=require('../chrome/existing')
const {readDocument,advanceDocument}=require('./reader')
const wait=require('node:timers/promises').setTimeout

function parseLink(input){
 const raw=input.trim()
 if(!raw||raw.length>8192||/[\s\\\x00-\x1f]/.test(raw))return null
 let u
 try{u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw)}catch{return null}
 if(u.username||u.password||u.port)return null
 const fb=/^(?:(?:www|m|mbasic)\.)?facebook\.com$|^(?:www\.)?fb\.com$/.test(u.hostname)
 if(!fb&&!/^(?:www\.)?threads\.(?:com|net)$/.test(u.hostname))return null
 if(fb&&/^\/(?:l\.php|flx|login|logout|dialog|sharer|checkpoint|settings|ajax|messages)(?:[/.]|$)/i.test(u.pathname))return null
 u.protocol='https:'
 u.hostname=fb?'www.facebook.com':'www.threads.com'
 u.hash=''
 return {url:u.href,fb}
}

// Runs in the connected reading tab. Keep each action scoped to the selected text.
function linkedDocument(fb,op,key,threads,advance){
 if(location.origin!==(fb?'https://www.facebook.com':'https://www.threads.com'))return null
 const visible=e=>e.getClientRects().length&&e.offsetWidth
 const text=e=>e?.innerText?.trim()||''
 const more=e=>[...e.querySelectorAll('button,[role=button]')].find(b=>
   visible(b)&&!b.closest('a')&&/^(Xem thêm|See more|Read more)$/i.test(text(b)||b.getAttribute('aria-label')))
 const dialog=[...document.querySelectorAll('[role=dialog]')].find(d=>visible(d)&&d.querySelector('[data-ad-preview=message],[data-ad-rendering-role=story_message]'))
 const scope=dialog||document.querySelector('[role=main]')||document
 if(op==='next'){
   if(!fb)return advance()
   let box=scope.querySelector('[data-ad-preview=message],[data-ad-rendering-role=story_message]')
   while(box&&!(box.scrollHeight>box.clientHeight&&/auto|scroll/.test(getComputedStyle(box).overflowY)))box=box.parentElement
   box ||= document.scrollingElement
   box.scrollBy(0,box.clientHeight*.8)
   return true
 }
 if(op==='expand'||op==='full'){
   const item=window.__ghosttyLinks?.get(key)
   if(!item?.isConnected)return null
   const button=more(item)
   if(op==='full'){
     if(button)return null
     if(!fb)return threads().find(post=>post.url===key&&!post.expandable)?.body||null
     return text(item)
   }
   if(!button)return null
   button.click()
   return true
 }
 const nodes=window.__ghosttyLinks??=new Map()
 for(const [id,node] of nodes)if(!node.isConnected)nodes.delete(id)
 let posts=[]
 if(!fb){
   posts=threads()
   for(const e of document.querySelectorAll('[data-pressable-container],article')){
     const link=e.querySelector('time')?.closest('a')||e.querySelector('a[href*="/post/"]')
     const button=more(e)
     if(link&&button)nodes.set(location.origin+link.pathname,e)
   }
 }else{
   const selector='[data-ad-rendering-role=story_message],[data-ad-preview=message]'
   for(const m of scope.querySelectorAll(selector)){
     if(!visible(m)||m.parentElement.closest(selector)||!text(m))continue
     let box=m.parentElement
     const heading='[data-ad-rendering-role=profile_name],h3,h4'
     while(box&&box!==scope&&!box.querySelector(heading))box=box.parentElement
     const name=text(box?.querySelector(heading)).split('\n')[0]||document.title||'Facebook'
     const body=text(m)
     const url='link-'+name+'-'+body.slice(0,200)
     nodes.set(url,m)
     const img=box&&box!==scope&&[...box.querySelectorAll('img')].find(e=>e.width>=130&&e.height>=60)
     posts.push({url,name,time:'',body,expandable:!!more(m),image:img?.currentSrc})
   }
   for(const a of scope.querySelectorAll('[role=article]')){
     if(!visible(a)||a.querySelector(selector))continue
     const name=text(a.querySelector('a[role=link]'))
     const body=[...a.querySelectorAll('div[dir=auto]')].filter(d=>d.closest('[role=article]')===a&&!d.closest('a,[role=button]')&&!d.querySelector('div[dir=auto]')).map(text).filter(Boolean).join('\n')
     if(name&&body)posts.push({url:'comment-'+name+body,name,time:'Bình luận',body})
   }
 }
 return {address:location.href,posts}
}

function linkedPage(target,link,send=call){
 let tab,original,address=link.url,done=false,pending
 async function run(op,key){
   if(!tab||done)return null
   const code=`JSON.stringify((${linkedDocument})(${link.fb},"${op}",${JSON.stringify(key)},${readDocument},${advanceDocument}))`
   return JSON.parse(await send('readLink',...tab,code))
 }
 async function release(){
   const old=tab
   tab=null
   if(old&&original!==address)await send('closeReader',...old,address).catch(()=>{})
 }
 async function load(next=false){
   if(next){await run('next');await wait(380)}
   else{
     if(done)return []
     if(!tab){
       address=link.url
       original=await send('openReader',...target,address)
       tab=target
     }else await send('reloadReader',...tab,address)
   }
   for(let i=0;i<(next?1:18)&&!done;i++){
     if(!next)await wait(300)
     const result=await run('read')
     if(result?.address===original&&original!==link.url)continue
     if(result?.address)address=result.address
     if(result?.posts.length)return result.posts
   }
   return []
 }
 return {
   load(next){return pending=load(next)},
   async expand(key){
     if(!await run('expand',key))return null
     for(let i=0;i<12&&!done;i++){
       await wait(200)
       const body=await run('full',key)
       if(body)return body
     }
   },
   async back(){done=true;await pending?.catch(()=>{});await release()}
 }
}
module.exports={parseLink,linkedPage,linkedDocument}
