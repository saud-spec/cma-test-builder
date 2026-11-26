/* CMA test page editor. Loads only with #edit in the address or when a token is saved in this browser.
   Saving commits data.json and index.html to saud-spec/cma-test-builder through the GitHub API. */
(function(){
const OWNER='saud-spec',REPO='cma-test-builder',BRANCH='main',TK='cmaGhToken';
const API='https://api.github.com/repos/'+OWNER+'/'+REPO+'/contents/';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PF=[['name','Plan name'],['price','Price'],['sqft','Sq. Ft.'],['beds','Beds'],['baths','Baths'],['half','Half baths'],['garage','Garage'],['stories','Stories'],['lot','Homesite'],['note','Note on card']];
const HF=[['address','Address'],['plan','Plan'],['price','Price'],['was','Was price'],['sqft','Sq. Ft.'],['beds','Beds'],['baths','Baths'],['half','Half baths'],['garage','Garage'],['stories','Stories'],['lot','Homesite'],['status','Status label']];
const blank=f=>Object.fromEntries(f.map(([k])=>[k,'']));
const plural=(v,one,many)=>String(v).trim()==='1'?one:many;
function specs(r){const p=[];
  if(r.beds)p.push(esc(r.beds)+' '+plural(r.beds,'Bed','Beds'));
  if(r.baths)p.push(esc(r.baths)+' '+plural(r.baths,'Bath','Baths'));
  if(r.half)p.push(esc(r.half)+' '+plural(r.half,'Half Bath','Half Baths'));
  const q=[];
  if(r.sqft)q.push(esc(r.sqft)+' Sq. Ft.');
  if(r.garage)q.push(esc(r.garage)+' Car Garage');
  if(r.stories)q.push(/^\d+(\.\d+)?$/.test(String(r.stories).trim())?esc(r.stories)+' '+plural(r.stories,'Story','Stories'):esc(r.stories));
  if(r.lot)q.push('Homesite: '+esc(r.lot));
  return [p.join(' | '),q.join(' | ')].filter(Boolean).map(t=>'<p class="specs">'+t+'</p>').join('');}
function money(v,lead){v=String(v||'').trim();if(!v)return '';return /^\$/.test(v)?(lead?lead+' ':'')+esc(v):esc(v);}
function render(s){const c=s.community;
  const plans=s.plans.map(r=>'<article class="card plan"><h3>'+esc(r.name||'Unnamed plan')+'</h3><p class="meta">'+esc(c.city)+', '+esc(c.name)+' · Single Family</p>'+specs(r)+(r.price?'<p class="price">'+money(r.price,'Starting from')+'</p>':'')+(r.note?'<p class="note">'+esc(r.note)+'</p>':'')+'</article>').join('');
  const homes=s.homes.map(r=>'<article class="card home">'+(r.status?'<span class="badge">'+esc(r.status)+'</span>':'')+'<h3>'+esc(r.address||'No address')+'</h3><p class="meta">'+(r.plan?esc(r.plan)+' Floorplan | ':'')+'Single Family</p>'+specs(r)+(r.price?'<p class="price">'+money(r.price)+(r.was?'<span class="was">'+esc(r.was)+'</span>':'')+'</p>':'')+'</article>').join('');
  return '<header class="band"><div class="wrap"><div class="brand">'+esc(c.builder)+'</div><h1>'+esc(c.name)+'</h1><p class="sub">'+esc(c.intro)+'</p><div class="facts"><span>'+esc(c.city)+'</span><span>'+s.plans.length+' plans</span><span>'+s.homes.length+' quick move-in homes</span></div></div></header>'
  +'<section class="band" id="plans"><div class="wrap"><h2>Plans</h2><p class="count">'+s.plans.length+' plans available</p>'+(plans?'<div class="grid">'+plans+'</div>':'<p class="empty">No plans are listed right now.</p>')+'</div></section>'
  +'<section class="band" id="homes"><div class="wrap"><h2>Quick Move-In Homes</h2><p class="count">'+s.homes.length+' homes available</p>'+(homes?'<div class="grid">'+homes+'</div>':'<p class="empty">No quick move-in homes right now.</p>')+'</div></section>'
  +'<footer class="band"><div class="wrap">Test page for the Pacesetter CMA reader. '+esc(c.builder)+' is fictional; prices and homes are made up.'+(s.saved?' Data last changed '+esc(s.saved)+'.':'')+'</div></footer>';}
const PRESETS={
 'Edge cases':s=>({...s,plans:[...s.plans,{name:'Elm',price:'Call for pricing',sqft:'2,640',beds:'4',baths:'3',half:'',garage:'2.5',stories:'1.5',lot:"45'",note:'Coming soon'},{name:'Fir',price:'',sqft:'',beds:'',baths:'',half:'',garage:'',stories:'',lot:'',note:'Only Quick Move-Ins Available'}],homes:[...s.homes,{address:'117 Test Lane',plan:'Elm',price:'$449,000',was:'',sqft:'2,640',beds:'4',baths:'3',half:'',garage:'2.5',stories:'',lot:"70'",status:'Sale Pending'},{address:'121 Test Lane',plan:'Birch',price:'$415,500',was:'',sqft:'2,309',beds:'3',baths:'2',half:'1',garage:'2',stories:'1',lot:"50'",status:'Model Home - Not For Sale'},{address:'125 Test Lane',plan:'',price:'From $520s',was:'',sqft:'3,100 - 3,300',beds:'4 - 5',baths:'3',half:'',garage:'',stories:'',lot:'',status:'Coming Soon'}]}),
 'Price drop':s=>({...s,homes:s.homes.map((h,i)=>i===0?{...h,was:h.price,price:'$349,990'}:h)}),
 'Remove first home':s=>({...s,homes:s.homes.slice(1)}),
 'Rename first plan':s=>({...s,plans:s.plans.map((p,i)=>i===0?{...p,name:p.name+' II'}:p),homes:s.homes.map(h=>h.plan===s.plans[0]?.name?{...h,plan:h.plan+' II'}:h)}),
 'Ready → Sold (first home)':s=>({...s,homes:s.homes.map((h,i)=>i===0?{...h,status:'Sold'}:h)})};
let saved=null,draft=null,shas={};
const tok=()=>{try{return localStorage.getItem(TK)||''}catch(e){return ''}};
const b64e=s=>btoa(unescape(encodeURIComponent(s)));
const b64d=s=>decodeURIComponent(escape(atob(s.replace(/\n/g,''))));
async function api(path,opt){const h={'Accept':'application/vnd.github+json'};const t=tok();if(t)h.Authorization='Bearer '+t;
  const r=await fetch(API+path+(opt?'':'?ref='+BRANCH+'&t='+Date.now()),{cache:'no-store',...(opt||{}),headers:{...h,...((opt&&opt.headers)||{})}});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error((j.message||('HTTP '+r.status)));return j;}
async function load(){const f=await api('data.json');shas['data.json']=f.sha;saved=JSON.parse(b64d(f.content));draft=JSON.parse(JSON.stringify(saved));
  try{const i=await api('index.html');shas['index.html']=i.sha;}catch(e){}}
function pageHTML(s){const css=($('style')||{}).textContent||'';const S='scr'+'ipt';
  return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CMA Test Builder Page</title>\n<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;600;700&family=Sofia+Sans+Condensed:wght@700;800&display=swap" rel="stylesheet">\n<style>'+css+'</style></head><body>\n<main id="listing">'+render(s)+'</main>\n<'+S+'>(function(){var t=null;try{t=localStorage.getItem("'+TK+'")}catch(e){}if(location.hash==="#edit"||t){var s=document.createElement("'+S+'");s.src="editor.js?v="+Date.now();document.body.appendChild(s);}})();</'+S+'>\n</body></html>\n';}
const CSS='#ed{border-top:3px solid var(--acc,#e23d10);background:var(--card,#fafafa)}#ed h2{margin-bottom:8px}#ed h3{margin:18px 0 6px}#ed .bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0 14px}#ed button,#ed select,#cma-open{font:600 15px "Instrument Sans",sans-serif;min-height:44px;padding:0 16px;border-radius:8px;border:1px solid var(--line,#ddd);background:var(--bg,#fff);color:var(--ink,#111);cursor:pointer}#ed button.pri,#cma-open{background:var(--acc,#e23d10);border-color:var(--acc,#e23d10);color:#fff}#cma-open{position:fixed;right:16px;bottom:16px;z-index:9;box-shadow:0 4px 14px #0003}#ed .scroll{overflow-x:auto;border:1px solid var(--line,#ddd);border-radius:8px;background:var(--bg,#fff)}#ed table{border-collapse:collapse;width:100%;font-size:14px}#ed th{text-align:left;font-weight:700;padding:8px;border-bottom:1px solid var(--line,#ddd);white-space:nowrap}#ed td{padding:4px;border-bottom:1px solid var(--line,#ddd)}#ed td input,#ed .tok input{width:100%;min-width:88px;font:16px "Instrument Sans",sans-serif;padding:8px;border:1px solid var(--line,#ddd);border-radius:6px;background:var(--bg,#fff);color:var(--ink,#111)}#ed .tok{display:flex;flex-wrap:wrap;gap:10px;align-items:center;max-width:720px}#ed .tok input{flex:1}#ed .msg{font-weight:600}#ed .warn{color:var(--acc,#e23d10)}#ed .help{font-size:14px;color:var(--mute,#555);max-width:80ch}#ed :focus-visible,#cma-open:focus-visible{outline:3px solid var(--acc,#e23d10);outline-offset:2px}@media(max-width:600px){#cma-open{left:16px;right:16px}}';
const dirty=()=>JSON.stringify(draft)!==JSON.stringify(saved);
function table(kind,fields){return '<div class="scroll"><table><thead><tr>'+fields.map(f=>'<th>'+f[1]+'</th>').join('')+'<th></th></tr></thead><tbody>'+draft[kind].map((r,i)=>'<tr>'+fields.map(([k,l])=>'<td><input aria-label="'+l+' row '+(i+1)+'" data-k="'+kind+'" data-i="'+i+'" data-f="'+k+'" value="'+esc(r[k])+'"></td>').join('')+'<td><button data-del="'+kind+'" data-i="'+i+'" aria-label="Delete row '+(i+1)+'">×</button></td></tr>').join('')+'</tbody></table></div><div class="bar"><button data-add="'+kind+'">Add '+(kind==='plans'?'plan':'home')+'</button></div>';}
function draw(msg,warn){const root=$('#cma-ed');const has=!!tok();
  if(!draft){root.innerHTML='<section class="band" id="ed"><div class="wrap"><h2>Edit test data</h2><p class="msg'+(warn?' warn':'')+'">'+esc(msg||'Loading…')+'</p></div></section>';return;}
  const c=draft.community;
  root.innerHTML='<section class="band" id="ed"><div class="wrap"><h2>Edit test data</h2>'
  +'<div class="tok">'+(has?'<span class="msg">GitHub token saved in this browser.</span><button id="forget">Forget token</button>':'<input id="tokin" type="password" autocomplete="off" placeholder="Paste your GitHub token to enable saving" aria-label="GitHub token"><button id="savetok">Save token</button>')+'</div>'
  +'<p class="help">Type values exactly as they should appear (e.g. "Call for pricing", "2.5", "1,663 - 1,675", "Ready March 2027"). Empty fields are left off the card. Save commits to GitHub; the public page updates in about 1–2 minutes, so wait a few minutes before running a reading.</p>'
  +'<div class="bar"><button class="pri" id="save"'+(has?'':' disabled')+'>Save to GitHub</button><button id="discard">Discard changes</button><select id="preset" aria-label="Apply a scenario"><option value="">Apply a scenario…</option>'+Object.keys(PRESETS).map(k=>'<option>'+esc(k)+'</option>').join('')+'</select><span class="msg'+(warn?' warn':'')+'" id="msg">'+esc(msg||(dirty()?'Unsaved changes':'No unsaved changes'))+'</span></div>'
  +'<h3>Community</h3><div class="scroll"><table><thead><tr><th>Builder</th><th>Community</th><th>City</th><th>Intro</th></tr></thead><tbody><tr>'+['builder','name','city','intro'].map(k=>'<td><input aria-label="'+k+'" data-k="community" data-f="'+k+'" value="'+esc(c[k])+'"></td>').join('')+'</tr></tbody></table></div>'
  +'<h3>Plans</h3>'+table('plans',PF)+'<h3>Quick move-in homes</h3>'+table('homes',HF)+'</div></section>';}
function preview(){$('#listing').innerHTML=render(draft);const m=$('#msg');if(m){m.textContent=dirty()?'Unsaved changes':'No unsaved changes';m.className='msg';}}
async function save(){if(!dirty()){draw('Nothing to save');return;}const b=$('#save');b.disabled=true;$('#msg').textContent='Saving to GitHub…';
  const next={...draft,saved:new Date().toISOString().slice(0,16).replace('T',' ')+' UTC'};
  try{
    const d=await api('data.json');const i=await api('index.html');
    if(d.sha!==shas['data.json']){await load();preview();draw('Someone changed the data on GitHub since you opened it. Reloaded their version; your edits were not saved.',true);return;}
    const r1=await api('data.json',{method:'PUT',body:JSON.stringify({message:'Update test data',content:b64e(JSON.stringify(next,null,1)),sha:d.sha,branch:BRANCH})});
    shas['data.json']=r1.content.sha;
    const r2=await api('index.html',{method:'PUT',body:JSON.stringify({message:'Update test page',content:b64e(pageHTML(next)),sha:i.sha,branch:BRANCH})});
    shas['index.html']=r2.content.sha;
    saved=next;draft=JSON.parse(JSON.stringify(next));preview();draw('Saved to GitHub at '+next.saved+'. The public page updates in about 1–2 minutes.');
  }catch(e){draw('Could not save: '+e.message+(/credentials|401|403|Resource not accessible/i.test(e.message)?' (check the token has Contents: Read and write on cma-test-builder)':''),true);}}
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset||!t.dataset.k||!draft)return;
  if(t.dataset.k==='community')draft.community[t.dataset.f]=t.value;else draft[t.dataset.k][+t.dataset.i][t.dataset.f]=t.value;preview();});
document.addEventListener('change',e=>{if(e.target.id!=='preset'||!e.target.value)return;const k=e.target.value;draft=PRESETS[k](JSON.parse(JSON.stringify(draft)));preview();draw('Applied "'+k+'" (not saved yet)');});
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.id==='cma-open'){t.remove();openEd();return;}
  if(!$('#ed')||!$('#ed').contains(t))return;
  if(t.id==='savetok'){const v=($('#tokin').value||'').trim();if(!v){draw('Paste a token first',true);return;}try{localStorage.setItem(TK,v)}catch(err){}draw('Token saved in this browser');return;}
  if(t.id==='forget'){try{localStorage.removeItem(TK)}catch(err){}draw('Token removed from this browser');return;}
  if(t.dataset.add){draft[t.dataset.add].push(blank(t.dataset.add==='plans'?PF:HF));preview();draw();return;}
  if(t.dataset.del){draft[t.dataset.del].splice(+t.dataset.i,1);preview();draw();return;}
  if(t.id==='discard'){draft=JSON.parse(JSON.stringify(saved));preview();draw('Changes discarded');return;}
  if(t.id==='save'){save();return;}});
async function openEd(){const root=document.createElement('div');root.id='cma-ed';document.body.appendChild(root);draw();root.scrollIntoView({behavior:'smooth'});
  try{await load();preview();draw();}catch(e){draw('Could not load the data from GitHub: '+e.message,true);}}
const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
const b=document.createElement('button');b.id='cma-open';b.textContent='Edit test data';document.body.appendChild(b);
if(location.hash==='#edit'){b.remove();openEd();}
})();
