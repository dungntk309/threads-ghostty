// Only fetch public Meta image URLs. Never forward session cookies or follow redirects.
function allowed(src){
 try{
   const u=new URL(src)
   return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/(^|\.)(fbcdn\.net|cdninstagram\.com|fbsbx\.com)$/.test(u.hostname)
 }catch{return false}
}
async function download(src){
 if(!allowed(src))throw Error('URL')
 const response=await fetch(src,{redirect:'error',signal:AbortSignal.timeout(6000)})
 if(!response.ok||!/^image\/(png|jpeg|webp|avif|gif)\b/i.test(response.headers.get('content-type')))throw Error('image')
 const chunks=[]
 let bytes=0
 for await(const chunk of response.body){
   bytes+=chunk.length
   if(bytes>8000000)throw Error('size')
   chunks.push(chunk)
 }
 return Buffer.concat(chunks)
}
// Chat pictures end in "#fit=4x4": keep their shape, show one frame of a 4 by 4 sheet.
async function source(src,load,max){
 const [url,sheet]=src.split('#fit=')
 let data
 if(/^(?:blob|data):/.test(url)){
   const encoded=(await load?.(url,max))?.match(/^data:image\/(?:png|webp);base64,(.+)$/)?.[1]
   if(!encoded)throw Error('image')
   data=Buffer.from(encoded,'base64')
 }else data=await download(url)
 const [across,down]=(sheet||'1x1').split('x').map(Number)
 if(across*down>1){
   const image=require('sharp')(data,{limitInputPixels:25000000})
   const {width,height}=await image.metadata()
   data=await image.extract({left:0,top:0,width:Math.floor(width/across),height:Math.floor(height/down)}).png().toBuffer()
 }
 return {data,sheet}
}
async function thumbnail(src,load){
 const {data,sheet}=await source(src,load,480)
 const image=require('sharp')(data,{limitInputPixels:25000000}).rotate()
 return (sheet?image.resize(480,480,{fit:'inside'}):image.resize(600,320,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}})).png().toBuffer()
}
// Full size for the Preview app, in the format it arrived in.
async function original(src,load){
 const {data}=await source(src,load,2048)
 const {format}=await require('sharp')(data).metadata()
 return {data,type:format==='jpeg'?'jpg':format==='heif'?'avif':format}
}
function kitty(data,id,x,y,cols,rows){
 let seq='\x1b['+y+';'+x+'H'
 const payload=data.toString('base64')
 for(let n=0;n<payload.length;n+=4096){
   const cmd=n?'':`p=1,a=T,f=100,i=${id},c=${cols},r=${rows},C=1,`
   seq+='\x1b_G'+cmd+'q=2,m='+(n+4096<payload.length?1:0)+';'+payload.slice(n,n+4096)+'\x1b\\'
 }
 return seq
}
// Send each picture once. Later frames only move or hide its placement.
function placements(){
 const sent=new Map()
 let next=310000
 const drop=(id,mode)=>'\x1b_Ga=d,d='+mode+',i='+id+',q=2;\x1b\\'
 function clear(){
   const seq=[...sent.values()].map(e=>drop(e.id,'I')).join('')
   sent.clear()
   return seq
 }
 function draw(items){
   let seq=''
   const seen=new Set()
   for(const a of items){
     // The same picture can appear in two posts at once.
     let key=a.src
     while(seen.has(key))key+=' '
     seen.add(key)
     const old=sent.get(key)
     if(old){
       old.visible=true
       seq+='\x1b['+a.y+';'+a.x+'H\x1b_Ga=p,i='+old.id+',p=1,c='+a.cols+',r='+a.rows+',C=1,q=2;\x1b\\'
     }else if(a.data){
       const id=next++
       sent.set(key,{id,visible:true})
       seq+=kitty(a.data,id,a.x,a.y,a.cols,a.rows)
     }
   }
   for(const [key,e] of sent){
     if(seen.has(key))continue
     if(sent.size>24){seq+=drop(e.id,'I');sent.delete(key)}
     else if(e.visible){seq+=drop(e.id,'i');e.visible=false}
   }
   return seq
 }
 return {clear,draw,has:src=>sent.has(src)}
}
// tmux drops picture commands and does not know where pictures are. Send them
// through its passthrough and mark their position with Unicode placeholders.
// Up to 80 columns and rows, in the order that the Kitty protocol defines.
const marks=[...'\u0305\u030D\u030E\u0310\u0312\u033D\u033E\u033F\u0346\u034A\u034B\u034C\u0350\u0351\u0352\u0357\u035B\u0363\u0364\u0365\u0366\u0367\u0368\u0369\u036A\u036B\u036C\u036D\u036E\u036F\u0483\u0484\u0485\u0486\u0487\u0592\u0593\u0594\u0595\u0597\u0598\u0599\u059C\u059D\u059E\u059F\u05A0\u05A1\u05A8\u05A9\u05AB\u05AC\u05AF\u05C4\u0610\u0611\u0612\u0613\u0614\u0615\u0616\u0617\u0657\u0658\u0659\u065A\u065B\u065D\u065E\u06D6\u06D7\u06D8\u06D9\u06DA\u06DB\u06DC\u06DF\u06E0\u06E1\u06E2']
const pass=seq=>[...seq.matchAll(/\x1b_G.*?\x1b\\/gs)].map(m=>'\x1bPtmux;'+m[0].replaceAll('\x1b','\x1b\x1b')+'\x1b\\').join('')
// Text cells that stand for one picture. Their color holds its number.
function holders(id,cols,rows){
 const color='\x1b[38;2;'+(id>>16)+';'+(id>>8&255)+';'+(id&255)+'m'
 return Array.from({length:rows},(_,r)=>color+marks.slice(0,cols).map(c=>'\u{10EEEE}'+marks[r]+c).join('')+'\x1b[39m')
}
const virtual=(data,id,cols,rows)=>pass(kitty(data,id,1,1,cols,rows).replace('p=1,a=T,','p=1,U=1,a=T,'))
function placeholders(){
 const ids=new Map(),sent=new Map()
 let next=310000
 const drop=id=>pass('\x1b_Ga=d,d=I,i='+id+',q=2;\x1b\\')
 function clear(){
   const seq=[...sent.keys()].map(drop).join('')
   ids.clear();sent.clear()
   return seq
 }
 function cells(src,cols,rows){
   if(!ids.has(src))ids.set(src,next++)
   return holders(ids.get(src),cols,rows)
 }
 function draw(items){
   let seq=''
   for(const a of items){
     const id=ids.get(a.src),size=a.cols+'x'+a.rows
     if(id==null||sent.get(id)===size)continue
     seq+=sent.has(id)?pass(`\x1b_Ga=p,U=1,i=${id},p=1,c=${a.cols},r=${a.rows},q=2;\x1b\\`):
       virtual(a.data,id,a.cols,a.rows)
     sent.set(id,size)
   }
   return seq
 }
 function forget(src){
   const id=ids.get(src)
   ids.delete(src)
   return sent.delete(id)?drop(id):''
 }
 return {clear,cells,draw,forget}
}
// Change only this pane, and put the previous value back on exit.
function passthrough(){
 const run=(...args)=>require('node:child_process').execFileSync('tmux',args,{encoding:'utf8',timeout:2000,stdio:['ignore','pipe','ignore']}).trim()
 const pane=process.env.TMUX_PANE
 let previous=null
 return {
   // Tell the ⌘ click handler that this app accepts clicks without a link.
   clicks(on){try{run('set-option',on?'-p':'-pu','-t',pane,'@app_clicks',...(on?['1']:[]))}catch{}},
   on(){
     if(previous!==null)return
     const value=run('show-options','-pqv','-t',pane,'allow-passthrough')
     run('set-option','-p','-t',pane,'allow-passthrough','all')
     previous=value
   },
   off(){
     if(previous===null)return
     try{run('set-option',previous?'-p':'-pu','-t',pane,'allow-passthrough',...(previous?[previous]:[]))}catch{}
     previous=null
   }
 }
}
function pictures(render,tmux=!!process.env.TMUX,load){
 const cache=new Map(),placed=tmux?placeholders():placements()
 const gate=tmux?passthrough():null
 let gone=''
 let busy=0
 function draw(areas){
   const ready=[]
   for(const a of areas){
     const data=cache.get(a.src)
     if(data||!tmux&&placed.has(a.src)&&!cache.has(a.src))ready.push({...a,data})
     else if(!cache.has(a.src)&&busy<2){
       cache.set(a.src,null)
       busy++
       thumbnail(a.src,load).catch(()=>false).then(buf=>{
         cache.set(a.src,buf)
         if(cache.size>24){
           const oldest=cache.keys().next().value
           cache.delete(oldest)
           if(tmux)gone+=placed.forget(oldest)
         }
         busy--
         render()
       })
     }
   }
   const seq=gone+placed.draw(ready)
   gone=''
   return seq
 }
 return {
   clear:placed.clear,draw,inline:tmux,
   failed:src=>cache.get(src)===false,
   cells:(src,cols,rows)=>tmux&&cache.get(src)?placed.cells(src,cols,rows):Array(rows).fill(''),
   enable:()=>gate?.on(),restore:()=>gate?.off(),clicks:on=>gate?.clicks(on)
 }
}
module.exports={pictures,thumbnail,original,placements,placeholders,holders,virtual,pass,kitty,allowed}
