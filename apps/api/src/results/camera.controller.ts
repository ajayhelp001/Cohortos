import { Body, Controller, ForbiddenException, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { auth, db } from '../access';
import { scope } from '../admissions';
import { audit, parse } from '../controller-utils';

const signal = z.strictObject({
  paperId: z.string().uuid(),
  studentId: z.string().min(1).max(191),
  channel: z.string().uuid().optional(),
  action: z.enum(['offer','answer','poll','close']),
  sdp: z.string().min(1).max(32000).optional(),
});
type Room = {
  channel:string;
  viewer:string;
  offer:string;
  answer?:string;
  expires:number;
};

// Short-lived WebRTC descriptions only. Media travels between the two browsers.
@Controller('papers/camera')
export class CameraController {
  private rooms = new Map<string,Room>();
  private cleanup = setInterval(()=>{
    for(const [key,room] of this.rooms) if(room.expires<=Date.now())this.rooms.delete(key);
  },15000).unref();

  onModuleDestroy(){clearInterval(this.cleanup);}

  @Post()
  async exchange(@Req() req:Request,@Body() body:unknown){
    const actor=await auth(req);
    const faculty=actor.role==='FACULTY';
    if(!actor.tenantId||(!faculty&&actor.role!=='STUDENT'))throw new ForbiddenException();
    const tenantId=actor.tenantId;
    const input=parse(signal,body);
    const {paperId,studentId,channel,action,sdp}=input;
    const seat=await db.paperSeat.findFirst({
      where:{paperId,studentId,submitted:null,deadline:{gt:new Date()},paper:{tenantId}},
      select:{paper:{select:{series:true,batchId:true,author:true}}}
    });
    if(!seat||(faculty&&seat.paper.author!==actor.userId))throw new ForbiddenException();
    const student=await db.student.findFirst({
      where:{...scope(actor),id:studentId,batchId:seat.paper.batchId},
      select:{id:true}
    });
    const org=await db.tenant.findUniqueOrThrow({where:{id:tenantId},select:{testsEnabled:true,examsEnabled:true}});
    if(!student||!(seat.paper.series?org.examsEnabled:org.testsEnabled))throw new ForbiddenException();
    const key=[tenantId,paperId,studentId].join('/');
    if(action==='offer'){
      if(!faculty||!channel||!sdp)throw new ForbiddenException();
      await audit(db,actor,tenantId,'LIVE_CAMERA_REQUEST:'+paperId+':'+studentId);
      this.rooms.set(key,{channel,viewer:actor.sid,offer:sdp,expires:Date.now()+15000});
      return {channel};
    }
    const room=this.rooms.get(key);
    if(!room||room.expires<=Date.now())return {};
    if(faculty&&room.viewer!==actor.sid)throw new ForbiddenException();
    if(action==='close'){
      if(channel===room.channel)this.rooms.delete(key);
      return {};
    }
    if(action==='answer'){
      if(faculty||channel!==room.channel||!sdp)throw new ForbiddenException();
      room.answer=sdp;
    }
    if(faculty){
      if(channel!==room.channel)return {};
      room.expires=Date.now()+15000;
      return {channel,answer:room.answer};
    }
    return {channel:room.channel,offer:room.offer};
  }
}
