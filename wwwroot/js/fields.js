// بحث الملاعب وفلترتها وتقسيم النتائج إلى صفحات. نقرأ البيانات مباشرة من التخزين.
let fields = []; let total = 0; let requestVersion = 0;
const filterForm = document.querySelector("#filterForm");
const search = document.querySelector("#fieldSearch");
const sort = document.querySelector("#sortFields");
const grid = document.querySelector("#fieldGrid");
const pagination = document.querySelector("#pagination");

let applied = {};
let page = 1;
const pageSize = 12;

const pitchIcons = {
  format: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M12 4v16M2 9h3v6H2m20-6h-3v6h3"/><circle cx="12" cy="12" r="3"/>',
  Floodlights: '<path d="M9 18h6m-5 3h4M9 15c0-3-4-3-4-7a7 7 0 0 1 14 0c0 4-4 4-4 7Z"/>',
  Parking: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M10 17V7h3a3 3 0 0 1 0 6h-3"/>',
  'Changing rooms': '<path d="M9 4a3 3 0 0 0 6 0l7 4-3 5-3-2v10H8V11l-3 2-3-5Z"/>',
  Showers: '<path d="M3 21V6a4 4 0 0 1 8 0M6 11a5 5 0 0 1 10 0Zm2 3v1m4-1v1m4-1v1m-6 3v1m4-1v1"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>'
};
function pitchIcon(key) {
  const path = Object.hasOwn(pitchIcons, key) ? pitchIcons[key] : pitchIcons.check;
  return '<svg class="pitch-icon" viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg>';
}

// Only split paired Arabic and English names. Keep other venue names intact.
function venueName(name) {
  const pair = name.split(' | ');
  if (pair.length !== 2 || !/\p{Script=Arabic}/u.test(pair[0]) || !/[a-z]/i.test(pair[1]))
    return '<bdi>' + KicksStore.escape(name) + '</bdi>';
  return '<bdi lang="ar">' + KicksStore.escape(pair[0]) + '</bdi><bdi lang="en">' + KicksStore.escape(pair[1]) + '</bdi>';
}

const layouts = document.querySelectorAll('.pitch-layout button');
layouts.forEach(button => button.addEventListener('click', () => {
  grid.dataset.layout = button.dataset.layout;
  layouts.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
}));


async function render() {
  for (const button of document.querySelectorAll('.pitch-sizes button')) {
    button.setAttribute('aria-pressed', String(button.dataset.size === (applied.type || '')));
  }
  const version = ++requestVersion;
  const parameters = new URLSearchParams({Search:search.value.trim(),Sort:sort.value === 'recommended' ? 'newest' : sort.value,Page:page});
  for (const [name,key] of [['location','City'],['type','Format'],['min','Min'],['max','Max'],['rating','Rating']]) if(applied[name]) parameters.set(key,applied[name]);
  try {
    const result=await (window.KicksNearbyCatalogue?window.KicksNearbyCatalogue.load('fields','/api/fields?'+parameters):fetch('/api/fields?'+parameters,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Search unavailable');return r.json();})); if(version!==requestVersion)return;
    fields=result.items.map(f=>({...f,amenities:f.amenities.map(a=>a.name).join(', ')}));total=result.total;page=result.page;
  } catch(error) { if(version!==requestVersion)return;grid.replaceChildren();document.querySelector('#resultsCount').textContent=error.message;return; }

  const results = fields;
  const pages = Math.ceil(total / pageSize);
  page = Math.min(page, pages || 1);
  document.querySelector("#resultsCount").textContent =
    `${total} ${total === 1 ? "field" : "fields"} found`;
  document.querySelector("#resultsRange").textContent = results.length
    ? `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} fields`
    : "Try a different search or clear your filters.";
  let fieldCards = "";
  for (const field of results) {
    const availability = field.now ? "Available now" : field.today ? "Available today" : "";
    const amenities = field.amenities.split(', ').filter(Boolean);
    const hasRating = field.rating != null && Number.isFinite(Number(field.rating));
    const fieldHref = 'field-details.html?id=' + encodeURIComponent(field.id);
    fieldCards += `
      <article class="kx-venue catalog-card field-catalog-card">
        <a class="kx-venue-image catalog-image" href="${fieldHref}" aria-label="Explore ${KicksStore.escape(field.name)}">
          <img src="${KicksStore.escape(KicksAuth.fieldImage(field))}" alt="Football pitch at ${KicksStore.escape(field.name)}" loading="lazy" decoding="async">
          <span class="kx-venue-format">${pitchIcon('format')}${KicksStore.escape(field.type)}</span>
          ${hasRating ? `<span class="pitch-score"><span aria-hidden="true">★</span>${Number(field.rating).toFixed(1)}<span class="kx-sr-only"> out of 5</span></span>` : ''}
        </a>
        <div class="kx-venue-body catalog-body">
          <h3><a href="${fieldHref}">${venueName(field.name)}</a></h3>
          <p class="kx-venue-location catalog-location">${KicksStore.escape([field.area,field.city].filter(Boolean).join(', '))}</p>
          ${window.KicksNearbyCatalogue?.badge(field.id) || ''}
          ${availability?'<span class="kx-badge kx-badge--positive">'+availability+'</span>':''}
          <div class="pitch-facilities">
            ${amenities.slice(0, 2).map(item => '<span>' + pitchIcon(item) + KicksStore.escape(item) + '</span>').join('') || '<span>Facilities not listed</span>'}
            ${amenities.length > 2 ? '<span class="pitch-extra">+' + (amenities.length - 2) + '</span>' : ''}
          </div>
          <footer class="kx-venue-footer"><p><strong>${KicksStore.escape(field.price)}</strong><span><b>JOD</b> / hour</span></p><a class="view-field pitch-link" href="${fieldHref}" aria-label="Explore venue: ${KicksStore.escape(field.name)}">View pitch ${pitchIcon('arrow')}</a></footer>
        </div>
      </article>`;
  }
  grid.innerHTML = fieldCards;
  document.querySelector("#emptyState").hidden = results.length > 0;
  KicksPager.mount(pagination,{page,total,size:pageSize,attribute:'data-page',label:'fields'});

  document.querySelector('#activeFilters').hidden = !search.value.trim() && !Object.values(applied).some(Boolean);
}

document.querySelectorAll('.pitch-sizes button').forEach(button => {
  button.addEventListener('click', () => {
    applied.type = button.dataset.size;
    filterForm.elements.type.value = applied.type;
    page = 1;
    render();
  });
});

filterForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = {};
  for (const [name, value] of new FormData(filterForm)) {
    values[name] = value;
  }
  const max = filterForm.elements.max;
  max.setCustomValidity("");
  if (values.min && values.max && Number(values.min) > Number(values.max)) {
    max.setCustomValidity("Maximum price must be at least the minimum price.");
  }
  if (!filterForm.reportValidity()) return;
  applied = values;
  page = 1;
  render();
});
filterForm.addEventListener("input", () =>
  filterForm.elements.max.setCustomValidity(""),
);
function clearFilters() {
  window.KicksNearby?.clear(false);
  filterForm.reset();
  filterForm.elements.max.setCustomValidity("");
  applied = {};
  search.value = "";
  page = 1;
  render();
}
document
  .querySelectorAll("[data-clear]")
  .forEach((button) => button.addEventListener("click", clearFilters));
search.addEventListener("input", () => {
  page = 1;
  render();
});
document.querySelector("#searchForm").addEventListener("submit", (event) => {
  event.preventDefault();
  page = 1;
  render();
  document
    .querySelector("#results")
    .scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
});
sort.addEventListener("change", () => {
  page = 1;
  render();
});
pagination.addEventListener("click", (event) => {
  const button = event.target.closest("[data-page]");
  if (!button || button.disabled) return;
  page = Number(button.dataset.page);
  render();
  document
    .querySelector("#results")
    .scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
});
const toggle = document.querySelector("#filterToggle");
toggle.addEventListener("click", () => {
  const open = toggle.getAttribute("aria-expanded") !== "true";
  toggle.setAttribute("aria-expanded", String(open));
  document.querySelector("#filterPanel").classList.toggle("is-open", open);
});
render();

window.addEventListener("kicks-nearby-change", () => { page = 1; render(); });

fetch('/api/field-cities',{cache:'no-store'}).then(r=>r.json()).then(cities=>{const select=document.getElementById('location');for(const city of cities)if(![...select.options].some(o=>o.value===city))select.add(new Option(city,city));}).catch(()=>{});
