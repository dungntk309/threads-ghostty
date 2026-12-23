const test=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
// Runs the real reader in its own process, with a fake terminal, Chrome and Preview.
async function child(mode){
 const {EventEmitter}=require('node:events')
 const path=require('node:path')
 const src='https://a.fbcdn.net/img',opened=[],fetched=[]
 delete process.env.TMUX
 const png=await require('sharp')({create:{width:60,height:32,channels:3,background:'red'}}).png().toBuffer()
 global.fetch=async url=>fetched.push(url)&&new Response(png,{headers:{'content-type':'image/png'}})
 const stub=(name,exports)=>{const id=require.resolve(name);require.cache[id]={id,filename:id,loaded:true,exports}}
 const posts=[1,2].map(n=>({name:'An',time:'1h',body:'Bài '+n,url:'https://www.threads.com/@a/post/'+n,...(n===1&&{image:src+1,images:[[src+1,src+'1?s 100w, '+src+'1?l 900w'],[src+2,''],[src+3,'']]})}))
 const page={social:true,resume(){},goto(){},read:()=>posts,url:()=>'',back(){},visible:()=>true,advance:()=>({bottom:true}),waitForTimeout:()=>new Promise(r=>setTimeout(r,5)),isGuest:()=>false}
 const ctx={newPage:()=>page,close:async()=>{}}
 stub('./existing',{connect:()=>ctx,choose:()=>['1','1'],call:async()=>'null',useBridge(){},closeBridge(){}})
 stub('./social',{connectSocial:()=>ctx})
 stub('./preview',{show:async list=>opened.push(list.map(p=>p.type).join()),clear(){},sweep(){}})
 const input=Object.assign(new EventEmitter,{isTTY:true,setRawMode(){},pause(){},setEncoding(){}})
 // Rebuild the screen from the rows that the reader rewrites.
 const rows=[]
 const out=Object.assign(new EventEmitter,{isTTY:true,columns:90,rows:40,write(s){
   for(const m of String(s).matchAll(/\x1b\[(\d+);1H\x1b\[2K([^\n]*?)(?=\x1b\[\d+;1H\x1b\[2K|\x1b\[\?2026l)/g))
     rows[m[1]-1]=m[2].replace(/\x1b_G.*?\x1b\\/g,'').replace(/\x1b\[[\d;?]*[A-Za-z]/g,'')
 }})
 Object.defineProperty(process,'stdin',{value:input})
 Object.defineProperty(process,'stdout',{value:out})
 process.argv=[process.argv[0],path.join(__dirname,mode)]
 require('./index.js')
 const wait=()=>new Promise(r=>setTimeout(r,250))
 const find=text=>{const y=rows.findIndex(r=>r?.includes(text));return [rows[y]?.indexOf(text)+1,y+1]}
 const click=(x,y)=>input.emit('data',`\x1b[<0;${x};${y}M\x1b[<0;${x};${y}m`)
 await wait()
 const [x,y]=find('[Ảnh 1/3 · Ctrl+P')
 assert.ok(y>0,rows.join('\n'))
 click(x-1,y);await wait()
 assert.equal(opened.length,0)
 click(x,y);await wait()
 assert.deepEqual(opened,['png,png,png'])
 assert.deepEqual(fetched,[src+'1?l',src+2,src+3])
 input.emit('data','\x10');await wait()
 assert.ok(find('[ Ảnh bật ]')[1]>0,rows.join('\n'))
 assert.equal(find('để hiện]')[1],0)
 assert.equal(find('[Ảnh 1/3 · p để mở hết]')[1],y+9)
 click(x+35,y+8);await wait()
 assert.equal(opened.length,2)
 click(x+36,y+8);await wait()
 assert.equal(opened.length,2)
 input.emit('data','p');await wait()
 assert.equal(opened.length,3)
 input.emit('data','j');await wait()
 input.emit('data','p');await wait()
 assert.equal(opened.length,3)
 assert.ok(find('không có ảnh')[1]>0,rows.join('\n'))
 click(...find('[ Ảnh bật ]'));await wait()
 assert.ok(find('[ Ảnh tắt ]')[1]>0)
 process.exit(0)
}
if(process.env.FEED_CHILD)child(process.env.FEED_CHILD).catch(e=>{console.error(e);process.exit(1)})
else for(const mode of ['facebook','threads'])test(mode+': Ctrl+P shows pictures, a click on one opens Preview',()=>{
 const {NODE_TEST_CONTEXT,...env}=process.env
 const run=spawnSync(process.execPath,[__filename],{env:{...env,FEED_CHILD:mode},encoding:'utf8',timeout:20000})
 assert.equal(run.status,0,run.stderr+run.stdout)
})
