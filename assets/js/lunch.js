'use strict';

let lunchJob=null,lunchLast='',lunchLastName='';
const lunchMotionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');

function lunchPicker(){
  return `<section class="lunch-pick card" data-state="idle" aria-labelledby="lunch-title">
    <div class="lunch-header">
      <div class="lunch-heading">
        <span class="lunch-symbol">${bi('shuffle')}</span>
        <div class="lunch-heading-copy"><h3 id="lunch-title">Neviete, čo si dať na obed?</h3><p>Vyberieme vám jedlo z aktuálnej ponuky.</p></div>
      </div>
      ${btn('Vybrať mi obed','random-lunch','lunch-trigger','aria-controls="lunch-result"')}
    </div>
    <div id="lunch-result" class="lunch-result" hidden></div>
    <p id="lunch-status" class="visually-hidden" role="status" aria-live="polite" aria-atomic="true"></p>
  </section>`;
}

function lunchChoices(){
  const term=normalize(query.trim()),limit=maxPrice?Number(maxPrice):Infinity;
  return filtered().flatMap(r=>{
    const venueMatches=!term||normalize([r.name,r.city,r.category,r.description].join(' ')).includes(term);
    return (menusFor(r.id,day)?.items||[]).filter(m=>{
      const price=Number(String(m.price).replace(',','.'));
      return m.type==='Hlavné jedlo'&&!m.sold&&Number.isFinite(price)&&price>=0&&price<=limit&&(venueMatches||normalize(m.name).includes(term));
    }).map(m=>({r,m,key:JSON.stringify([day,r.id,m.name,m.price])}));
  });
}

function cancelLunchPick(){
  if(!lunchJob)return;
  clearTimeout(lunchJob.timer);
  lunchJob=null;
}

function lunchButton(button,label,icon){
  button.innerHTML=bi(icon)+`<span>${esc(label)}</span>`;
}

function lunchShowVisible(result){
  const rect=result.getBoundingClientRect(),panelRect=result.closest('.lunch-pick').getBoundingClientRect(),nav=document.querySelector('.mobile-bottom');
  const navHeight=nav&&getComputedStyle(nav).display!=='none'?nav.offsetHeight:0;
  if(rect.bottom>window.innerHeight-navHeight-10&&panelRect.top<window.innerHeight&&panelRect.bottom>0){
    result.scrollIntoView({block:'nearest',behavior:lunchMotionPreference.matches?'auto':'smooth'});
  }
}

function lunchDish(item,preview=false){
  const {r,m}=item;
  return `<div class="lunch-dish-inner${preview?' lunch-preview':''}">
    <span class="lunch-winner-image">${venueMedia(r,'alt="'+(preview?'':'Fotografia prevádzky')+'" width="92" height="92"')}</span>
    <div class="lunch-winner-copy">
      <h4 class="lunch-dish-name">${esc(m.name)}</h4>
      <div class="lunch-venue">${bi('geo-alt')} <span>${esc(r.name)}${r.name.includes(r.city)?'':' · '+esc(r.city)}</span></div>
      ${m.weight?`<small class="lunch-weight">${esc(m.weight)}</small>`:''}
    </div>
    <div class="lunch-price">${esc(money(m.price))}</div>
  </div>`;
}

function lunchWinner(job,winner){
  if(lunchJob!==job||!job.panel.isConnected)return;
  const {panel,button,result,status}=job,{r,m}=winner;
  lunchLast=winner.key;
  lunchLastName=normalize(m.name);
  panel.dataset.state='ready';
  result.innerHTML=`<article class="lunch-winner">
    <div class="lunch-result-top">
      <div class="lunch-winner-label">${bi('check-circle-fill')} ${day===dateISO()?'Dnešný výber':'Výber na '+esc(fmt(day))}</div>
    </div>
    ${lunchDish(winner)}
    <div class="lunch-winner-footer">
      ${href('Pozrieť menu →','restaurant/'+r.id,'btn outline lunch-menu-link')}
    </div>
  </article>`;
  result.hidden=false;
  result.removeAttribute('aria-busy');
  button.disabled=false;
  lunchButton(button,'Vybrať znova','arrow-repeat');
  status.textContent=`Vybrané jedlo: ${m.name}, ${money(m.price)}, ${r.name}.`;
  lunchJob=null;
  lunchShowVisible(result);
}

function startLunchPick(button){
  const panel=button.closest('.lunch-pick');
  if(!panel||button.disabled||lunchJob)return;
  const result=panel.querySelector('#lunch-result'),status=panel.querySelector('#lunch-status'),choices=lunchChoices();
  if(!choices.length){
    panel.dataset.state='empty';
    result.hidden=false;
    result.innerHTML=`<div class="lunch-empty">${bi('info-circle')}<span>Podľa aktuálneho výberu nie je dostupné žiadne hlavné jedlo. Skúste upraviť filtre alebo dátum.</span></div>`;
    status.textContent='Nenašlo sa dostupné hlavné jedlo.';
    lunchShowVisible(result);
    return;
  }
  const distinct=choices.filter(v=>normalize(v.m.name)!==lunchLastName),eligible=choices.filter(v=>v.key!==lunchLast),pool=distinct.length?distinct:eligible.length?eligible:choices;
  const winner=pool[Math.floor(Math.random()*pool.length)],reduced=lunchMotionPreference.matches;
  const steps=reduced?[750,850]:choices.length===1?[1500]:[210,230,260,300,370,460,540];
  const duration=steps.reduce((a,b)=>a+b,0);
  const job={panel,button,result,status,timer:null};
  lunchJob=job;
  panel.dataset.state='rolling';
  button.disabled=true;
  lunchButton(button,'Vyberáme…','hourglass-split');
  status.textContent='Vyberáme náhodné jedlo.';
  result.setAttribute('aria-busy','true');
  result.hidden=false;
  result.innerHTML=`<div class="lunch-roulette" aria-hidden="true">
    <div class="lunch-result-top">
      <div class="lunch-roll-caption"><span class="lunch-loading-dot"></span> Vyberáme z aktuálnej ponuky</div>
    </div>
    <div class="lunch-roll-window"></div>
    <div class="lunch-winner-footer lunch-roll-footer"><div class="progress lunch-progress"><div class="progress-bar"></div></div></div>
  </div>`;
  const windowEl=result.querySelector('.lunch-roll-window');
  result.querySelector('.lunch-progress').style.setProperty('--roll-time',duration+'ms');
  let step=0,lastPreview='';
  function tick(){
    if(lunchJob!==job||!panel.isConnected)return;
    if(step>=steps.length){lunchWinner(job,winner);return}
    const alternatives=choices.filter(v=>v.key!==lastPreview),nextPool=alternatives.length?alternatives:choices;
    const item=nextPool[Math.floor(Math.random()*nextPool.length)];
    lastPreview=item.key;
    windowEl.innerHTML=lunchDish(item,true);
    job.timer=setTimeout(tick,steps[step++]);
  }
  tick();
  lunchShowVisible(result);
}
