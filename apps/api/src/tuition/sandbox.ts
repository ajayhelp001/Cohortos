import { createDecipheriv, createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';

export const sandboxEnabled = () =>
  ['development','test'].includes(process.env.NODE_ENV ?? 'development') &&
  process.env.TUITION_SANDBOX === 'true' &&
  /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.APP_ORIGIN ?? '');

const fields = { environment:z.literal('sandbox'),tenantId:z.string() };
const config = z.discriminatedUnion('gateway',[
  z.object({...fields,gateway:z.literal('Cashfree'),appId:z.string(),secretKey:z.string()}),
  z.object({...fields,gateway:z.literal('Razorpay'),keyId:z.string().startsWith('rzp_test_'),keySecret:z.string(),webhookSecret:z.string()})
]);
type Keys=z.infer<typeof config>;
export function decode(tenantId:string, encrypted:string){
  try {
    const [iv,tag,data]=encrypted.split('.').map(s=>Buffer.from(s,'base64'));
    const cipher=createDecipheriv('aes-256-gcm',Buffer.from(process.env.INTEGRATION_KEY!,'hex'),iv);
    cipher.setAuthTag(tag);
    const keys=config.parse(JSON.parse(Buffer.concat([cipher.update(data),cipher.final()]).toString()));
    if(keys.tenantId!==tenantId) throw Error();
    return {keys,hash:createHash('sha256').update(encrypted).digest('hex')};
  }catch{throw new ServiceUnavailableException('Check the institute test credentials.')}
}

export async function createOrder(keys:Keys,id:string,paise:number){
  const cash=keys.gateway==='Cashfree';
  const headers:Record<string,string>=cash?
    {'x-client-id':keys.appId,'x-client-secret':keys.secretKey,'x-api-version':'2025-01-01','x-idempotency-key':id}:
    {Authorization:'Basic '+Buffer.from(keys.keyId+':'+keys.keySecret).toString('base64')};
  // Test orders never send a student's contact details.
  const body=cash?{order_id:id,order_amount:paise/100,order_currency:'INR',customer_details:{customer_id:id,customer_phone:'9999999999'}}:
    {amount:paise,currency:'INR',receipt:id};
  try {
    const response=await fetch(cash?'https://sandbox.cashfree.com/pg/orders':'https://api.razorpay.com/v1/orders',{
      method:'POST',redirect:'error',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)
    });
    if(!response.ok)throw Error();
    const r=await response.json();
    if(cash){
      if(r.order_id!==id||r.order_currency!=='INR'||r.order_amount!==paise/100||!r.payment_session_id)throw Error();
      return {gateway:keys.gateway,order:id,session:z.string().parse(r.payment_session_id)};
    }
    if(r.amount!==paise||r.currency!=='INR'||r.receipt!==id)throw Error();
    return {gateway:keys.gateway,order:z.string().regex(/^order_[a-zA-Z0-9]+$/).parse(r.id),key:keys.keyId,paise};
  }catch{throw new ServiceUnavailableException('Sandbox order unavailable. Check test keys and try again later.')}
}

const identifier=z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
export function capture(raw:Buffer){
  const event=JSON.parse(raw.toString('utf8'));
  if(event.type==='PAYMENT_SUCCESS_WEBHOOK'){
    const {order,payment}=event.data;
    if(payment.payment_status!=='SUCCESS'||payment.payment_currency!=='INR'||order.order_currency!=='INR'||
       payment.payment_amount!==order.order_amount||typeof payment.payment_amount!=='number')throw Error();
    const paise=Math.round(payment.payment_amount*100);
    if(paise/100!==payment.payment_amount)throw Error();
    return {gateway:'Cashfree',order:identifier.parse(order.order_id),payment:z.union([identifier,z.number().int().safe().positive()]).parse(payment.cf_payment_id).toString(),paise};
  }
  if(event.event!=='payment.captured')throw Error();
  const p=event.payload.payment.entity;
  if(p.status!=='captured'||p.captured!==true||p.currency!=='INR')throw Error();
  return {gateway:'Razorpay',order:identifier.parse(p.order_id),payment:identifier.parse(p.id),paise:z.number().int().positive().parse(p.amount)};
}

export function authenticate(keys:Keys,req:Request,raw:Buffer){
  const cash=keys.gateway==='Cashfree';
  const stamp=req.get('x-webhook-timestamp')??'';
  if(cash&&!/^\d{10,13}$/.test(stamp))throw new ForbiddenException();
  const expected=createHmac('sha256',cash?keys.secretKey:keys.webhookSecret)
    .update(cash?stamp:'').update(raw).digest(cash?'base64':'hex');
  const actual=Buffer.from(req.get(cash?'x-webhook-signature':'x-razorpay-signature')??'');
  if(actual.length!==expected.length||!timingSafeEqual(actual,Buffer.from(expected)))throw new ForbiddenException();
}
