const date = new Intl.DateTimeFormat("en-GB", {day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Amman"});
const time = new Intl.DateTimeFormat("en-GB", {hour:"2-digit",minute:"2-digit",timeZone:"Asia/Amman"});
const catalogues = {
    fields: {api:"fields", route:"Fields/field-details.html?id=", info:r=>[r.city,r.type,r.price+" JOD / hour"]},
    games: {api:"games", route:"OpenGames/game-details.html?id=", filter:r=>r.status==="Open" && r.capacity>r.count, badge:r=>date.format(new Date(r.startsAt))+" · "+time.format(new Date(r.startsAt)), info:r=>[r.field,r.city,(r.capacity-r.count)+" places left"]},
    teams: {api:"teams?recruiting=true", route:"Teams/teams.html?team=", badge:r=>r.initials, info:r=>[r.city,r.level,r.format]},
    tournaments: {api:"tournaments", route:"Tournaments/tournament-details.html?id=", badge:r=>date.format(new Date(r.startsAt)), info:r=>[r.status,r.field,r.city]}
};
function element(tag,text){
    const node=document.createElement(tag);
    node.textContent=text;
    return node;
}
function card(kind,record){
    const spec=catalogues[kind];
    const link=document.createElement("a");
    link.className="record";
    link.href="/Pages/"+spec.route+encodeURIComponent(record.id);
    if(kind==="fields"){
        const src=record.images?.[0];
        const image=document.createElement(src?.startsWith("/media/fields/")?"img":"div");
        image.className="pitch";
        if(image.tagName==="IMG"){image.alt="";image.loading="lazy";image.src=src;}
        link.append(image);
    }
    if(spec.badge)link.append(element("b",spec.badge(record)));
    const copy=document.createElement("div");
    copy.append(element("strong",record.name||record.title),element("span",spec.info(record).filter(Boolean).join(" · ")));
    link.append(copy);
    return link;
}
async function populate(box){
    const kind=box.dataset.list,spec=catalogues[kind];
    try{
        const response=await fetch("/api/"+spec.api,{headers:{Accept:"application/json"}});
        if(!response.ok)throw Error();
        const {items}=await response.json();
        const rows=items.filter(spec.filter||(()=>true)).slice(0,3);
        if (!items.length && previewEnabled) { showPreview(box,kind); return; }
        box.replaceChildren(...(rows.length?rows.map(row=>card(kind,row)):[element("p",box.dataset.empty)]));
    }catch{box.replaceChildren(element("p","Listings are temporarily unavailable. Please try the directory above."));}
}

document.querySelectorAll("[data-photo]").forEach(step=>step.addEventListener("toggle",()=>{
    if(step.open)document.querySelector("#stepPhoto").src="/assets/home-v2/step-"+step.dataset.photo+".webp";
}));
// Development previews are display-only. They have no IDs, destinations or actions.
const previewEnabled=document.body.dataset.preview==="true";
const samples={
    fields:[
        ["Northline Ground","Amman · Outdoor turf","7-a-side","venue-lead"],
        ["The Corner Pitch","Irbid · Floodlit grass","5-a-side","venue-small-1"],
        ["Court Eleven","Zarqa · Indoor court","Futsal","venue-small-2"]
    ],
    games:[
        ["After Hours Five","Thursday · 20:00 · Amman","2 places","story-action"],
        ["Friday First Touch","Friday · 09:30 · Irbid","3 places","venue-small-1"],
        ["Under the Lights","Saturday · 19:00 · Zarqa","1 place","hero"]
    ],
    teams:[
        ["Eastside Athletic","Amman · Mixed ability","EA","story-team"],
        ["North End Rovers","Irbid · Intermediate","NR","players"],
        ["City Futsal Club","Zarqa · Competitive","CF","venue-small-2"]
    ],
    tournaments:[
        ["Winter Floodlight Cup","December 12–13 · Amman","Group stage","hero"],
        ["The Five Series","January 8–9 · Irbid","Round robin","story-action"],
        ["City Finals","February 19–20 · Zarqa","Knockout","tournament"]
    ]
};
function showPreview(box,kind){
    const cards=samples[kind].map(([title,detail,badge,photo])=>{
        const tile=document.createElement("article");
        tile.className="sample";
        const media=element("div","");
        media.className="sampleMedia";
        const img=new Image();
        img.alt=""; img.loading="lazy"; img.decoding="async";
        img.src="/assets/opendesign-football/assets/stock/"+photo+".jpg";
        media.append(img);
        const copy=element("div","");
        copy.className="sampleCopy";
        copy.append(element("small","Demo preview"),element("h3",title),element("p",detail));
        tile.append(media,copy,element("b",badge));
        return tile;
    });
    box.classList.add("sampleGrid");
    box.replaceChildren(...cards);
}
document.querySelectorAll("[data-list]").forEach(populate);
const guestPreview=document.querySelector("[data-guest-preview]");
if(previewEnabled && guestPreview)showPreview(guestPreview,"teams");

if(window.gsap && window.ScrollTrigger){
    gsap.registerPlugin(ScrollTrigger);
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)",()=>{
        const tl=gsap.timeline({defaults:{ease:"power3.out"}});
        tl.from(".heroPanel",{xPercent:34,duration:1.05})
          .from(".heroPanel img",{scale:1.18,duration:1.45},0)
          .from(".hero h1 b,.hero h1 em",{yPercent:110,rotation:4,stagger:.13,duration:.88},.07)
          .from(".heroInner p,.actions a",{y:20,opacity:0,stagger:.08,duration:.52},.58);
        gsap.to(".heroPanel img",{yPercent:6,ease:"none",scrollTrigger:{trigger:".hero",start:"top top",end:"bottom top",scrub:true}});
        document.querySelectorAll(".about .split,.how .split,.directory .heading,.closing .heading").forEach(group=>{
            gsap.from(group.children,{y:16,stagger:.08,duration:.55,ease:"power2.out",scrollTrigger:{trigger:group,start:"top 96%",once:true}});
        });
    });
}
