// Draw the first scroll event at once, then merge later ones into one frame.
function pacer(draw,gap=16,now=()=>performance.now()){
 let timer=null,last=-Infinity
 return {
   request(){
     if(timer)return
     const delay=gap-(now()-last)
     if(delay<=0)return draw()
     timer=setTimeout(draw,delay)
   },
   flush(){if(timer)draw()},
   drawn(){clearTimeout(timer);timer=null;last=now()}
 }
}
// Send only changed rows. Synchronized output hides half-drawn frames.
function screen(){
 let shown=[]
 return {
   reset(){shown=[]},
   frame(rows,extra=''){
     let seq=''
     rows.forEach((row,i)=>{if(row!==shown[i])seq+='\x1b['+(i+1)+';1H\x1b[2K'+row})
     shown=rows
     return seq||extra?'\x1b[?2026h'+seq+extra+'\x1b[?2026l':''
   }
 }
}
module.exports={pacer,screen}
