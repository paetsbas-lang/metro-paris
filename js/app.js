"use strict";
/* ============================================================
   Métro Paris — logique partagée (version navigateur & mobile)
   ============================================================ */

const LINE_COLORS = {
  "M1":"#FFCE00","M2":"#0064B0","M3":"#9D9802","M3b":"#6EC4E8","M4":"#BB4E9C",
  "M5":"#FF971B","M6":"#6ECA97","M7":"#FA9ABA","M7b":"#67B787","M8":"#E19DB4",
  "M9":"#B6BD00","M10":"#C9910D","M11":"#8C5E2A","M12":"#008B52","M13":"#83C3E8","M14":"#62259D"
};
const LIGHT_TEXT_LINES = ["M1","M7","M8","M9"];
const ALL_LINES = Object.keys(LINE_COLORS);
const MODE_HINTS = {
  defi:"Tapez les noms de stations dans la barre de recherche — trouvez-les toutes !",
  ligne:"Choisissez une ligne puis complétez toutes ses stations.",
  libre:"Touchez la carte : la station la plus proche est révélée avec sa distance.",
  chrono:"10 minutes pour placer un maximum de stations. C'est parti !"
};

const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
const fmtTime = s => String(Math.floor(s/60)).padStart(2,"0")+":"+String(Math.floor(s%60)).padStart(2,"0");
const $ = id => document.getElementById(id);

const stations = STATIONS.map(([name,lat,lon,lines])=>({name,lat,lon,lines,norm:norm(name)}));

/* ================= ÉTAT ================= */
const CHRONO_SECONDS = 600;
const state = {
  mode:"defi",
  line:"M1",
  found:{defi:new Set(),ligne:new Set(),libre:new Set(),chrono:new Set()},
  startTime:null, hintsUsed:0, chronoLeft:CHRONO_SECONDS, chronoOver:false,
  opts:{tracks:true,names:true,slots:false}
};

/* ================= CARTE ================= */
const map = L.map("map",{zoomControl:true,minZoom:11,maxZoom:17,maxBounds:[[48.74,2.13],[49.04,2.63]],maxBoundsViscosity:.8}).setView([48.862,2.352],12);

/* Plan de fond dessiné localement : aucune tuile externe, aucune clé API, hors-ligne.
   Seine, îles, bois et périphérique stylisés à la manière du plan officiel du réseau. */
const BOULOGNE = [[48.8725,2.2330],[48.8770,2.2480],[48.8710,2.2620],[48.8580,2.2650],[48.8465,2.2575],[48.8420,2.2455],[48.8480,2.2345],[48.8600,2.2290]].map(([lat,lon])=>[lat,lon]);
const VINCENNES = [[48.8420,2.4290],[48.8450,2.4445],[48.8360,2.4550],[48.8255,2.4520],[48.8215,2.4420],[48.8270,2.4320]].map(([lat,lon])=>[lat,lon]);
for(const poly of [BOULOGNE,VINCENNES]){
  L.polygon(poly,{color:"#153423",weight:1.5,fillColor:"#123023",fillOpacity:.85,interactive:false}).addTo(map);
}
const PERIPH = [[2.345,48.899],[2.322,48.902],[2.300,48.899],[2.287,48.888],[2.282,48.878],[2.274,48.871],[2.266,48.863],[2.262,48.852],[2.258,48.839],[2.266,48.834],[2.277,48.831],[2.288,48.829],[2.300,48.822],[2.325,48.820],[2.355,48.819],[2.375,48.824],[2.386,48.828],[2.398,48.834],[2.407,48.845],[2.411,48.852],[2.407,48.864],[2.400,48.873],[2.393,48.882],[2.385,48.890],[2.372,48.895],[2.360,48.898]].map(([lon,lat])=>[lat,lon]);
L.polyline([...PERIPH,PERIPH[0]],{color:"#26354a",weight:2.5,opacity:.85,dashArray:"6 8",lineCap:"round",lineJoin:"round",interactive:false}).addTo(map);
const SEINE = [[2.415,48.821],[2.403,48.824],[2.390,48.830],[2.378,48.835],[2.368,48.842],[2.360,48.849],[2.355,48.852],[2.348,48.854],[2.342,48.855],[2.334,48.858],[2.327,48.861],[2.318,48.863],[2.308,48.863],[2.300,48.862],[2.294,48.861],[2.287,48.857],[2.279,48.849],[2.272,48.842],[2.268,48.834],[2.265,48.828],[2.256,48.826],[2.246,48.830],[2.240,48.838],[2.240,48.848],[2.245,48.858],[2.252,48.866],[2.258,48.876],[2.262,48.884],[2.272,48.890],[2.288,48.895],[2.302,48.899],[2.318,48.901],[2.336,48.908],[2.352,48.914],[2.362,48.922]].map(([lon,lat])=>[lat,lon]);
L.polyline(SEINE,{color:"#13253f",weight:36,opacity:.9,lineCap:"round",lineJoin:"round",interactive:false}).addTo(map);
L.polyline(SEINE,{color:"#1e4062",weight:24,opacity:.95,lineCap:"round",lineJoin:"round",interactive:false}).addTo(map);
L.polyline(SEINE,{color:"#2f5d8f",weight:9,opacity:.8,lineCap:"round",lineJoin:"round",interactive:false}).addTo(map);
L.polygon([[48.8558,2.3460],[48.8550,2.3495],[48.8535,2.3480],[48.8542,2.3452]],{color:"#0a0f1a",fillColor:"#0a0f1a",fillOpacity:1,stroke:false,interactive:false}).addTo(map);
L.polygon([[48.8520,2.3510],[48.8525,2.3560],[48.8505,2.3550],[48.8498,2.3512]],{color:"#0a0f1a",fillColor:"#0a0f1a",fillOpacity:1,stroke:false,interactive:false}).addTo(map);
function planLabel(txt,lat,lon,cls){
  L.marker([lat,lon],{icon:L.divIcon({className:"mapLabelWrap",html:'<span class="mapLabel '+cls+'">'+txt+"</span>",iconSize:[0,0]}),interactive:false,keyboard:false}).addTo(map);
}
planLabel("Paris",48.8580,2.3330,"");
planLabel("La Seine",48.8470,2.3990,"river");
planLabel("La Seine",48.8830,2.2960,"river");
planLabel("La Seine",48.9050,2.3460,"river");
planLabel("Bois de Boulogne",48.8620,2.2465,"green");
planLabel("Bois de Vincennes",48.8310,2.4410,"green");

const trackLayer = L.layerGroup().addTo(map);
const slotLayer  = L.layerGroup().addTo(map);
const foundLayer = L.layerGroup().addTo(map);
const dotLayer   = L.layerGroup().addTo(map);
const fxLayer    = L.layerGroup().addTo(map);

for(const [line,segs] of Object.entries(TRACKS)){
  for(const seg of segs){
    const pts = seg.map(([lon,lat])=>[lat,lon]);
    L.polyline(pts,{color:"#04070d",weight:8,opacity:.55,lineCap:"round",lineJoin:"round",interactive:false}).addTo(trackLayer);
    const core = L.polyline(pts,{color:LINE_COLORS[line]||"#888",weight:3.8,opacity:.95,lineCap:"round",lineJoin:"round",interactive:false}).addTo(trackLayer);
    const cel = core.getElement();
    if(cel) cel.style.filter = "drop-shadow(0 0 3px "+(LINE_COLORS[line]||"#888")+")";
  }
}

/* ================= CIBLES DU MODE ================= */
function targets(){
  if(state.mode==="ligne") return stations.filter(s=>s.lines.includes(state.line));
  return stations;
}
function foundSet(){ return state.found[state.mode]; }
function lineOf(s){ return s.lines.find(l=>state.mode==="ligne"?l===state.line:l) || s.lines[0]; }

/* ================= MARQUEURS ================= */
const markers = new Map();
function makeMarker(s,reveal){
  const color = LINE_COLORS[lineOf(s)]||"#38bdf8";
  const inter = s.lines.length>1;
  const m = L.circleMarker([s.lat,s.lon],{radius:inter?8:6,color:"#eaf6ff",weight:inter?2.8:2.2,fillColor:color,fillOpacity:1});
  m.bindTooltip(s.name,{permanent:false,direction:"top",className:"stnTip",offset:[0,-8]});
  m.on("click",()=>{ map.flyTo([s.lat,s.lon],Math.max(map.getZoom(),14),{duration:.6}); });
  m.addTo(foundLayer);
  const el = m.getElement();
  if(el){ el.classList.add("pop"); el.style.filter = "drop-shadow(0 0 5px "+color+")"; }
  if(reveal) m.openTooltip();
  m._stn = s;
  markers.set(s.name,m);
  return m;
}
function applyNameVisibility(){
  const show = state.opts.names && map.getZoom()>=14;
  for(const [,m] of markers){
    m.unbindTooltip();
    m.bindTooltip(m._stn.name,{permanent:show,direction:"top",className:"stnTip",offset:[0,-8]});
  }
}
map.on("zoomend",applyNameVisibility);
function makeSlot(s){
  const color = LINE_COLORS[lineOf(s)]||"#888";
  const m = L.circleMarker([s.lat,s.lon],{radius:5,color,weight:1.6,fillColor:color,fillOpacity:.08,dashArray:"3 3"});
  m.on("click",()=>toast("🎯 "+(state.mode==="ligne"?"À cette ligne : ":"")+s.name,"info"));
  m.addTo(slotLayer);
}
function makeDots(){
  dotLayer.clearLayers();
  if(state.mode!=="libre") return;
  for(const s of stations){
    if(foundSet().has(s.name)) continue;
    const m = L.circleMarker([s.lat,s.lon],{radius:4,color:"#5b6f82",weight:1,fillColor:"#7f93a6",fillOpacity:.75});
    m.on("click",ev=>{ L.DomEvent.stopPropagation(ev); revealStation(s,null); });
    m.addTo(dotLayer);
  }
}

/* ================= RENDU ================= */
function render(){
  foundLayer.clearLayers(); markers.clear();
  for(const s of stations) if(foundSet().has(s.name)) makeMarker(s,false);
  slotLayer.clearLayers();
  if(state.opts.slots) for(const s of targets()) if(!foundSet().has(s.name)) makeSlot(s);
  makeDots();
  trackLayer.eachLayer(l=>{ if(l.getElement()) l.getElement().style.display = state.opts.tracks?"":"none"; });

  const t = targets(), f = t.filter(s=>foundSet().has(s.name)).length;
  $("counter").textContent = f+" / "+t.length;
  $("progressFill").style.width = t.length?(100*f/t.length)+"%":"0%";
  renderLineChips(); renderFoundList();
  applyNameVisibility();
  $("mapHint").textContent = MODE_HINTS[state.mode];
  $("ligneSection").classList.toggle("visible",state.mode==="ligne");
}

function renderLineChips(){
  const wrap = $("lineChips"); wrap.innerHTML = "";
  for(const line of ALL_LINES){
    const total = stations.filter(s=>s.lines.includes(line)).length;
    const done = stations.filter(s=>s.lines.includes(line)&&state.found.ligne.has(s.name)).length;
    const b = document.createElement("button");
    b.className = "lineChip"+(state.mode==="ligne"&&state.line===line?" active":"");
    b.style.background = LINE_COLORS[line];
    b.style.color = LIGHT_TEXT_LINES.includes(line)?"#12242e":"#fff";
    b.textContent = line.replace("M","")+((done===total)?" ✓":"");
    b.title = done+" / "+total;
    b.onclick = ()=>{ state.line = line; if(state.mode!=="ligne"){ setMode("ligne"); } else { render(); persist(); } };
    wrap.appendChild(b);
  }
}

function renderFoundList(){
  const list = $("foundList"); list.innerHTML = "";
  const arr = stations.filter(s=>foundSet().has(s.name)).sort((a,b)=>a.name.localeCompare(b.name,"fr"));
  if(!arr.length){ list.innerHTML = '<span id="foundEmpty">Aucune station pour l\'instant. À vous de jouer !</span>'; return; }
  for(const s of arr){
    const chip = document.createElement("span");
    chip.className = "foundChip";
    const dot = document.createElement("span");
    dot.className = "dot"; dot.style.background = LINE_COLORS[lineOf(s)];
    chip.appendChild(dot); chip.appendChild(document.createTextNode(s.name));
    chip.onclick = ()=>map.flyTo([s.lat,s.lon],Math.max(map.getZoom(),14),{duration:.7});
    list.appendChild(chip);
  }
}

/* ================= MESSAGES ================= */
let toastTimer=null;
function toast(msg,kind){
  const t = $("toast"); t.textContent = msg;
  t.className = "show "+(kind||"");
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>t.className="",2600);
}
function feedback(msg,kind){ const f=$("feedback"); f.textContent=msg; f.className=kind||""; }

/* ================= JEU ================= */
function guess(raw){
  if(state.mode==="chrono" && state.chronoOver){ toast("⏱️ Temps écoulé ! Réinitialisez pour rejouer.","ko"); return; }
  if(state.mode==="libre"){ toast("En mode Placement libre, touchez la carte pour révéler les stations.","info"); return; }
  const q = norm(raw.trim());
  if(!q) return;
  if(!state.startTime){ state.startTime = Date.now(); }
  const t = targets();
  const exact = t.find(s=>s.norm===q && !foundSet().has(s.name));
  if(exact){ accept(exact); return; }
  if(t.some(s=>s.norm===q)){ feedback("✔ "+raw.trim()+" est déjà placée.","info"); return; }
  if(state.mode==="ligne"){
    const other = stations.find(s=>s.norm===q);
    if(other){ feedback("« "+other.name+" » n'est pas sur la ligne "+state.line.replace("M","")+" (lignes : "+other.lines.map(l=>l.replace("M","")).join(", ")+").","ko"); return; }
  }
  const pref = t.filter(s=>s.norm.startsWith(q)&&!foundSet().has(s.name));
  if(q.length>=4 && pref.length===1){ accept(pref[0]); return; }
  if(q.length>=4 && t.filter(s=>s.norm.startsWith(q)).length>1){ feedback("Plusieurs stations correspondent — soyez plus précis.","info"); return; }
  feedback("✘ Station introuvable. Vérifiez l'orthographe.","ko");
}

function accept(s){
  foundSet().add(s.name);
  makeMarker(s,true);
  if(state.opts.slots){
    slotLayer.clearLayers();
    targets().filter(x=>!foundSet().has(x.name)).forEach(makeSlot);
  }
  feedback("✔ "+s.name+" — ligne"+(s.lines.length>1?"s ":" ")+s.lines.map(l=>l.replace("M","")).join(", "),"ok");
  $("searchInput").value=""; $("suggest").style.display="none";
  map.flyTo([s.lat,s.lon],Math.max(map.getZoom(),14),{duration:.7});
  render(); persist();
  if(targets().every(x=>foundSet().has(x.name))) win();
}

function revealStation(s,dist){
  if(foundSet().has(s.name)) return;
  if(state.mode==="chrono" && state.chronoOver){ toast("⏱️ Temps écoulé !","ko"); return; }
  foundSet().add(s.name);
  makeMarker(s,true);
  toast("📍 "+s.name+(dist!=null?" ("+Math.round(dist)+" m)":""),"ok");
  render(); persist();
  if(targets().every(x=>foundSet().has(x.name))) win();
}

map.on("click",ev=>{
  if(state.mode!=="libre") return;
  let best=null,bd=1e12;
  for(const s of stations){
    const d = map.distance(ev.latlng,[s.lat,s.lon]);
    if(d<bd){bd=d;best=s;}
  }
  if(best) revealStation(best,bd);
});

/* Indice */
function hint(){
  const missing = targets().filter(s=>!foundSet().has(s.name));
  if(!missing.length){ toast("Tout est déjà trouvé ! 🎉","ok"); return; }
  if(state.mode==="chrono" && state.chronoOver){ toast("⏱️ Temps écoulé !","ko"); return; }
  state.hintsUsed++;
  const s = missing[Math.floor(Math.random()*missing.length)];
  map.flyTo([s.lat,s.lon],14,{duration:.8});
  const pulse = L.marker([s.lat,s.lon],{icon:L.divIcon({className:"",html:'<div class="pulseDot"></div>',iconSize:[18,18]}),interactive:false});
  pulse.addTo(fxLayer);
  setTimeout(()=>fxLayer.removeLayer(pulse),3800);
  toast("💡 Une station se trouve quelque part par ici…","info");
}

/* Victoire */
function win(){
  stopTimer();
  const t = targets();
  const total = state.startTime?fmtTime((Date.now()-state.startTime)/1000):"00:00";
  $("winTitle").textContent = "🎉 Bravo, carte complète !";
  $("winStats").innerHTML = t.length+" stations placées<br>Temps : "+total+" · Indices utilisés : "+state.hintsUsed;
  $("winOverlay").classList.add("show");
  const conf = $("winOverlay");
  for(let i=0;i<40;i++){
    const c = document.createElement("span");
    c.className="confetti"; c.textContent=["🎉","🚇","✨","🎊"][i%4];
    c.style.left = Math.random()*100+"%"; c.style.animationDuration = (2.2+Math.random()*2)+"s";
    c.style.animationDelay = (Math.random()*1.2)+"s";
    conf.appendChild(c); setTimeout(()=>c.remove(),6000);
  }
}

/* ================= CHRONO / HORLOGE ================= */
let timerId=null;
function stopTimer(){ if(timerId){clearInterval(timerId);timerId=null;} }
function tick(){
  if(state.mode==="chrono"){
    if(!state.startTime||state.chronoOver) return;
    const left = CHRONO_SECONDS - (Date.now()-state.startTime)/1000;
    state.chronoLeft = Math.max(0,left);
    $("clock").textContent = "⏱ "+fmtTime(state.chronoLeft);
    if(left<=0){
      state.chronoOver = true; stopTimer();
      toast("⏱ Temps écoulé ! Score : "+targets().filter(s=>foundSet().has(s.name)).length+" / "+targets().length,"ko");
    }
  } else if(state.startTime){
    $("clock").textContent = "⏱ "+fmtTime((Date.now()-state.startTime)/1000);
  }
}
function startClock(){ stopTimer(); timerId=setInterval(tick,500); tick(); }

/* ================= MODES ================= */
function setMode(mode){
  state.mode = mode;
  state.startTime = null; state.chronoOver = false; state.chronoLeft = CHRONO_SECONDS; state.hintsUsed = 0;
  document.querySelectorAll(".modeBtn").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode));
  $("clock").textContent = mode==="chrono"?"⏱ 10:00":"⏱ 00:00";
  $("searchInput").value=""; feedback("","");
  startClock(); render(); persist();
  if(mode==="ligne" && innerWidth<=900) toast("Choisissez d'abord une ligne dans le menu ☰","info");
  if(mode!=="libre") $("searchInput").focus();
}

/* ================= RECHERCHE (autocomplétion) ================= */
let activeIdx = -1, currentMatches = [];
function updateSuggest(){
  const q = norm($("searchInput").value.trim());
  const ul = $("suggest"); ul.innerHTML=""; activeIdx=-1; currentMatches=[];
  if(!q || state.mode==="libre"){ ul.style.display="none"; return; }
  currentMatches = targets().filter(s=>s.norm.startsWith(q)).slice(0,12);
  if(!currentMatches.length){ ul.style.display="none"; return; }
  for(const s of currentMatches){
    const li = document.createElement("li");
    if(foundSet().has(s.name)) li.classList.add("done");
    li.innerHTML = "<span>"+s.name+"</span>";
    const tags = document.createElement("span"); tags.className="sLines";
    for(const l of s.lines){
      const tag = document.createElement("span"); tag.className="lineTag";
      tag.style.background = LINE_COLORS[l];
      tag.style.color = LIGHT_TEXT_LINES.includes(l)?"#12242e":"#fff";
      tag.textContent = l.replace("M",""); tags.appendChild(tag);
    }
    li.appendChild(tags);
    li.onclick = ()=>guess(s.name);
    ul.appendChild(li);
  }
  ul.style.display="block";
}
function bindSearch(){
  $("searchInput").addEventListener("input",updateSuggest);
  $("searchInput").addEventListener("keydown",e=>{
    const ul=$("suggest"), items=[...ul.children];
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){
      e.preventDefault();
      if(!items.length) return;
      activeIdx = (activeIdx + (e.key==="ArrowDown"?1:-1) + items.length) % items.length;
      items.forEach((li,i)=>li.classList.toggle("active",i===activeIdx));
      items[activeIdx].scrollIntoView({block:"nearest"});
    } else if(e.key==="Enter"){
      e.preventDefault();
      if(activeIdx>=0 && items[activeIdx]) guess(currentMatches[activeIdx].name);
      else guess($("searchInput").value);
    } else if(e.key==="Escape"){ ul.style.display="none"; }
  });
  document.addEventListener("click",e=>{
    if(!$("searchWrap").contains(e.target)) $("suggest").style.display="none";
  });
}

/* ================= OPTIONS / BOUTONS ================= */
function bindControls(){
  $("optTracks").onchange = e=>{ state.opts.tracks=e.target.checked; render(); persist(); };
  $("optNames").onchange = e=>{ state.opts.names=e.target.checked; render(); persist(); };
  $("optSlots").onchange = e=>{ state.opts.slots=e.target.checked; render(); persist(); };
  $("hintBtn").onclick = hint;
  $("resetBtn").onclick = ()=>{
    if(!confirm("Réinitialiser la partie en cours ("+state.mode+") ?")) return;
    state.found[state.mode] = new Set();
    state.startTime=null; state.hintsUsed=0; state.chronoOver=false; state.chronoLeft=CHRONO_SECONDS;
    $("winOverlay").classList.remove("show");
    feedback("",""); $("clock").textContent = state.mode==="chrono"?"⏱ 10:00":"⏱ 00:00";
    startClock(); render(); persist();
  };
  document.querySelectorAll(".modeBtn").forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
}

/* ================= PERSISTANCE ================= */
function persist(){
  try{
    localStorage.setItem("metroparis_v1",JSON.stringify({
      mode:state.mode,line:state.line,
      found:Object.fromEntries(Object.entries(state.found).map(([k,v])=>[k,[...v]])),
      opts:state.opts
    }));
  }catch(e){}
}
function restore(){
  try{
    const d = JSON.parse(localStorage.getItem("metroparis_v1")||"null");
    if(!d) return;
    if(d.mode && state.found[d.mode]) state.mode=d.mode;
    if(d.line && LINE_COLORS[d.line]) state.line=d.line;
    for(const k in state.found) if(Array.isArray(d.found && d.found[k])) state.found[k]=new Set(d.found[k]);
    if(d.opts) Object.assign(state.opts,d.opts);
    $("optTracks").checked=state.opts.tracks; $("optNames").checked=state.opts.names; $("optSlots").checked=state.opts.slots;
  }catch(e){}
}

/* ================= DÉMARRAGE ================= */
function startApp(){
  restore();
  document.querySelectorAll(".modeBtn").forEach(b=>b.classList.toggle("active",b.dataset.mode===state.mode));
  bindSearch(); bindControls();
  startClock();
  render();
  setTimeout(()=>map.invalidateSize(),300);
}
