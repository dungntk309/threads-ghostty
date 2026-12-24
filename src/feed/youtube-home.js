const {setTimeout:wait}=require('node:timers/promises')
const {call}=require('../chrome/existing')
const {parseResults}=require('./youtube')
const {profileHint}=require('./player')

// The signed-in YouTube tab fetches its own home page. No cookie leaves Chrome.
let count=0
async function home(signal,win='',send=call,pause=wait){
 const token=process.pid+'-'+ ++count
 let created=false
 for(const deadline=Date.now()+20000;Date.now()<deadline;){
   signal.throwIfAborted()
   const reply=await send('ytHome',win,'',token)
   signal.throwIfAborted()
   if(reply==='profileMissing')throw Error(profileHint)
   if(reply==='guest')throw Error('Đăng nhập YouTube trong Chrome rồi nhấn r.')
   if(reply==='failed')throw Error('Không tải được trang chủ YouTube. Nhấn r để thử lại.')
   if(reply==='missing'){
     if(created)throw Error('Đã đóng tab YouTube. Nhấn r để mở lại.')
     created=true
     if(await send('ytEnsure',win)==='profileMissing')throw Error(profileHint)
   }else if(reply!=='loading')return parseResults(reply)
   await pause(300)
 }
 throw Error('Trang chủ YouTube tải quá lâu. Nhấn r để thử lại.')
}
module.exports={home}
