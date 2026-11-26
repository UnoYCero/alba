import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import test from 'node:test';
import { app, channel, commerceFixture, otherTenant, phone, tenant } from '../scripts/commerce-fixture.mjs';
import { prepareSalesReply } from '../orbita-server/sales.mjs';
import { sealCredentials } from '../orbita-server/security.mjs';

test('repairs a blocked conversation and reuses successful guidance only within the same tenant',async t=>{
 const { database, env, pg, store }=await commerceFixture();
 t.after(()=>pg.close());
 await pg.exec('reset role');
 await pg.exec(await readFile(new URL('../orbita-database/sales-learning.sql',import.meta.url),'utf8'));
 const permissions=(await pg.query(`select
  has_function_privilege('anon','public.orbita_sales_learning_hints(uuid,uuid)','EXECUTE') as anon_can_read,
  has_function_privilege('authenticated','public.orbita_sales_learning_signal(uuid,uuid,text,boolean)','EXECUTE') as user_can_write`)).rows[0];
 assert.deepEqual(permissions,{anon_can_read:false,user_can_write:false});
 await pg.exec('set role service_role');

 const otherChannel='00000000-0000-4000-8000-000000000007',otherPhone='123456780';
 const credentials=await sealCredentials({metaAccessToken:'synthetic'},env.ORBITA_CREDENTIAL_KEY,otherTenant,otherChannel);
 await database.rpc('orbita_create_channel',{p_id:otherChannel,p_tenant_id:otherTenant,p_app_id:app,p_waba_id:otherPhone,p_phone_id:otherPhone,
  p_connector:'sankalpa-guided-v1',p_credentials:credentials,p_mode:'production',p_allowed:null});
 await database.rpc('orbita_activate_channel',{p_id:otherChannel,p_credentials:credentials});
 await database.rpc('orbita_tenant_state',{p_id:otherTenant,p_paused:false});

 const branch={id:'cdmx',name:'CDMX',aliases:[]};
 const profile={version:1,mode:'production',businessName:'Negocio de prueba',branches:[branch],faq:{}};
 env.ORBITA_SALES_ENABLED='true';
 env.ORBITA_AI_PROVIDER='openai';
 env.ORBITA_SALES_LEARNING_ENABLED='true';
 env.ORBITA_SALES_PROFILES=JSON.stringify({[tenant]:profile,[otherTenant]:profile});
 const connector={catalog:async()=>({branches:[branch],dishes:[],menus:[{id:'menu-test',name:'Menú de prueba',branchId:'cdmx',priceMxn:660,status:'abierto'}]})};
 let index=0;
 const dialogues=new Map();
 async function reply(body,sender,numberId=phone){
  const owner=crypto.randomUUID(),id=++index;
  await database.rpc('orbita_ingest',{p_app_id:app,p_events:[{kind:'inbound',id:`wamid.learning.${id}`,wabaId:numberId,phoneNumberId:numberId,
   from:sender,body,type:'text',receivedAt:new Date().toISOString()}]});
  const job=await database.rpc('orbita_claim',{p_owner:owner});
  assert.equal(job.channelId,numberId===phone?channel:otherChannel);
  const result=await prepareSalesReply({...job,jevEnabled:false},{env,database,owner,store,connector});
  await database.rpc('orbita_prepare_reply',{p_message_id:job.id,p_owner:owner,p_reply:result.reply});
  assert.equal(await database.rpc('orbita_commerce_begin_send',{p_message_id:job.id,p_owner:owner}),true);
  await database.rpc('orbita_finish',{p_message_id:job.id,p_owner:owner,p_delivery:{status:'accepted',messageId:`wamid.out.${id}`,credentialRevision:1}});
  const key=`${numberId}:${sender}`;
  if(!dialogues.has(key))dialogues.set(key,[]);
  dialogues.get(key).push({client:body,agent:result.reply});
  return result.reply;
 }

 for(const sender of ['525500000101','525500000102','525500000103']){
  await reply('quiero pedir un paquete en cdmx',sender);
  assert.match(await reply('sipi te paso todo',sender),/¿A nombre de quién/);
  assert.match(await reply('sí',sender),/Puedes mandarme juntos/);
  assert.match(await reply('soy Dani Sol, mi mail es dani@example.com y es en Cedro 84 Narvarte cdmx cp 03020',sender),/¿Confirmas estos datos/);
 }
 const learned=(await pg.query('select tenant_id,sender,strategy,recovered_at from orbita.sales_learning_evidence')).rows;
 assert.equal(learned.length,3);
 assert(learned.every(entry=>entry.tenant_id===tenant&&/^h1_[a-f0-9]{64}$/.test(entry.sender)&&entry.strategy==='registration_field'&&entry.recovered_at));

 await reply('quiero pedir un paquete en cdmx','525500000104');
 assert.match(await reply('va','525500000104'),/Puedes mandarme juntos/);
 await reply('quiero pedir un paquete en cdmx','525500000104',otherPhone);
 assert.match(await reply('va','525500000104',otherPhone),/¿A nombre de quién/);

 await reply('quiero pedir un paquete en cdmx','525500000107');
 assert.match(await reply('va','525500000107'),/Puedes mandarme juntos/);
 await reply('quiero pedir un paquete en cdmx','525500000108');
 assert.match(await reply('va','525500000108'),/¿A nombre de quién/);

 assert.match(await reply('soy de merida, mi hijo no puede comer cacahuate ni poquito, sí es seguro?','525500000105'),/No puedo confirmar.*equipo de cocina/i);
 assert.match(await reply('no sé el folio, me puede contestar una persona?','525500000106'),/alguien del equipo/);
 const held=(await pg.query('select count(*)::integer as count from orbita.conversations where held')).rows[0].count;
 assert.equal(held,2);
 const reportPath=process.env.ORBITA_TEST_LEARNING_EVIDENCE;
 if(reportPath){
  const labels=['Recuperación 1','Recuperación 2','Recuperación 3','Aplicación temprana','Otro negocio',
   'Nueva aplicación sin recuperación registrada','Orientación retirada','Derivación por alergia','Derivación solicitada'];
  const cases=Array.from(dialogues.values(),(transcript,i)=>({label:labels[i],transcript}));
  await writeFile(reportPath,JSON.stringify({cases,successfulBeforeActivation:learned.length,held},null,2));
 }
});
