import {createSankalpaConnector} from './sankalpa.mjs';
import {createCommerceConnector} from './commerce.mjs';
// Future write capabilities stay disabled until this contract exists in the
// business backend and has passed acceptance. No database service key crosses
// from the client's ERP into Orbita.
export function createSalesConnector(credentials,fetcher=fetch,{clipOrigin,clipToken}={}){
 const catalog=createSankalpaConnector(credentials,fetcher),commerce=createCommerceConnector(credentials,fetcher);
 const base='https://lajstcbseugkjmkasnjd.supabase.co/functions/v1/orbita-integration';
 async function call(path,body){
  const r=await fetcher(base+path,{method:'POST',redirect:'error',headers:{Authorization:`Bearer ${credentials.siteToken}`,'Content-Type':'application/json'},
   body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('SALES_OPERATION_UNAVAILABLE');return r.json();
 }
 const gatewayConfigured=Boolean(clipOrigin||clipToken);
 async function gateway(action,body){
  if(!['https://sankalpa.mx','https://sankalpa-kali.netlify.app'].includes(clipOrigin)||typeof clipToken!=='string'||clipToken.length<32)throw Error('CLIP_GATEWAY_NOT_CONFIGURED');
  const response=await fetcher(clipOrigin+'/api/checkout',{method:'POST',redirect:'error',
   headers:{Authorization:`Bearer ${clipToken}`,'Content-Type':'application/json','X-Orbita-Checkout':action},
   body:JSON.stringify(body),
   signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('SALES_OPERATION_UNAVAILABLE');
  return response.json();
 }
 function checkout(action,input,confirmation={}){
  const phone=String(input.customerPhone||'').replace(/^521(?=\d{10}$)/,'52');
  const order={id_cliente:input.customerId,weekly_menu_id:input.menuId,quantity:input.quantity,
   platillos:(input.extras||[]).map(extra=>({id_platillo:extra.id,cantidad:input.quantity+extra.quantity}))};
  return gateway(action,{order,agent:{phone,branchId:input.branchId,postalCode:input.postalCode,...confirmation}});
 }
 return {catalog:catalog.catalog,
  async quote(input){
   if(!gatewayConfigured)return commerce.quote(input);
   return {...await checkout('quote',input),input};
  },
  async extraOptions(branchId){
   if(gatewayConfigured)return [];
   const options=await commerce.options(branchId);if(!Array.isArray(options.extras))throw Error('EXTRAS_INVALID');return options.extras;
  },
  register:input=>gatewayConfigured?gateway('identify',input):call('/sales/register',input),
  createOrder:input=>gatewayConfigured
   ? checkout('order',input.quote.input,{reference:input.reference,totalMxn:input.quote.totalMxn,quoteRevision:input.quote.quoteRevision})
   : call('/sales/orders',input),
  async paymentLink(input){
   if(!clipOrigin&&!clipToken)return call('/sales/payment-link',input);
   if(!['https://sankalpa.mx','https://sankalpa-kali.netlify.app'].includes(clipOrigin)||typeof clipToken!=='string'||clipToken.length<32)throw Error('CLIP_GATEWAY_NOT_CONFIGURED');
   const r=await fetcher(clipOrigin+'/api/integrations/orbita/clip-link',{method:'POST',redirect:'error',headers:{Authorization:`Bearer ${clipToken}`,'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw Error('SALES_OPERATION_UNAVAILABLE');return r.json();
  }};
}
