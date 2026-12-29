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

test('Prisma failures retain only diagnostic codes and a request reference',t=>{
  const {Prisma}=require('@prisma/client');
  const {sendError}=require(require('node:path').resolve(require('node:path').dirname(process.argv[2]),'error-handling.js'));
  const marker='PRIVATE_FIXTURE_DB_PASSWORD_9876543210';
  const error=new Prisma.PrismaClientKnownRequestError(marker,{code:'P2028',clientVersion:'fixture'});
  const headers={};
  let response,status;
  const res={locals:{},headersSent:false,setHeader:(key,value)=>{headers[key]=value;},status:(value)=>{status=value;return res;},json:(body)=>{response=body;}};
  const log=t.mock.method(console,'error',()=>{});
  sendError({method:'POST',route:{path:'/students/:id'},originalUrl:'/students/'+marker},res,error);
  assert.equal(status,500);
  assert.equal(response.requestId,headers['X-Request-ID']);
  assert.equal(response.message,'The server could not complete your request. Please try again.');
  const entry=JSON.parse(log.mock.calls[0].arguments[0]);
  assert.equal(entry.category,'P2028');
  assert.equal(entry.route,'/students/:id');
  assert.equal(entry.requestId,response.requestId);
  assert(!JSON.stringify(entry).includes(marker));
  for(const [message,category] of [
    ['Unable to start a transaction in the given time.','P2028_ACQUIRE_TIMEOUT'],
    ['Transaction already closed: a query cannot be executed on an expired transaction.','P2028_EXPIRED_TRANSACTION'],
  ]){
    const categorized=new Prisma.PrismaClientKnownRequestError(message,{code:'P2028',clientVersion:'fixture'});
    assert.equal(require(require('node:path').resolve(require('node:path').dirname(process.argv[2]),'error-handling.js')).errorCategory(categorized),category);
  }
});

test('successful logins release their reservations, failed attempts are bounded',async()=>{
  const {db}=require(require('node:path').resolve(require('node:path').dirname(process.argv[2]),'access.js'));
  try {
    for(let i=0;i<20;i++)await (await reserveLogin(db,'unit-rate','test@example.test'))();
    const results=await Promise.allSettled(Array.from({length:14},()=>reserveLogin(db,'unit-rate','test@example.test')));
    assert.equal(results.filter(r=>r.status==='fulfilled').length,12);
    assert(results.filter(r=>r.status==='rejected').every(r=>r.reason.getStatus()===429));
    await (await reserveLogin(db,'unit-rate','different@example.test'))();
  } finally { await db.$disconnect(); }
});
test('mock OTP delivery is local only',async()=>{
  const {deliver}=require(require('node:path').resolve(require('node:path').dirname(process.argv[2]),'sms.js'));
  const db={tenant:{findUnique:async()=>({slug:'demo'})},auditEvent:{findFirst:async()=>null},integration:{findUnique:async()=>null}};
  const env=process.env.NODE_ENV,origin=process.env.APP_ORIGIN,mock=process.env.LOCAL_DEMO_OTP;
  const issue=()=>deliver(db,'fixture','user','activate','9876543210','987654');
  try{
    process.env.NODE_ENV='production';
    await assert.rejects(issue(),e=>e.status===503);
    process.env.NODE_ENV='test';
    process.env.APP_ORIGIN='https://example.test';
    await assert.rejects(issue(),e=>e.status===503);
    process.env.APP_ORIGIN='http://localhost:3000';
    process.env.LOCAL_DEMO_OTP='false';
    await assert.rejects(issue(),e=>e.status===503);
    process.env.LOCAL_DEMO_OTP='true';
    assert.equal((await issue()).mockCode,'123456');
  }finally{
    process.env.NODE_ENV=env;
    process.env.APP_ORIGIN=origin;
    process.env.LOCAL_DEMO_OTP=mock;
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
