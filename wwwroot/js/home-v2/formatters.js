/* One locale and currency vocabulary for homepage presentation. */
(() => {
 const zone='Asia/Amman';
 const day=value=>new Intl.DateTimeFormat('en-CA',{timeZone:zone}).format(new Date(value));
 const clock=value=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value));
 const date=value=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,weekday:'short',day:'numeric',month:'short'}).format(new Date(value));
 const tomorrow=()=>{const d=new Date(day(Date.now())+'T12:00:00+03:00');d.setDate(d.getDate()+1);return day(d);};
 window.KicksHomeFormat={day,clock,date,money:value=>new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}).format(Number(value))+' JD',gameTime:value=>(day(value)===day(Date.now())?'Today':day(value)===tomorrow()?'Tomorrow':date(value))+' · '+clock(value)};
})();
