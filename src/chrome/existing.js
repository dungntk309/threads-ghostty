const exec=require('node:util').promisify(require('node:child_process').execFile)
const script=require('node:path').join(__dirname,'chrome.jxa')
const {home,readDocument,advanceDocument}=require('../feed/reader')
const {refreshHidden}=require('./recovery')
let bridge
function useBridge(){bridge=require('./bridge')}
function closeBridge(){bridge?.close();bridge=null}
async function call(...args){
 if(bridge)return bridge.send(args)
 try{
   // Keep private text out of process arguments and error messages.
   const payload=args[0]==='fb'?args.pop():null
   const task=exec('/usr/bin/osascript',['-l','JavaScript',script,...args],{timeout:9000,maxBuffer:8*1024*1024})
   if(payload!=null){
     task.child.stdin.on('error',()=>{})
     task.child.stdin.end(payload)
   }
   const res=await task
   return res.stdout.trim()
 }catch(e){
   throw new Error((e.stderr||e.message).replace(/^.*execution error: (Error: )*/,'').trim())
 }
}
async function choose(social,previous=[]){
 const target=JSON.parse(await call(social?'selectFB':'select',...previous))
 if(!target)throw Error('Mở trang chủ '+(social?'Facebook':'Threads')+' trong Chrome rồi quay lại Ghostty.')
 return target
}
async function connect(target=undefined){
 target ||= JSON.parse(await call('find'))
 if(!target)throw Error('Mở https://www.threads.com/ và quay lại Ghostty, giữ trang chủ hiện trên màn hình.')
 const send=(op,value='')=>call(op,...target,value)
 let url,nav=Promise.resolve(),done=false
 const queue=fn=>nav=nav.catch(()=>{}).then(fn)
 const page={
   goto(next){
     return queue(async()=>{
       if(done)return
       if(next===url){
       const stamp=await send('read','String(performance.timeOrigin)')
       await send('reload',next)
       for(let i=0;i<24&&!done;i++){
         await page.waitForTimeout(250)
         const ready=await send('read',`String(performance.timeOrigin!==${Number(stamp)}&&document.readyState!=='loading')`).catch(()=>'false')
         if(ready==='true'){
           if(next===home)await send('read','window.scrollTo(0,0);true')
           break
         }
         if(i===23)throw Error('Trang chưa tải xong. Nhấn r để thử lại.')
       }
     }
       else if(next!==home)await send('navigate',next)
       url=next
     })
   },
   back(){
     return queue(async()=>{
       if(url&&url!==home){await send('back',url);url=home}
     })
   },
   async watch(next){await send('watch',next)},
   // Threads loads nothing in a background tab, so select the reading tab
   // each time more content is needed, not only after a video.
   async resume(){await send('resume')},
   url:()=>url,
   waitForTimeout:require('node:timers/promises').setTimeout,
   async step(){
     // Read the current viewport before scrolling, in a single Apple Event.
     return page.evaluate(`()=>({posts:(${readDocument})(),state:(${advanceDocument})()})`)
   },
   async evaluate(fn){
     await nav
     if(done)return null
     const code=`(()=>{if(location.origin+location.pathname!==${JSON.stringify(url)})return "null";
       return JSON.stringify((${fn})())
     })()`
     return JSON.parse(await send('read',code))
   },
   recover(valid){
     return queue(()=>refreshHidden(code=>send('read',code),'https://www.threads.com',
       ()=>!done&&url===home&&valid(),page.waitForTimeout))
   },
   visible(){return page.evaluate(()=>!document.hidden)},
   isGuest(){return page.evaluate(()=>!!document.querySelector('a[href*="/login"],input[type=password]'))}
 }
 return {async newPage(){return page},async close(){done=true;await page.back()}}
}
module.exports={connect,call,choose,useBridge,closeBridge}
