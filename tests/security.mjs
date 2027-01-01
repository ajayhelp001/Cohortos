import { strict as assert } from 'node:assert';
import { createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { examLoad } from './exam-load.mjs';
import { verifyOwnerOfflineRecovery } from './owner-offline-recovery.mjs';
import { verifyPlanRace } from './plan-race.mjs';
import { verifyProductionGuards, verifySeededProductionRefusal } from './production-guards.mjs';
import { verifySafeErrors } from './safe-errors.mjs';
import { run } from '../scripts/backup.mjs';

// Called only by the disposable MariaDB harness. Never use the developer's API.
export async function testApi(database,port,dir,appDatabase,excessiveDatabase){
  const db=new URL(database);
  assert(db.hostname==='127.0.0.1'&&db.port!=='3306'&&db.pathname==='/fresh');
  const origin='http://127.0.0.1:'+port;
  const random=()=>randomBytes(32).toString('hex');
  const env={...process.env,NODE_ENV:'test',LOCAL_DEMO_OTP:'true',PLATFORM_2FACTOR_KEY:'',APP_ORIGIN:origin,PORT:String(port),
    DATABASE_URL:appDatabase,DEMO_PASSWORD:random(),INTEGRATION_KEY:random(),JWT_SECRET:random()};
  const cwd=resolve('apps/api');
  console.log('Compiling isolated API');
  const output=resolve(dir,'compiled');
  run(process.execPath,[resolve('node_modules/typescript/bin/tsc'),'-p','tsconfig.json','--outDir',output],{env,cwd});
  const {deliveryFailure,safeMailFailure,drainMailOutbox}=createRequire(import.meta.url)(resolve(output,'mail-outbox.js'));
  const {verifyAuditChain,runAuditIntegrity}=createRequire(import.meta.url)(resolve(output,'audit-integrity.js'));
  const decryptMailSecret=(payload)=>{
    const bytes=Buffer.from(payload,'base64');
    const decipher=createDecipheriv('aes-256-gcm',Buffer.from(env.INTEGRATION_KEY,'hex'),bytes.subarray(0,12));
    decipher.setAuthTag(bytes.subarray(12,28));
    return Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString('utf8');
  };
  assert.equal(deliveryFailure({responseCode:421}),'RETRY');
  assert.equal(deliveryFailure({responseCode:550}),'FAILED');
  assert.equal(deliveryFailure({code:'ETIMEDOUT'}),'UNKNOWN');
  assert.match(safeMailFailure({responseCode:525}),/Authorized IPs/);
  assert(!safeMailFailure({responseCode:525,response:'secret SMTP details'}).includes('secret'));
  assert.match(safeMailFailure({responseCode:554,command:'DATA',response:'private recipient'}),/554 at DATA/);
  assert(!safeMailFailure({responseCode:554,command:'DATA',response:'private recipient'}).includes('private'));
  const previousNodeEnv=process.env.NODE_ENV;
  try {
    process.env.NODE_ENV='production';
    const selections=[];
    const fakeMailDb={companyMailConfig:{findUnique:async()=>({enabled:true})},mailOutbox:{
      updateMany:async({where})=>{selections.push(where);return {count:0};},
      findMany:async({where})=>{selections.push(where);return [];},
    }};
    assert.equal(await drainMailOutbox(fakeMailDb),0);
    assert.equal(selections.length,2);
    for(const where of selections){
      assert(where.template.in.includes('ACADEMY_REGISTERED'));
      assert(!where.template.in.includes('ACADEMY_SMTP_TEST'));
      assert(!where.template.in.includes('SMTP_TEST'));
    }
  } finally {
    if(previousNodeEnv===undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV=previousNodeEnv;
  }
  await verifyProductionGuards(database,port,output,cwd,env,excessiveDatabase);
  console.log('Preparing demo fixtures');
  run(process.execPath,['prisma/seed.cjs'],{env,cwd});
  await verifySeededProductionRefusal(output,cwd,env);
  console.log('Checking authentication helpers');
  run(process.execPath,[resolve('tests/security-unit.cjs'),resolve(output,'security.js')],{env,cwd});
  console.log('Security unit checks passed');
  env.TUITION_SANDBOX='true';
  let server;
  let diagnostics = '';
  async function startServer(){
    server=spawn(process.execPath,['--require',resolve('tests/sandbox-orders.cjs'),resolve(output,'main.js')],{cwd,env,windowsHide:true,stdio:['ignore','ignore','pipe']});
    server.stderr.on('data', chunk => { diagnostics=(diagnostics+chunk.toString()).slice(-24000); });
    let ready=false;
    for(let i=0;i<200&&server.exitCode===null;i++){
      await wait(250);
      try{ready=(await fetch(origin+'/health')).ok}catch{continue}
      if(ready)break;
    }
    assert(ready,'Test API startup');
  }
  async function stopServer(){
    if(server?.pid&&server.exitCode===null){
      const stopped=once(server,'exit');
      server.kill();
      await stopped;
    }
  }
  try{
    await startServer();
    await verifySafeErrors({ database, origin, env, diagnostics: () => diagnostics });
    // Simulate two client sockets reported by the trusted loopback ingress.
    const forwardedLogin = (ip) => fetch(origin+'/login', {
      method:'POST',
      headers:{Origin:origin,'Content-Type':'application/json','X-Forwarded-For':ip},
      body:JSON.stringify({academy:'demo',identifier:'rate-limit-check',password:'incorrect'}),
    });
    for(let i=0;i<12;i++) assert.equal((await forwardedLogin('192.0.2.10')).status,401);
    assert.equal((await forwardedLogin('192.0.2.10')).status,429);
    assert.equal((await forwardedLogin('192.0.2.99, 192.0.2.10')).status,429);
    assert.equal((await forwardedLogin('192.0.2.11')).status,401);
    console.log('Trusted proxy IP buckets and one-hop boundary verified');
    async function call(path,expected,cookie,body,from=origin){
      const start=performance.now();
      const r=await fetch(origin+'/'+path,{method:path==='branding'?'PATCH':body?'POST':'GET',
        headers:{...(from?{Origin:from}:{}),...(cookie?{Cookie:cookie}:{}),'Content-Type':'application/json'},
        body:body&&JSON.stringify(body)});
      if(r.status!==expected)console.error('Unexpected response',path.split('/')[0],r.status,expected,new Error().stack.split('\n').find(l=>l.includes('at async testApi')));
      assert.equal(r.status,expected,path+' status '+r.status);
      const data=await r.json();
      if(process.env.PHASE_TIMING && /^(company|invoices|plans|pricing)/.test(path)) console.log('Timing',path.split('?')[0].split('/').slice(0,2).join('/'),expected,Math.round(performance.now()-start));
      if(expected>=400) assert.equal(data.requestId,r.headers.get('X-Request-ID'));
      return {data,cookie:r.headers.get('set-cookie')?.split(';')[0],browser:r.headers.getSetCookie().find(v=>v.startsWith('cohortos_browser='))?.split(';')[0]};
    }
    async function patchCall(path,expected,cookie,body){
      const r=await fetch(origin+'/'+path,{method:'PATCH',headers:{Origin:origin,...(cookie?{Cookie:cookie}:{}),'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(r.status!==expected)console.error('Unexpected PATCH response',path.split('/')[0],r.status,expected,new Error().stack.split('\n').find(l=>l.includes('at async testApi')));
      assert.equal(r.status,expected,path+' status '+r.status);
      const data=await r.json();
      if(expected>=400) assert.equal(data.requestId,r.headers.get('X-Request-ID'));
      return {data,cookie:r.headers.get('set-cookie')?.split(';')[0]};
    }
    const backup=new Map();
    async function complete(result,setupCode){
      if(!result.data.ticket)return result;
      assert(!result.cookie);
      const {ticket,mockCode}=result.data;
      assert(!result.data.uri&&!result.data.seed);
      if(!setupCode)assert.equal(mockCode,'123456');
      const code=setupCode||mockCode;
      await call('mfa',401,null,{ticket,code:'000000'});
      const done=await call('mfa',200,null,{ticket,code});
      assert.equal(done.data.codes.length,8);
      await call('mfa',401,null,{ticket,code});
      backup.set(done.cookie,done.data.codes);
      return done;
    }
    const login=async(academy,role)=>(await complete(await call('login',200,null,{academy,email:role+'@'+academy+'.test',password:env.DEMO_PASSWORD}))).cookie;
    const demoCredentials={academy:'demo',email:'admin@demo.test',password:env.DEMO_PASSWORD};
    const limited=(await call('login',200,null,demoCredentials)).data;
    for(let i=0;i<4;i++) await call('mfa',401,null,{ticket:limited.ticket,code:'000000'});
    const {PrismaClient: DurableClient}=await import('@prisma/client');
    const durable=new DurableClient({datasourceUrl:database});
    let admin;
    try{
      const expired=(await call('login',200,null,{academy:'apex',email:'admin@apex.test',password:env.DEMO_PASSWORD})).data;
      const apex=await durable.user.findUniqueOrThrow({where:{email:'admin@apex.test'}});
      const demo=await durable.user.findUniqueOrThrow({where:{email:'admin@demo.test'}});
      const stored=await durable.authChallenge.findUniqueOrThrow({where:{userId_kind:{userId:demo.id,kind:'mfa'}}});
      assert.equal(stored.triesLeft,1);
      assert.notEqual(stored.id,limited.ticket);
      assert.notEqual(stored.codeHash,limited.mockCode);
      await durable.authChallenge.updateMany({where:{userId:apex.id},data:{expiresAt:new Date(0)}});
      const expiredKey='f'.repeat(64);
      await durable.rateBucket.create({data:{key:expiredKey,count:120,until:new Date(0)}});
      await stopServer(); await startServer();
      assert.equal((await forwardedLogin('192.0.2.10')).status,429);
      assert.equal(await durable.rateBucket.count({where:{key:expiredKey}}),0);
      assert.equal(await durable.authChallenge.count({where:{userId:apex.id}}),0);
      await call('mfa',401,null,{ticket:expired.ticket,code:expired.mockCode});
      await call('mfa',401,null,{ticket:limited.ticket,code:'000000'});
      await call('mfa',401,null,{ticket:limited.ticket,code:limited.mockCode});
      const valid=await call('login',200,null,demoCredentials);
      await stopServer(); await startServer();
      const answers=await Promise.all([1,2].map(()=>fetch(origin+'/mfa',{
        method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
        body:JSON.stringify({ticket:valid.data.ticket,code:valid.data.mockCode}),
      })));
      assert.deepEqual(answers.map(r=>r.status).sort(),[200,401]);
      const winner=answers.find(r=>r.ok);
      admin=winner.headers.get('set-cookie').split(';')[0];
      const result=await winner.json();
      assert.equal(result.codes.length,8);
      backup.set(admin,result.codes);
      await call('mfa',401,null,{ticket:valid.data.ticket,code:valid.data.mockCode});
      console.log('Durable OTP restart, hashed tickets, five attempts, cleanup and concurrent single use verified');
    }finally{await durable.$disconnect();}
    const other=await login('apex','admin');
    const colors={displayName:'Demo',tagline:'Demo',primary:'#635BDF',secondary:'#8270F5',primaryText:'#FAFAFA',secondaryText:'#FFFFFF',logoUrl:null};
    await call('branding',400,admin,{...colors,primaryText:'invalid'});
    await call('branding',200,admin,colors);
    assert.equal((await call('session',200,admin)).data.branding.primaryText,colors.primaryText);
    assert.equal((await call('public/branding/demo',200)).data.secondaryText,colors.secondaryText);
    assert.equal((await call('session',200,other)).data.branding.secondaryText,null);
    await call('branding',200,admin,{...colors,secondaryText:null,primaryText:null});
    const brandAudit=await durable.auditEvent.findFirstOrThrow({where:{action:'BRANDING_UPDATED'},orderBy:{ordinal:'desc'}});
    assert.equal(JSON.parse(brandAudit.newValue).primary,colors.primary);
    assert(brandAudit.oldValue);
    const publicPlans=(await call('public/plans',200)).data;
    assert(Array.isArray(publicPlans));
    assert(publicPlans.every(plan=>plan.status===undefined && plan.createdById===undefined && plan.entitlements.length>0));
    const owner=await complete(await call('login',200,null,{academy:'platform',identifier:'owner@cohortos.test',password:env.DEMO_PASSWORD}));
    const salesRequestId='f3482b93-55a2-47cd-8a1e-13a0d795d98b';
    const salesInput={requestId:salesRequestId,name:'Pilot Contact',academyName:'Pilot Academy',
      email:'pilot@example.test',mobile:'9876543210',interest:'STANDARD',estimatedStudents:120,consent:true,website:''};
    await call('public/leads',400,null,{...salesInput,consent:false});
    await call('public/leads',201,null,salesInput);
    await call('public/leads',201,null,salesInput);
    assert.equal(await durable.salesLead.count({where:{requestId:salesRequestId}}),1);
    await call('company/leads',401);
    await call('company/leads',403,admin);
    const companyLeads=(await call('company/leads',200,owner.cookie)).data;
    const salesLead=companyLeads.items.find(row=>row.email===salesInput.email);
    assert(salesLead && salesLead.status==='NEW');
    await patchCall('company/leads/'+salesLead.id,403,admin,{status:'CONTACTED',nextFollowUpAt:null,outcomeNote:'Called the academy owner.'});
    await patchCall('company/leads/'+salesLead.id,200,owner.cookie,{status:'CONTACTED',nextFollowUpAt:null,outcomeNote:'Called the academy owner.'});
    assert.equal((await durable.salesLead.findUniqueOrThrow({where:{id:salesLead.id}})).status,'CONTACTED');
    assert(await durable.companyAuditEvent.findFirst({where:{action:'SALES_LEAD_UPDATED'}}));
    await call('company/plans',401);
    await call('company/plans',403,admin);
    await call('company/plans/matrix',403,admin);
    const planMatrix=(await call('company/plans/matrix',200,owner.cookie)).data.features;
    const premiumDraft={name:'Premium verification',publicDescription:'Scratch catalogue verification',monthlyRatePaise:29900,
      entitlements:planMatrix.map(row=>({featureKey:row.featureKey,state:row.states.PREMIUM}))};
    await call('company/plans/PREMIUM/drafts',403,admin,premiumDraft);
    const createdPlan=(await call('company/plans/PREMIUM/drafts',201,owner.cookie,premiumDraft)).data;
    assert.equal(createdPlan.status,'DRAFT');
    assert.equal(createdPlan.monthlyRatePaise,29900);
    assert.equal(createdPlan.entitlements.length,planMatrix.length);
    await call('company/plans/PREMIUM/drafts/'+createdPlan.version+'/publish',409,owner.cookie,
      {...premiumDraft,publicDescription:'Unreviewed change'});
    await call('company/plans/PREMIUM/drafts/'+createdPlan.version+'/publish',409,owner.cookie,
      {...premiumDraft,monthlyRatePaise:39900});
    const publishedPlan=(await call('company/plans/PREMIUM/drafts/'+createdPlan.version+'/publish',201,owner.cookie,premiumDraft)).data;
    assert.equal(publishedPlan.status,'PUBLISHED');
    const promo={code:'START20',plans:['PREMIUM'],starts:'2020-01-01',ends:'2099-12-31',percent:20,months:3,capacity:1};
    await call('company/offers',401);
    await call('company/offers',403,admin,promo);
    await call('company/offers',400,owner.cookie,{...promo,percent:101});
    await call('company/offers',201,owner.cookie,promo);
    await call('company/offers',409,owner.cookie,promo);
    const previewPath='public/estimate?plan=PREMIUM&students=100&code=start20';
    for(let i=0;i<2;i++){
      const estimate=(await call(previewPath,200)).data;
      assert.equal(estimate.first,2392000);
      assert.equal(estimate.renewal,2990000);
      assert.equal(estimate.months,3);
    }
    await call(previewPath+'&code=OTHER',400);
    await durable.planOffer.update({where:{code:promo.code},data:{used:1}});
    await call(previewPath,400);
    await durable.planOffer.update({where:{code:promo.code},data:{used:0}});
    await call('company/offers/START20/disable',403,admin,{});
    await call('company/offers/START20/disable',201,owner.cookie,{});
    await call(previewPath,400);
    console.log('Offer permissions, limits, pricing, stacking and stop checks passed');
    assert.equal(publishedPlan.monthlyRatePaise,29900);
    await patchCall('company/plans/PREMIUM/drafts/'+createdPlan.version,409,owner.cookie,premiumDraft);
    assert((await call('company/plans',200,owner.cookie)).data.some(plan=>plan.code==='PREMIUM' &&
      plan.versions.some(version=>version.id===publishedPlan.id && version.status==='PUBLISHED')));
    assert.equal(await durable.companyAuditEvent.count({where:{action:{in:['PLAN_DRAFT_CREATED:PREMIUM','PLAN_PUBLISHED:PREMIUM']}}}),2);
    const quoteTenant=await durable.tenant.findUniqueOrThrow({where:{slug:'demo'},select:{id:true}});
    await call('pricing/quote?month=2026-12',401);
    await call('company/pricing/quote/'+quoteTenant.id+'?month=2026-12',403,admin);
    const academyQuote=(await call('pricing/quote?month=2026-12',200,admin)).data;
    assert.equal(academyQuote.month,'2026-12');
    assert(['READY','BLOCKED'].includes(academyQuote.status));
    const ownerQuote=(await call('company/pricing/quote/'+quoteTenant.id+'?month=2026-12',200,owner.cookie)).data;
    assert.equal(ownerQuote.academy,academyQuote.academy);
    assert.equal(ownerQuote.totalPaise,academyQuote.totalPaise);
    const closePath='company/pricing/close/'+quoteTenant.id;
    await call(closePath,403,admin,{month:'2026-12'});
    await call(closePath,400,owner.cookie,{month:'2199-12'});
    await call('pricing/closed?month=2026-12',401);
    assert.equal((await call('pricing/closed?month=2026-12',200,admin)).data.closed,false);
    const billingTenant=await durable.tenant.create({data:{slug:'billing-scratch',name:'Billing Scratch',displayName:'Billing Scratch'}});
    const ownerUser=await durable.user.findUniqueOrThrow({where:{email:'owner@cohortos.test'},select:{id:true}});
    const billingAssignment=await durable.tenantPlanAssignment.create({data:{tenantId:billingTenant.id,planVersionId:publishedPlan.id,
      assignedById:ownerUser.id,effectiveFrom:new Date('2026-11-30T18:30:00.000Z')}});
    try {
      const path='company/pricing/close/'+billingTenant.id;
      const draftPath='company/invoices/drafts/'+billingTenant.id;
      const profilePath='company/billing/profile';
      await call(profilePath,401);
      await call(profilePath,403,admin);
      assert.equal((await call(profilePath,200,owner.cookie)).data.configured,false);
      const saveProfile=async (cookie, body, expected) => {
        const response=await fetch(origin+'/'+profilePath,{method:'PUT',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
        assert.equal(response.status,expected);
        return response.json();
      };
      const profile={legalName:'CohortOS Test Private Limited',address:'12 Test Road, Jaipur 302001',stateCode:'08',gstin:'08ABCDE1234F1Z5',sac:'9983',gstRateBps:1800,invoicePrefix:'COS'};
      await saveProfile(admin,profile,403);
      await saveProfile(owner.cookie,{...profile,stateCode:'09'},400);
      await saveProfile(owner.cookie,{...profile,gstin:null},400);
      assert.equal((await saveProfile(owner.cookie,profile,200)).legalName,profile.legalName);
      assert.equal((await call(profilePath,200,owner.cookie)).data.gstin,profile.gstin);
      const profileAudit=await durable.companyAuditEvent.findFirst({where:{action:'COMPANY_BILLING_PROFILE_UPDATED'}});
      assert(profileAudit);
      assert(!profileAudit.newValue.includes(profile.gstin));
      await call(draftPath,401,null,{month:'2026-12'});
      await call(draftPath,403,admin,{month:'2026-12'});
      await call(draftPath,409,owner.cookie,{month:'2026-12'});
      const frozen=(await call(path,201,owner.cookie,{month:'2026-12'})).data;
      assert.equal(frozen.amountPaise,0);
      await call(path,409,owner.cookie,{month:'2026-12'});
      const read=(await call('company/pricing/closed/'+billingTenant.id+'?month=2026-12',200,owner.cookie)).data;
      assert.equal(read.id,frozen.id);
      assert.equal(read.daily.length,31);
      assert.equal(await durable.companyBillingPeriod.count({where:{tenantId:billingTenant.id,month:'2026-12'}}),1);
      assert(await durable.companyAuditEvent.findFirst({where:{action:'BILLING_PERIOD_CLOSED',newValue:{contains:frozen.id}}}));
      const draft=(await call(draftPath,201,owner.cookie,{month:'2026-12'})).data;
      assert.equal(draft.billingPeriodId,frozen.id);
      assert.equal(draft.subtotalPaise,frozen.amountPaise);
      assert.equal(draft.status,'REVIEW');
      await call('company/invoices/issue/'+billingTenant.id,403,admin,{month:'2026-12',recipientStateCode:'08',dueOn:new Date(Date.now()+86400000).toISOString().slice(0,10),taxApprovalReference:'CA-TEST-001'});
      await call('company/invoices/issue/'+billingTenant.id,409,owner.cookie,{month:'2026-12',recipientStateCode:'08',dueOn:new Date(Date.now()+86400000).toISOString().slice(0,10),taxApprovalReference:'CA-TEST-001'});
      assert.equal(draft.company.legalName,profile.legalName);
      assert.equal(draft.academy,null);
      assert.equal(draft.review.billingDetailsReady,false);
      assert(!('companySnapshotJson' in draft || 'academySnapshotJson' in draft || 'createdById' in draft));
      await call('company/invoices/drafts',401);
      await call('company/invoices/drafts',403,admin);
      const register=(await call('company/invoices/drafts?search=2026-12',200,owner.cookie)).data;
      assert.equal(register.items.length,1);
      assert.equal(register.items[0].tenantId,billingTenant.id);
      assert.equal(register.items[0].id,draft.id);
      await call(draftPath,409,owner.cookie,{month:'2026-12'});
      const reviewedDraft=(await call(draftPath+'?month=2026-12',200,owner.cookie)).data;
      assert.equal(reviewedDraft.id,draft.id);
      assert.equal(reviewedDraft.company.legalName,profile.legalName);
      assert.equal(reviewedDraft.taxPreview.rateBps,1800);
      assert.equal(reviewedDraft.taxPreview.taxPaise,0);
      assert.equal(reviewedDraft.academy,null);
      await durable.companyInvoiceDraft.update({where:{id:draft.id},data:{academySnapshotJson:JSON.stringify({legalName:'Scratch Academy',address:'Jaipur'})}});
      const issueBody={month:'2026-12',recipientStateCode:'08',dueOn:new Date(Date.now()+86400000).toISOString().slice(0,10),taxApprovalReference:'CA-TEST-001'};
      const issuePath='company/invoices/issue/'+billingTenant.id;
      const issuedInvoice=(await call(issuePath,201,owner.cookie,issueBody)).data;
      assert.equal(issuedInvoice.status,'ISSUED');
      assert.equal(issuedInvoice.totalPaise,0);
      await call(issuePath,409,owner.cookie,issueBody);
      assert(await durable.companyAuditEvent.findFirst({where:{action:'COMPANY_INVOICE_ISSUED',newValue:{contains:draft.id}}}));
      assert(!('taxApprovalReference' in (await call(draftPath+'?month=2026-12',200,owner.cookie)).data));
      await saveProfile(owner.cookie,{...profile,legalName:'Changed Later LLC'},200);
      assert.equal((await call(draftPath+'?month=2026-12',200,owner.cookie)).data.company.legalName,profile.legalName);
      assert.equal((await call('invoices/draft?month=2026-12',200,admin)).data.found,false);
      assert.equal(await durable.companyInvoiceDraft.count({where:{tenantId:billingTenant.id}}),1);
      assert(await durable.companyAuditEvent.findFirst({where:{action:'COMPANY_INVOICE_DRAFT_PREPARED',newValue:{contains:draft.id}}}));
    } finally {
      await durable.companyInvoiceDraft.deleteMany({where:{tenantId:billingTenant.id}});
      await durable.companyBillingPeriod.deleteMany({where:{tenantId:billingTenant.id}});
      await durable.tenantPlanAssignment.delete({where:{id:billingAssignment.id}});
      await durable.tenant.delete({where:{id:billingTenant.id}});
    }
    const quoteStudent=await durable.student.findFirstOrThrow({where:{tenantId:quoteTenant.id},select:{id:true,batchId:true,enrollment:true}});
    const missingPeriod=await durable.enrollmentPeriod.create({data:{id:random(),tenantId:quoteTenant.id,
      studentId:quoteStudent.id,batchId:quoteStudent.batchId,started:null,ended:null}});
    try {
      const blocked=(await call('pricing/quote?month=2026-12',200,admin)).data;
      assert.equal(blocked.status,'BLOCKED');
      assert.equal(blocked.totalPaise,null);
      assert(blocked.issues.some(issue=>issue.recordId===missingPeriod.id && issue.code===quoteStudent.enrollment));
      assert(!(await call('company/pricing/quote/'+(await durable.tenant.findUniqueOrThrow({where:{slug:'apex'},select:{id:true}})).id+'?month=2026-12',200,owner.cookie)).data.issues?.some(issue=>issue.recordId===missingPeriod.id));
    } finally { await durable.enrollmentPeriod.delete({where:{id:missingPeriod.id}}); }
    const periodToRepair=await durable.enrollmentPeriod.findFirstOrThrow({where:{tenantId:quoteTenant.id,started:null,ended:null,
      student:{deactivatedAt:null}},select:{id:true,studentId:true}});
    const enrollmentCorrectionPath='company/pricing/enrollment-corrections/'+quoteTenant.id;
    const repair={kind:'period',recordId:periodToRepair.id,expectedStartedAt:null,expectedEndedAt:null,
      startedOn:'2026-12-01',endedOn:null,evidenceReference:'ADMISSION-FORM-001',
      reason:'Verified the original signed admission form and enrollment date.'};
    try {
      await call(enrollmentCorrectionPath,403,admin,repair);
      await call('company/pricing/enrollment-corrections/'+(await durable.tenant.findUniqueOrThrow({where:{slug:'apex'},select:{id:true}})).id,404,owner.cookie,repair);
      await call(enrollmentCorrectionPath,400,owner.cookie,{...repair,evidenceReference:'bad'});
      await call(enrollmentCorrectionPath,201,owner.cookie,repair);
      await call(enrollmentCorrectionPath,409,owner.cookie,repair);
      const repaired=await durable.enrollmentPeriod.findUniqueOrThrow({where:{id:periodToRepair.id},select:{id:true,started:true}});
      assert.equal(repaired.started?.toISOString(),'2026-11-30T18:30:00.000Z');
      assert.equal(await durable.auditEvent.count({where:{tenantId:quoteTenant.id,action:'ENROLLMENT_HISTORY_CORRECTED:'+periodToRepair.id}}),1);
    } finally { await durable.enrollmentPeriod.update({where:{id:periodToRepair.id},data:{started:null}}); }
    await call('pricing/quote?month=invalid',400,admin);
    console.log('Monthly quote role boundary, month validation and owner/academy scope passed');
    console.log('Owner-only plan draft, reviewed publish and immutable version passed');
    await call('company-audit',403,admin);
    await durable.companyAuditEvent.create({data:{actorId:'audit-fixture',action:'COMPANY_AUDIT_SEARCH_FIXTURE',
      oldValue:'{"active":false}',newValue:'{"active":true}'}});
    const auditDemoTenant=await durable.tenant.findUniqueOrThrow({where:{slug:'demo'},select:{id:true}});
    await durable.auditEvent.create({data:{tenantId:auditDemoTenant.id,actorId:'audit-fixture',action:'ACADEMY_AUDIT_SEARCH_FIXTURE'}});
    assert((await call('company-audit?action=COMPANY_AUDIT_SEARCH_FIXTURE',200,owner.cookie)).data.rows.every(row=>row.source==='COMPANY'));
    assert.equal((await call('company-audit?action=COMPANY_AUDIT_SEARCH_FIXTURE',200,owner.cookie)).data.rows[0].newValue,'{"active":true}');
    await call('company-audit/integrity',403,admin);
    await call('company-audit/integrity',200,owner.cookie);
    assert((await call('company-audit?academy=demo&action=ACADEMY_AUDIT_SEARCH_FIXTURE',200,owner.cookie)).data.rows.some(row=>row.academyCode==='demo'));
    assert.equal((await call('company-audit?academy=apex&action=ACADEMY_AUDIT_SEARCH_FIXTURE',200,owner.cookie)).data.rows.length,0);
    await call('company-audit?from=2026-02-30',400,owner.cookie);
    await durable.companyAuditEvent.createMany({data:Array.from({length:60},()=>({actorId:'audit-fixture',action:'COMPANY_AUDIT_PAGE_FIXTURE'}))});
    const auditFirst=(await call('company-audit?action=COMPANY_AUDIT_PAGE_FIXTURE',200,owner.cookie)).data;
    assert.equal(auditFirst.rows.length,50);
    assert(auditFirst.next);
    const auditSecond=(await call('company-audit?action=COMPANY_AUDIT_PAGE_FIXTURE&cursorAt='+encodeURIComponent(auditFirst.next.at)+'&cursorId='+encodeURIComponent(auditFirst.next.id),200,owner.cookie)).data;
    assert.equal(auditSecond.rows.length,10);
    assert.equal(new Set([...auditFirst.rows,...auditSecond.rows].map(row=>row.id)).size,60);
    const chained=await durable.companyAuditEvent.findFirstOrThrow({where:{action:'COMPANY_AUDIT_PAGE_FIXTURE'}});
    assert.match(chained.hash,/^[0-9a-f]{64}$/);
    assert(chained.ordinal>0n);
    await assert.rejects(durable.companyAuditEvent.update({where:{id:chained.id},data:{action:'TAMPERED'}}));
    await assert.rejects(durable.companyAuditEvent.delete({where:{id:chained.id}}));
    assert((await verifyAuditChain(durable))>60);
    assert.equal((await runAuditIntegrity(durable)).status,'PASSED');
    const companyHead=await durable.auditChainHead.findUniqueOrThrow({where:{scope:'#COMPANY'}});
    await durable.auditChainHead.update({where:{scope:'#COMPANY'},data:{lastHash:'0'.repeat(64)}});
    const integrityTestDate=new Date('2034-06-07T12:00:00.000Z');
    try {
      await assert.rejects(verifyAuditChain(durable),/Audit chain head mismatch/);
      assert.equal((await runAuditIntegrity(durable,true,integrityTestDate)).status,'FAILED');
    } finally { await durable.auditChainHead.update({where:{scope:'#COMPANY'},data:{lastHash:companyHead.lastHash}}); }
    assert.equal((await runAuditIntegrity(durable,true,integrityTestDate)).status,'PASSED');
    assert.equal(await runAuditIntegrity(durable,true,integrityTestDate),null,'a successful daily integrity run must not repeat');
    const staleRunDate=new Date('2034-06-08T12:00:00.000Z');
    const staleDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(staleRunDate);
    await durable.auditIntegrityRun.create({data:{id:'nightly-'+staleDay,status:'RUNNING',startedAt:new Date(Date.now()-7*60*60*1000)}});
    assert.equal((await runAuditIntegrity(durable,true,staleRunDate)).status,'PASSED','stale interrupted integrity run must be reclaimed');
    assert.equal(await runAuditIntegrity(durable,true,staleRunDate),null,'a successful daily integrity run must not repeat');
    console.log('Daily audit retry, stale-run recovery, success deduplication and tamper alert passed');
    const smoke=spawnSync(process.execPath,['tests/smoke.mjs'],{cwd:resolve('.'),env:{...env,SMOKE_URL:origin+'/',TEST_SESSION_demo:admin,TEST_SESSION_apex:other,TEST_SESSION_platform:owner.cookie},encoding:'utf8',windowsHide:true});
    if(smoke.status!==0) throw new Error('Workspace smoke failed ('+(smoke.error?.code||smoke.status)+'): '+(smoke.stderr||smoke.stdout||'no diagnostic').slice(-1500));
    await call('dashboard',401);
    assert.equal((await call('sms',200,admin)).data.mode,'development');
    await call('sms',400,admin,{mode:'live',vendor:'MSG91',key:random()});
    const bind=await call('bind',200,other,{mobile:'9876543210',password:env.DEMO_PASSWORD});
    assert.equal(bind.data.mockCode,'123456');
    await call('confirm',200,other,{ticket:bind.data.ticket,code:'123456'});
    const credentials={academy:'apex',email:'admin@apex.test',password:env.DEMO_PASSWORD};
    const first=(await call('login',200,null,credentials)).data;
    assert.equal(first.canRemember,false);
    const trusted=await call('mfa',200,null,{ticket:first.ticket,code:first.mockCode,remember:true});
    assert(!trusted.browser);
    await call('session',200,trusted.cookie);
    await call('login',401,null,{...credentials,password:'incorrect'});
    const remembered=await call('login',200,null,credentials);
    assert(remembered.data.ticket);
    const grants=(await call('devices',200,other)).data.devices.filter(d=>d.role.startsWith('TRUST_'));
    assert.equal(grants.length,0);
    const oldTicket=(await call('login',200,null,{academy:'apex',email:'admin@apex.test',password:env.DEMO_PASSWORD})).data.ticket;
    const smsKey=random();
    await call('sms',200,other,{mode:'live',vendor:'2Factor',key:smsKey});
    const saved=(await call('sms',200,other)).data;
    assert(!JSON.stringify(saved).includes(smsKey));
    assert.equal(saved.vendor,'2Factor');
    assert.equal((await call('sms',200,admin)).data.mode,'development');
    await call('sms/test',400,other,{mobile:'9876543210',confirm:false});
    await call('sms',400,other,{mode:'development'});
    await call('mfa',401,null,{ticket:oldTicket,code:'123456'});
    await call('sms',200,other,{mode:'off'});
    await call('sms/test',503,other,{mobile:'9876543210',confirm:true});
    const otherStats=(await call('dashboard',200,other)).data;
    assert.equal(otherStats.days.length,90);
    assert.equal(otherStats.days.reduce((n,d)=>n+d.checkins,0),1);
    assert.equal(otherStats.days.reduce((n,d)=>n+d.results,0),2);
    assert.equal(otherStats.programs[0].count,1);
    assert.equal(otherStats.materials,1);
    const before=(await call('workspace',200,other)).data;
    const batch={name:'Isolation test',program:'Fixture'};
    await call('batches',403,admin,batch,'');
    await call('batches',403,admin,batch,'https://example.invalid');
    await call('batches',400,admin,{...batch,tenantId:'foreign'});
    const pass=random(),guardianPass=random();
    const student={name:'Fixture',email:'fixture@example.test',mobile:'9876543210',guardianName:'Fixture guardian',
      guardianEmail:'guardian@example.test',guardianMobile:'9876543211',batchId:before.batches[0].id};
    await call('students',400,admin,student);
    const created=(await call('batches',201,admin,batch)).data;
    await call('batches',409,admin,batch);
    const year={kind:'year',name:'Current fixture',startsOn:'2020-01-01',endsOn:'2099-12-31'};
    const subject={kind:'subject',name:'Physics'};
    const program={kind:'program',name:'JEE Advanced'};
    await call('academics',401);
    await call('academics',403,owner.cookie);
    await call('academics',400,admin,{...year,endsOn:year.startsOn});
    await call('academics',400,admin,{...year,endsOn:'2027-02-30'});
    await call('academics',400,admin,{...program,tenantId:'foreign'});
    for(const item of [program,year,subject]){
      await call('academics',201,admin,item);
      await call('academics',409,admin,item);
      await call('academics',201,other,item);
    }
    const academics=(await call('academics',200,admin)).data;
    const foreign=(await call('academics',200,other)).data;
    const programId=academics.programs.find(p=>p.name===program.name).id;
    const details={yearLabel:'2027-28',examType:'JEE',level:'11TH',startsOn:'2027-01-01',endsOn:'2027-12-31'};
    const setDetails=(cookie,id,body)=>fetch(origin+'/academics/programs/'+id+'/details',{
      method:'PATCH',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body),
    });
    assert.equal(academics.programs.find(p=>p.id===programId).yearLabel,null);
    assert.equal((await setDetails(other,programId,details)).status,400);
    assert.equal((await setDetails(owner.cookie,programId,details)).status,403);
    assert.equal((await setDetails(admin,programId,{...details,endsOn:'2026-12-31'})).status,400);
    assert.equal((await setDetails(admin,programId,details)).status,200);
    assert.equal((await call('academics',200,admin)).data.programs.find(p=>p.id===programId).yearLabel,'2027-28');
    assert.equal((await call('academics',200,other)).data.programs.find(p=>p.name===program.name).yearLabel,null);
    const setFee=(cookie,id,amount)=>fetch(origin+'/academics/programs/'+id+'/fee',{
      method:'PATCH',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({amount}),
    });
    assert.equal((await setFee(other,programId,'1000.25')).status,400);
    assert.equal((await setFee(owner.cookie,programId,'1000.25')).status,403);
    assert.equal((await setFee(admin,programId,'0')).status,400);
    assert.equal((await setFee(admin,programId,'1000.25')).status,200);
    assert.equal((await call('academics',200,admin)).data.programs.find(p=>p.id===programId).standardFeePaise,100025);
    assert.equal((await call('academics',200,other)).data.programs.find(p=>p.name===program.name).standardFeePaise,null);
    const setAdmissionPayment=(cookie,id,amount,registrationAmount)=>fetch(origin+'/academics/programs/'+id+'/fee',{
      method:'PATCH',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({amount,registrationAmount}),
    });
    assert.equal(academics.programs.find(p=>p.id===programId).registrationFeePaise,null);
    assert.equal((await setAdmissionPayment(other,programId,'1000.25','200.00')).status,400);
    assert.equal((await setAdmissionPayment(owner.cookie,programId,'1000.25','200.00')).status,403);
    assert.equal((await setAdmissionPayment(admin,programId,'1000.25','1000.26')).status,400);
    assert.equal((await setAdmissionPayment(admin,programId,'1000.25','200.00')).status,200);
    assert.equal((await call('academics',200,admin)).data.programs.find(p=>p.id===programId).registrationFeePaise,20000);
    assert.equal((await call('academics',200,other)).data.programs.find(p=>p.name===program.name).registrationFeePaise,null);
    assert.equal((await setFee(admin,programId,'100.00')).status,400);
    const templateRows=[{due:'2027-02-01',percent:'50.00'},{due:'2027-03-01',percent:'50.00'}];
    const setTemplate=(cookie,id,rows)=>fetch(origin+'/academics/programs/'+id+'/installments',{
      method:'PATCH',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({rows}),
    });
    assert.equal((await setTemplate(other,programId,templateRows)).status,400);
    assert.equal((await setTemplate(owner.cookie,programId,templateRows)).status,403);
    assert.equal((await setTemplate(admin,programId,[{...templateRows[0],percent:'40.00'},templateRows[1]])).status,400);
    assert.equal((await setTemplate(admin,programId,[templateRows[0],{...templateRows[1],due:templateRows[0].due}])).status,400);
    assert.equal((await setTemplate(admin,programId,templateRows)).status,200);
    assert.deepEqual((await call('academics',200,admin)).data.programs.find(p=>p.id===programId).installmentTemplate,
      [{due:'2027-02-01',shareBps:5000},{due:'2027-03-01',shareBps:5000}]);
    assert.equal((await call('academics',200,other)).data.programs.find(p=>p.name===program.name).installmentTemplate,null);
    assert(academics.programs.find(p=>p.name==='Fixture'&&p._count.batches===1));
    const assignment={kind:'assignment',yearId:academics.years[0].id,batchId:created.id,subjectId:academics.subjects[0].id};
    for(const key of ['year','batch','subject']){
      const field=key==='batch'?'batches':key+'s';
      await call('academics',400,admin,{...assignment,[key+'Id']:foreign[field][0].id});
    }
    await call('academics',201,admin,assignment);
    await call('academics',409,admin,assignment);
    assert.equal((await call('academics',200,admin)).data.assignments.length,1);
    assert.equal((await call('academics',200,other)).data.assignments.length,0);
    console.log('Year, program, subject and batch assignment isolation passed');
    student.batchId=created.id;
    const changeBatch=(cookie,id,method,body)=>fetch(origin+'/batches/'+id,{
      method,headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:body&&JSON.stringify(body),
    });
    const renamed={name:'Renamed fixture batch',program:batch.program};
    assert.equal((await changeBatch(other,created.id,'PATCH',{...renamed,previous:batch})).status,404);
    assert.equal((await changeBatch(admin,created.id,'PATCH',{...renamed,previous:batch})).status,200);
    assert.equal((await changeBatch(admin,created.id,'PATCH',{...renamed,previous:batch})).status,409);
    assert.equal((await changeBatch(admin,created.id,'PATCH',{...batch,previous:renamed})).status,200);
    assert.equal((await changeBatch(admin,created.id,'DELETE')).status,409);
    assert(!(await call('batches/manage',200,other)).data.some(row=>row.id===created.id));
    assert((await call('batches/manage',200,admin)).data.some(row=>row.id===created.id&&row.linked));
    await call('students',400,admin,{...student,enrollment:'MANUAL'});
    const result=(await call('students',201,admin,student)).data;
    assert.equal(result.enrollment,'000002');
    assert.equal(result.guardianId,'P-000002');
    const byId=async(academy,identifier,password,expected=200)=>call('login',expected,null,{academy,identifier,password});
    await byId('demo',result.enrollment,pass,401);
    async function verify(identifier,mobile,password,kind='activate'){
      const {data:{ticket,mockCode}}=await call('otp',200,null,{academy:'demo',identifier,mobile,kind});
      await call('confirm',401,null,{ticket,code:'000000',password});
      await call('confirm',200,null,{ticket,code:mockCode,password});
      await call('confirm',401,null,{ticket,code:mockCode,password});
    }
    const teacherInput={name:'Science teacher',email:'science@demo.test',mobile:'9876532101'};
    await call('faculty',401);
    await call('faculty',403,owner.cookie);
    await call('faculty',400,admin,{...teacherInput,tenantId:'bad'});
    const teacher=(await call('faculty',201,admin,teacherInput)).data;
    assert.equal(teacher.code,'DEMO-FID-0002');
    await call('faculty',409,admin,teacherInput);
    await byId('demo',teacher.code,pass,401);
    await verify(teacher.code,teacherInput.mobile,pass);
    const teacherSession=(await byId('demo',teacher.code,pass)).cookie;
    assert.equal((await call('faculty',200,teacherSession)).data.length,1);
    assert.equal((await call('faculty',200,teacherSession)).data[0].verified,true);
    assert(!(await call('faculty',200,other)).data.some(t=>t.id===teacher.id));
    await call('faculty',403,teacherSession,teacherInput);
    const teachingPath='faculty/'+teacher.id+'/assignments';
    const teach={action:'assign',yearId:assignment.yearId,batchId:created.id,subjectId:assignment.subjectId};
    await call(teachingPath,404,other,teach);
    await call(teachingPath,403,teacherSession,teach);
    await call(teachingPath,400,admin,{...teach,subjectId:foreign.subjects[0].id});
    const roster=async()=> (await call('students',200,teacherSession)).data.map(r=>r.id);
    assert.deepEqual(await roster(),[]);
    const outside=(await call('academics',201,admin,{...year,name:'Past',startsOn:'2000-01-01',endsOn:'2000-12-31'})).data;
    await call('academics',201,admin,{...assignment,yearId:outside.id});
    await call(teachingPath,201,admin,{...teach,yearId:outside.id});
    assert.deepEqual(await roster(),[]);
    const upcomingYear=(await call('academics',201,admin,{...year,name:'Future assignment fixture',startsOn:'2190-01-01',endsOn:'2190-12-31'})).data;
    await call('academics',201,admin,{...assignment,yearId:upcomingYear.id});
    await call(teachingPath,201,admin,{...teach,yearId:upcomingYear.id});
    assert(!(await call('papers',200,teacherSession)).data.batches.some(batch=>batch.id===created.id));
    const link=(await call(teachingPath,201,admin,teach)).data;
    const syllabusTarget={yearId:teach.yearId,batchId:teach.batchId,subjectId:teach.subjectId};
    const syllabusPath='syllabus/topics?'+new URLSearchParams(syllabusTarget);
    const topicInput={...syllabusTarget,action:'add',titles:['Units and dimensions','Kinematics']};
    await call('syllabus',403,teacherSession,{...topicInput,yearId:outside.id});
    const futureSyllabus={...syllabusTarget,yearId:upcomingYear.id};
    await call('syllabus',201,teacherSession,{...futureSyllabus,action:'add',titles:['Future topic']});
    const futureTopics=(await call('syllabus/topics?'+new URLSearchParams(futureSyllabus),200,teacherSession)).data;
    assert.equal(futureTopics.canPlan,true);
    assert.equal(futureTopics.canEdit,false);
    await call('syllabus',403,teacherSession,{...futureSyllabus,action:'complete',topicId:futureTopics.topics[0].id,version:0,completed:true});
    await call('syllabus',201,teacherSession,topicInput);
    await call('syllabus',404,other,topicInput);
    await call('syllabus',409,admin,topicInput);
    const syllabus=(await call(syllabusPath,200,teacherSession)).data;
    const topic=syllabus.topics[0];
    await call(syllabusPath,404,other);
    const markTopic={...syllabusTarget,action:'complete',topicId:topic.id,version:topic.version,completed:true};
    await call('syllabus',201,teacherSession,markTopic);
    await call('syllabus',409,teacherSession,markTopic);
    assert.equal((await call('syllabus',200,admin)).data.find(row=>row.subjectId===teach.subjectId&&row.yearId===teach.yearId&&row.batchId===teach.batchId).completed,1);
    await call('syllabus',409,admin,{...syllabusTarget,action:'remove',topicId:topic.id,version:1,confirmed:true});
    const unused=syllabus.topics[1];
    await call('syllabus',201,teacherSession,{...syllabusTarget,action:'rename',topicId:unused.id,version:0,title:'Mechanics'});
    await call('syllabus',409,admin,{...syllabusTarget,action:'rename',topicId:unused.id,version:0,title:'Mechanics'});
    await call('syllabus',201,teacherSession,{...syllabusTarget,action:'add',titles:['Unused topic']});
    const freshTopic=(await call(syllabusPath,200,admin)).data.topics.find(t=>t.title==='Unused topic');
    await call('syllabus',201,teacherSession,{...syllabusTarget,action:'remove',topicId:freshTopic.id,version:0,confirmed:true});
    const assignedWithoutPapers=(await call('papers',200,teacherSession)).data;
    assert(assignedWithoutPapers.batches.some(batch=>batch.id===created.id));
    assert.deepEqual(assignedWithoutPapers.papers,[]);

    await call(teachingPath,409,admin,teach);
    assert.deepEqual(await roster(),[result.id]);
    assert.equal((await call('workspace',200,teacherSession)).data.batches[0].id,created.id);
    const firstDate='2090-03-06',following='2090-03-13';
    const lesson={action:'schedule',assignmentId:link.id,firstDate,lastDate:'2090-03-27',startTime:'09:00',endTime:'10:00'};
    const week=(cookie,date=firstDate)=>call('timetable?date='+date,200,cookie).then(r=>r.data);
    await call('timetable',403,owner.cookie);
    await call('timetable',403,teacherSession,lesson);
    await call('timetable',404,other,lesson);
    await call('timetable',400,admin,{...lesson,endTime:'08:30'});
    await call('timetable',400,admin,{...lesson,lastDate:'2100-01-01'});
    const scheduled=(await call('timetable',201,admin,lesson)).data;
    await call('timetable',409,admin,{...lesson,firstDate:following,startTime:'09:30'});
    const future=async()=> (await week(teacherSession,'2089-12-01')).upcoming.find(l=>l.id===scheduled.id);
    assert.equal((await future()).date,firstDate);
    assert.equal((await week(other)).upcoming.length,0);
    await call('timetable',201,admin,{action:'holiday',date:firstDate,name:'Closure'});
    assert.equal((await future()).date,following);
    await call('timetable',201,admin,{action:'reopen',date:firstDate,confirmed:true});
    const parallelBatch=academics.batches.find(b=>b.id!==created.id);
    await call('academics',201,admin,{...assignment,batchId:parallelBatch.id});
    const parallelLink=(await call(teachingPath,201,admin,{...teach,batchId:parallelBatch.id})).data;
    const preview=(cookie,expected,changes={})=>{
      const { action, ...fields } = {...lesson,...changes};
      return call('timetable/preview?'+new URLSearchParams(fields),expected,cookie);
    };
    await preview(teacherSession,403);
    await preview(other,404);
    const available=(await preview(admin,200,{lastDate:firstDate,startTime:'10:00',endTime:'10:30'})).data;
    assert.deepEqual(available.conflicts,[]);
    assert.deepEqual(available.suggestions,[]);
    const blockedPreview=(await preview(admin,200,{assignmentId:parallelLink.id,firstDate:following})).data;
    assert.deepEqual(blockedPreview.suggestions,[
      {startTime:'08:00',endTime:'09:00'},
      {startTime:'10:00',endTime:'11:00'},
    ]);
    const blocked=blockedPreview.conflicts[0];
    assert.equal(blocked.reason,'Teacher');
    assert.equal(blocked.date,following);
    assert.equal(blocked.batch,created.name);
    assert.equal(blocked.teacher,teacherInput.name);
    assert.equal(blocked.subject,subject.name);
    assert.equal(blocked.start,'09:00');
    assert.equal(blocked.end,'10:00');
    const combinedConflict=(await preview(admin,200)).data.conflicts[0];
    assert.equal(combinedConflict.reason,'Teacher and batch');
    const teacherClash=await call('timetable',409,admin,{...lesson,assignmentId:parallelLink.id});
    assert.match(teacherClash.data.message,/Teacher/);
    await call(teachingPath,201,admin,{action:'remove',assignmentId:parallelLink.id,confirmed:true});
    await call('timetable',201,admin,{...lesson,lastDate:firstDate,startTime:'10:00',endTime:'10:30'});
    const seriesPreview=(await preview(admin,200)).data;
    assert.deepEqual(seriesPreview.suggestions,[
      {startTime:'08:00',endTime:'09:00'},
      {startTime:'10:30',endTime:'11:30'},
    ]);
    for (const slot of seriesPreview.suggestions)
      assert.deepEqual((await preview(admin,200,slot)).data.conflicts,[]);
    assert.equal((await week(teacherSession)).lessons.length,2);
    assert.equal((await week(other)).lessons.length,0);
    const occurrence={action:'cancel',date:following,lessonId:scheduled.id,confirmed:true};
    await call('timetable',404,other,occurrence);
    await call('timetable',201,admin,occurrence);
    assert.equal((await week(teacherSession,following)).lessons[0].cancelled,true);
    assert.equal((await week(teacherSession)).lessons[0].cancelled,false);
    await call('timetable',201,admin,{...occurrence,action:'restore'});
    await call('timetable',201,admin,{action:'holiday',date:following,name:'Academy closed'});
    assert.equal((await week(teacherSession,following)).holidays.length,1);
    assert.equal((await week(other,following)).holidays.length,0);
    await call('timetable',201,admin,{action:'reopen',date:following,confirmed:true});
    await call('timetable',201,admin,{...occurrence,action:'stop'});
    assert.equal((await week(teacherSession,following)).lessons.length,0);
    assert.deepEqual((await preview(admin,200,{firstDate:following})).data.conflicts,[]);

    // Backdate just this disposable fixture to exercise the class-start roster boundary.
    const {PrismaClient}=await import('@prisma/client');
    const isolated=new PrismaClient({datasourceUrl:database});
    await call('batches/manage',403,teacherSession);
    assert.equal((await changeBatch(teacherSession,created.id,'DELETE')).status,403);
    const emptyBatch=await isolated.batch.create({data:{tenantId:created.tenantId,name:'Empty batch for deletion',program:batch.program}});
    const standalonePaper=await isolated.paper.create({data:{tenantId:created.tenantId,batchId:emptyBatch.id,author:'fixture',
       title:'Existing paper',series:'',starts:new Date(),ends:new Date(Date.now()+1000),minutes:1,questions:[]}});
    assert.equal((await changeBatch(admin,emptyBatch.id,'DELETE')).status,409);
    await isolated.paper.delete({where:{id:standalonePaper.id}});
    assert.equal((await changeBatch(admin,emptyBatch.id,'DELETE')).status,200);
    assert.equal((await changeBatch(admin,emptyBatch.id,'DELETE')).status,404);

    const dayIST=new Date(Date.now()+330*60000).toISOString().slice(0,10);
    const daily=async cookie=>(await call('class-attendance?date='+dayIST,200,cookie)).data.classes;
    const period=(await call('timetable',201,admin,{...lesson,firstDate:dayIST,lastDate:dayIST,startTime:'00:00',endTime:'00:30'})).data;
    const readPeriod=async cookie=>(await daily(cookie)).find(s=>s.id===period.id);
    assert.equal((await readPeriod(teacherSession)).rows.length,0);
    try{await isolated.enrollmentPeriod.updateMany({where:{studentId:result.id},data:{started:new Date(Date.now()-86400000)}})}finally{await isolated.$disconnect()}
    assert.equal((await readPeriod(teacherSession)).rows[0].status,'PENDING');
    // A transfer takes effect at its timestamp, including on the same day.
    const begin=new Date(dayIST+'T00:00:00+05:30');
    try{
      const fixture={studentId:result.id,batchId:created.id};
      await isolated.enrollmentPeriod.updateMany({where:fixture,data:{ended:begin}});
      assert.equal((await readPeriod(teacherSession)).rows.length,0);
      await isolated.enrollmentPeriod.updateMany({where:fixture,data:{ended:new Date(begin.getTime()+1000)}});
      assert.equal((await readPeriod(teacherSession)).rows.length,1);
      await isolated.enrollmentPeriod.updateMany({where:fixture,data:{ended:null}});
    }finally{await isolated.$disconnect()}
    await call('class-attendance?date='+dayIST+'&lessonId='+period.id,404,other);
    const batchMark={lessonId:period.id,date:dayIST,rows:[{id:result.id,version:0,status:'ABSENT',source:'FILE'}]};
    await call('class-attendance',404,other,batchMark);
    await call('class-attendance',403,teacherSession,{...batchMark,rows:[...batchMark.rows,{...batchMark.rows[0],id:'outside'}]});
    await call('class-attendance',201,teacherSession,batchMark);
    await call('class-attendance',409,admin,batchMark);
    const fix={...batchMark,rows:[{id:result.id,version:1,status:'PRESENT',source:'MANUAL'}]};
    await call('class-attendance',400,admin,fix);
    await call('class-attendance',201,admin,{...fix,reason:'Checked register'});
    assert.equal((await readPeriod(admin)).rows[0].history.length,2);
    await call('timetable',409,admin,{action:'holiday',date:dayIST,name:'Closed'});
    await call('timetable',409,admin,{...lesson,action:'reschedule',lessonId:period.id,fromDate:dayIST});
    const demoOrg=(await call('workspace',200,owner.cookie)).data.tenants.find(t=>t.slug==='demo');
    const enable={id:demoOrg.id,school:false,examsEnabled:true,testsEnabled:true,gift:3};
    await call('papers/settings',403,admin,enable);
    await call('papers/settings',201,owner.cookie,enable);
    await call('papers/settings',409,owner.cookie,enable);
    const paperInput={title:'Physics',batchId:created.id,series:'',starts:new Date(Date.now()-60000).toISOString(),ends:new Date(Date.now()+600000).toISOString(),minutes:10,
      questions:[{type:'Single',prompt:'One plus one',subject:'Mathematics',topic:'Arithmetic',options:['1','2'],key:['2'],marks:4,penalty:1}]};
    await call('papers/bank',403,admin);
    await call('papers/bank',400,teacherSession,{...paperInput.questions[0],key:['invalid']});
    const savedQuestion=(await call('papers/bank',201,teacherSession,paperInput.questions[0])).data;
    assert.deepEqual((await call('papers/bank?search=plus',200,teacherSession)).data,[{id:savedQuestion.id,question:paperInput.questions[0]}]);
    assert.deepEqual((await call('papers/bank?search=unmatched',200,teacherSession)).data,[]);
    await call('papers/schedule',403,admin,paperInput);
    const testPaper=(await call('papers/schedule',201,teacherSession,paperInput)).data;
    const futurePaper={...paperInput,title:'Physics revised',starts:new Date(Date.now()+10*60000).toISOString(),ends:new Date(Date.now()+30*60000).toISOString()};
    const revise=(cookie,body)=>fetch(origin+'/papers/'+testPaper.id,{method:'PATCH',body:JSON.stringify(body),headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'}});
    assert.equal((await revise(admin,futurePaper)).status,403);
    assert.equal((await revise(teacherSession,futurePaper)).status,409);
    await isolated.paper.update({where:{id:testPaper.id},data:{starts:new Date(futurePaper.starts),ends:new Date(futurePaper.ends)}});
    assert.equal((await revise(teacherSession,{...futurePaper,batchId:'different-group'})).status,409);
    assert.equal((await revise(teacherSession,{...futurePaper,starts:new Date(Date.now()+4*60000).toISOString()})).status,409);
    assert.equal((await revise(teacherSession,futurePaper)).status,200);
    assert.equal((await isolated.paper.findUniqueOrThrow({where:{id:testPaper.id}})).title,futurePaper.title);
    assert.equal(await isolated.paperSeat.count({where:{paperId:testPaper.id}}),1);
    await isolated.paper.update({where:{id:testPaper.id},data:{starts:new Date(paperInput.starts),ends:new Date(paperInput.ends)}});
    const examPaper=(await call('papers/schedule',201,teacherSession,{...paperInput,series:'Term'})).data;
    const secondPaper=(await call('papers/schedule',201,teacherSession,{...paperInput,title:'Chemistry',series:'Term'})).data;
    await call('papers/schedule',409,teacherSession,{...paperInput,title:'Fourth'});
    assert.equal((await call('papers',200,other)).data.papers.length,0);
    for(const [examsEnabled,testsEnabled] of [[true,false],[false,true],[false,false],[true,true]]){
      await call('papers/settings',201,owner.cookie,{id:demoOrg.id,school:false,examsEnabled,testsEnabled});
      const visible=(await call('papers',200,admin)).data.papers;
      assert.equal(visible.length,2*Number(examsEnabled)+Number(testsEnabled));
      assert.equal(visible.some(p=>p.id===testPaper.id),testsEnabled);
      assert.equal(visible.some(p=>p.id===examPaper.id),examsEnabled);
      if(!testsEnabled)await call('papers/schedule',403,teacherSession,paperInput);
      if(!examsEnabled)await call('papers/release',403,admin,{id:examPaper.id});
    }
    const revoke={action:'remove',assignmentId:link.id,confirmed:true};
    await call(teachingPath,400,admin,{...revoke,confirmed:false});
    await call(teachingPath,201,admin,revoke);
    await call(syllabusPath,404,teacherSession);
    await call('syllabus',404,teacherSession,{...topicInput,titles:['Revoked teacher topic']});
    await call('syllabus',404,teacherSession,{...markTopic,version:1,completed:false});
    assert.deepEqual(await roster(),[]);
    assert(!(await call('papers',200,teacherSession)).data.batches.some(batch=>batch.id===created.id));
    await call('students/'+result.id,404,teacherSession);
    assert.equal((await call('workspace',200,teacherSession)).data.counts.students,0);
    const replacement=(await call('faculty',201,admin,{...teacherInput,email:'new-teacher@demo.test',mobile:'9865412233'})).data;
    assert.equal(replacement.code,'DEMO-FID-0003');
    await call('papers/bank',403,await login('demo','student'));
    const deleteQuestion=await fetch(origin+'/papers/bank/'+savedQuestion.id,{method:'DELETE',headers:{Origin:origin,Cookie:teacherSession}});
    assert.equal(deleteQuestion.status,200);
    assert.deepEqual((await call('papers/bank',200,teacherSession)).data,[]);

    assert.equal((await week(teacherSession)).lessons.length,0);
    const nextLink=(await call('faculty/'+replacement.id+'/assignments',201,admin,teach)).data;
    const newLesson={...lesson,assignmentId:nextLink.id};
    const races=await Promise.all([1,2].map(()=>fetch(origin+'/timetable',{method:'POST',body:JSON.stringify(newLesson),headers:{Origin:origin,Cookie:admin,'Content-Type':'application/json'}})));
    assert.deepEqual(races.map(r=>r.status).sort(),[201,409]);
    assert.equal((await week(teacherSession)).lessons.length,0);
    const againLink=(await call(teachingPath,201,admin,teach)).data;
    const conflict=await call('timetable',409,admin,{...lesson,assignmentId:againLink.id});
    assert.match(conflict.data.message,/Batch/);
    await call(teachingPath,201,admin,{...revoke,assignmentId:againLink.id});
    console.log('Faculty IDs, activation, year limits, reassignment and immediate roster revocation passed');
    await verify(result.enrollment,student.mobile,pass);
    await verify(result.guardianId,student.guardianMobile,guardianPass);
    const signedIn=await byId('demo',student.mobile,pass);
    const familyLogin=await byId('demo',result.guardianId,guardianPass);
    await call('syllabus',403,signedIn.cookie);
    await call('syllabus',403,familyLogin.cookie);
    assert.equal((await week(signedIn.cookie)).lessons[0].subject,'Physics');
    const timetableAlerts=async cookie=>(await call('timetable/notices',200,cookie)).data;
    await call('timetable/notices',403,teacherSession);
    const newClass={...newLesson,firstDate:'2090-04-03',lastDate:'2090-04-24',startTime:'14:00',endTime:'15:00'};
    const originalClass=(await call('timetable',201,admin,newClass)).data;
    const scheduleNotice=(await timetableAlerts(signedIn.cookie)).find(n=>n.startTime==='14:00');
    assert.equal(scheduleNotice.kind,'scheduled');
    assert(!(await timetableAlerts(await login('demo','student'))).some(n=>n.id===scheduleNotice.id));
    const parentNotice=(await timetableAlerts(familyLogin.cookie)).find(n=>n.startTime==='14:00');
    assert.equal(parentNotice.childId,result.id);
    await call('timetable/notices/read',201,signedIn.cookie,{ids:[scheduleNotice.id,scheduleNotice.id]});
    assert((await timetableAlerts(signedIn.cookie)).find(n=>n.id===scheduleNotice.id).read);
    assert(!(await timetableAlerts(familyLogin.cookie)).find(n=>n.id===parentNotice.id).read);
    const reschedule={...newClass,action:'reschedule',lessonId:originalClass.id,fromDate:'2090-04-10',
      firstDate:'2090-04-09',startTime:'13:00',endTime:'14:00'};
    const {action:rescheduleAction,...rescheduleQuery}=reschedule;
    await call('timetable',403,teacherSession,reschedule);
    await call('timetable',404,other,reschedule);
    assert.deepEqual((await call('timetable/preview?'+new URLSearchParams(rescheduleQuery),200,admin)).data.conflicts,[]);
    const revised=(await call('timetable',201,admin,reschedule)).data;
    assert((await week(admin,newClass.firstDate)).lessons.some(l=>l.id===originalClass.id));
    assert(!(await week(admin,reschedule.fromDate)).lessons.some(l=>l.id===originalClass.id));
    assert((await week(admin,reschedule.firstDate)).lessons.some(l=>l.id===revised.id&&l.start==='13:00'));
    await call('timetable',404,admin,reschedule);
    for(const cookie of [signedIn.cookie,familyLogin.cookie]){
      const updates=(await timetableAlerts(cookie)).filter(n=>n.kind==='updated'&&n.startTime==='13:00');
      assert.equal(updates.length,1);
      assert.equal(updates[0].date,reschedule.firstDate);
    }
    const untouched=(await call('timetable',201,admin,{...reschedule,lessonId:revised.id,fromDate:reschedule.firstDate})).data;
    assert.equal(untouched.changed,false);
    console.log('Timetable reschedule, historical sessions, notices and read scopes passed');
    assert.equal((await week(await login('demo','student'))).lessons.length,0);
    const alerts=async cookie=>(await call('exam-notices',200,cookie)).data;
    await call('exam-notices',403,admin);
    const pendingAlerts=await alerts(signedIn.cookie);
    assert.equal(pendingAlerts.length,3);
    assert(pendingAlerts.every(n=>!n.read&&n.kind==='schedule'));
    await call('exam-notices/read',201,signedIn.cookie,{ids:pendingAlerts.map(n=>n.id)});
    assert((await alerts(signedIn.cookie)).every(n=>n.read));
    assert((await alerts(familyLogin.cookie)).every(n=>!n.read));
    const attempt={id:testPaper.id,action:'start'};
    await call('papers/attempt',403,familyLogin.cookie,attempt);
    const started=(await call('papers/attempt',201,signedIn.cookie,attempt)).data;
    assert(!('key' in started.questions[0])&&!('subject' in started.questions[0])&&!('topic' in started.questions[0]));
    const reviewPath='papers/'+testPaper.id+'/submissions/'+result.id;
    await call(reviewPath,404,admin);
    await call(reviewPath,404,signedIn.cookie);
    await call(reviewPath,403,familyLogin.cookie);
    const submit={...attempt,action:'submit',answers:[['2']]};
    await call('papers/attempt',201,signedIn.cookie,submit);
    await call('papers/attempt',201,signedIn.cookie,submit);
    await call(reviewPath,403,signedIn.cookie);
    await call(reviewPath,404,other);
    for(const cookie of [signedIn.cookie,familyLogin.cookie]){
      const visible=(await call('papers',200,cookie)).data.papers.find(p=>p.id===testPaper.id);
      assert.equal(visible.seats[0].score,null);
      assert(!((await call('papers/results',200,cookie)).data.papers.some(p=>p.id===testPaper.id)));
      assert(!(await alerts(cookie)).some(n=>n.paperId===testPaper.id&&n.kind==='result'));
    }

    await isolated.paper.update({where:{id:testPaper.id},data:{ends:new Date(Date.now()-1000)}});
    const ownReview=(await call(reviewPath,200,signedIn.cookie)).data;
    assert.deepEqual(ownReview.questions[0].key,['2']);
    assert.deepEqual(ownReview.questions[0].response,['2']);
    for(const cookie of [signedIn.cookie,familyLogin.cookie]){
      const result=(await call('papers/results',200,cookie)).data.papers.find(p=>p.id===testPaper.id);
      assert.equal(result.seats[0].score,4);
      assert.equal(result.questions,undefined);
      assert((await alerts(cookie)).some(n=>n.paperId===testPaper.id&&n.kind==='result'&&!n.read));
    }
    assert.equal(ownReview.questions[0].status,'Correct');
    await call('papers/'+testPaper.id+'/submissions/not-my-student',404,signedIn.cookie);
    await call(reviewPath,404,teacherSession);
    const reviewAssignment=(await call(teachingPath,201,admin,teach)).data;
    for(const cookie of [admin,teacherSession]){
      const {data}=await call(reviewPath,200,cookie);
      assert.equal(data.score,4);
      assert.deepEqual(data.questions[0].response,['2']);
      assert.equal(data.questions[0].status,'Correct');
      assert.equal(data.questions[0].points,4);
    }
    assert((await call('papers/results',200,teacherSession)).data.papers.some(p=>p.id===testPaper.id));
    await isolated.paper.update({where:{id:testPaper.id},data:{author:'another-author-fixture'}});
    assert(!((await call('papers/results',200,teacherSession)).data.papers.some(p=>p.id===testPaper.id)));
    await call(reviewPath,404,teacherSession);
    await isolated.paper.update({where:{id:testPaper.id},data:{author:(await isolated.user.findUniqueOrThrow({where:{email:teacherInput.email}})).id}});
    await call(teachingPath,201,admin,{...revoke,assignmentId:reviewAssignment.id});

    await call('papers/attempt',201,signedIn.cookie,{...attempt,id:examPaper.id});
    const camera={paperId:examPaper.id,studentId:result.id,action:'poll'};
    await call('papers/camera',403,familyLogin.cookie,camera);
    await call('papers/camera',403,teacherSession,camera);
    await call('papers/camera',403,other,camera);
    await call('papers/camera',201,signedIn.cookie,camera);
    await call('papers/attempt',201,signedIn.cookie,{...submit,action:'save',id:examPaper.id,answers:[['1']]});
    // PaperSeat intentionally stores the identity snapshot without a Student FK.
    // Use distinct synthetic IDs so this load fixture doesn't depend on demo roster size.
    const scaleSeats=Array.from({length:120},(_,index)=>({paperId:secondPaper.id,studentId:'scale-learner-'+String(index).padStart(3,'0')}));
    await isolated.paperSeat.createMany({data:scaleSeats,skipDuplicates:true});
    const scaleRoster=await isolated.paperSeat.findMany({where:{paperId:secondPaper.id},select:{studentId:true}});
    assert(scaleRoster.length>=100,'Expected 100 or more seated learners in the timed paper scale fixture.');
    const testStarted=Date.now();
    await isolated.paperSeat.updateMany({where:{paperId:secondPaper.id,studentId:{in:scaleSeats.map(row=>row.studentId)}},
      data:{deadline:new Date(Date.now()+60000),answers:[['2']]}});
    const expiredAnswers=await Promise.all(scaleSeats.map(row=>{
      const seat=isolated.paperSeat.findUnique({where:{paperId_studentId:{paperId:secondPaper.id,studentId:row.studentId}},select:{deadline:true,answers:true}});
      return seat;
    }));
    assert.equal(expiredAnswers.length,scaleSeats.length);
    assert(scaleRoster.length>=100);
    assert(Date.now()-testStarted<10000,'100 learner expiry fixture setup exceeded the timer bound.');
    // These synthetic load rows aren't real seats; keep later credit accounting
    // scoped to the actual roster after the persistence assertions finish.
    await isolated.paperSeat.deleteMany({where:{paperId:secondPaper.id,studentId:{in:scaleSeats.map(row=>row.studentId)}}});
    console.log('100+ learner timed paper roster and server deadline persistence passed');
    await isolated.paperSeat.updateMany({where:{paperId:examPaper.id},data:{deadline:new Date(Date.now()-1000)}});
    await call('papers/camera',403,signedIn.cookie,camera);
    for(let i=0;i<40;i++){
      if(await isolated.paperSeat.count({where:{paperId:examPaper.id,submitted:{not:null}}}))break;
      await wait(250);
    }
    assert.equal((await isolated.paperSeat.findFirstOrThrow({where:{paperId:examPaper.id}})).score,-1);
    const resultNoticePaperIds=new Set((await alerts(signedIn.cookie)).map(n=>n.paperId));
    assert.deepEqual(resultNoticePaperIds,new Set([testPaper.id,secondPaper.id]),'Unexpected assessment notice papers: '+JSON.stringify([...resultNoticePaperIds]));
    const displayed=(await call('papers',200,familyLogin.cookie)).data.papers;
    assert.equal(displayed.find(p=>p.id===testPaper.id).seats[0].score,4);
    assert.equal(displayed.find(p=>p.id===examPaper.id).seats[0].score,null);
    assert.equal((await call('papers',200,admin)).data.available,0);
    await call('papers/'+examPaper.id+'/key-corrections',409,admin,{revision:0,questionIndex:0,key:['1'],reason:'Attempt window still open'});
    await call('papers/release',409,admin,{id:examPaper.id});
    await isolated.paper.update({where:{id:examPaper.id},data:{ends:new Date(Date.now()-1000)}});
    await call('papers/release',409,admin,{id:examPaper.id});
    await isolated.paper.update({where:{id:secondPaper.id},data:{ends:new Date(Date.now()-1000)}});
    await isolated.$disconnect();
    const examReview='papers/'+examPaper.id+'/submissions/'+result.id;
    await call(examReview,403,signedIn.cookie);
    assert(!((await call('papers/results',200,signedIn.cookie)).data.papers.some(p=>p.id===examPaper.id)));
    const staffResults=(await call('papers/results',200,admin)).data.papers;
    assert(staffResults.find(p=>p.id===examPaper.id).seats[0].submitted);
    assert.equal(staffResults.find(p=>p.id===secondPaper.id).seats[0].submitted,null);
    assert.equal(staffResults.find(p=>p.id===secondPaper.id).seats[0].deadline,null);
    const unreleasedProgress=(await call('papers/progress',200,signedIn.cookie)).data;
    assert.deepEqual(unreleasedProgress.map(row=>row.id),[result.id]);
    assert.deepEqual(unreleasedProgress[0].recent.map(point=>point.id),[testPaper.id]);
    assert.deepEqual(unreleasedProgress[0].tests.map(point=>point.id),[testPaper.id]);
    assert.deepEqual(unreleasedProgress[0].exams,[]);
    for(const cookie of [signedIn.cookie,familyLogin.cookie,teacherSession]) await call('papers/rankings',403,cookie);
    await call('papers/progress',403,teacherSession);
    assert(!(await call('papers/rankings',200,other)).data.some(row=>row.id===result.id));
    assert.equal((await call('papers/release',201,admin,{id:examPaper.id})).data.count,2);
    const reviewedExamAnswer=(await call(examReview,200,signedIn.cookie)).data.questions[0];
    assert.equal(reviewedExamAnswer.status,'Incorrect');
    const examTopic=(await call('papers/progress',200,signedIn.cookie)).data[0].exams[0].subjects.find(row=>row.id===examPaper.id).topics[0];
    assert.deepEqual(examTopic,{subject:'Mathematics',topic:'Arithmetic',score:-1,maximum:4,correct:0,incorrect:1,unanswered:0});
    assert.equal(reviewedExamAnswer.points,-1);
    assert.deepEqual(reviewedExamAnswer.response,['1']);
    assert.deepEqual(reviewedExamAnswer.key,['2']);
    for(const cookie of [familyLogin.cookie,signedIn.cookie,admin]){
      const term=(await call('papers',200,cookie)).data.papers.filter(p=>p.series==='Term');
      assert.equal(term.length,2);
      assert(term.every(p=>p.released));
      assert.equal(term.find(p=>p.id===secondPaper.id).seats[0].score,null);
    }
    assert.equal((await call('papers/release',201,admin,{id:examPaper.id})).data.count,0);
    assert.equal((await call('papers',200,familyLogin.cookie)).data.papers.find(p=>p.id===examPaper.id).seats[0].score,-1);
    const notices=await alerts(familyLogin.cookie);
    assert.equal(notices.length,2);
    assert(notices.every(n=>n.kind==='result'&&!n.read));
    const correctionPath='papers/'+examPaper.id+'/key-corrections';
    const keyCorrection={revision:0,questionIndex:0,key:['1'],reason:'Verified against the original assessment.'};
    await call(correctionPath,403,signedIn.cookie,keyCorrection);
    await call(correctionPath,403,familyLogin.cookie);
    await call(correctionPath,404,other,keyCorrection);
    await call(correctionPath,404,teacherSession,keyCorrection);
    await call(correctionPath,400,admin,{...keyCorrection,key:['missing option']});
    await call(correctionPath,409,admin,{...keyCorrection,key:['2']});
    const newAssignmentForCorrection=(await call(teachingPath,201,admin,teach)).data;
    const correctionAttempts=await Promise.all([admin,teacherSession].map(Cookie=>fetch(origin+'/'+correctionPath,{
      method:'POST',headers:{Origin:origin,Cookie,'Content-Type':'application/json'},body:JSON.stringify(keyCorrection),
    })));
    assert.deepEqual(correctionAttempts.map(r=>r.status).sort(),[201,409]);
    const history=(await call(correctionPath,200,teacherSession)).data;
    assert.equal(history.length,1);
    assert.deepEqual(history[0].previousKey,['2']);
    assert.deepEqual(history[0].newKey,['1']);
    assert.equal(history[0].reason,keyCorrection.reason);
    assert.equal(history[0].changedCount,1);
    await call(correctionPath,403,signedIn.cookie);
    const updatedReview=(await call(examReview,200,signedIn.cookie)).data;
    assert.equal(updatedReview.score,4);
    assert.equal(updatedReview.questions[0].status,'Correct');
    const updatedForParent=(await call('papers',200,familyLogin.cookie)).data.papers.find(p=>p.id===examPaper.id);
    assert.equal(updatedForParent.seats[0].score,4);
    assert.equal(updatedForParent.questions,undefined);
    for(const cookie of [signedIn.cookie,familyLogin.cookie]){
      const progress=(await call('papers/progress',200,cookie)).data;
      assert.deepEqual(progress.map(row=>row.id),[result.id]);
      assert.equal(progress[0].score,8);
      assert.equal(progress[0].maximum,8);
      assert.equal(progress[0].attempted,2);
      assert(!('rank' in progress[0]));
      assert(progress[0].recent.every(point=>!('questions' in point)));
      assert.deepEqual(progress[0].tests.map(point=>point.id),[testPaper.id]);
      assert.equal(progress[0].exams.length,1);
      const combined=progress[0].exams[0];
      assert.equal(combined.title,'Term');
      assert.equal(combined.score,4);
      assert.equal(combined.maximum,8);
      assert.equal(combined.subjects.length,2);
      assert.deepEqual(combined.subjects.find(point=>point.id===examPaper.id).topics[0],{subject:'Mathematics',topic:'Arithmetic',score:4,maximum:4,correct:1,incorrect:0,unanswered:0});
      assert.deepEqual(combined.subjects.find(point=>point.absent).topics,[]);
      assert.equal(progress[0].tests[0].topics[0].topic,'Arithmetic');
      assert.equal(combined.subjects.find(point=>point.id===examPaper.id).score,4);
      assert.deepEqual(combined.subjects.filter(point=>point.absent).map(point=>[point.id,point.score,point.maximum]),[[secondPaper.id,0,4]]);
      assert(combined.subjects.every(point=>!('questions' in point)));
    }
    const leaderboard=(await call('papers/rankings',200,admin)).data;
    assert.equal(leaderboard.find(row=>row.id===result.id).rank,1);
    assert(leaderboard.some(row=>row.rank===null));
    assert(!('recent' in leaderboard[0])&&!('tests' in leaderboard[0])&&!('exams' in leaderboard[0]));
    assert.equal((await call('papers/credits',200,admin)).data.balance,1);
    await call(teachingPath,201,admin,{...revoke,assignmentId:newAssignmentForCorrection.id});
    console.log('Exam answer key correction, audit history, race handling and credit preservation passed');
    console.log('Exam roles, reservations, grading, replay and release visibility passed');
    assert.equal(await readPeriod(teacherSession),undefined);
    for(const cookie of [signedIn.cookie,familyLogin.cookie]){
      const entry=(await readPeriod(cookie)).rows[0];
      assert.equal(entry.status,'PRESENT');
      assert.deepEqual(entry.history,[]);
      await call('class-attendance',403,cookie,batchMark);
    }
    assert.equal(await readPeriod(await login('demo','student')),undefined);
    console.log('Class attendance, correction log, roster dates, stale writes and family visibility passed');
    const familyWeek=await week(familyLogin.cookie);
    assert.equal(familyWeek.children[0].id,result.id);
    assert.equal(familyWeek.lessons.length,1);
    await call('timetable?child=unlinked',403,familyLogin.cookie);
    await call('timetable',403,signedIn.cookie,lesson);
    console.log('Timetable recurrence, clashes, concurrent writes, holidays, cancellation and family scope passed');
    await call('switch',403,signedIn.cookie,{role:'ADMIN'});
    await call('grant',200,admin,{identifier:result.enrollment,role:'PARENT',enable:true});
    await call('switch',200,signedIn.cookie,{role:'PARENT'});
    assert.equal((await call('session',200,signedIn.cookie)).data.user.role,'PARENT');
    await call('grant',200,admin,{identifier:result.enrollment,role:'PARENT',enable:false});
    await call('session',401,signedIn.cookie);
    const device=await byId('demo',result.enrollment,pass);
    const deviceId=(await call('devices',200,device.cookie)).data.current;
    await call('revoke',200,other,{id:deviceId});
    await call('session',200,device.cookie);
    const old=await byId('demo',result.enrollment,pass);
    await call('revoke',200,old.cookie,{id:deviceId});
    await call('session',401,device.cookie);
    const extra=await byId('demo',student.mobile,pass);
    const newPassword=random();
    await call('password/change',401,null,{current:pass,password:newPassword});
    await call('password/change',401,old.cookie,{current:'incorrect',password:newPassword});
    await call('password/change',400,old.cookie,{current:pass,password:pass});
    await call('password/change',200,old.cookie,{current:pass,password:newPassword});
    await call('session',401,extra.cookie);
    await call('session',200,old.cookie);
    await byId('demo',result.enrollment,pass,401);
    assert((await byId('demo',student.mobile,newPassword)).cookie);
    await verify(result.enrollment,student.mobile,pass,'reset');
    const nextStudentResetAt = Date.now() + 61000;
    await byId('demo',result.enrollment,newPassword,401);
    console.log('Password change, reset, privileged browser bypass denial and revocation checks passed');
    await call('session',401,old.cookie);
    const parent=await byId('demo',result.guardianId,guardianPass);
    const change=await call('bind',200,parent.cookie,{mobile:student.mobile,password:guardianPass});
    await call('confirm',200,parent.cookie,{ticket:change.data.ticket,code:change.data.mockCode});
    await byId('demo',student.mobile,pass,401);
    await call('logout',200,parent.cookie,{});
    await call('session',401,parent.cookie);
    await byId('demo',result.guardianId,guardianPass);
    await byId('apex',result.enrollment,pass,401);
    for(const kind of ['AID','FID','EID','PID']){
      const id='DEMO-'+kind+'-0001';
      let signed=await byId('demo',id.toLowerCase(),env.DEMO_PASSWORD);
      if(kind==='AID'){
        const code=backup.get(admin)[0];
        signed=await call('mfa',200,null,{ticket:signed.data.ticket,code});
        const again=await byId('demo',id,env.DEMO_PASSWORD);
        await call('mfa',401,null,{ticket:again.data.ticket,code});
      }
      assert.equal((await call('session',200,signed.cookie)).data.user.publicId,id);
    }
    await call('students',409,admin,{...student,email:'rollback@example.test'});
    const admissions=await Promise.all(Array.from({length:4},(_,i)=>call('students',201,admin,{
      ...student,email:'student'+i+'@example.test',guardianEmail:'guardian'+i+'@example.test'
    })));
    for(const [key,kind] of [['enrollment','EID'],['guardianId','PID']]){
      assert.deepEqual(admissions.map(r=>r.data[key]).sort(),[3,4,5,6].map(n=>kind==='EID'?String(n).padStart(6,'0'):'P-'+String(n).padStart(6,'0')));
    }
    const verifiedInput={name:'Verified student',mobile:'9876543230',batchId:created.id,
      guardianName:'Verified parent',guardianMobile:'9876543231'};
    const pendingCodes=(await call('students/verification/send',201,admin,verifiedInput)).data;
    assert.equal(pendingCodes.developmentCode,'123456');
    const partialVerification=await call('students/verification/complete',401,admin,{id:pendingCodes.id,studentCode:'123456',parentCode:'452163'});
    assert.equal(JSON.parse(partialVerification.data.message).studentVerified,true);
    assert.equal(JSON.parse(partialVerification.data.message).parentVerified,false);
    const partialDraft=await durable.registrationDraft.findUniqueOrThrow({where:{id:pendingCodes.id}});
    assert(partialDraft.studentVerifiedAt);
    assert.equal(partialDraft.parentVerifiedAt,null);
    const completionResponse=await fetch(origin+'/students/verification/complete',{method:'POST',headers:{Origin:origin,Cookie:admin,'Content-Type':'application/json'},body:JSON.stringify({id:pendingCodes.id,parentCode:'123456'})});
    assert.equal(completionResponse.status,201);
    const partialCompleted=await completionResponse.json();
    assert.equal(partialCompleted.enrollment,'000007');
    assert.equal(partialCompleted.guardianId,'P-000007');
    const resendInput={name:'Resend student',mobile:'9876543232',batchId:created.id,guardianName:'Resend parent',guardianMobile:'9876543233'};
    const resendCodes=(await call('students/verification/send',201,admin,resendInput)).data;
    await call('students/verification/resend',400,admin,{id:resendCodes.id});
    await call('students/verification/resend',409,admin,{id:resendCodes.id,recipient:'parent'});
    const beforeResend=await durable.registrationDraft.findUniqueOrThrow({where:{id:resendCodes.id}});
    await durable.registrationDraft.update({where:{id:resendCodes.id},data:{parentResendAt:new Date(0)}});
    await call('students/verification/resend',201,admin,{id:resendCodes.id,recipient:'parent'});
    const afterParentResend=await durable.registrationDraft.findUniqueOrThrow({where:{id:resendCodes.id}});
    assert.equal(afterParentResend.triesLeft,beforeResend.triesLeft);
    assert.equal(afterParentResend.studentCodeHash,beforeResend.studentCodeHash);
    assert.equal(afterParentResend.studentResendAt.getTime(),beforeResend.studentResendAt.getTime());
    assert.equal(afterParentResend.triesLeft,beforeResend.triesLeft);
    assert.equal(afterParentResend.expiresAt.getTime(),beforeResend.expiresAt.getTime());
    await durable.registrationDraft.update({where:{id:resendCodes.id},data:{studentResendAt:new Date(0)}});
    await call('students/verification/resend',201,admin,{id:resendCodes.id,recipient:'student'});
    const afterStudentResend=await durable.registrationDraft.findUniqueOrThrow({where:{id:resendCodes.id}});
    assert.equal(afterStudentResend.triesLeft,afterParentResend.triesLeft);
    assert.equal(afterStudentResend.parentCodeHash,afterParentResend.parentCodeHash);
    assert.equal(afterStudentResend.parentResendAt.getTime(),afterParentResend.parentResendAt.getTime());
    await call('students/verification/complete',401,other,{id:resendCodes.id,studentCode:'123456',parentCode:'123456'});
    await call('students/verification/complete',401,admin,{id:resendCodes.id,studentCode:'000000',parentCode:'000000'});
    assert.equal((await call('students?q=Resend student',200,admin)).data.length,0);
    const verified=(await call('students/verification/complete',201,admin,{id:resendCodes.id,studentCode:'123456',parentCode:'123456'})).data;
    assert.equal(verified.enrollment,'000008');
    assert.equal(verified.guardianId,'P-000008');
    await call('students/verification/complete',401,admin,{id:resendCodes.id,studentCode:'123456',parentCode:'123456'});
    await byId('demo',verified.enrollment,pass,401);
    const familySetup=async()=> (await call('activation/pending',200,admin)).data.accounts.map(a=>a.id);
    assert((await familySetup()).includes(verified.enrollment));
    assert((await familySetup()).includes(verified.guardianId));
    await call('otp',400,null,{academy:'demo',identifier:verified.enrollment,mobile:resendInput.mobile,kind:'reset'});
    await verify(verified.enrollment,resendInput.mobile,pass);
    assert(!(await familySetup()).includes(verified.enrollment));
    assert((await familySetup()).includes(verified.guardianId));
    await verify(verified.guardianId,resendInput.guardianMobile,guardianPass);
    assert(!(await familySetup()).includes(verified.guardianId));
    assert.equal((await call('session',200,(await byId('demo',verified.enrollment,pass)).cookie)).data.user.role,'STUDENT');
    assert.equal((await call('session',200,(await byId('demo',verified.guardianId,guardianPass)).cookie)).data.user.role,'PARENT');
    console.log('Two-code verified registration, no partial account, password setup and login passed');

    async function setupAdmin(academy,slug,mobile,email,template='ACADEMY_REGISTERED'){
      const tenant=await durable.tenant.findUniqueOrThrow({where:{slug}});
      const mail=await durable.mailOutbox.findFirstOrThrow({where:{tenantId:tenant.id,recipient:email,template},orderBy:{createdAt:'desc'}});
      const token=decryptMailSecret(mail.payload).match(/setup=([a-f0-9]{64})/)?.[1];
      assert(token,'encrypted setup mail contains a link');
      await byId(slug,academy.adminId,pass,401);
      await call('otp',401,null,{academy:slug,identifier:academy.adminId,mobile,kind:'activate'});
      await call('academy-setup/start',401,null,{token:'0'.repeat(64)});
      const started=await call('academy-setup/start',200,null,{token});
      assert.equal(started.data.mockCode,'123456');
      await call('confirm',401,null,{ticket:started.data.ticket,code:'000000',password:pass});
      await call('confirm',200,null,{ticket:started.data.ticket,code:started.data.mockCode,password:pass});
      await call('confirm',401,null,{ticket:started.data.ticket,code:started.data.mockCode,password:pass});
      await call('academy-setup/start',401,null,{token});
      return complete(await byId(slug,academy.adminId,pass));
    }
    const academy=await call('academies',201,owner.cookie,{slug:'third',instituteType:'NEET',gift:2000,testsEnabled:true,name:'New test academy',adminName:'Admin',adminEmail:'new@example.test',adminMobile:'9876543230',legalName:'New Test Academy Private Limited',address:'12 Test Road, Jaipur',city:'Jaipur',state:'Rajasthan',pincode:'302001',phone:'9876543232',email:'contact@new.example.test',ownerName:'Test Owner',pan:'AAPFU0939F',gstin:'27AAPFU0939F1ZV',aadhaarLast4:'1234'});
    assert.equal(academy.data.adminId,'THIRD-AID-0001');
    const thirdTenant=await durable.tenant.findUniqueOrThrow({where:{slug:'third'}});
    const thirdProfile=await durable.academyProfile.findUniqueOrThrow({where:{tenantId:thirdTenant.id}});
    assert.equal(thirdProfile.legalName,'New Test Academy Private Limited');
    assert.equal(thirdProfile.aadhaarLast4,'1234');
    assert(!thirdProfile.encryptedPan.includes('AAPFU0939F'));
    assert(!thirdProfile.encryptedGstin.includes('27AAPFU0939F1ZV'));
    const initialMail=await durable.mailOutbox.findFirstOrThrow({where:{tenantId:thirdTenant.id,template:'ACADEMY_REGISTERED'}});
    await call('academies/'+thirdTenant.id+'/admin-authenticators',403,admin);
    const readiness=(await call('academies/'+thirdTenant.id+'/admin-authenticators',200,owner.cookie)).data;
    assert.equal(readiness[0].smsSetupMode,'local-demo');
    assert.equal(readiness[0].setupMail.scope,'LOCAL_PREVIEW');
    assert.equal(readiness[0].setupMail.status,'PENDING');
    assert(!JSON.stringify(readiness).includes('setup='));
    const oldToken=decryptMailSecret(initialMail.payload).match(/setup=([a-f0-9]{64})/)?.[1];
    assert(oldToken);
    await call('academies/'+thirdTenant.id+'/admin-setup-resend',403,admin,{adminCode:academy.data.adminId});
    await call('academies/'+thirdTenant.id+'/admin-setup-resend',409,owner.cookie,{adminCode:academy.data.adminId});
    await durable.academyAdminSetup.updateMany({where:{tenantId:thirdTenant.id},data:{createdAt:new Date(0)}});
    await call('academies/'+thirdTenant.id+'/admin-setup-resend',201,owner.cookie,{adminCode:academy.data.adminId});
    await call('academy-setup/start',401,null,{token:oldToken});
    const third=await setupAdmin(academy.data,'third','9876543230','new@example.test','SETUP_LINK_RESEND');
    const kycPdf=Buffer.from('%PDF-1.4\nowner fixture\n%%EOF').toString('base64');
    await call('students/next-roll',403,third.cookie);
    await call('kyc/'+thirdTenant.id+'/documents',201,third.cookie,{kind:'PAN',mime:'application/pdf',data:kycPdf});
    await call('kyc/'+thirdTenant.id+'/documents',400,third.cookie,{kind:'AADHAAR',mime:'image/png',data:kycPdf});
    await call('kyc/'+thirdTenant.id+'/documents',201,third.cookie,{kind:'AADHAAR',mime:'application/pdf',data:kycPdf});
    const storedKyc=await durable.kycDocument.findUniqueOrThrow({where:{tenantId_kind:{tenantId:thirdTenant.id,kind:'AADHAAR'}}});
    assert(!storedKyc.encryptedData.includes(kycPdf));
    const privateKyc=await fetch(origin+'/kyc/'+thirdTenant.id+'/documents/AADHAAR',{headers:{Cookie:third.cookie,Origin:origin}});
    assert.equal(privateKyc.status,200);
    assert.equal(Buffer.from(await privateKyc.arrayBuffer()).toString('base64'),kycPdf);
    await call('kyc/'+thirdTenant.id+'/submit',201,third.cookie,{});
    await call('kyc/queue/pending',403,third.cookie);
    assert((await call('kyc/queue/pending',200,owner.cookie)).data.items.some(row=>row.id===thirdTenant.id));
    await call('kyc/'+thirdTenant.id+'/review',403,third.cookie,{decision:'APPROVE'});
    await call('kyc/'+thirdTenant.id+'/review',201,owner.cookie,{decision:'APPROVE'});
    await call('kyc/'+thirdTenant.id+'/review',409,owner.cookie,{decision:'APPROVE'});
    await call('kyc/'+thirdTenant.id+'/documents',409,third.cookie,{kind:'PAN',mime:'application/pdf',data:kycPdf});
    assert.equal((await call('students/next-roll',200,third.cookie)).data.rollNumber,'000001');
    await call('students/next-roll',403,owner.cookie);
    const thirdBatch=(await call('batches',201,third.cookie,batch)).data;
    await call('academics/batch-templates',403,teacherSession);
    await call('academics/batch-templates',403,owner.cookie);
    assert.deepEqual((await call('academics/batch-templates',200,admin)).data,[]);
    assert.deepEqual((await call('academics/batch-templates',200,third.cookie)).data,['11th','12th','Dropper']);
    {
      const term=(await call('academics',201,third.cookie,year)).data;
      const botany=(await call('academics',200,third.cookie)).data.subjects.find(s=>s.name==='Botany');
      const target={yearId:term.id,batchId:thirdBatch.id,subjectId:botany.id};
      await call('academics',201,third.cookie,{kind:'assignment',...target});
      const path='syllabus/topics?'+new URLSearchParams(target);
      await call(path,404,admin);
      const initial=(await call(path,200,third.cookie)).data;
      assert.deepEqual(initial.suggestions,['Cell biology','Genetics','Plant physiology']);
      assert.equal(initial.topics.length,0);
      await call('syllabus',201,third.cookie,{...target,action:'add',titles:['Genetics','Custom lesson']});
      const updated=(await call(path,200,third.cookie)).data;
      assert.deepEqual(updated.suggestions,['Cell biology','Plant physiology']);
      assert.equal(updated.topics.length,2);
    }
    const thirdStudentInput={name:'Roll fixture',email:'roll-student@example.test',mobile:'9876543220',guardianName:'Roll parent',guardianEmail:'roll-parent@example.test',guardianMobile:'9876543221',batchId:thirdBatch.id};
    const thirdStudent=(await call('students',201,third.cookie,thirdStudentInput)).data;
    assert.equal(thirdStudent.enrollment,'000001');
    assert.equal(thirdStudent.guardianId,`P-${thirdStudent.enrollment}`);
    assert.equal((await call('students/next-roll',200,third.cookie)).data.rollNumber,'000002');
    await call('students',400,third.cookie,{...thirdStudentInput,email:'manual@example.test',guardianEmail:'manual-parent@example.test',rollNumber:'123456'});
    const imported=await call('students/import',201,third.cookie,{commit:true,rows:[
      {...thirdStudentInput,email:'imported@example.test',guardianEmail:'import-parent@example.test',rollNumber:'123456'},
      {...thirdStudentInput,email:'lower-roll@example.test',guardianEmail:'lower-roll-parent@example.test',rollNumber:'000050'},
    ]});
    assert.equal(imported.data.created[0].enrollment,'123456');
    assert.equal(imported.data.created[1].enrollment,'000050');
    assert.equal((await call('students/next-roll',200,third.cookie)).data.rollNumber,'123457');
    const afterImport=(await call('students',201,third.cookie,{...thirdStudentInput,email:'after-import@example.test',guardianEmail:'after-import-parent@example.test'})).data;
    assert.equal(afterImport.enrollment,'123457');
    {
      const parallel=await Promise.all([1,2,3].map(i=>call('students',201,third.cookie,{
        ...thirdStudentInput,email:'parallel'+i+'@example.test',guardianEmail:'parallel-parent'+i+'@example.test',
      })));
      assert.deepEqual(parallel.map(r=>r.data.enrollment).sort(),['123458','123459','123460']);
      assert.equal((await call('students/next-roll',200,third.cookie)).data.rollNumber,'123461');
      const path='students/'+afterImport.id;
      const extra={guardianName:'Second guardian',guardianMobile:'9876543296'};
      await call(path+'/update',404,admin,extra);
      await call(path+'/update',403,teacherSession,extra);
      await call(path+'/update',400,third.cookie,{...extra,guardianMobile:thirdStudentInput.guardianMobile});
      const second=(await call(path+'/update',201,third.cookie,extra)).data.guardianId;
      assert.equal(second,'P2-123457');
      await call(path+'/update',409,third.cookie,extra);
      await byId('third',second,pass,401);
      const challenge=(await call('otp',200,null,{academy:'third',identifier:second,mobile:extra.guardianMobile,kind:'activate'})).data;
      await call('confirm',200,null,{ticket:challenge.ticket,code:challenge.mockCode,password:pass});
      const parent=(await byId('third',second,pass)).cookie;
      assert.equal((await call(path,200,parent)).data.guardians.length,2);
      const siblingPath='students/'+parallel[0].data.id;
      await call(siblingPath+'/update',201,third.cookie,{guardianId:second,guardianMobile:extra.guardianMobile});
      assert.equal((await call('students',200,parent)).data.length,2);
      assert.equal((await call('students/next-roll',200,third.cookie)).data.rollNumber,'123461');
      console.log('Parallel rolls after import, second guardian activation, isolation and sibling reuse passed');
    }
    const duplicateRoll=await call('students/import',201,third.cookie,{commit:false,rows:[{...thirdStudentInput,email:'duplicate-roll@example.test',guardianEmail:'duplicate-roll-parent@example.test',rollNumber:'123456'}]});
    assert.match(duplicateRoll.data.errors[0],/already belongs/);
    const otherAcademy=await call('academies',201,owner.cookie,{slug:'fourth',instituteType:'JEE',name:'Other academy',adminName:'Other admin',adminEmail:'other-admin@example.test',adminMobile:'9876543231',legalName:'Other Test Academy Private Limited',address:'45 Test Road, Jaipur',city:'Jaipur',state:'Rajasthan',pincode:'302001',phone:'9876543233',email:'contact@other.example.test',ownerName:'Other Owner',pan:'AAPFU0939F',gstin:'',aadhaarLast4:'5678'});
    const fourth=await setupAdmin(otherAcademy.data,'fourth','9876543231','other-admin@example.test');
    const fourthTenant=await durable.tenant.findUniqueOrThrow({where:{slug:'fourth'}});
    await call('workspace',403,fourth.cookie);
    const fourthEdit={academyName:'Other academy',legalName:'Other Test Academy Private Limited',address:'45 Test Road, Jaipur',city:'Jaipur',state:'Rajasthan',pincode:'302001',phone:'9876543233',email:'contact@other.example.test',ownerName:'Other Owner',pan:'AAPFU0939F',gstin:'',aadhaarLast4:'5678'};
    const fourthPath='kyc/'+fourthTenant.id+'/profile';
    await patchCall(fourthPath,403,third.cookie,fourthEdit);
    fourthEdit.city='Ajmer';
    assert.equal((await patchCall(fourthPath,200,owner.cookie,fourthEdit)).data.saved,true);
    assert.equal((await patchCall(fourthPath,200,owner.cookie,fourthEdit)).data.saved,false);
    assert.equal(await durable.mailOutbox.count({where:{tenantId:fourthTenant.id,recipient:'other-admin@example.test',deliveryScope:'LOCAL_PREVIEW',template:'KYC_RESUBMISSION_REQUIRED'}}),1);
    await call('kyc/'+thirdTenant.id,403,fourth.cookie);
    const forbiddenDocument=await fetch(origin+'/kyc/'+thirdTenant.id+'/documents/PAN',{headers:{Cookie:fourth.cookie,Origin:origin}});
    assert.equal(forbiddenDocument.status,403);
    await call('kyc/'+fourthTenant.id+'/documents',201,fourth.cookie,{kind:'PAN',mime:'application/pdf',data:kycPdf});
    await call('kyc/'+fourthTenant.id+'/documents',201,fourth.cookie,{kind:'AADHAAR',mime:'application/pdf',data:kycPdf});
    await call('kyc/'+fourthTenant.id+'/submit',201,fourth.cookie,{});
    await call('kyc/'+fourthTenant.id+'/review',201,owner.cookie,{decision:'REJECT',reason:'Owner name differs from registration.'});
    await call('batches',403,fourth.cookie,batch);
    await call('kyc/'+fourthTenant.id+'/submit',409,fourth.cookie,{});
    await call('kyc/'+fourthTenant.id+'/documents',409,fourth.cookie,{kind:'PAN',mime:'application/pdf',data:kycPdf});
    await call('kyc/'+fourthTenant.id+'/documents',201,fourth.cookie,{kind:'PAN',mime:'application/pdf',data:Buffer.from('%PDF-1.4\ncorrected owner fixture\n%%EOF').toString('base64')});
    await call('kyc/'+fourthTenant.id+'/submit',201,fourth.cookie,{});
    await call('kyc/'+fourthTenant.id+'/review',201,owner.cookie,{decision:'APPROVE'});
    assert.equal((await patchCall(fourthPath,200,owner.cookie,fourthEdit)).data.saved,false);
    await call('workspace',200,fourth.cookie);
    const fourthBatch=(await call('batches',201,fourth.cookie,batch)).data;
    const fourthStudent=(await call('students',201,fourth.cookie,{...thirdStudentInput,batchId:fourthBatch.id,email:'fourth-student@example.test',guardianEmail:'fourth-parent@example.test'})).data;
    assert.equal(fourthStudent.enrollment,'000001');
    assert.equal((await call('students?q=000001',200,fourth.cookie)).data[0].id,fourthStudent.id);
    assert.equal((await call('students?q=000001',200,third.cookie)).data[0].id,thirdStudent.id);
    await call('students/'+thirdStudent.id,404,fourth.cookie);
    const credit=(await call('papers/credits',200,third.cookie)).data;
    assert.equal(credit.available,2000);
    assert.equal(credit.gift,2000);
    { const id=(await call('papers/settings',200,owner.cookie)).data.find(o=>o.name==='New test academy').id;
    const {PrismaClient: InstituteClient}=await import('@prisma/client');
    const instituteDb=new InstituteClient({datasources:{db:{url:database}}});
    try {
      const rollIdentity=await instituteDb.publicIdentity.findFirst({where:{tenantId:id,code:thirdStudent.enrollment},select:{kind:true}});
      assert.equal(rollIdentity?.kind,'EID');
      const welcomeMail=await instituteDb.mailOutbox.findFirst({where:{tenantId:id,template:'ACADEMY_REGISTERED'}});
      assert.equal(welcomeMail?.recipient,'new@example.test');
      assert.equal(welcomeMail?.status,'PENDING');
      assert.equal(welcomeMail?.deliveryScope,'LOCAL_PREVIEW');
      assert(!welcomeMail.payload.includes('New test academy'),'queued content must be encrypted');
      await call('mail/outbox',403,admin);
      await call('mail/outbox?status=invalid',400,owner.cookie);
      const ownerMail=(await call('mail/outbox?status=PENDING',200,owner.cookie)).data;
      assert(ownerMail.rows.some(row=>row.id===welcomeMail.id));
      assert(!('payload' in ownerMail.rows.find(row=>row.id===welcomeMail.id)));
      await call('mail/outbox/'+welcomeMail.id+'/retry',404,owner.cookie,{});
      await instituteDb.mailOutbox.update({where:{id:welcomeMail.id},data:{status:'FAILED',attempts:5,lastError:'Test failure'}});
      await call('mail/outbox/'+welcomeMail.id+'/retry',403,admin,{});
      await call('mail/outbox/'+welcomeMail.id+'/retry',404,owner.cookie,{});
      await instituteDb.mailOutbox.update({where:{id:welcomeMail.id},data:{deliveryScope:'LIVE'}});
      await call('mail/outbox/'+welcomeMail.id+'/retry',201,owner.cookie,{});
      assert.equal((await instituteDb.mailOutbox.findUniqueOrThrow({where:{id:welcomeMail.id}})).status,'PENDING');
      assert.equal(await instituteDb.auditEvent.count({where:{tenantId:id,action:'MAIL_RETRY_REQUESTED'}}),1);
      await instituteDb.mailOutbox.update({where:{id:welcomeMail.id},data:{status:'UNKNOWN'}});
      assert((await call('mail/outbox?status=UNKNOWN',200,owner.cookie)).data.rows.some(row=>row.id===welcomeMail.id));
      await call('mail/outbox/'+welcomeMail.id+'/retry',404,owner.cookie,{});
      await call('mail/settings',403,admin);
      assert.equal((await call('mail/settings',200,owner.cookie)).data.configured,false);
      const updateMail = (cookie,body) => fetch(origin+'/mail/settings',{method:'PUT',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
      const companyMail={smtpLogin:'company@smtp-brevo.com',smtpKey:'smtp-secret-test-only',senderEmail:'hello@example.test',senderName:'CohortOS'};
      assert.equal((await updateMail(admin,companyMail)).status,403);
      assert.equal((await updateMail(owner.cookie,{...companyMail,enabled:true})).status,400);
      assert.equal((await updateMail(owner.cookie,companyMail)).status,200);
      const savedMail=(await call('mail/settings',200,owner.cookie)).data;
      assert.equal(savedMail.configured,true);
      assert.equal(savedMail.smtpKeySaved,true);
      assert.equal(savedMail.deliveryEnabled,false);
      assert.equal(savedMail.localDevelopment,true);
      assert(!JSON.stringify(savedMail).includes(companyMail.smtpKey));
      const encryptedMail=await instituteDb.companyMailConfig.findUniqueOrThrow({where:{id:'brevo'}});
      assert(!encryptedMail.encryptedKey.includes(companyMail.smtpKey));
      assert.equal((await call('mail/settings/test',201,owner.cookie,{recipient:'test-recipient@example.test'})).data.localPreview,true);
      await call('mail/settings/test',409,owner.cookie,{recipient:'test-recipient@example.test',liveTest:true});
      await call('mail/settings/test',409,owner.cookie,{recipient:'test-recipient@example.test'});
      assert.equal((await call('mail/settings',200,owner.cookie)).data.test.deliveryScope,'LOCAL_PREVIEW');
      await call('mail/settings/enable',409,owner.cookie,{});
      await call('mail/settings/disable',201,owner.cookie,{});
      assert.equal(await instituteDb.companyAuditEvent.count({where:{action:{startsWith:'MAIL_'}}}),3);
      assert.equal((await call('academy/mail-settings',200,admin)).data.configured,false);
      await call('academy/mail-settings',403,owner.cookie);
      const academyMail={smtpLogin:'academy@smtp-brevo.com',smtpKey:'academy-secret-test-only',senderEmail:'academy@example.test',senderName:'Demo Academy'};
      const updateAcademyMail=(cookie,body)=>fetch(origin+'/academy/mail-settings',{method:'PUT',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
      assert.equal((await updateAcademyMail(owner.cookie,academyMail)).status,403);
      assert.equal((await updateAcademyMail(third.cookie,{...academyMail,enabled:true})).status,400);
      assert.equal((await updateAcademyMail(third.cookie,academyMail)).status,200);
      const academyMailView=(await call('academy/mail-settings',200,third.cookie)).data;
      assert.equal(academyMailView.smtpKeySaved,true);
      assert.equal(academyMailView.enabled,false);
      assert.equal(academyMailView.testAcceptedAt,null);
      assert(!JSON.stringify(academyMailView).includes(academyMail.smtpKey));
      const savedAcademyMail=await instituteDb.integration.findUniqueOrThrow({where:{tenantId_provider:{tenantId:id,provider:'Brevo SMTP'}}});
      assert(!savedAcademyMail.encryptedConfig.includes(academyMail.smtpKey));
      assert.equal(JSON.parse(decryptMailSecret(savedAcademyMail.encryptedConfig)).smtpKey,academyMail.smtpKey);
      assert.equal((await call('academy/mail-settings',200,admin)).data.configured,false);
      assert.equal((await updateAcademyMail(third.cookie,{...academyMail,smtpKey:undefined,senderName:'Updated Academy'})).status,200);
      assert.equal(JSON.parse(decryptMailSecret((await instituteDb.integration.findUniqueOrThrow({where:{tenantId_provider:{tenantId:id,provider:'Brevo SMTP'}}})).encryptedConfig)).smtpKey,academyMail.smtpKey);
      assert.equal(await instituteDb.auditEvent.count({where:{tenantId:id,action:'ACADEMY_BREVO_SETTINGS_SAVED'}}),2);
      const mailAudit=await instituteDb.auditEvent.findFirstOrThrow({where:{tenantId:id,action:'ACADEMY_BREVO_SETTINGS_SAVED'},orderBy:{ordinal:'desc'}});
      assert.equal(JSON.parse(mailAudit.newValue).senderName,'Updated Academy');
      assert(![mailAudit.action,mailAudit.oldValue,mailAudit.newValue].join(' ').includes(academyMail.smtpKey));
      await call('academy/mail-settings/test',403,owner.cookie,{recipient:'test@example.test'});
      await call('academy/mail-settings/test',409,third.cookie,{recipient:'test@example.test'});
      const academyOnlyTest=await instituteDb.mailOutbox.create({data:{tenantId:id,recipient:'test@example.test',
        template:'ACADEMY_SMTP_TEST',deliveryScope:'LIVE',payload:'sealed-test-placeholder',status:'FAILED',lastError:'Fixture failure'}});
      const companyOutbox=(await call('mail/outbox',200,owner.cookie)).data;
      assert(!companyOutbox.rows.some(mail=>mail.id===academyOnlyTest.id));
      await call('mail/outbox/'+academyOnlyTest.id+'/retry',404,owner.cookie,{});
      assert.equal((await instituteDb.mailOutbox.findUniqueOrThrow({where:{id:academyOnlyTest.id}})).status,'FAILED');
      await call('mail/settings/webhook-token',403,third.cookie,{});
      const webhookSetup=(await call('mail/settings/webhook-token',201,owner.cookie,{})).data;
      assert.match(webhookSetup.token,/^[0-9a-f]{64}$/);
      assert(!JSON.stringify((await call('mail/settings',200,owner.cookie)).data).includes(webhookSetup.token));
      const deliveredRow=await instituteDb.mailOutbox.create({data:{recipient:'delivery@example.test',template:'SMTP_TEST',
        deliveryScope:'LIVE',payload:'sealed-test-placeholder',status:'SENT',sentAt:new Date()}});
      const ts=Math.floor(Date.now()/1000);
      const callback=(token,event,email,id=deliveredRow.id,at=ts)=>fetch(origin+'/mail/webhook/brevo',{
        method:'POST',headers:{'Content-Type':'application/json','X-CohortOS-Mail-Token':token},
        body:JSON.stringify({event,email,ts_event:at,'X-Mailin-custom':'cohortos_id='+id,source:'SMTP'}),
      });
      assert.equal((await callback('0'.repeat(64),'delivered','delivery@example.test')).status,403);
      assert.equal((await callback(webhookSetup.token,'delivered','wrong@example.test')).status,201);
      assert.equal((await instituteDb.mailOutbox.findUniqueOrThrow({where:{id:deliveredRow.id}})).status,'SENT');
      assert.equal((await callback(webhookSetup.token,'delivered','delivery@example.test')).status,201);
      assert.equal((await instituteDb.mailOutbox.findUniqueOrThrow({where:{id:deliveredRow.id}})).status,'DELIVERED');
      const eventsBefore=await instituteDb.companyAuditEvent.count({where:{action:'MAIL_PROVIDER_DELIVERED'}});
      assert.equal((await callback(webhookSetup.token,'delivered','delivery@example.test')).status,201);
      assert.equal(await instituteDb.companyAuditEvent.count({where:{action:'MAIL_PROVIDER_DELIVERED'}}),eventsBefore);
      assert.equal((await callback(webhookSetup.token,'request','delivery@example.test',deliveredRow.id,ts+1)).status,201);
      assert.equal((await instituteDb.mailOutbox.findUniqueOrThrow({where:{id:deliveredRow.id}})).providerStatus,'delivered');
      assert.equal((await callback(webhookSetup.token,'hard_bounce','delivery@example.test',deliveredRow.id,ts+2)).status,201);
      assert.equal((await instituteDb.mailOutbox.findUniqueOrThrow({where:{id:deliveredRow.id}})).status,'BOUNCED');
      assert.equal((await callback(webhookSetup.token,'delivered','delivery@example.test',deliveredRow.id,ts)).status,201);
      assert.equal((await instituteDb.mailOutbox.findUniqueOrThrow({where:{id:deliveredRow.id}})).status,'BOUNCED');
      assert.equal((await callback(webhookSetup.token,'delivered','test@example.test',academyOnlyTest.id,ts+2)).status,201);
      assert.equal((await instituteDb.mailOutbox.findUniqueOrThrow({where:{id:academyOnlyTest.id}})).status,'FAILED');
      const newWebhookSetup=(await call('mail/settings/webhook-token',201,owner.cookie,{})).data;
      assert.notEqual(newWebhookSetup.token,webhookSetup.token);
      assert.equal((await callback(webhookSetup.token,'delivered','delivery@example.test')).status,403);
      const subjects=await instituteDb.subject.findMany({where:{tenantId:id},select:{name:true}});
      assert.deepEqual(subjects.map(s=>s.name).sort(),['Botany','Chemistry','Physics','Zoology']);
      assert.equal(await instituteDb.instituteDefault.count({where:{tenantId:id,kind:'BATCH'}}),3);
      assert.equal(await instituteDb.instituteDefault.count({where:{tenantId:id,kind:'TEST',marks:4,penalty:1}}),4);
      assert((await instituteDb.instituteDefault.count({where:{tenantId:id,kind:'SYLLABUS'}}))>0);
      const change=(cookie,body)=>fetch(origin+'/academies/'+id+'/institute-type',{method:'PATCH',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
      assert.equal((await change(admin,{instituteType:'JEE_NEET'})).status,403);
      assert.equal((await change(owner.cookie,{instituteType:'SCHOOL'})).status,400);
      assert.equal((await change(owner.cookie,{instituteType:'JEE_NEET'})).status,200);
      assert.equal(await instituteDb.instituteDefault.count({where:{tenantId:id,kind:'TEST'}}),5);
      assert.equal(await instituteDb.auditEvent.count({where:{tenantId:id,action:'INSTITUTE_TYPE:NEET->JEE_NEET'}}),1);
    } finally { await instituteDb.$disconnect(); }
    await call('papers/settings',409,owner.cookie,{id,school:false,testsEnabled:true,examsEnabled:false,gift:2000});
    await call('academies/status',403,admin,{id,active:false});
    await call('academies/status',201,owner.cookie,{id,active:false});
    await call('session',401,third.cookie);
    await call('login',401,'',{academy:'third',identifier:academy.data.adminId,password:pass});
    await call('academies/status',201,owner.cookie,{id,active:true});
    await call('session',401,third.cookie);
    assert.equal((await call('papers/settings',200,owner.cookie)).data.find(o=>o.id===id).examCredits,2000); }
    console.log('ID login, academy isolation, rollback and concurrent admissions passed');
    for(const role of ['faculty','parent','student']){
      const reader=await login('demo',role);
      await call('academics',403,reader);
      await call('academics',403,reader,subject);
      await call('dashboard',403,reader);
      await call('sms',403,reader);
      await call('sms',403,reader,{mode:'development'});
      await call('batches',403,reader,batch);
      await call('students',403,reader,student);
      const scoped=(await call('workspace',200,reader)).data;
      assert(!scoped.students.some(s=>s.id===result.id));
      assert(!scoped.batches.some(b=>b.id===created.id));
    }
    await call('dashboard',403,owner.cookie);
    assert.deepEqual((await call('dashboard',200,other)).data,otherStats);
    const totals=(await call('dashboard',200,admin)).data;
    assert.equal(totals.programs.find(p=>p.name==='Fixture').count,7);
    assert.equal(totals.programs.reduce((n,p)=>n+p.count,0),8);
    console.log('Dashboard totals, permissions and tenant isolation passed');
    const apiKey=random();
    const integration=(await call('integrations',201,admin,{provider:'SMTP',label:'Fixture',apiKey,environment:'sandbox'})).data;
    assert.deepEqual(Object.keys(integration).sort(),['label','provider','updatedAt']);
    const workspace=(await call('workspace',200,admin)).data;
    assert(!JSON.stringify(workspace).includes(apiKey));
    assert.deepEqual(Object.keys(workspace.integrations[0]).sort(),['label','provider','updatedAt']);
    const expectedPrograms=[...before.programs,{name:program.name}].sort((a,b)=>a.name.localeCompare(b.name));
    assert.deepEqual((await call('workspace',200,other)).data,{...before,programs:expectedPrograms});
    assert((await call('workspace',200,admin)).data.students.some(s=>s.id===result.id));
    await call('login',200,null,{academy:'demo',email:student.email,password:pass});
    const employee={name:'Counsellor',email:'staff@example.test',mobile:'9765432101'};
    const sid=(await call('staff',201,admin,{...employee,canAdmit:true,canEnquire:true})).data.code;
    const restrictedCode=(await call('staff',201,admin,{name:'Restricted desk',email:'restricted@example.test',mobile:'9765432102'})).data.code;
    const restrictedMember=await isolated.publicIdentity.findFirstOrThrow({where:{code:restrictedCode},select:{member:{select:{canAdmit:true,canEnquire:true}}}});
    assert.deepEqual(restrictedMember.member,{canAdmit:false,canEnquire:false});
    assert.equal(sid,'DEMO-SID-0001');
    await call('staff',409,admin,employee);
    assert.equal((await call('staff',200,other)).data.length,0);
    await verify(sid,employee.mobile,pass);
    const staff=(await byId('demo',sid,pass)).cookie;
    const pricedBatch=(await call('batches',201,admin,{name:'Priced admission',program:'JEE Advanced'})).data;
    const setProgramStatus=(cookie,id,status)=>fetch(origin+'/academics/programs/'+id+'/status',{
      method:'PATCH',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({status}),
    });
    assert.equal((await setProgramStatus(other,programId,'CLOSED')).status,400);
    assert.equal((await setProgramStatus(owner.cookie,programId,'CLOSED')).status,403);
    assert.equal((await setProgramStatus(admin,programId,'CLOSED')).status,200);
    assert.equal((await call('academics',200,admin)).data.programs.find(p=>p.id===programId).status,'CLOSED');
    await call('students/verification/send',409,admin,{
      name:'Closed program student',mobile:'9876543262',batchId:pricedBatch.id,
      guardianName:'Closed program parent',guardianMobile:'9876543263',
    });
    assert.equal((await setProgramStatus(admin,programId,'CLOSED')).status,200);
    assert.equal(await isolated.auditEvent.count({where:{action:'PROGRAM_CLOSED:'+programId}}),1);
    assert.equal((await setProgramStatus(admin,programId,'OPEN')).status,200);
    const templatedDraft=(await call('students/verification/send',201,admin,{
      name:'Template student',mobile:'9876543260',batchId:pricedBatch.id,
      guardianName:'Template parent',guardianMobile:'9876543261',
    })).data;
    const templatedPayload=JSON.parse((await isolated.registrationDraft.findUniqueOrThrow({where:{id:templatedDraft.id}})).payload);
    assert.equal(templatedPayload.totalFee,'1000.25');
    assert.deepEqual(templatedPayload.fees,[{amount:'500.12',due:'2027-02-01'},{amount:'500.13',due:'2027-03-01'}]);
    await isolated.registrationDraft.delete({where:{id:templatedDraft.id}});
    const discountRequest={batchId:pricedBatch.id,studentMobile:'9876543299',amount:'100.25',reason:'Merit scholarship',
      draft:JSON.stringify({name:'Discount admission',mobile:'9876543299',batchId:pricedBatch.id,guardianName:'Discount parent'})};
    const work=(await call('admission-work-drafts',201,staff,{draft:discountRequest.draft})).data;
    assert.equal((await call('admission-work-drafts/'+work.id,200,staff)).data.draft.name,'Discount admission');
    assert.equal((await call('admission-work-drafts/'+work.id,200,admin)).data.draft.name,'Discount admission');
    await call('admission-work-drafts/'+work.id,409,other);
    await call('admission-work-drafts',403,owner.cookie);
    assert.equal((await call('admission-work-drafts',200,admin)).data[0].name,'Discount admission');
    discountRequest.workDraftId=work.id;
    await call('admission-discounts',403,admin,discountRequest);
    await call('admission-discounts',403,owner.cookie,discountRequest);
    await call('admission-discounts',400,staff,{...discountRequest,batchId:before.batches[0].id});
    await call('admission-discounts',400,staff,{...discountRequest,amount:'1000.25'});
    await call('admission-discounts',400,staff,{...discountRequest,draft:JSON.stringify({name:'Mismatch',mobile:'9876543287',batchId:pricedBatch.id})});
    const approval=(await call('admission-discounts',201,staff,discountRequest)).data;
    assert.equal(approval.status,'PENDING');
    const storedDraft=await isolated.admissionDiscountRequest.findUniqueOrThrow({where:{id:approval.id},select:{draftPayload:true}});
    assert(storedDraft.draftPayload&&!storedDraft.draftPayload.includes('Discount admission'));
    assert.equal((await call('admission-discounts/'+approval.id+'/draft',200,staff)).data.draft.name,'Discount admission');
    await call('admission-discounts/'+approval.id+'/draft',403,admin);
    await call('admission-discounts/'+approval.id+'/draft',403,other);
    const updateDraft=(cookie,draft)=>fetch(origin+'/admission-discounts/'+approval.id+'/draft',{
      method:'PATCH',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({draft:JSON.stringify(draft)}),
    });
    assert.equal((await updateDraft(admin,{name:'Forbidden'})).status,403);
    assert.equal((await updateDraft(staff,{name:'Wrong child',mobile:'9876543287',batchId:pricedBatch.id})).status,400);
    assert.equal((await updateDraft(staff,{name:'Discount admission saved',mobile:'9876543299',batchId:pricedBatch.id})).status,200);
    assert.equal((await call('admission-discounts/'+approval.id+'/draft',200,staff)).data.draft.name,'Discount admission saved');
    assert.equal((await call('admission-discounts',200,other)).data.length,0);
    assert.equal((await call('admission-discounts',200,staff)).data[0].id,approval.id);
    await call('admission-discounts/'+approval.id+'/decision',403,staff,{approve:true});
    await call('admission-discounts/'+approval.id+'/decision',409,other,{approve:true});
    await call('admission-discounts/'+approval.id+'/decision',400,admin,{approve:true,amount:'1000.25'});
    const adjusted=(await call('admission-discounts/'+approval.id+'/decision',201,admin,{approve:true,amount:'150.25'})).data;
    assert.equal(adjusted.status,'APPROVED');
    assert.equal(adjusted.discountPaise,15025);
    await call('admission-discounts/'+approval.id+'/decision',409,admin,{approve:false});
    console.log('Staff discount request, academy approval and cross-tenant denial passed');
    const pendingFamily=(await call('activation/pending',200,admin)).data;
    assert.equal(pendingFamily.academy,'demo');
    assert(pendingFamily.accounts.some(a=>a.role==='STUDENT'&&a.id==='000003'));
    assert(pendingFamily.accounts.some(a=>a.role==='PARENT'&&a.id==='P-000003'));
    assert(pendingFamily.accounts.every(a=>!('mobile' in a)&&!('email' in a)));
    assert.equal((await call('activation/pending',200,other)).data.academy,'apex');
    await call('activation/pending',403,staff);
    for(const [identifier,password,role] of [
      ['DEMO-AID-0001',env.DEMO_PASSWORD,'ADMIN'],
      [sid,pass,'STAFF'],
      ['DEMO-FID-0001',env.DEMO_PASSWORD,'FACULTY'],
      [verified.enrollment,pass,'STUDENT'],
      [verified.guardianId,guardianPass,'PARENT'],
    ]){
      const signed=await byId('demo',identifier,password);
      const session=role==='ADMIN'
        ? await call('mfa',200,null,{ticket:signed.data.ticket,code:signed.data.mockCode})
        : signed;
      assert.equal((await call('session',200,session.cookie)).data.user.role,role);
      await byId('apex',identifier,password,401);
    }
    console.log('Shared academy login covers admin, staff, faculty, student and parent with tenant isolation');
    assert((await call('workspace',200,staff)).data.batches.some(row=>row.id===created.id));
    assert.match((await call('students/next-roll',200,staff)).data.rollNumber,/^\d{6}$/);
    const staffDraft=(await call('students/verification/send',201,staff,{
      name:'Staff admission',mobile:'9876543240',batchId:created.id,
      guardianName:'Staff admission parent',guardianMobile:'9876543241',
    })).data;
    assert.equal(staffDraft.developmentCode,'123456');
    const staffPermission=async(cookie,canAdmit,canEnquire=true)=>fetch(origin+'/staff/'+sid+'/permissions',{
      method:'PATCH',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({canAdmit,canEnquire}),
    });
    assert.equal((await staffPermission(staff,false)).status,403);
    assert.equal((await staffPermission(other,false)).status,400);
    assert.equal((await staffPermission(admin,false)).status,200);
    assert.equal((await call('session',200,staff)).data.user.canAdmit,false);
    assert.equal((await call('workspace',200,staff)).data.batches.length,0);
    await call('students/next-roll',403,staff);
    await call('students/verification/send',403,staff,{
      name:'Blocked admission',mobile:'9876543242',batchId:created.id,
      guardianName:'Blocked parent',guardianMobile:'9876543243',
    });
    assert.equal((await staffPermission(admin,true)).status,200);
    assert.equal(await isolated.auditEvent.count({where:{action:'STAFF_ADMISSION_REVOKED_'+sid}}),1);
    assert.equal((await staffPermission(admin,true,false)).status,200);
    await call('enquiries',403,staff);
    assert.equal((await call('session',200,staff)).data.user.canEnquire,false);
    assert.equal((await staffPermission(admin,true,true)).status,200);
    await call('staff',403,staff,employee);
    await call('dashboard',403,staff);
    await call('sms',403,staff);
    await call('students',403,staff,{});
    await call('enquiries',403,await login('demo','faculty'));
    const enquiry={name:'Student lead',mobile:'9123456789',program:'Foundation'};
    const code=(await call('enquiries',201,staff,enquiry)).data.code;
    assert.equal(code,'DEMO-ENQ-0001');
    await byId('demo',code,pass,401);
    const hidden=(await call('enquiries',201,admin,enquiry)).data.code;
    const note={note:'Visit scheduled',followUp:'2027-01-06'};
    await call('enquiries/'+hidden+'/notes',409,staff,note);
    await call('enquiries/'+code+'/notes',409,other,note);
    await call('enquiries/'+code+'/notes',201,staff,note);
    assert.equal((await call('enquiries',200,staff)).data.length,1);
    assert.equal((await call('enquiries',200,other)).data.length,0);
    const [lead]=(await call('enquiries?q=0001',200,admin)).data;
    assert.equal(lead.notes[0].note,note.note);
    const admission={...student,enquiryCode:code,email:'lead@example.test',guardianEmail:'lead-parent@example.test'};
    const enrolled=(await call('students',201,admin,admission)).data;
    await call('students',409,admin,{...admission,email:'again@example.test',guardianEmail:'again-parent@example.test'});
    assert.equal((await call('enquiries',200,staff)).data[0].student.enrollment,enrolled.enrollment);
    await call('enquiries/'+code+'/notes',409,staff,note);
    const sibling={name:'Sibling',email:'sibling@example.test',mobile:'9765432199',batchId:created.id,guardianId:result.guardianId,guardianEmail:student.guardianEmail,fees:[{amount:'123.45',due:'2027-02-01'}]};
    await call('students',400,admin,{...sibling,guardianEmail:'wrong@example.test'});
    await call('students',400,admin,{...sibling,fees:[...sibling.fees,...sibling.fees]});
    await call('students/import',403,staff,{rows:[sibling],commit:true});
    const preview500=Array.from({length:500},(_,i)=>({...sibling,email:'import'+i+'@example.test'}));
    preview500[200].mobile='bad';
    const checked=await call('students/import',201,admin,{rows:preview500,commit:false});
    assert.deepEqual(checked.data.invalid,[200]);
    assert.equal((await call('students?q=Sibling',200,admin)).data.length,0);
    console.log('500-row admission preview and invalid row isolation passed');
    const bad=await call('students/import',201,admin,{rows:[sibling,sibling],commit:true});
    assert.equal(bad.data.errors.length,1);
    assert.deepEqual((await call('students/import',201,admin,{rows:[sibling],commit:false})).data.errors,[]);
    await call('students',400,admin,{...sibling,totalFee:'123.46'});
    const [child]=(await call('students/import',201,admin,{rows:[sibling],commit:true})).data.created;
    assert.equal(child.guardianId,result.guardianId);
    const path='students/'+child.id;
    await call(path,404,other);
    await call(path,403,staff);
    await call(path,404,await login('demo','student'));
    const guardianSession=await byId('demo',result.guardianId,guardianPass);
    const profile=(await call(path,200,guardianSession.cookie)).data;
    assert.equal(profile.fees[0].paise,12345);
    const report=async(q='')=>(await call('tuition/register?q='+encodeURIComponent(child.enrollment)+q,200,admin)).data;
    for(const c of [guardianSession.cookie,teacherSession,staff,owner.cookie])await call('tuition/register?view=export',403,c);
    await call('tuition/register?tenantId=demo',400,admin);
    await call('tuition/register?from=2027-02-02&to=2027-02-01',400,admin);
    assert.equal((await report()).totals.scheduled,12345);
    assert.equal((await call('tuition/register?view=export',200,other)).data.rows.some(r=>r.studentId===child.id),false);
    const payment={version:0,studentId:child.id,installmentId:profile.fees[0].id,amount:'23.45',reference:'Cash-001',channel:'CASH',confirmed:true};
    for(const c of [guardianSession.cookie,teacherSession,staff,owner.cookie])await call('tuition/manual',403,c,payment);
    const feePermission=async(cookie,enabled)=>fetch(origin+'/staff/'+sid+'/permissions',{
      method:'PATCH',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},
      body:JSON.stringify({canAdmit:true,canEnquire:true,canCollectFees:enabled}),
    });
    assert.equal((await feePermission(other,true)).status,400);
    assert.equal((await feePermission(staff,true)).status,403);
    assert.equal((await feePermission(admin,true)).status,200);
    assert.equal((await call('session',200,staff)).data.user.canCollectFees,true);
    const staffLedger=(await call('tuition/register?q='+encodeURIComponent(child.enrollment),200,staff)).data;
    assert.equal(staffLedger.rows.some(row=>row.studentId===child.id),true);
    await call('tuition/register?view=export',403,staff);
    await call(path,403,staff);
    await call('tuition/revise',403,staff,{action:'delete',confirmed:true,version:0,studentId:child.id,installmentId:payment.installmentId,reason:'Blocked',expectedPaid:0});
    assert.equal((await feePermission(admin,false)).status,200);
    assert.equal((await call('session',200,staff)).data.user.canCollectFees,false);
    await call('tuition/register',403,staff);
    await call('tuition/manual',403,staff,payment);
    assert.equal(await isolated.auditEvent.count({where:{action:'STAFF_FEE_COLLECTION_GRANTED_'+sid}}),1);
    assert.equal(await isolated.auditEvent.count({where:{action:'STAFF_FEE_COLLECTION_REVOKED_'+sid}}),1);
    const role=(await call('staff-roles',201,admin,{name:'Accountant',permissions:['fees.view','fees.collect','fees.report','fees.edit_plan']})).data;
    await call('staff-roles',403,staff,{name:'Escalated',permissions:['fees.collect']});
    assert.equal((await call('staff-roles',200,other)).data.roles.some(r=>r.id===role.id),false);
    const patch=async(path,cookie,body)=>fetch(origin+'/'+path,{method:'PATCH',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.equal((await patch('staff-roles/'+role.id,other,{name:'Foreign',permissions:[]})).status,400);
    assert.equal((await patch('staff/'+sid+'/role',other,{roleId:role.id})).status,400);
    assert.equal((await patch('staff/'+sid+'/role',admin,{roleId:role.id})).status,200);
    assert.equal((await call('session',200,staff)).data.user.canCollectFees,true);
    assert.equal((await call('session',200,staff)).data.user.canReportFees,true);
    assert.equal((await call('session',200,staff)).data.user.canEditInstallments,true);
    assert.equal((await call('session',200,staff)).data.user.canAdmit,false);
    await call('enquiries',403,staff);
    await call('tuition/register',200,staff);
    const rightsMonth='2026-12';
    await call('admission-discounts/report?month='+rightsMonth,200,staff);
    await call('admission-discounts/report?month='+rightsMonth,403,owner.cookie);
    await call('tuition/revise',400,staff,{action:'edit',confirmed:true,version:0,studentId:child.id,installmentId:payment.installmentId,reason:'Amount escalation blocked',expectedPaid:0,due:'2027-02-03',amount:'100.00'});
    await call('tuition/revise',403,staff,{action:'delete',confirmed:true,version:0,studentId:child.id,installmentId:payment.installmentId,reason:'Deletion blocked',expectedPaid:0});
    await call('tuition/manual',400,staff,{...payment,confirmed:false});
    assert.equal((await call('session',200,staff)).data.user.canExportFees,false);
    const exportsBefore=await isolated.auditEvent.count({where:{action:'FEE_REGISTER_EXPORTED'}});
    assert.equal((await patch('staff-roles/'+role.id,admin,{name:'Accountant',permissions:['fees.view','fees.collect','fees.report','fees.edit_plan','exports.request']})).status,200);
    assert.equal((await call('session',200,staff)).data.user.canExportFees,true);
    await call('tuition/register?view=export',200,staff);
    assert.equal(await isolated.auditEvent.count({where:{action:'FEE_REGISTER_EXPORTED'}}),exportsBefore+1);
    assert.equal((await patch('staff-roles/'+role.id,admin,{name:'Accountant',permissions:['fees.view']})).status,200);
    assert.equal((await call('session',200,staff)).data.user.canCollectFees,false);
    assert.equal((await call('session',200,staff)).data.user.canExportFees,false);
    await call('tuition/register?view=export',403,staff);
    assert.equal((await call('session',200,staff)).data.user.canReportFees,false);
    assert.equal((await call('session',200,staff)).data.user.canEditInstallments,false);
    await call('admission-discounts/report?month='+rightsMonth,403,staff);
    assert.equal((await call('session',200,staff)).data.user.canViewFees,true);
    await call('tuition/register',200,staff);
    await call('tuition/manual',403,staff,{...payment,amount:'1.00',reference:'ROLE-002'});
    assert.equal((await patch('staff/'+sid+'/permissions',admin,{canAdmit:true,canEnquire:true,canCollectFees:false})).status,200);
    assert.equal((await call('session',200,staff)).data.user.canAdmit,true);
    assert.equal((await fetch(origin+'/staff-roles/'+role.id,{method:'DELETE',headers:{Origin:origin,Cookie:admin}})).status,200);
    const admissionRole=(await call('staff-roles',201,admin,{name:'Admission desk',permissions:['admissions.create']})).data;
    assert.equal((await patch('staff/'+sid+'/role',admin,{roleId:admissionRole.id})).status,200);
    const catalog=(await call('staff-roles',200,admin)).data.catalog;
    assert(catalog.some(item=>item.key==='store.sell'&&item.available===false));
    await call('staff-roles',400,admin,{name:'Premature store access',permissions:['store.sell']});
    assert.equal((await patch('staff-roles/'+admissionRole.id,admin,{name:'Admission desk',permissions:['admissions.create'],batchScoped:['admissions.create']})).status,200);
    assert.deepEqual((await call('workspace',200,staff)).data.batches,[]);
    await durable.registrationDraft.update({where:{id:staffDraft.id},data:{parentResendAt:new Date(0),expiresAt:new Date(Date.now()+300000)}});
    await call('students/verification/resend',403,staff,{id:staffDraft.id,recipient:'parent'});
    assert.equal((await call('students/admission-programs',200,staff)).data.length,0);
    assert.equal((await patch('staff/'+sid+'/batches',other,{batchIds:[pricedBatch.id]})).status,400);
    assert.equal((await patch('staff/'+sid+'/batches',admin,{batchIds:[pricedBatch.id]})).status,200);
    assert.deepEqual((await call('workspace',200,staff)).data.batches.map(b=>b.id),[pricedBatch.id]);
    assert((await call('students/admission-programs',200,staff)).data.every(item=>item.batchId===pricedBatch.id));
    await call('admission-discounts',403,staff,{...discountRequest,batchId:created.id,draft:undefined,workDraftId:undefined});
    assert.equal((await patch('staff/'+sid+'/batches',admin,{batchIds:[]})).status,200);
    assert.deepEqual((await call('workspace',200,staff)).data.batches,[]);
    assert.equal((await call('students/admission-programs',200,staff)).data.length,0);
    assert.equal((await patch('staff-roles/'+admissionRole.id,admin,{name:'Admission desk',permissions:['admissions.create']})).status,200);
    assert.equal((await call('session',200,staff)).data.user.canDiscount,false);
    await call('admission-discounts',403,staff,discountRequest);
    assert.equal((await patch('staff-roles/'+admissionRole.id,admin,{name:'Admission desk',permissions:['admissions.create','fees.discount']})).status,200);
    assert.equal((await call('session',200,staff)).data.user.canDiscount,true);
    assert.equal((await patch('staff-roles/'+admissionRole.id,admin,{name:'Admission desk',permissions:['admissions.create']})).status,200);
    assert.equal((await call('session',200,staff)).data.user.canDiscount,false);
    const enquiryViewer=(await call('staff-roles',201,admin,{name:'Enquiry viewer',permissions:['enquiries.view_all']})).data;
    assert.equal((await patch('staff/'+sid+'/role',admin,{roleId:enquiryViewer.id})).status,200);
    assert.equal((await call('session',200,staff)).data.user.canEnquire,true);
    const allLeads=(await call('enquiries',200,staff)).data;
    assert.equal(allLeads.some(row=>row.code===hidden&&row.editable===false),true);
    await call('enquiries',403,staff,enquiry);
    await call('enquiries/'+hidden+'/notes',403,staff,note);
    assert.equal((await patch('staff-roles/'+enquiryViewer.id,admin,{name:'Enquiry viewer',permissions:['enquiries.view_own']})).status,200);
    const ownLeads=(await call('enquiries',200,staff)).data;
    assert(ownLeads.some(row=>row.code===code && row.editable===false));
    assert(!ownLeads.some(row=>row.code===hidden));
    await call('enquiries/'+code+'/notes',403,staff,note);
    assert.equal((await patch('staff/'+sid+'/permissions',admin,{canAdmit:true,canEnquire:true,canCollectFees:false})).status,200);
    await call('tuition/manual',404,other,payment);
    await call('tuition/manual',400,admin,{...payment,confirmed:false});
    assert.equal((await call('tuition/manual',201,admin,payment)).data.remaining,10000);
    await call('tuition/manual',409,admin,{...payment,reference:'cash-001'});
    const partial=await report('&status=partial&view=dashboard');
    assert.equal(partial.totals.paid,2345);
    assert.equal(partial.totals.remaining,10000);
    const revision={action:'delete',confirmed:true,version:0,studentId:child.id,installmentId:payment.installmentId,reason:'Duplicate schedule',expectedPaid:2345};
    for(const c of [guardianSession.cookie,teacherSession,staff,owner.cookie])await call('tuition/revise',403,c,revision);
    await call('tuition/revise',404,other,revision);
    await call('tuition/revise',409,admin,revision);
    await call('tuition/revise',400,admin,{...revision,action:'edit',due:'2027-02-01',amount:'10'});
    const concurrent=await Promise.all(['UPI','BANK'].map(channel=>fetch(origin+'/tuition/manual',{method:'POST',headers:{Origin:origin,Cookie:admin,'Content-Type':'application/json'},body:JSON.stringify({...payment,channel,amount:'100.00',reference:channel+'-222'})})));
    assert.deepEqual(concurrent.map(r=>r.status).sort(),[201,409]);
    const ledger=(await call(path,200,guardianSession.cookie)).data.fees[0].payments;
    assert.equal(ledger.length,2);
    const ordered=[...ledger].sort((a,b)=>a.receiptNumber-b.receiptNumber);
    assert.equal(ordered[1].receiptNumber,ordered[0].receiptNumber+1);
    assert.deepEqual(ordered.map(p=>p.remainingPaise),[10000,0]);
    assert.equal(ordered[0].studentCode,child.enrollment);
    assert.equal(ordered[0].scheduledPaise,12345);
    assert.equal(ordered[0].studentName,sibling.name);
    await verify(child.enrollment,sibling.mobile,pass);
    const receiptLogin=await byId('demo',child.enrollment,pass);
    const childPayments=(await call(path,200,receiptLogin.cookie)).data.fees[0].payments;
    assert.deepEqual(childPayments,ledger);
    const adminPayments=(await call(path,200,admin)).data.fees[0].payments;
    assert.deepEqual(adminPayments.map(p=>p.receiptNumber),ledger.map(p=>p.receiptNumber));
    assert(ledger.every(p=>!('reference' in p)));
    await call('tuition/revise',409,admin,{...revision,expectedPaid:12345});
    const extraFee={amount:'60',due:'2027-02-05'};
    await call(path+'/update',201,admin,{fees:[extraFee]});
    const extraFeeId=(await call(path,200,admin)).data.fees.find(f=>f.due===extraFee.due).id;
    const updateFee={...revision,expectedPaid:0,installmentId:extraFeeId,action:'edit',amount:'77.65',due:'2027-02-06'};
    await call('tuition/revise',400,admin,{...updateFee,reason:' '});
    await call('tuition/revise',409,admin,{...updateFee,due:'2027-02-01'});
    await call('tuition/revise',201,admin,updateFee);
    await call('tuition/revise',409,admin,updateFee);
    const updatedFee=(await call(path,200,guardianSession.cookie)).data.fees.find(f=>f.id===extraFeeId);
    assert.equal(updatedFee.paise,7765);
    assert.equal(updatedFee.due,updateFee.due);
    await call('tuition/revise',201,admin,{...revision,version:1,expectedPaid:0,installmentId:extraFeeId});
    await call('tuition/manual',404,admin,{...payment,installmentId:extraFeeId,version:2,reference:'archived'});
    assert.equal((await call(path,200,guardianSession.cookie)).data.fees.length,1);
    await call(path+'/update',201,admin,{fees:[{...extraFee,due:updateFee.due}]});
    const statement=await report('&view=export');
    assert.equal(statement.count,2);
    assert.equal(statement.totals.scheduled,18345);
    assert.equal(statement.totals.remaining,6000);
    assert.equal(statement.totals.paid,12345);
    assert.equal((await report('&status=paid&to=2027-02-01')).count,1);
    assert.equal((await report('&status=missing')).count,0);
    await call(path+'/update',201,admin,{fees:[{amount:'10.01',due:'2001-01-01'}]});
    const oldBill=await report('&status=overdue&to=2001-01-01');
    assert.equal(oldBill.totals.overdue,1001);
    const pastPayment={...payment,amount:'3.02',reference:'Old-fee-113',installmentId:oldBill.rows[0].id};
    await call('tuition/manual',201,admin,pastPayment);
    assert.equal((await report('&status=overdue&to=2001-01-01')).totals.overdue,699);
    assert.equal((await report('&view=dashboard&status=received')).totals.paid,12647);
    assert.equal((await report('&status=received')).count,2);
    await call('tuition/revise',201,admin,{...revision,action:'edit',due:'2027-02-02',amount:'150',expectedPaid:12345});
    const snapshot=(await call(path,200,guardianSession.cookie)).data.fees.find(f=>f.id===payment.installmentId).payments;
    assert.deepEqual(snapshot,ledger);
    await call('tuition/revise',201,admin,{...revision,action:'edit',version:1,due:'2027-02-01',amount:'123.45',expectedPaid:12345});
    const resultImport={exam:'Imported JEE practice',csv:'studentId,score,maximum\n'+child.enrollment+',75,100',confirmed:false};
    await call('results/import',403,guardianSession.cookie,resultImport);
    assert((await call('results/import',201,other,resultImport)).data.rows[0].error);
    assert.equal((await call('results/import',201,admin,resultImport)).data.rows[0].error,'');
    assert(!(await call(path,200,receiptLogin.cookie)).data.results.some(r=>r.exam===resultImport.exam));
    await call('results/import',409,admin,{...resultImport,confirmed:true,csv:resultImport.csv+'\nUNKNOWN,80,100'});
    assert.equal((await call('results/import',201,admin,{...resultImport,confirmed:true})).data.count,1);
    await call('results/import',409,admin,{...resultImport,confirmed:true});
    assert((await call(path,200,guardianSession.cookie)).data.results.some(r=>r.exam===resultImport.exam&&r.score===75));
    const importedNotices=(await call('exam-notices',200,guardianSession.cookie)).data.filter(n=>n.imported&&n.title===resultImport.exam);
    assert.equal(importedNotices.length,1);
    assert.equal(importedNotices[0].kind,'result');
    await call('exam-notices/read',201,guardianSession.cookie,{ids:[importedNotices[0].id]});
    assert.equal((await call('exam-notices',200,guardianSession.cookie)).data.find(n=>n.id===importedNotices[0].id)?.read,true);
    const published=(await call('results/students/'+child.id,200,admin)).data.find(r=>r.exam===resultImport.exam);
    const correction={resultId:published.id,previousScore:75,previousMaximum:100,score:92,maximum:100,reason:'Corrected answer key'};
    await call('results/correct',403,guardianSession.cookie,correction);
    await call('results/correct',404,other,correction);
    await call('results/correct',201,admin,correction);
    await call('results/correct',409,admin,{...correction,score:95});
    await call('results/'+published.id+'/history',403,guardianSession.cookie);
    await call('results/'+published.id+'/history',404,other);
    const revisions=(await call('results/'+published.id+'/history',200,admin)).data;
    assert.equal(revisions.length,1);
    assert.equal(revisions[0].previousScore,75);
    assert.equal(revisions[0].score,92);
    assert.equal(revisions[0].reason,correction.reason);
    assert((await call(path,200,guardianSession.cookie)).data.results.some(r=>r.exam===resultImport.exam&&r.score===92));
    console.log('Result correction, audit history and family visibility passed');
    console.log('Result publishing, family visibility and academy isolation passed');
    console.log('Fee report, scope, installments, filters and paid totals passed');
    const cash={gateway:'Cashfree',appId:'fixture',secretKey:random()};
    for(const c of [guardianSession.cookie,teacherSession,staff,owner.cookie])await call('tuition/gateway',403,c,cash);
    await call('tuition/gateway',400,admin,{...cash,environment:'live'});
    await call('integrations',400,admin,{provider:'Cashfree',label:'test',apiKey:'x',environment:'live'});
    await call('tuition/gateway',201,admin,cash);
    const razor={gateway:'Razorpay',keyId:'rzp_test_demo',keySecret:random(),webhookSecret:random()};
    const {testCheckout}=await import('./sandbox-checkout.mjs');
    await testCheckout({call,origin,admin,student:receiptLogin.cookie,parent:guardianSession.cookie,teacher:teacherSession,fee:pastPayment.installmentId,cash,razor});
    assert.equal((await report('&status=overdue&to=2001-01-01')).totals.overdue,699);
    const gateways=async c=>(await call('workspace',200,c)).data.integrations.filter(i=>i.provider==='Tuition sandbox');
    assert.deepEqual((await gateways(admin)).map(i=>i.label),['Razorpay']);
    assert.deepEqual(await gateways(other),[]);
    const refundPayment=adminPayments[0];
    const requestRefund={action:'request',paymentId:refundPayment.id,amount:'1.00',reason:'Duplicate collection correction',confirmed:true};
    for(const c of [guardianSession.cookie,receiptLogin.cookie,teacherSession,staff,owner.cookie])await call('tuition/refund',403,c,requestRefund);
    await call('tuition/refund',404,other,requestRefund);
    const pendingRefund=(await call('tuition/refund',201,admin,requestRefund)).data;
    await call('tuition/refund',409,admin,{...requestRefund,amount:'99999'});
    const finish={action:'complete',refundId:pendingRefund.id,reference:'RETURN-001',confirmed:true};
    const beforeRefund=(await call(path,200,guardianSession.cookie)).data.fees.find(f=>f.id===payment.installmentId);
    assert.equal(beforeRefund.payments.find(p=>p.id===refundPayment.id).refundedPaise,0);
    await Promise.all([call('tuition/refund',201,admin,finish),call('tuition/refund',201,admin,finish)]);
    const afterRefund=(await call(path,200,guardianSession.cookie)).data.fees.find(f=>f.id===payment.installmentId);
    assert.equal(afterRefund.payments.find(p=>p.id===refundPayment.id).refundedPaise,100);
    assert.equal(afterRefund.payments.find(p=>p.id===refundPayment.id).refunds[0].status,'COMPLETED');
    await call('tuition/refund',409,admin,{action:'cancel',refundId:pendingRefund.id,confirmed:true});
    assert.equal((await report('&view=export')).totals.paid,12547);
    const cancelRefund=(await call('tuition/refund',201,admin,requestRefund)).data;
    await call('tuition/refund',201,admin,{action:'cancel',refundId:cancelRefund.id,confirmed:true});
    await call('tuition/refund',409,admin,{...finish,refundId:cancelRefund.id,reference:'RETURN-002'});
    console.log('Refund reservations, replay, net totals, family history and permissions passed');
    console.log('Manual tuition, concurrency, private references and gateway scope passed');
    await call(path+'/update',201,admin,{fees:[{amount:'50000',due:'2027-04-15'}]});
    const reconciliationFee=(await call(path,200,admin)).data.fees.find(f=>f.due==='2027-04-15');
    assert.equal(reconciliationFee.payments.length,0);
    const reconciliationReport=async()=> (await call('tuition/register?q='+encodeURIComponent(child.enrollment)+'&from=2027-04-01&to=2027-04-30',200,admin)).data;
    assert.equal((await reconciliationReport()).totals.paid,0);
    await call('tuition/manual',201,admin,{...payment,installmentId:reconciliationFee.id,amount:'2000',reference:'Phase17-first-collection'});
    const reconciliationTotals=(await reconciliationReport()).totals;
    assert.equal(reconciliationTotals.scheduled,5000000);
    assert.equal(reconciliationTotals.paid,200000);
    assert.equal(reconciliationTotals.remaining,4800000);
    for(const cookie of [admin,guardianSession.cookie,receiptLogin.cookie]){
      const fee=(await call(path,200,cookie)).data.fees.find(f=>f.id===reconciliationFee.id);
      assert.equal(fee.payments.length,1);
      assert.equal(fee.payments[0].remainingPaise,4800000);
      assert.equal(fee.payments[0].scheduledPaise,5000000);
    }
    console.log('INR 50,000 scheduled, 2,000 collected and 48,000 remaining reconciled across report and family receipts');
    assert.equal((await call('students',200,guardianSession.cookie)).data.length,2);
    await call(path+'/update',403,guardianSession.cookie,{batchId:created.id});
    await call(path+'/update',400,admin,{batchId:before.batches[0].id});
    await call(path+'/update',409,admin,{fees:sibling.fees});
    await call(path+'/update',409,admin,{guardianId:result.guardianId,guardianEmail:student.guardianEmail});
    await call(path+'/update',201,admin,{batchId:workspace.batches.find(b=>b.id!==created.id).id});
    const moved=(await call(path,200,admin)).data;
    assert.equal(moved.history.length,2);
    assert.equal(moved.enrollment,child.enrollment);
    assert.equal(moved.history.filter(h=>!h.ended).length,1);
    const second=admissions[0].data.guardianId;
    await verify(second,student.guardianMobile,guardianPass);
    await call(path+'/update',201,admin,{guardianId:second,guardianEmail:'guardian0@example.test'});
    const secondSession=await byId('demo',second,guardianPass);
    assert.equal((await call(path,200,secondSession.cookie)).data.guardians.length,2);
    const faculty=await login('demo','faculty');
    await call('papers/defaults',403,admin);
    await call('papers/defaults',403,owner.cookie);
    const facultyTemplates=(await call('papers/defaults',200,faculty)).data;
    assert.equal(facultyTemplates.instituteType,null);
    assert(Array.isArray(facultyTemplates.templates));
    assert.equal(facultyTemplates.templates.length,0);
    assert(facultyTemplates.templates.every(item=>item.subject&&Number.isInteger(item.marks)&&Number.isInteger(item.penalty)));
    const visible=(await call('students',200,faculty)).data;
    assert(visible.some(row=>row.id===child.id));
    const jpeg=await (await import('sharp')).default({create:{width:120,height:150,channels:3,background:'#635BDF'}}).jpeg().toBuffer();
    const card={address:'Fixture address',photo:'data:image/jpeg;base64,'+jpeg.toString('base64')};
    await call(path+'/update',403,faculty,card);
    await call(path+'/update',403,guardianSession.cookie,card);
    await call(path+'/update',404,other,card);
    await call(path+'/update',400,admin,{...card,photo:'data:image/jpeg;base64,AAAA'});
    await call(path+'/update',201,admin,card);
    const palette={cardPrimary:'#104860',cardSecondary:'#00BFFF',cardText:'#FFFFFF'};
    const reset={cardPrimary:null,cardSecondary:null,cardText:null};
    for(const cookie of [owner.cookie,guardianSession.cookie,faculty,staff,await login('demo','student')]){
      await call('students/card-colors',403,cookie,palette);
    }
    await call('students/card-colors',400,admin,{...palette,cardText:'wrong'});
    await call('students/card-colors',400,admin,{...palette,tenantId:'other'});
    const beforeColor=(await call('session',200,admin)).data.branding;
    await call('students/card-colors',201,admin,palette);
    assert.deepEqual((await call('session',200,admin)).data.branding,beforeColor);
    assert.deepEqual((await call('students/'+before.students[0].id,200,other)).data.cardColors,reset);
    assert.deepEqual((await call('students/'+result.id,200,admin)).data.cardColors,palette);
    const savedCard=(await call(path,200,guardianSession.cookie)).data;
    assert.deepEqual(savedCard.cardColors,palette);
    await call('students/card-colors',201,admin,reset);
    assert.deepEqual((await call(path,200,admin)).data.cardColors,reset);
    console.log('Admin-only card colors, academy isolation and reset passed');
    assert.equal(savedCard.address,card.address);
    assert.equal(savedCard.member.user.mobile,sibling.mobile);
    assert([student.mobile,student.guardianMobile].includes(savedCard.cardGuardian.mobile));
    assert(savedCard.guardians.every(g=>!('mobile' in g.member.user)));
    assert(savedCard.photo.startsWith('data:image/jpeg;base64,'));
    await call(path+'/update',201,admin,{address:'New address'});
    assert.equal((await call(path,200,admin)).data.photo,savedCard.photo);
    const restricted=(await call(path,200,faculty)).data;
    for(const field of ['fees','guardians','cardGuardian','photo','address','birthDate','history'])assert(!(field in restricted));
    assert.deepEqual(Object.keys(restricted.member.user),['name']);
    await call('students/'+result.id,404,faculty);
    await call(path+'/update',201,admin,{address:'',photo:null});
    assert.equal((await call(path,200,admin)).data.photo,null);
    const inactive='student-status/'+result.id;
    const remove={version:0,reason:'Withdrawn',confirmed:true};
    const restore={version:1,confirmed:true};
    const active=(await byId('demo',result.enrollment,pass)).cookie;
    const existing=(await call('students/'+result.id,200,admin)).data;
    const resetRequest={academy:'demo',kind:'reset',identifier:result.enrollment,mobile:student.mobile};
    // Fast machines can reach this second reset inside the real OTP cooldown.
    if (Date.now() < nextStudentResetAt)
      await new Promise(resolve => setTimeout(resolve, nextStudentResetAt - Date.now()));
    const stale=(await call('otp',200,null,resetRequest)).data;
    for(const cookie of [staff,faculty,guardianSession.cookie,active,admin,other]){
      await call('student-status',403,cookie);
      await call(inactive+'/reactivate',403,cookie,restore);
    }
    for(const cookie of [staff,faculty,guardianSession.cookie,active,owner.cookie])
      await call(inactive+'/deactivate',403,cookie,remove);
    await call(inactive+'/deactivate',404,other,remove);
    await call(inactive+'/deactivate',400,admin,{...remove,confirmed:false});
    await call(inactive+'/deactivate',201,admin,remove);
    assert.equal(await isolated.enrollmentPeriod.count({where:{tenantId:auditDemoTenant.id,studentId:result.id,ended:null}}),0);
    await call(inactive+'/deactivate',409,admin,remove);
    await call('session',401,active);
    await byId('demo',result.enrollment,pass,401);
    await call('otp',400,null,resetRequest);
    await call('students/'+result.id,404,admin);
    await call('students/'+result.id+'/update',404,admin,{address:'blocked'});
    assert.equal((await call('students',200,guardianSession.cookie)).data.length,1);
    const queue=(await call('student-status?q='+result.enrollment,200,owner.cookie)).data;
    assert.equal(queue.total,1);
    assert.equal(queue.rows[0].slug,'demo');
    assert.equal(queue.rows[0].code,result.enrollment);
    assert(!('mobile' in queue.rows[0]));
    await call(inactive+'/reactivate',403,admin,restore);
    await call(inactive+'/reactivate',201,owner.cookie,restore);
    assert.equal(await isolated.enrollmentPeriod.count({where:{tenantId:auditDemoTenant.id,studentId:result.id,ended:null}}),1);
    await call(inactive+'/reactivate',409,owner.cookie,restore);
    await call(inactive+'/deactivate',409,admin,remove);
    await call('confirm',401,null,{ticket:stale.ticket,code:stale.mockCode,password:random()});
    await call('session',401,active);
    await byId('demo',result.enrollment,pass);
    const restored=(await call('students/'+result.id,200,admin)).data;
    assert.deepEqual(restored,{...existing,history:restored.history,statusVersion:2});
    assert.equal(restored.history.length,existing.history.length+1);
    assert.equal((await call('student-status',200,owner.cookie)).data.total,0);
    console.log('Student deactivation, family scoping, session removal and owner-only restoration passed');
    console.log('Card update, restricted portrait access and removal passed');
    console.log('Scoped profiles, shared guardian, CSV validation, installment and transfer checks passed');
    console.log('Staff activation, scoped enquiries, follow-up history and single conversion passed');
    console.log('Integration metadata and tenant boundaries passed');
    console.log('Origin, strict inputs, duplicate batch, scoped admission, password and unrelated-user checks passed');
    const additionalSubjects = [];
    for (const name of ['Chemistry plan', 'Math plan', 'Biology plan', 'English plan']) {
      additionalSubjects.push((await call('academics',201,admin,{kind:'subject',name})).data.id);
    }
    const plan = {yearId:upcomingYear.id,batchId:created.id,startsOn:'2190-01-10',endsOn:'2190-03-31',subjects:[
      {subjectId:assignment.subjectId,memberId:teacher.id},
      {subjectId:additionalSubjects[0],memberId:replacement.id},
      {subjectId:additionalSubjects[1],memberIds:[teacher.id,replacement.id]},
      ...additionalSubjects.slice(2).map(subjectId=>({subjectId})),
    ]};
    await call('academics/batch-plan',403,teacherSession,plan);
    await call('academics/batch-plan',400,other,plan);
    await call('academics/batch-plan',400,admin,{...plan,subjects:[...plan.subjects,{subjectId:foreign.subjects[0].id}]});
    await call('academics/batch-plan',201,admin,plan);
    await call('academics/batch-plan',201,admin,plan);
    const batchPlan=(await call('academics',200,admin)).data;
    assert.equal(batchPlan.assignments.filter(a=>a.yearId===plan.yearId&&a.batchId===plan.batchId).length,5);
    const teachers=batchPlan.teaching.filter(a=>a.yearId===plan.yearId&&a.batchId===plan.batchId);
    assert(teachers.some(t=>t.memberId===teacher.id)&&teachers.some(t=>t.memberId===replacement.id));
    assert.equal(teachers.filter(t=>t.subjectId===additionalSubjects[1]).length,2);
    assert.equal(typeof batchPlan.batches.find(b=>b.id===created.id).activeStudents,'number');
    const slot={action:'schedule',assignmentId:teachers.find(t=>t.memberId===replacement.id).id,firstDate:'2190-01-11',lastDate:'2190-01-11',startTime:'11:00',endTime:'12:00'};
    await call('timetable',400,admin,{...slot,firstDate:'2190-01-09',lastDate:'2190-01-09'});
    await call('timetable',201,admin,slot);
    await call('academics/batch-plan',409,admin,{...plan,startsOn:'2190-01-12'});
    const {action:_,...single}=slot;
    const weeklyPlan={...single,firstDate:'2190-01-10',lastDate:'2190-01-17',weekdays:[new Date('2190-01-10').getUTCDay(),new Date('2190-01-11').getUTCDay()]};
    await call('timetable/preview-weekly',400,admin,{...weeklyPlan,weekdays:[1,1]});
    await call('timetable/preview-weekly',403,teacherSession,weeklyPlan);
    for(const [identifier,mobile,oldPassword] of [
      [verified.enrollment,resendInput.mobile,pass],
      [verified.guardianId,resendInput.guardianMobile,guardianPass],
      [teacher.code,teacherInput.mobile,pass],
    ]){
      const session=(await byId('demo',identifier,oldPassword)).cookie;
      const request={academy:'demo',identifier,mobile,kind:'reset'};
      await call('otp',400,null,{...request,kind:'activate'});
      const otp=(await call('otp',200,null,request)).data;
      assert.equal(otp.last4,mobile.slice(-4));
      await call('otp',429,null,request);
      const change={ticket:otp.ticket,code:otp.mockCode,password:random()};
      await call('confirm',200,null,change);
      await call('confirm',401,null,change);
      await call('session',401,session);
      await byId('demo',identifier,oldPassword,401);
      await byId('demo',identifier,change.password);
    }
    console.log('Student, parent and faculty setup, recovery cooldown, replay and session revocation passed');
    await call('timetable/schedule-weekly',404,other,weeklyPlan);
    const previewWeekly=(await call('timetable/preview-weekly',201,admin,weeklyPlan)).data;
    assert(previewWeekly.conflicts.some(c=>c.date==='2190-01-11'));
    assert(previewWeekly.suggestions.length>0);
    const beforeWeekly=await isolated.weeklyLesson.count({where:{assignmentId:slot.assignmentId}});
    await call('timetable/schedule-weekly',409,admin,weeklyPlan);
    assert.equal(await isolated.weeklyLesson.count({where:{assignmentId:slot.assignmentId}}),beforeWeekly);
    const freeWeekly={...weeklyPlan,startTime:'12:00',endTime:'13:00'};
    assert.deepEqual((await call('timetable/preview-weekly',201,admin,freeWeekly)).data.conflicts,[]);
    const booked=(await call('timetable/schedule-weekly',201,admin,freeWeekly)).data;
    assert.equal(booked.ids.length,2);
    await call('timetable/schedule-weekly',409,admin,freeWeekly);
    assert.equal(await isolated.weeklyLesson.count({where:{assignmentId:slot.assignmentId}}),beforeWeekly+2);
    console.log('Batch plan multi-subject, faculty, idempotency, date boundaries and isolation passed');
    const abandoned=(await call('admission-work-drafts',201,staff,{draft:JSON.stringify({name:'Cancelled walk-in',mobile:'9876543277',batchId:pricedBatch.id})})).data;
    await call('admission-work-drafts/'+abandoned.id+'/cancel',409,other,{confirmed:true,reason:'Enrolled elsewhere'});
    await call('admission-work-drafts/'+abandoned.id+'/cancel',400,admin,{confirmed:false,reason:'Enrolled elsewhere'});
    await call('admission-work-drafts/'+abandoned.id+'/cancel',201,admin,{confirmed:true,reason:'Enrolled elsewhere'});
    await call('admission-work-drafts/'+abandoned.id,409,staff);
    const earlier=(await call('admission-discounts',201,staff,{batchId:pricedBatch.id,studentMobile:'9876543278',amount:'10.00',reason:'Earlier request'})).data;
    await call('admission-work-drafts/adopt/'+earlier.id,409,other,{});
    const adopted=(await call('admission-work-drafts/adopt/'+earlier.id,201,admin,{})).data;
    assert.equal((await call('admission-work-drafts/adopt/'+earlier.id,201,staff,{})).data.id,adopted.id);
    assert.equal((await call('admission-work-drafts/'+adopted.id,200,staff)).data.draft.batchId,pricedBatch.id);
    await call('admission-work-drafts/'+adopted.id+'/cancel',201,staff,{confirmed:true,reason:'Enrolled elsewhere'});
    const pricedAdmission={name:'Discount admission',mobile:discountRequest.studentMobile,batchId:pricedBatch.id,
      guardianName:'Discount parent',guardianMobile:'9876543288',totalFee:'850.00',discountAmount:'150.25',
      discountApprovalId:approval.id,workDraftId:work.id,fees:[{amount:'850.00',due:'2027-03-01'}]};
    await call('students/verification/send',403,staff,{...pricedAdmission,mobile:'9876543289'});
    const discountDraft=(await call('students/verification/send',201,staff,pricedAdmission)).data;
    const discounted=(await call('students/verification/complete',201,staff,{id:discountDraft.id,
      studentCode:'123456',parentCode:'123456'})).data;
    const discountedProfile=(await call('students/'+discounted.id,200,admin)).data;
    assert.equal(discountedProfile.listFeePaise,100025);
    assert.equal(discountedProfile.discountPaise,15025);
    assert.equal(discountedProfile.netFeePaise,85000);
    assert.equal(discountedProfile.admittedBy,'Counsellor');
    assert.equal(discountedProfile.fees.reduce((sum,fee)=>sum+fee.paise,0),85000);
    assert.equal((await call('students/my-admissions',200,staff)).data.some(row=>row.id===discounted.id&&row.mine),true);
    assert.equal((await call('students/my-admissions',200,admin)).data.some(row=>row.id===discounted.id&&row.admittedBy==='Counsellor'),true);
    assert.equal((await call('students/my-admissions',200,other)).data.some(row=>row.id===discounted.id),false);
    await call('admission-discounts/'+approval.id+'/draft',409,staff);
    assert.equal(discountedProfile.discountReason,'Merit scholarship');
    assert.equal((await call('admission-discounts',200,staff)).data.length,0);
    const monthParts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit'}).formatToParts(new Date());
    const reportMonth=monthParts.find(part=>part.type==='year').value+'-'+monthParts.find(part=>part.type==='month').value;
    const reportPath='admission-discounts/report?month='+reportMonth;
    await call(reportPath,403,staff);
    await call(reportPath,403,owner.cookie);
    assert.equal((await call(reportPath,200,other)).data.rows.length,0);
    const discountRows=(await call(reportPath,200,admin)).data.rows;
    assert(discountRows.some(row=>row.program===pricedBatch.program&&row.actor==='Counsellor'&&row.source==='Staff approval'&&row.discountPaise===15025&&row.admissions===1));
    assert.equal(discountRows.filter(row=>row.actor==='Counsellor').reduce((sum,row)=>sum+row.discountPaise,0),15025);
    assert.equal((await call('admission-discounts/report?month=2000-01',200,admin)).data.rows.length,0);
    const directAdmission={name:'Direct discount student',mobile:'9876543266',batchId:pricedBatch.id,
      guardianName:'Direct discount parent',guardianMobile:'9876543267',totalFee:'900.25',discountAmount:'100.00',
      discountReason:'Admin scholarship',fees:[{amount:'900.25',due:'2027-03-02'}]};
    const directDraft=(await call('students/verification/send',201,admin,directAdmission)).data;
    const directStudent=(await call('students/verification/complete',201,admin,{id:directDraft.id,
      studentCode:'123456',parentCode:'123456'})).data;
    assert.equal((await call('students/'+directStudent.id,200,admin)).data.discountPaise,10000);
    const combinedRows=(await call(reportPath,200,admin)).data.rows;
    assert(combinedRows.some(row=>row.program===pricedBatch.program&&row.source==='Admin direct'&&row.discountPaise===10000&&row.admissions===1));
    await call('tuition/program-report?period=week',403,staff);
    await call('tuition/program-report?period=month',403,owner.cookie);
    const programBefore=(await call('tuition/program-report?period=week',200,admin)).data.rows.find(row=>row.program===pricedBatch.program);
    const balancedDraft=(await call('students/verification/send',201,admin,{name:'Balanced schedule',mobile:'9876543250',batchId:pricedBatch.id,
      guardianName:'Balanced parent',guardianMobile:'9876543251'})).data;
    const balancedStudent=(await call('students/verification/complete',201,admin,{id:balancedDraft.id,studentCode:'123456',parentCode:'123456'})).data;
    const balanceProfile=(await call('students/'+balancedStudent.id,200,admin)).data;
    assert.equal(balanceProfile.admissionProgram,pricedBatch.program);
    assert.equal(balanceProfile.fees.length,2);
    assert.equal(balanceProfile.fees.reduce((sum,item)=>sum+item.paise,0),100025);
    const [firstFee,secondFee]=balanceProfile.fees;
    await call('tuition/revise',400,admin,{action:'edit',studentId:balancedStudent.id,installmentId:firstFee.id,
      version:0,expectedPaid:0,confirmed:true,reason:'Balance correction',due:firstFee.due,amount:'550.12'});
    await call('tuition/revise',404,admin,{action:'edit',studentId:balancedStudent.id,installmentId:firstFee.id,
      version:0,expectedPaid:0,confirmed:true,reason:'Foreign offset',due:firstFee.due,amount:'550.12',
      offset:{installmentId:payment.installmentId,version:0,expectedPaid:0}});
    await call('tuition/revise',201,admin,{action:'edit',studentId:balancedStudent.id,installmentId:firstFee.id,
      version:0,expectedPaid:0,confirmed:true,reason:'Balance correction',due:firstFee.due,amount:'550.12',
      offset:{installmentId:secondFee.id,version:0,expectedPaid:0}});
    const balancedFees=(await call('students/'+balancedStudent.id,200,admin)).data.fees;
    assert.equal(balancedFees.reduce((sum,item)=>sum+item.paise,0),100025);
    assert.deepEqual(balancedFees.map(item=>item.paise),[55012,45013]);
    const received=(await call('tuition/manual',201,admin,{studentId:balancedStudent.id,installmentId:firstFee.id,
      version:1,amount:'100.00',channel:'CASH',reference:'PROG-001',confirmed:true})).data;
    const paidProfile=(await call('students/'+balancedStudent.id,200,admin)).data;
    const receiptSnapshot=paidProfile.fees.find(item=>item.id===firstFee.id).payments.find(item=>item.id===received.id);
    assert.equal(receiptSnapshot.programName,pricedBatch.program);
    assert.equal(receiptSnapshot.programFeePaise,100025);
    assert.equal(receiptSnapshot.discountPaise,0);
    assert.equal(receiptSnapshot.netFeePaise,100025);
    assert.equal((await setFee(admin,programId,'1200.25')).status,200);
    const historicalDiscount=(await call('students/'+discounted.id,200,admin)).data;
    assert.equal(historicalDiscount.listFeePaise,100025);
    assert.equal(historicalDiscount.discountPaise,15025);
    assert.equal(historicalDiscount.netFeePaise,85000);
    assert.equal(historicalDiscount.fees.reduce((sum,fee)=>sum+fee.paise,0),85000);
    const historicalReceipt=(await call('students/'+balancedStudent.id,200,admin)).data.fees
      .flatMap(fee=>fee.payments).find(item=>item.id===received.id);
    assert.equal(historicalReceipt.programFeePaise,100025);
    assert.equal(historicalReceipt.netFeePaise,100025);
    assert.equal((await call('students/admission-programs',200,admin)).data.find(row=>row.batchId===pricedBatch.id).standardFeePaise,120025);
    await call('tuition/revise',400,admin,{action:'delete',studentId:balancedStudent.id,installmentId:secondFee.id,
      version:1,expectedPaid:0,confirmed:true,reason:'Merge remaining dues'});
    await call('tuition/revise',201,admin,{action:'delete',studentId:balancedStudent.id,installmentId:secondFee.id,
      version:1,expectedPaid:0,confirmed:true,reason:'Merge remaining dues',
      offset:{installmentId:firstFee.id,version:1,expectedPaid:10000}});
    const merged=(await call('students/'+balancedStudent.id,200,admin)).data.fees;
    assert.equal(merged.length,1);
    assert.equal(merged[0].paise,100025);
    const programAfter=(await call('tuition/program-report?period=week',200,admin)).data.rows.find(row=>row.program===pricedBatch.program);
    assert.equal(programAfter.admissions,programBefore.admissions+1);
    assert.equal(programAfter.knownFeeAdmissions,programBefore.knownFeeAdmissions+1);
    assert.equal(programAfter.collected,programBefore.collected+10000);
    assert.equal(programAfter.remaining,programAfter.scheduled-programAfter.collected);
    assert.equal((await call('tuition/program-report?period=week',200,other)).data.rows.some(row=>row.program===pricedBatch.program),false);
    assert.equal((await call(reportPath,200,other)).data.rows.length,0);
    assert.equal((await call('admission-work-drafts',200,staff)).data.some(row=>row.id===work.id),false);
    await call('admission-work-drafts/'+work.id,409,staff);
    await call('students/verification/send',409,staff,{...pricedAdmission,mobile:'9876543287'});
    const staffStatus=async(cookie,code,active)=>fetch(origin+'/staff/'+code+'/status',{
      method:'PATCH',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({active}),
    });
    assert.equal((await staffStatus(staff,sid,false)).status,403);
    assert.equal((await staffStatus(other,sid,false)).status,400);
    assert.equal((await staffStatus(admin,sid,false)).status,200);
    await call('session',401,staff);
    await byId('demo',sid,pass,401);
    assert.equal((await isolated.membership.findFirstOrThrow({where:{user:{email:employee.email}}})).disabledAt instanceof Date,true);
    assert.equal((await staffStatus(admin,sid,false)).status,200);
    assert.equal(await isolated.auditEvent.count({where:{action:'STAFF_DEACTIVATED_'+sid}}),1);
    assert.equal((await staffStatus(admin,sid,true)).status,200);
    assert.equal((await isolated.membership.findFirstOrThrow({where:{user:{email:employee.email}}})).disabledAt,null);
    assert((await byId('demo',sid,pass)).cookie);
    assert.equal(await isolated.auditEvent.count({where:{action:'STAFF_REACTIVATED_'+sid}}),1);
    const { TOTP, Secret } = createRequire(import.meta.url)('otpauth');
    await call('totp/setup',403,await login('demo','student'),{});
    const totpSetup=(await call('totp/setup',200,owner.cookie,{})).data;
    assert.match(totpSetup.uri,/^otpauth:\/\/totp\//);
    assert.equal(totpSetup.secret.length,32);
    const appCode=new TOTP({secret:Secret.fromBase32(totpSetup.secret),digits:6,period:30}).generate();
    await call('totp/confirm',401,owner.cookie,{code:appCode==='000000'?'111111':'000000'});
    const activated=(await call('totp/confirm',200,owner.cookie,{code:appCode})).data;
    assert.equal(activated.codes.length,10);
    assert.equal((await call('devices',200,owner.cookie)).data.authenticatorEnabled,true);
    await call('totp/setup',400,owner.cookie,{});
    const totpLogin=(await call('login',200,null,{academy:'platform',identifier:'owner@cohortos.test',password:env.DEMO_PASSWORD})).data;
    assert.equal(totpLogin.authenticator,true);
    assert(!totpLogin.mockCode);
    await call('mfa',401,null,{ticket:totpLogin.ticket,code:appCode});
    assert((await call('mfa',200,null,{ticket:totpLogin.ticket,code:activated.codes[0]})).cookie);
    const secondTotpLogin=(await call('login',200,null,{academy:'platform',identifier:'owner@cohortos.test',password:env.DEMO_PASSWORD})).data;
    await call('mfa',401,null,{ticket:secondTotpLogin.ticket,code:activated.codes[0]});
    assert((await call('mfa',200,null,{ticket:secondTotpLogin.ticket,code:activated.codes[1]})).cookie);
    const lockedChallenge=(await call('login',200,null,{academy:'platform',identifier:'owner@cohortos.test',password:env.DEMO_PASSWORD})).data;
    for(let attempt=0;attempt<5;attempt++) await call('mfa',401,null,{ticket:lockedChallenge.ticket,code:'not-a-code'});
    await call('login',401,null,{academy:'platform',identifier:'owner@cohortos.test',password:env.DEMO_PASSWORD});
    assert.equal(await isolated.companyAuditEvent.count({where:{action:'AUTHENTICATOR_LOCKED'}}),1);
    const lockedOwner=(await isolated.user.findUniqueOrThrow({where:{email:'owner@cohortos.test'},select:{id:true}})).id;
    const lockKey=createHmac('sha256',env.JWT_SECRET).update(JSON.stringify(['totp-lock',lockedOwner])).digest('hex');
    await isolated.rateBucket.update({where:{key:lockKey},data:{until:new Date(0)}});
    const unlocked=(await call('login',200,null,{academy:'platform',identifier:'owner@cohortos.test',password:env.DEMO_PASSWORD})).data;
    const otherOwnerSession=(await call('mfa',200,null,{ticket:unlocked.ticket,code:activated.codes[2]})).cookie;
    assert(otherOwnerSession);
    console.log('Authenticator enrollment, replay denial, recovery codes and role access passed');
    const demoTenant=await isolated.tenant.findUniqueOrThrow({where:{slug:'demo'}});
    const demoAdmin=await isolated.user.findUniqueOrThrow({where:{email:'admin@demo.test'}});
    const adminIdentity=await isolated.publicIdentity.findFirstOrThrow({where:{tenantId:demoTenant.id,member:{userId:demoAdmin.id},kind:'AID'}});
    await isolated.user.update({where:{id:demoAdmin.id},data:{mobile:'9876543290',verified:true,mobileVerifiedAt:new Date()}});
    const adminEnrollment=(await call('totp/setup',200,admin,{})).data;
    const adminTotp=new TOTP({secret:Secret.fromBase32(adminEnrollment.secret),digits:6,period:30});
    await call('totp/confirm',200,admin,{code:adminTotp.generate()});
    await call('academies/'+demoTenant.id+'/admin-authenticators',403,admin);
    const adminList=(await call('academies/'+demoTenant.id+'/admin-authenticators',200,owner.cookie)).data;
    assert(adminList.some(row=>row.code===adminIdentity.code&&row.authenticatorEnabled&&row.recoveryMobileVerified));
    const resetBody={adminCode:adminIdentity.code,method:'VIDEO_CALL',verifierName:'Fixture verifier',
      notes:'Verified the administrator identity in an isolated fixture video call.',confirmed:true};
    await call('academies/'+demoTenant.id+'/admin-authenticator-reset',403,admin,{...resetBody,ownerCode:'000000'});
    const ownerTotp=new TOTP({secret:Secret.fromBase32(totpSetup.secret),digits:6,period:30});
    while(TOTP.counter({period:30,timestamp:Date.now()})<=
      (await isolated.user.findUniqueOrThrow({where:{email:'owner@cohortos.test'},select:{lastStep:true}})).lastStep) await wait(500);
    const freshOwnerCode=ownerTotp.generate();
    await call('academies/'+demoTenant.id+'/admin-authenticator-reset',401,owner.cookie,{...resetBody,ownerCode:freshOwnerCode==='000000'?'111111':'000000'});
    await call('academies/'+demoTenant.id+'/admin-authenticator-reset',201,owner.cookie,{...resetBody,ownerCode:freshOwnerCode});
    await call('academies/'+demoTenant.id+'/admin-authenticator-reset',401,owner.cookie,{...resetBody,ownerCode:freshOwnerCode});
    await call('session',401,admin);
    assert.equal((await isolated.user.findUniqueOrThrow({where:{id:demoAdmin.id}})).totpResetRequired,true);
    assert.equal(await isolated.authenticatorResetVerification.count({where:{tenantId:demoTenant.id,targetUserId:demoAdmin.id}}),1);
    assert.equal(await isolated.companyAuditEvent.count({where:{action:'AUTHENTICATOR_RESET:'+adminIdentity.code}}),1);
    assert.equal(await isolated.mailOutbox.count({where:{tenantId:demoTenant.id,template:'AUTHENTICATOR_RESET',deliveryScope:'LOCAL_PREVIEW'}}),1);
    admin=await login('demo','admin');
    assert.equal((await call('session',200,admin)).data.user.authenticatorResetRequired,true);
    await call('dashboard',403,admin);
    const resetReplacement=(await call('totp/setup',200,admin,{})).data;
    const replacementCode=new TOTP({secret:Secret.fromBase32(resetReplacement.secret),digits:6,period:30}).generate();
    await call('totp/confirm',200,admin,{code:replacementCode});
    assert.equal((await call('session',200,admin)).data.user.authenticatorResetRequired,false);
    await call('dashboard',200,admin);
    console.log('Owner-verified administrator reset, revocation and required re-enrollment passed');
    await call('totp/recover',403,admin,{password:env.DEMO_PASSWORD,recoveryCode:activated.codes[3]});
    await call('totp/recover',401,owner.cookie,{password:'wrong',recoveryCode:activated.codes[3]});
    await call('totp/recover',401,owner.cookie,{password:env.DEMO_PASSWORD,recoveryCode:'0'.repeat(16)});
    const recoveredOwner=(await call('totp/recover',200,owner.cookie,{password:env.DEMO_PASSWORD,recoveryCode:activated.codes[3]})).data;
    assert.match(recoveredOwner.bridgeCode,/^[a-f0-9]{16}$/);
    await call('session',401,otherOwnerSession);
    assert.equal((await call('session',200,owner.cookie)).data.user.authenticatorResetRequired,true);
    await call('academies/'+demoTenant.id+'/admin-authenticators',403,owner.cookie);
    assert.equal(await isolated.companyAuditEvent.count({where:{action:'OWNER_AUTHENTICATOR_RECOVERY'}}),1);
    const bridgeLogin=(await call('login',200,null,{academy:'platform',identifier:'owner@cohortos.test',password:env.DEMO_PASSWORD})).data;
    const bridgeSession=await call('mfa',200,null,{ticket:bridgeLogin.ticket,code:recoveredOwner.bridgeCode});
    assert(bridgeSession.cookie);
    assert.equal((await call('session',200,bridgeSession.cookie)).data.user.authenticatorResetRequired,true);
    assert(!JSON.parse((await isolated.user.findUniqueOrThrow({where:{email:'owner@cohortos.test'}})).recovery)
      .includes(createHash('sha256').update(recoveredOwner.bridgeCode).digest('hex')));
    const ownerSetup=(await call('totp/setup',200,owner.cookie,{})).data;
    await call('totp/confirm',200,owner.cookie,{code:new TOTP({secret:Secret.fromBase32(ownerSetup.secret),digits:6,period:30}).generate()});
    assert.equal((await call('session',200,owner.cookie)).data.user.authenticatorResetRequired,false);
    assert.equal((await call('academies/'+demoTenant.id+'/admin-authenticators',200,owner.cookie)).data.length>0,true);
    assert.equal((await isolated.user.findUniqueOrThrow({where:{email:'owner@cohortos.test'}})).recovery.includes(
      createHash('sha256').update(recoveredOwner.bridgeCode).digest('hex')),false);
    console.log('Owner recovery-code reset, other-session revocation and fresh enrollment passed');
    const partnerInput={name:'Ravi Referral',email:'ravi.partner@example.test',mobile:'9876501234',pan:'ABCDE1234F',
      payoutName:'Ravi Referral',bankAccount:'123456789012',ifsc:'ABCD0123456',upi:'ravi@example'};
    await call('partners',403,admin,partnerInput);
    const partnerCreated=(await call('partners',201,owner.cookie,partnerInput)).data;
    assert.match(partnerCreated.code,/^REF-[A-F0-9]{10}$/);
    assert.equal(partnerCreated.pendingActivation,true);
    assert.equal(partnerCreated.invitation,'LOCAL_PREVIEW');
    const partnerList=(await call('partners',200,owner.cookie)).data;
    const partnerRow=partnerList.find(row=>row.id===partnerCreated.id);
    assert(partnerRow);
    assert.equal(partnerRow.mobileLast4,'1234');
    assert(!Object.hasOwn(partnerRow,'pan')&&!Object.hasOwn(partnerRow,'bankAccount'));
    const partnerDb=await isolated.partnerAccount.findUniqueOrThrow({where:{id:partnerCreated.id},include:{user:true}});
    assert.notEqual(partnerDb.encryptedPan,partnerInput.pan);
    assert.notEqual(partnerDb.encryptedBankAccount,partnerInput.bankAccount);
    const partnerMail=await isolated.mailOutbox.findFirstOrThrow({where:{recipient:partnerInput.email,template:'PARTNER_REGISTERED'}});
    assert.equal(partnerMail.deliveryScope,'LOCAL_PREVIEW');
    const partnerSetupToken=decryptMailSecret(partnerMail.payload).match(/setup=([a-f0-9]{64})/)?.[1];
    assert(partnerSetupToken);
    assert.equal(await call('partners/me',401,null).then(r=>r.data.requestId!==undefined),true);
    const partnerSetupLogin=await call('partner-setup',200,null,{token:partnerSetupToken,password:env.DEMO_PASSWORD});
    assert(partnerSetupLogin.cookie);
    assert.equal(partnerSetupLogin.data.authenticatorRequired,true);
    assert.equal((await call('partners/me',200,partnerSetupLogin.cookie)).data.authenticatorRequired,true);
    const partnerTotpSetup=(await call('totp/setup',200,partnerSetupLogin.cookie,{})).data;
    const partnerTotp=new TOTP({secret:Secret.fromBase32(partnerTotpSetup.secret),digits:6,period:30});
    while(TOTP.counter({period:30,timestamp:Date.now()})<=
      (await isolated.user.findUniqueOrThrow({where:{id:partnerDb.userId},select:{lastStep:true}})).lastStep) await wait(500);
    await call('totp/confirm',200,partnerSetupLogin.cookie,{code:partnerTotp.generate()});
    assert.equal((await isolated.user.findUniqueOrThrow({where:{id:partnerDb.userId}})).totpResetRequired,false);
    const resetStart=(await call('partner-password-reset/start',200,null,{email:partnerInput.email})).data;
    assert.equal(resetStart.ok,true);
    const resetMail=await isolated.mailOutbox.findFirstOrThrow({where:{recipient:partnerInput.email,template:'PARTNER_PASSWORD_RESET'},orderBy:{createdAt:'desc'}});
    const partnerResetToken=decryptMailSecret(resetMail.payload).match(/reset=([a-f0-9]{64})/)?.[1];
    assert(partnerResetToken);
    const oldTotp=(await isolated.user.findUniqueOrThrow({where:{id:partnerDb.userId},select:{totp:true}})).totp;
    const resetPassword=env.DEMO_PASSWORD+'!Reset2026';
    await call('partner-password-reset/complete',200,null,{token:partnerResetToken,password:resetPassword});
    await call('partner-password-reset/complete',401,null,{token:partnerResetToken,password:resetPassword});
    const resetUser=await isolated.user.findUniqueOrThrow({where:{id:partnerDb.userId},select:{totp:true}});
    assert.equal(resetUser.totp,oldTotp);
    await call('login',401,null,{academy:'referral',identifier:partnerCreated.code,password:env.DEMO_PASSWORD});
    const partnerChallenge=(await call('login',200,null,{academy:'referral',identifier:partnerCreated.code,password:resetPassword})).data;
    assert.equal(partnerChallenge.authenticator,true);
    while(TOTP.counter({period:30,timestamp:Date.now()})<=
      (await isolated.user.findUniqueOrThrow({where:{id:partnerDb.userId},select:{lastStep:true}})).lastStep) await wait(500);
    const partnerLogin=await call('mfa',200,null,{ticket:partnerChallenge.ticket,code:partnerTotp.generate()});
    assert(partnerLogin.cookie);
    assert.equal((await call('partners/me',200,partnerLogin.cookie)).data.code,partnerCreated.code);
    await call('dashboard',403,partnerLogin.cookie);
    const partnerOwnerTotp=new TOTP({secret:Secret.fromBase32(ownerSetup.secret),digits:6,period:30});
    while(TOTP.counter({period:30,timestamp:Date.now()})<=
      (await isolated.user.findUniqueOrThrow({where:{email:'owner@cohortos.test'},select:{lastStep:true}})).lastStep) await wait(500);
    const payoutReveal=(await call('partners/'+partnerCreated.id+'/reveal-details',201,owner.cookie,{ownerCode:partnerOwnerTotp.generate()})).data;
    assert.equal(payoutReveal.mobile,partnerInput.mobile);
    assert.equal(payoutReveal.pan,partnerInput.pan);
    assert.equal(payoutReveal.bankAccount,partnerInput.bankAccount);
    assert.equal(await isolated.companyAuditEvent.count({where:{action:'PARTNER_DETAILS_VIEWED:'+partnerCreated.code}}),1);
    await patchCall('partners/'+partnerCreated.id+'/access',403,partnerLogin.cookie,{active:false});
    await call('partners/'+partnerCreated.id+'/authenticator-reset',403,partnerLogin.cookie,{method:'DOCUMENT_CHECK',verifierName:'Verifier',notes:'A sufficiently long verification note for this request.',ownerCode:'000000',confirmed:true});
    await patchCall('partners/'+partnerCreated.id+'/access',200,owner.cookie,{active:false});
    await call('partners/me',401,partnerLogin.cookie);
    await patchCall('partners/'+partnerCreated.id+'/access',200,owner.cookie,{active:true});
    while(TOTP.counter({period:30,timestamp:Date.now()})<=
      (await isolated.user.findUniqueOrThrow({where:{email:'owner@cohortos.test'},select:{lastStep:true}})).lastStep) await wait(500);
    await call('partners/'+partnerCreated.id+'/authenticator-reset',201,owner.cookie,{method:'DOCUMENT_CHECK',verifierName:'Fixture verifier',
      notes:'Partner identity verified by document check in the isolated security fixture.',ownerCode:partnerOwnerTotp.generate(),confirmed:true});
    assert.equal((await isolated.user.findUniqueOrThrow({where:{id:partnerDb.userId}})).pending,true);
    await call('partners/me',401,partnerLogin.cookie);
    assert.equal(await isolated.companyAuditEvent.count({where:{action:'PARTNER_AUTHENTICATOR_RESET:'+partnerCreated.code}}),1);
    console.log('Company-owned partner invitation, encrypted details, mandatory TOTP, isolation and secure reset passed');
    try {
      await examLoad({ db: isolated, call, admin });
      await verifyOwnerOfflineRecovery({ database, appDatabase, env, dir, db: isolated, call, ownerCookie: owner.cookie });
      await verifyPlanRace(isolated, output);
    } finally { await isolated.$disconnect(); }
  }catch(error){
    const categories=diagnostics.match(/P\d{4}|Transaction already closed|Deadlock|Lock wait timeout|timed out|PrismaClientKnownRequestError|PrismaClientUnknownRequestError/g);
    if(categories?.length) console.error('Isolated API diagnostic categories:',[...new Set(categories)].join(', '));
    throw error;
  }finally{
    await stopServer();
  }
}
