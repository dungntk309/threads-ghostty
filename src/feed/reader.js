const path = require('node:path')
const fs = require('node:fs')
const home = 'https://www.threads.com/'
async function launch(login=false, temp=false) {
  // Playwright costs about 70 MB, so load it only for a separate Chrome.
  const { chromium } = require('playwright')
  const dir = temp ? '' : path.join(require('node:os').homedir(),'Library/Application Support/ThreadsGhostty')
  if(dir) fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const ctx = await chromium.launchPersistentContext(dir, {
    channel:'chrome', headless:!login, viewport:{width:1200,height:1000},
    serviceWorkers: login?'allow':'block'
  })
  if(!login) await ctx.route('**/*',route=>['image','media'].includes(route.request().resourceType())?route.abort():route.continue())
  return ctx
}
async function read(page) {
 if(page.social)return page.read()
 return page.evaluate(readDocument)
}
function readDocument(){
  const result=[]
  for(const el of document.querySelectorAll('[data-pressable-container],article')) {
    const link = el.querySelector('time')?.closest('a') || el.querySelector('a[href*="/post/"]')
    if(!link || !/^\/@[\w.]+\/post\/[\w-]+\/?$/.test(link.pathname)) continue
    const name=link.pathname.split('/')[1]
    const body=[...el.querySelectorAll('[dir=auto]')].filter(e=>
      !e.parentElement.closest('[dir=auto]') && !e.querySelector("time") && !e.closest('time,button,[role=button],a[href$="/media"]') &&
      e.innerText && e.innerText.trim()!==name.slice(1) && e.getClientRects().length
    ).map(e=>e.innerText.trim()).join('\n').trim()
    const large=[...el.querySelectorAll('img')].filter(e=>e.width>=130||e.naturalWidth>=240&&e.width>60)
    const image=large[0]
    // A quoted post is its own container, so its pictures stay out of this set.
    const box=e=>e.closest('[data-pressable-container],article')
    const stats={image:image?.currentSrc||image?.src,images:large.filter(e=>box(e)===box(image)).map(e=>[e.currentSrc||e.src,e.srcset])}
    const video=el.querySelector('video')
    if(video)stats.video=Number.isFinite(video.duration)?Math.round(video.duration):0
    if(!body&&!stats.image&&!video)continue
    if(location.pathname.includes('/post/')){
      let nested=0
      for(let parent=el.parentElement.closest('article');parent;parent=parent.parentElement.closest('article'))nested++
      stats.depth=Math.max(nested,Number(el.getAttribute('aria-level')||1)-1)
      stats.offset=el.getBoundingClientRect().left
    }
    for(const button of el.querySelectorAll('[role=button]')){
      const label=button.querySelector('svg title')?.textContent
      const value=button.innerText.trim()
      if(/^(Xem thêm|See more|Read more)$/i.test(value))stats.expandable=true
      if(!/^\d[\d.,\s\u00a0]*[kKmMBbNnTr]*$/.test(value))continue
      if(['Thích','Bỏ thích','Like','Unlike'].includes(label))stats.likes=value
      if(['Trả lời','Reply'].includes(label))stats.replies=value
    }
    result.push({name,...stats,url:'https://www.threads.com'+link.pathname,time:el.querySelector('time')?.innerText||'',body:body||(video?'[Video]':'[Ảnh]')})
  }
  return result
}
function advanceDocument(){
 const post=document.querySelector('[data-pressable-container],article')
 if(!post)return {bottom:true,hidden:document.hidden}
 let box=post.parentElement
 while(box && !(box.scrollHeight>box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY)))box=box.parentElement
 box ||= document.scrollingElement
 box.scrollBy(0,Math.max(500,box.clientHeight*0.92))
 return {bottom:box.scrollHeight-box.clientHeight-box.scrollTop<=2,hidden:document.hidden}
}
function advance(page){return page.social?page.advance():page.evaluate(advanceDocument)}
module.exports={launch,read,home,advance,readDocument,advanceDocument}
