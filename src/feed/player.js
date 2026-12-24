const {call}=require('../chrome/existing')

const profileHint='Mở Threads và Facebook cùng cửa sổ Chrome rồi nhấn 4.'

// Only one reader-owned tab at a time, even if clicks arrive while it opens.
let pending=Promise.resolve()
function play(id,onState,win='',send=call,permission=''){
 if(typeof id!=='string'||!/^[-\w]{11}$/.test(id))throw Error('ID YouTube không hợp lệ')
 let userControl=false,stopped=false,action='play',wake,started=false,next,closing=false
 async function run(){
   if(stopped)return 'Đã dừng.'
   let target
   async function open(video,approval=''){
     const response=await send('ytOpen',win,'',video,approval)
     if(response==='profileMissing')return profileHint
     const opened=JSON.parse(response)
     if(!opened)return {permission:'create',message:'Chưa có tab phát. Nhấn y để tạo một tab riêng.'}
     if(opened.reuse)return {permission:opened.reuse,message:'Nhấn y để dùng lại tab YouTube hiện có và thay video trong tab.'}
     target=opened
   }
   try{
     const prompt=await open(id,permission)
     if(prompt)return prompt
     let deadline=Date.now()+30000
     while(!stopped){
       if(next){
         const requested=next
         next=null
         const result=await send('ytNext',...target,id,requested)
         if(result==='closed'){
           target=null
           if(stopped)break
           const prompt=await open(requested)
           if(prompt)return prompt
         }else if(result!=='opened')return 'Tab YouTube đã đổi trang.'
         id=requested
         started=false
         deadline=Date.now()+30000
         if(stopped||next)continue
       }
       const requestedControl=userControl
       userControl=false
       const command=action
       action='state'
       const state=await send('ytControl',...target,id,command)
       if(stopped)break
       if(next)continue
       if(state==='closed'){
         target=null
         // A fresh user action can race the poll that notices the closed tab.
         // Never reopen from a background poll alone.
         if(!requestedControl&&!userControl)return 'Đã đóng tab YouTube. Nhấn Enter để phát lại.'
         userControl=false
         const prompt=await open(id)
         if(prompt)return prompt
         started=false
         action='play'
         deadline=Date.now()+30000
         continue
       }
       if(state==='ended'){
         onState(false,true)
         if(next)continue
         return ''
       }
       if(state==='changed')return 'Tab YouTube đã đổi trang.'
       if(state==='blocked')return 'Chrome chặn phát tự động. Kiểm tra quyền phát trên YouTube.'
       if(state==='permission')return 'Bật Allow JavaScript from Apple Events trong Chrome.'
       if(state==='playing'||state==='paused'){
         started=true
         if(action==='state')onState(state==='paused')
       }else if(!started&&Date.now()>deadline)return 'YouTube chưa phát được. Kiểm tra Chrome và thử lại.'
       if(stopped||next)continue
       if(state==='loading'&&action==='state')action=command
       if(action!=='state'&&state!=='loading')continue
       await new Promise(resolve=>{
         const timer=setTimeout(resolve,started?1000:350)
         wake=()=>{clearTimeout(timer);resolve()}
       })
       wake=null
     }
     return 'Đã dừng.'
   }catch{return 'Kiểm tra tab YouTube và quyền JavaScript từ Apple Events trong Chrome.'}
   finally{
     closing=true
     if(target)await send('ytPark',...target,id).catch(()=>{})
   }
 }
 const done=pending.then(run)
 pending=done
 return {
   done,
   change(value){
     if(closing||stopped||!/^[-\w]{11}$/.test(value))return false
     next=value
     action='play'
     wake?.()
     return true
   },
   pause(value){userControl=true;action=value?'pause':'play';wake?.()},
   stop(){stopped=true;wake?.();return done}
 }
}
module.exports={play,profileHint}
