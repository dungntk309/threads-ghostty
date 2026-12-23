const exec=require('node:util').promisify(require('node:child_process').execFile)
const {setTimeout:wait}=require('node:timers/promises')
const flag='--disable-backgrounding-occluded-windows'

// Ignore Chrome instances launched with separate automation data directories.
function status(lines){
 const main=lines.split('\n').find(line=>/\/Google Chrome\.app\/Contents\/MacOS\/Google Chrome(?: |$)/.test(line)&&!line.includes('--user-data-dir'))
 if(!main)return 'closed'
 return main.split(/\s+/).includes(flag)?'enabled':'normal'
}
async function current(){
 const {stdout}=await exec('/bin/ps',['-ax','-o','command='],{maxBuffer:16*1024*1024})
 return status(stdout)
}
async function start(){
 let state=await current()
 if(state==='normal'){
   console.log('Chrome đang chạy bình thường. Khi tiện, lưu công việc, thoát Chrome bằng ⌘Q rồi chạy lại threads chrome.')
   return
 }
 if(state==='closed'){
   await exec('/usr/bin/open',['-na','Google Chrome','--args',flag,'--restore-last-session','--profile-directory=Default'])
   for(let i=0;i<20&&state==='closed';i++){await wait(400);state=await current()}
 }
 if(state!=='enabled')throw Error('Không xác nhận được tùy chọn khởi động Chrome.')
 console.log('Chrome đã bật chế độ đọc khi cửa sổ bị che. Chạy threads, facebook hoặc messenger.')
}
module.exports={start,status}
