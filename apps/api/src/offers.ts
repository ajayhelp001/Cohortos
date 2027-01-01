import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { auth, db } from './access';
import { validate } from './validation';

const today = () => new Date(Date.now() + 19800000).toISOString().slice(0,10);
const plan = z.enum(['BASIC','STANDARD','PREMIUM']);
export const offerCode = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/);
const code = offerCode;
export function savings(paise:number,percent:number) {
  return Number((BigInt(paise)*BigInt(percent)+50n)/100n);
}
export function activePlans(offer:import('@prisma/client').PlanOffer|null) {
  const day=today();
  if (!offer || offer.disabled || offer.starts>day || offer.ends<day || offer.used>=offer.capacity)
    throw new BadRequestException('This offer is unavailable today.');
  return offer.plans.split(',');
}
const input = z.strictObject({
  code, plans:z.array(plan).min(1).max(3), starts:z.iso.date(), ends:z.iso.date(),
  percent:z.int().min(1).max(100), months:z.int().min(1).max(120), capacity:z.int().min(1).max(1000000)
});
async function owner(req:Request) {
  const actor = await auth(req);
  if(actor.role !== 'PLATFORM') throw new ForbiddenException();
  return actor.userId;
}

@Controller()
export class Offers {
  @Get('company/offers')
  async list(@Req() req:Request, @Query('after') after?:string) {
    await owner(req);
    const rows = await db.planOffer.findMany({orderBy:{code:'asc'},take:31,
      where:after ? {code:{gt:validate(code,after)}} : {}});
    return {rows:rows.slice(0,30), more:rows.length>30, today:today()};
  }

  @Post('company/offers')
  async create(@Req() req:Request,@Body() body:unknown) {
    const actorId = await owner(req);
    const x = validate(input,body);
    if(x.ends < today() || x.ends < x.starts) throw new BadRequestException('Choose an end date on or after today and the start date.');
    const data = {...x,plans:[...new Set(x.plans)].join(',')};
    return db.$transaction(async tx=>{
      if(!(await tx.planOffer.createMany({data:[data],skipDuplicates:true})).count)
        throw new ConflictException('This offer code already exists.');
      await tx.companyAuditEvent.create({data:{actorId,action:'OFFER_CREATED',newValue:JSON.stringify(data)}});
      return data;
    });
  }

  @Post('company/offers/:code/disable')
  async disable(@Req() req:Request,@Param('code') raw:string) {
    const actorId = await owner(req);
    const id = validate(code,raw);
    return db.$transaction(async tx=>{
      if(!(await tx.planOffer.updateMany({where:{code:id,disabled:false},data:{disabled:true}})).count)
        throw new ConflictException('Offer unavailable or already stopped.');
      await tx.companyAuditEvent.create({data:{actorId,action:'OFFER_DISABLED',newValue:JSON.stringify({code:id})}});
      return {disabled:true};
    });
  }

  @Get('public/estimate')
  async estimate(@Query() query:unknown) {
    const x = validate(z.strictObject({plan,students:z.string().regex(/^[1-9]\d{0,5}$/),code:code.optional()}),query);
    const version = await db.planVersion.findFirst({where:{status:'PUBLISHED',plan:{code:x.plan}},
      orderBy:{version:'desc'},select:{version:true,monthlyRatePaise:true}});
    if(!version?.monthlyRatePaise) throw new BadRequestException('This plan has no published rate yet.');
    const offer = x.code ? await db.planOffer.findUnique({where:{code:x.code}}) : null;
    if(x.code && !activePlans(offer).includes(x.plan))
      throw new BadRequestException('Offer unavailable for this plan or date.');
    const renewal = version.monthlyRatePaise * Number(x.students);
    const saving = savings(renewal,offer?.percent??0);
    return {version:version.version,renewal,saving,first:renewal-saving,months:offer?.months??0,ends:offer?.ends??null};
  }
}
