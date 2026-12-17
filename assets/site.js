'use strict';
const choices=[...document.querySelectorAll('[data-choice]')];
function selectFilm(choice,remember=true) {
  if(remember && location.protocol!=='file:'){
    const url=new URL(location.href);
    url.searchParams.set('film',choice.dataset.choice);
    history.replaceState(history.state,'',url);
  }
  for(const a of choices){
    const active=a===choice;
    a.setAttribute('aria-pressed',String(active));
    if(active)a.setAttribute('aria-current','true');
    else a.removeAttribute('aria-current');
    document.getElementById(a.getAttribute('aria-controls')).hidden=!active;
    document.querySelector('[data-edition="'+a.dataset.choice+'"]').hidden=!active;
  }
}
for (const [i,a] of choices.entries()){
  a.setAttribute('role','button');
  a.setAttribute('aria-pressed',String(a.hasAttribute('aria-current')));
  a.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    selectFilm(a);
  });
  a.addEventListener('keydown',e=>{
    if(e.key===' '){e.preventDefault();selectFilm(a);return}
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const next=choices[(i+choices.length+(e.key==='ArrowRight'?1:-1))%choices.length];
    selectFilm(next);next.focus();
  });
}
if(choices.length){
  const selected=new URLSearchParams(location.search).get('film');
  const initial=choices.find(a=>a.dataset.choice===selected);
  if(initial)selectFilm(initial,false);
  onSwipe(document.querySelector('.features'),step=>{
    const index=choices.findIndex(a=>a.hasAttribute('aria-current'));
    selectFilm(choices[(index+step+choices.length)%choices.length]);
  });
}
for(const f of document.querySelectorAll('.message'))f.addEventListener('submit',e=>{
  e.preventDefault();
  const out=f.querySelector('output');
  out.hidden=false;
  out.textContent=f.dataset.kind==='signup'?'Email format accepted. You have not been subscribed.':
    'Unsent · '+f.dataset.topic+'\n'+[...new FormData(f).values()].filter(Boolean).join('\n');
});
