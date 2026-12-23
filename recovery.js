// This function runs in the selected tab. Check the DOM and reload in one turn.
// A reload that the user asks for may also run while the tab is visible.
function reloadHiddenHome(origin,manual){
 if(location.origin!==origin||location.pathname!=='/'||!document.hidden&&!manual)return 'inactive'
 if(document.readyState==='loading'||!navigator.onLine)return 'waiting'
 if(document.querySelector('dialog[open],[aria-modal=true],input[type=password],a[href*="/login"],[contenteditable=true]:focus,textarea:focus'))return 'blocked'
 // Facebook can keep an empty, collapsed dialog in the hidden DOM.
 for(const dialog of document.querySelectorAll('[role=dialog]')){
   if(dialog.getClientRects().length||dialog.querySelector('form,[contenteditable=true],input,textarea'))return 'blocked'
 }
 for(const el of document.querySelectorAll('[contenteditable]:not([contenteditable=false]),textarea,input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button])')){
   if(el.value||el.textContent?.trim()||el.files?.length||el.querySelector('img,video'))return 'blocked'
 }
 const stamp=performance.timeOrigin
 location.reload()
 return stamp
}

async function refreshHidden(send,origin,valid,wait,manual=false){
 if(!valid())return 'cancelled'
 const stamp=await send(`JSON.stringify((${reloadHiddenHome})(${JSON.stringify(origin)},${manual}))`)
 const previous=JSON.parse(stamp)
 if(typeof previous!=='number')return previous
 for(let i=0;i<16&&valid();i++){
   await wait(350)
   if(!valid())return 'cancelled'
   const ready=await send(`String(location.origin===${JSON.stringify(origin)}&&location.pathname==='/'&&performance.timeOrigin!==${previous}&&document.readyState!=='loading')`).catch(()=>'false')
   if(ready==='true')return 'loaded'
 }
 return 'waiting'
}
module.exports={reloadHiddenHome,refreshHidden}
