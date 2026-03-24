'use strict';
/* ═══════════════════════════════════════════════════════════
   NEXUS v4 — app.js
   Gateway Aggregation Pattern UI
   Auth + Use-case Tree + 3D Background + Admin + Docs
═══════════════════════════════════════════════════════════ */

// ── App State ─────────────────────────────────────────────────────────────────
let _token       = localStorage.getItem('nexus_token') || null;
let _user        = JSON.parse(localStorage.getItem('nexus_user') || 'null');
let _rawApiKey   = null;   // held in memory only — never stored
let _usecase     = null;
let _params      = {};
let _lastUrl     = null;
let _nextToken   = null;
let _curPage     = 1;

const LOADERS = ['ROUTING REQUEST...','RESOLVING MODULES...','AGGREGATING DATA STREAMS...','DECRYPTING PAYLOAD...'];
const WEATHER_ICONS = {Clear:'☀️',Clouds:'⛅',Rain:'🌧️',Drizzle:'🌦️',Thunderstorm:'⛈️',Snow:'❄️',Mist:'🌫️',Fog:'🌫️',Haze:'🌫️',Smoke:'💨',Tornado:'🌪️'};

// ── Three.js Background ───────────────────────────────────────────────────────
(function initThree() {
  const canvas = document.getElementById('bgCanvas');
  if (!canvas || typeof THREE === 'undefined') return;
  let W = innerWidth, H = innerHeight;
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
  R.setSize(W, H); R.setPixelRatio(Math.min(devicePixelRatio, 1.5)); R.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, W/H, 0.1, 1000);
  cam.position.set(0, 0, 30);
  const N = 700, pos = new Float32Array(N*3), col = new Float32Array(N*3);
  for (let i = 0; i < N; i++) {
    pos[i*3]=(Math.random()-.5)*120; pos[i*3+1]=(Math.random()-.5)*80; pos[i*3+2]=(Math.random()-.5)*60;
    const t=Math.random();
    if(t<.6){col[i*3]=0;col[i*3+1]=.83;col[i*3+2]=1;}
    else if(t<.85){col[i*3]=0;col[i*3+1]=1;col[i*3+2]=.62;}
    else{col[i*3]=1;col[i*3+1]=.55;col[i*3+2]=0;}
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
  geo.setAttribute('color',    new THREE.BufferAttribute(col,3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({size:.28,vertexColors:true,transparent:true,opacity:.5,sizeAttenuation:true,blending:THREE.AdditiveBlending,depthWrite:false}));
  scene.add(pts);
  const sph = new THREE.Mesh(new THREE.SphereGeometry(8,28,28),new THREE.MeshBasicMaterial({color:0x00d4ff,wireframe:true,transparent:true,opacity:.04}));
  sph.position.set(18,-5,-12); scene.add(sph);
  const cube = new THREE.Mesh(new THREE.BoxGeometry(6,6,6),new THREE.MeshBasicMaterial({color:0x00ff9d,wireframe:true,transparent:true,opacity:.06}));
  cube.position.set(-20,8,-16); scene.add(cube);
  const tor = new THREE.Mesh(new THREE.TorusGeometry(5,.25,14,60),new THREE.MeshBasicMaterial({color:0x00d4ff,transparent:true,opacity:.07}));
  tor.position.set(0,0,-22); scene.add(tor);
  let mx=0,my=0,f=0;
  document.addEventListener('mousemove',e=>{mx=(e.clientX/W-.5)*2;my=(e.clientY/H-.5)*2;});
  window.addEventListener('resize',()=>{W=innerWidth;H=innerHeight;cam.aspect=W/H;cam.updateProjectionMatrix();R.setSize(W,H);});
  (function loop(){
    requestAnimationFrame(loop); f++;
    pts.rotation.y+=.0003; pts.rotation.x+=.0001;
    cam.position.x+=(mx*2-cam.position.x)*.015; cam.position.y+=(-my*1.5-cam.position.y)*.015; cam.lookAt(scene.position);
    sph.rotation.y+=.003; cube.rotation.y+=.006; cube.rotation.x+=.004;
    tor.rotation.x+=.004; tor.rotation.z+=.002; tor.material.opacity=.05+Math.sin(f*.02)*.025;
    R.render(scene,cam);
  })();
})();

// ── Custom Cursor ─────────────────────────────────────────────────────────────
(function(){
  const r=document.getElementById('cursor'),d=document.getElementById('cursorDot');
  if(!r||!d)return; let tx=0,ty=0,cx=0,cy=0;
  document.addEventListener('mousemove',e=>{cx=e.clientX;cy=e.clientY;r.style.left=cx+'px';r.style.top=cy+'px';});
  (function t(){tx+=(cx-tx)*.14;ty+=(cy-ty)*.14;d.style.left=tx+'px';d.style.top=ty+'px';requestAnimationFrame(t);})();
})();

// ── Cursor glow ───────────────────────────────────────────────────────────────
(function(){
  const g=document.createElement('div');
  Object.assign(g.style,{position:'fixed',pointerEvents:'none',zIndex:'2',width:'360px',height:'360px',borderRadius:'50%',background:'radial-gradient(circle,rgba(0,212,255,.045),transparent 70%)',transform:'translate(-50%,-50%)',transition:'left .1s,top .1s'});
  document.body.appendChild(g);
  document.addEventListener('mousemove',e=>{g.style.left=e.clientX+'px';g.style.top=e.clientY+'px';});
})();

// ── 3D Tilt ───────────────────────────────────────────────────────────────────
function applyTilt(el) {
  if (!el || el.dataset.tilt) return;
  el.dataset.tilt = '1';
  el.addEventListener('mousemove', e=>{
    const rct=el.getBoundingClientRect(), x=(e.clientX-rct.left)/rct.width-.5, y=(e.clientY-rct.top)/rct.height-.5;
    el.style.transform=`perspective(700px) rotateY(${x*10}deg) rotateX(${-y*8}deg) translateZ(6px) scale3d(1.01,1.01,1.01)`;
    el.style.background=`radial-gradient(circle at ${(x+.5)*100}% ${(y+.5)*100}%,rgba(0,212,255,.1),transparent 60%)`;
  });
  el.addEventListener('mouseleave',()=>{el.style.transform='';el.style.background='';});
}

// ── Health check ──────────────────────────────────────────────────────────────
async function checkHealth() {
  const d=document.getElementById('statusDot'),l=document.getElementById('statusLabel');
  try{const r=await fetch('/api/health');if(r.ok){d.className='status-dot online';l.textContent='ONLINE';}else throw 0;}
  catch{d.className='status-dot offline';l.textContent='OFFLINE';}
}
checkHealth(); setInterval(checkHealth,30_000);

// ── Clock ─────────────────────────────────────────────────────────────────────
function tickClock(){const e=document.getElementById('clock');if(e)e.textContent=new Date().toUTCString().replace('GMT','UTC');}
tickClock(); setInterval(tickClock,1000);

// ══════════════════════════════════════════════════════════════════════════════
//  AUTH
// ══════════════════════════════════════════════════════════════════════════════
function switchTab(tab) {
  document.getElementById('loginForm').style.display  = tab==='login'  ? 'block':'none';
  document.getElementById('signupForm').style.display = tab==='signup' ? 'block':'none';
  document.getElementById('tabLogin').classList.toggle('active',  tab==='login');
  document.getElementById('tabSignup').classList.toggle('active', tab==='signup');
  document.getElementById('loginError').textContent='';
  document.getElementById('signupError').textContent='';
}
async function doLogin() {
  const email=document.getElementById('loginEmail').value.trim();
  const password=document.getElementById('loginPassword').value;
  const err=document.getElementById('loginError');
  err.textContent='';
  try {
    const res=await fetch('/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
    const d=await res.json();
    if(d.status!=='success'){err.textContent=d.message||'Login failed.';return;}
    setSession(d.token,d.user);
  } catch{err.textContent='Network error. Is the server running?';}
}
async function doSignup() {
  const name=document.getElementById('signupName').value.trim();
  const email=document.getElementById('signupEmail').value.trim();
  const password=document.getElementById('signupPassword').value;
  const err=document.getElementById('signupError');
  err.textContent='';
  try {
    const res=await fetch('/auth/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,password})});
    const d=await res.json();
    if(d.status!=='success'){err.textContent=d.message||'Signup failed.';return;}
    setSession(d.token,d.user);
  } catch{err.textContent='Network error.';}
}
function setSession(token,user) {
  _token=token; _user=user;
  localStorage.setItem('nexus_token',token);
  localStorage.setItem('nexus_user',JSON.stringify(user));
  document.getElementById('authOverlay').style.display='none';
  document.getElementById('mainApp').style.display='block';
  document.getElementById('appFooter').style.display='block';
  document.getElementById('userPill').style.display='flex';
  document.getElementById('userNameDisplay').textContent=user.name;
  const badge=document.getElementById('userRoleBadge');
  badge.textContent=user.role.toUpperCase();
  badge.className='role-badge'+(user.role==='admin'?' admin':'');
  if(user.role==='admin') document.querySelectorAll('.admin-only').forEach(el=>el.style.display='');
  refreshMe();
}
function logout() {
  _token=null; _user=null; _rawApiKey=null;
  localStorage.removeItem('nexus_token'); localStorage.removeItem('nexus_user');
  document.getElementById('authOverlay').style.display='flex';
  document.getElementById('mainApp').style.display='none';
  document.getElementById('appFooter').style.display='none';
  document.getElementById('userPill').style.display='none';
}
async function refreshMe() {
  if(!_token) return;
  try {
    const r=await authFetch('/auth/me'); if(!r) return;
    const d=await r.json();
    if(d.status==='success'){_user=d.user;localStorage.setItem('nexus_user',JSON.stringify(d.user));updateKeyDisplay(d.user);}
  } catch{}
}
if(_token&&_user){setSession(_token,_user);}else{document.getElementById('authOverlay').style.display='flex';}

async function authFetch(url,opts={}) {
  if(!_token){logout();return null;}
  const headers={'Content-Type':'application/json','Authorization':'Bearer '+_token,...(opts.headers||{})};
  const res=await fetch(url,{...opts,headers});
  if(res.status===401){logout();return null;}
  return res;
}

// ══════════════════════════════════════════════════════════════════════════════
//  NAVIGATION
// ══════════════════════════════════════════════════════════════════════════════
function showSection(name) {
  const sections=['gateway','apikey','mylogs','docs','admin'];
  sections.forEach(s=>{
    const sec=document.getElementById('section'+cap(s));
    const tab=document.getElementById('tab'+cap(s));
    if(sec) sec.style.display = s===name?'block':'none';
    if(tab) tab.classList.toggle('active', s===name);
  });
  if(name==='mylogs')  loadMyLogs();
  if(name==='admin')   { loadStats(); loadUsers(); loadAdminLogs(); }
  if(name==='apikey')  refreshMe();
}
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1);}

// ══════════════════════════════════════════════════════════════════════════════
//  PIPELINE STEPS
// ══════════════════════════════════════════════════════════════════════════════
function setPipelineStep(step) {
  for(let i=1;i<=4;i++){
    const el=document.getElementById('ps'+i);
    const ar=document.getElementById('pa'+i);
    if(!el) continue;
    el.className='pipeline-step'+(i===step?' ps-active':i<step?' ps-done':'');
    if(ar) ar.className='pipeline-arrow'+(i<step?' pa-active':'');
  }
}

function goToStep(n) {
  document.getElementById('stepSelect').style.display    = n===1?'block':'none';
  document.getElementById('stepConfigure').style.display = n===2?'block':'none';
  document.getElementById('stepExecute').style.display   = n===3?'block':'none';
  setPipelineStep(n);
}

// ══════════════════════════════════════════════════════════════════════════════
//  STEP 1 — SELECT USE CASE
// ══════════════════════════════════════════════════════════════════════════════
function selectUsecase(uc) {
  _usecase = uc;
  document.querySelectorAll('.tree-item').forEach(el=>el.classList.remove('selected'));
  document.getElementById('uc-'+uc).classList.add('selected');
  setTimeout(()=>goToStep(2), 200);
  buildConfigPanel(uc);
}

// ══════════════════════════════════════════════════════════════════════════════
//  STEP 2 — CONFIGURE
// ══════════════════════════════════════════════════════════════════════════════
const UC_PARAMS = {
  general:   ['city','country','category','limit'],
  finance:   ['coins'],
  developer: ['city','country','category','limit','coins'],
};
const UC_LABELS = { general:'General Info', finance:'Finance', developer:'Developer' };

function buildConfigPanel(uc) {
  const grid   = document.getElementById('configGrid');
  const badge  = document.getElementById('stepUcBadge');
  badge.textContent = UC_LABELS[uc] || uc;
  const fields = UC_PARAMS[uc] || [];
  grid.innerHTML = fields.map(f => {
    if (f==='country') return `<div class="config-field"><label class="config-label">COUNTRY (NEWS)</label>
      <select id="cfg-country" class="field field-plain">
        <option value="us">US</option><option value="gb">GB</option><option value="in">IN</option>
        <option value="de">DE</option><option value="fr">FR</option><option value="au">AU</option>
        <option value="ca">CA</option><option value="jp">JP</option>
      </select></div>`;
    if (f==='category') return `<div class="config-field"><label class="config-label">CATEGORY</label>
      <select id="cfg-category" class="field field-plain">
        <option value="">ALL</option><option value="technology">TECHNOLOGY</option>
        <option value="business">BUSINESS</option><option value="science">SCIENCE</option>
        <option value="health">HEALTH</option><option value="sports">SPORTS</option>
        <option value="entertainment">ENTERTAINMENT</option>
      </select></div>`;
    if (f==='limit') return `<div class="config-field"><label class="config-label">ARTICLES (1-10)</label>
      <input id="cfg-limit" class="field field-plain" type="number" min="1" max="10" value="8"/></div>`;
    if (f==='coins') return `<div class="config-field"><label class="config-label">CRYPTO COINS (1-10)</label>
      <input id="cfg-coins" class="field field-plain" type="number" min="1" max="10" value="5"/></div>`;
    if (f==='city') return `<div class="config-field"><label class="config-label">CITY</label>
      <input id="cfg-city" class="field field-plain" type="text" placeholder="London" value="London"/></div>`;
    return '';
  }).join('');
}

// ══════════════════════════════════════════════════════════════════════════════
//  STEP 3 — PREVIEW
// ══════════════════════════════════════════════════════════════════════════════
function generatePreview() {
  const fields = UC_PARAMS[_usecase] || [];
  const p = {};
  fields.forEach(f => {
    const el = document.getElementById('cfg-'+f);
    if(el) p[f] = el.value;
  });
  _params   = p;
  _nextToken= null;
  _curPage  = 1;

  // Build query string
  const qs = Object.entries(p).filter(([,v])=>v).map(([k,v])=>`${k}=${encodeURIComponent(v)}`).join('&');
  const url = `/api/v1/${_usecase}` + (qs ? '?'+qs : '');
  _lastUrl  = url;

  document.getElementById('apiPreviewUrl').textContent = url;
  document.getElementById('keyPreviewInUrl').textContent = _rawApiKey ? _rawApiKey.slice(0,8)+'...' : 'your-key';
  goToStep(3);
}

function copyApiUrl() {
  const url = 'http://localhost:5000' + (document.getElementById('apiPreviewUrl').textContent||'');
  navigator.clipboard.writeText(url).then(()=>{
    const btn=event.target; btn.textContent='COPIED!'; setTimeout(()=>btn.textContent='COPY',1500);
  });
}

function refreshRequest() { if(_lastUrl) _doExecute(_lastUrl, false); }

// ══════════════════════════════════════════════════════════════════════════════
//  EXECUTE REQUEST
// ══════════════════════════════════════════════════════════════════════════════
async function executeRequest() {
  if(!_rawApiKey) {
    alert('No API key found.\n\nGo to the API KEY tab and generate a key first, then come back to execute your request.');
    return;
  }
  await _doExecute(_lastUrl, false);
}

async function loadMore() {
  if(!_nextToken||!_usecase) return;
  _curPage++;
  const p = {..._params};
  if(_nextToken) p.nextPageToken = _nextToken;
  p.page = _curPage;
  const qs = Object.entries(p).filter(([,v])=>v).map(([k,v])=>`${k}=${encodeURIComponent(v)}`).join('&');
  await _doExecute(`/api/v1/${_usecase}?${qs}`, true);
}

async function _doExecute(url, append) {
  if(!_rawApiKey){alert('Generate an API key first in the API KEY tab.');return;}

  const btn=document.getElementById('fetchBtn'), btnTxt=document.getElementById('btnText');
  btn.classList.add('loading'); btnTxt.textContent='EXECUTING...';
  hideError(); hideWarn();
  if(!append){ document.getElementById('metaBar').style.display='none'; document.getElementById('resultArea').innerHTML=''; }
  showLoader();

  try {
    const res = await fetch(url, { headers:{'Authorization':'ApiKey '+_rawApiKey} });
    hideLoader();

    if(res.status===401){alert('Invalid or missing API key. Regenerate your key in the API KEY tab.');btn.classList.remove('loading');btnTxt.textContent='EXECUTE';return;}

    const json = await res.json();
    setPipelineStep(4);

    if(json.status==='error'){showError(json.message||'Error'); btn.classList.remove('loading');btnTxt.textContent='EXECUTE'; return;}
    if(json.status==='fail'){
      showError('All modules failed. '+(json.errors?.map(e=>`${e.module}: ${e.reason}`).join(' | ')||''));
      btn.classList.remove('loading'); btnTxt.textContent='EXECUTE'; return;
    }
    if(json.status==='partial') showWarn('Partial data: '+json.errors.map(e=>`${e.module}: ${e.reason}`).join(' | '));

    renderMetaBar(json);
    renderResults(json, append);

    _nextToken = json.data?.news?.nextPageToken || null;

  } catch(err) {
    hideLoader(); showError('Network error: '+err.message);
  } finally {
    btn.classList.remove('loading'); btnTxt.textContent='EXECUTE';
  }
}

// ══════════════════════════════════════════════════════════════════════════════
//  META BAR
// ══════════════════════════════════════════════════════════════════════════════
function renderMetaBar(json) {
  const bar=document.getElementById('metaBar');
  const uc=document.getElementById('metaUsecase');
  uc.textContent=`USECASE: ${(json.usecase||'-').toUpperCase()}`;
  const src=document.getElementById('metaSource');
  src.textContent=`SOURCE: ${(json.source||'-').toUpperCase()}`;
  src.className=`meta-chip source-${json.source||'api'}`;
  const sta=document.getElementById('metaStatus');
  sta.textContent=`STATUS: ${(json.status||'-').toUpperCase()}`;
  sta.className=`meta-chip s-${(json.status||'').toLowerCase()}`;
  document.getElementById('metaTime').textContent=`TIME: ${json.responseTimeMs??'-'} ms`;
  const ttl=json.meta?.cache?.ttlRemainingMs;
  document.getElementById('metaTTL').textContent=ttl!=null?`CACHE TTL: ${Math.round(ttl/1000)}s`:'CACHE TTL: -';
  document.getElementById('metaReqId').textContent=`REQ-ID: ${json.requestId?.slice(0,8)||'-'}`;
  bar.style.display='flex';
}

// ══════════════════════════════════════════════════════════════════════════════
//  RENDER RESULTS
// ══════════════════════════════════════════════════════════════════════════════
function renderResults(json, append) {
  const area   = document.getElementById('resultArea');
  const data   = json.data || {};
  const usecase= json.usecase || _usecase;

  if(!append){
    const grid = document.createElement('div');
    grid.className = 'result-grid';
    grid.id = 'resultGrid';
    area.innerHTML = '';
    area.appendChild(grid);
  }

  const grid = document.getElementById('resultGrid');

  if(data.weather!==undefined && !append) {
    const card = buildWeatherCard(data.weather);
    grid.appendChild(card);
    applyTilt(card);
  }
  if(data.news!==undefined) {
    const card = append
      ? document.getElementById('newsResultCard')
      : buildNewsCard(data.news);
    if(!append && card){ grid.appendChild(card); applyTilt(card); }
    else if(append && card) appendNewsItems(data.news, card);
    updateNewsPagination(data.news);
  }
  if(data.crypto!==undefined && !append) {
    const card = buildCryptoCard(data.crypto);
    grid.appendChild(card);
    applyTilt(card);
  }
  if(data.stocks!==undefined && !append) {
    const card = buildStocksCard(data.stocks);
    grid.appendChild(card);
    applyTilt(card);
  }
}

// ── Weather Card ──────────────────────────────────────────────────────────────
function buildWeatherCard(w) {
  const card = document.createElement('div');
  card.className = 'result-card';
  card.innerHTML = `<div class="rc-corner tl"></div><div class="rc-corner br"></div>
    <div class="rc-header"><span class="rc-tag">ATMOSPHERIC DATA</span><span class="rc-icon" id="wEmoji">🌤️</span></div>
    <div class="rc-body">
      <div class="w-location"><span class="w-city" id="wCity">--</span><span class="w-country-tag" id="wCty">--</span></div>
      <div class="w-temp-row"><span class="w-temp" id="wTemp">--</span><span class="w-unit">°C</span></div>
      <div class="w-desc" id="wDesc">--</div>
      <div class="w-stats">
        <div class="w-stat"><span class="ws-label">FEELS LIKE</span><span class="ws-val" id="wFeels">--</span></div>
        <div class="w-stat"><span class="ws-label">HUMIDITY</span><span class="ws-val" id="wHum">--</span></div>
        <div class="w-stat"><span class="ws-label">WIND</span><span class="ws-val" id="wWind">--</span></div>
        <div class="w-stat"><span class="ws-label">VISIBILITY</span><span class="ws-val" id="wVis">--</span></div>
      </div>
      <div class="w-sun">
        <span class="sun-item">RISE: <span id="wRise">--</span></span>
        <span class="sun-sep">|</span>
        <span class="sun-item">SET: <span id="wSet">--</span></span>
      </div>
    </div>`;

  if(!w||w.fallback){
    card.querySelector('#wDesc').textContent = w?.message||'Weather unavailable';
    return card;
  }
  card.querySelector('#wEmoji').textContent = WEATHER_ICONS[w.condition]||'🌤️';
  card.querySelector('#wCity').textContent  = w.city||'--';
  card.querySelector('#wCty').textContent   = w.country||'--';
  const tEl=card.querySelector('#wTemp');
  tEl.textContent = Math.round(w.temperature??0);
  const t=w.temperature??0;
  tEl.style.color = t<0?'#80d4ff':t<10?'#00d4ff':t<25?'#00ff9d':t<35?'#ff8c00':'#ff3b5c';
  card.querySelector('#wDesc').textContent   = w.description||'--';
  card.querySelector('#wFeels').textContent  = `${Math.round(w.feelsLike??0)}°C`;
  card.querySelector('#wHum').textContent    = `${w.humidity??'--'}%`;
  card.querySelector('#wWind').textContent   = `${w.windSpeed??'--'} m/s`;
  card.querySelector('#wVis').textContent    = w.visibility?`${(w.visibility/1000).toFixed(1)} km`:'--';
  const fmt=ts=>ts?new Date(ts*1000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'--';
  card.querySelector('#wRise').textContent = fmt(w.sunrise);
  card.querySelector('#wSet').textContent  = fmt(w.sunset);
  return card;
}

// ── News Card ─────────────────────────────────────────────────────────────────
function buildNewsCard(news) {
  const card = document.createElement('div');
  card.className = 'result-card'; card.id = 'newsResultCard';
  card.innerHTML = `<div class="rc-corner tl"></div><div class="rc-corner br"></div>
    <div class="rc-header"><span class="rc-tag">INTEL FEED</span><span class="news-badge-count" id="newsBadge">0 ARTICLES</span></div>
    <div class="rc-body">
      <div class="news-list" id="newsList"></div>
      <div class="news-pagination" id="newsPag" style="display:none">
        <button class="btn btn-sm" onclick="loadMore()" id="loadMoreBtn">LOAD MORE</button>
        <span class="page-info" id="pageInfo"></span>
      </div>
    </div>`;
  if(!news||news.fallback||!news.articles?.length){
    card.querySelector('#newsList').innerHTML='<div class="news-empty">News data unavailable</div>';
    return card;
  }
  renderNewsItems(news.articles, card.querySelector('#newsList'), 0);
  card.querySelector('#newsBadge').textContent = `${news.articles.length} ARTICLES`;
  return card;
}

function renderNewsItems(articles, list, startIdx) {
  list.insertAdjacentHTML('beforeend', articles.map((a,i)=>{
    const n=String(startIdx+i+1).padStart(2,'0');
    const time=a.publishedAt?new Date(a.publishedAt).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
    return `<div class="news-item" onclick="window.open(${JSON.stringify(a.url||'#')},'_blank')">
      <span class="news-num">${n}</span>
      <div class="news-content">
        <div class="news-title">${esc(a.title||'Untitled')}</div>
        <div class="news-meta">
          ${a.source?`<span class="news-src">${esc(a.source)}</span>`:''}
          ${a.category?`<span class="news-cat-tag">${esc(a.category)}</span>`:''}
          ${time?`<span class="news-time">${time}</span>`:''}
        </div>
      </div></div>`;
  }).join(''));
}

function appendNewsItems(news, card) {
  if(!news?.articles?.length) return;
  const list  = card.querySelector('#newsList');
  const start = list.querySelectorAll('.news-item').length;
  renderNewsItems(news.articles, list, start);
  card.querySelector('#newsBadge').textContent = `${list.querySelectorAll('.news-item').length} ARTICLES`;
}

function updateNewsPagination(news) {
  const card = document.getElementById('newsResultCard'); if(!card) return;
  const pag  = card.querySelector('#newsPag');
  const btn  = card.querySelector('#loadMoreBtn');
  const info = card.querySelector('#pageInfo');
  if(news?.hasNextPage && _nextToken){
    pag.style.display='flex';
    btn.disabled=false; btn.textContent='LOAD MORE';
    info.textContent=`Page ${_curPage} • ${news.totalResults||'?'} total`;
  } else {
    pag.style.display='none';
  }
}

// ── Crypto Card ───────────────────────────────────────────────────────────────
function buildCryptoCard(crypto) {
  const card = document.createElement('div');
  card.className = 'result-card';
  card.innerHTML = `<div class="rc-corner tl"></div><div class="rc-corner br"></div>
    <div class="rc-header"><span class="rc-tag">CRYPTO MARKETS</span><span class="rc-icon">🪙</span></div>
    <div class="rc-body" id="cryptoBody"></div>`;

  const body = card.querySelector('#cryptoBody');
  if(!crypto||crypto.fallback||!crypto.coins?.length){
    body.innerHTML=`<div class="crypto-fallback-msg">${esc(crypto?.message||'Crypto unavailable')}</div>`;
    return card;
  }
  body.innerHTML = `<div class="crypto-grid">${crypto.coins.map(c=>{
    const chg   = c.change24h??0;
    const sign  = chg>=0?'+':'';
    const color = chg>=0?'positive':'negative';
    const price = c.price!=null ? (c.price>=1?'$'+c.price.toLocaleString('en',{maximumFractionDigits:2}):'$'+c.price.toFixed(6)) : '--';
    return `<div class="crypto-row">
      <div class="crypto-icon-wrap"><img class="crypto-icon" src="${esc(c.imageUrl||'')}" alt="${esc(c.symbol||'')}" onerror="this.style.display='none'"/></div>
      <div class="crypto-info"><div class="crypto-name">${esc(c.name||'--')}</div><div class="crypto-sym">${esc(c.symbol||'')}</div></div>
      <div>
        <div class="crypto-price">${price}</div>
        <div class="crypto-change ${color}">${sign}${chg.toFixed(2)}%</div>
      </div></div>`;
  }).join('')}</div>`;
  return card;
}

// ── Stocks Card ───────────────────────────────────────────────────────────────
function buildStocksCard(stocks) {
  const card = document.createElement('div');
  card.className = 'result-card';
  card.innerHTML = `<div class="rc-corner tl"></div><div class="rc-corner br"></div>
    <div class="rc-header"><span class="rc-tag">STOCK MARKET</span><span class="rc-icon">📈</span></div>
    <div class="rc-body" id="stocksBody"></div>`;

  const body = card.querySelector('#stocksBody');
  if(!stocks||stocks.fallback||!stocks.stocks?.length){
    body.innerHTML=`<div class="stock-fallback-msg">${esc(stocks?.message||stocks?.note||'Stock data unavailable')}</div>`;
    return card;
  }
  body.innerHTML = `<div class="stocks-grid">${stocks.stocks.map(s=>{
    const sign  = (s.change??0)>=0?'+':'';
    const color = (s.change??0)>=0?'positive':'negative';
    return `<div class="stock-row">
      <span class="stock-sym">${esc(s.symbol||'--')}</span>
      <span class="stock-price">$${(s.price||0).toFixed(2)}</span>
      <span class="stock-change ${color}">${sign}${esc(s.changePercent||'0%')}</span>
    </div>`;
  }).join('')}</div>`;
  return card;
}

// ── Loader / banners ──────────────────────────────────────────────────────────
let _lt=null;
function showLoader(){
  const w=document.getElementById('loaderWrap'),t=document.getElementById('loaderText');
  w.style.display='flex'; let i=0; t.textContent=LOADERS[0];
  _lt=setInterval(()=>{i=(i+1)%LOADERS.length;t.textContent=LOADERS[i];},700);
}
function hideLoader(){clearInterval(_lt);document.getElementById('loaderWrap').style.display='none';}
function showError(m){const b=document.getElementById('errorBanner');document.getElementById('errorMsg').textContent=m;b.style.display='flex';}
function hideError(){document.getElementById('errorBanner').style.display='none';}
function showWarn(m){const b=document.getElementById('warnBanner');document.getElementById('warnMsg').textContent=m;b.style.display='flex';}
function hideWarn(){document.getElementById('warnBanner').style.display='none';}

// ══════════════════════════════════════════════════════════════════════════════
//  API KEY
// ══════════════════════════════════════════════════════════════════════════════
async function generateKey() {
  const r=await authFetch('/auth/generate-key',{method:'POST'}); if(!r) return;
  const d=await r.json();
  if(d.status!=='success'){alert(d.message||'Failed.');return;}
  _rawApiKey=d.apiKey;
  document.getElementById('keyPrefix').textContent=d.prefix;
  document.getElementById('keyRaw').textContent=d.apiKey;
  document.getElementById('keyRaw').style.display='block';
  document.getElementById('keyHint').textContent='Key generated. Copy it now.';
  document.getElementById('keyWarning').style.display='block';
  document.getElementById('copyKeyBtn').style.display='inline-flex';
  await refreshMe();
}
function copyKey(){
  if(!_rawApiKey){alert('No key.');return;}
  navigator.clipboard.writeText(_rawApiKey).then(()=>{
    const b=document.getElementById('copyKeyBtn');
    b.textContent='COPIED!'; setTimeout(()=>b.textContent='COPY KEY',2000);
  });
}
function updateKeyDisplay(u){
  if(u.apiKeyPrefix){document.getElementById('keyPrefix').textContent=u.apiKeyPrefix;if(!_rawApiKey)document.getElementById('keyRaw').style.display='none';document.getElementById('keyHint').textContent='Key exists. Regenerate to replace it.';}
  document.getElementById('apiCallCount').textContent=u.apiCallCount||0;
  document.getElementById('lastApiCall').textContent=u.lastApiCall?new Date(u.lastApiCall).toLocaleString():'-';
}

// ══════════════════════════════════════════════════════════════════════════════
//  MY LOGS
// ══════════════════════════════════════════════════════════════════════════════
async function loadMyLogs(){
  const tbody=document.getElementById('myLogsTbody');
  const status=document.getElementById('myLogFilter')?.value||'';
  tbody.innerHTML='<tr><td colspan="7" class="table-empty">Loading...</td></tr>';
  try{
    const qs=status?`?limit=30&status=${status}`:'?limit=30';
    const r=await authFetch(`/api/logs${qs}`); if(!r)return;
    const d=await r.json();
    if(!d.logs?.length){tbody.innerHTML='<tr><td colspan="7" class="table-empty">No logs yet.</td></tr>';return;}
    tbody.innerHTML=d.logs.map(l=>{
      const ts=new Date(l.timestamp).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
      const st=(l.status||'').toLowerCase(),sr=(l.source||'api').toLowerCase();
      return `<tr><td>${ts}</td><td>${l.endpoint||'-'}</td><td><span class="badge badge-${st}">${l.status}</span></td><td><span class="badge badge-${sr}">${(l.source||'api').toUpperCase()}</span></td><td>${l.city||'-'}</td><td>${l.category||'-'}</td><td>${l.responseTime??'-'}</td></tr>`;
    }).join('');
  }catch{tbody.innerHTML='<tr><td colspan="7" class="table-empty">Failed to load.</td></tr>';}
}

// ══════════════════════════════════════════════════════════════════════════════
//  ADMIN
// ══════════════════════════════════════════════════════════════════════════════
async function loadStats(){
  try{
    const r=await authFetch('/admin/stats');if(!r)return;
    const d=await r.json();if(d.status!=='success')return;
    const s=d.stats;
    document.getElementById('statUsers').textContent=s.totalUsers;
    document.getElementById('statActive').textContent=s.activeUsers;
    document.getElementById('statLogs').textContent=s.totalLogs;
    document.getElementById('statSuccess').textContent=s.SUCCESS;
    document.getElementById('statPartial').textContent=s.PARTIAL;
    document.getElementById('statFail').textContent=s.FAIL;
  }catch{}
}
async function loadUsers(){
  const tbody=document.getElementById('usersTbody');
  tbody.innerHTML='<tr><td colspan="6" class="table-empty">Loading...</td></tr>';
  try{
    const r=await authFetch('/admin/users');if(!r)return;
    const d=await r.json();
    if(!d.users?.length){tbody.innerHTML='<tr><td colspan="6" class="table-empty">No users.</td></tr>';return;}
    tbody.innerHTML=d.users.map(u=>`<tr>
      <td>${esc(u.name)}</td><td>${esc(u.email)}</td>
      <td><span class="badge badge-${u.role}">${u.role}</span></td>
      <td>${u.apiCallCount||0}</td>
      <td><span class="badge badge-${u.isActive?'success':'fail'}">${u.isActive?'ACTIVE':'DISABLED'}</span></td>
      <td>${u.role==='admin'?'-':`<button class="toggle-btn ${u.isActive?'disable':'enable'}" onclick="toggleUser('${u._id}',this)">${u.isActive?'DISABLE':'ENABLE'}</button>`}</td>
    </tr>`).join('');
  }catch{tbody.innerHTML='<tr><td colspan="6" class="table-empty">Failed.</td></tr>';}
}
async function toggleUser(id,btn){
  btn.disabled=true;btn.textContent='...';
  try{
    const r=await authFetch(`/admin/users/${id}/toggle`,{method:'PATCH'});if(!r)return;
    const d=await r.json();
    if(d.status==='success'){loadUsers();loadStats();}else{btn.disabled=false;btn.textContent='ERROR';}
  }catch{btn.disabled=false;}
}
async function loadAdminLogs(){
  const tbody=document.getElementById('adminLogsTbody');
  const status=document.getElementById('adminLogFilter')?.value||'';
  tbody.innerHTML='<tr><td colspan="6" class="table-empty">Loading...</td></tr>';
  try{
    const qs=status?`?limit=30&status=${status}`:'?limit=30';
    const r=await authFetch(`/admin/logs${qs}`);if(!r)return;
    const d=await r.json();
    if(!d.logs?.length){tbody.innerHTML='<tr><td colspan="6" class="table-empty">No logs.</td></tr>';return;}
    tbody.innerHTML=d.logs.map(l=>{
      const ts=new Date(l.timestamp).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
      const st=(l.status||'').toLowerCase(),sr=(l.source||'api').toLowerCase();
      return `<tr><td>${ts}</td><td title="${esc(l.userId?.email||'')}">${esc(l.userId?.name||'-')}</td><td>${l.endpoint||'-'}</td><td><span class="badge badge-${st}">${l.status}</span></td><td><span class="badge badge-${sr}">${(l.source||'api').toUpperCase()}</span></td><td>${l.responseTime??'-'}</td></tr>`;
    }).join('');
  }catch{tbody.innerHTML='<tr><td colspan="6" class="table-empty">Failed.</td></tr>';}
}
async function flushCacheAdmin(){
  const r=await authFetch('/api/cache',{method:'DELETE'});if(!r)return;
  const d=await r.json(); alert(d.message||'Cache flushed');
}

// ── Enter key shortcut ────────────────────────────────────────────────────────
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&document.getElementById('authOverlay').style.display!=='none'){
    document.getElementById('loginForm').style.display!=='none'?doLogin():doSignup();
  }
});

// ── Utility ───────────────────────────────────────────────────────────────────
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
