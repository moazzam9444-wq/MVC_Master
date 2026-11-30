/* Load real images only as their reserved frames approach the viewport. */
(() => {
 const images=new Set();
 const load=image=>{image.src=image.dataset.homeSrc;image.removeAttribute('data-home-src');};
 const observer='IntersectionObserver'in window?new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);load(e.target);}},{rootMargin:'200px',threshold:.01}):null;
 function observe(nodes){for(const image of nodes){images.add(image);if(observer)observer.observe(image);else load(image);}}
 window.KicksHomeImages={observe};observe(document.querySelectorAll('.kx-home img[data-home-src]'));
 addEventListener('pagehide',()=>observer?.disconnect());
 addEventListener('pageshow',event=>{if(event.persisted)observe([...images].filter(image=>image.hasAttribute('data-home-src')));});
})();
