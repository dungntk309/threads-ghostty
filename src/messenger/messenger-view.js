const width=require('string-width').default
const wrap=require('wrap-ansi').default
const segments=new Intl.Segmenter('vi',{granularity:'grapheme'})
const BLUE='38;5;75',GREY='38;5;250',ORANGE='38;5;215',DIM='2'
const SIDE=27
const paint=(code,s)=>'\x1b['+code+'m'+s+'\x1b[0m'
const pad=(s,n)=>s+' '.repeat(Math.max(0,n-width(s)))

// Return exactly n cells on one line.
function fit(s,n){
 s=s.replace(/\s+/g,' ')
 if(n<=0)return ''
 if(width(s)<=n)return pad(s,n)
 let text=''
 for(const {segment} of segments.segment(s)){
   if(width(text+segment)>n-1)break
   text+=segment
 }
 return pad(text+'…',n)
}

function entry(item,w,chosen,clean){
 const bar=chosen?paint(BLUE,'▌'):' '
 const time=/[\p{L}\d]/u.test(item.time||'')&&width(clean(item.time))<=10?clean(item.time):''
 const room=w-3-(time?width(time)+1:0)
 const name=paint(item.unread?'1;'+ORANGE:chosen?'1;'+BLUE:'1',fit(clean(item.name),room))
 return [
   bar+(item.unread?paint(ORANGE,'●'):' ')+' '+name+(time?' '+paint(DIM,time):''),
   bar+'  '+paint(item.unread?'1':DIM,fit(clean(item.body),w-3))
 ]
}

function sidebar(feed,active,height,clean){
 const rows=[],hits=[]
 const items=[...feed.items.values()]
 const count=Math.max(1,Math.floor((height+1)/3))
 const selected=items.findIndex(p=>p.url===active)
 const start=Math.min(Math.max(0,items.length-count),Math.max(0,feed.sideStart??selected-Math.floor(count/2)))
 feed.sideStart=start
 for(const item of items.slice(start,start+count)){
   rows.push(...entry(item,SIDE,item.url===active,clean),' '.repeat(SIDE))
   hits.push(item.url,item.url,null)
 }
 while(rows.length<height)rows.push(' '.repeat(SIDE))
 return {rows:rows.slice(0,height),hits:hits.slice(0,height)}
}

function minutes(time){
 const m=time?.match(/^(\d{1,2}):(\d{2})(?: ?([AP])M)?$/i)
 return m?(m[3]?m[1]%12+(/p/i.test(m[3])?12:0):+m[1])*60+ +m[2]:null
}
// A heading shows sender and time. Five minutes later the same sender gets a new one.
function bubbles(f,w,h,clean,images,pictures){
 const lines=[],starts=[],areas=[],links=[]
 let last,since=null
 for(const post of f.items.values()){
   if(!post.body&&!post.kind)continue
   const mine=post.mine===true
   const name=post.name==='Tin nhắn'&&post.mine===false?f.chat:post.name
   const group=mine?'mine':'from '+name
   const now=minutes(post.time)
   if(group!==last||now!==null&&(since===null||Math.abs(now-since)>=5)){
     if(lines.length)lines.push('')
     const time=now===null?'':clean(post.time)
     const title=fit(mine?'Bạn':clean(name),Math.min(width(mine?'Bạn':clean(name)),w-width(time)-5))
     const size=width(title)+(time?width(time)+3:0)
     lines.push((mine?' '.repeat(Math.max(0,w-size)):'')+paint('1;'+BLUE,title)+(time?paint(GREY,' · '+time):''))
     last=group
     since=now
   }
   starts.push({line:lines.length,url:post.url})
   const max=Math.max(8,Math.floor(w*.7))
   const parts=[]
   if(post.quote!=null){
     const target=clean(post.target||'')
     const quote='↩ Trả lời'+(target?' '+target:'')+(post.quote?': '+clean(post.quote).replace(/\s+/g,' '):'')
     const quoted=wrap(quote,max,{hard:true}).split('\n')
     if(quoted.length>2)quoted.splice(1,quoted.length,fit(quoted.slice(1).join(' '),max))
     parts.push(...quoted.map(s=>[s,GREY]))
   }
   if(post.body){
     // Wrapping is slow, so do it once per message and width.
     if(post.wrapped?.max!==max)post.wrapped={max,lines:wrap(clean(post.body),max,{hard:true}).split('\n').map(s=>[s])}
     parts.push(...post.wrapped.lines)
   }
   const broken=images&&post.image&&pictures?.failed(post.image)
   const shown=images&&post.image&&!broken
   if(post.kind&&!shown)parts.push([fit('['+post.kind+(broken?' không tải được':post.image?' · Ctrl+P để hiện':'')+']',Math.min(max,width('['+post.kind+' · Ctrl+P để hiện]'))).trimEnd(),GREY])
   const size=Math.max(0,...parts.map(([s])=>width(s)))
   // A thick bar starts each message, a thin one continues it.
   let first=true
   const put=(content,cells,color)=>{
     const bar=first?'┃':'│'
     first=false
     const styled=color?paint(color,content):content
     lines.push(mine?' '.repeat(Math.max(0,w-cells-2))+styled+' '+paint(BLUE,bar):paint(DIM,bar)+' '+styled)
   }
   // A hidden picture opens from its label, which is the last line of text.
   if(post.kind&&!shown&&post.image)links.push({src:post.image,x:mine?w-size-2:2,line:lines.length+parts.length-1,cols:width(parts.at(-1)[0]),rows:1})
   for(const [s,color] of parts)put(mine?pad(s,size):s,size,color)
   if(shown){
     const ratio=Math.max(.4,Math.min(3,post.ratio||1))
     let rows=Math.max(2,Math.min(post.kind==='Ảnh'?10:6,Math.floor(h*.6)))
     const cols=Math.max(2,Math.min(max,40,Math.round(rows*2*ratio)))
     rows=Math.max(1,Math.min(rows,Math.round(cols/2/ratio)))
     areas.push({src:post.image,x:mine?w-cols-2:2,line:lines.length,cols,rows})
     links.push(areas.at(-1))
     for(const cell of pictures.cells(post.image,cols,rows))put(cell||' '.repeat(cols),cols)
   }
   starts.at(-1).end=lines.length
 }
 return {lines,starts,areas,links}
}

function composer(f,w,height,clean){
 const enabled=!!f.writable&&!f.busy
 const inner=w-4
 const color=f.composing?BLUE:DIM
 let title=f.composing?'Soạn cho '+clean(f.chat):''
 let lines
 if(f.composing){
   const max=Math.max(1,Math.min(height-8-(f.file?1:0),4))
   lines=wrap(clean(f.draft)+'▏',inner,{hard:true,trim:false}).split('\n')
   if(lines.length>max){
     title='Ẩn '+(lines.length-max)+' dòng trên · '+title
     lines=lines.slice(-max)
   }
   if(f.file)lines.unshift(paint(BLUE,fit('▣ Hình '+f.file.width+'×'+f.file.height+' · Backspace khi trống để bỏ',inner)))
 }else{
   const text=!enabled?(f.sending?'Đang gửi…':f.busy?'Đang tải…':'Chưa có ô soạn'):f.draft||f.file?'Nháp: '+(f.file?'[Hình] ':'')+clean(f.draft):'Tab hoặc click để soạn'
   lines=[paint(enabled&&(f.draft||f.file)?'0':DIM,fit(text,inner))]
 }
 title=title&&' '+fit(title,Math.min(width(title),w-6))+' '
 const hits=[]
 let bottom=paint(color,'╰─'),used=2
 for(const [label,key] of f.composing?[['[ Gửi ]','\r']]:[]){
   if(used+label.length+2>w)break
   hits.push({x1:used,x2:used+label.length-1,y1:lines.length+1,y2:lines.length+1,key,edit:true})
   bottom+=paint('1;'+color+';7',label)+paint(color,'─')
   used+=label.length+1
 }
 if(f.composing&&f.file)hits.push({x1:2,x2:w-3,y1:1,y2:1,preview:f.file})
 const box={x1:0,x2:w-1,y1:0,y2:lines.length+1}
 if(f.composing)hits.push({...box,idle:true})
 else if(enabled)hits.push({...box,compose:true})
 return {hits,rows:[
   paint(color,'╭─'+title+'─'.repeat(Math.max(0,w-3-width(title)))+'╮'),
   ...lines.map(s=>paint(color,'│')+' '+pad(s,inner)+' '+paint(color,'│')),
   bottom+paint(color,'─'.repeat(Math.max(0,w-1-used))+'╯')
 ]}
}

// Return the rows together with their mouse targets, in 1-based terminal cells.
function view(f,parent,{cols,rows:height,notice,labels,clean,images=false,pictures}){
 const list=parent||f
 const unread=[...list.items.values()].filter(p=>p.unread).length
 const side=f.chat&&cols>=82?SIDE+3:0
 const w=Math.max(24,Math.min(cols-4-side,f.chat?96:82))
 const left=Math.max(0,Math.floor((cols-w-side)/2)),x=left+side+1
 const box=f.chat?composer(f,w,height,clean):{rows:[],hits:[]}
 const h=Math.max(1,height-4-box.rows.length)
 const hits=[]

 let lines=[],starts=[],areas=[],links=[]
 if(f.chat)({lines,starts,areas,links}=bubbles(f,w,h,clean,images,pictures))
 else for(const item of f.items.values()){
   starts.push({line:lines.length,end:lines.length+2,url:item.url})
   lines.push(item,item,null)
 }
 if(!f.chat)lines.pop()
 f.starts=starts
 f.height=h
 f.limit=Math.max(0,lines.length-h)
 if(f.bottom){f.pos=f.limit;f.bottom=false}
 else if(f.anchor){
   const start=starts.find(s=>s.url===f.anchor.url)
   if(start)f.pos=start.line+f.anchor.offset
 }
 f.anchor=null
 f.pos=Math.max(0,Math.min(f.pos,f.limit))
 const chosen=starts.find(s=>s.url===f.selected)
 if(!chosen||chosen.line>=f.pos+h||chosen.end<=f.pos)f.selected=(starts.find(s=>s.end>f.pos)||starts.at(-1))?.url
 let body
 if(f.chat){
   body=lines.slice(f.pos,f.pos+h)
   const top=4+h-body.length
   for(const link of links){
     const y1=Math.max(link.line,f.pos),y2=Math.min(link.line+link.rows,f.pos+h)-1
     if(y1<=y2)hits.push({x1:x+link.x,x2:x+link.x+link.cols-1,y1:top+y1-f.pos,y2:top+y2-f.pos,preview:link.src})
   }
   areas=areas.filter(a=>pictures.inline?a.line<f.pos+h&&a.line+a.rows>f.pos:a.line>=f.pos&&a.line+a.rows<=f.pos+h)
     .map(a=>({...a,x:x+a.x,y:top+a.line-f.pos}))
   while(body.length<h)body.unshift('')
 }else{
   const drawn=starts.flatMap(s=>[...entry(f.items.get(s.url),w,s.url===f.selected,clean),''])
   body=drawn.slice(f.pos,f.pos+h)
   for(const s of starts){
     const y1=Math.max(s.line,f.pos),y2=Math.min(s.end-1,f.pos+h-1)
     if(y1<=y2)hits.push({x1:x,x2:x+w-1,y1:4+y1-f.pos,y2:4+y2-f.pos,select:s.url})
   }
   if(!starts.length&&!f.busy)body=[paint(DIM,fit('Chưa có cuộc trò chuyện nào. Nhấn r để đọc lại.',w))]
   while(body.length<h)body.push('')
 }

 const button=f.chat?'Esc Quay lại':'↻ Đọc lại'
 const size=width(button)
 hits.push({x1:x+w-size,x2:x+w-1,y1:1,y2:1,key:f.chat?'b':'r'})
 const title=f.chat?clean(f.chat):'Messenger'+(unread?' · '+unread+' chưa đọc':'')
 let nav='',used=0
 const short=labels.join('  ').length+2*labels.length+(f.chat?13:0)+(unread?String(unread).length+3:0)>w
 labels.forEach((label,i)=>{
   const active=i===2
   const text=(i+1)+' '+(short?['FB','TH','MS','YT','GM'][i]:label)+(active&&unread?' ('+unread+')':'')
   if(used+text.length>w)return
   hits.push({x1:x+used,x2:x+used+text.length-1,y1:2,y2:2,key:String(i+1)})
   nav+=paint(active?'1;'+BLUE:DIM,text)+'  '
   used+=text.length+2
 })
 if(f.chat){
   const toggle=images?'[ Ảnh bật ]':'[ Ảnh tắt ]'
   if(used+toggle.length<=w){
     hits.push({x1:x+w-toggle.length,x2:x+w-1,y1:2,y2:2,images:true})
     nav+=' '.repeat(w-used-toggle.length)+paint(images?BLUE:DIM,toggle)
   }
 }
 for(const hit of box.hits)hits.push({...hit,x1:x+hit.x1,x2:x+hit.x2,y1:4+h+hit.y1,y2:4+h+hit.y2})

 const alert=f.composeError||(!f.composing&&notice)
 const status=clean(alert||f.status||(f.chat?'':starts.length+' trò chuyện'))
 const keys=f.composing?(f.draft||f.file?['Enter Gửi','Esc Thôi soạn','Ctrl+U Xoá hết']:['Esc Quay lại','Tab Phím tắt','Ctrl+V Dán hình','Ctrl+P Hiện ảnh']):
   f.chat?['Tab Soạn','v Ảnh','r Đọc lại','q Thoát']:['Enter Mở chat','u Chưa đọc','r Đọc lại','q Thoát']
 while(keys.length&&width(status)+3+width(keys.join('   '))>w)keys.pop()
 const help=keys.join('   ')
 const footer=paint(alert?ORANGE:'0',fit(status,w-width(help)))+paint(DIM,help)

 let rows=[
   paint('1',fit(title,w-size-1))+' '+paint(BLUE,button),nav,paint(DIM,'─'.repeat(w)),
   ...body,...box.rows,footer
 ]
 if(side){
   const panel=sidebar(parent,f.url,height-3,clean)
   const head=[paint('1;'+BLUE,fit('Messenger',SIDE)),paint(unread?ORANGE:DIM,fit(unread?unread+' chưa đọc':'Đã đọc hết',SIDE)),paint(DIM,'─'.repeat(SIDE))]
   panel.hits.forEach((url,i)=>url&&hits.push({x1:left+1,x2:left+SIDE,y1:4+i,y2:4+i,open:url,side:true}))
   hits.push({x1:1,x2:left+SIDE+2,y1:1,y2:height,idle:true,side:true})
   rows=rows.map((row,i)=>(head[i]??panel.rows[i-3]??' '.repeat(SIDE))+paint(DIM,' │ ')+row)
 }
 f.hits=hits
 return {rows:rows.slice(0,height).map(row=>' '.repeat(left)+row),areas}
}
module.exports={view,sidebar,composer,fit}
