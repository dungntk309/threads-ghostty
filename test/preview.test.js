const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {sweep}=require('../src/ui/preview')
test('A start removes only folders left by finished processes',t=>{
 const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'sweep-'))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const dead=require('node:child_process').spawnSync('/usr/bin/true').pid
 const keep=['messenger-ghostty-'+process.pid+'-abcdef','messenger-ghostty-abcdef','other']
 for(const name of [...keep,'messenger-ghostty-'+dead+'-abcdef'])fs.mkdirSync(path.join(root,name))
 sweep(root)
 assert.deepEqual(fs.readdirSync(root).sort(),keep.sort())
})
