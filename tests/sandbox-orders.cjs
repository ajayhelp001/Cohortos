// Preloaded only in the disposable API test process. No network requests to gateways.
if(process.env.NODE_ENV!=='test'||new URL(process.env.DATABASE_URL).pathname!=='/fresh')throw Error();
const original=global.fetch;
global.fetch=async(url,options)=>{
  if(!String(url).startsWith('https://'))return original(url,options);
  const body=JSON.parse(options.body);
  if(url==='https://sandbox.cashfree.com/pg/orders'&&options.headers['x-client-id']==='fixture')
    return Response.json({...body,payment_session_id:'fixture_session'});
  if(url==='https://api.razorpay.com/v1/orders'&&options.headers.Authorization.startsWith('Basic '))
    return Response.json({...body,id:'order_'+body.receipt.replaceAll('-','')});
  throw Error('Unexpected external API');
};
