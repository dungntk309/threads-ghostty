const segments=new Intl.Segmenter('vi',{granularity:'grapheme'})
function edit(f,k){
 if(k==='\x1b'||k==='\t')f.composing=false
 else if(k==='\r'){
   const text=f.draft.trim()
   if(text||f.file)return text
 }
 else{
   if((k==='\x7f'||k==='\b')&&!f.draft)f.file=null
   else if(k==='\x7f'||k==='\b')f.draft=f.draft.slice(0,Array.from(segments.segment(f.draft)).at(-1)?.index??0)
   else if(k==='\x15'){f.draft='';f.file=null}
   else if(!/[\x00-\x1f\x7f-\x9f]/.test(k))f.draft+=k
 }
}
const oneLine=s=>s.replace(/[\r\n\t]+/g,' ').replace(/[\x00-\x1f\x7f-\x9f]/g,'')
// Treat pasted text as data even if it contains Enter or navigation keys.
function keys(handle){
 let paste=null,pending=''
 return chunk=>{
   let s=pending+chunk
   pending=''
   while(s){
     if(paste!==null){
       const end=s.indexOf('\x1b[201~')
       if(end<0){paste+=s.slice(0,-5);pending=s.slice(-5);return}
       handle(oneLine(paste+s.slice(0,end)),true)
       paste=null;s=s.slice(end+6);continue
     }
     if(s.startsWith('\x1b[200~')){paste='';s=s.slice(6);continue}
     if(/^\x1b\[<?[\d;]*$/.test(s)){pending=s;return}
     const k=s.match(/^\x1b\[<?[\d;]*[A-Za-z~]|^[\s\S]/u)[0]
     handle(k,false)
     s=s.slice(k.length)
   }
 }
}
module.exports={keys,edit,oneLine}
