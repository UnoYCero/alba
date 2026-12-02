import {prepareSalesReply} from './sofia-trial/sales.mjs';
import {createSalesConnector} from './sofia-trial/sales-connector.mjs';
import {outboundReply} from './sofia-trial/reply-media.mjs';
import {sankalpaPreviewChannel} from './sankalpa-preview-channel.mjs';

const pending = new Set(['preview','expired','pending','rejected']);
export function latestReplyTarget(messages) {
  const latest=messages[0];
  if (latest?.direction!=='customer'||latest.held||!pending.has(latest.delivery)) return null;
  const manual=messages.find(row=>row.direction==='business');
  return manual&&Date.parse(manual.message.receivedAt)>=Date.parse(latest.message.receivedAt) ? null : latest;
}

export async function prepareReplyPreview({tenant,channel,messages,env,credentials,fetcher=fetch}) {
  if (tenant !== sankalpaPreviewChannel.tenantId || !latestReplyTarget(messages)) return null;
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
    throw Error('PREVIEW_NO_DATABASE_WRITES');
  }};
  for (const row of messages.slice(0,8).reverse()) {
    if (row.direction==='business') {state={};continue;}
    requiresReview=false;
    result=await prepareSalesReply({
      id:row.id,tenantId:tenant,channelId:channel,message:row.message,jevEnabled:false,
    },{env:previewEnv,store,database,connector});
  }
  if (!result?.reply) return null;
  const outgoing=outboundReply(result.reply);
  return {messageId:messages[0].id,text:outgoing.image?.caption??outgoing.text.body,
    hasImage:outgoing.type==='image',requiresReview};
}
