const {connect}=require('../src/chrome/existing'),{home,read,advance}=require('../src/feed/reader')
;(async()=>{
 const ctx=await connect(),p=await ctx.newPage(),seen=new Set()
 try{
 await p.goto(home)
 for(let n=0;n<7;n++){
 const posts=await read(p)
 if(!posts)break
 posts.filter(x=>x.body).forEach(x=>seen.add(x.url))
 console.log(n,seen.size,await p.evaluate(()=>[document.hidden,scrollY,document.body.scrollHeight,document.querySelectorAll('time').length,performance.timeOrigin]))
 if(n<6){await advance(p);await p.waitForTimeout(600)}
 }
 }finally{await ctx.close()}
})()
