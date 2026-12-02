const PREFIX='ORBITA_IMAGE_V1\n';
function imageUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&u.hostname.includes('.')&&!/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname)&&value.length<=1200;}catch{return false;}}
export function menuImageReply(url,caption){
 if(!imageUrl(url)||caption.length>1000)return caption;
 return PREFIX+JSON.stringify({link:url,caption});
}
export function outboundReply(reply){
 if(typeof reply!=='string'||!reply.length)throw Error('REPLY_INVALID');
 if(reply.startsWith(PREFIX)){
  let image;try{image=JSON.parse(reply.slice(PREFIX.length));}catch{throw Error('REPLY_INVALID');}
  if(!imageUrl(image?.link)||typeof image.caption!=='string'||image.caption.length>1000||Object.keys(image).some(k=>!['link','caption'].includes(k)))throw Error('REPLY_INVALID');
  return {type:'image',image};
 }
 return {type:'text',text:{preview_url:false,body:reply.slice(0,4000)}};
}
export function replyText(reply){return outboundReply(reply).image?.caption||reply;}

export function withClosingQuestion(reply,followUp){
 const {image}=outboundReply(reply);
 const body=(image?.caption??reply).trimEnd();
 const lastQuestion=[...body.matchAll(/¿[^¿?\r\n]+\?/g)].at(-1);
 const endsWithQuestion=body.endsWith('?')&&!/https?:\/\/\S+\?$/.test(body);
 if(endsWithQuestion&&body.length<=4000)return {reply,added:false};
 const question=lastQuestion?.[0]??followUp;
 const context=lastQuestion?[body.slice(0,lastQuestion.index).trimEnd(),body.slice(lastQuestion.index+question.length).trim()].filter(Boolean).join(' '):body;
 const separator=lastQuestion?' ':'\n\n';
 const text=[context.slice(0,4000-question.length-separator.length).trimEnd(),question].filter(Boolean).join(separator);
 return {reply:image?menuImageReply(image.link,text):text,added:!lastQuestion};
}
