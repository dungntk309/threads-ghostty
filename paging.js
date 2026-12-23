const {read,advance,home}=require('./reader')
const LOW=5, RESERVE=20, BATCH=12

function identity(url){
 const id=url.match(/^https:\/\/www\.threads\.com\/@[^/]+\/post\/([^/?#]+)/)
 return id?id[1]:url
}
function excludePrevious(feed){
 return new Set([...(feed.excluded||[]),...Array.from(feed.items.keys(),identity)])
}
function insert(feed,posts){
 for(const post of posts||[]){
   if(!post.body||feed.items.has(post.url)||feed.excluded?.has(identity(post.url)))continue
   feed.items.set(post.url,post)
 }
}

// Keep the first version of each item so new reads don't shift earlier lines.
async function more(page,feed,valid,notify,{target=1,progress=()=>{},allowRefresh=()=>true}={}){
 const before=feed.items.size
 const added=()=>feed.items.size-before
 async function append(){
   const posts=await read(page)
   if(!valid()||!posts)return false
   const size=feed.items.size
   insert(feed,posts)
   if(size===feed.items.size)return false
   progress(added())
   return true
 }
 if(!valid())return
 await append()
 let stalled=0
 for(let n=0;n<(target>1?32:14)&&valid()&&added()<target;n++){
   const state=await advance(page)
   if(valid())feed.hidden=!!state?.hidden
   if(!valid())return
   await page.waitForTimeout(state?.bottom?550:180)
   if(!valid())return
   const changed=await append()
   stalled=state?.bottom&&!changed?stalled+1:0
   if(stalled>=(state?.hidden?2:5)){
     if(!state.hidden)return
     break
   }
 }
 if(!valid()||added()||stalled<2||feed.url!==home||!page.isGuest||!allowRefresh())return
 if(await page.isGuest()||!valid())return
 const delay=8000-(Date.now()-(feed.refreshed||0))
 if(delay>0)await page.waitForTimeout(delay)
 if(!valid()||await append()||!valid()||!allowRefresh())return
 feed.refreshed=Date.now()
 feed.source='reload'
 notify('Tab bị ẩn · Đang tải lại trang chủ…')
 await page.goto(home)
 for(let n=0;n<8&&valid();n++){
   await page.waitForTimeout(500)
   if(!valid()||await append())return
 }
}
module.exports={more,LOW,RESERVE,BATCH,insert,excludePrevious}
