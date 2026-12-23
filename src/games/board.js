const paint=(code,s)=>'\x1b['+code+'m'+s+'\x1b[0m'
const arrows={'\x1b[A':[0,-1],'\x1b[B':[0,1],'\x1b[C':[1,0],'\x1b[D':[-1,0],k:[0,-1],j:[0,1],l:[1,0],h:[-1,0]}
const clock=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')
// Draw cells of { text, color, on } with thin lines every "every" cells and
// brighter ones every "strong" cells, if set. xs and ys turn a click into a cell.
function grid(cells,{cols,width=3,tall=1,every=1,strong=0}){
 const lines=cells.length/cols,xs=[],ys=[],rows=[]
 const ruled=(i,n)=>i%every===0||i===n
 const shade=(i,n,s)=>paint(strong&&(i%strong===0||i===n)?'0':'2',s)
 for(let c=0;c<=cols;c++){
   if(ruled(c,cols))xs.push(null)
   if(c<cols)for(let i=0;i<width;i++)xs.push(c)
 }
 for(let y=0;y<=lines;y++){
   if(ruled(y,lines)){
     const set=y===0?'┌┬┐':y===lines?'└┴┘':'├┼┤'
     let row=''
     for(let c=0;c<=cols;c++){
       if(ruled(c,cols))row+=strong&&(y%strong===0||y===lines)?paint('0',set[c===0?0:c===cols?2:1]):shade(c,cols,set[c===0?0:c===cols?2:1])
       if(c<cols)row+=shade(y,lines,'─'.repeat(width))
     }
     rows.push(row);ys.push(null)
   }
   if(y<lines)for(let t=0;t<tall;t++){
     let row=''
     for(let c=0;c<=cols;c++){
       if(ruled(c,cols))row+=shade(c,cols,'│')
       if(c===cols)break
       const {text='',color='0',on}=cells[y*cols+c]
       const shown=t===tall-1>>1?String(text).slice(0,width):''
       const left=Math.floor((width-shown.length)/2)
       const s=' '.repeat(left)+shown+' '.repeat(width-left-shown.length)
       row+=paint(color+(on?';7':''),s)
     }
     rows.push(row);ys.push(y)
   }
 }
 return {rows,xs,ys,cols,width:xs.length,height:rows.length}
}
// Two board rows in one character, for short windows. An empty half has no color.
const half=(top,low)=>top&&low?top===low?paint(top,'█'):paint(top+';'+low.replace(/^3/,'4'),'▀'):top||low?paint(top||low,top?'▀':'▄'):null
// An empty area for a picture of the board, with the same cells for clicks.
const canvas=(image,cols,lines,scale)=>({image,cols,width:cols*2*scale,height:lines*scale,rows:Array(lines*scale).fill(' '.repeat(cols*2*scale)),
 xs:Array.from({length:cols*2*scale},(_,x)=>Math.floor(x/2/scale)),ys:Array.from({length:lines*scale},(_,y)=>Math.floor(y/scale))})
// Put whole parts on each line, so that nothing is cut in a narrow window.
function pack(parts,w,gap){
 const lines=[]
 for(const part of parts){
   const joined=lines.length?lines.at(-1)+gap+part:part
   if(lines.length&&joined.length<=w)lines[lines.length-1]=joined
   else lines.push(part)
 }
 return lines.map(line=>line.slice(0,w))
}
module.exports={canvas,half,pack,paint,arrows,clock,grid}
