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
 feed.recovery=null
 const before=feed.items.size
 const added=()=>feed.items.size-before
 async function append(sample){
   const posts=sample??await read(page)
   if(!valid()||!posts)return false
   const size=feed.items.size
   insert(feed,posts)
   if(size===feed.items.size)return false
   feed.misses=0
   progress(added())
   return true
 }
 if(!valid())return
 const combined=page.step&&feed.url===home&&target>1
 if(!combined)await append()
 let stalled=0,quiet=0
 for(let n=0;n<(target>1?32:14)&&valid()&&added()<target;n++){
   const sample=combined?await page.step():null
   if(!valid())return
   if(combined&&!sample)break
   const state=combined?sample.state:await advance(page)
   if(valid())feed.hidden=!!state?.hidden
   if(!valid())return
   if(!combined)await page.waitForTimeout(state?.bottom?550:180)
   if(!valid())return
   const changed=await append(sample?.posts)
   if(!valid()||added()>=target)return
   if(combined)await page.waitForTimeout(state?.bottom?500:60)
   quiet=state?.hidden&&!changed?quiet+1:0
   if(quiet>=4)break
   stalled=state?.bottom&&!changed?stalled+1:0
   if(stalled>=(state?.hidden?2:5)){
     if(!state.hidden){if(combined&&valid())await append();return}
     break
   }
 }
 if(combined&&valid()&&await append())return
 // A hidden tab can stop rendering before the scroll position reaches the bottom.
 if(!valid()||added()||!feed.hidden||feed.url!==home||!page.recover||!allowRefresh())return
 if(Date.now()<(feed.retryAt||0)){
   feed.recovery='cooldown'
   return
 }
 if(await append()||!valid()||!allowRefresh())return
 notify('Tab bị ẩn · Đang kiểm tra trang chủ…')
 const result=await page.recover(()=>valid()&&allowRefresh())
 if(!valid())return
 feed.recovery=result
 if(result==='blocked'||result==='cancelled'||result==='inactive')return
 // Back off after empty responses. Never schedule repeated page reloads indefinitely.
 feed.misses=(feed.misses||0)+1
 feed.retryAt=Date.now()+Math.min(60000,12000*2**(feed.misses-1))
 if(result!=='loaded')return
 feed.source='reload'
 notify('Tab bị ẩn · Đang tìm bài mới sau khi tải lại…')
 for(let n=0;n<9&&valid();n++){
   await page.waitForTimeout(500)
   if(!valid()||await append())return
 }
}
module.exports={more,LOW,RESERVE,BATCH,insert,excludePrevious}
