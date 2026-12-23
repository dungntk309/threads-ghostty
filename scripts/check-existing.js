const {connect}=require('../src/chrome/existing')
const {home,read,advance}=require('../src/feed/reader')
async function check(){
 const ctx=await connect()
 try{
  async function inspect(url){
    const p=await ctx.newPage()
    await p.goto(url)
    for(let i=0;i<10;i++){
      await p.waitForTimeout(650)
      const items=await read(p)
      if(items?.some(x=>x.body))return {p,items}
    }
    throw Error('Không đọc được bài')
  }
  const {p,items}=await inspect(home)
  console.log('Feed',items.length,'guest prompt',await p.isGuest())
  for(let i=0;i<3;i++){await advance(p);await p.waitForTimeout(500)}
  console.log('Scrolled',(await read(p)).length)
  console.log('Discussion',(await inspect(items[0].url)).items.length)
 }finally{await ctx.close()}
}
check().catch(e=>{console.error(e.stderr||e.message);process.exitCode=1})
