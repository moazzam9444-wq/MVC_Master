/* Public presentation only. Move existing nodes; keep action hooks and records intact. */
(() => {
 'use strict';
 function init(){
  if(!document.body.classList.contains('kicks-public-page'))return;
  const all=(s,r=document)=>[...r.querySelectorAll(s)];
  function notes(parent,nodes,label){
   if(!nodes.length)return;
   const box=document.createElement('details');box.className='record-notes';
   const summary=document.createElement('summary');summary.textContent=label;box.append(summary);
   nodes[0].before(box);nodes.forEach(node=>box.append(node));
  }
  function facts(parent,nodes,labels){
   if(!nodes.length)return;
   const grid=document.createElement('div');grid.className='record-facts';nodes[0].before(grid);
   nodes.forEach((node,i)=>{const cell=document.createElement('div'),label=document.createElement('span');label.className='record-fact-label';label.textContent=labels[i];cell.append(label,node);grid.append(cell);});
  }
  function tabs(root,panels,labels=['Teams','Fixtures','Standings'],prefix='public-competition-panel'){
   const nav=document.createElement('div');nav.className='record-tabs';nav.setAttribute('role','tablist');nav.setAttribute('aria-label',prefix==='public-venue-panel'?'Venue information':'Tournament information');
   function select(index){panels.forEach((panel,i)=>{panel.hidden=i!==index;nav.children[i].setAttribute('aria-selected',String(i===index));nav.children[i].tabIndex=i===index?0:-1;});}
   panels.forEach((panel,i)=>{const id=panel.id||prefix+'-'+i,button=document.createElement('button');panel.id=id;panel.setAttribute('role','tabpanel');button.type='button';button.id=id+'-tab';button.setAttribute('role','tab');button.setAttribute('aria-controls',id);panel.setAttribute('aria-labelledby',button.id);button.textContent=labels[i];button.onclick=()=>select(i);nav.append(button);});
   nav.onkeydown=event=>{const buttons=[...nav.children],index=buttons.indexOf(event.target);if(index<0)return;let next;if(event.key==='ArrowRight')next=(index+1)%buttons.length;else if(event.key==='ArrowLeft')next=(index+buttons.length-1)%buttons.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=buttons.length-1;else return;event.preventDefault();select(next);buttons[next].focus();};
   panels[0].before(nav);select(0);
  }
  function compose(){
   all('#fieldContent .kx-venue-story').forEach(story=>{if(story.dataset.recordLayout)return;const panels=all(':scope > .kx-venue-chapter',story);if(panels.length!==4)return;story.dataset.recordLayout='true';tabs(story,panels,['Overview','Facilities','Location','Guidelines'],'public-venue-panel');const headings=['About this pitch','Facilities','Location','Before you play'];panels.forEach((panel,i)=>{const heading=panel.querySelector('h2');if(heading)heading.textContent=headings[i];});});
   all('.team-card').forEach(card=>{if(card.dataset.recordLayout)return;const body=card.querySelector('.team-card-body');if(!body)return;card.dataset.recordLayout='true';notes(body,all(':scope > .team-bio,:scope > .team-schedule,:scope > p',body),'Team information');});
   all('#tuDetail > .tu-intro').forEach(intro=>{if(intro.dataset.recordLayout)return;intro.dataset.recordLayout='true';const copy=intro.querySelector(':scope > div'),paragraphs=all(':scope > p',copy);facts(copy,[paragraphs[2],paragraphs[3],paragraphs[5],paragraphs[6]].filter(Boolean),['Venue & organiser','Match dates','Entry','Team places']);notes(copy,[paragraphs[1],paragraphs[4]].filter(Boolean),'About & registration dates');
    const root=intro.parentElement,panels=all(':scope > .tu-panel:not(.tu-intro)',root);if(panels.length===3)tabs(root,panels);
    panels.forEach(panel=>notes(panel,all(':scope > p',panel),'How this works'));
    notes(root,all(':scope > p',root),'Competition rules');
   });
   all('#actDetailBody').forEach(body=>{const heading=body.querySelector('h2');if(!heading||heading.dataset.recordLayout)return;heading.dataset.recordLayout='true';const paragraphs=all(':scope > p:not([role=alert])',body);facts(body,paragraphs.slice(0,2),body.closest('[data-kind]')?.dataset.kind==='games'?['Venue','Kick-off & duration']:['Status & match time','Venue & format']);notes(body,paragraphs.slice(2),'Additional information');if(document.getElementById('sqlActivities')?.dataset.kind==='games'){const extra=body.querySelector('details.record-notes');if(extra){extra.open=true;extra.querySelector('summary').textContent='How joining works';}}else if(document.getElementById('sqlActivities')?.dataset.kind==='challenges'){const extra=body.querySelector('details.record-notes');if(extra){extra.open=true;extra.querySelector('summary').textContent='Challenge information';}}});
   all('#team-detail .detail-content').forEach(body=>{if(body.dataset.recordLayout)return;body.dataset.recordLayout='true';notes(body,all(':scope > p:not([id]):not([role=alert])',body),'About the team');});
  }
  compose();let queued=false;const observer=new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;compose();});});observer.observe(document.querySelector('main')||document.body,{subtree:true,childList:true});
  // Team dialogs are siblings of main on some public views.
  const team=document.getElementById('team-dialog');if(team&&!team.closest('main'))observer.observe(team,{subtree:true,childList:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
