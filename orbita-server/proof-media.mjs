import {boundedBody} from './security.mjs';
const MAX=5*1024*1024;
export async function retrieveProof({mediaId,phoneNumberId,token,fetcher=fetch}){
 if(!/^\d{6,30}$/.test(mediaId||'')||!/^\d{6,30}$/.test(phoneNumberId||'')||typeof token!=='string'||!token)throw Error('MEDIA_UNAVAILABLE');
 const headers={Authorization:`Bearer ${token}`},signal=()=>AbortSignal.timeout(12000);
 const meta=await fetcher(`https://graph.facebook.com/v25.0/${mediaId}?phone_number_id=${phoneNumberId}`,{headers,redirect:'error',signal:signal()});
 if(!meta.ok)throw Error('MEDIA_UNAVAILABLE');
 const data=await meta.json(),mime=String(data.mime_type||'').toLowerCase();
 if(!['image/jpeg','image/png','application/pdf'].includes(mime)||!Number.isSafeInteger(data.file_size)||data.file_size<1||data.file_size>MAX)throw Error('MEDIA_UNAVAILABLE');
 const url=new URL(data.url);
 if(url.protocol!=='https:'||url.username||url.password||url.port||!['lookaside.fbsbx.com','graph.facebook.com'].includes(url.hostname))throw Error('MEDIA_UNAVAILABLE');
 const response=await fetcher(url.href,{headers,redirect:'error',signal:signal()});
 if(!response.ok)throw Error('MEDIA_UNAVAILABLE');
 const bytes=await boundedBody(response,MAX);
 if(bytes.length!==data.file_size)throw Error('MEDIA_UNAVAILABLE');
 const magic=mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:mime==='image/png'?bytes.length>=8&&[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x):new TextDecoder().decode(bytes.slice(0,5))==='%PDF-';
 if(!magic)throw Error('MEDIA_UNAVAILABLE');
 return {bytes,mime};
}
