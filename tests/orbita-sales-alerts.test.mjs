import assert from 'node:assert/strict';
import test from 'node:test';
import {runOneJob} from '../orbita-server/engine.mjs';
import {sealCredentials} from '../orbita-server/security.mjs';

const tenantId='53eefea1-ce35-4449-8d93-3ba510577b15';
const auth='synthetic-scoped-alert-token-for-local-tests';

async function runMessage(body,{mediaId=null,alertStatus=200}={}){
 const profile={version:1,mode:'production',businessName:'Sankalpa',faq:{},branches:[{id:'merida',name:'Mérida',aliases:[]}]};
 const env={ORBITA_META_APP_ID:'111111111',ORBITA_AI_PROVIDER:'openai',ORBITA_CREDENTIAL_KEY:'ab'.repeat(32),
  ORBITA_SALES_ENABLED:'true',ORBITA_SALES_PROFILES:JSON.stringify({[tenantId]:profile}),ORBITA_SANKALPA_ALERT_TOKEN:auth};
 const job={id:'00000000-0000-4000-8000-000000000010',tenantId,channelId:'test-channel',phoneNumberId:'111111111',
  connector:'sankalpa-guided-v1',message:{id:'wamid.test',body,mediaId,from:'525500000007',receivedAt:new Date().toISOString()}};
 job.credentials=await sealCredentials({metaAccessToken:'meta-test',siteToken:'site-test',
  siteBase:'https://lajstcbseugkjmkasnjd.supabase.co/functions/v1/orbita-integration'},env.ORBITA_CREDENTIAL_KEY,tenantId,job.channelId);
 const calls=[],alerts=[],outbound=[];
 const database={rpc:async name=>{
  calls.push(name);
  if(name==='orbita_claim')return job;
  if(name==='orbita_commerce_context')return {held:false,revision:0};
  return null;
 }};
 const result=await runOneJob(env,database,{fetcher:async (href,options)=>{
  calls.push(new URL(href).origin);
  if(href.startsWith('https://graph.facebook.com/')){
   outbound.push(JSON.parse(options.body).text.body);
   return Response.json({messages:[{id:'wamid.synthetic-reply'}]});
  }
  assert.equal(href,'https://sankalpa.mx/api/integrations/orbita/events');
  assert.equal(options.headers.Authorization,`Bearer ${auth}`);
  assert.equal(options.redirect,'error');
  alerts.push(JSON.parse(options.body));
  return new Response(null,{status:alertStatus});
 }});
 return {result,job,calls,alerts,outbound};
}

test('sales worker notifies Sankalpa after saving and sending an unresolved response',async()=>{
 const {job,result,alerts,outbound,calls}=await runMessage('Estoy en Mérida. Mi hijo no tolera nada de nueces, ¿usan la misma sartén?');
 assert.equal(result.status,'accepted');
 assert.match(outbound[0],/No puedo confirmar.*equipo de cocina/);
 assert.deepEqual(alerts,[{type:'needs_human',message_id:job.id,channel_id:'test-channel',branch_id:'merida',
  sender:'525500000007',reason:'allergy_question'}]);
 assert(calls.indexOf('orbita_finish')<calls.indexOf('https://sankalpa.mx'));
});

test('approved facts and receipt acknowledgements never send a conversation alert',async()=>{
 const known=await runMessage('Soy celíaca, ¿de verdad no hay trigo?');
 assert.equal(known.result.status,'accepted');
 assert.match(known.outbound[0],/contacto con trigo/);
 assert.equal(known.alerts.length,0);
 assert(!known.calls.includes('orbita_handoff'));
 const receipt=await runMessage('Aquí va mi comprobante',{mediaId:'synthetic-file'});
 assert.equal(receipt.result.status,'accepted');
 assert.match(receipt.outbound[0],/Está en revisión/);
 assert.equal(receipt.alerts.length,0);
 assert(receipt.calls.includes('orbita_handoff'));
});

test('a panel outage leaves the durable handoff and never retries a WhatsApp send',async()=>{
 const {result,calls,alerts,outbound}=await runMessage('Necesito que me atienda una persona porfa',{alertStatus:503});
 assert.equal(result.status,'accepted');
 assert.equal(alerts.length,1);
 assert.equal(outbound.length,1);
 assert(calls.includes('orbita_handoff'));
 assert(!calls.includes('orbita_fail_job'));
});
