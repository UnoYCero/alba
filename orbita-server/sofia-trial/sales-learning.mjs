import {normalize} from './sales-profile.mjs';

export const registrationFieldsByStage={name:'name',email:'email',address:'address',postal:'postalCode'};
const fieldGuidance={
 name:'Puedes mandarme juntos tu nombre, correo, dirección y código postal. Con eso te preparo el resumen.',
 email:'Me falta tu correo. Puedes escribirlo como lo usas normalmente, por ejemplo nombre@ejemplo.com.',
 address:'Me falta la dirección de entrega. Puedes escribir la calle, el número y la colonia en el mismo mensaje.',
 postal:'Me falta el código postal de la entrega. ¿Me compartes los cinco dígitos?',
};

function recoveryStep({stage,customer},kind){
 if(kind==='registration_start')return {kind,stage,reply:'¿Te parece si seguimos con el registro? Puedes pasarme tu nombre, correo, dirección y código postal en un solo mensaje.'};
 if(kind==='registration_field'&&stage==='name'&&Object.values(customer).some(Boolean))
  return {kind,stage,reply:'Ya tengo parte de tus datos. ¿A nombre de quién lo preparamos?'};
 if(kind==='registration_field'&&Object.hasOwn(registrationFieldsByStage,stage))return {kind,stage,reply:fieldGuidance[stage]};
 if(kind==='quantity')return {kind,stage,reply:'¿Cuántos paquetes quieres en total? Puedes decirme, por ejemplo, «para dos personas, un paquete».'};
 return null;
}

function movedForward(recovery,state){
 if(recovery.kind==='registration_start')return Object.hasOwn(registrationFieldsByStage,state.stage)||state.stage==='consent';
 if(recovery.kind==='registration_field')return Boolean(state.customer[registrationFieldsByStage[recovery.stage]]);
 return Number.isSafeInteger(state.quantity)&&state.quantity!==recovery.quantity&&['offerRegistration','reviewCorrections'].includes(state.stage);
}

export function salesLearning({database,job,owner,state,enabled}){
 const initialStage=state.stage;
 const previous=state.history?.at(-1)?.text;
 const turn=state.conversationTurn;
 const pending=state.learningRecovery?.turn===turn-1?state.learningRecovery:null;
 const params={p_message_id:job.id,p_owner:owner};
 async function learningRpc(name,parameters){
  if(!enabled)return null;
  try{return await database.rpc(name,{...params,...parameters});}
  catch{console.warn('ORBITA_SALES_LEARNING_UNAVAILABLE',name);return null;}
 }
 const signal=(kind,recovered)=>learningRpc('orbita_sales_learning_signal',{p_strategy:kind,p_recovered:recovered});

 return async (reply,kind,{frustrated=false}={})=>{
  delete state.learningRecovery;
  if(pending&&movedForward(pending,state))await signal(pending.kind,true);
  const step=recoveryStep(state,kind);
  if(!step)return reply;
  const stillStuck=pending?.kind===kind&&pending.stage===state.stage&&initialStage===state.stage;
  if(stillStuck){
   if(pending.repeated)return reply;
   state.learningRecovery={...pending,turn,repeated:true};
   return `${step.reply} Si se te complica, puedo canalizarte con alguien del equipo.`;
  }
  const repeatedPrompt=initialStage===state.stage&&(frustrated||normalize(previous)===normalize(reply));
  const learned=repeatedPrompt?null:await learningRpc('orbita_sales_learning_hints');
  if(!repeatedPrompt&&!(Array.isArray(learned)&&learned.includes(kind)))return reply;
  state.learningRecovery={kind,stage:state.stage,turn,quantity:state.quantity??null};
  await signal(kind,false);
  return step.reply;
 };
}
