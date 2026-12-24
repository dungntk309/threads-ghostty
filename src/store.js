const fs=require('node:fs'),path=require('node:path')
const FOLDER=process.env.THREADS_GAME_DIR||path.join(require('node:os').homedir(),'Library/Application Support/threads-ghostty')
function readJSON(file){try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch{return null}}
function writeJSON(file,value){
 fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700})
 const temp=file+'.'+process.pid
 fs.writeFileSync(temp,JSON.stringify(value),{mode:0o600})
 fs.renameSync(temp,file)
}
module.exports={FOLDER,readJSON,writeJSON}
