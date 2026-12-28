import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Param, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { auth, db } from './access';
import { audit, parse } from './controller-utils';
import { decryptMailSecret, encryptMailSecret, enqueueMail } from './mail-outbox';

const upload = z.strictObject({kind:z.enum(['PAN','AADHAAR']),mime:z.enum(['application/pdf','image/png','image/jpeg']),data:z.string().min(20).max(7_000_000)});
const review = z.strictObject({decision:z.enum(['APPROVE','REJECT']),reason:z.string().trim().max(500).optional()});
function safeFile(mime:string, bytes:Buffer) {
  if (bytes.length > 5*1024*1024 || bytes.length < 16) return false;
  if (mime === 'application/pdf') return bytes.subarray(0,5).toString() === '%PDF-';
  if (mime === 'image/png') return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
}
@Controller('kyc')
export class KycController {
  @Get('queue/pending') async queue(@Req() req:Request,@Query('cursor') cursor?:string) {
    const actor=await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    if (cursor && !/^[a-zA-Z0-9-]{1,80}$/.test(cursor)) throw new BadRequestException('Invalid cursor.');
    const rows=await db.tenant.findMany({where:{kycStatus:'UNDER_REVIEW'},orderBy:[{createdAt:'asc'},{id:'asc'}],
      ...(cursor?{cursor:{id:cursor},skip:1}:{}),take:51,select:{id:true,name:true,createdAt:true}});
    return {items:rows.slice(0,50),nextCursor:rows.length>50?rows[49].id:null};
  }
  @Get(':tenantId') async summary(@Req() req:Request,@Res({passthrough:true}) res:Response,@Param('tenantId') tenantId:string) {
    const actor=await auth(req);
    res.setHeader('Cache-Control','no-store');
    if (actor.role !== 'PLATFORM' && !(actor.role === 'ADMIN' && actor.tenantId === tenantId)) throw new ForbiddenException();
    const tenant=await db.tenant.findUniqueOrThrow({where:{id:tenantId},select:{id:true,name:true,kycStatus:true,kycReason:true,
      profile:{select:{legalName:true,ownerName:true,aadhaarLast4:true,encryptedPan:true}},
      kycDocuments:{select:{kind:true,mime:true,uploadedAt:true}}}});
    const {profile,...rest}=tenant;
    return {...rest,profile:profile?{legalName:profile.legalName,ownerName:profile.ownerName,
      aadhaarLast4:profile.aadhaarLast4,...(actor.role==='PLATFORM'?{registeredPan:decryptMailSecret(profile.encryptedPan)}:{})}:null};
  }
  @Post(':tenantId/documents') async document(@Req() req:Request,@Param('tenantId') tenantId:string,@Body() body:unknown) {
    const actor=await auth(req);
    if (actor.role !== 'ADMIN' || actor.tenantId !== tenantId) throw new ForbiddenException();
    const x=parse(upload,body);
    const bytes=Buffer.from(x.data,'base64');
    if (bytes.toString('base64') !== x.data || !safeFile(x.mime,bytes)) throw new BadRequestException('Upload a PDF, PNG or JPG up to 5 MB.');
    return db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${tenantId} FOR UPDATE`;
      const tenant=await tx.tenant.findUniqueOrThrow({where:{id:tenantId},select:{kycStatus:true}});
      if (!['DOCS_PENDING','REJECTED'].includes(tenant.kycStatus)) throw new ConflictException('Documents cannot be changed during review.');
      await tx.kycDocument.upsert({where:{tenantId_kind:{tenantId,kind:x.kind}},create:{tenantId,kind:x.kind,mime:x.mime,encryptedData:encryptMailSecret(x.data)},
        update:{mime:x.mime,encryptedData:encryptMailSecret(x.data),uploadedAt:new Date()}});
      await tx.tenant.update({where:{id:tenantId},data:{kycStatus:'DOCS_PENDING',kycReason:null}});
      await audit(tx,actor,tenantId,'KYC_DOCUMENT_UPLOADED:'+x.kind);
      return {uploaded:true,kind:x.kind};
    });
  }
  @Post(':tenantId/submit') async submit(@Req() req:Request,@Param('tenantId') tenantId:string) {
    const actor=await auth(req);
    if (actor.role !== 'ADMIN' || actor.tenantId !== tenantId) throw new ForbiddenException();
    return db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${tenantId} FOR UPDATE`;
      const tenant=await tx.tenant.findUniqueOrThrow({where:{id:tenantId},select:{kycStatus:true}});
      if (!['DOCS_PENDING','REJECTED'].includes(tenant.kycStatus)) throw new ConflictException('KYC is already under review.');
      const count=await tx.kycDocument.count({where:{tenantId,kind:{in:['PAN','AADHAAR']}}});
      if (count !== 2) throw new BadRequestException('Upload both owner PAN and Aadhaar cards.');
      await tx.tenant.update({where:{id:tenantId},data:{kycStatus:'UNDER_REVIEW',kycReason:null}});
      await audit(tx,actor,tenantId,'KYC_SUBMITTED');
      return {status:'UNDER_REVIEW'};
    });
  }
  @Get(':tenantId/documents/:kind') async download(@Req() req:Request,@Res() res:Response,@Param('tenantId') tenantId:string,@Param('kind') kind:string) {
    const actor=await auth(req);
    if (actor.role !== 'PLATFORM' && !(actor.role === 'ADMIN' && actor.tenantId === tenantId)) throw new ForbiddenException();
    if (!['PAN','AADHAAR'].includes(kind)) throw new BadRequestException();
    const file=await db.kycDocument.findUniqueOrThrow({where:{tenantId_kind:{tenantId,kind}}});
    res.setHeader('Cache-Control','no-store'); res.setHeader('X-Content-Type-Options','nosniff');
    const extension=file.mime==='application/pdf'?'pdf':file.mime==='image/png'?'png':'jpg';
    res.setHeader('Content-Disposition','attachment; filename="owner-'+kind.toLowerCase()+'.'+extension+'"');
    res.type(file.mime).send(Buffer.from(decryptMailSecret(file.encryptedData),'base64'));
  }
  @Post(':tenantId/review') async decide(@Req() req:Request,@Param('tenantId') tenantId:string,@Body() body:unknown) {
    const actor=await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    const x=parse(review,body);
    if (x.decision === 'REJECT' && !x.reason) throw new BadRequestException('Provide a rejection reason.');
    return db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${tenantId} FOR UPDATE`;
      const tenant=await tx.tenant.findUniqueOrThrow({where:{id:tenantId},select:{kycStatus:true}});
      if (tenant.kycStatus !== 'UNDER_REVIEW') throw new ConflictException('KYC is not awaiting review.');
      const status=x.decision === 'APPROVE' ? 'ACTIVE' : 'REJECTED';
      await tx.tenant.update({where:{id:tenantId},data:{kycStatus:status,kycReason:x.decision === 'REJECT' ? x.reason : null}});
      const admin=await tx.membership.findFirst({where:{tenantId,role:'ADMIN',disabledAt:null},select:{user:{select:{email:true,name:true}}}});
      if (admin?.user.email) await enqueueMail(tx,{tenantId,recipient:admin.user.email,
        template:x.decision==='APPROVE'?'KYC_APPROVED':'KYC_REJECTED',
        text:x.decision==='APPROVE'
          ? `${admin.user.name}, the owner KYC for your CohortOS academy was approved. Sign in to use your workspace.`
          : `${admin.user.name}, the owner KYC needs a correction. Reason: ${x.reason}. Sign in to replace the document and submit again.`});
      await audit(tx,actor,tenantId,'KYC_'+status);
      return {status};
    });
  }
}
