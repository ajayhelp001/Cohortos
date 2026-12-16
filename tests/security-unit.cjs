const {test}=require('node:test');
const assert=require('node:assert/strict');
const {approvedOrigin,passwordHash,verifyPassword,reserveLogin}=require(process.argv[2]);

test('origin configuration fails closed',()=>{
  for(const origin of [undefined,'null','*','http://localhost:3000','https://example.test/path']){
    assert.throws(()=>approvedOrigin(origin,true));
  }
  assert.equal(approvedOrigin('https://example.test',true),'https://example.test');
  assert.equal(approvedOrigin('http://localhost:3000',false),'http://localhost:3000');
});

test('password verification and fresh salts',async()=>{
  const password=require('node:crypto').randomBytes(20).toString('hex');
  const hash=await passwordHash(password);
  assert.notEqual(hash,await passwordHash(password));
  assert(await verifyPassword(password,hash));
  assert(!await verifyPassword(password+'x',hash));
  assert(!await verifyPassword(password,undefined));
  assert(!await verifyPassword(password,'invalid'));
});

test('successful logins release their reservations, failed attempts are bounded',()=>{
  for(let i=0;i<20;i++)reserveLogin('local','test@example.test')();
  for(let i=0;i<12;i++)reserveLogin('local','test@example.test');
  assert.throws(()=>reserveLogin('local','test@example.test'),e=>e.getStatus()===429);
  reserveLogin('local','different@example.test')();
});
test('mock OTP is local only, short-lived and attempt limited',async t=>{
  const access=require(require('node:path').resolve(require('node:path').dirname(process.argv[2]),'access.js'));
  const {Access,db}=access;
  const api=new Access(),req={ip:'test-otp'};
  const input={academy:'demo',mobile:'9876543210',identifier:'DEMO-EID-0002',kind:'activate'};
  const env=process.env.NODE_ENV,origin=process.env.APP_ORIGIN;
  try{
    access.db={user:{findMany:async()=>[{id:'fixture',pending:true,mobile:input.mobile,memberships:[{tenantId:'fixture'}]}]},
      tenant:{findUnique:async()=>({slug:'demo'})},auditEvent:{findFirst:async()=>null},integration:{findUnique:async()=>null}};
    process.env.NODE_ENV='production';
    await assert.rejects(api.otp(req,input),e=>e.status===503);
    process.env.NODE_ENV='test';
    process.env.APP_ORIGIN='https://example.test';
    await assert.rejects(api.otp(req,input),e=>e.status===503);
    process.env.APP_ORIGIN='http://localhost:3000';
    access.db={user:{findMany:async()=>[{id:'fixture',pending:true,mobile:input.mobile,memberships:[{tenantId:'fixture'}]}]},
      tenant:{findUnique:async()=>({slug:'demo'})},auditEvent:{findFirst:async()=>null},integration:{findUnique:async()=>null}};
    process.env.LOCAL_DEMO_OTP='false';
    await assert.rejects(api.otp(req,input),e=>e.status===503);
    process.env.LOCAL_DEMO_OTP='true';
    const now=Date.now();
    const clock=t.mock.method(Date,'now',()=>now);
    const first=await api.otp(req,input);
    assert.equal(first.mockCode,'123456');
    clock.mock.mockImplementation(()=>now+300001);
    const confirm=(c,code=c.mockCode)=>api.confirm(req,{ticket:c.ticket,code,password:'new-test-password'});
    await assert.rejects(confirm(first),e=>e.status===401);
    const next=await api.otp(req,input);
    for(let i=0;i<5;i++)await assert.rejects(confirm(next,'000000'),e=>e.status===401);
    await assert.rejects(confirm(next),e=>e.status===401);
  }finally{
    process.env.NODE_ENV=env;
    process.env.APP_ORIGIN=origin;
    access.db=db;
    await db.$disconnect();
  }
});

test('SMS adapters use provider contracts without network calls',async()=>{
 const {sendSms,pack,unpack}=require(require('node:path').resolve(require('node:path').dirname(process.argv[2]),'sms.js'));
 const msg={mode:'live',vendor:'MSG91',key:'fixture_key',template:'fixture_template'};
 const two={mode:'live',vendor:'2Factor',key:'fixture_key'};
 const box=pack('a',msg);
 assert.deepEqual(unpack('a',box),msg);
 assert.throws(()=>unpack('b',box));
 const phone='9876543210',otp='123456';
 assert.equal(await sendSms(msg,phone,otp,async(url,opts)=>{
  const parsed=new URL(url);
  assert.equal(parsed.hostname,'control.msg91.com');
  assert.equal(parsed.searchParams.get('mobile'),'91'+phone);
  assert.equal(parsed.searchParams.get('otp'),otp);
  assert.equal(parsed.searchParams.get('template_id'),msg.template);
  assert.equal(opts.headers.authkey,msg.key);
  assert.equal(opts.redirect,'error');
  return Response.json({type:'success'});
 }),true);
 assert.equal(await sendSms(two,phone,otp,async(url,opts)=>{
  assert.equal(url,'https://2factor.in/API/V1/fixture_key/SMS/'+phone+'/'+otp);
  assert.equal(opts.method,'POST');
  return Response.json({Status:'Success',Details:'session'});
 }),true);
 assert.equal(await sendSms(msg,phone,otp,async()=>Response.json({type:'error'})),false);
 assert.equal(await sendSms(two,phone,otp,async()=>{throw Error('timeout')}),false);
});
