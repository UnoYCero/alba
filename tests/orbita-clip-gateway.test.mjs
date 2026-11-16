import test from 'node:test';
import assert from 'node:assert/strict';
import {createSalesConnector} from '../orbita-server/sales-connector.mjs';
const credentials={siteBase:'https://lajstcbseugkjmkasnjd.supabase.co/functions/v1/orbita-integration',siteToken:'synthetic-site-token'};
test('Clip gateway uses only an allowlisted server origin and a private token',async()=>{
 const calls=[],token='synthetic-private-token-'.repeat(3),input={orderId:'orbita-fixture',reference:'fixture',customerId:'client',customerPhone:'525512345678',branchId:'cdmx',totalMxn:660};
 const connector=createSalesConnector(credentials,async(url,options)=>{calls.push({url,options});return Response.json({url:'https://pago.payclip.com/test'});},{clipOrigin:'https://sankalpa-kali.netlify.app',clipToken:token});
 assert.match((await connector.paymentLink(input)).url,/payclip/);assert.equal(calls[0].url,'https://sankalpa-kali.netlify.app/api/integrations/orbita/clip-link');
 assert.equal(calls[0].options.headers.Authorization,'Bearer '+token);assert.equal(calls[0].options.redirect,'error');assert.deepEqual(JSON.parse(calls[0].options.body),input);
 let called=false;const invalid=createSalesConnector(credentials,async()=>{called=true;throw Error();},{clipOrigin:'https://sankalpa.mx.attacker.invalid',clipToken:token});
 await assert.rejects(invalid.paymentLink(input),/CLIP_GATEWAY_NOT_CONFIGURED/);assert.equal(called,false);
});
