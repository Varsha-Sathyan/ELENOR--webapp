function railTarget(current,max,step,direction){if(max<=0)return 0;if(direction>0)return current>=max-2?0:Math.min(max,current+step);return current<=2?max:Math.max(0,current-step);}
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const hero=document.querySelector('.elenor-hero');
if(hero){
 const slides=[...hero.querySelectorAll('[data-hero-slide]')],dots=[...hero.querySelectorAll('[data-hero-dot]')],pause=hero.querySelector('[data-hero-pause]');let current=0,paused=reducedMotion.matches;
 function show(index){current=(index+slides.length)%slides.length;slides.forEach((slide,i)=>{slide.classList.toggle('is-active',i===current);slide.setAttribute('aria-hidden',String(i!==current));slide.inert=i!==current;});dots.forEach((dot,i)=>{dot.classList.toggle('is-active',i===current);dot.setAttribute('aria-pressed',String(i===current));});}
 function pauseLabel(){pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-label',paused?'Play moving banners':'Pause moving banners');}pauseLabel();
 hero.querySelector('[data-hero-prev]').onclick=()=>show(current-1);hero.querySelector('[data-hero-next]').onclick=()=>show(current+1);dots.forEach((dot,i)=>dot.onclick=()=>show(i));pause.onclick=()=>{paused=!paused;pauseLabel();};
 setInterval(()=>{if(!paused&&!document.hidden&&!hero.matches(':hover')&&!hero.contains(document.activeElement))show(current+1);},6500);
}
const rail=document.querySelector('[data-product-rail]');
if(rail){
 let paused=reducedMotion.matches;const section=rail.closest('section'),pause=section.querySelector('[data-rail-pause]');
 function move(direction){const max=rail.scrollWidth-rail.clientWidth;if(max<=0)return;const step=(rail.querySelector('.product-card')?.offsetWidth||296)+24;rail.scrollTo({left:railTarget(rail.scrollLeft,max,step,direction),behavior:reducedMotion.matches?'instant':'smooth'});}
 section.querySelector('[data-rail-next]').onclick=()=>move(1);section.querySelector('[data-rail-prev]').onclick=()=>move(-1);pause.onclick=()=>{paused=!paused;pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-label',paused?'Play moving products':'Pause moving products');};
 if(paused){pause.textContent='▶';pause.setAttribute('aria-label','Play moving products');}
 setInterval(()=>{if(!paused&&!document.hidden&&!section.matches(':hover')&&!section.contains(document.activeElement))move(1);},4500);
}
