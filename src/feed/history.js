// Messenger keeps only the rows near its scroll position. Join each reading
// to the messages already known by lining up the part that both contain.
const media=p=>!!(p.kind||p.image||p.body==='[Tệp đính kèm]')
// Names and quotes can load after the text, so they do not identify a message.
const key=p=>[p.mine,p.time,media(p)?'':p.body,media(p)].join('\n')
function overlap(old,next){
 const a=old.map(key),b=next.map(key)
 let best=null
 // Later offsets win ties, so repeated messages join at the newest place.
 for(let at=1-b.length;at<a.length;at++){
   let same=0,other=0
   for(let i=Math.max(0,-at);i<b.length&&at+i<a.length;i++)a[at+i]===b[i]?same++:other++
   const score=same-2*other
   if(score>0&&(!best||score>=best.score))best={at,score}
 }
 return best
}
// Return the joined messages, or null when the two parts do not touch.
function join(old,next,id){
 if(!next.length)return old
 const best=overlap(old,next)
 if(!best)return null
 const {at}=best
 const middle=next.map((p,i)=>{
   const known=old[at+i]
   if(!known)return {...p,url:id()}
   // A picture can be missing while its row is being drawn again.
   const keep=!p.image&&known.image&&key(p)===key(known)?{image:known.image,ratio:known.ratio,kind:known.kind,body:known.body}:{}
   return {...p,...keep,url:known.url}
 })
 return [...old.slice(0,Math.max(0,at)),...middle,...old.slice(Math.max(0,at+next.length))]
}
const fields=['url','body','name','mine','time','image','kind','quote']
const equal=(a,b)=>a.length===b.length&&a.every((p,i)=>fields.every(f=>p[f]===b[i][f]))
// Update the open chat. Older parts that do not touch are ignored.
function sync(f,posts,older=false){
 const old=[...f.items.values()]
 const id=()=>'msg-'+(f.serial=(f.serial||0)+1)
 const joined=join(old,posts,id)
 if(!joined&&older)return false
 const list=joined||posts.map(p=>({...p,url:id()}))
 if(equal(old,list))return false
 f.items.clear()
 for(const p of list)f.items.set(p.url,p)
 return true
}
module.exports={join,sync}
