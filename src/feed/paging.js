const {read,advance,home}=require('./reader')
const {gallery}=require('./features')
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
   // The length often arrives late. Filling it in does not move any line.
   const known=feed.items.get(post.url)
   if(known?.video===0&&post.video)known.video=post.video
   if(!post.body&&!post.kind||feed.items.has(post.url)||feed.excluded?.has(identity(post.url)))continue
   if(post.images)post.images=gallery(post.images)
   feed.items.set(post.url,post)
 }
}

// Keep the first version of each item so new reads don't shift earlier lines.
async function more(page,feed,valid,notify,{target=1,progress=()=>{},allowRefresh=()=>true}={}){
 feed.recovery=null
 const before=feed.items.size
 const added=()=>feed.items.size-before
 // Posts skipped after a refresh still prove that the page is loading.
 const seen=new Set()
 let moved=false
 async function append(sample){
   const posts=sample??await read(page)
   moved=false
   if(!valid()||!posts)return false
   for(const post of posts)if(!seen.has(post.url)){seen.add(post.url);moved=true}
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
 for(let n=0;n<(target>1||feed.excluded?32:14)&&valid()&&added()<target;n++){
   const sample=combined?await page.step():null
   if(!valid())return
   if(combined&&!sample)break
   const state=combined?sample.state:await advance(page)
   if(valid())feed.hidden=!!state?.hidden
   if(!valid())return
   if(!combined)await page.waitForTimeout(state?.bottom?550:180)
   if(!valid())return
   await append(sample?.posts)
   if(!valid()||added()>=target)return
   if(combined)await page.waitForTimeout(state?.bottom?500:60)
   quiet=state?.hidden&&!moved?quiet+1:0
   if(quiet>=4)break
   stalled=state?.bottom&&!moved?stalled+1:0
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
// Read immediately after navigation. Apple Events already take time, so
// count that towards the polling interval, including on slower machines.
async function firstComments(page,feed,valid,now=()=>performance.now()){
 const start=now()
 for(let i=0;i<24&&valid();i++){
   const before=now()
   const posts=await read(page)
   if(!valid())return
   insert(feed,posts)
   const root=feed.items.has(feed.url)
   if(feed.items.size>Number(root))return
   const elapsed=now()-start
   if(elapsed>=(root?3500:8400)||page.url().includes('/login'))return
   const interval=elapsed<1000?160:elapsed<2500?300:600
   const delay=interval-(now()-before)
   if(delay>0&&i<23)await page.waitForTimeout(delay)
 }
}
module.exports={firstComments,more,LOW,RESERVE,BATCH,insert,excludePrevious}
