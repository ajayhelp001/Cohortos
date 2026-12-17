import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';

export async function testCheckout({call,origin,admin,student,parent,teacher,fee,cash,razor}){
  const path='tuition/sandbox/orders';
  const input={installmentId:fee,version:0,paise:699};
  for(const c of [admin,teacher])await call(path,403,c,input);
  await call(path,409,parent,{...input,paise:700});
  for(const keys of [cash,razor]){
    const cf=keys===cash;
    if(!cf)await call('tuition/gateway',201,admin,keys);
    const payer=cf?parent:student;
    const {data:o}=await call(path,201,payer,input);
    assert.equal(o.gateway,keys.gateway);
    const recovery='tuition/sandbox/pending/'+fee;
    assert.equal((await call(recovery,200,payer)).data[0].id,o.id);
    assert(!(await call(recovery,200,cf?student:parent)).data.some(r=>r.id===o.id));
    await call(recovery,403,teacher);
    await call(path,409,payer,input);
    const status=async()=> (await call(path+'/'+o.id,200,payer)).data.status;
    await call(path+'/'+o.id,404,cf?student:parent);
    assert.equal(await status(),'PENDING');
    async function send(amount,secret,order=o.order,currency='INR',payment='12345'){
      const body=JSON.stringify(cf?{type:'PAYMENT_SUCCESS_WEBHOOK',data:{
        order:{order_id:order,order_amount:amount/100,order_currency:currency},
        payment:{payment_status:'SUCCESS',payment_currency:currency,payment_amount:amount/100,cf_payment_id:payment}
      }}:{event:'payment.captured',payload:{payment:{entity:{id:'pay_'+payment,order_id:order,currency,amount,status:'captured',captured:true}}}},null,2);
      const stamp=String(Date.now());
      const sign=createHmac('sha256',secret??(cf?keys.secretKey:keys.webhookSecret)).update((cf?stamp:'')+body).digest(cf?'base64':'hex');
      return (await fetch(origin+'/tuition/sandbox/webhook',{method:'POST',body,headers:{'Content-Type':'application/json',...(cf?{'x-webhook-timestamp':stamp,'x-webhook-signature':sign}:{'x-razorpay-signature':sign})}})).status;
    }
    assert.equal(await send(699,'invalid'),403);
    assert.equal(await send(700),409);
    assert.equal(await send(699,null,'unknown'),403);
    assert.equal(await send(699,null,o.order,'USD'),400);
    assert.equal(await status(),'PENDING');
    assert.deepEqual(await Promise.all([send(699),send(699)]),[200,200]);
    assert.equal(await status(),'VERIFIED');
    assert.equal(await send(699,null,o.order,'INR','999'),409);
  }
  console.log('Both sandbox adapters passed signed capture, amount, scope and replay checks');
}
