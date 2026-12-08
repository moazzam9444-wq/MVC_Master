/* FAQ presentation only. The existing assistant remains authoritative. */
(()=>{'use strict';const faq=document.querySelector('#faq.faq-premium');if(!faq)return;
 const action=faq.querySelector('[data-faq-assistant]'),label=action.querySelector('[data-faq-ai-label]');
 const language=()=>{label.textContent=document.documentElement.lang.startsWith('ar')?'اسأل مساعد KICKS':'Ask KICKS AI'};language();new MutationObserver(language).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 action.addEventListener('click',()=>{if(window.KicksAssistant?.open)window.KicksAssistant.open();else document.querySelector('.ka-launch')?.click()});
})();
