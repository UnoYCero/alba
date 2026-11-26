import assert from 'node:assert/strict';
import test from 'node:test';
import {MODEL} from '../orbita-server/openai.mjs';
import {LUNA_SALES_MODEL,planSales,salesRequest} from '../orbita-server/sales-openai.mjs';
import {prepareSalesReply} from '../orbita-server/sales.mjs';

const conversation={persona:'sofia-sankalpa',stage:'discovery',facts:{businessName:'Sankalpa'},
 history:[],message:'me puedes decir qué comida tienen?'};
const plan={topic:'menu',catalogIntent:'current',cityId:null,quantity:null,name:null,email:null,address:null,
 postalCode:null,reply:'¿En qué ciudad necesitas la entrega?'};

test('Sofia uses Luna within the deployed reservation limit and other sales conversations keep the same schema and model',()=>{
 const current=salesRequest({...conversation,persona:null});
 const candidate=salesRequest(conversation);
 assert.equal(current.model,MODEL);
 assert.equal(candidate.model,LUNA_SALES_MODEL);
 assert.equal(current.reasoning,undefined);
 assert.deepEqual(candidate.reasoning,{effort:'none'});
 assert.equal(candidate.store,false);
 assert.equal(candidate.max_output_tokens,512);
 assert.deepEqual(candidate.text,current.text);
});

test('the OpenAI adapter accepts Luna and a Luna snapshot and rejects other models or incomplete output',async()=>{
 const mockResponse=(model,status='completed')=>async (url,options)=>{
  assert.equal(String(url),'https://api.openai.com/v1/responses');
  assert.equal(options.redirect,'error');
  assert.equal(JSON.parse(options.body).model,LUNA_SALES_MODEL);
  return Response.json({object:'response',status,model,output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(plan)}]}],
   usage:{input_tokens:110,output_tokens:80}});
 };
 for(const model of [LUNA_SALES_MODEL,'gpt-6-luna-2026-11-01']){
  const result=await planSales(conversation,'synthetic-test-key',mockResponse(model));
  assert.deepEqual(result.plan,plan);
  assert.equal(result.status,'classified');
  assert.equal(result.model,LUNA_SALES_MODEL);
 }
 for(const [model,status] of [[MODEL,'completed'],[LUNA_SALES_MODEL,'incomplete']]){
  const result=await planSales(conversation,'synthetic-test-key',mockResponse(model,status));
  assert.equal(result.status,'invalid');
  assert.equal(result.plan,null);
 }
});

test('a Sofia reply can be billed by the legacy reservation RPC and audited under Luna',async()=>{
 const tenantId='53eefea1-ce35-4449-8d93-3ba510577b15';
 const profile={version:1,mode:'production',businessName:'Sankalpa',branches:[{id:'cdmx',name:'CDMX',aliases:[]}],faq:{}};
 const env={ORBITA_OPENAI_API_KEY:'synthetic-test-key',ORBITA_CREDENTIAL_KEY:'ab'.repeat(32),
  ORBITA_SALES_PROFILES:JSON.stringify({[tenantId]:profile})};
 let decisions=0;
 const database={rpc:async(name,params)=>{
  if(name==='orbita_reserve_openai_usage'){
   assert.equal(params.p_output_tokens,512);
   return true;
  }
  assert.equal(name,'orbita_save_decision');
  decisions++;
  const decision=params.p_decision;
  assert.equal(decision.model,MODEL);
  assert.equal(decision.requestedModel,LUNA_SALES_MODEL);
  assert.equal(decision.actualModel,LUNA_SALES_MODEL);
  assert.deepEqual(decision.usage,{inputTokens:110,outputTokens:80});
 }};
 const store={context:async()=>({state:{},revision:0}),commit:async()=>{}};
 const result=await prepareSalesReply({id:'test-job',tenantId,jevEnabled:true,
  message:{id:'wamid.test',body:'¿Qué tienen para comer?',from:'525500000019',receivedAt:new Date().toISOString()}},
  {env,database,store,planner:async()=>({status:'classified',model:LUNA_SALES_MODEL,plan,usage:{inputTokens:110,outputTokens:80}})});
 assert.match(result.reply,/entrega.*CDMX/);
 assert.equal(decisions,1);
});
