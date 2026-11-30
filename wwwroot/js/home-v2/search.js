/* Date shortcuts enhance, but never replace, the native date control. */
(() => {
 const input=document.querySelector('.kx-home #homeDate'),chips=document.querySelector('.home-date-chips');if(!input||!chips)return;
 const city=document.getElementById('homeLocation');
 const direction=()=>city.querySelectorAll('option').forEach(option=>option.dir='auto');direction();
 new MutationObserver(direction).observe(city,{childList:true});
 const fmt=window.KicksHomeFormat,display=document.createElement('span');display.className='home-date-display';display.setAttribute('aria-hidden','true');input.after(display);input.parentElement.classList.add('home-date-enhanced');chips.hidden=false;
 function update(){display.textContent=input.value?fmt.date(input.value+'T12:00:00+03:00'):'Choose a date';chips.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===input.value)));}
 input.addEventListener('input',update);input.addEventListener('change',update);input.form.addEventListener('reset',()=>setTimeout(update,0));
 chips.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{
  const now=new Date(fmt.day(Date.now())+'T12:00:00+03:00');const offset=button.dataset.homeDay==='today'?0:button.dataset.homeDay==='tomorrow'?1:((5-now.getUTCDay()+7)%7||7);
  now.setUTCDate(now.getUTCDate()+offset);input.value=fmt.day(now);button.dataset.value=input.value;
  input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
 }));update();
})();
