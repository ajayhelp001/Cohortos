import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, NotFoundException, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { auth, db } from '../access';
import { scope } from '../admissions';
import { audit, parse } from '../controller-utils';
import { requireLockedPlanFeature } from '../plan-entitlements';
import { authenticate,capture,createOrder,decode,sandboxEnabled } from './sandbox';

async function family(req:Request){
  if(!sandboxEnabled()) throw new NotFoundException();
  const actor=await auth(req);
  if(!actor.tenantId||!['STUDENT','PARENT'].includes(actor.role))throw new ForbiddenException();
  return {actor,tenantId:actor.tenantId,student:scope(actor)};
}

const provider='Tuition sandbox';
async function credentials(tenantId:string){
  const record=await db.integration.findUnique({where:{tenantId_provider:{tenantId,provider}}});
  if(!record)throw new NotFoundException('No sandbox provider configured.');
  return decode(tenantId,record.encryptedConfig);
}
const input=z.strictObject({installmentId:z.string().uuid(),version:z.number().int().nonnegative(),paise:z.number().int().positive()});

@Controller('tuition/sandbox')
export class CheckoutController {
  @Get('pending/:installmentId')
  async pending(@Req() req:Request,@Param('installmentId') installmentId:string){
    const {actor,tenantId,student}=await family(req);
    const fee=await db.installment.findFirst({where:{id:installmentId,tenantId,student,archiveKey:''},select:{id:true}});
    if(!fee)throw new NotFoundException();
    return db.sandboxOrder.findMany({
      where:{tenantId,installmentId,payerId:actor.userId},
      orderBy:{createdAt:'desc'},take:5,
      select:{id:true,status:true,createdAt:true},
    });
  }
  @Post('orders')
  async start(@Req() req:Request,@Body() body:unknown){
    const {actor,tenantId,student}=await family(req);
    const {installmentId,version,paise}=parse(input,body);
    const {keys,hash}=await credentials(tenantId);
    const id=randomUUID();
    await db.$transaction(async tx=>{
      await requireLockedPlanFeature(tx, tenantId, 'FEES');
      await tx.$queryRaw`SELECT id FROM Installment WHERE tenantId=${tenantId} AND id=${installmentId} FOR UPDATE`;
      const row=await tx.installment.findFirst({where:{tenantId,id:installmentId,archiveKey:'',student,version},include:{payments:{select:{paise:true,refundedPaise:true}}}});
      if(!row)throw new NotFoundException('Installment unavailable.');
      if(row.paise-row.payments.reduce((n,p)=>n+p.paise-p.refundedPaise,0)!==paise)throw new ConflictException('Balance changed. Refresh your profile.');
      if(await tx.sandboxOrder.findFirst({where:{tenantId,installmentId,configHash:hash,createdAt:{gt:new Date(Date.now()-30000)},status:{in:['CREATING','PENDING']}}}))
        throw new ConflictException('Checkout already started. Wait 30 seconds before retrying.');
      await tx.sandboxOrder.create({data:{id,tenantId,installmentId,version,paise,gateway:keys.gateway,payerId:actor.userId,configHash:hash}});
      await audit(tx,actor,tenantId,'SANDBOX_ORDER:'+id);
    });
    try {
      const order=await createOrder(keys,id,paise);
      await db.sandboxOrder.update({where:{id},data:{status:'PENDING',providerOrder:order.order}});
      return {id,...order};
    }catch(error){
      await db.sandboxOrder.update({where:{id},data:{status:'FAILED'}});
      throw error;
    }
  }

  @Get('orders/:id')
  async status(@Req() req:Request,@Param('id') id:string){
    const {actor,tenantId,student}=await family(req);
    const order=await db.sandboxOrder.findFirst({where:{id,tenantId,payerId:actor.userId,installment:{student}},select:{status:true}});
    if(!order)throw new NotFoundException();
    return order;
  }

  @Post('webhook')
  @HttpCode(200)
  async webhook(@Req() req:Request,@Body() raw:Buffer){
    if(!sandboxEnabled())throw new NotFoundException();
    let event:ReturnType<typeof capture>;
    try{event=capture(raw)}catch{throw new BadRequestException()}
    const order=await db.sandboxOrder.findUnique({where:{providerOrder:event.order}});
    if(!order||order.providerOrder!==event.order||order.gateway!==event.gateway)throw new ForbiddenException();
    const {tenantId,installmentId,id}=order;
    const {keys,hash}=await credentials(tenantId);
    if(hash!==order.configHash||keys.gateway!==event.gateway)throw new ForbiddenException();
    authenticate(keys,req,raw);
    if(order.paise!==event.paise)throw new ConflictException();
    const payment=event.gateway+'_'+event.payment;
    return db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM Installment WHERE tenantId=${tenantId} AND id=${installmentId} FOR UPDATE`;
      const current=await tx.sandboxOrder.findUniqueOrThrow({where:{id}});
      if(current.payment===payment)return {received:true};
      if(current.status!=='PENDING'||await tx.sandboxOrder.findUnique({where:{payment}}))throw new ConflictException();
      const fee=await tx.installment.findFirst({where:{tenantId,id:installmentId,version:order.version,archiveKey:'',student:{deactivatedAt:null}},include:{payments:{select:{paise:true,refundedPaise:true}}}});
      // Sandbox captures are evidence only and never issue financial receipts.
      const status=fee&&fee.paise-fee.payments.reduce((n,p)=>n+p.paise-p.refundedPaise,0)===event.paise?'VERIFIED':'REVIEW';
      await tx.sandboxOrder.update({where:{id},data:{payment,status}});
      await tx.auditEvent.create({data:{tenantId,actorId:order.payerId,action:'SANDBOX_'+status+':'+id}});
      return {received:true};
    });
  }
}
