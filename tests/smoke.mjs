// Run only against the locally seeded development environment.
import assert from 'node:assert/strict';
const base=process.env.SMOKE_URL||'http://localhost:3000/backend/';
const origin=new URL(base).origin;
const password=process.env.DEMO_PASSWORD;
if(!password)throw Error('Set DEMO_PASSWORD to the seeded local password');
async function call(path,{method='GET',body,cookie,expect=200}={}){
 const r=await fetch(base+path,{method,headers:{Origin:origin,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 assert.equal(r.status,expect,`${method} ${path}`);return {data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
}
async function login(academy,email){
 if(academy==='platform'||email.startsWith('admin@')){
   const session=process.env['TEST_SESSION_'+academy];
   if(!session)throw Error('Use npm run test:security for isolated administrator MFA smoke tests.');
   return session;
 }
 return (await call('login',{method:'POST',body:{academy,email,password}})).cookie}
const admin=await login('demo','admin@demo.test');const student=await login('demo','student@demo.test');const parent=await login('demo','parent@demo.test');const faculty=await login('demo','faculty@demo.test');const other=await login('apex','admin@apex.test');const owner=await login('platform','owner@cohortos.test');
await call('workspace',{expect:401});
const a=(await call('session',{cookie:admin})).data;const b=(await call('session',{cookie:other})).data;assert.notEqual(a.branding.id,b.branding.id);
for(const [c,r] of [[student,'STUDENT'],[parent,'PARENT'],[faculty,'FACULTY']]){assert.equal((await call('session',{cookie:c})).data.user.role,r);await call('branding',{method:'PATCH',cookie:c,body:{},expect:403});await call('integrations',{method:'POST',cookie:c,body:{},expect:403});const w=(await call('workspace',{cookie:c})).data;assert.deepEqual(w.integrations,[])}
await call('academies',{method:'POST',cookie:admin,body:{},expect:403});
assert.equal((await call('session',{cookie:owner})).data.user.role,'PLATFORM');
await call('login',{method:'POST',body:{academy:'apex',email:'admin@demo.test',password},expect:401});
const da=(await call('workspace',{cookie:admin})).data,db=(await call('workspace',{cookie:other})).data;
const readers=await Promise.all([student,parent,faculty].map(async cookie=>
  (await call('workspace',{cookie})).data
));
for(const key of ['students','batches','attendance','results','resources']){
  const own=new Set(da[key].map(row=>row.id));
  const foreign=new Set(db[key].map(row=>row.id));
  assert(own.size && foreign.size, key+' fixtures required in both demo academies');
  for(const workspace of [da,...readers]){
    assert(workspace[key].length, key+' missing for seeded role');
    for(const {id} of workspace[key]){
      assert(typeof id==='string' && own.has(id) && !foreign.has(id), key+' outside demo scope');
    }
  }
}
console.log('Read/access-control smoke checks passed.');
