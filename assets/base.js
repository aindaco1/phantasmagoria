'use strict';
const viewer=document.querySelector('#viewer');
const stage=viewer.querySelector('.screen');
const heading=viewer.querySelector('h2');
const original=viewer.querySelector('.direct');
const sequence=viewer.querySelector('.sequence');
let photos=[],cursor=0;
function frame(anchor) {
  heading.textContent=anchor.dataset.title;
  original.href=anchor.href;
  sequence.hidden=!photos.length;
  if (anchor.hasAttribute('data-reel')) {
    const reel=document.createElement('video');
    reel.controls=true;reel.playsInline=true;reel.src=anchor.href;reel.autoplay=true;
    reel.setAttribute('aria-label',heading.textContent);stage.replaceChildren(reel);
  } else if (anchor.hasAttribute('data-video')) {
    const url=new URL(anchor.href);
    const [id,hash]=url.pathname.slice(1).split('/');
    const player=document.createElement('iframe');
    player.title=heading.textContent;
    player.allow='autoplay; fullscreen; picture-in-picture';
    player.referrerPolicy='strict-origin-when-cross-origin';
    if(url.hostname==='vimeo.com') player.src='https://player.vimeo.com/video/'+id+'?autoplay=1&dnt=1'+(hash?'&h='+hash:'');
    else player.src='https://www.youtube-nocookie.com/embed/'+url.searchParams.get('v')+'?autoplay=1';
    stage.replaceChildren(player);
  } else {
    const img=new Image();
    img.src=anchor.href;
    img.alt=anchor.querySelector('img')?.alt||heading.textContent;
    stage.replaceChildren(img);
  }
  if (!viewer.open) viewer.showModal();
}
document.addEventListener('click',event=>{
  if(event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const a=event.target.closest('a[data-photo],a[data-video],a[data-reel]');
  if (!a||!viewer.showModal)return;
  event.preventDefault();
  const gallery=a.closest('[data-gallery]');
  photos=gallery?[...gallery.querySelectorAll('a[data-photo]')]:[];
  cursor=photos.indexOf(a);
  frame(a);
});
function advance(step){
  if(!photos.length)return;
  cursor=(cursor+step+photos.length)%photos.length;
  frame(photos[cursor]);
}
viewer.addEventListener('close',()=>{stage.querySelector('video')?.pause();stage.replaceChildren();photos=[]});
viewer.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')advance(e.key==='ArrowRight'?1:-1);
});
viewer.addEventListener('click',e=>{
  if(e.target.closest('[data-move]'))advance(Number(e.target.closest('button').dataset.move));
});
for (const dialog of document.querySelectorAll('dialog')){
  for(const button of dialog.querySelectorAll('[data-dismiss]'))button.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
  });
}

// Native scrolling and zoom remain available. Ignore pinches and diagonal pans.
function onSwipe(node,advance){
  let origin;
  node.addEventListener('touchstart',e=>{origin=e.touches.length===1?e.touches[0]:null},{passive:true});
  node.addEventListener('touchcancel',()=>{origin=null});
  node.addEventListener('touchend',e=>{
    if(!origin)return;
    const end=e.changedTouches[0], dx=end.clientX-origin.clientX, dy=end.clientY-origin.clientY;
    origin=null;
    if(Math.abs(dx)>55 && Math.abs(dx)>2*Math.abs(dy))advance(dx<0?1:-1);
  },{passive:true});
}
onSwipe(stage,advance);
