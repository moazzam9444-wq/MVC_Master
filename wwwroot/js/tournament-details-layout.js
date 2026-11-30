/* Presentation only: keep live records, links and action nodes intact. */
(()=>{'use strict';
function init(){const root=document.querySelector('#sqlTournaments[data-detail=true]');if(!root)return;
function compose(){const intro=root.querySelector('.tu-intro');if(!intro||intro.dataset.competitionLayout||!intro.dataset.recordLayout)return;
const body=intro.querySelector(':scope>div'),image=intro.querySelector(':scope>img');if(!body)return;
intro.dataset.competitionLayout='true';
const header=document.createElement('header');header.className='competition-header';
const title=body.querySelector('h1'),meta=body.querySelector('.eyebrow'),status=body.querySelector('.tu-status');
const heading=document.createElement('div');heading.className='competition-heading';
if(meta)heading.append(meta);if(title)heading.append(title);header.append(heading);if(status)header.append(status);
const back=document.createElement('a');back.href='tournaments.html';back.className='competition-back';back.textContent='← All tournaments';header.prepend(back);
const aside=document.createElement('aside');aside.className='competition-aside';aside.setAttribute('aria-label','Venue photograph and tournament actions');if(image)aside.append(image);
const actions=body.querySelector('.tu-actions');if(actions)aside.append(actions);
body.classList.add('competition-overview');intro.prepend(header);intro.append(aside);
const notes=body.querySelector('.record-notes');if(notes){notes.open=true;notes.querySelector('summary').textContent='About this tournament';}
}
const observer=new MutationObserver(compose);observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['data-record-layout']});compose();addEventListener('pagehide',()=>observer.disconnect(),{once:true});
}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();})();
