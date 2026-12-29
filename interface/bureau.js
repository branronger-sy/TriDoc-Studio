'use strict';
const $=s=>document.querySelector(s);
const html=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 file:'M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6 M9 17h5',
 pie:'M3 20h18 M6 16v-6 M12 16V4 M18 16v-9',
 clock:'M3 12a9 9 0 1 0 3-6L3 9 M3 4v5h5 M12 7v5l3 2',
 upload:'M12 16V3 M6 9l6-6 6 6 M4 15v5h16v-5',
 download:'M12 3v13 M6 10l6 6 6-6 M4 16v5h16v-5',
 folder:'M2 6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
 check:'M4 12l5 5L20 6',close:'M5 5l14 14M19 5L5 19',
 zoom:'M5 12h14 M12 5v14',minus:'M5 12h14',
 checked:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M7 12l3.5 3.5L17 9',
 list:'M8 6h13 M8 12h13 M8 18h13 M3 6h.5 M3 12h.5 M3 18h.5',
 down:'M5 9l7 7 7-7',
 external:'M14 4h6v6 M20 4L9 15 M10 5H4v15h15v-6',
 lines:'M4 5h16 M4 10h12 M4 15h16 M4 20h8',
 review:'M9 3h6v4H9z M9 5H5v16h14V5h-4 M8 14l3 3 5-6',
};
function icon(k,n=17){return `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`}
const btn=(id,label,sym)=>`<button type="button" class="ico" data-a="${id}" aria-label="${label}" title="${label}">${icon(sym,16)}</button>`;
const names={nom:'Nom complet',code_massar:'Code Massar',filiere:'Filière',annee_universitaire:'Année universitaire',categorie:'Catégorie'};
const attente='à vérifier';
const pretty=t=>t===attente?'À vérifier':t;
const lotTitles={perso:'Mes documents',demo:'Démonstration',essai:'Cas limites'};
function lastLot(){try{return localStorage.getItem('tridoc.lot')||'demo'}catch{return 'demo'}}
let s,lot=lastLot(), id='',view='desk',filter='tous',term='',textMode=false,zoom=100,exp=false,dirty=false,visible=[],listOpen=false;
if(!Object.hasOwn(lotTitles,lot)) lot='demo';
const cur=()=>s.docs.find(f=>f.id===id);
function toast(t){const el=$('#toast'); el.textContent=t;el.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.hidden=true,4200)}
async function api(url,data){
  const r=await fetch('/api/'+url,data?{method:'POST',headers:{'Content-Type':'application/json','X-TriDoc':'1'},body:JSON.stringify(data)}:{});
  const x=await r.json();if(!r.ok)throw Error(x.erreur||'Opération impossible');return x
}
function safe(){if(!dirty)return true;if(!confirm('Quitter cette fiche sans enregistrer les modifications ?'))return false;dirty=false;render();return true}
function reset(){zoom=100;exp=false;textMode=false;dirty=false}
function ordre(f){return f.verifie?5:f.lignes.length?(f.decision.prediction_initiale===attente?0:1):f.decision.prediction_initiale===attente?2:(f.manquants.length||f.doute)?3:4}
function ordered(){return [...s.docs].sort((a,b)=>ordre(a)-ordre(b)||a.id.localeCompare(b.id))}
async function load(selection){
 const key=lot;const result=await api('lot?lot='+lot);if(key!==lot)return;
 s=result;try{localStorage.setItem('tridoc.lot',lot)}catch{}
 id=selection&&s.docs.some(f=>f.id===selection)?selection:ordered()[0]?.id||'';
 listOpen=false;reset();render()
}
function render(){
 $('#lot').value=lot;
 $('#nav').innerHTML=[['desk','review','Vérification'],['stats','pie','Mesures'],['log','clock','Journal']].map(([key,sym,title])=>
  `<button class="tab" ${view===key?'aria-current="page"':''} data-a="tab:${key}">${icon(sym,18)}${title}</button>`).join('');
 $('#app').innerHTML=view==='log'?logPage():view==='stats'?stats():s.docs.length?desktop():empty();
 if(view!=='desk'||!s.docs.length)return;
 const search=$('#search');
 search.value=term;
 search.oninput=()=>{
  term=search.value;
  queue();
  if(!dirty&&visible.length&&!visible.some(f=>f.id===id)){
   const pos=search.selectionStart;
   reset();id=visible[0].id;render();
   $('#search').focus();$('#search').setSelectionRange(pos,pos)
  }
 };
 queue();
 $('#controls').oninput=()=>{
  const form=$('#controls');
  dirty=changed();
  $('#chooseCat').hidden=form.elements.categorie.value!==attente;
  $('#motif').hidden=$('#correction').hidden=!dirty;
  form.elements.motif.required=dirty;
  form.elements.motif.disabled=!dirty;
  $('#err').textContent=''
 };
 $('#controls').onsubmit=e=>{e.preventDefault();save('verifier')};
}
function empty(){
 return `<section class="empty"><div class="art">${icon('folder',42)}</div>
 <h1>Mes documents</h1><p>Déposez vos fichiers ici ou importez un texte. Vos documents restent sur cet ordinateur.</p>
 <button class="btn primary" data-a="import">${icon('upload')} Importer des documents</button><small>TXT, PDF, JPG ou PNG · 8 Mo par fichier</small></section>`
}
function cause(f){
 if(f.verifie)return 'Vérifié';
 if(!f.texte_brut.trim())return 'Document vide';
 if(f.decision.motif==='égalité')return 'Égalité';
 if(f.doute)return 'Code à relire';
 if(f.lignes.length)return 'Pièce citée';
 if(f.decision.prediction_initiale===attente)return 'Score faible';
 if(f.manquants.length)return 'Champ absent';
 return ''
}
function queue(){
 const norm=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const q=norm(term.trim());
 visible=ordered().filter(f=>(filter==='tous'||(filter==='priorite'?f.prioritaire&&!f.verifie:f.verifie)) &&
  norm([f.id,f.nom_fichier,f.actuel.nom,f.actuel.code_massar,f.actuel.categorie,f.provenance].join(' ')).includes(q));
 let prev=-1;
 $('#qlist').innerHTML=visible.map(f=>{
  const rank=ordre(f),g=rank<4?0:rank-3;
  const group=g!==prev&&filter==='tous'?`<div class="group">${['Prioritaires','Autres documents','Déjà vérifiés'][g]}</div>`:'';
  prev=g;
  const why=cause(f);
  const name=f.actuel.nom||f.nom_fichier||'Sans nom';
  return group+`<button class="item" ${f.id===id?'aria-current="true"':''} data-a="open:${f.id}">
   ${icon(f.verifie?'checked':'file',20)}
   <span class="summary"><span class="row"><b class="crop" title="${html(name)}">${html(name)}</b><span class="mono">${f.id}</span></span>
   <span class="subline crop">${html(pretty(f.actuel.categorie))}${why?`<span class="separator">·</span><span class="${f.verifie?'success':'attention'}">${why}</span>`:''}</span></span>
  </button>`
 }).join('');
 revealSelection();
 $('#deskBody').hidden=$('#panelRight').hidden=!visible.length;
 $('#noMatch').hidden=Boolean(visible.length);
 $('#noMatch h3').textContent=filter==='verifies'&&!q?'Aucun document vérifié':'Aucun résultat';
 $('#listToggle').innerHTML=icon('list',18)+'Documents <span>'+visible.length+'</span>'+icon('down',15);
 if(!visible.length)setList(true);
}
function revealSelection(){
 const item=$('#qlist [aria-current]'),box=$('#qlist');
 if(!item||!box.clientHeight)return;
 const offset=item.getBoundingClientRect().top-box.getBoundingClientRect().top;
 if(offset<0||offset+item.offsetHeight>box.clientHeight)box.scrollTop+=offset-40;
}
function setList(open){
 listOpen=open;
 $('#listToggle').setAttribute('aria-expanded',String(open));
 if(open)revealSelection()
}
function desktop(){
 const f=cur(),n=s.docs.length,k=s.docs.filter(d=>d.verifie).length;
 const priorites=s.docs.filter(d=>d.prioritaire&&!d.verifie).length;
 return `<div class="desk">
 <button id="listToggle" data-a="list" aria-expanded="${listOpen}" aria-controls="documents"></button>
 <aside class="queue" id="documents" aria-label="Documents">
  <div class="qhead"><h2>Documents <span>${n}</span></h2>
   <div class="search">${icon('search',18)}<input id="search" type="search" aria-label="Rechercher un document" placeholder="Nom, code ou identifiant"></div>
   <div class="filters">${[['tous','Tous'],['priorite','Priorités ('+priorites+')'],['verifies','Vérifiés']].map(([k,t])=>`<button aria-pressed="${filter===k}" data-a="filter:${k}">${t}</button>`).join('')}</div>
  </div>
  <div id="qlist" class="qlist"></div>
  <div id="noMatch" class="nores" hidden><h3></h3><button data-a="clear" class="link">Tout afficher</button></div>
  <div class="progress"><div class="row"><span>${k} / ${n} vérifié${k===1?'':'s'}</span><b>${Math.round(100*k/n)} %</b></div>
   <div class="track"><i style="width:${100*k/n}%"></i></div></div>
 </aside>
 <section id="deskBody" aria-label="Aperçu du document">${viewer(f)}</section>
 <aside id="panelRight" class="side" aria-label="Vérification">${side(f)}</aside></div>`
}
function highlighted(line,f){
 const terms=Object.values(f.decision.indices).flat().sort((a,b)=>b.length-a.length);
 const safeWords = terms.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
 if(!safeWords.length)return html(line);
 const re=new RegExp('('+safeWords.join('|')+')','gi');
 return line.split(re).map((p,i)=>i%2?'<mark>'+html(p)+'</mark>':html(p)).join('')
}
function viewer(f){
 const url=`/api/original?lot=${lot}&id=${f.id}`;
 const txt=textMode||f.ext==='.txt';
 const original=f.ext==='.pdf'?`<iframe title="Document PDF" src="${url}"></iframe>`:`<img class="${zoom>100?'zoom':''}" style="--size:${zoom}%" alt="Scan ${f.id}" src="${url}">`;
 const brut=txt?f.texte_brut.split(/\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/).map((line,i)=>`<span class="${exp&&f.lignes.includes(i)?'excluded':''}">${highlighted(line,f)}</span>`).join('\n'):'';
 return `<div class="toolbar">
  <div class="tools pager">${btn('prev','Document précédent','left')}<h2>${f.id}</h2>${btn('next','Document suivant','right')}</div>
  ${f.ext!=='.txt'?`<div class="segment"><button data-a="image" aria-pressed="${!txt}">Original</button><button data-a="text" aria-pressed="${txt}">Texte</button></div>`:''}
  <div class="tools zoomTools">${txt||f.ext!=='.pdf'?btn('moins','Réduire','minus')+`<button data-a="fit" title="Ajuster à la fenêtre" aria-label="Ajuster à la fenêtre">${zoom} %</button>`+btn('plus','Agrandir','zoom'):''}
   <a target="_blank" class="ico" title="Ouvrir le fichier" aria-label="Ouvrir le fichier" href="${url}" rel="noopener">${icon('external',17)}</a>
  </div>
 </div>
 <div class="sheet">${txt?`<div class="paper" style="font-size:${15*zoom/100}px">${f.texte_brut.trim()?brut:'Document vide'}</div>`:original}</div>
 <div class="row vfoot"><span class="crop">${html(f.nom_fichier||f.provenance)} · ${html(f.date_reception.split('-').reverse().join('/'))}</span><span>${html(f.source)}</span></div>
 ${contextePanel(f)}`
}
function contextePanel(f){
 const lines=f.texte_brut.split(/\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/);
 const alerts=f.alertes.length?`<p class="advice">${html(f.alertes.join(' · '))}</p>`:'';
 if(!f.lignes.length)return alerts;
 return `<section class="context">
  <div class="row wrap"><h3 class="flex">${icon('lines',17)} Lecture en contexte</h3>
   <button class="toggle" role="switch" aria-checked="${exp}" data-a="exp">Simuler sans ${f.lignes.length===1?'cette ligne':'ces lignes'}<i></i></button>
  </div>
  <p class="evidence">${f.lignes.map(i=>highlighted(lines[i],f)).join('<br>')}</p>
  ${exp?`<p class="result">Simulation · ${html(pretty(f.decision.prediction_initiale))} → <b>${html(pretty(f.simulation.prediction_initiale))}</b>. La fiche reste inchangée.</p>`:''}
  ${alerts}
 </section>`
}
function bars(scores,max,cls=''){
 return Object.entries(scores).map(([k,n])=>`<div class="score ${cls}"><span>${html(pretty(k))}</span><div class="track ${n>0&&n===Math.max(...Object.values(scores))?'selbar':''}"><i style="width:${100*n/(max||1)}%"></i></div><b>${n}${cls?'':' pt'+(n===1?'':'s')}</b></div>`).join('')
}
function analysis(f){
 const d=exp?f.simulation:f.decision;
 const max=Math.max(...Object.values(s.regles.categories).map(o=>Object.values(o).reduce((a,b)=>a+b,0)));
 const tags=Object.entries(d.indices).flatMap(([k,v])=>v.map(t=>`${t} (+${s.regles.categories[k][t]})`));
 return `<div class="row"><h3>${exp?'Simulation':'Classement initial'}</h3>
  <span class="badge ${d.prediction_initiale===attente?'warn':''}">${html(pretty(d.prediction_initiale))}</span></div>
  ${bars(d.scores,max)}
  <details><summary>Voir les critères ${icon('down',15)}</summary>
   <p>${html(d.motif)} · seuil de ${s.regles.seuil} points</p>
   <p>${html(tags.join(' · ')||'Aucun indice')}</p>
  </details>`
}
function side(f){
 const disabled=f.verifie?'disabled':'',list=Object.keys(s.regles.categories);
 const fields=Object.keys(names).filter(k=>k!=='categorie').map(k=>
  `<label>${names[k]}<input name="${k}" class="${(!f.actuel[k] || (k==='code_massar'&&f.doute))?'missing':''}" value="${html(f.actuel[k])}" placeholder="Introuvable" ${disabled}></label>`).join('');
 return `<form id="controls">
  <div class="formBody">
   <div class="row"><h2>Vérification</h2><button type="button" data-a="history" class="link">${icon('clock',16)}Historique</button></div>
   <div class="formgrid">${fields}</div>
   ${f.doute?'<p class="advice">Vérifiez le code sur le scan. Les exemples comportent une lettre et neuf chiffres. Attention aux O et aux 0.</p>':''}
   <label>Catégorie retenue<select name="categorie" ${disabled}>${[attente,...list].map(k=>`<option value="${html(k)}" ${f.actuel.categorie===k?'selected':''}>${html(pretty(k))}</option>`).join('')}</select></label>
   <p id="chooseCat" class="footnote" ${f.actuel.categorie===attente?'':'hidden'}>Choisissez une catégorie pour valider la fiche.</p>
   <label id="motif" hidden>Motif de la correction<input name="motif" maxlength="300" placeholder="Ex. Titre de la convocation" disabled></label>
  </div>
  <section id="analysis">${analysis(f)}</section>
  <div class="submit">
   <div class="msg" id="err" role="alert"></div>
   ${f.verifie?`<p class="flex success">${icon('checked')} Document vérifié</p><button type="button" data-a="rouvrir" class="btn">Rouvrir la vérification</button>`:
   `<button class="btn primary" type="submit">${icon('check',19)} Marquer comme vérifié</button>
   <div id="correction" hidden><button class="btn" data-a="sauver" type="button">Enregistrer la correction</button>
    <p class="footnote">La correction seule laisse la fiche ouverte.</p></div>`}
  </div>
 </form>`
}
function changed(){const d=Object.fromEntries(new FormData($('#controls')));return Object.keys(cur().actuel).some(k=>(cur().actuel[k]||'')!==(d[k]||'').trim())}
function metrics(b){
 const labels={couverture:'Couverture',exactitude:'Exactitude des classés',part_correcte:'Part correcte sur le lot'};
 return Object.entries(b.indicateurs).map(([k,x])=>`<div class="panel stat"><span class="muted">${labels[k]}</span><b>${x==null?'—':x.toFixed(1).replace('.',',')+' %'}</b><small>${k==='couverture'?b.classes:b.justes} / ${k==='exactitude'?b.classes:b.total} documents</small></div>`).join('')
}
function stats(){
 const b=s.bilan,t=s.experience;
 const cats=[...Object.keys(b.matrice),attente];
 const counts=Object.fromEntries(cats.map(c=>[c,s.docs.filter(f=>f.decision.prediction_initiale===c).length]));
 const verified=s.docs.filter(f=>f.verifie);
 const confirmed=Object.fromEntries(cats.filter(c=>c!==attente).map(c=>[c,verified.filter(f=>f.actuel.categorie===c).length]));
 const different=s.docs.filter(f=>f.decision.prediction_initiale!==f.simulation.prediction_initiale);
 return `<div class="inner"><div class="row"><div><h1>Mesures du classement</h1><p class="muted">${lotTitles[lot]} · décisions initiales, avant vérification</p></div>
 </div>
 ${b.total?`<div class="stats">${metrics(b)}</div>`:`<p class="panel box" style="margin-bottom:14px">Sans étiquettes de référence, l’exactitude est inconnue. Les vérifications humaines restent séparées du calcul.</p>`}
 <div class="charts"><article class="panel box"><h2>Répartition initiale</h2><small>Nombre de documents · ${s.docs.length} au total</small>
 ${bars(counts,s.docs.length,'count')}</article><article class="panel box">${b.total?`<h2>Matrice de confusion</h2><small>Nombre de documents · lignes de référence, colonnes prédites</small>
 <table class="matrix"><thead><tr><th>Référence</th>${cats.map(c=>'<th>'+html(pretty(c))+'</th>').join('')}</tr></thead><tbody>${Object.entries(b.matrice).map(([k,ligne])=>`<tr><th>${html(k)}</th>${Object.entries(ligne).map(([c,n])=>`<td class="${k===c?'hit':n?'miss':''}">${n}</td>`).join('')}</tr>`).join('')}</tbody></table>
 <small>${b.total} références retenues · ${b.anomalies.length} hors calcul</small>`:`<h2>Classement après vérification</h2>
 <small>Nombre de documents vérifiés · ${verified.length} sur ${s.docs.length}</small>
 ${bars(confirmed,s.docs.length,'count')}<p class="muted topspace">Les dossiers ouverts sont exclus de cette répartition.</p>`}</article></div>
 <div class="focusbox topspace"><h3 class="flex">${icon('lines')} Que change la lecture en contexte ?</h3>
 <p>Le test ignore les lignes qui commencent par une demande de pièce. Le seuil et les poids restent identiques. Cette simulation ne modifie aucune décision.</p>
 ${b.total?`<table class="matrix"><thead><tr><th>Méthode</th><th>Justes</th><th>Erreurs</th><th>À vérifier*</th><th>Exactitude</th></tr></thead><tbody>${[b,t].map((o,i)=>`<tr><th>${i?'Sans les demandes de pièces':'Texte complet'}</th><td>${o.justes}</td><td>${o.erreurs.length}</td><td>${o.total-o.classes}</td><td class="hit">${o.indicateurs.exactitude==null?'—':o.indicateurs.exactitude.toFixed(1).replace('.',',')+' %'}</td></tr>`).join('')}</tbody></table><p>* Sur les documents avec référence. Résultats propres à ce lot, sans garantie sur de nouveaux documents.</p>`:''}
 <div class="flex wrap topspace">${different.map(f=>`<button class="btn" data-a="jump:${f.id}">${f.id} · ${pretty(f.decision.prediction_initiale)} → ${pretty(f.simulation.prediction_initiale)}</button>`).join('')||'Aucune décision modifiée.'}</div></div>
 <section class="panel box topspace"><h2>Suivi de la revue</h2><p class="muted">${s.docs.filter(f=>!f.verifie).length} en attente de validation humaine · ${b.attentes.length} classés initialement « à vérifier » · ${b.total?b.erreurs.length+' erreur(s) de catégorie sur les références connues.':'erreurs non mesurables sans référence.'}</p>
 <div class="flex wrap topspace">${b.erreurs.map(x=>`<button class="btn" data-a="jump:${x}">${x} · attendu ${html(b.references[x])}</button>`).join('')}</div></section></div>`
}
function historyMarkup(rows){
 return [...rows].reverse().map(a=>`<div class="event"><button class="link" data-a="jump:${a.id}">${html(a.id)}</button><div><b>${html(a.type)}</b> · ${html(a.motif)}${a.changements.map(c=>`<p>${html(names[c.champ]||c.champ)} · ${html(c.avant||'—')} → <b>${html(c.apres||'—')}</b></p>`).join('')}</div><time>${html(new Date(a.date).toLocaleString('fr-FR'))}</time></div>`).join('')||'<p class="nores">Aucune action enregistrée.</p>'
}
function logPage(){return `<div class="inner"><div class="row"><div><h1>Journal des actions</h1><p class="muted">${lotTitles[lot]} · historique conservé sur cet ordinateur</p></div></div>
 <div class="panel box">${historyMarkup(s.actions)}</div>${s.rejets.length?`<div class="panel box topspace"><h2>Imports rejetés</h2>${[...s.rejets].reverse().map(r=>`<p>${html(r.fichier)} · ${html(r.motif)}</p>`).join('')}</div>`:''}</div>`}
function modal(title,body){
 const m=$('#modal');m.innerHTML=`<div class="row"><h2 id="modalTitle">${title}</h2>${btn('close','Fermer','close')}</div>`+body;
 if(!m.open)m.showModal()
}
function exportsModal(){
 const ops=[['fiches','Toutes les fiches','Décisions initiales, valeurs actuelles et état de vérification'],['ouverts','Vérifications restantes','Fiches non vérifiées par un humain'],['attentes','À vérifier initialement','Égalités, scores faibles ou documents vides'],['erreurs','Erreurs de classement','Écarts avec une référence connue'],['journal','Historique','Corrections, vérifications et réouvertures'],['rejets','Rejets','Imports refusés et motifs']];
 modal('Exporter en CSV',`<p class="muted">Lot actif · ${lotTitles[lot]}</p>`+ops.map(([k,t,d])=>`<a class="export" href="/api/export?lot=${lot}&choix=${k}" download><div>${t}<small>${d}</small></div>${icon('download')}</a>`).join(''))
}
let files=[],paste=false,working=false,previewUrl='',dragDepth=0;
function clearPreview(){if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=''}}
function renderPreview(){
 const box=$('#importPreview');if(!box)return;
 clearPreview();
 if(files.length===1&&/\.(png|jpe?g)$/i.test(files[0].name)){
  previewUrl=URL.createObjectURL(files[0]);
  box.innerHTML=`<img src="${previewUrl}" alt="Aperçu du document sélectionné"><span>${html(files[0].name)} · ${(files[0].size/1024).toFixed(0)} Ko</span>`;
  box.hidden=false
 }else{box.innerHTML='';box.hidden=true}
}
function imageFromClipboard(dt){
 const out=[];
 for(const item of (dt?.items||[])){
  if(item.kind==='file'&&/^image\/(png|jpeg)$/i.test(item.type)){
   const blob=item.getAsFile();if(!blob)continue;
   const ext=item.type==='image/jpeg'?'.jpg':'.png';
   const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
   out.push(new File([blob],blob.name&&/\.(png|jpe?g)$/i.test(blob.name)?blob.name:`capture-${stamp}${ext}`,{type:item.type}))
  }
 }
 if(!out.length){
  for(const f of (dt?.files||[])){if(/\.(png|jpe?g|pdf|txt)$/i.test(f.name))out.push(f)}
 }
 return out
}
function selectFiles(list){
 files=Array.from(list);paste=false;
 if(!$('#dropTitle'))return;
 $('#dropTitle').textContent=files.length===1?files[0].name:(files.length?files.length+' fichiers sélectionnés':'Choisir, déposer ou coller un fichier (Ctrl+V)');
 $('#fallback').hidden=files.length>1||/\.txt$/i.test(files[0]?.name||'');
 $('#fail').textContent='';
 renderPreview()
}
function importModal(list=[],typed=false){
 if(!s||working||!safe())return;
 paste=typed;files=[];dirty=false;clearPreview();
 modal('Importer des documents',`<p class="muted">Destination · <b>Mes documents</b>. Fichiers conservés localement.</p>
 <div class="segment"><button data-a="files" class="${paste?'':'sel'}">Fichiers</button><button data-a="paste" class="${paste?'sel':''}">Coller du texte</button></div>
 <form class="forms" id="formImport">
 ${paste?`<label>Texte de la transcription<textarea rows="8" name="raw" placeholder="Nom et prénom, filière, contenu du document…"></textarea></label><button class="link" data-a="sample" type="button">Insérer un exemple fictif</button>`:
 `<input type="file" hidden multiple accept=".txt,.png,.jpg,.jpeg,.pdf" id="upload">
 <button id="drop" class="drop" type="button" data-a="choose">${icon('upload',29)}<b id="dropTitle">Choisir, déposer ou coller un fichier (Ctrl+V)</b><small>TXT, PDF, PNG ou JPG · 8 Mo · Glisser-déposer ou coller une image</small></button>
 <div id="importPreview" class="import-preview" hidden></div>
 <p class="muted small">${s.langue?'Tesseract détecté · '+html(s.langue):'OCR absent · joindre une transcription pour les scans.'} ${s.pdf?'Texte PDF disponible.':'Lecture de texte PDF indisponible.'}</p>
 <label id="fallback">Transcription facultative · prioritaire pour un seul scan ou PDF<textarea rows="3" name="secours" placeholder="Collez le texte si le document est difficile à lire."></textarea></label>`}
 <div class="formgrid"><label>Provenance<input name="provenance" maxlength="100" required value="Import local"></label><label>Date de réception<input type="date" name="date" required value="${s.jour}"></label></div>
 <div class="msg" role="alert" id="fail"></div><button class="btn primary" id="send" type="submit">${icon('upload')} Importer et analyser</button></form>`);
 if(!typed){selectFiles(list);$('#upload').onchange=e=>selectFiles(e.target.files)}
 $('#formImport').onsubmit=ingest
}
function as64(file){return new Promise((ok,ko)=>{let r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=()=>ko(Error('Lecture impossible'));r.readAsDataURL(file)})}
async function ingest(e){
 e.preventDefault();if(working)return;
 const a=Object.fromEntries(new FormData(e.target));
 let batch=paste?[new File([a.raw],'Transcription.txt',{type:'text/plain'})]:[...files];
 if(!batch.length){$('#fail').textContent='Sélectionnez au moins un fichier.';return}
 const done=[],failed=[];
 working=true;$('#formImport').querySelectorAll('button,input,textarea').forEach(x=>x.disabled=true);
 for(const f of batch){
  $('#send').textContent='Analyse · '+(1+done.length+failed.length)+' / '+batch.length;
  try{
   if(f.size>8388608)throw Error('Plus de 8 Mo');
   const payload={nom:f.name,provenance:a.provenance,date:a.date,secours:batch.length===1?(a.secours||''):'',contenu:await as64(f)};
   const r=await api('import',payload); done.push(r.id)
  }catch(err){failed.push(f.name+' · '+err.message)}
 }
 working=false;
 if(!done.length){if(lot==='perso'){s=await api('lot?lot=perso');render()}$('#formImport').querySelectorAll('button,input,textarea').forEach(x=>x.disabled=false);$('#send').textContent='Importer et analyser';$('#fail').textContent=failed.join(' / ');return}
 $('#modal').close();lot='perso';filter='tous';view='desk';term='';await load(done[0]);
 if(failed.length)modal('Import partiel','<p>'+done.length+' document(s) ajouté(s).</p>'+failed.map(x=>'<p>'+html(x)+'</p>').join(''));
 else toast(done.length+' document(s) ajouté(s) dans Mes documents')
}
async function save(action){
 if(working)return;
 const valeurs=Object.fromEntries(new FormData($('#controls')));let motif=valeurs.motif||'';delete valeurs.motif;
 if(action==='rouvrir'&&!confirm('Rouvrir ce document ? Les actions précédentes resteront visibles.'))return;
 if(action==='verifier'&&Object.keys(names).some(k=>k!=='categorie'&&!valeurs[k]?.trim())&&!confirm('Des champs restent absents. Confirmer tout de même la catégorie et les données visibles ?'))return;
 working=true;
 try{await api('action',{lot,id,version:cur().version,action,valeurs,motif});
  dirty=false;filter='tous';term='';await load(id);toast(action==='verifier'?'Document vérifié · historique enregistré':action==='sauver'?'Correction enregistrée · vérification en attente':'Fiche rouverte')
 }catch(err){$('#err').textContent=err.message}finally{working=false}
}
function navigate(newid,keepList=false){
 if(!safe())return;
 const scroll=$('#qlist')?.scrollTop||0;
 listOpen=keepList;reset();id=newid;view='desk';render();
 $('#qlist').scrollTop=scroll;
 revealSelection();
 window.scrollTo(0,0)
}
function updateReader(updateScores=false){
 const focused=document.activeElement.dataset.a;
 $('#deskBody').innerHTML=viewer(cur());
 if(updateScores){
  const open=$('#analysis details').open;
  $('#analysis').innerHTML=analysis(cur());
  $('#analysis details').open=open
 }
 if(focused)$('#deskBody [data-a="'+focused+'"]')?.focus({preventScroll:true})
}
async function command(a){
 if(working)return;
 const [doit,v]=a.split(':');
 switch(doit){
 case 'list':if(visible.length)setList(!listOpen);else $('#search').focus();break;
 case 'tab':if(safe()){listOpen=false;view=v;reset();render()}break;
 case 'open':navigate(v);break;
 case 'jump':if(safe()){$('#modal').close();filter='tous';term='';navigate(v);window.scrollTo(0,0)}break;
 case 'clear':case 'filter':
  if(!safe())return;
  filter=v||'tous';term='';reset();render();
  if(visible.length&&!visible.some(f=>f.id===id))navigate(visible[0].id,listOpen);
  break;
 case 'prev':case 'next':if(visible.length){const k=visible.findIndex(d=>d.id===id);navigate(visible[(k+(a==='prev'?-1:1)+visible.length)%visible.length].id)}break;
 case 'fit':zoom=100;updateReader();break;
 case 'plus':case 'moins':zoom=Math.max(60,Math.min(240,zoom+(a==='plus'?20:-20)));updateReader();break;
 case 'image':case 'text':textMode=a==='text';zoom=100;updateReader();break;
 case 'exp':exp=!exp;textMode=exp;zoom=100;updateReader(true);break;
 case 'history':modal('Historique · '+id,historyMarkup(s.actions.filter(f=>f.id===id)));break;
 case 'rouvrir':case 'sauver':if($('#controls').reportValidity())await save(a);break;
 case 'close':$('#modal').close();break;
 case 'import':case 'files':importModal();break;
 case 'paste':importModal([],true);break;
 case 'sample':$('#formImport').elements.raw.value="CONVOCATION\nNom et prénom : Yasmine Exemple\nCode Massar : M000000101\nFilière : GLSID\nAnnée universitaire : 2026-2027\nPièce à fournir : attestation de scolarité";break;
 case 'choose':$('#upload').click();break
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)command(b.dataset.a).catch(e=>toast(e.message))});
function clearDrag(){dragDepth=0;document.body.classList.remove('dragging');$('.drop,.empty')?.classList.remove('drag')}
function acceptIncomingFiles(list,toastMsg){
 if(!list.length||working)return;
 if($('#modal').open&&!paste&&$('#dropTitle')){selectFiles(list)}else{importModal(list,false)}
 if(toastMsg)toast(toastMsg)
}
document.addEventListener('dragenter',e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();dragDepth++;document.body.classList.add('dragging');$('.drop,.empty')?.classList.add('drag')}});
document.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy'}});
document.addEventListener('dragleave',e=>{if(!dragDepth)return;dragDepth=Math.max(0,dragDepth-1);if(!dragDepth)clearDrag()});
document.addEventListener('drop',e=>{const dropped=e.dataTransfer?.files;clearDrag();if(dropped?.length){e.preventDefault();acceptIncomingFiles(dropped)}});
document.addEventListener('paste',e=>{
 if(working||!s)return;
 const picked=imageFromClipboard(e.clipboardData);
 if(!picked.length)return;
 e.preventDefault();
 acceptIncomingFiles(picked,picked.length===1?'Image collée depuis le presse-papiers':'Images collées depuis le presse-papiers')
});
$('#modal').addEventListener('close',clearPreview);
$('#modal').oncancel=e=>{if(working)e.preventDefault()};
$('#lot').onchange=async e=>{if(working||!safe()){e.target.value=lot;return}lot=e.target.value;term='';view='desk';filter='tous';await load()};
$('#folder').innerHTML=icon('folder',19);
$('#importer').innerHTML=icon('upload',17)+'<span>Importer</span>';$('#importer').onclick=()=>importModal();
$('#exporter').innerHTML=icon('download',17)+'<span>Exporter</span>';$('#exporter').onclick=()=>{if(s)exportsModal()};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
load().catch(e=>{$('#app').textContent='Impossible d’ouvrir le lot. '+e.message});
