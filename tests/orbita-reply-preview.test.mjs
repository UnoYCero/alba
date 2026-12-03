import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { app, commerceFixture, accessCode, sender } from '../scripts/commerce-fixture.mjs';
import { sealCredentials } from '../orbita-server/security.mjs';
import { receiveWebhook } from '../orbita-server/webhook.mjs';
import { sendReply } from '../orbita-server/engine.mjs';
import { createPortalHandler } from '../orbita-server/portal.mjs';
import { commerceStoreFor } from '../orbita-server/commerce.mjs';
import { sankalpaPreviewChannel } from '../orbita-server/sankalpa-preview-channel.mjs';
import { prepareReplyPreview } from '../orbita-server/reply-preview.mjs';

const { tenantId, phoneNumberId, wabaId } = sankalpaPreviewChannel;
const channelId = '11111111-0000-4000-8000-000000000001';
const siteBase = 'https://lajstcbseugkjmkasnjd.supabase.co/functions/v1/orbita-integration';
const metaSecret = 'synthetic-webhook-signature-test';
const origin = 'https://albavision.tech';

test('the draft uses the Sofía model on the latest turn and keeps prior delivered text',async()=>{
  const replies=[];
  const row=(id,body,reply)=>({id,reply,direction:'customer',delivery:'preview',
    message:{id,body,from:sender,receivedAt:new Date().toISOString()}});
  const messages=[row('latest','Oye, ¿cómo funciona Sankalpa?'),row('earlier','Hola','¡Hola de parte de Sankalpa!')];
  const env={ORBITA_CREDENTIAL_KEY:'ab'.repeat(32),ORBITA_OPENAI_API_KEY:'fixture-not-an-api-key',
   ORBITA_SALES_PROFILES:JSON.stringify({[tenantId]:{
    version:1,mode:'production',businessName:'Sankalpa',branches:[{id:'cdmx',name:'CDMX',aliases:[]}],
    faq:{funcionamiento:'Ofrecemos menús semanales en Sankalpa.'},capabilities:{},
   }})};
  const draft=await prepareReplyPreview({tenant:tenantId,channel:channelId,messages,env,credentials:{siteBase,siteToken:'fixture'},
    fetcher:async(url,options)=>{
      assert.equal(String(url),'https://api.openai.com/v1/responses');
      const request=JSON.parse(options.body);
      replies.push(request);
      const plan={topic:'funcionamiento',reply:'Te cuento cómo funciona.'};
      return Response.json({object:'response',status:'completed',model:request.model,
        output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(plan)}]}],
        usage:{input_tokens:42,output_tokens:13}});
    }});
  assert.equal(replies.length,1);
  assert.equal(replies[0].model,'gpt-6-luna');
  assert.equal(replies[0].store,false);
  const input=JSON.parse(replies[0].input[0].content);
  assert.equal(input.history.at(-1).text,'¡Hola de parte de Sankalpa!');
  assert.equal(draft.messageId,'latest');
  assert.match(draft.text,/menús semanales/);
});

function webhook(field, detail) {
  const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{
    id: wabaId,
    changes: [{ field, value: { metadata: { phone_number_id: phoneNumberId }, ...detail } }],
  }] });
  return new Request(origin + '/webhooks/whatsapp', {
    method: 'POST', body: payload,
    headers: { 'x-hub-signature-256': 'sha256=' + createHmac('sha256', metaSecret).update(payload).digest('hex') },
  });
}

test('real-channel intake, inbox, reply preview and manual reply work without sending or modifying ERP records', async t => {
  const fixture = await commerceFixture();
  const { pg, env, database } = fixture;
  t.after(() => pg.close());
  await pg.exec('reset role');
  await pg.exec(await readFile(new URL('../orbita-database/preview-intake.sql', import.meta.url), 'utf8'));
  await pg.exec('set role service_role');
  await database.rpc('orbita_create_tenant', { p_id: tenantId, p_slug: 'sankalpa-preview', p_name: 'Sankalpa', p_budget: null });
  const credentials = await sealCredentials({
    siteBase, siteToken: 'synthetic-catalog-token', metaAccessToken: 'synthetic-meta-token',
  }, env.ORBITA_CREDENTIAL_KEY, tenantId, channelId);
  await database.rpc('orbita_create_channel', {
    p_id: channelId, p_tenant_id: tenantId, p_app_id: app, p_waba_id: wabaId, p_phone_id: phoneNumberId,
    p_connector: 'sankalpa-guided-v1', p_credentials: credentials, p_mode: 'production', p_allowed: null,
  });
  await database.rpc('orbita_prepare_sankalpa_preview', { p_channel: channelId, p_credentials: credentials });
  await assert.rejects(database.rpc('orbita_activate_channel', { p_id: channelId, p_credentials: credentials }), /orbita_preview_cannot_send/);
  await database.rpc('orbita_tenant_state', { p_id: tenantId, p_paused: false });
  Object.assign(env, {
    ORBITA_META_APP_SECRET: metaSecret,
    ORBITA_SALES_PROFILES: JSON.stringify({ [tenantId]: {
      version: 1, mode: 'production', businessName: 'Sankalpa',
      branches: [{ id: 'cdmx', name: 'CDMX', aliases: ['Ciudad de México'] }],
      faq: {}, capabilities: { registration: true, orders: true, payments: true },
    } }),
    ORBITA_PORTAL_ACCOUNTS: JSON.stringify([...JSON.parse(env.ORBITA_PORTAL_ACCOUNTS),
      { id: 'preview', name: 'Sankalpa', tenantId, accessHash: createHash('sha256').update(accessCode).digest('hex') },
    ]),
  });
  const now = Math.floor(Date.now() / 1000);
  const body = 'Oye, ¿cuánto cuesta el menú de CDMX?';
  const incoming = { messages: [{ id: 'wamid.preview', from: sender, timestamp: String(now - 10), type: 'text', text: { body } }] };
  const store = commerceStoreFor(database, env);
  assert.equal((await (await receiveWebhook(webhook('messages', incoming), env, database)).json()).added, 0);
  assert.deepEqual(await store.inbox(tenantId), []);
  env.ORBITA_SANKALPA_PREVIEW_ENABLED = 'true';
  assert.equal((await (await receiveWebhook(webhook('messages', incoming), env, database)).json()).added, 1);
  assert.equal((await (await receiveWebhook(webhook('messages', incoming), env, database)).json()).added, 0);
  assert.equal(await database.rpc('orbita_claim', { p_owner: crypto.randomUUID() }), null);
  const stored = (await pg.query('select body,sender,delivery from orbita.messages where channel_id=$1', [channelId])).rows[0];
  assert(!stored.body.includes(body));
  assert.notEqual(stored.sender, sender);
  assert.equal(stored.delivery, 'preview');

  const hits = [];
  const handler = createPortalHandler({ env, database, productionCheck: () => true, fetcher: async (url, options) => {
    hits.push([url, options.method]);
    assert.equal(url, siteBase + '/catalog');
    assert.equal(options.method, 'GET');
    return Response.json({
      branches: [{ id: 'cdmx', name: 'CDMX' }], dishes: [], packages: [],
      menus: [{ id: 'menu-preview', name: 'Menú semanal de prueba', branchId: 'cdmx', status: 'abierto', priceMxn: 660 }],
    });
  } });
  async function signIn(account) {
    const res = await handler(new Request(origin + '/orbita/panel/session', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ account, code: accessCode }),
    }));
    assert.equal(res.status, 200);
    return { Cookie: res.headers.get('set-cookie').split(';')[0], 'X-Orbita-CSRF': (await res.json()).csrf };
  }
  const auth = await signIn('preview');
  function post(path, data, session = auth) {
    return handler(new Request(origin + '/orbita/panel' + path, {
      method: 'POST', headers: { ...session, Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    }));
  }
  const [row] = await store.inbox(tenantId);
  assert.equal(row.awaitingReply, true);
  const input = { channelId, sender, messageId: row.id };
  assert.equal((await post('/reply-preview', input, await signIn('other'))).status, 403);
  assert.equal((await post('/agent-state', { channelId, enabled: true })).status, 409);
  const stale = await post('/reply-preview', { ...input, messageId: crypto.randomUUID() });
  assert.equal((await stale.json()).error, 'PREVIEW_STALE');
  const preview = await post('/reply-preview', input);
  assert.equal(preview.status, 200);
  const { draft } = await preview.json();
  assert.equal(draft.messageId, row.id);
  assert.match(draft.text, /\$660/);
  assert.match(draft.text, /\?$/);
  assert.deepEqual(hits, [[siteBase + '/catalog', 'GET']]);
  assert.deepEqual(await store.list(tenantId), []);

  const echo = { message_echoes: [{ id: 'wamid.human', to: sender, timestamp: String(now), type: 'text', text: { body: 'Te atendemos por aquí.' } }] };
  await receiveWebhook(webhook('smb_message_echoes', echo), env, database);
  assert.equal((await store.inbox(tenantId))[0].awaitingReply, false);
  assert.equal((await post('/reply-preview', input)).status, 409);

  await receiveWebhook(webhook('messages', { messages: [{
    id: 'wamid.followup', from: sender, timestamp: String(now + 1),
    type: 'text', text: { body: 'Oye, prefiero hablar con una persona' },
  }] }), env, database);
  const [followup] = await store.inbox(tenantId);
  assert.equal(followup.awaitingReply, true);
  assert.notEqual(followup.id, row.id);
  assert.equal((await post('/reply-preview', input)).status, 409);
  const handoff = await post('/reply-preview', { ...input, messageId: followup.id });
  assert.equal(handoff.status, 200);
  assert.equal((await handoff.json()).draft.requiresReview, true);
  assert.equal((await store.inbox(tenantId))[0].needsHuman, false);
  assert.equal(await database.rpc('orbita_claim', { p_owner: crypto.randomUUID() }), null);
  assert.deepEqual(await sendReply({ phoneNumberId }, 'No enviar', {}, async () => {
    assert.fail('Must not call WhatsApp to send a preview');
  }), { status: 'rejected', error: 'PREVIEW_ONLY' });
});
