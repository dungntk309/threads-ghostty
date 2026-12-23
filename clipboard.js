const exec=require('node:util').promisify(require('node:child_process').execFile)
// Read the clipboard only when asked. A file copied in Finder counts as a picture too.
const script=`ObjC.import('AppKit')
const pb=$.NSPasteboard.generalPasteboard
const files=ObjC.deepUnwrap(pb.propertyListForType('NSFilenamesPboardType'))||[]
const text=ObjC.unwrap(pb.stringForType('public.utf8-plain-text'))||''
let data=''
if(!files.length)for(const type of ['public.png','public.tiff','public.jpeg']){
  const raw=pb.dataForType(type)
  if(raw&&raw.length){data=ObjC.unwrap(raw.base64EncodedStringWithOptions(0));break}
}
JSON.stringify({files,text,data})`
async function prepare(source){
 const sharp=require('sharp')
 const image=sharp(source,{limitInputPixels:100000000}).rotate().resize(2048,2048,{fit:'inside',withoutEnlargement:true})
 const alpha=(await sharp(source,{limitInputPixels:100000000}).stats()).isOpaque===false
 const {data,info}=await (alpha?image.png():image.jpeg({quality:88})).toBuffer({resolveWithObject:true})
 return {id:require('node:crypto').randomUUID(),data,type:alpha?'image/png':'image/jpeg',name:alpha?'image.png':'image.jpg',width:info.width,height:info.height}
}
async function readClipboard(){
 const {stdout}=await exec('/usr/bin/osascript',['-l','JavaScript','-e',script],{timeout:9000,maxBuffer:256*1024*1024})
 const {files,text,data}=JSON.parse(stdout)
 if(files.length>1)throw Error('Mỗi lần chỉ dán được một hình.')
 if(!files.length&&!data)return {text}
 try{return {file:await prepare(files[0]||Buffer.from(data,'base64'))}}
 catch{throw Error('Không đọc được hình này. Thử PNG hoặc JPEG.')}
}
module.exports={readClipboard,prepare}
