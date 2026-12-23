const {connectSocial}=require('../src/feed/social')
const {home}=require('../src/feed/reader')
const {more}=require('../src/feed/paging')
;(async()=>{
 const c=await connectSocial('facebook')
 try{
 const page=await c.newPage()
 await page.goto(home)
 const items=new Map((await page.read()).map(p=>[p.url,p]))
 console.log('initial',items.size)
 await more(page,{url:home,items},()=>true,()=>{},{target:5,allowRefresh:()=>false,progress:n=>console.log('added',n)})
 const now=await page.read()
 console.log('total',items.size,'on page',now.length,'first retained',now.some(x=>x.url===[...items.keys()][0]))
 }finally{await c.close()}
})()
