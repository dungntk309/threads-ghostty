const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const run=require('node:util').promisify(require('node:child_process').execFile)
// Pictures opened in Preview live in one private folder. Its name holds the
// process id, so a later start can remove what a crash left behind.
const PREFIX='messenger-ghostty-'
let folder,timer,count=0
// Several pictures open together, in one Preview window by default.
async function show(pictures){
 folder??=fs.mkdtempSync(path.join(os.tmpdir(),PREFIX+process.pid+'-'))
 const files=pictures.map(({data,type})=>{
   const file=path.join(folder,'hinh-'+(++count)+'.'+type)
   fs.writeFileSync(file,data,{mode:0o600})
   return file
 })
 watch()
 await run('/usr/bin/open',['-a','Preview',...files],{timeout:9000})
}
function clear(){
 clearInterval(timer)
 timer=undefined
 if(folder)fs.rmSync(folder,{recursive:true,force:true})
 folder=undefined
}
// Closing a Ghostty tab leaves tmux and this process running without a window.
function watch(gap=+process.env.PREVIEW_CHECK_MS||5000){
 if(timer||!process.env.TMUX)return
 timer=setInterval(async()=>{
   try{
     const {stdout}=await run('tmux',['display-message','-p','-t',process.env.TMUX_PANE,'#{session_attached}'],{timeout:2000})
     if(stdout.trim()==='0')clear()
   }catch{}
 },gap)
 timer.unref()
}
function alive(pid){
 try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}
}
function sweep(root=os.tmpdir()){
 for(const name of fs.readdirSync(root)){
   const pid=name.match(/^messenger-ghostty-(\d+)-\w{6}$/)?.[1]
   if(pid&&!alive(+pid))fs.rmSync(path.join(root,name),{recursive:true,force:true})
 }
}
module.exports={show,clear,sweep}
