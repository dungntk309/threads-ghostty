const {connect}=require('../src/chrome/existing'),{home,read}=require('../src/feed/reader'),{more}=require('../src/feed/paging')
;(async()=>{
 const ctx=await connect(),p=await ctx.newPage(),f={url:home,items:new Map()}
 try{
 await p.goto(home)
 for(const x of await read(p))if(x.body)f.items.set(x.url,x)
 console.log('Start',f.items.size)
 for(let i=0;i<3;i++){
 await more(p,f,()=>true,console.log)
 console.log('Total',f.items.size)
 }
 }finally{await ctx.close()}
})()
