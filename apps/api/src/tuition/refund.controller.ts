import { BadRequestException, Body, ConflictException, Controller, NotFoundException, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { auth, db } from '../access';
import { admin, audit, parse } from '../controller-utils';

const schema=z.discriminatedUnion('action',[
  z.strictObject({action:z.literal('request'),paymentId:z.string().uuid(),amount:z.string().regex(/^\d{1,7}(\.\d{1,2})?$/),reason:z.string().trim().min(5).max(200),confirmed:z.literal(true)}),
  z.strictObject({action:z.literal('complete'),refundId:z.string().uuid(),reference:z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9_/-]{2,79}$/).transform(s=>s.toUpperCase()),confirmed:z.literal(true)}),
  z.strictObject({action:z.literal('cancel'),refundId:z.string().uuid(),confirmed:z.literal(true)})
]);
@Controller('tuition')
export class RefundController {
  @Post('refund')
  async refund(@Req() req:Request,@Body() body:unknown){
    const actor=await auth(req),tenantId=admin(actor),x=parse(schema,body);
    const paymentId=x.action==='request'?x.paymentId:
      (await db.tuitionRefund.findFirst({where:{id:x.refundId,tenantId},select:{paymentId:true}}))?.paymentId;
    if(!paymentId)throw new NotFoundException('Refund unavailable.');
    const payment=await db.tuitionPayment.findFirst({where:{id:paymentId,tenantId},select:{installmentId:true}});
    if(!payment)throw new NotFoundException('Payment unavailable.');
    try{return await db.$transaction(async tx=>{
      // Share the installment lock with collections and schedule revisions.
      await tx.$queryRaw`SELECT id FROM Installment WHERE tenantId=${tenantId} AND id=${payment.installmentId} FOR UPDATE`;
      const row=await tx.tuitionPayment.findFirstOrThrow({where:{tenantId,id:paymentId},include:{refunds:true}});
      if(!['CASH','UPI','BANK'].includes(row.channel))throw new BadRequestException('Online refunds require verified gateway processing.');
      if(x.action==='request'){
        const paise=Math.round(Number(x.amount)*100);
        const reserved=row.refunds.filter(r=>r.status==='PENDING'||r.status==='COMPLETED').reduce((n,r)=>n+r.paise,0);
        if(paise<=0||paise>row.paise-reserved)throw new ConflictException('Amount exceeds the available refund balance.');
        const refund=await tx.tuitionRefund.create({data:{tenantId,paymentId,paise,reason:x.reason,actorId:actor.userId}});
        await audit(tx,actor,tenantId,'REFUND_REQUESTED:'+refund.id, undefined,
          { paymentId, amountPaise: paise, status: refund.status, reason: refund.reason });
        return {id:refund.id,status:refund.status};
      }
      const refund=row.refunds.find(r=>r.id===x.refundId);
      if(!refund)throw new NotFoundException();
      const status=x.action==='complete'?'COMPLETED':'CANCELLED';
      if(refund.status===status){
        if(x.action==='complete'&&refund.reference!==x.reference)throw new ConflictException();
        return {id:refund.id,status};
      }
      if(refund.status!=='PENDING')throw new ConflictException('Refund already finalized.');
      await tx.tuitionRefund.update({where:{id:refund.id},data:{status,...(x.action==='complete'?{reference:x.reference,completedBy:actor.userId,completedAt:new Date()}: {})}});
      if(x.action==='complete')await tx.tuitionPayment.update({where:{id:paymentId},data:{refundedPaise:{increment:refund.paise}}});
      await audit(tx,actor,tenantId,'REFUND_'+status+':'+refund.id,
        { status: refund.status, amountPaise: refund.paise, reference: refund.reference },
        { status, amountPaise: refund.paise, reference: x.action === 'complete' ? x.reference : refund.reference });
      return {id:refund.id,status};
    });}catch(e){
      if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new ConflictException('Refund reference already recorded.');
      throw e;
    }
  }
}
