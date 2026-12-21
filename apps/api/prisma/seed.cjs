require('dotenv').config();
if (process.env.NODE_ENV === 'production') throw new Error('Demo seeding is disabled in production.');
if (!['development','test'].includes(process.env.NODE_ENV || '')) throw new Error('Demo seeding requires explicit local development or test mode.');
const database = URL.canParse(process.env.DATABASE_URL || '') ? new URL(process.env.DATABASE_URL) : null;
if (!database || database.protocol !== 'mysql:' || !['127.0.0.1','localhost'].includes(database.hostname))
  throw new Error('Demo seeding requires a loopback MySQL database.');
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.APP_ORIGIN || ''))
  throw new Error('Demo seeding requires a local HTTP application origin.');
const { PrismaClient } = require('@prisma/client');
const { randomBytes, scryptSync } = require('node:crypto');
const pass=process.env.DEMO_PASSWORD;
if(!pass||pass==='REPLACE_ME'||pass.length<12) throw new Error('Set a local DEMO_PASSWORD of at least 12 characters.');
const db = new PrismaClient();
function hash(){const s=randomBytes(16).toString('hex');return s+':'+scryptSync(pass,s,64).toString('hex');}
async function user(email,name,platformOwner=false){return db.user.upsert({where:{email},create:{email,name,passwordHash:hash(),platformOwner},update:{}})}
async function seed(){
 await user('owner@cohortos.test','Platform owner',true);
 for(const [slug,name,primary] of [['demo','Demo Learning Academy','#635BDF'],['apex','Apex Coaching','#1556B8']]){
 const t=await db.tenant.upsert({where:{slug},create:{slug,name,displayName:name,primary},update:{}});
 const members={};
 for(const [role,n] of [['ADMIN','Academy administrator'],['FACULTY','Riya Mehta'],['STUDENT','Aarav Sharma'],['PARENT','Neha Sharma']]){
 const u=await user(`${role.toLowerCase()}@${slug}.test`,n);members[role]=await db.membership.upsert({where:{tenantId_userId:{tenantId:t.id,userId:u.id}},create:{tenantId:t.id,userId:u.id,role},update:{}});
 const kind={ADMIN:'AID',FACULTY:'FID',STUDENT:'EID',PARENT:'PID'}[role];
 const memberId=members[role].id,tenantId=t.id;
 await db.$transaction(async tx=>{
   if(await tx.publicIdentity.findFirst({where:{tenantId,memberId,kind}}))return;
   const counter=await tx.identityCounter.upsert({where:{tenantId_kind:{tenantId,kind}},create:{tenantId,kind,lastNumber:1},update:{lastNumber:{increment:1}}});
   const number=counter.lastNumber;
   await tx.publicIdentity.create({data:{tenantId,memberId,kind,number,code:[slug.toUpperCase(),kind,String(number).padStart(4,'0')].join('-')}});
 });
 }
 await db.program.upsert({where:{tenantId_name:{tenantId:t.id,name:'JEE Foundation'}},create:{tenantId:t.id,name:'JEE Foundation'},update:{}});
 const b=await db.batch.upsert({where:{tenantId_name:{tenantId:t.id,name:'Class XI · Batch A'}},create:{tenantId:t.id,name:'Class XI · Batch A',program:'JEE Foundation'},update:{}});
 const s=await db.student.upsert({where:{memberId:members.STUDENT.id},create:{tenantId:t.id,memberId:members.STUDENT.id,batchId:b.id,enrollment:'ST-001'},update:{}});
 if(!await db.enrollmentPeriod.count({where:{tenantId:t.id,studentId:s.id}})){
  await db.enrollmentPeriod.create({data:{tenantId:t.id,studentId:s.id,batchId:s.batchId}});
 }
 await db.guardianLink.upsert({where:{tenantId_memberId_studentId:{tenantId:t.id,memberId:members.PARENT.id,studentId:s.id}},create:{tenantId:t.id,memberId:members.PARENT.id,studentId:s.id},update:{}});
 await db.facultyBatch.upsert({where:{tenantId_memberId_batchId:{tenantId:t.id,memberId:members.FACULTY.id,batchId:b.id}},create:{tenantId:t.id,memberId:members.FACULTY.id,batchId:b.id},update:{}});
 if(!await db.examResult.count({where:{tenantId:t.id}})) await db.examResult.createMany({data:[{tenantId:t.id,studentId:s.id,exam:'Practice test 01',score:168,maximum:300,publishedAt:new Date(Date.now()-7*86400000)},{tenantId:t.id,studentId:s.id,exam:'Practice test 02',score:186,maximum:300,publishedAt:new Date()}]});
 if(!await db.attendance.count({where:{tenantId:t.id}})) await db.attendance.create({data:{tenantId:t.id,studentId:s.id,direction:'IN',source:'DEMO_SEED',occurredAt:new Date()}});
 if(!await db.resource.count({where:{tenantId:t.id}})) await db.resource.create({data:{tenantId:t.id,batchId:b.id,title:'Rotational motion practice sheet (sample record)',subject:'Physics'}});
 }
 console.log('Demo tenants and five account types seeded.');
}
seed().finally(()=>db.$disconnect()).catch(e=>{console.error(e);process.exitCode=1});
