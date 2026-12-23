const { chromium } = require('playwright')
const path = require('node:path')
const fs = require('node:fs')
const home = 'https://www.threads.com/'
async function launch(login=false, temp=false) {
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
    const stats={}
    for(const button of el.querySelectorAll('[role=button]')){
      const label=button.querySelector('svg title')?.textContent
      const value=button.innerText.trim()
      if(!/^\d[\d.,\s\u00a0]*[kKmMBbNnTr]*$/.test(value))continue
      if(['Thích','Bỏ thích','Like','Unlike'].includes(label))stats.likes=value
      if(['Trả lời','Reply'].includes(label))stats.replies=value
    }
    result.push({name,...stats,url:'https://www.threads.com'+link.pathname,time:el.querySelector('time')?.innerText||'',body})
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
