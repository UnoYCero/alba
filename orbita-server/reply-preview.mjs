import {prepareSalesReply} from './sofia-trial/sales.mjs';
import {createSalesConnector} from './sofia-trial/sales-connector.mjs';
import {outboundReply,replyText} from './sofia-trial/reply-media.mjs';
import {sankalpaPreviewChannel} from './sankalpa-preview-channel.mjs';

const pending = new Set(['preview','expired','pending','rejected']);
export function latestReplyTarget(messages) {
  const latest=messages[0];
  if (latest?.direction!=='customer'||latest.held||!pending.has(latest.delivery)) return null;
  const manual=messages.find(row=>row.direction==='business');
  return manual&&Date.parse(manual.message.receivedAt)>=Date.parse(latest.message.receivedAt) ? null : latest;
}

export async function prepareReplyPreview({tenant,channel,messages,env,credentials,fetcher=fetch}) {
  const targetMessage=latestReplyTarget(messages);
  if (tenant !== sankalpaPreviewChannel.tenantId || !targetMessage) return null;
  const profile=JSON.parse(env.ORBITA_SALES_PROFILES||'{}')[tenant];
  if (!profile) throw Error('PREVIEW_UNAVAILABLE');
  const previewEnv = {...env, ORBITA_SALES_LEARNING_ENABLED:'false', ORBITA_SALES_PROFILES:JSON.stringify({
    [tenant]: {...profile, mode:'production', capabilities:{registration:false,orders:false,payments:false}},
  })};
  // Reuse the rules and current catalogue while keeping credentials on the server.
  const source = createSalesConnector(credentials, async (url,options) => {
    const target=new URL(url);
    const sourceBase=new URL(credentials.siteBase);
    if (options.method!=='GET' || target.origin!==sourceBase.origin ||
      !['/catalog','/commerce/options'].includes(target.pathname.slice(sourceBase.pathname.length)) ||
      !target.pathname.startsWith(sourceBase.pathname+'/')) throw Error('PREVIEW_READ_ONLY');
    return fetcher(url,options);
  });
  let catalog;
  const connector={catalog:()=>catalog??=source.catalog(),extraOptions:source.extraOptions};
  let state={}, requiresReview=false, result;
  const store = {
    context:async()=>({state,revision:0}),
    commit:async(_job,_owner,_revision,next)=>{state=next;},
  };
  const database = {rpc:async name=>{
    if (name==='orbita_handoff') {requiresReview=true;return;}
    if (name==='orbita_reserve_openai_usage') return true;
    if (name==='orbita_save_decision') return;
    throw Error('PREVIEW_NO_DATABASE_WRITES');
  }};
  // Only the requested turn uses the model. Replaying older turns reconstructs
  // context in memory without extra provider calls, writes, or WhatsApp sends.
  const previewDeadline=AbortSignal.timeout(14000);
  const modelFetch=(url,options)=>{
    if (String(url)!=='https://api.openai.com/v1/responses') throw Error('PREVIEW_INVALID_MODEL_ENDPOINT');
    return fetcher(url,{...options,signal:options.signal?AbortSignal.any([previewDeadline,options.signal]):previewDeadline});
  };
  for (const row of messages.slice(0,8).reverse()) {
    if (row.direction==='business') {state={};continue;}
    requiresReview=false;
    result=await prepareSalesReply({
      id:row.id,tenantId:tenant,channelId:channel,message:row.message,
      jevEnabled:row.id===targetMessage.id&&Boolean(env.ORBITA_OPENAI_API_KEY),
    },{env:previewEnv,store,database,connector,fetcher:modelFetch});
    const lastReply=state.sales?.history?.at(-1);
    if(row.id!==targetMessage.id&&row.reply&&lastReply?.role==='assistant'){
      lastReply.text=replyText(row.reply).slice(0,700);
    }
  }
  if (!result?.reply) return null;
  const outgoing=outboundReply(result.reply);
  return {messageId:targetMessage.id,text:outgoing.image?.caption??outgoing.text.body,
    hasImage:outgoing.type==='image',requiresReview};
}
