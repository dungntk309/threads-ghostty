const {arrows,grid}=require('./board')
const COLS=6,PAGE=30
const count=n=>Number.isSafeInteger(n)&&n>=0
// Shared by games with levels. Their boards hold level, best (one number for
// each level, 0 until it is won), map (the level under the cursor, or null) and
// sure (the player was asked once about dropping the current level).
function campaign({total,start,begun,done,goal,medal=v=>v?{text:'✓',color:'32'}:null}){
 // The first level without a result is the last one that can be opened.
 const reached=best=>{const i=best.indexOf(0);return i<0?total-1:i}
 const page=b=>b.map-b.map%PAGE
 function open(b,i){
   if(i>=total)return b
   if(i>reached(b.best))return {...b,map:i,sure:false}
   if(i===b.level&&!done(b))return {...b,map:null,sure:false}
   if(begun(b)&&!done(b)&&!(b.sure&&b.map===i))return {...b,map:i,sure:true}
   return start(null,{...b,level:i})
 }
 return {reached,
   fields:old=>({level:old?.level||0,best:old?.best||Array(total).fill(0),map:null,sure:false}),
   win:(b,value,better)=>({...b,best:b.best.map((v,i)=>i===b.level?v?better(v,value):value:v)}),
   // Keep what was won, even when the saved board itself is damaged.
   restore(raw){
     const best=Array.from({length:total},(_,i)=>count(raw.best?.[i])?raw.best[i]:0)
     return {best,level:count(raw.level)&&raw.level<=reached(best)?raw.level:reached(best),map:null,sure:false}
   },
   // Returns undefined for keys that belong to the game itself.
   key(b,k){
     if(k==='s')return {...b,map:b.map==null?b.level:null,sure:false}
     if(b.map!=null){
       if(k==='\r'||k===' ')return open(b,b.map)
       if(!arrows[k])return b
       const [dx,dy]=arrows[k],x=b.map%COLS+dx,to=b.map+dx+dy*COLS
       return x<0||x>=COLS||to<0||to>=total?b:{...b,map:to,sure:false}
     }
     if(k==='\r'&&done(b)){
       if(done(b)==='over')return start(null,b)
       return b.level+1<total?start(null,{...b,level:b.level+1}):{...b,map:b.level}
     }
   },
   click:(b,cell)=>open(b,page(b)+cell),
   view(b,w,h){
     const from=page(b),shown=Math.min(PAGE,total-from)
     const lined=h>=Math.ceil(shown/COLS)*2+1,width=lined&&w>=COLS*9+1?8:lined&&w>=COLS*5+1?4:w>=COLS*3+2?3:2
     return grid(Array.from({length:shown},(_,n)=>{
       const i=from+n,won=medal(b.best[i],i),open=i<=reached(b.best)
       return {text:String(i+1).padStart(2)+(width===8?' '+(won?won.text:open?'   ':' · '):''),color:won?won.color:open?'1;36':'2',on:i===b.map}
     }),{cols:COLS,width,every:width>3?1:COLS})
   },
   status(b){
     if(b.map>reached(b.best))return 'Màn '+(b.map+1)+' chưa mở. Qua màn '+(reached(b.best)+1)+' trước đã.'
     if(b.sure)return 'Enter hoặc bấm lần nữa để bỏ màn '+(b.level+1)+' đang chơi.'
     return 'Màn '+(b.map+1)+': '+goal(b,b.map)
   },
   info:b=>'Đã qua '+b.best.filter(Boolean).length+'/'+total+' màn',
   next:b=>b.level+1<total?'Enter để sang màn '+(b.level+2)+'.':'Bạn đã phá đảo!'
 }
}
module.exports={campaign}
