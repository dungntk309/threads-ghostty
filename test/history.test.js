const test=require('node:test')
const assert=require('node:assert/strict')
const {sync}=require('../src/feed/history')
const post=(body,more={})=>({url:'x',body,name:'An',mine:false,time:'10:00',...more})
const list=s=>[...s].map(c=>post(c))
const text=f=>[...f.items.values()].map(p=>p.body||p.kind).join('')
test('Older and newer parts join without gaps or repeats, and ids stay stable',()=>{
 const f={items:new Map()}
 sync(f,list('ghij'))
 const id=[...f.items.keys()][0]
 assert.equal(sync(f,list('ghij')),false)
 assert.equal(sync(f,list('defgh'),true),true)
 assert.equal(sync(f,list('abcde'),true),true)
 assert.equal(sync(f,list('hijk')),true)
 assert.equal(text(f),'abcdefghijk')
 assert.equal([...f.items.keys()][6],id)
 assert.equal(new Set(f.items.keys()).size,11)
 // An older part that does not touch is ignored. A newest part that does not touch replaces all.
 assert.equal(sync(f,list('xyz'),true),false)
 assert.equal(sync(f,list('xyz')),true)
 assert.equal(text(f),'xyz')
})
test('Repeated messages and a picture that is not drawn yet',()=>{
 const f={items:new Map()}
 sync(f,[post('ok'),post('ok'),post('',{kind:'Ảnh',image:'data:1-a#fit=1x1'})])
 sync(f,[post('ok'),post('ok'),post('',{kind:'Ảnh'}),post('ok')])
 const got=[...f.items.values()]
 assert.equal(got.length,4)
 assert.equal(got[2].image,'data:1-a#fit=1x1')
})
test('A sender name or quote that loads late does not break the join',()=>{
 const f={items:new Map()}
 sync(f,list('defg').map(p=>({...p,name:'Người dùng'})))
 assert.equal(sync(f,[...list('abcde'),post('f',{quote:'a'}),post('g')],true),true)
 assert.equal(text(f),'abcdefg')
 assert.ok([...f.items.values()].every(p=>p.name==='An'))
})
