const supportDialog=document.getElementById('supportDialog');
const supportOpen=document.getElementById('openSupportDialog');
const supportClose=document.getElementById('closeSupportDialog');
const supportCopy=document.getElementById('copySupportEmail');
const supportStatus=document.getElementById('supportCopyStatus');
if(supportDialog&&supportOpen){supportOpen.addEventListener('click',()=>supportDialog.showModal());supportClose?.addEventListener('click',()=>supportDialog.close());supportDialog.addEventListener('click',event=>{if(event.target===supportDialog)supportDialog.close()});supportCopy?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText('academiadocaos@bbsone.com.br');supportStatus.textContent='E-mail copiado. Entre em contato quando quiser.'}catch{supportStatus.textContent='Copie este endereço: academiadocaos@bbsone.com.br'}})}
