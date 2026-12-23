// Use explicit nesting first. Indentation is a fallback for flat comment lists.
function branches(posts,folded=new Set()){
 const stack=[],result=[]
 const baseline=Math.min(...posts.map(p=>p.offset??Infinity))
 for(const post of posts){
   let depth=post.depth??0
   if(!depth&&Number.isFinite(post.offset))depth=Math.round((post.offset-baseline)/36)
   depth=Math.max(0,Math.min(stack.length,depth))
   stack.length=depth
   const parent=stack.at(-1)
   if(parent)parent.children++
   const node={post,depth,children:0,hidden:!!(parent&&(parent.hidden||folded.has(parent.post.url)))}
   stack.push(node)
   if(!node.hidden)result.push(node)
 }
 return result
}

function badge(){
 if(location.origin!=='https://www.facebook.com')return null
 const toggle=[...document.querySelectorAll('[role=banner] [aria-label*="Messenger"][aria-haspopup=dialog]')].find(e=>e.offsetWidth)
 if(!toggle)return null
 const label=toggle.getAttribute('aria-label')+' '+toggle.parentElement.innerText
 return Number(label.match(/\d+/)?.[0]||0)
}
function updateInbox(feed,items,active){
 const changed=[]
 if(!items.length)return changed
 const next=new Map()
 for(const item of items){
   const old=feed.items.get(item.url)
   const fresh=old&&old.body!==item.body&&!/^(Bạn|You):/i.test(item.body)
   item.unread=item.url!==active&&!!(item.unread||fresh||old?.unread&&old.body===item.body)
   if(item.unread&&(!old?.unread||fresh))changed.push(item)
   next.set(item.url,item)
 }
 for(const [url,item] of feed.items)if(!next.has(url))next.set(url,item)
 feed.items=next
 return changed
}
// Turn [src, srcset] pairs into the largest address of each different picture.
function gallery(pairs=[]){
 const found=new Map()
 for(const [src,set] of pairs){
   if(!src)continue
   const sizes=(set||'').split(/,\s+/).map(s=>s.trim().split(/\s+/)).filter(([url,size])=>url&&parseFloat(size)>0)
   const best=sizes.sort((a,b)=>parseFloat(b[1])-parseFloat(a[1]))[0]?.[0]||src
   // The query only holds size and signature, except for proxied link pictures.
   const key=src.includes('.php?')?src:src.split('?')[0]
   if(!found.has(key))found.set(key,best)
 }
 return [...found.values()]
}
module.exports={gallery,branches,badge,updateInbox}
