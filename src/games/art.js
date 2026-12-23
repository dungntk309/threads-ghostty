const {holders,kitty,pass,virtual}=require('../ui/pictures')
// Pictures of a whole board, as SVG with square cells of 40 units.
const T=40
const rect=(x,y,w,h,fill,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const dot=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const FLOOR='#323845',DARK='#1d2430'
const svg=(cols,rows,content)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols*T} ${rows*T}" width="${cols*T}" height="${rows*T}">${content}</svg>`
const crate=(x,y,light,dark)=>rect(x+4,y+6,32,31,dark,6)+rect(x+4,y+3,32,30,light,6)+rect(x+17,y+3,6,30,dark)
const tiles={
 out:()=>'',floor:()=>'',
 wall:(x,y)=>rect(x+1,y+1,T-2,T-2,'#4a5268',9),
 goal:(x,y)=>`<circle cx="${x+20}" cy="${y+20}" r="8" fill="none" stroke="#e8b86d" stroke-width="3.5"/>`,
 box:(x,y)=>crate(x,y,'#d9a066','#b57f48'),
 home:(x,y)=>crate(x,y,'#7fc08a','#5b9c68'),
 player:(x,y)=>dot(x+20,y+20,16,'#6ea8e0')+dot(x+14.5,y+18,3.2,DARK)+dot(x+25.5,y+18,3.2,DARK)
}
const room=names=>svg(names[0].length,names.length,names.map((row,y)=>row.map((name,x)=>(name==='out'?'':rect(x*T,y*T,T,T,FLOOR))+tiles[name](x*T,y*T)).join('')).join(''))
function snake({cols,rows,body,food,dir:[dx,dy],over}){
 const mid=i=>[i%cols*T+T/2,Math.floor(i/cols)*T+T/2],[x,y]=mid(body[0]),path=body.map(i=>mid(i).join()).join(' ')
 const line=(color,width)=>`<polyline points="${path}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
 let field=rect(0,0,cols*T,rows*T,FLOOR,14)
 for(let i=0;i<cols*rows;i++)if((i%cols+Math.floor(i/cols))%2)field+=rect(i%cols*T,Math.floor(i/cols)*T,T,T,'#373e4c')
 if(food!=null){const [a,b]=mid(food);field+=dot(a,b+2,12,'#e0726c')+`<path d="M${a} ${b-9}q3 -8 9 -8" stroke="#7fc08a" stroke-width="4" fill="none" stroke-linecap="round"/>`}
 return svg(cols,rows,field+line('#5b9c68',28)+line('#7fc08a',20)+dot(x,y,17,over?'#e0726c':'#8fd09a')+
   [-7,7].map(n=>dot(x+dx*6+dy*n,y+dy*6+dx*n,3.4,DARK)).join(''))
}
// Shows one board picture. The old one stays until the next is ready, so a
// quick game never blinks. Boards that are already outdated are skipped.
// tmux only shows a picture through text cells, which cells() returns.
function easel(render,tmux=false,raster=svg=>require('sharp')(Buffer.from(svg)).png({compressionLevel:3}).toBuffer()){
 let id=330000,shown=null,old='',ready=null,busy=false,broken=false
 const drop=n=>{const seq='\x1b_Ga=d,d=I,i='+n+',q=2;\x1b\\';return tmux?pass(seq):seq}
 function clear(){
   const seq=old+(shown?drop(shown.id):'')
   shown=null;old=''
   return seq
 }
 function draw(want){
   if(!want)return clear()
   const {svg,x,y,cols,rows}=want
   // tmux redraws its cells a little later, so the last picture goes one frame late.
   let seq=old
   old=''
   if(ready?.svg===svg&&shown?.svg!==svg){
     if(shown)old=drop(shown.id)
     shown={id:++id,svg,cols,rows}
     if(tmux)return seq+virtual(ready.data,id,cols,rows)
     seq+=kitty(ready.data,id,x,y,cols,rows)+old
     old=''
     return seq
   }
   if(shown?.svg!==svg&&!busy){
     busy=true
     raster(svg).then(data=>{ready={svg,data}},()=>{broken=true}).then(()=>{busy=false;render()})
   }
   return seq+(shown&&!tmux?`\x1b[${y};${x}H\x1b_Ga=p,i=${shown.id},p=1,c=${cols},r=${rows},C=1,q=2;\x1b\\`:'')
 }
 return {draw,clear,works:()=>!broken,cells:({cols,rows})=>tmux&&shown?.cols===cols&&shown.rows===rows?holders(shown.id,cols,rows):null}
}
module.exports={room,snake,easel}
