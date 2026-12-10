import {accessEmailTemplate,twoFactorEmailTemplate,courseUpdateEmailTemplate} from './auth-email-template.mjs';
import {emailLogoBase64,bbsOneLogoBase64} from './auth-email-logo.mjs';
import {wellEmailBase64} from './auth-email-well.mjs';
function serviceError(status,message,code){const e=new Error(message);e.status=status;e.code=code;throw e}
const guid=value=>typeof value==='string'&&/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);
const mailbox=value=>typeof value==='string'&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
function sender(value){if(typeof value!=='string'||/[\r\n]/.test(value))return null;const m=value.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);const address=(m?m[2]:value).trim();return mailbox(address)?{name:m?m[1].trim():'BBS Academy',address}:null}
function brandedSender(value){const parsed=sender(value);return parsed?{name:'BBS Academy',address:parsed.address}:null}
function brandedSenderText(value){const parsed=brandedSender(value);return parsed?`${parsed.name} <${parsed.address}>`:''}
export function emailProvider(env){return env.ACADEMY_EMAIL_PROVIDER===undefined?'resend':String(env.ACADEMY_EMAIL_PROVIDER).toLowerCase()}
export function emailSender(env){return sender(env.ACADEMY_EMAIL_FROM)?.address||''}
export function emailConfigured(env){try{const url=new URL(env.ACADEMY_PUBLIC_URL);if(url.protocol!=='https:'||url.username||url.password||!sender(env.ACADEMY_EMAIL_FROM))return false;switch(emailProvider(env)){case'resend':return !!env.RESEND_API_KEY;case'microsoft365':return guid(env.M365_TENANT_ID)&&guid(env.M365_CLIENT_ID)&&typeof env.M365_CLIENT_SECRET==='string'&&!!env.M365_CLIENT_SECRET.trim()&&mailbox(env.M365_MAILBOX_UPN);default:return false}}catch{return false}}
async function sendMicrosoft365(env,recipient,template){
 // App-only credentials belong to this deployment, never to a student's browser or ChatGPT connection.
 let response;try{response=await fetch('https://login.microsoftonline.com/'+env.M365_TENANT_ID+'/oauth2/v2.0/token',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/x-www-form-urlencoded'},signal:AbortSignal.timeout(15000),body:new URLSearchParams({grant_type:'client_credentials',client_id:env.M365_CLIENT_ID,client_secret:env.M365_CLIENT_SECRET,scope:'https://graph.microsoft.com/.default'})})}catch{serviceError(502,'Não foi possível autenticar o envio no Microsoft 365.','EMAIL_AUTH_FAILED')}
 if(!response.ok)serviceError(503,'A integração Microsoft 365 precisa de uma credencial de aplicativo válida e autorização da organização.','EMAIL_AUTH_FAILED');
 const token=await response.json().catch(()=>null);if(typeof token?.access_token!=='string'||!token.access_token)serviceError(502,'O Microsoft 365 não confirmou a autenticação de envio.','EMAIL_AUTH_FAILED');
 const from=brandedSender(env.ACADEMY_EMAIL_FROM);
 const message={subject:template.subject,body:{contentType:'HTML',content:template.html},from:{emailAddress:from},toRecipients:[{emailAddress:{address:recipient}}],attachments:[{'@odata.type':'#microsoft.graph.fileAttachment',name:'bbs-academy.png',contentType:'image/png',contentBytes:emailLogoBase64,contentId:'academia-logo',isInline:true},{'@odata.type':'#microsoft.graph.fileAttachment',name:'bbs-one.png',contentType:'image/png',contentBytes:bbsOneLogoBase64,contentId:'bbs-one-logo',isInline:true},{'@odata.type':'#microsoft.graph.fileAttachment',name:'well-avatar.png',contentType:'image/png',contentBytes:wellEmailBase64,contentId:'well-avatar',isInline:true}]};
 try{response=await fetch('https://graph.microsoft.com/v1.0/users/'+encodeURIComponent(env.M365_MAILBOX_UPN)+'/sendMail',{method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),body:JSON.stringify({message,saveToSentItems:true})})}catch{serviceError(502,'Não foi possível confirmar o envio pelo Microsoft 365. Confira o recebimento antes de solicitar novamente.','EMAIL_DELIVERY_FAILED')}
 // A 202 has no JSON body and means acceptance, not guaranteed inbox delivery. No automatic retry after acceptance/ambiguous timeout.
 if(response.status!==202)serviceError(502,'O Microsoft 365 não aceitou o envio. A academia precisa conferir a autorização do aplicativo e do remetente.','EMAIL_DELIVERY_FAILED');
 return {accepted:true};
}
export async function sendAccessEmail(env,{email,name,password,space,id}){
 if(!emailConfigured(env))serviceError(503,'O envio de e-mail precisa ser configurado pela academia.','EMAIL_NOT_CONFIGURED');
 if(!mailbox(email))serviceError(400,'O e-mail cadastrado é inválido.','EMAIL_INVALID_RECIPIENT');
 // Login URL comes only from trusted deployment settings; request Host/redirect values are never used.
 const login=new URL('/login.html',env.ACADEMY_PUBLIC_URL);login.searchParams.set('space',space);
 const template=accessEmailTemplate({name,email,password,link:login.href,space});
 if(emailProvider(env)==='microsoft365')return sendMicrosoft365(env,email,template);
 let response;try{response=await fetch('https://api.resend.com/emails',{method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'academy-access/'+id},signal:AbortSignal.timeout(15000),body:JSON.stringify({from:brandedSenderText(env.ACADEMY_EMAIL_FROM),to:[email],...template,attachments:[{filename:'bbs-academy.png',content:emailLogoBase64,content_id:'academia-logo',content_type:'image/png'},{filename:'bbs-one.png',content:bbsOneLogoBase64,content_id:'bbs-one-logo',content_type:'image/png'},{filename:'well-avatar.png',content:wellEmailBase64,content_id:'well-avatar',content_type:'image/png'}]})})}catch{serviceError(502,'Não foi possível enviar o e-mail. Tente solicitar uma nova senha em alguns minutos.','EMAIL_DELIVERY_FAILED')}
 if(!response.ok)serviceError(502,'Não foi possível enviar o e-mail. Entre em contato com a academia.','EMAIL_DELIVERY_FAILED');
 const result=await response.json().catch(()=>null);if(!result?.id)serviceError(502,'O serviço de e-mail não confirmou o envio. Solicite novamente.','EMAIL_DELIVERY_FAILED');return {accepted:true};
}

export async function sendTwoFactorEmail(env,{email,name,code,purpose,challenge}){
 if(!emailConfigured(env))serviceError(503,'O envio de e-mail precisa estar configurado para ativar a autenticação em duas etapas.','EMAIL_NOT_CONFIGURED');
 if(!mailbox(email))serviceError(400,'O e-mail cadastrado é inválido.','EMAIL_INVALID_RECIPIENT');
 const template=twoFactorEmailTemplate({name,code,purpose});
 if(emailProvider(env)==='microsoft365')return sendMicrosoft365(env,email,template);
 let response;try{response=await fetch('https://api.resend.com/emails',{method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'academy-mfa/'+challenge},signal:AbortSignal.timeout(15000),body:JSON.stringify({from:brandedSenderText(env.ACADEMY_EMAIL_FROM),to:[email],...template,attachments:[{filename:'bbs-academy.png',content:emailLogoBase64,content_id:'academia-logo',content_type:'image/png'},{filename:'bbs-one.png',content:bbsOneLogoBase64,content_id:'bbs-one-logo',content_type:'image/png'},{filename:'well-avatar.png',content:wellEmailBase64,content_id:'well-avatar',content_type:'image/png'}]})})}catch{serviceError(502,'Não foi possível enviar o código de segurança. Tente novamente em alguns minutos.','EMAIL_DELIVERY_FAILED')}
 if(!response.ok)serviceError(502,'O serviço de e-mail não aceitou o código de segurança.','EMAIL_DELIVERY_FAILED');
 const result=await response.json().catch(()=>null);if(!result?.id)serviceError(502,'O serviço de e-mail não confirmou o envio do código.','EMAIL_DELIVERY_FAILED');return {accepted:true};
}

export async function sendCourseUpdateEmail(env,{email,name,courseTitle,changeType,summary,link,id}){
 if(!emailConfigured(env))serviceError(503,'O envio de atualizações de cursos não está configurado.','EMAIL_NOT_CONFIGURED');
 if(!mailbox(email))serviceError(400,'O e-mail do destinatário é inválido.','EMAIL_INVALID_RECIPIENT');
 let trustedLink;try{trustedLink=new URL(link);const base=new URL(env.ACADEMY_PUBLIC_URL);if(trustedLink.protocol!=='https:'||trustedLink.origin!==base.origin)serviceError(400,'O endereço da atualização não é confiável.','EMAIL_INVALID_LINK')}catch(error){if(error?.code)throw error;serviceError(400,'O endereço da atualização é inválido.','EMAIL_INVALID_LINK')}
 const template=courseUpdateEmailTemplate({name,courseTitle,changeType,summary,link:trustedLink.href});
 const attachments=[{'@odata.type':'#microsoft.graph.fileAttachment',name:'bbs-academy.png',contentType:'image/png',contentBytes:emailLogoBase64,contentId:'academia-logo',isInline:true},{'@odata.type':'#microsoft.graph.fileAttachment',name:'bbs-one.png',contentType:'image/png',contentBytes:bbsOneLogoBase64,contentId:'bbs-one-logo',isInline:true},{'@odata.type':'#microsoft.graph.fileAttachment',name:'well-avatar.png',contentType:'image/png',contentBytes:wellEmailBase64,contentId:'well-avatar',isInline:true}];
 if(emailProvider(env)==='microsoft365'){
  let response;try{response=await fetch('https://login.microsoftonline.com/'+env.M365_TENANT_ID+'/oauth2/v2.0/token',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/x-www-form-urlencoded'},signal:AbortSignal.timeout(15000),body:new URLSearchParams({grant_type:'client_credentials',client_id:env.M365_CLIENT_ID,client_secret:env.M365_CLIENT_SECRET,scope:'https://graph.microsoft.com/.default'})})}catch{serviceError(502,'Não foi possível autenticar o envio de atualizações no Microsoft 365.','EMAIL_AUTH_FAILED')}
  if(!response.ok)serviceError(503,'A integração Microsoft 365 não autorizou o envio das atualizações.','EMAIL_AUTH_FAILED');const token=await response.json().catch(()=>null);if(typeof token?.access_token!=='string'||!token.access_token)serviceError(502,'O Microsoft 365 não confirmou a autenticação de envio.','EMAIL_AUTH_FAILED');
  try{response=await fetch('https://graph.microsoft.com/v1.0/users/'+encodeURIComponent(env.M365_MAILBOX_UPN)+'/sendMail',{method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),body:JSON.stringify({message:{subject:template.subject,body:{contentType:'HTML',content:template.html},from:{emailAddress:brandedSender(env.ACADEMY_EMAIL_FROM)},toRecipients:[{emailAddress:{address:email}}],attachments},saveToSentItems:true})})}catch{serviceError(502,'Não foi possível confirmar o envio da atualização pelo Microsoft 365.','EMAIL_DELIVERY_FAILED')}
  if(response.status!==202)serviceError(502,'O Microsoft 365 não aceitou o envio da atualização.','EMAIL_DELIVERY_FAILED');return {accepted:true};
 }
 let response;try{response=await fetch('https://api.resend.com/emails',{method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'academy-course/'+id+'/'+email.toLowerCase()},signal:AbortSignal.timeout(15000),body:JSON.stringify({from:brandedSenderText(env.ACADEMY_EMAIL_FROM),to:[email],...template,attachments:[{filename:'bbs-academy.png',content:emailLogoBase64,content_id:'academia-logo',content_type:'image/png'},{filename:'bbs-one.png',content:bbsOneLogoBase64,content_id:'bbs-one-logo',content_type:'image/png'},{filename:'well-avatar.png',content:wellEmailBase64,content_id:'well-avatar',content_type:'image/png'}]})})}catch{serviceError(502,'Não foi possível enviar a atualização do curso.','EMAIL_DELIVERY_FAILED')}
 if(!response.ok)serviceError(502,'O serviço de e-mail não aceitou a atualização do curso.','EMAIL_DELIVERY_FAILED');const result=await response.json().catch(()=>null);if(!result?.id)serviceError(502,'O serviço de e-mail não confirmou a atualização do curso.','EMAIL_DELIVERY_FAILED');return {accepted:true};
}
