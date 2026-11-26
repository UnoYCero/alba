import assert from 'node:assert/strict';
import test from 'node:test';
import { prepareSalesReply } from '../orbita-server/sales.mjs';

const tenantId='sales-registration-test';
const branch={id:'cdmx',name:'CDMX',aliases:[],coverage:['Narvarte']};
const menu={id:'menu-demo',branchId:branch.id,name:'Menú semanal CDMX',status:'abierto',priceMxn:660};

function registrationChat(){
 const env={ORBITA_AI_PROVIDER:'openai',ORBITA_SALES_ENABLED:'true',ORBITA_SALES_PROFILES:JSON.stringify({[tenantId]:{
  version:1,mode:'production',businessName:'Sankalpa',branches:[branch],faq:{},capabilities:{registration:true,orders:true},
 }})};
 const registrations=[],orders=[];
 let state={},id=0;
 const store={context:async()=>({state,revision:0}),commit:async(_job,_owner,_revision,next)=>{state=structuredClone(next);}};
 const connector={
  catalog:async()=>({menus:[menu],dishes:[],branches:[branch]}),
  register:async input=>{registrations.push(input);return {customerId:'cliente-ficticio'};},
  extraOptions:async()=>[],
  quote:async input=>({input,branchId:branch.id,menuId:menu.id,totalMxn:720,currency:'MXN',quoteRevision:'fixed'}),
  createOrder:async input=>{orders.push(input);return {id:'SIM-03',status:'pending_payment',totalMxn:720};},
 };
 const database={rpc:async name=>assert.fail(`Unexpected DB call: ${name}`)};
 const say=async body=>(await prepareSalesReply({tenantId,jevEnabled:false,message:{id:String(++id),body,from:'525500000003',receivedAt:new Date().toISOString()}},{env,connector,store,database})).reply;
 return {say,registrations,orders,details:()=>state.sales.customer};
}

const combinedDetails='soy Dani Sol, mi mail es dani@example.com y es en Cedro 84 Narvarte cdmx cp 03020';

test('accepts casual agreement and collects combined registration details before asking for consent',async()=>{
 const {say,registrations,orders}=registrationChat();
 await say('me puedes apartar 1 paquete en cdmx?');
 assert.match(await say('sipi te paso todo'),/¿A nombre de quién/);
 const summary=await say(combinedDetails);
 assert.match(summary,/Dani Sol.*dani@example\.com.*Cedro 84 Narvarte cdmx, CP 03020/);
 assert.match(summary,/¿Confirmas estos datos/);
 assert.equal(registrations.length,0);
 assert.match(await say('está ahí arribita, dani@example.com'),/ya está en el resumen/);
 assert.match(await say('Cedro 84, Narvarte, CDMX'),/ya está en el resumen/);
 assert.equal(registrations.length,0);
 assert.match(await say('sí, esos son'),/sin adicionales/);
 const [registration]=registrations;
 assert.equal(registrations.length,1);
 assert.deepEqual(registration.customer,{
  name:'Dani Sol',email:'dani@example.com',address:'Cedro 84 Narvarte cdmx',postalCode:'03020',phone:'525500000003',
 });
 assert.match(await say('sin extras'),/\$720\.00/);
 assert.match(await say('sí, esos son'),/¿Confirmas el pedido/);
 assert.equal(orders.length,0);
 assert.match(await say('confirmo'),/^Ticket SIM-03/);
 assert.equal(orders.length,1);
});

test('keeps out-of-order contact details and does not interpret an address or a question as a name',async()=>{
 const {say,details,registrations}=registrationChat();
 await say('me puedes apartar 1 paquete en cdmx?');
 await say('va');
 assert.match(await say('dónde están ubicados'),/dirección|CDMX/i);
 assert.match(await say('está ahí arribita, dani@example.com'),/¿A nombre de quién/);
 assert.match(await say('Cedro 84, Narvarte, CDMX, C.P. 03020'),/¿A nombre de quién/);
 assert.equal(details().name,undefined);
 assert.equal(details().email,'dani@example.com');
 assert.match(await say('Dani Sol'),/¿Confirmas estos datos/);
 assert.equal(details().address,'Cedro 84, Narvarte, CDMX');
 assert.equal(details().postalCode,'03020');
 assert.equal(registrations.length,0);
 await say('sí, pero quiero revisar primero');
 assert.equal(registrations.length,0);
});

test('asks only for missing information when an address has no postal code',async()=>{
 const {say,registrations}=registrationChat();
 await say('me puedes apartar 1 paquete en cdmx?');
 await say('sipi te paso todo');
 assert.equal(await say('soy Dani Sol, mi mail es dani@example.com y es en Cedro 84 Narvarte cdmx'),'¿Cuál es tu código postal?');
 assert.match(await say('03020'),/Dani Sol.*dani@example\.com.*Cedro 84 Narvarte cdmx, CP 03020/);
 assert.equal(registrations.length,0);
});

test('keeps the corrected quantity and answers a payment question without losing registration',async()=>{
 const {say,registrations}=registrationChat();
 await say('hola quiero pedir uno en cdmx');
 assert.match(await say('mejor ponme tres, al final sí vamos a ser más'),/quedan 3 paquetes/);
 await say('va');
 assert.match(await say(combinedDetails),/Prepararé 3 paquete/);
 const paymentReply=await say('puedo pagar con tarjeta o puro spei?');
 assert.match(paymentReply,/pagar con tarjeta/);
 assert.doesNotMatch(paymentReply,/conocer el menú/);
 assert.match(await say('sí, esos son'),/Prepararé 3 paquete/);
 assert.equal(registrations.length,0);
 await say('sí, esos son');
 assert.equal(registrations.length,1);
});
