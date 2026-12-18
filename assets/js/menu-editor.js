'use strict';

let menuImportURL='',menuImportPhase='',menuImportMessage='',menuOpenDays=new Set([0]),menuTextDraft='',menuTextOpen=false;
function resetMenuImport(){
  if(menuImportURL)URL.revokeObjectURL(menuImportURL);
  menuImportURL='';menuImportPhase='';menuImportMessage='';originalFile=null;importPreview='';
}
function resetMenuEditor(){
  resetMenuImport();menuOpenDays=new Set([0]);menuTextDraft='';menuTextOpen=false;
}
function menuImportAllowed(){return server&&importAvailable&&db.settings.importEnabled}
function menuFileSize(size){return size>=1024*1024?(size/(1024*1024)).toLocaleString('sk-SK',{maximumFractionDigits:1})+' MB':Math.max(1,Math.round(size/1024))+' kB'}
function menuImportChoice(id,icon,title,description,accept,extra=''){
  return `<div class="menu-import-option"><input class="visually-hidden" type="file" id="${id}" accept="${accept}" ${extra}><label class="menu-import-choice" for="${id}"><span class="menu-import-icon">${bi(icon)}</span><span class="menu-import-choice-copy"><strong>${title}</strong><small>${description}</small></span>${bi('chevron-right','menu-import-arrow')}</label></div>`;
}
function menuFilePreview(){
  if(!originalFile)return '';
  const isImage=originalFile.type.startsWith('image/');
  const icon=menuImportPhase==='success'?'check-circle-fill':menuImportPhase==='error'?'exclamation-circle':menuImportPhase==='processing'?'hourglass-split':'file-earmark-check';
  const label=menuImportPhase==='success'?'Menu spracované':menuImportPhase==='processing'?'Rozpoznávame text…':menuImportPhase==='error'?'Spracovanie sa nepodarilo':'Súbor pripravený';
  return `<div class="menu-import-file" data-state="${menuImportPhase}">
    <div class="menu-file-thumb">${isImage&&menuImportURL?`<img src="${esc(menuImportURL)}" alt="Náhľad nahratého menu">`:bi('file-earmark-pdf')}</div>
    <div class="menu-file-info"><strong>${esc(originalFile.name)}</strong><small>${esc(menuFileSize(originalFile.size))} · ${isImage?'Fotografia':'PDF'}</small><div class="menu-file-state" role="status">${bi(icon)} ${label}</div>${menuImportMessage?`<p>${esc(menuImportMessage)}</p>`:''}</div>
    <div class="menu-file-actions"><label for="upload" class="btn outline btn-outline-primary small">${bi('arrow-repeat')} Zmeniť</label>${btn(bi('trash')+' Odstrániť','menu-file-remove','danger small')}${menuImportPhase==='error'&&menuImportAllowed()?btn(bi('arrow-clockwise')+' Skúsiť znova','menu-file-retry','outline small'):''}</div>
  </div>`;
}
function menuImportPanel(){
  return `<section class="panel card menu-import-panel">
    <div class="menu-section-heading"><div><h2>Import menu</h2><p>Odfotografujte jedálny lístok alebo nahrajte súbor.</p></div></div>
    <div class="menu-import-choices">
      ${menuImportChoice('camera','camera','Odfotiť menu','Použiť fotoaparát','image/jpeg,image/png,image/webp','capture="environment"')}
      ${menuImportChoice('upload','cloud-arrow-up','Nahrať súbor','JPG, PNG, WebP alebo PDF · do 8 MB','image/jpeg,image/png,image/webp,application/pdf')}
    </div>
    ${menuFilePreview()}
    ${!originalFile&&importPreview?`<p class="menu-import-message" role="status">${esc(importPreview)}</p>`:''}
    <div class="menu-import-alternatives">
      <details class="menu-text-details" ${menuTextOpen?'open':''}><summary>${bi('clipboard-text')} <span>Vložiť text z menu</span>${bi('chevron-down','menu-text-chevron')}</summary>
        <form id="text-import"><label class="field"><span class="form-label">Text jedálneho lístka</span><textarea class="form-control" rows="5" name="text" placeholder="Pondelok&#10;Kurací steak 7,90 €&#10;Utorok&#10;Bravčový rezeň 8,20 €" required>${esc(menuTextDraft)}</textarea></label><button class="btn btn-primary" type="submit">${bi('list-check')} Spracovať text</button></form>
      </details>
      ${db.settings.importEnabled?btn(bi('file-earmark-text')+' Použiť vzor menu','sample-import','menu-sample-link outline small'):''}
    </div>
    ${!menuImportAllowed()&&!originalFile?'<p class="menu-import-hint">Automatické rozpoznávanie vyžaduje aktivovaný serverový import. Menu môžete vyplniť ručne alebo vložiť text.</p>':''}
  </section>`;
}
function menuDayHeading(date,i){
  const value=new Date(date+'T12:00:00');
  return Number.isNaN(value.getTime())?'Deň '+(i+1):value.toLocaleDateString('sk-SK',{weekday:'long',day:'numeric',month:'long'});
}
function menuEditorItem(m,i,j){
  return `<div class="menu-entry">
    <div class="menu-entry-top"><span class="menu-entry-number">Jedlo ${j+1}</span><div class="menu-entry-actions"><label class="menu-sold form-check"><input class="form-check-input" type="checkbox" name="sold-${i}-${j}" ${m.sold?'checked':''}> Vypredané</label>${edit[i].items.length>1?btn(bi('trash'),'remove-item','menu-icon-button danger small',`data-i="${i}" data-j="${j}" aria-label="Odstrániť jedlo ${j+1}" title="Odstrániť jedlo"`):''}</div></div>
    <div class="menu-entry-fields">
      <div class="menu-entry-name">${field('Názov jedla',`name-${i}-${j}`,m.name,'text','required maxlength="180" placeholder="Názov jedla"')}</div>
      <div class="menu-entry-type">${select('Typ jedla',`type-${i}-${j}`,['Polievka','Hlavné jedlo','Dezert','Nápoj','Ostatné'],m.type)}</div>
      <div class="menu-entry-weight">${field('Gramáž',`weight-${i}-${j}`,m.weight,'text','maxlength="40" placeholder="350 g"')}</div>
      <div class="menu-entry-price">${field('Cena (€)',`price-${i}-${j}`,m.price,'text','required inputmode="decimal" maxlength="12" placeholder="0,00"')}</div>
      <div class="menu-entry-allergens">${field('Alergény',`allergens-${i}-${j}`,m.allergens,'text','maxlength="80" placeholder="napr. 1, 7"')}${source&&!m.allergens?'<small class="menu-allergen-note">Overte podľa originálu.</small>':''}</div>
    </div>
  </div>`;
}
function menuEditorDay(d,i){
  return `<details class="menu-day" data-day-index="${i}" ${menuOpenDays.has(i)?'open':''}>
    <summary class="menu-day-summary"><span class="menu-day-icon">${bi('calendar3')}</span><span class="menu-day-label"><strong>${esc(menuDayHeading(d.date,i))}</strong><small>${d.items.length} ${d.items.length===1?'položka':d.items.length<5?'položky':'položiek'}</small></span>${bi('chevron-down','menu-day-chevron')}</summary>
    <div class="menu-day-body"><div class="menu-day-controls"><label class="field"><span class="form-label">Dátum menu</span><input class="form-control" type="date" name="date-${i}" required value="${esc(d.date)}"></label>${edit.length>1?btn(bi('trash')+' Odstrániť deň','remove-day','danger small',`data-i="${i}"`):''}</div>
      ${d.items.map((m,j)=>menuEditorItem(m,i,j)).join('')}
      ${d.items.length<50?btn('+ Pridať jedlo','add-item','outline menu-add-item',`data-i="${i}"`):''}
    </div>
  </details>`;
}
function menuEditorForm(admin){
  if(!edit.length)newEdit(admin?(db.restaurants[0]?.id||''):session.rid);
  const items=edit.reduce((sum,d)=>sum+d.items.length,0);
  return `<div class="section-head menu-page-heading"><div><h1>Pridať alebo upraviť menu</h1><p>Denná a týždenná ponuka vašej prevádzky.</p></div></div>
    <div class="menu-editor-layout">${menuImportPanel()}
    <section class="panel card menu-items-panel"><form id="menu-form">
      <div class="menu-section-heading"><div><h2>Položky menu</h2><p>${edit.length} ${edit.length===1?'deň':edit.length<5?'dni':'dní'} · ${items} ${items===1?'jedlo':items<5?'jedlá':'jedál'}</p></div>${edit.length<14?btn('+ Pridať deň','add-day','outline small'):''}</div>
      ${admin?`<label class="field menu-restaurant-select"><span class="form-label">Prevádzka</span><select class="form-select" name="rid" id="edit-rid">${db.restaurants.map(r=>`<option value="${esc(r.id)}" ${r.id===editRid?'selected':''}>${esc(r.name)}</option>`).join('')}</select></label>`:''}
      ${source?`<div class="menu-review-note">${bi('info-circle')}<div><strong>Skontrolujte údaje pred publikovaním.</strong><p>Overte dátumy, názvy, ceny, gramáže a alergény podľa originálu.</p></div></div>`:''}
      <div class="menu-days">${edit.map(menuEditorDay).join('')}</div>
      <div class="menu-publish"><label class="checkline form-check"><input class="form-check-input" type="checkbox" name="confirm" required> Skontroloval som všetky údaje vrátane cien, dátumov a alergénov.</label><div class="menu-publish-actions">${btn('Uložiť koncept','draft-menu','outline')}<button class="btn btn-primary" type="submit">${bi('check-lg')} Publikovať menu</button></div></div>
    </form></section></div>`;
}
function captureMenuEditor(){
  const form=$('#menu-form');
  if(form)menuOpenDays=new Set([...form.querySelectorAll('.menu-day[open]')].map(el=>Number(el.dataset.dayIndex)));
  const text=$('#text-import');if(text){menuTextDraft=text.elements.text.value;menuTextOpen=!!text.closest('details').open}
}
function menuOpenFirst(){menuOpenDays=new Set([0])}
async function processMenuFile(){
  if(!originalFile)return;
  pullEdit();
  if(!menuImportAllowed()){menuImportPhase='selected';menuImportMessage='Automatické rozpoznávanie nie je aktívne. Vložte text alebo vyplňte položky nižšie.';render();return}
  menuImportPhase='processing';menuImportMessage='';render();
  const file=originalFile;
  try{
    const fd=new FormData();fd.append('file',file);
    const res=await fetch('import.php',{method:'POST',headers:{'X-CSRF-Token':csrf},body:fd,credentials:'same-origin'});
    const j=await res.json();
    if(!res.ok||!j.ok)throw Error(j.error||'Import zlyhal.');
    if(originalFile!==file)return;
    const parsed=Array.isArray(j.days)?j.days:parseText(j.text||'');
    if(!parsed.length)throw Error('Nepodarilo sa nájsť položky menu. Skúste ostrejšiu fotografiu.');
    edit=parsed;source='Automatický import '+file.name;menuOpenFirst();
    menuImportPhase='success';menuImportMessage=parsed.length+' '+(parsed.length===1?'deň':'dní')+' · '+parsed.reduce((n,d)=>n+d.items.length,0)+' položiek';
    render();tell('Skontrolujte rozpoznané údaje.');
  }catch(err){
    if(originalFile!==file)return;
    menuImportPhase='error';menuImportMessage=err.message||'Import zlyhal.';render();
  }
}
async function selectMenuFile(file){
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type)||file.size<1||file.size>8*1024*1024)throw Error('Vyberte JPG, PNG, WebP alebo PDF do 8 MB.');
  let url='';
  if(file.type.startsWith('image/')){
    url=URL.createObjectURL(file);
    try{const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>20000000)throw Error('Fotografia má príliš veľké rozmery.')}
    catch(err){URL.revokeObjectURL(url);throw Error('Fotografiu sa nepodarilo načítať alebo je príliš veľká.')}
  }
  pullEdit();resetMenuImport();originalFile=file;menuImportURL=url;
  await processMenuFile();
}
function removeMenuFile(){
  pullEdit();resetMenuImport();render();
  tell('Súbor bol odstránený. Položky menu zostali zachované.');
}
document.addEventListener('invalid',e=>{
  if(e.target.closest('#menu-form')){const day=e.target.closest('.menu-day');if(day)day.open=true}
},true);
document.addEventListener('change',e=>{
  const input=e.target;if(input.type!=='date'||!input.closest('#menu-form'))return;
  const title=input.closest('.menu-day')?.querySelector('.menu-day-label strong');
  if(title)title.textContent=menuDayHeading(input.value,Number(input.closest('.menu-day').dataset.dayIndex));
});
