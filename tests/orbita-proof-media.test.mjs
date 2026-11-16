import test from 'node:test';
import assert from 'node:assert/strict';
import {retrieveProof} from '../orbita-server/proof-media.mjs';
import {createPortalHandler} from '../orbita-server/portal.mjs';
import {commerceFixture,channel,sender,accessCode} from '../scripts/commerce-fixture.mjs';
const png=new Uint8Array([137,80,78,71,13,10,26,10]);
test('proof retrieval only uses Meta hosts, bounded files and validated content',async()=>{
 const calls=[];const fetcher=async(url,options)=>{calls.push({url:String(url),options});return calls.length===1?Response.json({url:'https://lookaside.fbsbx.com/whatsapp_business/attachments/123',mime_type:'image/png',file_size:png.length}):new Response(png);};
 const file=await retrieveProof({mediaId:'123456789',phoneNumberId:'123456789',token:'test-token',fetcher});
 assert.equal(file.mime,'image/png');assert.deepEqual(file.bytes,png);assert.equal(calls.length,2);assert(calls.every(c=>c.options.redirect==='error'));
 let download=false;await assert.rejects(retrieveProof({mediaId:'123456789',phoneNumberId:'123456789',token:'test-token',fetcher:async()=>{if(download)throw Error('unexpected');download=true;return Response.json({url:'https://attacker.invalid/file',mime_type:'image/png',file_size:png.length});}}));
 assert.equal(download,true);
 await assert.rejects(retrieveProof({mediaId:'123456789',phoneNumberId:'123456789',token:'test-token',fetcher:async url=>String(url).includes('graph.facebook.com')?Response.json({url:'https://lookaside.fbsbx.com/file',mime_type:'image/png',file_size:8}):new Response('badbytes')}));
});
test('only the owner tenant can download a flagged proof',async t=>{
 const f=await commerceFixture();t.after(()=>f.pg.close());const incoming=await f.receive('comprobante',{mediaId:'123456789'});let downloads=0;
 const fetcher=async url=>{downloads++;return String(url).includes('graph.facebook.com')?Response.json({url:'https://lookaside.fbsbx.com/file',mime_type:'image/png',file_size:png.length}):new Response(png)};
 const handler=createPortalHandler({env:f.env,database:f.database,fetcher,productionCheck:()=>true});
 async function login(account){const response=await handler(new Request('https://albavision.tech/orbita/panel/session',{method:'POST',headers:{Origin:'https://albavision.tech','Content-Type':'application/json'},body:JSON.stringify({account,code:accessCode})}));return response.headers.get('set-cookie').split(';')[0];}
 const own=await login('demo'),other=await login('other'),path=`https://albavision.tech/orbita/panel/proof?channel=${channel}&sender=${sender}&message=${incoming.job.id}`;
 assert.equal((await handler(new Request(path))).status,403);
 assert.equal((await handler(new Request(path,{headers:{Cookie:other}}))).status,404);assert.equal(downloads,0);
 const forged=path.replace(`sender=${sender}`,'sender=525500000099');assert.equal((await handler(new Request(forged,{headers:{Cookie:own}}))).status,404);assert.equal(downloads,0);
 const response=await handler(new Request(path,{headers:{Cookie:own}}));assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/png');assert.match(response.headers.get('content-disposition'),/attachment/);assert.equal(downloads,2);
});
