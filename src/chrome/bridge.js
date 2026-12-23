const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const script=require('node:path').join(__dirname,'chrome.jxa')

// One outstanding request. Never replay an operation after a timeout.
let worker,tail=Promise.resolve()
function start(){
 const child=spawn('/usr/bin/osascript',['-l','JavaScript',script,'serve'],{stdio:['pipe','pipe','ignore']})
 const state={child,uses:0}
 const stop=()=>{
   if(worker===state)worker=null
   child.kill()
   state.pending?.reject(Error('Kết nối Chrome bị ngắt. Thử lại thao tác đọc.'))
 }
 child.on('error',stop)
 child.on('exit',stop)
 child.stdin.on('error',stop)
 createInterface({input:child.stdout}).on('line',line=>{
   try{
     const {error,value}=JSON.parse(line)
     if(error)state.pending.reject(Error(error))
     else state.pending.resolve(String(value??'').trim())
   }catch{stop()}
 })
 state.stop=stop
 return state
}
async function request(args){
 const state=worker??=start()
 const timer=setTimeout(state.stop,9000)
 try{
   return await new Promise((resolve,reject)=>{
     state.pending={resolve,reject}
     state.child.stdin.write(Buffer.from(JSON.stringify(args)).toString('base64')+'\n')
   })
 }finally{
   state.pending=null
   clearTimeout(timer)
   if(++state.uses>=180)state.stop()
 }
}
function send(args){
 const result=tail.then(()=>request(args))
 tail=result.catch(()=>{})
 return result
}
function close(){worker?.stop()}
module.exports={send,close}
