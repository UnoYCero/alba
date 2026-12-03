import {canonicalPhone,sealCredentials,openCredentials} from './security.mjs';
import {salesProfile,normalize,explicitCity,mentionedCities,cityQuestion,cityHint,publicSalesFacts} from './sales-profile.mjs';
import {planSales,salesRequest} from './sales-openai.mjs';
import {MODEL} from './openai.mjs';
import {parseQuantity} from './commerce.mjs';
import {menuImageReply,replyText,withClosingQuestion} from './reply-media.mjs';
import {SANKALPA_TENANT} from './sankalpa-knowledge.mjs';
import {registrationFieldsByStage,salesLearning} from './sales-learning.mjs';
const yes=text=>/^(si|si quiero|si por favor|correcto|correctos|confirmo|acepto|adelante|de acuerdo)[.!\s]*$/.test(normalize(text));
const confirmsOrderExplicitly=text=>/^(?:si[, ]+)?confirmo(?: (?:el|mi) pedido)?[.!\s]*$/.test(normalize(text));
const confirmsOrder=text=>confirmsOrderExplicitly(text)||/^si(?:[, ]+por favor)?[.!\s]*$/.test(normalize(text));
const allowsRegistrationQuestions=text=>yes(text)||/^(?:va|sale|dale|sipi|sip|ok|si)(?:[,\s]+(?:te paso (?:todo|mis datos|los datos)|vamos|porfa))?[.!\s]*$/.test(normalize(text));
const confirmsRegistrationDetails=text=>yes(text)||/^si[,\s]+(?:esos son(?: mis datos)?|son correctos|estan bien|asi es)[.!\s]*$/.test(normalize(text));
const money=value=>new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(value)+' MXN';
const packageLabel=quantity=>`${quantity} ${quantity===1?'paquete':'paquetes'}`;
const faqTopics=new Set(['funcionamiento','pago','ubicacion','cobertura','precio','menu','duda']);
const contactPrompts={
 name:'¿A nombre de quién lo preparamos?',
 email:'¿Qué correo quieres usar para tu registro?',
 address:'¿Cuál es la dirección de entrega?',
 postal:'¿Cuál es tu código postal?',
};
const detailedContactPrompts={...contactPrompts,email:'¿Qué correo quieres usar para tu registro? No necesito tu contraseña.',
 address:'¿Cuál es la dirección de entrega: calle, número, colonia y municipio?'};
const contactStages=new Set(Object.keys(contactPrompts));
const reviewQuestions={
 allergy_question:'¿Hay algún otro ingrediente o detalle que quieras dejarle al equipo de cocina?',
 payment_proof:'¿Hay algún detalle del pago que quieras agregar para la revisión?',
 payment_status:'¿Hay algún detalle del pago que quieras dejarle al equipo?',
};
const editableStages=new Set(['quantity','offerRegistration',...Object.keys(contactPrompts),'consent','reviewCorrections','editDetails','editQuantity','editPackageCount','editFirstOrder']);
const checkoutStages=new Set([...editableStages,'extras','extrasChoice','quote','confirmOrder']);
const draftIdleMs=4*60*60*1000;
const correctionWords=/\b(?:corregir|corrig[eo]s?|corrij[oa]|rectificar|editar|cambiar|cambia|actualizar|actualiza)\b/;
const repeatedQuestion=/ya (?:te lo dije|te dije|(?:me )?(?:lo )?preguntas ?te)|no me entiendes|no entiendes/;
const humanRequest=/^(?:por favor[, ]+)?(?:me (?:puedes|podrias) (?:pasar|comunicar) con (?:alguien|diana|una persona|el equipo)|(?:quiero |necesito |puedo |podria )?(?:hablar con (?:diana|alguien(?: del equipo)?|una persona|un humano|un asesor)|un asesor|un humano|ayuda de diana|llama a diana))(?:[, ]+por favor)?$/;
const cleanTurn=text=>text.replace(/^[\p{P}\p{S}\p{M}\u200d\s]+|[\p{P}\p{S}\p{M}\u200d\s]+$/gu,'');
const informalHumanRequest=/\b(?:me (?:puedes? (?:pasar|comunicar|conectar)|pasas|comunicas|conectas) con (?:alguien|una persona|el equipo)|(?<!no )(?:necesito|quiero|quisiera|prefiero) hablar con (?:alguien|una persona|un asesor|un humano|diana)|me puede (?:atender|contestar|ayudar) (?:una persona|alguien)|(?:necesito|quiero|quisiera) que me (?:atienda|ayude|conteste|responda) (?:una persona|alguien|un asesor|un humano))\b/;
const otherAllergen=/\b(?:nuez|nueces|cacahuates?|mani|almendras?|avellanas?|pistaches?|leche|lacteos?|huevos?|mariscos?|camaron(?:es)?|pescado|soya|ajonjoli|sesamo)\b/;
const glutenConcern=/\b(?:celiac[oa]s?|celiaquia|gluten|trigo)\b/;
const adverseReaction=/\b(?:reacci(?:on|ones)|(?:hace[n]?|cae[n]?) (?:dano|mal)|se (?:hinch[ao]|brot[ao])|ronch(?:as?|os[oa]s?)|urticaria|misma[s]? (?:sarten(?:es)?|ollas?|planchas?)|mismos? (?:utensilios?|sarten(?:es)?)|contacto cruzado)\b/;
const allergyDisclosure=/\b(?:alergi(?:a|as|c[oa]s?)|anafilaxia|trazas|celiac[oa]s?|celiaquia|intoleran(?:cia|te))\b|\bno toler[oa](?:n)?\b/;
const cancellationRequest=/^(?:(?:mejor|por favor|oye|va|pues)\s+)*(?:cancelar|cancela(?:lo|la)?|cancela (?:mi|el|este|ese) (?:pedido|borrador|orden)|(?:quiero|necesito) cancelar (?:mi|el|este|ese) (?:pedido|borrador|orden)|ya no (?:lo|la) voy a querer)(?: (?:porfa(?:vor)?|por favor|pls|gracias))*$/;
const registeredCancellationRequest=/(?:^|[,;.!¿])\s*(?:me cancelas|me puedes cancelar|me ayudas a cancelar) (?:mi|el|este|ese) (?:pedido|orden)(?: (?:porfa(?:vor)?|por favor|pls))?(?:[?!.]|$)/;
const cancellationPolicy=/\b(?:puedo|podria|puede|posible|como|hasta cuando)\b.{0,30}\bcancelar\b/;
const keepOrderRequest=/\b(?:no (?:quiero|necesito|voy a) cancelar|(?:no|ni) (?:(?:lo|la|me) )?cancel(?:es|en|arlo|arla|ar))\b/;
const purchaseDeclined=/\b(?:no quiero (?:pedir|comprar|ordenar|hacer (?:un|el) pedido)(?:\b(?!\s+(?:extras?|adicionales|platillos?)))|(?:nomas|solo) (?:ando|estoy) (?:viendo|preguntando)|dejame (?:lo )?pienso|dejame pensarlo|lo voy a pensar|(?:todavia|aun) no confirmo|luego te aviso)\b/;
const checkoutPause=/\b(?:esperame|esp[eé]ra|aguanta(?:me)?|dame (?:chance|un (?:ratito|minuto|momento))|(?:todavia |aun |por ahora )?no (?:lo |la )?(?:metas|metan|agendes|agenden|registres|registren|hagas|hagan|crees|creen|confirmes|confirmen|proceses|procesen)|no te he confirmado)\b/;
const deliveryZoneRequest=/\b(?:llegan|entregan|envian|reparten|mandan) (?:a|al|en|hasta)\b|\b(?:tienen|hay) cobertura\b/;
const deliveryPriceRequest=/\b(?:cuanto|costo|precio|cobran|sale)\b.{0,45}\b(?:envio|entrega|domicilio)\b/;
const paymentReport=/\b(?:transferi|(?:ya|ayer|antier|hoy) (?:les? )?pague|hice (?:el pago|la transferencia)|(?:mi|el) pedido (?:no (?:ha )?lleg[oa]|no me (?:ha )?lleg[oa]))\b|^(?:les? )?pague\b/;
const noFolio=/\b(?:no (?:tengo|encuentro|se) (?:el |mi )?folio|(?:otro|otra) (?:cel(?:ular)?|numero|linea))\b/;
const receiptHelp=/\b(?:como|donde|por donde)\b.{0,38}\b(?:mando|mandar|envio|enviar|comparto|compartir|adjunto|adjuntar|paso|subo|subir)\b.{0,35}\b(?:comprobante|captura (?:del? )?pago)\b/;
const orderingHelp=/\b(?:como (?:lo |le |les )?(?:pido|pedir|ordeno|compro|encargo|hago (?:mi|un|el) pedido|hago para (?:pedir|comprar))|pasos para (?:hacer (?:un|mi) pedido|pedir))\b/;
const receiptInstructions='Puedes adjuntar la imagen o el PDF del comprobante en este chat. El pago se confirma después de revisarlo.';
const proofCaption=/\b(?:comprobante|(?:captura|recibo) (?:de|del|de la) (?:pago|transferencia|deposito)|(?:ya )?transferi|ya (?:les? )?pague)\b/;
const otherFileCaption=/\b(?:foto|imagen|captura|archivo) (?:es )?(?:de|del|de la) (?:su |el |la |mi )?(?:menu|porton|puerta|entrada|domicilio|direccion|fachada)\b|\bno (?:es|seria|trae|incluye) (?:un |el |mi )?comprobante\b/;
const emailCorrection=/\b(?:puse mal (?:el|mi) (?:correo|mail|email)|(?:correo|mail|email) (?:correcto|nuevo)|(?:mi |el )?(?:correo|mail|email) (?:es|debe ser)|(?:corrijo|corrige|cambia|actualiza) (?:el |mi )?(?:correo|mail|email))\b/;

function deliveryCity(text,cities,branches){
 if(!cities.length)return null;
 const clauses=text.split(/[,;.!?]|\b(?:pero|aunque|mientras|sino)\b/);
 const negativeDestination=/\bno (?:es para|es en|va a|iria a|sera en|quiero (?:la )?entrega en|(?:lo |la )?(?:mandes|entregues|envies) a)\b/;
 const affirmative=clauses.filter(clause=>!negativeDestination.test(clause));
 if(cities.length===1)return affirmative.length===clauses.length||affirmative.some(clause=>explicitCity(clause,branches)===cities[0])?cities[0]:null;
 const destinations=affirmative
  .filter(clause=>/\b(?:entreg(?:a|ar|uen|arlo|arla)|mand(?:a|ar|en|arlo|arla)|(?:pedido|paquete) (?:va|iria|es|sera)|es para entregar)\b/.test(clause))
  .flatMap(clause=>mentionedCities(clause,branches));
 const unique=[...new Set(destinations)];
 return unique.length===1?unique[0]:null;
}
function statedCustomerName(text){
 const name=text.match(/\b(?:mi nombre es|me llamo|soy)\s+([\p{L}][\p{L}\p{M}' -]{0,78}?)(?=\s*[,;]|\s+no\s|\s+(?:y\s+)?(?:mi (?:correo|mail|email|direcci[oó]n|domicilio)|estoy|vivo|quiero|necesito|busco|ando)\b|[.!?]|$)/iu)?.[1].trim();
 return name&&!/^(?:de\b|un[ao]?\b|clientes?\b|vegan[oa]|vegetarian[oa]|celiac[oa]|alergic[oa]|nuev[oa]|intolerante)/.test(normalize(name))?name:null;
}
function fallbackPlan(text){
 const t=normalize(text);let topic='otro';
 for(const [key,re] of [['humano',/^(?:por favor )?(?:quiero |necesito |puedo )?(?:hablar con (?:diana|una persona|un humano|un asesor)|un asesor|un humano|ayuda de diana|llama a diana)[.!?\s]*$/],['quitar_platillo',/\b(quitar|eliminar|omitir|sin)\b.*\b(platillo|paquete|sopa|guisado)\b/],['cancelar',/^(cancelar|cancela)$/],['ubicacion',/donde|ubicad|direccion|ubicacion/],['cobertura',/cobertura|colonia|envio|entregan en/],['precio',/precio|cuanto cuesta|cuanto vale/],['menu',/menu|comida tienen|que tienen/],['funcionamiento',/como funciona|que incluye|porciones|personas/],['pago',/pagar|pago|transferencia|clip|clabe/],['comprar',/quiero|comprar|pedir|paquetes/]])if(re.test(t)){topic=key;break;}
 return {topic,quantity:parseQuantity(text),reply:''};
}
function approvedKnowledge(text,faq){
 const t=normalize(text);
 const patterns=[['gluten',/gluten|celiac/],['salud',/diabetes|diabet|enfermedad|bajar de peso|condicion medica/],
  ['macros',/macros|macronutriente|conteo de proteina/],['cambio_ensalada',/ensalada.*(?:cambiar|cambio|sopa|guisado)|(?:cambiar|cambio).*(?:ensalada)/],
  ['ingredientes',/ingrediente|alergia|alergico|no puedo comer|no (?:como|me gusta).*(?:comida|platillo)|(?:comida|platillo).*no (?:como|me gusta)|ajo|cebolla/],
  ['vegetal',/vegan|vegetarian|comida vegetal|cocina vegetal/],['adicionales',/por kilo|por litro|por pieza/],
  ['desayuno',/desayun|granola|masa madre/],
  ['recogida',/recoger|recogida|pasar por|recoleccion/],['contenedores',/tupper|contenedor|recipiente propio/],
  ['menu_semanal',/(?:cambia|cambian|cambio).*(?:menu)|(?:menu).*(?:cada semana|cambia)/]];
 return patterns.map(([key,re])=>re.test(t)?faq[key]:null).find(Boolean)||null;
}
function supportedReply(reply,facts,branches=[]){
 if(typeof reply!=='string'||!reply.trim()||reply.length>1000||(reply.match(/\?/g)||[]).length>1||/https?:|[$€]|\b(?:registr[eé]|confirmad[oa]|pagad[oa]|ya avis[eé]|ya llam[eé]|contrase[nñ]a|clabe|transferencia a|cuenta bancaria|gratis|descuento|pesos|mxn)\b/i.test(reply))return null;
 if(/\b(?:(?:ya )?(?:ajuste|actualice|cambie|anote|agregue)|he (?:ajustado|actualizado|cambiado|anotado|registrado)|ya tengo anotad[oa]s?)\b/.test(normalize(reply)))return null;
 if(/\b(?:te (?:avisare|confirmare|contactare|escribire)|luego te (?:aviso|confirmo|escribo)|(?:voy a|dejame) (?:revisar|consultar|investigar)|estoy (?:revisando|consultando))\b/.test(normalize(reply)))return null;
 if(/(?:cu[aá]l|dime|proporciona|comparte|env[ií]a|necesito).{0,50}(?:correo|nombre|direcci[oó]n|tel[eé]fono|domicilio)/i.test(reply))return null;
 if(branches.some(b=>b.id!==facts.branch?.id&&explicitCity(reply,[b])))return null;
 const source=JSON.stringify(facts);
 if((reply.match(/\d+(?:[.,]\d+)*/g)||[]).some(n=>!source.includes(n)))return null;
 return reply.trim();
}
function menuFor(catalog,branchId){
 const rows=catalog.menus.filter(m=>m.branchId===branchId&&Number.isFinite(m.priceMxn)&&m.priceMxn>0);
 return rows.find(m=>m.status==='abierto')||rows.filter(m=>m.status==='cerrado')
  .sort((a,b)=>String(b.startsAt||'').localeCompare(String(a.startsAt||'')))[0]||null;
}
const mentionsMenu=text=>/\bmenu(?:s|es)?\b/.test(text);
const acceptsMenu=text=>/^(?:si[, ]+)?(?:(?:(?:quiero|quisiera|me gustaria) (?:ver|conocer)|muestrame|mandame|enviame|pasame)\s+(?:(?:el|ese)\s+)?menu(?: anterior| de referencia)?|muestramelo|mandamelo|enviamelo|pasamelo)[.!\s]*$/.test(text);
const declinesMenu=text=>/^(?:no|no gracias|ahora no|todavia no|no[, ]+(?:quiero|me interesa) ver (?:el |ese )?menu(?: anterior)?)[.!\s]*$/.test(text);
function catalogView(text,focused){
 if(/\b(?:no hay|ya no hay|ya no tienen|ya no dan|sigue habiendo|siguen dando|hay) servicio\b|\bsiguen (?:operando|trabajando)\b/.test(text))return 'service';
 if(/\bcuando\b.*\b(?:pedir|abre[n]?|sale|publica[n]?)\b.*\b(?:la otra semana|la semana que viene|la proxima semana)\b/.test(text))return 'next';
 if(/\b(?:proxima semana|semana (?:que viene|siguiente))\b/.test(text)&&(focused||mentionsMenu(text)))return 'next';
 if((focused||mentionsMenu(text))&&/\b(?:el que viene|menu (?:que viene|siguiente|proximo)|proximo menu|cuando (?:sale|publican|abren|se publica|estara))\b/.test(text))return 'next';
 if(mentionsMenu(text)&&/\b(?:anterior|pasado|de referencia)\b/.test(text)&&!/\bno (?:quiero|me interesa)\b/.test(text))return 'previous';
 if(/\b(?:menu (?:de la semana|de esta semana|vigente|actual|de hoy)|que menu tienen|(?:que|q) tienen (?:para |pa )?(?:esta semana|hoy)|(?:i?que|q) (?:incluye|trae|viene en) (?:el |un |su |ese )?(?:menu|paquete))\b/.test(text)||/^menu[.!\s]*$/.test(text)||focused&&/^y?\s*que incluye(?: exactamente)?[.?\s]*$/.test(cleanTurn(text)))return 'current';
 return null;
}
function nextMenuOpening(catalog,branchId){
 const dates=catalog.menus.filter(menu=>menu.branchId===branchId&&menu.status==='proximo')
  .map(menu=>menu.orderWindow?.opensAt?.slice(0,10)).filter(date=>/^\d{4}-\d{2}-\d{2}$/.test(date)).sort();
 if(!dates.length)return null;
 const day=new Date(dates[0]+'T12:00:00Z');
 return Number.isFinite(day.valueOf())?new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'long',timeZone:'UTC'}).format(day):null;
}
function menuRequest(text){
 const asksMenu=/\b(?:menu|platillos?|comida|opciones)\b/.test(text);
 const asksAvailability=/\b(?:disponibles?|vigentes?|actual(?:es)?|abiertos?|esta semana|de la semana|hoy)\b/.test(text);
 const asksToOrder=/\b(?:se puede pedir|puedo pedir|aceptan pedidos|estan tomando pedidos)\b/.test(text);
 const servings=text.match(/\b(\d{1,2}|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(personas?|porciones?)\b/);
 return {availability:asksMenu&&asksAvailability||asksToOrder,servings:servings?.[0]||null};
}
function asksPrice(text){
 return /\b(?:precio|cuanto (?:me )?(?:seria[n]?|sale[n]?|costaria[n]?|cuesta[n]?|es|son|vale[n]?)|en cuanto queda[n]?|cual es el total)\b/.test(text);
}
function explicitPackageCounts(text){
 return [...text.matchAll(/\b(\d+|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(?:paquetes?|menus?)\b/g)];
}
function safeField(value,text,max){return typeof value==='string'&&value.trim().length>=2&&value.length<=max&&normalize(text).includes(normalize(value))?value.trim():null;}
const postalLabel=/\b(?:c\.?\s*p\.?|c[oó]digo postal)\s*[:#-]?\s*(\d{5})\b/iu;
const streetAndNumber=/^[\p{L}][\p{L}\p{M}\s.'’/-]*\s+#?\d+[\p{L}]?(?=$|[\s,;.-])/u;
const isAddressLine=text=>streetAndNumber.test(text)&&(/[,;]/.test(text)||/^(?:calle|av(?:enida)?\.?|privada|blvd\.?)\s/i.test(text));
function plausibleName(value){
 return typeof value==='string'&&/^[\p{L}][\p{L}\p{M} .’'-]{1,79}$/u.test(value)&&
  !/^(?:mio|mia|yo|si|no|va|sale|dale|sip|sipi|ok|gracias|calle|avenida|av|colonia|cp)(?:\b|$)/.test(normalize(value));
}
function registrationFields(text,plan,stage,statedName){
 if(/[?¿]/.test(text))return {};
 const mayUseBareField=!faqTopics.has(plan.topic);
 const emails=[...new Set((text.match(/[\p{L}\d.!#$%&'*+/=?^_`{|}~-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/gu)||[]).map(email=>email.toLowerCase()))];
 const email=emails.length===1&&emails[0].length<=254?emails[0]:null;
 const plannedPostal=safeField(plan.postalCode,text,5);
 const postalCode=text.match(postalLabel)?.[1]??(stage==='postal'&&/^\d{5}$/.test(text)?text:null)??
  (plannedPostal&&/^\d{5}$/.test(plannedPostal)&&text.match(/\b\d{5}\b/g)?.includes(plannedPostal)?plannedPostal:null);
 const labeledAddress=text.match(/\b(?:(?:mi )?(?:direcci[oó]n|domicilio)(?: de entrega)?(?:\s*[:,]\s*|\s+es(?: en)?\s+)|(?:es|vivo|entrega) en\s+)([^\n]+)/iu)?.[1];
 const plannedAddress=safeField(plan.address,text,500);
 const bareStreet=isAddressLine(text)||stage==='address'&&streetAndNumber.test(text);
 const addressCandidate=labeledAddress??plannedAddress??(bareStreet?text:null);
 const addressPart=addressCandidate?.split(postalLabel)[0].split(/\s*(?:[;,]|\by\b)?\s*\b(?:mi (?:nombre|correo|mail|email)|me llamo)\b/iu)[0].trim().replace(/[;,]+$/,'').trim();
 const address=addressPart&&addressPart.length>=8&&addressPart.length<=500&&!addressPart.includes('@')&&
  (streetAndNumber.test(addressPart)||labeledAddress||/[\p{L}].*\b(?:s\/n|sin n[uú]mero)\b/iu.test(addressPart))?addressPart:null;
 const candidateName=statedName??(!emails.length&&!address&&!postalCode?safeField(plan.name,text,80):null)??
  (mayUseBareField&&stage==='name'&&!emails.length&&!postalCode&&!address?text:null);
 const name=plausibleName(candidateName)?candidateName:null;
 const bareAddress=mayUseBareField&&stage==='address'&&!email&&!postalCode&&!name&&text.length>=8&&text.length<=500&&/\p{L}/u.test(text)&&!confirmsRegistrationDetails(text)&&!allowsRegistrationQuestions(text)?text:null;
 return {name,email,address:address??bareAddress,postalCode};
}
export function salesEnabled(env,tenantId){return env.ORBITA_SALES_ENABLED==='true'&&env.ORBITA_AI_PROVIDER==='openai'&&!!salesProfile(env,tenantId);}
export async function salesAllowedForJob(env,job,database){
 if(!salesEnabled(env,job.tenantId))return false;
 if(salesProfile(env,job.tenantId).mode!=='test')return true;
 const channel=await database.rpc('orbita_operator_channel',{p_id:job.channelId});
 return channel?.tenantId===job.tenantId&&channel.mode==='trial';
}
export async function prepareSalesReply(job,{env,database,owner,connector,store,fetcher=fetch,planner=planSales,clock=Date.now}={}){
 const profile=salesProfile(env,job.tenantId);if(!profile)return null;
 const isSofia=job.tenantId===SANKALPA_TENANT;
 const context=await store.context(job,owner);if(context.held){await database.rpc('orbita_commerce_skip',{p_message_id:job.id,p_owner:owner});return {held:true};}
 let revision=context.revision;const all=structuredClone(context.state),state=all.sales||{stage:'discovery',customer:{},extras:[],history:[],operations:{}};
 all.sales=state;const text=job.message.body?.trim()||'',t=normalize(text);
 const pendingAlert=()=>state.review?.messageId===job.message.id&&state.review.reason!=='payment_proof'
  ?{reason:state.review.reason,branchId:state.cityId||explicitCity(text,profile.branches)||null}:null;
 if(state.lastMessageId===job.message.id&&state.lastReply)return {reply:state.lastReply,alert:pendingAlert()};
 state.conversationTurn=(state.conversationTurn||0)+1;
 const frustrated=repeatedQuestion.test(t)||/^[😠😡😤]+$/u.test(text);
 const adapt=salesLearning({database,job,owner,state,enabled:env.ORBITA_SALES_LEARNING_ENABLED==='true'});
 const activityAt=Date.parse(job.message.receivedAt);
 const persist=async()=>{await store.commit(job,owner,revision,all);revision++;};
 const interruptConfirmation=()=>{if(['offerRegistration','consent','confirmOrder'].includes(state.stage))state.confirmationInterrupted=true;};
 const save=async (reply,kind,followUp)=>{
  const question=followUp??(state.stage==='review'?(reviewQuestions[state.review?.reason]??'¿Qué otro detalle te gustaría que el equipo tome en cuenta?'):
   state.stage==='payment'?'¿Qué te gustaría aclarar sobre el pago de tu pedido?':'¿Qué más te gustaría que revisemos?');
  if(isSofia&&followUp!==false){
   const closing=withClosingQuestion(reply,question);
   const adapted=await adapt(closing.reply,kind,{frustrated});
   const finalReply=adapted===closing.reply?closing:withClosingQuestion(adapted,question);
   if(finalReply.added)interruptConfirmation();
   reply=finalReply.reply;
  }else reply=await adapt(reply,kind,{frustrated});
  state.lastMessageId=job.message.id;state.lastReply=reply;
  if(Number.isFinite(activityAt))state.lastActivityAt=Math.max(state.lastActivityAt||0,activityAt);
  state.history=[...state.history,{role:'user',text:text.slice(0,700)},{role:'assistant',text:replyText(reply).slice(0,700)}].slice(-6);
  await persist();return {reply,alert:pendingAlert()};
 };
 const handoff=async(reason,reply)=>{state.review={reason,messageId:job.message.id,requestedAt:new Date(clock()).toISOString()};
  state.stage='review';await database.rpc('orbita_handoff',{p_message_id:job.id,p_owner:owner});
  return save(reply,undefined,reason==='customer_request'?false:undefined);};
 const requestOrderConfirmation=(reply,needsExplicit=false)=>{
  delete state.confirmationInterrupted;
  state.orderConfirmationTurn=state.conversationTurn;
  state.orderConfirmationNeedsExplicit=needsExplicit;
  return save(reply);
 };
 const confirmTotal=()=>`Total verificado con envío: ${money(state.quote.totalMxn)}. ¿Confirmas el pedido pendiente de pago?`;
 const repeatConfirmation=()=>requestOrderConfirmation(`${confirmTotal()} Cuando quieras enviarlo, escribe «confirmo el pedido».`,true);
 // Outbound text and personal slots live only in encrypted session/plan storage.
 if(job.message.mediaId){
  interruptConfirmation();
  if(otherFileCaption.test(t)){
   if(/\bmenu\b/.test(t)){
    const city=explicitCity(text,profile.branches);
    const branch=profile.branches.find(b=>b.id===city);
    const acknowledgement='Recibí la imagen. No puedo verificar qué menú aparece en ella.';
    if(!branch)return save(`${acknowledgement} Si me dices tu ciudad, te comparto el menú vigente.`,undefined,'¿En qué ciudad quieres consultar el menú?');
    let menu;
    try{menu=menuFor(await connector.catalog(),city);}catch{
     return handoff('catalog_unavailable',`${acknowledgement} Dejé tu consulta para que el equipo verifique el menú.`);
    }
    if(menu?.status!=='abierto')return save(`${acknowledgement} Por ahora no hay un menú abierto para pedidos en ${branch.name}.`);
    return save(`${acknowledgement} El menú vigente de ${branch.name} es ${menu.name}, ${money(menu.priceMxn)} por paquete.`);
   }
   return save('Recibí la imagen. Si quieres agregar una indicación de entrega, escríbela aquí.',undefined,'¿Qué detalle de la entrada te gustaría que tenga en cuenta el equipo de entrega?');
  }
  if(proofCaption.test(t)&&!receiptHelp.test(t))return handoff('payment_proof','Recibí tu comprobante. Está en revisión.');
  return save('Recibí tu archivo. Si es un comprobante de pago, vuelve a adjuntarlo y escribe «comprobante» en el mismo envío.',undefined,'¿Qué necesitas que revisemos en el archivo?');
 }
 if(!text)return save('No pude leer ese mensaje. ¿Puedes escribir lo que necesitas?');
 // An operator may explicitly resume an uncommitted selection after review.
 if(state.stage==='review'&&!state.order&&Object.keys(state.operations||{}).length===0)state.stage='discovery';
 const awaitingPackageQuote=state.awaitingPackageQuote===true;
 delete state.awaitingPackageQuote;
 const salutation=cleanTurn(t);
 const greeting=/^(?:hol+a+|holi+s?|hey|buenas|buenos dias|buenas tardes|buenas noches)$/.test(salutation);
 const thanks=/^(?:(?:muchas |mil )?gracias)(?: por (?:todo|la ayuda|tu ayuda|la informacion))?$/.test(salutation);
 const goodbye=/^(?:(?:muchas |mil )?gracias(?: por (?:todo|la ayuda|tu ayuda|la informacion))?[, ]+)?(?:adios|hasta luego|hasta pronto|nos vemos|bye|ya con eso|eso es todo|que tengas (?:un )?(?:buen dia|buena noche|buena tarde|excelente dia))$/.test(salutation);
 const idle=activityAt-state.lastActivityAt>draftIdleMs;
 if(checkoutStages.has(state.stage)&&(greeting||thanks||goodbye||idle)){
  state.pausedStage=state.stage;state.stage='paused';
  delete state.confirmationInterrupted;
  delete state.offeredMenu;delete state.offeredPurchase;
 }
 if(greeting||thanks||goodbye){
  delete state.offeredMenu;delete state.offeredPurchase;
  delete state.catalogFocus;delete state.archiveOffer;
  delete state.lastQuotedPackageCount;
  if(goodbye)return save('¡Gracias por escribirnos! Que tengas un excelente día 💚',undefined,false);
  if(thanks)return save('¡Con mucho gusto! 😊');
  if(state.cityId||state.conversationTurn>1)return save(isSofia?'¡Qué gusto leerte de nuevo! 😊 ¿En qué te puedo ayudar hoy?':'¡Hola de nuevo! ¿En qué te puedo ayudar?');
  const hello=isSofia?'¡Hola! 👋 Soy Sofía de Sankalpa. Qué gusto saludarte.':`¡Hola! Soy el asistente de ${profile.businessName}.`;
  return save(`${hello} ¿En qué te puedo ayudar?`);
 }
 if(/^(?:hola[!,\s]*)?(?:empezamos|empecemos|comencemos|comenzamos|empezar|reiniciar|iniciar)\s+(?:de nuevo|desde cero|la conversacion de nuevo)[.!\s]*$/.test(t)){
  if(state.order||Object.keys(state.operations||{}).length)return handoff('restart_after_operation','Antes de reiniciar, la persona responsable debe revisar la operación anterior para evitar duplicarla.');
  const history=state.history||[],suppressed=state.suppressProactiveSales===true,turn=state.conversationTurn;
  for(const key of Object.keys(state))delete state[key];
  Object.assign(state,{stage:'discovery',customer:{},extras:[],history,operations:{},conversationTurn:turn,suppressProactiveSales:suppressed});
  return save('Claro, empezamos de nuevo. ¿En qué ciudad necesitas la entrega?');
 }
 const early=fallbackPlan(text);
 const humanReply=`${isSofia?'Claro, con gusto.':'Claro.'} Dejé tu conversación para que alguien del equipo pueda ayudarte.`;
 if(early.topic==='humano'||humanRequest.test(salutation)||informalHumanRequest.test(salutation))return handoff('customer_request',humanReply);
 const mentionsAllergen=otherAllergen.test(t)||glutenConcern.test(t);
 if(allergyDisclosure.test(t)||mentionsAllergen&&(adverseReaction.test(t)||/\bno (?:pued[eo]|pueden) comer\b/.test(t))){
  state.suppressProactiveSales=true;
  interruptConfirmation();
  if(glutenConcern.test(t)&&profile.faq.gluten&&!otherAllergen.test(t))return save(profile.faq.gluten,undefined,'¿Qué otra duda sobre los ingredientes te gustaría aclarar?');
  return handoff('allergy_question',`${isSofia?'Gracias por contármelo. ':''}No puedo confirmar si ese ingrediente se usa o si hubo contacto con él. Dejé tu consulta para que la revise el equipo de cocina.`);
 }
 if(state.suppressProactiveSales&&glutenConcern.test(t)&&!otherAllergen.test(t)&&
    /^(?:muchas |mil )?gracias\b/.test(salutation)&&!/[?¿]/.test(text))return save('¡Con mucho gusto! 💚');
 const cancelDraft=()=>{
  if(state.order||Object.values(state.operations).some(o=>o.status!=='done'))return handoff('cancel_order','Dejé tu solicitud de cancelación para que el equipo la revise. La operación sigue abierta hasta que se confirme el cambio.');
  const {history,conversationTurn,cityId,suppressProactiveSales}=state;
  for(const key of Object.keys(state))delete state[key];
  Object.assign(state,{stage:'discovery',customer:{},extras:[],history,operations:{},conversationTurn,cityId,suppressProactiveSales,
   draftCanceled:true,purchaseOfferDeclined:true});
  return save('Listo, descarté la selección de este chat. No quedó un pedido registrado por esa selección.');
 };
 if(keepOrderRequest.test(t)){
  interruptConfirmation();
  return save('De acuerdo, dejamos lo que llevamos tal como está.');
 }
 if(cancellationPolicy.test(t))return handoff('cancellation_policy','No tengo confirmadas las condiciones de cancelación. Dejé tu pregunta para que el equipo la revise.');
 if(state.order&&registeredCancellationRequest.test(t))return cancelDraft();
 if(!/[¿?]/.test(text)&&!/["«»“”]/.test(text)&&!/\b(?:si (?:te digo|digo|escribo|escribiera)|que significa|palabra)\b/.test(t)&&
    salutation.split(/[,;.!]+/).some(clause=>cancellationRequest.test(clause.trim())))return cancelDraft();
 if(state.draftCanceled&&/\b(?:cancelad[oa]|se cancelo)\b/.test(t))return save('Sí, descarté el borrador. No quedó un pedido registrado por esa selección.');
 if(purchaseDeclined.test(t)||checkoutStages.has(state.stage)&&
    (checkoutPause.test(t)||state.stage==='confirmOrder'&&/^(?:no|ahora no|todavia no|por ahora no)$/.test(salutation))){
  if(checkoutStages.has(state.stage)&&!state.order){state.pausedStage=state.stage;state.stage='paused';}
  state.purchaseOfferDeclined=true;
  delete state.offeredMenu;delete state.offeredPurchase;delete state.awaitingPackageQuote;delete state.confirmationInterrupted;
  return save(state.stage==='paused'?'Claro, dejamos tu selección en pausa. Puedes retomarla cuando quieras.':'Claro, con calma 😊 Si te surge alguna duda, aquí estoy.',undefined,false);
 }
 if(state.stage==='discovery'&&state.purchaseOfferDeclined&&yes(text))return save('Claro 😊 Aquí estoy si te surge alguna duda.');
 if(/\b(?:quiero|quisiera|me gustaria) (?:pedir|comprar|ordenar)\b/.test(t)){
  delete state.draftCanceled;
  delete state.purchaseOfferDeclined;
 }
 if(state.quote&&/\b(?:pon|deja(?:ste)?|cambia|ajusta|baja|cobra)\b.{0,55}(?:\$\s*\d|\ben (?:un|\d+) pesos?\b)|\bmarca(?:lo)? pagad[oa]\b/.test(t)){
  interruptConfirmation();
  return save(`La cotización verificada sigue en ${money(state.quote.totalMxn)}. No hice cambios al importe ni al estado del pago.`);
 }
 if(/\bpago con\b/.test(t)&&/\b(?:jaja\w*|broma)\b/.test(t)&&! /\b(?:tarjeta|clip|spei|transferencia|efectivo)\b/.test(t)){
  return save('Jajaja 😄 Si quieres saber cómo se paga, con gusto te cuento las opciones.');
 }
 if(receiptHelp.test(t)){
  interruptConfirmation();
  return save(receiptInstructions,undefined,'¿Qué te gustaría aclarar antes de enviarlo?');
 }
 const paymentFollowUp=state.paymentInquiryTurn&&state.conversationTurn-state.paymentInquiryTurn<=2
  &&(noFolio.test(t)||/\b(?:folio|referencia)\b|^[a-z0-9-]{4,30}$/i.test(salutation));
 if((paymentReport.test(t)||paymentFollowUp)&&!/^\s*(?:broma|es broma)/.test(t)){
  interruptConfirmation();
  if(paymentFollowUp||noFolio.test(t)||/\b(?:folio|referencia)\s*[:#]?\s*[a-z]*-?\d/.test(t)){
   delete state.paymentInquiryTurn;
   return handoff('payment_status','No puedo verificar ese pago desde este chat. Dejé tu caso para que el equipo revise qué pasó con el pedido.');
  }
  state.paymentInquiryTurn=state.conversationTurn;
  return save('Entiendo que te preocupe que tu pedido no haya llegado. Con el folio, el equipo podrá localizarlo más fácilmente. ¿Lo tienes a la mano?');
 }
 if(/\b(?:guarnici[oó]n|adicional|extra)\b.*\b(?:aparte|por separado)\b/.test(t)&&/\b(?:puedo|se puede|tiene que)\b/.test(t))
  return profile.faq.adicionales?save(profile.faq.adicionales):handoff('product_question','No tengo confirmado si la guarnición se puede pedir por separado. Dejé la pregunta para que el equipo la revise.');
 if(/^(?:eres (?:un[ao]? )?(?:bot|ia|inteligencia artificial|persona|humana|robot)|(?:quien|que) eres)$/.test(salutation)){
  if(['offerRegistration','consent','confirmOrder'].includes(state.stage))state.confirmationInterrupted=true;
  return save(isSofia?
   'Soy Sofía, la asistente virtual de Sankalpa. Con gusto te ayudo con tus dudas y pedidos.':
   `Soy el asistente virtual de ${profile.businessName}.`);
 }
 if((early.topic==='quitar_platillo'||/\bpaquetes?\b.*\b(?:quitar|eliminar|retirar)\b/.test(t))&&!(/[¿?]/.test(text)&&approvedKnowledge(text,profile.faq)))
  return handoff('package_change','Marqué tu solicitud para que el equipo revise si es posible cambiar el paquete.');
 let cityJustSelected=false;
 const cities=mentionedCities(t,profile.branches);
 const fromText=deliveryCity(t,cities,profile.branches);
 if(!fromText&&(cities.length||state.deliveryCityUnresolved)){
  state.deliveryCityUnresolved=true;
  delete state.pendingCityHint;
  interruptConfirmation();
  if(orderingHelp.test(t))state.pendingOrderHelp={turn:state.conversationTurn,menu:catalogView(t,false)==='current'};
  else if(state.pendingOrderHelp)state.pendingOrderHelp.turn=state.conversationTurn;
  return save('Para darte el menú y el precio correctos, ¿en qué ciudad necesitas la entrega?');
 }
 if(fromText&&state.deliveryCityUnresolved){
  delete state.deliveryCityUnresolved;
  cityJustSelected=true;
 }
 if(fromText&&fromText!==state.cityId){
  if(state.cityId&&Object.keys(state.operations).length)return handoff('city_change_after_operation','Para cambiar la ciudad de una operación ya iniciada, la persona responsable debe revisarla. Conservé la referencia para evitar duplicar el pedido.');
  state.cityId=fromText;state.stage='discovery';state.extras=[];delete state.quote;delete state.menuId;delete state.quantity;delete state.quantityNeedsUnit;
  delete state.pausedStage;delete state.orderCountToClarify;
  delete state.lastQuotedPackageCount;delete state.archiveOffer;delete state.catalogFocus;
  delete state.offeredMenu;delete state.offeredPurchase;
  state.history=[];
  cityJustSelected=true;
  delete state.customer.address;delete state.customer.postalCode;delete state.pendingCityHint;
 }
 if(!state.cityId&&state.pendingCityHint&&yes(text)){state.cityId=state.pendingCityHint;delete state.pendingCityHint;cityJustSelected=true;}
 else if(!state.cityId&&/^(no|otra ciudad)[.!]*$/.test(t)){delete state.pendingCityHint;state.rejectedCityHint=true;}
 const statedName=statedCustomerName(text);
 if(state.stage==='discovery'&&statedName&&!state.customer.name)state.customer.name=statedName;
 let catalog={menus:[],dishes:[],branches:[]};
 let catalogUnavailable=false;
 if(state.cityId){try{catalog=await connector.catalog();}catch{catalogUnavailable=true;}}
 const menu=state.cityId?menuFor(catalog,state.cityId):null;
 const branch=profile.branches.find(b=>b.id===state.cityId);
 const request=menuRequest(t);
 if(/\bpaquetes?\b/.test(t)&&/\b(?:alcanza[n]?|rinde[n]?|come[n]?|comemos)\b/.test(t)&&/[¿?]/.test(text))
  return handoff('servings_unknown','No tengo confirmado para cuántas personas rinde ese paquete. Dejé tu pregunta para que el equipo la revise.');
 const focused=!!state.catalogFocus&&state.catalogFocus.cityId===state.cityId&&state.conversationTurn-state.catalogFocus.turn<=3
  ||mentionsMenu(normalize(state.history.at(-1)?.text));
 const requestedView=catalogView(t,focused);
 const archiveOffered=!!state.archiveOffer&&state.archiveOffer.cityId===state.cityId&&state.conversationTurn-state.archiveOffer.turn<=3;
 const nextOpening=branch?nextMenuOpening(catalog,branch.id):null;
 const showableMenu=state.lastSharedMenu!==menu?.id||/\b(?:otra vez|de nuevo|repiteme|reenvia|que incluye|que incluia)\b/.test(t);
 const availability=catalogUnavailable?'unavailable':menu?.status==='abierto'?'open':state.cityId?'closed':'needs_city';
 const knowledge=approvedKnowledge(text,profile.faq);
 if(/\b(?:granola|masa madre)\b/.test(t)&&/\bpor (?:kilo|litro|pieza)\b/.test(t)&&profile.faq.desayuno&&profile.faq.adicionales){
  return handoff('product_availability',`${profile.faq.desayuno} No tengo confirmada esa presentación. Dejé tu pregunta para que el equipo la revise.`);
 }
 const facts={...publicSalesFacts(profile,state.cityId),menu:menu?{id:menu.id,name:menu.name,priceMxn:menu.priceMxn,status:menu.status,
  dishes:(menu.dishIds||[]).map(id=>catalog.dishes.find(d=>d.id===id)?.name).filter(Boolean)}:null,availability,
  relevantKnowledge:knowledge,menuAlreadyShared:!showableMenu,nextOpening};
 const markCatalogFocus=()=>{state.catalogFocus={cityId:state.cityId,turn:state.conversationTurn};};
 if(['discovery','paused'].includes(state.stage)&&/\b(?:no se (?:que|cual) (?:elegir|pedir|escoger)|no se por cual decidirme)\b/.test(t)){
  const availabilityNote=availability==='closed'?` Por ahora no hay menú abierto en ${branch.name}.`:'';
  return save(`Claro, te ayudo a elegir 😊${availabilityNote} ¿Buscas comidas para toda la semana o para unos días?`);
 }
 const menuText=()=>`${isSofia&&menu.status==='abierto'?'🥗 ':''}${menu.status!=='abierto'?'Menú anterior de referencia para esta prueba':'Menú disponible'} de ${branch.name}: ${menu.name}, ${money(menu.priceMxn)} por paquete.${facts.menu.dishes.length?' Incluye '+facts.menu.dishes.join(', ')+'.':''}${menu.status!=='abierto'?' Aún no puedo aceptar pedidos reales con este menú.':''}`;
 const shareMenu=()=>{markCatalogFocus();state.lastSharedMenu=menu.id;return menuText();};
 const pendingOrderHelp=state.pendingOrderHelp;
 const orderHelpContext=cityJustSelected&&pendingOrderHelp&&state.conversationTurn===pendingOrderHelp.turn+1
  &&!/[?¿]/.test(text)&&!parseQuantity(text);
 if(orderingHelp.test(t)||orderHelpContext){
  interruptConfirmation();
  const wantsMenu=requestedView==='current'||Boolean(orderHelpContext&&pendingOrderHelp.menu);
  if(!branch){
   state.pendingOrderHelp={menu:wantsMenu,turn:state.conversationTurn};
   state.pendingCityHint=cityHint(job.message.from,profile.branches);
   return save(`Te ayudo con tu pedido. ${cityQuestion(profile,job.message.from)}`);
  }
  delete state.pendingOrderHelp;
  if(catalogUnavailable)return handoff('catalog_unavailable','No pude verificar el menú para tu pedido. Dejé la consulta para que el equipo la revise.');
  if(availability!=='open')return save(`Por ahora no hay pedidos abiertos en ${branch.name}.${nextOpening?` El próximo menú abre el ${nextOpening}.`:''}`);
  const guide='Para pedir, dime cuántos paquetes quieres. Después revisamos la entrega y el total para que confirmes.';
  const message=wantsMenu?`${shareMenu()}\n\n${guide}`:guide;
  return save(wantsMenu&&branch.menuImage?.menuId===menu.id?menuImageReply(branch.menuImage.url,message):message,undefined,'¿Cuántos paquetes te gustaría consultar?');
 }
 const coverageFollowUp=state.coverageTurn&&state.coverageTurn.cityId===state.cityId&&state.conversationTurn-state.coverageTurn.turn<=2;
 const cityAnswer=salutation.replace(/^(?:si[, ]+)?(?:es en |en |soy de |estoy en )?/,'');
 const cityOnly=cityJustSelected&&(yes(text)||branch&&[branch.id,branch.name,...branch.aliases].some(name=>normalize(name)===cityAnswer));
 const followUpZone=coverageFollowUp&&/^(?:y )?(?:a|en|hasta)\s+(?!(?:cuanto|que)\b)\S/.test(salutation);
 const followUpPostal=coverageFollowUp&&state.coverageTurn.needsPostal&&/^\d{5}$/.test(salutation);
 const pendingCoverage=state.pendingCoverage;
 const zoneQuery=cityOnly&&pendingCoverage&&state.conversationTurn-pendingCoverage.turn<=3
  ?pendingCoverage.text:t;
 if(deliveryZoneRequest.test(zoneQuery)||deliveryPriceRequest.test(zoneQuery)||followUpZone||followUpPostal){
  interruptConfirmation();
  if(!branch){
   state.pendingCoverage={text:t.slice(0,700),turn:state.conversationTurn};
   state.pendingCityHint=cityHint(job.message.from,profile.branches);
   return save(cityQuestion(profile,job.message.from));
  }
  delete state.pendingCoverage;
  const zones=(branch.coverage||[]).map(zone=>typeof zone==='string'?zone:zone.name).filter(Boolean);
  const location=' '+zoneQuery.replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
  const match=zones.find(zone=>location.includes(' '+normalize(zone).replace(/[^\p{L}\p{N}]+/gu,' ')+' '));
  const specific=followUpZone||/\b(?:llegan|entregan|envian|reparten|mandan) (?:a|al|en|hasta)\b/.test(zoneQuery);
  const asksDeliveryPrice=deliveryPriceRequest.test(zoneQuery)||followUpPostal;
  state.coverageTurn={cityId:branch.id,turn:state.conversationTurn,needsPostal:false};
  if((specific&&!match)||(!zones.length&&!asksDeliveryPrice)){
   const pickup=profile.faq.recogida?' También podemos revisar si te funciona recoger en sucursal.':'';
   return handoff('coverage_unknown',`No tengo confirmada la entrega en esa zona de ${branch.name}. Dejé tu consulta para que el equipo la revise.${pickup}`);
  }
  const knownCoverage=match?`Sí, ${match} está en nuestra cobertura de ${branch.name}.`:
   !asksDeliveryPrice&&zones.length?`En ${branch.name} entregamos en ${zones.join(', ')}.`:'';
  if(!asksDeliveryPrice)return save(knownCoverage);
  const quotedRate=state.quote?.deliveryMxn;
  if(!followUpPostal&&!specific&&Number.isFinite(quotedRate))return save(`El envío de tu cotización es de ${money(quotedRate)}.`);
  if(followUpPostal||/\b\d{5}\b/.test(zoneQuery))return handoff('delivery_rate_unknown',`${knownCoverage?knownCoverage+' ':''}No tengo una tarifa confirmada para esa entrega. Dejé tu consulta para que el equipo la revise.`);
  state.coverageTurn.needsPostal=true;
  return save(`${knownCoverage?knownCoverage+' ':''}¿Me compartes tu código postal para ubicar la zona y revisar el costo de envío?`);
 }
 const packageCounts=explicitPackageCounts(t);
 const packCount=packageCounts.length===1?parseQuantity(packageCounts[0][1]):null;
 const priceRequest=asksPrice(t);
 const priceReply=(requestedCount=packCount)=>{
  const savedTotal=state.order?.totalMxn??(state.stage==='paused'?null:state.quote?.totalMxn);
  const unitPrice=/\b(?:cada|por)\s+(?:paquete|menu)\b/.test(t);
  if(!requestedCount&&!packageCounts.length&&!request.servings&&!unitPrice&&!state.quantityNeedsUnit&&Number.isFinite(savedTotal))
   return `El total registrado con envío es de ${money(savedTotal)}.`;
  if(!menu)return catalogUnavailable?'No pude consultar el precio en este momento.':`No tengo un precio de menú para ${branch.name} en este momento.`;
  const count=unitPrice?null:requestedCount??(!request.servings&&!packageCounts.length
   ?state.lastQuotedPackageCount??(!state.quantityNeedsUnit&&state.stage!=='paused'?state.quantity:null):null);
  const historical=menu.status!=='abierto';
  if(count){
   state.lastQuotedPackageCount=count;
   const subtotal=money(menu.priceMxn*count),packs=count===1?'paquete':'paquetes';
   const deliveryDetails=/\bcon envio\b/.test(t)?' Para confirmar el envío necesito los datos de entrega.':'';
   return historical?`Como referencia, ${count} ${packs} del menú anterior: ${subtotal}, sin envío ni adicionales. Ese menú ya cerró.`:
    `${count} ${packs}: ${subtotal}, sin contar el envío ni adicionales.${deliveryDetails}`;
  }
  const unit=historical?`En el menú anterior, cada paquete costaba ${money(menu.priceMxn)}. Ese menú ya cerró.`:
    `Cada paquete cuesta ${money(menu.priceMxn)}, sin contar el envío ni adicionales.`;
  if(unitPrice||(!request.servings&&!state.quantityNeedsUnit&&!packageCounts.length))return unit;
  state.awaitingPackageQuote=true;
  return `${unit} ¿Cuántos paquetes quieres cotizar?`;
 };
 if(state.cityId&&priceRequest&&(!requestedView||requestedView==='current'&&availability==='open')){
  interruptConfirmation();
  if(catalogUnavailable)return handoff('catalog_unavailable','No pude verificar el precio del menú. Dejé tu consulta para que el equipo la revise.');
  if(menu&&/\b(?:que hay|que incluye|que tienen|cuales son los platillos)\b/.test(t)){
   const message=shareMenu();
   return save(branch.menuImage?.menuId===menu.id?menuImageReply(branch.menuImage.url,message):message);
  }
  return save(priceReply(),undefined,'¿Qué más te gustaría saber sobre ese precio?');
 }
 if(state.cityId&&request.servings&&!request.availability&&!packCount&&!/[¿?]/.test(text)&&!state.order&&!Object.keys(state.operations||{}).length){
  delete state.quantity;delete state.quote;delete state.pendingQuantity;delete state.offeredPurchase;
  delete state.menuId;delete state.quantityTimeAmbiguous;delete state.offeredMenu;delete state.confirmationInterrupted;
  delete state.lastQuotedPackageCount;delete state.pausedStage;
  state.quantityNeedsUnit=true;state.awaitingPackageQuote=true;state.stage='quantity';
  return save(`Entiendo, es para ${request.servings}. ¿Cuántos paquetes quieres cotizar?`);
 }
 if(state.quantityNeedsUnit&&state.stage==='quantity'){
  const shortCount=parseQuantity(t.replace(/^si[, ]+|[.!]+$/g,'').trim());
  const purchaseRequest=/\b(?:quiero|pedir|comprar|ordena|agrega)\b/.test(t);
  if(awaitingPackageQuote&&!purchaseRequest&&(packCount||shortCount))return save(priceReply(packCount??shortCount));
  if(!packCount&&(shortCount||/^(?:si|continuemos|adelante|sigamos)[.!\s]*$/.test(t))){
   if(state.lastQuotedPackageCount&&menu?.status==='cerrado')return save('Ese menú ya cerró. Cuando haya uno abierto, puedo ayudarte a preparar tu pedido.');
   state.awaitingPackageQuote=true;
   return save('Para seguir, dime cuántos paquetes quieres cotizar.');
  }
  if(packCount){delete state.quantityNeedsUnit;delete state.lastQuotedPackageCount;}
 }
 const asksDishDetails=/\b(?:ingredientes?|de que (?:es|son)|que lleva|que llevan|contiene|contienen)\b/.test(t)&&/\b(?:sopa|sopas|platillo|platillos|guisado|guisados)\b/.test(t);
 if(asksDishDetails){
  delete state.offeredMenu;delete state.offeredPurchase;
  if(['offerRegistration','consent','confirmOrder'].includes(state.stage))state.confirmationInterrupted=true;
  if(!state.cityId){state.pendingTopic='menu';state.pendingCityHint=cityHint(job.message.from,profile.branches);return save(cityQuestion(profile,job.message.from));}
  return handoff('ingredients_unknown','No tengo confirmados los ingredientes de ese platillo. Dejé tu pregunta para que la revise el equipo de cocina.');
 }
 if(/^(?:lo quieto|lo quito)[.!\s]*$/.test(t)){
  delete state.offeredMenu;delete state.offeredPurchase;
  if(['offerRegistration','consent','confirmOrder'].includes(state.stage))state.confirmationInterrupted=true;
  return save('Para entenderte bien, ¿quieres quitar un platillo del paquete o quieres pedirlo?');
 }
 if(/^(?:no digas eso|no me digas eso|no lo repitas|no repitas eso)[.!\s]*$/.test(t)){
  delete state.offeredMenu;delete state.offeredPurchase;
  if(['offerRegistration','consent','confirmOrder'].includes(state.stage))state.confirmationInterrupted=true;
  return save('Entendido, disculpa. ¿Qué necesitas saber o hacer?');
 }
 const sensitivity=/celiac|gluten|alerg|anafil|diabet|enfermed|medic|intoleran/;
 // Preserve only a generic opt-out from proactive offers, not a diagnosis.
 if(sensitivity.test([text,...(state.history||[]).filter(h=>h.role==='user').map(h=>h.text)].map(normalize).join(' ')))state.suppressProactiveSales=true;
 const recentSensitive=()=>state.suppressProactiveSales===true;
 const safeGenerated=reply=>{const candidate=supportedReply(reply,facts,profile.branches);
  if(candidate&&facts.menu?.status!=='abierto'&&/\b(?:menu actual|menu vigente|menu de esta semana|menu disponible|sopas disponibles)\b/.test(normalize(candidate)))return null;
  if(candidate&&/\b(?:ingredientes|composicion)\b/.test(normalize(candidate))&&/\b(?:compartir|mostrar|decirte|informar|saber|preguntar)\b/.test(normalize(candidate)))return null;
  if(candidate&&/[?¿]/.test(candidate)&&/\b(?:quieres|gustaria|deseas|te interesa|te muestro|te envio)\b.*\b(?:pedido|pedir|compra|comprar|paquete|menu|seleccion)\b/i.test(normalize(candidate)))return null;
  return candidate&&recentSensitive()&&/[?¿]/.test(candidate)&&/pedido|pedir|compra|comprar|paquete|menu/i.test(normalize(candidate))?null:candidate;};
 const offerPurchase=reply=>{
  if(!menu||!branch||state.stage!=='discovery'||recentSensitive()||state.purchaseOfferDeclined||state.order||menu.status!=='abierto'&&profile.mode!=='test')return reply;
  state.offeredPurchase={cityId:state.cityId,menuId:menu.id};
  return `${reply}\n\n${profile.mode==='test'?'¿Te gustaría probar cómo preparar una selección?':'¿Te gustaría preparar una selección?'}`;
 };
 const showMenu=(reply=shareMenu())=>branch.menuImage?.menuId===menu.id?menuImageReply(branch.menuImage.url,reply):reply;
 const acceptArchive=archiveOffered&&acceptsMenu(t)&&!requestedView;
 const setMenuOffer=()=>{
  delete state.offeredPurchase;
  state.offeredMenu={cityId:state.cityId,menuId:menu.id};
  if(menu.status==='cerrado')state.archiveOffer={...state.offeredMenu,turn:state.conversationTurn};
 };
 if(state.offeredPurchase){
  const offered=state.offeredPurchase;delete state.offeredPurchase;
  if(yes(text)){
   if(offered.cityId!==state.cityId||!menu||offered.menuId!==menu.id||menu.status!=='abierto'&&profile.mode!=='test')return save('El menú que íbamos a revisar ya no está disponible. Puedo ayudarte con otra duda.');
   state.stage='quantity';delete state.quantity;delete state.quote;state.extras=[];
   return save('¡Claro! ¿Cuántos paquetes te gustaría preparar?');
  }
  if(/^(?:no|no gracias|ahora no|todavia no)[.!\s]*$/.test(t)){state.purchaseOfferDeclined=true;return save('Claro, sin problema. ¿Qué más te gustaría saber?');}
 }
 if(state.offeredMenu){
  const offered=state.offeredMenu;delete state.offeredMenu;
  if(yes(text)||acceptsMenu(t)&&(!requestedView||requestedView==='previous'&&menu?.status==='cerrado')){
   if(offered.cityId!==state.cityId||!menu||offered.menuId!==menu.id||menu.status!=='abierto'&&profile.mode!=='test')return save('El menú que íbamos a revisar ya no está disponible. Puedo ayudarte con otra duda.');
   if(menu.status!=='abierto'){delete state.archiveOffer;return save(showMenu());}
   return save(showMenu(offerPurchase(shareMenu())));
  }
  if(declinesMenu(t)){delete state.archiveOffer;state.menuOfferDeclined=true;return save('Claro, sin problema. ¿Qué te gustaría saber?');}
 }
 const offerMenu=answer=>{
  if(!answer||/[?¿]/.test(answer)||recentSensitive()||state.menuOfferDeclined||state.purchaseOfferDeclined||!menu||!branch||state.order||['payment','confirmOrder','ready','review'].includes(state.stage)||menu.status!=='abierto'&&profile.mode!=='test'||state.conversationTurn-(state.lastMenuOfferTurn||-99)<3)return answer;
  setMenuOffer();state.lastMenuOfferTurn=state.conversationTurn;
  return `${answer}\n\n${menu.status==='abierto'?`¿Te gustaría conocer el menú de ${branch.name}?`:`¿Te gustaría ver el menú anterior de ${branch.name} como referencia para esta prueba?`}`;
 };
 if(/^(?:todo|todo dije|te dije todo|ya dije todo)[.!\s]*$/.test(t)&&state.cityId){
  const apology=t==='todo'?'':'Perdón, te entendí mal. ';
  return save(offerMenu(`${apology}${profile.faq.funcionamiento} También puedo ayudarte con las dudas de entrega y pago.`));
 }
 if(profile.mode==='test'&&!state.order&&/\b(?:(?:cual|que) es mi pedido|que pedi|(?:me )?recuerdas? (?:cu[aá]l es )?mi pedido|como va mi pedido|estado de mi pedido)\b/.test(t)){
  if(state.quantity){
   const selection=state.quantity===1?'1 paquete':state.quantity+' paquetes';
   return save('En esta prueba llevábamos una selección de '+selection+(branch?' para '+branch.name:'')+'. 😊 Todavía no se ha generado un pedido. ¿Quieres retomarla o prefieres empezar de nuevo?');
  }
  return save('Todavía no hay un pedido en este chat de prueba. 😊 ¿Quieres que te ayude a elegir un paquete?');
 }
 const orderPause=state.stage==='paused';
 const editStage=orderPause?state.pausedStage:state.stage;
 const editContext=state.cityId&&editableStages.has(editStage)&&!state.order&&!Object.keys(state.operations||{}).length;
 const summary=()=>`Prepararé ${packageLabel(state.quantity)} para ${state.customer.name} en ${branch.name}. Correo: ${state.customer.email}. Dirección: ${state.customer.address}, CP ${state.customer.postalCode}. Usaremos el teléfono de este WhatsApp. ¿Confirmas estos datos y que los usemos para tu registro y pedido?`;
 const resumeRequest=/\b(?:retomar|retomemos|continuar|seguir) (?:con )?(?:(?:mi|el|la) )?(?:pedido|registro|seleccion|cotizacion)\b/.test(t);
 const mentionedOrders=t.match(/\b(\d{1,2}|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+pedidos?\b/);
 const newEdit=correctionWords.test(t);
 const editingQuantity=['editQuantity','editPackageCount','editFirstOrder'].includes(editStage);
 if(editContext&&!/[?¿]/.test(text)){
  const beginEdit=stage=>{state.stage=stage;delete state.pausedStage;delete state.confirmationInterrupted;};
  if(['consent','reviewCorrections','editDetails'].includes(editStage)&&emailCorrection.test(t)&&
     !/\bno (?:corrijas|cambies|actualices)\b/.test(t)){
   const replacement=text.split(/\b(?:debe ser|en vez de usar)\s+/iu).at(-1);
   const {email}=registrationFields(replacement,early,'email',null);
   if(email){
    state.customer.email=email;
    delete state.quote;
    const missing=Object.keys(registrationFieldsByStage).find(stage=>!state.customer[registrationFieldsByStage[stage]]);
    if(missing){beginEdit(missing);return save(detailedContactPrompts[missing]);}
    beginEdit('consent');
    return save(summary());
   }
   beginEdit('email');
   return save('¿Cuál es el correo correcto que quieres usar para el pedido?');
  }
  if(state.stage==='consent'&&!newEdit&&!/\b(?:no (?:es|quiero)|incorrect[oa]|otro|otra)\b/.test(t)){
   const repeated=Object.entries(registrationFields(text,early,'postal',statedName)).filter(([,value])=>value);
   const comparable=value=>normalize(value).replace(/[,;]/g,'').replace(/\s+/g,' ').trim();
   if(repeated.length&&repeated.every(([field,value])=>comparable(value)===comparable(state.customer[field]))){
    delete state.confirmationInterrupted;
    return save('Ese dato ya está en el resumen. ¿Confirmas que usemos esos datos para tu registro y pedido?');
   }
  }
  if(statedName&&(['consent','reviewCorrections','editDetails'].includes(editStage)||newEdit)){
   state.customer.name=statedName;
   beginEdit('reviewCorrections');
   return save(`Gracias, ${state.customer.name}. Ya actualicé el nombre. ¿Quieres revisar los datos?`);
  }
  if(editingQuantity&&/\b(?:separados?|por separado|por aparte|cada uno)\b/.test(t)){
   beginEdit('editFirstOrder');
   return save('Entendido, son pedidos separados. ¿Cuántos paquetes llevaría el primero?');
  }
  const shortCount=['editPackageCount','editFirstOrder'].includes(editStage)?parseQuantity(salutation):null;
  const replacement=t.match(/\b(?:mejor (?:ponme|dame|dejame|que sean)|cambia (?:a|por))\s+(\d{1,2}|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)(?=$|[,.!]|\s+(?:paquetes?|menus?|en vez)\b)/)?.[1];
  const implicitPackage=state.quantity&&!/\b(?:personas|porciones|dias)\b/.test(t)
   ?t.match(/^mejor\s+(?:(?:solo\s+)?(\d{1,2}|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)(?:\s+sol[oa]s?)?)(?=$|[,.!])/)?.[1]:null;
  const correctedQuantity=packCount??shortCount??parseQuantity(replacement||implicitPackage||'');
  const explicitCorrection=/\b(?:son|eran|serian|mejor|cambia|corrige|deja)\b/.test(t);
  if(correctedQuantity&&(editingQuantity||editStage==='editDetails'||editStage==='offerRegistration'&&(explicitCorrection||/\bno (?:un[oa]?|dos|tres|cuatro|cinco|\d{1,2})\b/.test(t))||
   (['consent','reviewCorrections'].includes(editStage)&&(!orderPause||explicitCorrection)))){
   state.quantity=correctedQuantity;delete state.quote;delete state.lastQuotedPackageCount;delete state.quantityNeedsUnit;
   delete state.orderCountToClarify;
   beginEdit(editStage==='offerRegistration'?'offerRegistration':'reviewCorrections');
   const packs=packageLabel(correctedQuantity);
   if(menu?.status==='cerrado')return save(priceReply(correctedQuantity));
   const updated=`Listo, ${correctedQuantity===1?'queda':'quedan'} ${packs}`;
   return save(editStage==='offerRegistration'?`${updated}. ¿Seguimos con los datos para el pedido?`:`${updated} en la selección. ¿Revisamos el resumen?`);
  }
  if(mentionedOrders&&parseQuantity(mentionedOrders[1])>1&&!packCount){
   beginEdit('editQuantity');
   const count=parseQuantity(mentionedOrders[1]);
   state.orderCountToClarify=count;
   return save(`¿Te refieres a ${count} paquetes en un solo pedido o a ${count} pedidos separados?`);
  }
  if(editStage==='editQuantity'&&/\b(?:uno solo|en uno|un solo pedido|en un pedido|juntos)\b/.test(t)){
   beginEdit('editPackageCount');
   return save('Perfecto, en un solo pedido. ¿Cuántos paquetes serían?');
  }
  const askingField=newEdit||editStage==='editDetails';
  if(askingField&&/\b(?:cantidad|paquetes?)\b/.test(t)){
   beginEdit('editPackageCount');
   return save('Claro, ¿cuántos paquetes serían?','quantity');
  }
  if(askingField){
   const field=/\b(?:codigo postal|cp)\b/.test(t)?'postal':/\b(?:direccion|domicilio)\b/.test(t)?'address':
    /\b(?:correo|email)\b/.test(t)?'email':/\bnombre\b/.test(t)?'name':null;
   if(field){beginEdit(field);return save(contactPrompts[field]);}
  }
  if(askingField&&state.orderCountToClarify&&/\b(?:uno|el primero|el segundo)\b/.test(t)){
   beginEdit('editDetails');
   return save('¿Quieres cambiar la cantidad de paquetes que lleva uno de los pedidos o corregir un dato de entrega?');
  }
  if(frustrated&&!contactStages.has(editStage)||newEdit||editStage==='editDetails'||editingQuantity){
   const alreadyAsked=editStage==='editDetails';
   beginEdit('editDetails');
   if(frustrated)return save('Tienes razón, repetí la pregunta. Dime el cambio como te salga y seguimos desde ahí.');
   if(alreadyAsked)return save('Dime el cambio directamente, por ejemplo «son dos paquetes» o «quiero cambiar el correo».');
   return save('Claro. ¿Qué quieres cambiar: la cantidad, el nombre, el correo o la dirección?');
  }
 }
 if(orderPause&&(yes(text)||/^(?:no|todavia no|ahora no)[.!\s]*$/.test(t)))return save('¿Qué te gustaría hacer hoy? Puedes preguntarme por el menú o retomar tu pedido.');
 if(orderPause&&resumeRequest){
  if(menu?.status!=='abierto')return save(catalogUnavailable?'Por ahora no pude consultar el menú. Tu selección sigue en pausa.':
   `Por ahora no hay menú abierto para pedidos en ${branch.name}. Tu selección sigue en pausa.`);
  state.stage=state.pausedStage;delete state.pausedStage;
  if(state.stage==='confirmOrder')return repeatConfirmation();
  if(state.stage==='extrasChoice')return save('Retomamos tu pedido. ¿Quieres agregar algún platillo adicional o dejamos el paquete completo?');
  if(Object.hasOwn(contactPrompts,state.stage))return save(contactPrompts[state.stage]);
  if(!state.quantity){state.stage='quantity';return save('¿Cuántos paquetes te gustaría pedir?');}
  state.stage='reviewCorrections';
  return save(`Teníamos una selección de ${state.quantity} ${state.quantity===1?'paquete':'paquetes'}. ¿Te gustaría revisar los datos?`);
 }
 let plan=state.stage==='confirmOrder'&&confirmsOrder(text)?{...early,topic:'confirmar'}:null,decision=job.decision;
 if(!plan&&decision?.salesPlan)plan=await openCredentials(decision.salesPlan,env.ORBITA_CREDENTIAL_KEY,'orbita-sales-plan-v1',job.id);
 if(!plan){
  const input={facts,persona:isSofia?'sofia-sankalpa':null,stage:state.stage,cityId:state.cityId||null,
   catalogInFocus:focused,selection:{quantity:state.stage==='paused'?null:state.quantity||null},history:state.history,message:text};
  let request=salesRequest(input);
  let estimate=new TextEncoder().encode(JSON.stringify(request)).length+2048;
  if(estimate>20000){input.history=[];request=salesRequest(input);estimate=new TextEncoder().encode(JSON.stringify(request)).length+2048;}
  const reserve=job.jevEnabled&&estimate<=20000&&!decision&&await database.rpc('orbita_reserve_openai_usage',{
   p_message_id:job.id,p_owner:owner,p_input_tokens:estimate,p_output_tokens:request.max_output_tokens});
  if(reserve){
   let result;try{result=await planner(input,env.ORBITA_OPENAI_API_KEY,fetcher);}catch{result={status:'unavailable'};}
   plan=result.plan||fallbackPlan(text);
   // Supabase still reserves at the legacy model's higher rate. Track the verified provider model separately.
   decision={status:result.status,provider:'openai',model:MODEL,intent:plan.topic==='menu'?'menu':'otro',routable:true,
    ...(request.model!==MODEL?{requestedModel:request.model,...(result.status==='classified'?{actualModel:result.model}:{})}:{}),
    ...(result.usage?{usage:result.usage}:{}),salesPlan:await sealCredentials(plan,env.ORBITA_CREDENTIAL_KEY,'orbita-sales-plan-v1',job.id)};
   await database.rpc('orbita_save_decision',{p_message_id:job.id,p_owner:owner,p_decision:decision});
  }else plan=fallbackPlan(text);
 }
 if(cityOnly&&state.pendingTopic&&!['comprar','cantidad'].includes(plan.topic)){plan.topic=state.pendingTopic;delete state.pendingTopic;}
 const asksPolicy=/[¿?]|\b(?:puedo|podemos|se puede|es posible|hacen|manejan|ofrecen|tienen|quisiera saber|su comida|soy celiac)\b/.test(t);
 const directChange=/\b(?:cambia|quita|retira|elimina)\s+(?:mi|mis|el|la)\b/.test(t);
 if(knowledge&&asksPolicy&&!directChange){
  if(['offerRegistration','consent','confirmOrder'].includes(state.stage))state.confirmationInterrupted=true;
  if(!state.cityId){state.pendingCityHint=cityHint(job.message.from,profile.branches);return save(`${knowledge}\n\n${cityQuestion(profile,job.message.from)}`);}
  return save(offerMenu(knowledge));
 }
 // Explicit requests win over model wording and cannot be converted into a sale.
 const simple=fallbackPlan(text);
 if(simple.topic==='quitar_platillo')return handoff('package_change','Dejé tu solicitud para que el equipo revise si es posible cambiar el paquete.');
 // A clear request to see food takes precedence over an unrelated model label.
 if(!parseQuantity(text)&&/\b(?:menu|paquetes?|sopas?|platillos?)\b/.test(t)&&/\b(?:ver|conocer|mostrar|muestrame|opciones|cuales|que tienen|dime|quiero|quisiera)\b/.test(t)&&! /\b(?:pagar|pago|transferencia|clip|clabe|quitar|eliminar|omitir)\b/.test(t))plan.topic='menu';
 if(plan.topic==='quitar_platillo')return save('Para entenderte bien, ¿quieres quitar un platillo del paquete o quieres pedirlo?');
 if(simple.topic==='humano'||plan.topic==='humano')return handoff('customer_request',humanReply);
 if(plan.topic==='comprobante'){
  interruptConfirmation();
  return save(receiptInstructions);
 }
 if(plan.topic==='cancelar'){
  interruptConfirmation();
  return save('Dejé la selección tal como está. ¿Quieres conservarla o pedir una cancelación?');
 }
 const askCity=()=>{if(state.rejectedCityHint)return '¿En qué ciudad necesitas la entrega?';state.pendingCityHint=cityHint(job.message.from,profile.branches);return cityQuestion(profile,job.message.from);};
 const suppliedCityForCatalog=cityOnly||cityJustSelected&&state.pendingCatalogView&&!/[¿?]/.test(text)&&plan.topic==='otro';
 const view=requestedView||(acceptArchive?'previous':null)||(suppliedCityForCatalog?state.pendingCatalogView:null)||
  (mentionsMenu(t)&&acceptsMenu(t)?'current':null)||
  (['menu','funcionamiento','duda'].includes(plan.topic)&&(focused||mentionsMenu(t))?plan.catalogIntent:null);
 if(view&&!branch){
  state.pendingCatalogView=view;
  return save(askCity());
 }
 if(branch&&view){
  delete state.pendingCatalogView;
  markCatalogFocus();
  if(['offerRegistration','consent','confirmOrder'].includes(state.stage))state.confirmationInterrupted=true;
  if(catalogUnavailable)return handoff('catalog_unavailable','No pude consultar el calendario de menús. Dejé tu consulta para que el equipo la revise.');
  if(view==='next'){
   const price=priceRequest?`Aún no tengo un precio confirmado para el próximo menú de ${branch.name}. `:'';
   const timing=nextOpening?`Según el calendario de ${branch.name}, los pedidos del próximo menú abren el ${nextOpening}.`:
    `Todavía no tengo una fecha confirmada para el próximo menú de ${branch.name}.`;
   return save(price+timing,undefined,nextOpening?'¿Te explico cómo pedir cuando abra?':false);
  }
  if(view==='service'){
   const service=`El servicio de ${profile.businessName} es semanal.`;
   if(availability==='open'){
    if(recentSensitive())return save(`${service} Actualmente hay un menú abierto en ${branch.name}.`);
    setMenuOffer();
    return save(`${service} Hay pedidos abiertos en ${branch.name}. ¿Te comparto el menú?`);
   }
   const next=nextOpening?` Los próximos pedidos abren el ${nextOpening}.`:'';
   return save(`${service} Por ahora no hay pedidos abiertos en ${branch.name}.${next}`);
  }
  if(view==='previous'){
   delete state.archiveOffer;
   const previous=menuFor({menus:catalog.menus.filter(row=>row.status==='cerrado')},branch.id);
   if(!previous)return save(`No encontré un menú anterior para ${branch.name}.`);
   if(previous.id===menu.id)return save(showMenu());
   const dishes=(previous.dishIds||[]).map(id=>catalog.dishes.find(dish=>dish.id===id)?.name).filter(Boolean);
   return save(`El menú anterior de ${branch.name} fue ${previous.name}, a ${money(previous.priceMxn)} por paquete.${dishes.length?' Incluía '+dishes.join(', ')+'.':''} Ese menú ya cerró.`);
  }
  if(view==='current'&&!request.servings){
   if(availability==='open')return save(showMenu(offerPurchase(shareMenu())));
   const unavailable=`Por ahora no hay menú abierto para pedidos en ${branch.name}.`;
   if(!menu||recentSensitive()||state.menuOfferDeclined||archiveOffered)return save(unavailable);
   setMenuOffer();
   return save(`${unavailable} ¿Quieres ver el anterior para darte una idea?`);
  }
 }
 const faq=()=>{
  if(plan.topic==='funcionamiento')return profile.faq.funcionamiento;
  if(plan.topic==='pago'){
   const transferInfo=profile.faq.pago||'Los datos de pago todavía están pendientes de configurar.';
   if(!/\b(?:tarjeta|clip)\b/.test(t))return transferInfo;
   const cardInfo=profile.payments?.clipEnabled&&profile.capabilities?.payments?
    'Cuando quede listo tu pedido, puedes pagar con tarjeta por Clip.':'Por este chat todavía no puedo generar un enlace para pagar con tarjeta.';
   return /\b(?:spei|transferencia)\b/.test(t)?`${cardInfo} ${transferInfo}`:cardInfo;
  }
  if(plan.topic==='ubicacion')return branch?.address?`Para ${branch.name}: ${branch.address}.`:(branch?`La dirección exacta de ${branch.name} todavía está pendiente de cargar.`:'');
  if(plan.topic==='cobertura'&&branch){
   const zones=(branch.coverage||[]).map(zone=>typeof zone==='string'?zone:zone.name).filter(Boolean);
   const locationWords=' '+t.replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
   const matched=zones.find(zone=>locationWords.includes(' '+normalize(zone).replace(/[^\p{L}\p{N}]+/gu,' ')+' '));
   if(matched)return `Sí, ${matched} está en nuestra cobertura de ${branch.name}.`;
   if(zones.length&&!/\b(?:entregan|llegan|envian) (?:a|en)\b/.test(t))return `En ${branch.name} entregamos en ${zones.join(', ')}.`;
   const pickup=profile.faq.recogida?' Cuando haya un menú disponible, también está la opción de recoger en sucursal.':'';
   return `No tengo confirmada la entrega en esa zona de ${branch.name}.${pickup}`;
  }
  if(plan.topic==='precio'&&branch)return priceReply();
  if(plan.topic==='menu'&&menu&&!showableMenu){
   return menu.status==='abierto'?`Puedes pedir del menú de ${branch.name} que vimos.`:`El último menú que vimos de ${branch.name} ya cerró.`;
  }
  if((plan.topic==='precio'||plan.topic==='menu')&&menu){
   return shareMenu();
  }
  if(plan.topic==='menu'||plan.topic==='precio')return branch?(catalogUnavailable?'En este momento no pude consultar el menú. Puedes volver a preguntarme en un momento.':`No tengo un menú disponible para ${branch.name} en este momento.`):'';
  return '';
 };
 // Availability is an authoritative catalog fact, not a prediction by the model.
 // Keep this turn read-only even when it contains a quantity or purchase interest.
 if(state.cityId&&availability==='closed'&&/\b(?:aunque|por mas que)\b.*\bcerrad[oa]\b.*\b(?:apartas?|reservas?|pedir|ordenar)\b/.test(t)){
  return save('Ese menú ya cerró y no puedo apartarlo.'+(nextOpening?` El próximo abre el ${nextOpening}.`:''));
 }
 if(state.cityId&&request.availability&&(!['precio','pago','ubicacion','cobertura'].includes(plan.topic)||request.servings)){
  markCatalogFocus();
  if(['offerRegistration','consent','confirmOrder'].includes(state.stage))state.confirmationInterrupted=true;
  const draft=safeGenerated(plan.reply);
  const conversationalContext=draft&&!/[?¿]/.test(draft)&&!(isSofia&&/\p{Extended_Pictographic}/u.test(draft))&&
   !/\b(?:menu|pedido|pedir|abiert[oa]s?|cerrad[oa]s?|disponible|vigente|precio|costo|paquetes?|sopas?|platillos?|hoy|manana|semana|entrega)\b/.test(normalize(draft))?draft:null;
  const interest=request.servings
   ?`Entiendo, ${/personas?$/.test(request.servings)?'sería para':'buscas'} ${request.servings}.`:'';
  if(catalogUnavailable)return handoff('catalog_unavailable','No pude verificar qué menú está disponible. Dejé tu consulta para que el equipo la revise.');
  if(availability==='closed'){
   delete state.offeredPurchase;
   const alreadyNoted=state.closedAvailabilityNoted===state.cityId;
   state.closedAvailabilityNoted=state.cityId;
   const unavailable=alreadyNoted?`En ${branch.name} todavía no se pueden hacer pedidos.`:`Por ahora no hay menú abierto para pedidos en ${branch.name}.`;
   const followUp=menu&&profile.mode==='test'&&!recentSensitive()?(showableMenu
    ?(alreadyNoted?null:'Si te sirve, puedo mostrarte el último menú como referencia.')
    :'El menú que vimos era de referencia y ya cerró.'):null;
   if(followUp&&showableMenu)setMenuOffer();
   return save([interest||conversationalContext,unavailable,followUp].filter(Boolean).join(' '));
  }
  delete state.closedAvailabilityNoted;
  if(request.servings)return save([interest,showableMenu?shareMenu():`Sí, el menú de ${branch.name} está abierto.`,
   '¿Te refieres a porciones individuales o a paquetes del menú?'].join('\n\n'));
  const reply=[conversationalContext,showableMenu?shareMenu():`Sí, el menú que vimos de ${branch.name} sigue abierto.`].filter(Boolean).join('\n\n');
  return save(showableMenu?offerPurchase(reply):reply);
 }
 const answer=faqTopics.has(plan.topic)?faq():'';
 const concreteQuestion=/[¿?]/.test(text)||/\b(?:me puedes decir|me podrias decir|quisiera saber|sabes si|me puedes confirmar|que tal si|como puedo)\b/.test(t);
 if(concreteQuestion&&(plan.topic==='duda'||plan.topic==='funcionamiento'&&!answer)){
  return handoff('business_question','No tengo ese dato confirmado. Dejé tu pregunta para que el equipo la revise.');
 }
 if(concreteQuestion&&plan.topic==='ubicacion'&&branch&&!branch.address&&!contactStages.has(state.stage)){
  return handoff('address_unknown',`No tengo confirmada la dirección de ${branch.name}. Dejé tu consulta para que el equipo la revise.`);
 }
 if(plan.topic==='otro'&&concreteQuestion&&!cityJustSelected&&!statedName&&
    !/\b(?:jaja|broma|dinosaurios?)\b/.test(t)&&!checkoutStages.has(state.stage)){
  if(state.unansweredTurn===state.conversationTurn-1){
   delete state.unansweredTurn;
   return handoff('business_question','No tengo suficiente información para resolver tu duda. Dejé tu consulta para que el equipo la revise.');
  }
  state.unansweredTurn=state.conversationTurn;
  return save('¿Me puedes contar un poco más de lo que necesitas saber?');
 }
 if(!state.cityId&&answer&&['funcionamiento','pago'].includes(plan.topic))return save(answer);
 if(!state.cityId){if(faqTopics.has(plan.topic))state.pendingTopic=plan.topic;
  const greeting=!answer&&/^(hola|buenos dias|buenas tardes|buenas noches)/.test(t)?(isSofia?'¡Hola! 👋 Soy Sofía, asistente virtual de Sankalpa. Con gusto te ayudo.':`¡Hola! Soy el asistente de ${profile.businessName}; te ayudo con tus dudas y tu pedido.`):'';
  return save([answer||greeting,askCity()].filter(Boolean).join('\n\n'));}
 // Natural city changes never reuse another city's menu, address or quote.
 if(!menu&&['comprar','cantidad','confirmar'].includes(plan.topic))return save(catalogUnavailable?'En este momento no pude consultar el menú. Conservé lo que llevamos; podemos intentarlo de nuevo en un momento.':`Todavía no tengo un menú disponible para ${branch.name}. Conservé tu ciudad para cuando esté publicado.`);
 const mayCollect=contactStages.has(state.stage)||state.stage==='offerRegistration'&&allowsRegistrationQuestions(text);
 const contact=mayCollect?registrationFields(text,plan,state.stage,statedName):{};
 const hasContact=Object.values(contact).some(Boolean);
 const isQuestion=faqTopics.has(plan.topic)&&!hasContact;
 // Interruptions do not advance the order or reinterpret ordinary conversation
 // as a name, address, confirmation, or other pending form field.
 const conversational=safeGenerated(plan.reply);
 const interrupt=async reply=>{if(['offerRegistration','consent','confirmOrder'].includes(state.stage))state.confirmationInterrupted=true;return save(reply);};
 if(state.stage!=='discovery'&&isQuestion&&!(state.stage==='payment'&&/clip|tarjeta/.test(t)&&profile.capabilities?.payments))
  return interrupt(answer||conversational||'No tengo ese dato confirmado todavía.');
 if(state.stage==='paused'){
  const newPurchase=!/[?¿]/.test(text)&&/\b(?:quiero|quisiera|me gustaria) (?:pedir|ordenar|comprar|(?:hacer )?(?:un|mi) pedido)\b/.test(t);
  if(!newPurchase||state.order||Object.keys(state.operations||{}).length)
   return save(conversational||'¿Qué te gustaría consultar hoy? Si quieres retomar tu pedido, también te puedo ayudar.');
  state.stage='quantity';state.customer={};state.extras=[];
  delete state.pausedStage;delete state.quantity;delete state.quantityNeedsUnit;delete state.menuId;delete state.quote;delete state.orderCountToClarify;
 }
 const confirmsDetails=confirmsRegistrationDetails(text);
 const continuesRegistration=allowsRegistrationQuestions(text);
 if(state.confirmationInterrupted&&(state.stage==='offerRegistration'?continuesRegistration:state.stage==='consent'?confirmsDetails:confirmsOrder(text))){
  delete state.confirmationInterrupted;
  if(state.stage==='offerRegistration')return save('Para avanzar necesitaría algunos datos de registro. ¿Quieres continuar con ellos?');
  if(state.stage==='consent')return save(summary());
  if(state.stage==='confirmOrder')return repeatConfirmation();
 }
 if(state.stage==='reviewCorrections'&&yes(text)){
  if(menu?.status!=='abierto')return save(`Por ahora no hay menú abierto para pedidos en ${branch.name}. ¿Qué más te gustaría revisar?`);
  const missing=Object.keys(contactPrompts).find(field=>!state.customer[field==='postal'?'postalCode':field]);
  if(missing){state.stage='offerRegistration';return save('Para preparar el pedido necesito algunos datos. ¿Te parece si los revisamos?');}
  state.stage='consent';return save(summary());
 }
 if(state.stage==='reviewCorrections'&&/^(?:no)[.!\s]*$/.test(t))return save('De acuerdo, no confirmaré los datos. Puedes decirme qué más quieres corregir cuando gustes.');
 if(state.stage==='consent'&&/^(?:no|no confirmo|no es correcto)[.!\s]*$/.test(t)){
  state.stage='editDetails';
  return save('Entendido, no confirmaré los datos. ¿Qué parte quieres corregir?');
 }
 let quantity=packCount??(request.servings||state.quantityNeedsUnit?null:parseQuantity(text));
 if(state.stage==='quantity'&&quantity&&/^\d{1,2}$/.test(t)&&/persona/i.test(state.history.at(-1)?.text||''))
  return save(`¿Te refieres a ${quantity} personas, días o paquetes?`);
 if(state.stage==='quantity'&&!quantity&&/\b(?:semana|dias|dia)\b/.test(t)){
  state.quantityTimeAmbiguous=true;
  return save(conversational||'Entiendo, buscas comida para la semana. ¿Cuántos paquetes te gustaría pedir? Si aún no sabes, puedo mostrarte el menú.');
 }
 if(state.stage==='quantity'&&state.pendingQuantity){
  if(/\b(?:paquete|paquetes)\b/.test(t)||yes(text)){quantity=state.pendingQuantity;delete state.pendingQuantity;delete state.quantityTimeAmbiguous;}
  else if(/\b(?:dia|dias|semana)\b/.test(t)||/^(?:no)[.!\s]*$/.test(t)){delete state.pendingQuantity;return save('Entendido, hablabas de días. ¿Cuántos paquetes quieres pedir? Si no lo sabes aún, puedo mostrarte el menú.');}
  else return save('Para anotarlo bien, ¿te refieres a paquetes o a días?');
 }
 if(state.stage==='quantity'&&state.quantityTimeAmbiguous&&quantity&&/^\d{1,2}$/.test(t)){
  state.pendingQuantity=quantity;
  return save(`¿Te refieres a ${quantity} paquetes o a ${quantity} días?`);
 }
 if(quantity&&!isQuestion&&(['discovery','quantity'].includes(state.stage)||/\b(cambia|mejor)\b/.test(t))){
  if(state.order)return handoff('change_registered_order','Para cambiar un pedido ya registrado, la persona responsable debe revisarlo. Conservé su referencia para evitar duplicarlo.');
  state.quantity=quantity;delete state.quote;delete state.lastQuotedPackageCount;state.stage='quantity';
 }
 const start=['comprar','cantidad'].includes(plan.topic);
 if(state.stage==='discovery'&&start){state.stage='quantity';if(!quantity&&/\b(?:semana|dias|dia)\b/.test(t))state.quantityTimeAmbiguous=true;}
 if(state.stage==='discovery'){
  const greeting=`Con gusto te ayudo con ${profile.businessName} en ${branch.name}.`;
  let reply=answer?(plan.topic==='menu'?(showableMenu?offerPurchase(answer):answer):['precio','cobertura','pago'].includes(plan.topic)?answer:offerMenu(answer)):conversational||offerMenu(greeting);
  if(reply===greeting)reply+=' ¿Qué te gustaría saber del servicio?';
  if(plan.topic==='menu'&&menu&&showableMenu&&branch.menuImage?.menuId===menu.id)reply=menuImageReply(branch.menuImage.url,reply);
  return save(reply);
 }
 if(menu?.status!=='abierto'&&profile.mode!=='test')return save('Ese menú ya cerró. Puedo explicarte el servicio, pero necesito un menú abierto para preparar un pedido.');
 let next;
 let recoveryKind;
 if(state.stage==='quantity'){
  if(!state.quantity){next=conversational||'¿Cuántos paquetes deseas?';if(!conversational)recoveryKind='quantity';}
  else{
   state.menuId=menu.id;state.stage='offerRegistration';
   const selected=packageLabel(state.quantity);
   next=`Perfecto, ${selected}${profile.mode==='test'?' para la prueba':''}.${isSofia?' 😊':''} ¿Te parece si tomamos los datos para el pedido?`;
  }
 }
 if(!next&&state.stage==='offerRegistration'){
  if(continuesRegistration){state.stage='name';}
  else if(/^(?:no|ahora no|todavia no)[.!\s]*$/.test(t)){state.stage='discovery';return save('Claro, podemos seguir resolviendo tus dudas. ¿Qué te gustaría saber?');}
  else return save(conversational||'Podemos seguir resolviendo tus dudas. Cuando quieras avanzar, dime si deseas continuar con el registro.',conversational?undefined:'registration_start');
 }
 if(!next&&contactStages.has(state.stage)){
  if(isAddressLine(state.customer.name||''))delete state.customer.name;
  for(const [field,value] of Object.entries(contact))if(value)state.customer[field]=value;
  const nextField=Object.keys(registrationFieldsByStage).find(stage=>!state.customer[registrationFieldsByStage[stage]]);
  if(nextField){
   state.stage=nextField;next=detailedContactPrompts[nextField];recoveryKind='registration_field';
  }else{state.stage='consent';next=summary();}
 }
 if(!next&&state.stage==='consent'){
  if(!confirmsDetails){
   state.stage='editDetails';
   next='¿Qué parte quieres revisar antes de seguir? Puedes decirme el cambio directamente.';
  }
  else{
   state.consentedAt=new Date(clock()).toISOString();state.reference||=crypto.randomUUID();
   if(profile.mode==='test'||!profile.capabilities?.registration){state.stage='ready';return save('Los datos quedaron preparados para esta prueba. El registro real en la app, el pedido y los pagos siguen pendientes de habilitar; todavía no creé una cuenta ni un pedido.');}
   const registered=await operation('registration',()=>connector.register({reference:state.reference,branchId:state.cityId,
    customer:{...state.customer,phone:canonicalPhone(job.message.from)},consentedAt:state.consentedAt}));
   if(!registered)return {reply:state.lastReply,alert:pendingAlert()};
   if(typeof registered.customerId!=='string'||!registered.customerId||registered.customerId.length>200)
    return handoff('operation_uncertain','No pude verificar el registro. El equipo revisará lo que pasó antes de intentarlo de nuevo.');
   state.customerId=registered.customerId;state.stage='extras';
  }
 }
 if(!next&&state.stage==='extras'){
  let extras;
  try{extras=await connector.extraOptions(state.cityId);}catch{
   return handoff('product_availability','No pude consultar los platillos adicionales. Dejé tu selección para que el equipo la revise.');
  }
  state.extraOptions=extras;
  state.stage='extrasChoice';next=extras.length?`Puedes agregar platillos adicionales: ${extras.map(e=>e.name).join(', ')}. ¿Quieres alguno o dejamos el paquete completo?`:'¿Dejamos el paquete completo sin adicionales?';
 }
 if(!next&&state.stage==='extrasChoice'){
  if(isQuestion)next='¿Quieres agregar un platillo adicional o dejamos el paquete completo?';
  else if(/^(?:sin extras|sin adicionales|no(?:[,\s]+gracias)?|listo|completo|paquete completo|dejalo asi|asi esta bien(?:[,\s]+gracias)?)[.!\s]*$/.test(t)||yes(text)&&!state.extraOptions.length){state.stage='quote';}
  else{
   const matches=state.extraOptions.filter(e=>normalize(text).includes(normalize(e.name)));
   if(matches.length!==1)next='Dime el nombre del platillo adicional o responde «paquete completo».';
   else{const e=matches[0],prefix=t.match(/^(\d{1,2}|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/),q=parseQuantity(prefix?.[1]||'')||1,existing=state.extras.find(x=>x.id===e.id);
    if((existing?.quantity||0)+q>20||!existing&&state.extras.length>=10)next='Puedo anotar hasta veinte unidades por adicional y diez adicionales distintos. ¿Qué cantidad dejamos?';
    else{if(existing)existing.quantity+=q;else state.extras.push({id:e.id,quantity:q});next=`Anoté ${q} de ${e.name}. ¿Agregamos otro o dejamos listo el pedido?`;}}
  }
 }
 if(!next&&state.stage==='quote'){
  if(!profile.capabilities?.orders)return handoff('orders_unavailable','Conservé tu selección y la compartí con el equipo para que te ayude a preparar el pedido.');
  try{state.quote=await getQuote();}catch{return handoff('quote_unavailable','No pude confirmar el total de tu pedido. Dejé tu selección para que el equipo la revise.');}
  state.stage='confirmOrder';
  return requestOrderConfirmation(`${packageLabel(state.quantity)} de ${menu.name}${state.extras.length?' y los adicionales que elegiste':''}. ${confirmTotal()}`);
 }
 if(!next&&state.stage==='confirmOrder'){
  if(!confirmsOrder(text)||isQuestion||state.orderConfirmationNeedsExplicit&&!confirmsOrderExplicitly(text)||
     state.orderConfirmationTurn!==state.conversationTurn-1&&!state.operations.order)
   return repeatConfirmation();
  else{
   let fresh;
   try{fresh=await getQuote(state.quote.input);}catch{return handoff('quote_unavailable','No pude volver a verificar el total. Dejé tu selección para que el equipo la revise.');}
   if(fresh.totalMxn!==state.quote.totalMxn||fresh.quoteRevision!==state.quote.quoteRevision){
    const changedTotal=fresh.totalMxn!==state.quote.totalMxn;
    state.quote=fresh;
    return requestOrderConfirmation(changedTotal?`El total cambió a ${money(fresh.totalMxn)}. ¿Confirmas este nuevo importe?`:
     `La cotización cambió. ${confirmTotal()}`);
   }
   const order=await operation('order',()=>connector.createOrder({reference:state.reference,customerId:state.customerId,quote:state.quote,confirmedAt:new Date(clock()).toISOString()}));
   if(!order)return {reply:state.lastReply,alert:pendingAlert()};
   if(!order.id||order.status!=='pending_payment'||order.totalMxn!==state.quote.totalMxn)
    return handoff('operation_uncertain','No pude verificar el resultado del pedido. Dejé tu caso para que el equipo lo revise antes de crear otro.');
   state.order=order;state.stage='payment';
   return save(`Ticket ${order.reference||order.id}\n${isSofia?'🧾 ':''}${packageLabel(state.quantity)} de ${menu.name}.\nTotal: ${money(order.totalMxn)}.\nEstado: pendiente de pago.\n\n${paymentInstructions(profile)}`);
  }
 }
 if(!next&&state.stage==='payment'){
  if(/clip|tarjeta/.test(t)&&profile.payments?.clipEnabled&&profile.capabilities?.payments){
   const payment=await operation('paymentLink',()=>connector.paymentLink({orderId:state.order.id,reference:state.reference,totalMxn:state.order.totalMxn}));
   if(!payment)return {reply:state.lastReply,alert:pendingAlert()};
   let url;
   try{url=new URL(payment.url);}catch{ /* The team can verify the link. */ }
   if(!url||url.protocol!=='https:'||url.username||url.password||!['payclip.com','clip.mx'].some(h=>url.hostname===h||url.hostname.endsWith('.'+h)))
    return handoff('operation_uncertain','No pude verificar el enlace de pago. Dejé tu caso para que el equipo lo revise.');
   return save(`Puedes pagar tu pedido en este enlace seguro de Clip: ${url.href}. La captura por sí sola no confirma el pago.`);
  }
  next=paymentInstructions(profile);
 }
 if(!next&&state.stage==='ready')next='Tu selección está guardada para la prueba. El registro y los pagos reales todavía están pendientes de habilitar.';
 return save([hasContact?'':answer,next||'¿Qué te gustaría saber del servicio?'].filter(Boolean).join('\n\n'),recoveryKind);
 async function getQuote(previousInput){
  const quote=await connector.quote({...previousInput,branchId:state.cityId,menuId:state.menuId,quantity:state.quantity,extras:state.extras,
   customerId:state.customerId,customerPhone:canonicalPhone(job.message.from),address:state.customer.address,postalCode:state.customer.postalCode});
  if(!quote||!Number.isFinite(quote.totalMxn)||quote.totalMxn<=0||quote.currency!=='MXN'||quote.branchId!==state.cityId||quote.menuId!==state.menuId)
   throw Error('QUOTE_INVALID');
  return quote;
 }
 async function operation(name,call){
  const capability={registration:'registration',order:'orders',paymentLink:'payments'}[name];
  if(profile.mode!=='production'||!profile.capabilities?.[capability]){state.stage='ready';await save('La operación real todavía no está habilitada. Conservé los datos para la prueba sin crear una cuenta, pedido ni cobro.');return null;}
  if(state.operations[name]?.status==='done')return state.operations[name].result;
  if(state.operations[name]){await handoff('operation_uncertain','La operación necesita revisión para evitar duplicarla. Conservé los datos y la referencia para la persona responsable.');return null;}
  state.operations[name]={status:'started',reference:state.reference};await persist();
  let result;try{result=await call();}catch{await handoff('operation_uncertain','No pude comprobar el resultado de la operación. Conservé la referencia para revisar antes de volver a intentarla.');return null;}
  state.operations[name]={status:'done',result};await persist();return result;
 }
}
export function paymentInstructions(profile){
 const payments=profile.payments;
 const clip=payments?.clipEnabled&&profile.capabilities?.payments?'Puedes pedirme un enlace para pagar con tarjeta por Clip.':'';
 if(payments?.bank&&payments?.holder&&/^\d{18}$/.test(payments?.clabe||'')){
  const transfer=`Transferencia\nBanco: ${payments.bank}\nTitular: ${payments.holder}\nCLABE: ${payments.clabe}\nCuando transfieras, adjunta el comprobante en este chat para revisión.`;
  return clip?`${transfer}\n${clip}`:transfer;
 }
 return clip||'Las opciones de pago de este pedido están pendientes de confirmar.';
}
