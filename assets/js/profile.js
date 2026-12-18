'use strict';

const venuePhotos=new Map(),venuePhotoDrafts=new WeakMap();
const venuePhotoLabels={interior:'Interiér',pasta:'Talianska kuchyňa',sushi:'Ázijská kuchyňa',burger:'Burger',soup:'Polievka',fish:'Ryby',stew:'Domáca kuchyňa',hero:'Grilované jedlá',coffee:'Káva',cake:'Dezerty'};

function venueHasPhoto(r){return Boolean(r.photoId)||r.image!=='none'}
function venueMedia(r,attrs='',placeholderClass=''){
  return venueHasPhoto(r)?`<img src="${esc(img(r))}" ${attrs}>`:`<span class="venue-media-empty ${placeholderClass}" aria-hidden="true">${bi('shop')}</span>`;
}

function venueImage(r){
  const fallback=r.image==='none'?'':`assets/images/${images.includes(r.image)?r.image:'interior'}.webp`;
  if(!r.photoId||!/^[a-f0-9]{32}$/.test(r.photoId))return fallback;
  if(server)return 'photo.php?id='+encodeURIComponent(r.id)+'&v='+encodeURIComponent(r.photoId);
  return venuePhotos.get(r.photoId)||fallback;
}

function venuePhotoDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('gvm-venue-photos',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('photos');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(Error('Úložisko fotografií nie je dostupné.'));
  });
}
async function venuePhotoStorage(mode,key,value){
  const database=await venuePhotoDB();
  try{return await new Promise((resolve,reject)=>{
    const tx=database.transaction('photos',mode==='get'?'readonly':'readwrite'),store=tx.objectStore('photos');
    const req=mode==='get'?store.get(key):mode==='put'?store.put(value,key):store.delete(key);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=tx.onerror=()=>reject(Error('Fotografiu sa nepodarilo uložiť.'));
  })}finally{database.close()}
}
async function loadVenuePhotos(){
  try{
    await Promise.all(db.restaurants.filter(r=>r.photoId&&/^[a-f0-9]{32}$/.test(r.photoId)).map(async r=>{
      const blob=await venuePhotoStorage('get',r.photoId);
      if(blob instanceof Blob)venuePhotos.set(r.photoId,URL.createObjectURL(blob));
    }));
  }catch{}
}
function venuePhotoId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
}
function venuePhotoData(blob){
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Fotografiu sa nepodarilo načítať.'));reader.readAsDataURL(blob)});
}
async function prepareVenuePhoto(file){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Vyberte JPG, PNG alebo WebP do 8 MB.');
  const url=URL.createObjectURL(file),image=new Image();
  try{
    image.src=url;
    await image.decode();
    if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>32000000)throw Error('Fotografia má príliš veľké rozmery.');
    const ratio=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)throw Error('Fotografiu sa nepodarilo spracovať.');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Fotografiu sa nepodarilo spracovať.')),'image/jpeg',.84));
  }catch(e){throw Error(e.message==='Fotografia má príliš veľké rozmery.'?e.message:'Fotografiu sa nepodarilo načítať. Vyberte platný JPG, PNG alebo WebP.')}
  finally{URL.revokeObjectURL(url)}
}
function validVenueCoords(lat,lng){
  if(lat==null||lng==null||String(lat).trim()===''||String(lng).trim()==='')return null;
  const a=Number(lat),b=Number(lng);
  return Number.isFinite(a)&&Number.isFinite(b)&&a>=-85&&a<=85&&b>=-180&&b<=180?[a,b]:null;
}
function venueAddress(r){return [r.address,r.city].filter(Boolean).join(', ')}
function venueMapQuery(r){
  const coords=validVenueCoords(r.latitude,r.longitude);
  return coords?coords.join(','):([r.address==='Centrum mesta'?'':r.address,r.city,'Slovensko'].filter(Boolean).join(', '));
}
function venueMapsLink(r){return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(venueMapQuery(r))}
function venueMapEmbed(r){
  const coords=validVenueCoords(r.latitude,r.longitude);
  if(coords){
    const [lat,lng]=coords,d=.006;
    const box=[Math.max(-180,lng-d),Math.max(-85,lat-d),Math.min(180,lng+d),Math.min(85,lat+d)].join(',');
    return 'https://www.openstreetmap.org/export/embed.html?bbox='+encodeURIComponent(box)+'&layer=mapnik&marker='+encodeURIComponent(lat+','+lng);
  }
  return 'https://maps.google.com/maps?q='+encodeURIComponent(venueMapQuery(r))+'&z='+(r.address==='Centrum mesta'?13:16)+'&output=embed';
}
function venueWebsite(value){
  if(!value)return '';
  try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}
}
function venueMap(r){
  return `<section class="venue-card panel card venue-map-card"><h2>${bi('geo-alt')} Kde nás nájdete</h2><p class="venue-map-address">${esc(venueAddress(r))}</p>
    <div class="venue-map" data-venue-map>
      <div class="venue-map-placeholder">
        <span class="venue-map-pin">${bi('geo-alt-fill')}</span>
        <div><strong>${esc(r.city)}</strong><small>${r.address==='Centrum mesta'&&!validVenueCoords(r.latitude,r.longitude)?'Poloha v meste':'Poloha prevádzky'}</small></div>
        <small class="venue-map-provider">${validVenueCoords(r.latitude,r.longitude)?'OpenStreetMap':'Google Maps'}</small>
        ${btn('Zobraziť mapu','venue-map','outline small','data-id="'+esc(r.id)+'"')}
      </div>
    </div>
    ${r.address==='Centrum mesta'&&!validVenueCoords(r.latitude,r.longitude)?'<p class="venue-map-note">Presná adresa prevádzky nie je uvedená.</p>':''}
    <a class="venue-directions" href="${esc(venueMapsLink(r))}" target="_blank" rel="noopener noreferrer">${bi('sign-turn-right')} Otvoriť v Mapách ${bi('arrow-up-right')}</a>
  </section>`;
}
function showVenueMap(button){
  const r=R(button.dataset.id),host=button.closest('[data-venue-map]');
  if(!r||r.status!=='active'||!host)return;
  const frame=document.createElement('iframe');
  frame.title='Mapa: '+r.name;
  frame.src=venueMapEmbed(r);
  frame.referrerPolicy='no-referrer';
  frame.loading='lazy';
  frame.setAttribute('allowfullscreen','');
  host.replaceChildren(frame);
}
function venueInfo(r){
  const website=venueWebsite(r.website),phone=String(r.phone||'').replace(/[^+\d]/g,'');
  return `<section class="venue-card panel card venue-info"><h2>O podniku</h2>${r.description?`<p class="venue-description">${esc(r.description)}</p>`:''}
    <dl class="venue-info-list">
      <div><dt>${bi('geo-alt')} Adresa</dt><dd>${esc(venueAddress(r))}</dd></div>
      ${r.openingHours?`<div><dt>${bi('clock')} Otváracie hodiny</dt><dd class="venue-hours">${esc(r.openingHours)}</dd></div>`:''}
      ${r.hours?`<div><dt>${bi('clock-history')} Podávanie menu</dt><dd>${esc(r.hours)}</dd></div>`:''}
      ${phone?`<div><dt>${bi('telephone')} Telefón</dt><dd><a href="tel:${esc(phone)}">${esc(r.phone)}</a></dd></div>`:''}
      ${r.email?`<div><dt>${bi('envelope')} E-mail</dt><dd><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></dd></div>`:''}
      ${website?`<div><dt>${bi('globe2')} Webová stránka</dt><dd><a href="${esc(website)}" target="_blank" rel="noopener noreferrer">${esc(new URL(website).hostname)} ${bi('arrow-up-right')}</a></dd></div>`:''}
    </dl>
  </section>`;
}
function venueDetail(id){
  const r=R(id);
  if(!r||r.status!=='active')return `<div class="wrap container-fluid section">${blank('Prevádzka nie je verejne dostupná.')}${href('Späť na podniky','restaurants')}</div>`;
  const m=menusFor(id,day),phone=String(r.phone||'').replace(/[^+\d]/g,'');
  const groups=m?['Polievka','Hlavné jedlo','Dezert','Nápoj','Ostatné'].map((type,i)=>{
    const items=m.items.filter(item=>item.type===type);
    return items.length?`<section class="venue-menu-group"><h3>${['Polievky','Hlavné jedlá','Dezerty','Nápoje','Ostatné'][i]}</h3>${items.map(dish).join('')}</section>`:'';
  }).join(''):'';
  return `<div class="venue-page wrap container-fluid">
    <nav class="venue-breadcrumb" aria-label="Navigácia">${href('Domov','home','')} ${bi('chevron-right')} ${href('Gastroprevádzky','restaurants','')} ${bi('chevron-right')} <span>${esc(r.name)}</span></nav>
    <div class="detail-hero venue-header card${venueHasPhoto(r)?'':' venue-without-photo'}">
      ${venueHasPhoto(r)?`<div class="venue-photo">${venueMedia(r,'alt="Fotografia prevádzky ' +esc(r.name)+'" width="360" height="210"')}</div>`:''}
      <div class="venue-intro">
        <p class="venue-category">${esc(r.category)} <span>·</span> ${esc(r.city)}</p>
        <h1>${esc(r.name)}</h1>
        <a class="venue-address-link" href="${esc(venueMapsLink(r))}" target="_blank" rel="noopener noreferrer">${bi('geo-alt')} ${esc(venueAddress(r))}</a>
        <div class="venue-actions">
          ${phone?`<a class="btn btn-primary" href="tel:${esc(phone)}">${bi('telephone')} Zavolať</a>`:''}
          ${btn('Zdieľať profil','share','outline')}${favoriteButton(r.id)}
        </div>
      </div>
    </div>
    <div class="venue-content">
      <section class="venue-card panel card venue-menu"><div class="venue-menu-head"><div><h2>Denné menu</h2><p>${esc(fmt(day))}${r.hours?' · '+esc(r.hours):''}</p></div></div>
        ${dateStrip()}${m&&groups?groups:blank('Na vybraný deň nie je menu.')}
      </section>
      <aside class="venue-sidebar">${venueInfo(r)}${venueMap(r)}</aside>
    </div>
  </div>`;
}
function venueProfileForm(r){
  return `<form id="profile-form" data-id="${esc(r.id)}" class="venue-edit-form">
    <section class="panel card venue-edit-card venue-photo-panel"><div class="venue-photo-heading"><div><h2>Fotografia prevádzky</h2><p class="muted">Zobrazuje sa na profile a kartách prevádzky.</p></div></div>
      <input type="hidden" name="removePhoto" value="0">
      <input type="hidden" name="image" value="${esc(r.image||'interior')}">
      <div class="venue-photo-edit" data-photo-mode="saved">
        <div class="venue-photo-preview">
          <img id="venue-photo-preview" ${venueHasPhoto(r)?'src="'+esc(img(r))+'"':'hidden'} alt="Náhľad fotografie prevádzky">
          <div class="venue-photo-empty" id="venue-photo-empty" ${venueHasPhoto(r)?'hidden':''}>${bi('image')}<span>Bez fotografie</span></div>
        </div>
        <div class="venue-photo-controls">
          <span class="venue-photo-state" id="venue-photo-state">${r.photoId?'Vlastná fotografia':r.image==='none'?'Bez fotografie':'Ilustračná fotografia'}</span>
          <div class="venue-photo-buttons">
            <input class="visually-hidden" type="file" id="venue-photo-input" name="photo" accept="image/jpeg,image/png,image/webp">
            <label for="venue-photo-input" class="btn btn-primary" id="venue-photo-pick">${bi('image')} <span>${venueHasPhoto(r)?'Zmeniť fotografiu':'Nahrať fotografiu'}</span></label>
            ${btn(bi('trash')+' Odstrániť','venue-photo-remove','danger','id="venue-photo-remove"'+(venueHasPhoto(r)?'':' hidden'))}
          </div>
          <p class="muted small">JPG, PNG alebo WebP · do 8 MB</p>
          <p id="venue-photo-filename" class="venue-file-name"></p>
          <p id="venue-photo-feedback" class="venue-photo-feedback" role="status"></p>
          <div class="venue-photo-pending-actions"><button type="submit" class="btn btn-primary small" id="venue-photo-save" hidden>${bi('check-lg')} Uložiť zmeny</button>${btn(bi('arrow-counterclockwise')+' Vrátiť pôvodnú fotografiu','venue-photo-undo','outline small','id="venue-photo-undo" hidden')}</div>
          <details class="venue-stock-details"><summary>${bi('images')} Použiť ilustračnú fotografiu ${bi('chevron-down')}</summary><label class="field"><span class="form-label">Vyberte fotografiu</span><select id="venue-stock-image" class="form-select"><option value="">Vybrať z ponuky</option>${images.filter(v=>v!=='none').map(v=>`<option value="${v}">${esc(venuePhotoLabels[v])}</option>`).join('')}</select></label></details>
        </div>
      </div>
    </section>
    <section class="panel card venue-edit-card"><h2>Údaje prevádzky</h2><div class="form-grid row row-cols-1 row-cols-md-2 g-3">
      ${field('Názov','name',r.name,'text','required maxlength="100"')}${select('Mesto','city',db.cities,r.city)}${select('Kategória','category',db.categories,r.category)}${field('Adresa','address',r.address,'text','required maxlength="180"')}${field('Telefón','phone',r.phone,'tel','maxlength="40"')}${field('Kontaktný e-mail','email',r.email,'email','maxlength="160"')}${field('Webová stránka','website',r.website||'','url','maxlength="250" placeholder="https://"')}${field('Čas podávania menu','hours',r.hours,'text','maxlength="80"')}${area('O prevádzke','description',r.description)}
      <label class="field wide"><span class="form-label">Otváracie hodiny</span><textarea class="form-control" name="openingHours" maxlength="500" rows="3" placeholder="Po – Pi: 10:00 – 22:00&#10;So – Ne: 11:00 – 22:00">${esc(r.openingHours||'')}</textarea></label>
    </div></section>
    <section class="panel card venue-edit-card"><h2>Poloha na mape</h2><p class="muted">Mapa použije adresu. Pre presný bod môžete vložiť zemepisné súradnice z mapy.</p><div class="form-grid row row-cols-1 row-cols-md-2 g-3">
      ${field('Zemepisná šírka','latitude',r.latitude??'','number','step="any" min="-85" max="85" placeholder="48.19"')}${field('Zemepisná dĺžka','longitude',r.longitude??'','number','step="any" min="-180" max="180" placeholder="17.73"')}
    </div><a class="text-link venue-map-editor-link" href="${esc(venueMapsLink(r))}" target="_blank" rel="noopener noreferrer">Nájsť polohu na mape ${bi('arrow-up-right')}</a></section>
    <button class="btn btn-primary" type="submit">${bi('check-lg')} Uložiť zmeny</button>
  </form>`;
}
function updateVenuePhotoUI(form,mode,url,filename='',message=''){
  const image=form.querySelector('#venue-photo-preview'),empty=form.querySelector('#venue-photo-empty'),panel=form.querySelector('.venue-photo-edit'),pick=form.querySelector('#venue-photo-pick'),hasPhoto=!!url;
  panel.dataset.photoMode=mode;
  image.hidden=!hasPhoto;empty.hidden=hasPhoto;
  if(hasPhoto)image.src=url;else image.removeAttribute('src');
  pick.querySelector('span').textContent=hasPhoto?'Zmeniť fotografiu':'Nahrať fotografiu';
  form.querySelector('#venue-photo-remove').hidden=!hasPhoto;
  form.querySelector('#venue-photo-undo').hidden=mode==='saved';
  form.querySelector('#venue-photo-save').hidden=mode==='saved';
  form.querySelector('#venue-photo-filename').textContent=filename;
  form.querySelector('#venue-photo-feedback').textContent=message;
  const r=R(form.dataset.id);
  form.querySelector('#venue-photo-state').textContent=mode==='draft'?'Nová fotografia':mode==='removed'?'Bez fotografie':mode==='stock'?'Ilustračná fotografia':r.photoId?'Vlastná fotografia':venueHasPhoto(r)?'Ilustračná fotografia':'Bez fotografie';
}
function resetVenuePhotoUI(form){
  const r=R(form.dataset.id);venuePhotoDrafts.delete(form);
  form.elements.image.value=r.image||'interior';
  form.elements.removePhoto.value='0';
  form.querySelector('#venue-stock-image').value='';
  form.querySelector('#venue-photo-input').value='';
  updateVenuePhotoUI(form,'saved',venueHasPhoto(r)?img(r):'');
}
function changeVenuePhotoAction(button,action){
  const form=button.closest('#profile-form');
  if(!form||!allowed(form.dataset.id))throw Error('Prístup zamietnutý.');
  if(action==='venue-photo-undo'){resetVenuePhotoUI(form);return}
  venuePhotoDrafts.delete(form);form.elements.image.value='none';
  form.elements.removePhoto.value=R(form.dataset.id).photoId?'1':'0';
  form.querySelector('#venue-photo-input').value='';form.querySelector('#venue-stock-image').value='';
  updateVenuePhotoUI(form,'removed','','','Fotografia bude odstránená po uložení zmien.');
}
function onVenueStockChange(select){
  const form=select.closest('#profile-form'),value=select.value;
  if(!form||!allowed(form.dataset.id)||!images.includes(value)||value==='none')return;
  venuePhotoDrafts.delete(form);
  form.elements.image.value=value;
  form.elements.removePhoto.value=R(form.dataset.id).photoId?'1':'0';
  form.querySelector('#venue-photo-input').value='';
  updateVenuePhotoUI(form,'stock','assets/images/'+value+'.webp','','Fotografia je pripravená na uloženie.');
}
async function onVenuePhotoChange(input){
  const form=input.closest('form'),file=input.files[0],feedback=form.querySelector('#venue-photo-feedback'),submits=form.querySelectorAll('[type=submit]');
  if(!file)return;
  feedback.textContent='Spracováva sa fotografia…';submits.forEach(button=>button.disabled=true);
  try{
    const blob=await prepareVenuePhoto(file),data=await venuePhotoData(blob);
    if(!form.isConnected)return;
    venuePhotoDrafts.set(form,blob);
    form.elements.removePhoto.value='0';
    form.querySelector('#venue-stock-image').value='';
    updateVenuePhotoUI(form,'draft',data,file.name,'Fotografia je pripravená na uloženie.');
  }catch(err){feedback.textContent=err.message}
  finally{input.value='';submits.forEach(button=>button.disabled=false)}
}
function venueProfileValues(form,p){
  delete p.photo;
  const lat=String(p.latitude||'').trim(),lng=String(p.longitude||'').trim();
  if((lat||lng)&&!validVenueCoords(lat,lng))throw Error('Doplňte platnú zemepisnú šírku aj dĺžku.');
  if(p.website&&!venueWebsite(p.website))throw Error('Zadajte platnú webovú adresu s http:// alebo https://.');
  p.latitude=lat;p.longitude=lng;
  p.removePhoto=form.elements.removePhoto?.value==='1';
  return p;
}
async function saveVenueProfile(form,p){
  const id=form.dataset.id;
  if(!allowed(id))throw Error('Prístup zamietnutý.');
  p=venueProfileValues(form,p);
  const blob=venuePhotoDrafts.get(form),remove=p.removePhoto,old=R(id).photoId;
  delete p.removePhoto;
  if(server){
    if(blob||remove){
      const fd=new FormData();fd.append('id',id);fd.append('removePhoto',remove?'1':'0');
      Object.entries(p).forEach(([key,value])=>fd.append(key,String(value)));
      if(blob&&!remove)fd.append('photo',blob,'photo.jpg');
      const res=await fetch('photo.php',{method:'POST',headers:{'X-CSRF-Token':csrf},body:fd,credentials:'same-origin'});
      let j;try{j=await res.json()}catch{throw Error('Server nevrátil platnú odpoveď.')}
      if(!res.ok||!j.ok)throw Error(j.error||'Fotografiu sa nepodarilo uložiť.');
      db=j.state;session=j.session;csrf=j.csrf;importAvailable=j.importAvailable;
    }else await api('profile',{id,...p});
  }else{
    const r=R(id),previous={...r},previousLogs=db.logs.slice();
    let key='';
    if(blob&&!remove){key=venuePhotoId();await venuePhotoStorage('put',key,blob)}
    try{
      Object.assign(r,p);
      if(key)r.photoId=key;
      if(remove)delete r.photoId;
      log('Úprava profilu: '+p.name);
      localStorage.setItem(KEY,JSON.stringify(db));
    }catch{
      for(const field of Object.keys(r))delete r[field];Object.assign(r,previous);db.logs=previousLogs;
      if(key)await venuePhotoStorage('delete',key).catch(()=>{});
      throw Error('Zmeny sa nepodarilo uložiť.');
    }
    if(key)venuePhotos.set(key,URL.createObjectURL(blob));
    if((key||remove)&&old){if(venuePhotos.has(old))URL.revokeObjectURL(venuePhotos.get(old));venuePhotos.delete(old);await venuePhotoStorage('delete',old).catch(()=>{})}
  }
  render();
  tell('Profil bol uložený.');
}
