"use strict";
const $ = (q, parent = document) => parent.querySelector(q);
const $$ = (q, parent = document) => [...parent.querySelectorAll(q)];
const board = $("#board"), panel = $("#panel"), root = document.documentElement;
const screenOnly = location.pathname === "/display";
const defaults = { rows: [[["weather",4],["radar",4],["notes",4]],[["news",6],["cameras",6]]], split: 50 };
const widgets = {
  weather:["Weather","cloud","Current conditions and hourly forecast"],
  radar:["Radar","radar","Local precipitation and playback"],
  notes:["Notes","note","Shared, editable sticky notes"],
  news:["Top stories","news","Headlines by topic from BBC News"],
  cameras:["Blink cameras","camera","Two sample camera views"],
  calendar:["Calendar","calendar","Browse the days of each month"]
};
const paths = {
  moon:'<path d="M20.5 14.1A9 9 0 0 1 9.9 3.5a9 9 0 1 0 10.6 10.6Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  full:'<path d="M3.5 9V4h5M15.5 4h5v5m0 6v5h-5m-7 0h-5v-5"/>',
  collapse:'<path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/>',
  layout:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  radar:'<circle cx="12" cy="12" r="9.6"/><path d="M16.8 10A5.2 5.2 0 1 1 14 7.2M12 12l6.6-6.6"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  note:'<path d="M14 21H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8Zm0 0v-5a2 2 0 0 1 2-2h5M8 8h8m-8 4h3"/>',
  news:'<path d="M4 20a2 2 0 0 1-2-2V6h4m0 12a2 2 0 0 1-2 2h15q2 0 2-2V3H6v15Zm4-11h7m-7 4h7m-7 4h3m3 0h1"/>',
  camera:'<rect x="2" y="5" width="13.5" height="14" rx="3"/><path d="m15.5 10 6-3.4v10.8l-6-3.4"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h1m3 0h1m3 0h1"/>',
  plus:'<path d="M5 12h14M12 5v14"/>', minus:'<path d="M5 12h14"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>',
  play:'<path d="M6 3.7q0-1.3 1-0.7L21 12 7 21q-1 .6-1-.7Z" fill="currentColor" stroke="none"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  down:'<path d="m6 9 6 6 6-6"/>', prev:'<path d="m15 6-6 6 6 6"/>', next:'<path d="m9 6 6 6-6 6"/>',
  location:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  pin:'<path d="M7 3h10l-1 8 3 3v1H5v-1l3-3Z" fill="currentColor"/><path d="M12 15v7"/>',
  reset:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>', undo:'<path d="m9 4-6 6 6 6M4 10h10a6 6 0 0 1 6 6v3"/>',
  redo:'<path d="m15 4 6 6-6 6m5-6H10a6 6 0 0 0-6 6v3"/>', check:'<path d="m4 12 5 5L20 6"/>',
  trash:'<path d="M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7"/>',
  grip:'<path d="M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1" stroke-width="3.5"/>',
  cloud:'<path d="M6.5 19a5 5 0 0 1-.5-10 6.5 6.5 0 0 1 12.5 1.8 4.2 4.2 0 0 1-.5 8.2Z"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.2"/><path d="m16 16 5 5"/>'
};
const icon = name => `<svg class="icon icon-${name}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const btn = (action, glyph, title, cls="square") => `<button type="button" class="${cls}" data-act="${action}" aria-label="${title}" title="${title}">${icon(glyph)}</button>`;
const titleBar = (key, controls="") => `<div class="widget-head"><h2 class="widget-title">${icon(widgets[key][1])}${widgets[key][0]}</h2>${controls}</div>`;
let state, draft, past=[], future=[], picked=null, weather, stories=[], frames=[], monthOffset=0;
let toastID, searchID, saving=false, newsID=0, weatherID=0;
const topics=["U.S.","World","Business","Technology","Science"];
const colors=["yellow","mint","blue","rose","lilac"];
const cameras=[["Front door","door"],["Driveway","drive"]];
const fmt = (date,opts) => date.toLocaleString("en-US",opts);
const shortTime = date => fmt(date,{hour:"numeric",minute:"2-digit"});
const clamp = (value,min,max) => Math.max(min,Math.min(max,value));

root.classList.toggle("display",screenOnly);
root.classList.toggle("dark", localStorage.getItem("homeboard-theme")==="dark");
$$("[data-i]").forEach(el=>el.insertAdjacentHTML("afterbegin",icon(el.dataset.i)));

function clock(){
  const now=new Date(), time=shortTime(now).split(/\s+/);
  $("#time").textContent=time[0];
  $("#ampm").textContent=time[1];
  $("#weekday").textContent=fmt(now,{weekday:"long"});
  $("#date").textContent=fmt(now,{month:"long",day:"numeric",year:"numeric"});
}
function appearance(){
  const dark=root.classList.contains("dark");
  const theme=$('[data-act="theme"]'), full=$('[data-act="fullscreen"]');
  theme.innerHTML=icon(dark?"sun":"moon");
  theme.title=dark?"Light mode":"Dark mode";
  theme.setAttribute("aria-label",theme.title);
  full.innerHTML=icon(document.fullscreenElement?"collapse":"full");
  full.title=document.fullscreenElement?"Exit full screen":"Full screen";
  full.setAttribute("aria-label",full.title);
  full.hidden=!document.fullscreenEnabled;
}
function notify(message){
  $("#toast").textContent=message;
  $("#toast").hidden=false;
  clearTimeout(toastID);
  toastID=setTimeout(()=>$("#toast").hidden=true,3800);
}
function modal(title,body,kind=""){
  panel.className=kind;
  panel.innerHTML=`<div class="modal-head"><h2 id="panel-title">${safe(title)}</h2>${btn("close","close","Close","square soft")}</div>${body}`;
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
  $("[autofocus]",panel)?.focus();
}
panel.addEventListener("click",e=>{
  if(e.target!==panel)return;
  const b=panel.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close();
});
panel.addEventListener("close",()=>{
  clearTimeout(searchID);
  stopRadar();
  panel.replaceChildren();
});
function updateWidget(key,html){
  const target=$(`#${key} .body`);
  if(target)target.innerHTML=html;
}
async function request(route,options){
  const result=await fetch("/api/"+route,options);
  const data=await result.json();
  if(!result.ok)throw new Error(data.error || "Unable to load the dashboard.");
  return data;
}
async function save(changes){
  if(saving||screenOnly)return false;
  saving=true;
  try{
    const saved=await request("state",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision:state.revision,changes})});
    const merged=saved.revision!==state.revision+1;
    state=saved;
    if(merged&&!draft){renderBoard();refresh()}
    return true;
  }catch(error){
    if(panel.open){
      let line=$(".form-error",panel);
      if(!line){line=document.createElement("p");line.className="form-error";panel.append(line)}
      line.textContent=error.message;
      line.scrollIntoView({block:"nearest"});
    }else notify(error.message);
    return false;
  }finally{saving=false}
}

function describe(code,day){
  if(code===0)return day?"Sunny":"Clear";
  if(code===1)return day?"Mostly sunny":"Mostly clear";
  if(code===2)return "Partly cloudy";
  if(code===3)return "Overcast";
  if(code<50)return "Fog";
  if(code<60)return "Drizzle";
  if(code<70)return "Rain";
  if(code<80 || code===85 || code===86)return "Snow";
  if(code<90)return "Showers";
  return "Thunderstorms";
}
function skyIcon(code,day){
  const label=describe(code,day);
  let sky="";
  if(code<3)sky=day?'<circle fill="#ffd34e" cx="20" cy="18" r="9.5"/><path stroke="#ffd34e" stroke-width="2.6" d="M20 2v3m0 26v3M4 18h3m26 0h3M8.7 6.7l2.1 2.1m18.4 18.4 2.1 2.1m-22.6 0 2.1-2.1M29.2 8.8l2.1-2.1"/>':'<path fill="var(--cloud,#789ac3)" d="M16 3a15 15 0 1 0 19 20A15 15 0 0 1 16 3Z"/><path fill="#ffdc77" d="m28 3 1.8 5.2L35 10l-5.2 1.8L28 17l-1.8-5.2L21 10l5.2-1.8Z"/>';
  let cloud="";
  if(code>0){
    cloud='<path fill="var(--cloud,#92b2cf)" d="M10 24a7 7 0 0 1-.6-14 10.5 10.5 0 0 1 20.2 1A6.5 6.5 0 1 1 31 24Z"/>';
    if(code<3){
      sky=`<g transform="translate(8 0) scale(.76)">${sky}</g>`;
      cloud=`<g transform="translate(0 11) scale(.82)">${cloud}</g>`;
    }else if(code===3)cloud=`<g transform="translate(10 1) scale(.77)" opacity=".55">${cloud}</g><g transform="translate(-1 7) scale(.93)">${cloud}</g>`;
    else if(code<50)cloud+='<path stroke="var(--cloud,#92b2cf)" stroke-width="2.2" d="M6 28h26M12 33h23"/>';
    else if(code>=95)cloud+='<path fill="#ffcc3d" d="m22 17-9 11h6l-2 8 11-13h-7Z"/>';
    else if(label==="Snow")cloud+='<path stroke="var(--cloud,#92b2cf)" stroke-width="3.5" d="M11 29h0m9 4h0m9-4h0"/>';
    else cloud+='<path stroke="var(--rain,#3097cf)" stroke-width="3" d="m13 28-2 4m10-4-2 6m10-6-2 4"/>';
  }
  return `<svg viewBox="0 0 40 35" role="img" aria-label="${label}" stroke-linecap="round">${sky}${cloud}</svg>`;
}
function renderRain(){
  const chart=$("#rain-hour"), data=weather?.minutely_15;
  if(!chart)return;
  chart.hidden=true;
  if(!Array.isArray(data?.time))return;
  const now=Math.floor((Date.now()/1000+weather.utc_offset_seconds)/60);
  const periods=[];
  let covered=0;
  for(const [i,time] of data.time.entries()){
    const end=Date.parse(time+"Z")/60000-now;
    const start=Math.max(0,end-15), until=Math.min(end,60);
    if(start>=until)continue;
    const rain=data.rain?.[i], showers=data.showers?.[i];
    if(start!==covered||!Number.isFinite(rain)||!Number.isFinite(showers)||rain<0||showers<0)return;
    periods.push({start,until,amount:rain+showers});
    covered=until;
  }
  const wet=periods.filter(p=>p.amount>0);
  if(covered!==60||!wet.length)return;
  const peak=Math.max(2.5,...wet.map(p=>p.amount));
  const bars=periods.map(p=>`<i style="flex:${p.until-p.start};height:${100*Math.sqrt(p.amount/peak)}%"></i>`).join("");
  const summary=wet.map(p=>`${p.start} to ${p.until} minutes, ${Number(p.amount.toFixed(2))} mm per 15 minutes`).join(". ");
  chart.setAttribute("aria-label","Rain in the next hour. "+summary);
  chart.innerHTML=`<b><svg viewBox="0 0 16 20" fill="currentColor" aria-hidden="true"><path d="M8 0C7 3 1 9 1 13a7 7 0 0 0 14 0C15 9 9 3 8 0Z"/></svg>Rain</b>
    <div><div>${bars}</div><span>Now</span><span>15m</span><span>30m</span><span>45m</span><span>60m</span></div>`;
  chart.hidden=false;
}
function renderWeather(){
  if(!weather||!$("#weather"))return;
  const {current:c,daily:d,hourly:h}=weather;
  const start=h.time.findIndex(t=>t.slice(0,13)===c.time.slice(0,13));
  const offset=$(".hourly")?.scrollLeft||0;
  const hours=h.time.slice(start,start+24).map((iso,i)=>{
    const hour=Number(iso.slice(11,13)), pos=start+i, chance=h.precipitation_probability[pos];
    return `<span class="hour"><span>${i?(hour%12||12)+(hour>=12?"PM":"AM"):"Now"}</span>
      ${skyIcon(i?h.weather_code[pos]:c.weather_code,i?h.is_day[pos]:c.is_day)}
      <small>${chance>=20?chance+"%":""}</small>
      <strong>${Math.round(i?h.temperature_2m[pos]:c.temperature_2m)}°</strong></span>`;
  }).join("");
  const sunTimes=[["Sunrise",d.sunrise[0]],["Sunset",d.sunset[0]]].map(([label,iso])=>{
    if(!iso)return "";
    const hour=Number(iso.slice(11,13));
    return `<time datetime="${safe(iso)}"><svg role="img" aria-label="${label}" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M7 18a7 7 0 0 1 14 0Z" fill="currentColor" stroke="none"/>
      <path d="M2 21h24M2.5 16l2 .3M23.5 16.3l2-.3M5.5 9.5 7 11m14 0 1.5-1.5"/>
      <path d="${label==="Sunrise"?"M14 9V2m-3.5 3.5L14 2l3.5 3.5":"M14 2v7m-3.5-3.5L14 9l3.5-3.5"}"/>
    </svg>${hour%12||12}:${safe(iso.slice(14,16))} ${hour>=12?"PM":"AM"}</time>`;
  }).join("");
  const sky=c.weather_code<2?"clear":c.weather_code===2?"partly":c.weather_code<50?"cloudy":"precipitation";
  $("#weather").classList.toggle("night",!c.is_day);
  updateWidget("weather",`<div class="weather-sky" data-sky="${sky}" aria-hidden="true"></div>
    <button class="weather-scene" data-act="forecast" aria-label="Open weather forecast for ${safe(state.place.name)}" aria-describedby="weather-temp weather-condition weather-range weather-sun">
      <span>
        <span class="place"><span>${safe(state.place.name)}</span><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M17.7 1.3a.8.8 0 0 1 1 1L11.7 18a.9.9 0 0 1-1.7-.3l-.7-7-7-.7A.9.9 0 0 1 2 8.3Z"/></svg></span>
        <span class="temp" id="weather-temp">${Math.round(c.temperature_2m)}°</span>
      </span>
      <span>${skyIcon(c.weather_code,c.is_day)}
        <span class="condition" id="weather-condition">${describe(c.weather_code,c.is_day)}</span>
        <span class="highlow" id="weather-range">H:${Math.round(d.temperature_2m_max[0])}° &nbsp;L:${Math.round(d.temperature_2m_min[0])}°</span>
        <span id="weather-sun">${sunTimes}</span>
      </span>
    </button><div id="rain-hour" role="img" hidden></div>
    <div class="hour-row" role="group" aria-label="Hourly forecast">
      ${btn("earlierHours","prev","Earlier hours","hour-nav")}
      <button data-act="forecast" class="hourly" aria-label="See seven-day forecast">${hours}</button>
      ${btn("laterHours","next","Later hours","hour-nav")}
    </div>`);
  renderRain();
  const row=$(".hourly");
  row.onscroll=()=>{
    row.previousElementSibling.disabled=row.scrollLeft<=1;
    row.nextElementSibling.disabled=row.scrollLeft+row.clientWidth>=row.scrollWidth-1;
  };
  row.scrollTo({left:offset,behavior:"instant"});
  row.onscroll();
  let dragged=false;
  row.onpointerdown=e=>{
    dragged=false;
    if(e.pointerType!=="mouse"||e.button!==0)return;
    const left=row.scrollLeft;
    row.setPointerCapture(e.pointerId);
    row.onpointermove=move=>{
      const dx=e.clientX-move.clientX;
      if(!dragged&&Math.abs(dx)<5)return;
      dragged=true;
      row.style.scrollSnapType="none";
      row.scrollTo({left:left+dx,behavior:"instant"});
    };
  };
  row.onlostpointercapture=()=>{
    row.onpointermove=null;
    row.style.scrollSnapType="";
  };
  row.onclick=e=>{if(dragged&&e.detail)e.stopPropagation()};
}
function forecast(){
  const {daily:d,current:c}=weather;
  modal(state.place.name,`<div class="label-row"><h3>7-day forecast</h3><button class="text-btn admin" data-act="location">${icon("location")}Change city</button></div>
    <div class="metrics"><div><small>Feels like</small>${Math.round(c.apparent_temperature)}°F</div><div><small>Humidity</small>${c.relative_humidity_2m}%</div><div><small>Wind</small>${Math.round(c.wind_speed_10m)} mph</div></div>
    <div class="days">${d.time.map((date,i)=>`<div><b>${i?fmt(new Date(date+"T12:00"),{weekday:"short"}):"Today"}</b>${skyIcon(d.weather_code[i],1)}<span>${describe(d.weather_code[i],1)}</span><small>${d.precipitation_probability_max[i]??0}%</small><b>${Math.round(d.temperature_2m_max[i])}°</b><span>${Math.round(d.temperature_2m_min[i])}°</span></div>`).join("")}</div>
    <div class="attribution">Weather by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> · ${safe(c.time.slice(11))} local time</div>`);
}
function choosePlace(){
  modal("Weather location",`<label class="field">City or ZIP code<input autocomplete="off" type="search" id="query" autofocus placeholder="Search cities"></label><div class="subtle" id="results">Weather and radar use the same location.</div><div class="attribution">Search by Open-Meteo · GeoNames</div>`);
  let serial=0;
  $("#query").oninput=e=>{
    const q=e.target.value.trim(), n=++serial, results=$("#results");
    clearTimeout(searchID);
    results.textContent=q.length>1?"Searching…":"Enter at least two characters.";
    if(q.length<2)return;
    searchID=setTimeout(async()=>{
      try{
        const places=await request("places?q="+encodeURIComponent(q));
        if(n!==serial)return;
        results.textContent=places.length?"":"No matches. Try another city.";
        places.forEach(p=>{
          const option=document.createElement("button");
          option.textContent=p.name;
          option.onclick=async()=>{
            if(await save({place:p})){
              panel.close(); weather=null; zoom=8; renderBoard(); loadWeather();
              notify("Weather and radar location updated");
            }
          };
          results.append(option);
        });
      }catch{results.textContent="City search is unavailable. Try again."}
    },300);
  };
}


let zoom=8, frameIndex=-1, radarTimer;
function radarView(big=false){
  return `<div class="map">
      <div class="tiles"></div><div class="precip"></div><span class="location-dot"></span>
      ${big?"":'<button class="map-click" data-act="map" aria-label="Expand radar"></button>'}
      <div class="map-tools">${btn("zoomIn","plus","Zoom in","zoom") + btn("zoomOut","minus","Zoom out","zoom")}</div>
      <div class="credits"><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a target="_blank" rel="noopener" href="https://www.rainviewer.com/">Radar by RainViewer</a></div>
    </div>
    <div class="radar-range">${btn("play","play","Play radar")}
      <input class="track" aria-label="Radar time" type="range" min="0" max="${Math.max(0,frames.length-1)}" value="${Math.max(0,frameIndex)}">
      <output></output>
    </div>`;
}
const mapWatch=new ResizeObserver(entries=>entries.forEach(({target})=>drawMap(target)));
function drawMap(map){
  const w=map.clientWidth,h=map.clientHeight;
  if(!w||!h)return;
  const {lat,lon}=state.place;
  const x=(lon+180)/360;
  const y=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2;
  const layers=[[$(".tiles",map),zoom,"https://tile.openstreetmap.org",""]];
  if(frames[frameIndex]){
    layers.push([$(".precip",map),Math.min(zoom,7),"https://tilecache.rainviewer.com"+frames[frameIndex].path+"/512","/2/1_1"]);
  }
  for(const [layer,level,url,suffix] of layers){
    const key=[w,h,x,y,zoom,url].join();
    if(layer.dataset.key===key)continue;
    layer.dataset.key=key;
    const world=2**level, side=256*2**(zoom-level);
    const left=Math.round(w/2-x*world*side), top=Math.round(h/2-y*world*side);
    const fragment=document.createDocumentFragment();
    delete layer.dataset.failed;
    for(let i=Math.floor(-left/side);i<(w-left)/side;i++){
      for(let j=Math.max(0,Math.floor(-top/side));j<Math.min(world,(h-top)/side);j++){
        const img=new Image();
        img.alt="";img.draggable=false;
        img.style.cssText=`left:${left+i*side}px;top:${top+j*side}px;width:${side}px;height:${side}px`;
        img.onerror=()=>{
          if(layer.dataset.key===key){
            img.hidden=true;
            layer.dataset.failed=suffix?"Radar image unavailable":"Map image unavailable";
            delete layer.dataset.key;
          }
        };
        img.src=`${url}/${level}/${(i+world)%world}/${j}${suffix}.png`;
        fragment.append(img);
      }
    }
    layer.replaceChildren(fragment);
  }
  $('[data-act="zoomIn"]',map).disabled=zoom>=10;
  $('[data-act="zoomOut"]',map).disabled=zoom<=5;
}
function frame(){
  $$(".map").forEach(drawMap);
  $$(".radar-range").forEach(range=>{
    const track=$(".track",range), play=$("button",range), f=frames[frameIndex];
    track.max=Math.max(0,frames.length-1);
    track.value=Math.max(0,frameIndex);
    track.disabled=play.disabled=frames.length<2;
    track.style.setProperty("--pct",(frames.length>1?frameIndex*100/(frames.length-1):0)+"%");
    play.innerHTML=icon(radarTimer?"pause":"play");
    play.title=radarTimer?"Pause radar":"Play radar";
    play.setAttribute("aria-label",play.title);
    const text=f?shortTime(new Date(f.time*1000)):"Loading";
    $("output",range).textContent=text;
    track.setAttribute("aria-valuetext",text);
  });
}
function stopRadar(){
  clearInterval(radarTimer);radarTimer=null;frame();
}
function toggleRadar(){
  if(radarTimer)return stopRadar();
  const next=()=>{frameIndex=(frameIndex+1)%frames.length;frame()};
  radarTimer=setInterval(next,920);next();
}
document.addEventListener("input",e=>{
  if(e.target.matches(".track")){frameIndex=Number(e.target.value);stopRadar()}
});

function renderNotes(){
  const count=state.notes.length;
  const list=state.notes.map((note,i)=>`<button class="note" data-color="${note.color}" data-note="${i}">
    ${note.pinned?icon("pin"):""}<b>${safe(note.title)}</b>${note.text?`<span>${safe(note.text)}</span>`:""}</button>`).join("");
  updateWidget("notes",titleBar("notes",btn("addNote","plus","New note","square colored admin"))+
    (count?`<div class="notes scroll">${list}</div>`:`<div class="empty">${icon("note")}No notes yet<button class="text-btn admin" data-act="addNote">Add a note</button></div>`));
}
function noteEditor(i){
  const old=state.notes[i];
  const note=old||{title:"",text:"",color:colors[state.notes.length%5],pinned:false};
  if(screenOnly){
    modal(note.title,`<p class="reader">${safe(note.text)}</p>`); return;
  }
  modal(old?"Edit note":"New note",`<form id="note-form">
    <label class="field">Title<input required maxlength="65" autofocus name="title" placeholder="Note title" value="${safe(note.title)}"></label>
    <label class="field">Details<textarea name="text" rows="4" maxlength="1000" placeholder="What do you want to remember?">${safe(note.text)}</textarea></label>
    <div class="label-row note-options"><div class="swatches">${colors.map(c=>`<label data-color="${c}" title="${c}"><input type="radio" name="color" aria-label="${c}" value="${c}" ${c===note.color?"checked":""}>${icon("check")}</label>`).join("")}</div>
    <label class="pin-choice"><input type="checkbox" name="pin" ${note.pinned?"checked":""}>Pin to top</label></div>
    <div class="form-actions">${old?btn("delete","trash","Delete note","square delete"):""}<button type="button" class="quiet" data-act="close">Cancel</button><button class="primary">Save note</button></div>
    </form>`);
  if(old)$('[data-act="delete"]').onclick=()=>{
    modal("Delete note?",`<p class="reader">${safe(note.title)}</p><div class="form-actions"><button id="keep" class="quiet">Keep note</button><button class="danger" id="remove">Delete note</button></div>`);
    $("#keep").onclick=()=>noteEditor(i);
    $("#remove").onclick=async()=>{
      if(await save({notes:state.notes.filter((_,n)=>n!==i)})){
        panel.close();renderNotes();notify("Note deleted");
      }
    };
  };
  $("#note-form").onsubmit=async e=>{
    e.preventDefault();
    const data=new FormData(e.target);
    const value={title:data.get("title").trim(),text:data.get("text").trim(),color:data.get("color"),pinned:data.has("pin")};
    if(!value.title){$('[name=title]').focus();return}
    const notes=state.notes.slice();
    if(old)notes[i]=value;else notes.unshift(value);
    notes.sort((a,b)=>Number(b.pinned)-Number(a.pinned));
    if(await save({notes})){panel.close();renderNotes();notify("Note saved")}
  };
}
function elapsed(t){
  const seconds=Date.now()/1000-t;
  if(seconds<60)return "Just now";
  if(seconds<3600)return Math.floor(seconds/60)+" min ago";
  if(seconds<86400)return Math.floor(seconds/3600)+" hr ago";
  return fmt(new Date(t*1000),{month:"short",day:"numeric"});
}
function renderNews(){
  const selector=`<label class="select"><select aria-label="News topic" style="--select-width:${Math.max(6,state.topic.length*.61+3.5)}em">${topics.map(t=>`<option ${state.topic===t?"selected":""}>${t}</option>`).join("")}</select>${icon("down")}</label>`;
  const list=stories.map((story,i)=>`<button data-story="${i}" class="story"><span class="story-image">${icon("news")}${story.image?`<img alt="" loading="lazy" src="${safe(story.image)}">`:""}</span><span class="story-text"><b>${safe(story.title)}</b><small><span>BBC News</span> · ${elapsed(story.published)}</small></span></button>`).join("");
  updateWidget("news",titleBar("news",selector)+(list?`<div class="stories scroll">${list}</div>`:'<div class="empty">Loading headlines…</div>'));
}
function readStory(i){
  const s=stories[i];
  modal("BBC News",`<div class="subtle">${state.topic} · ${elapsed(s.published)}</div><h3 class="headline">${safe(s.title)}</h3><p class="reader">${safe(s.summary)}</p>
  <div class="form-actions"><button data-story="${(i+1)%stories.length}" class="secondary">Next story</button><a class="button primary" target="_blank" rel="noopener noreferrer" href="${safe(s.link)}">Read on BBC</a></div>`);
}
document.addEventListener("error",e=>{if(e.target.matches?.(".story-image img"))e.target.remove()},true);
document.addEventListener("change",async e=>{
  if(e.target.matches("#news select")){
    const topic=e.target.value;
    if(screenOnly)state.topic=topic;
    else if(!await save({topic})){e.target.value=state.topic;return}
    stories=[];renderNews();loadNews();
  }
});
function renderCameras(){
  updateWidget("cameras",titleBar("cameras",'<span class="small-tag">Sample images</span>')+
    `<div class="cameras">${cameras.map(([name,key],i)=>`<button class="camera" data-camera="${i}" aria-label="Expand ${name} sample"><img alt="" src="/${key}.png"><span class="cam-meta">${name}${icon("full")}</span></button>`).join("")}</div>`);
}
function showCamera(i){
  modal(cameras[i][0],`<img alt="Simulated view of the ${cameras[i][0]}" src="/${cameras[i][1]}.png"><div class="label-row"><span class="subtle">Sample image · Blink is not connected</span><button class="secondary" data-camera="${1-i}">${cameras[1-i][0]}</button></div>`,"wide photo");
}
function renderCalendar(){
  const now=new Date(), month=new Date(now.getFullYear(),now.getMonth()+monthOffset,1);
  const length=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const days=[..."SMTWTFS"].map(d=>`<b>${d}</b>`).join("")+"<i></i>".repeat(month.getDay())+
    Array.from({length},(_,i)=>`<span class="${!monthOffset&&i+1===now.getDate()?"today":""}">${i+1}</span>`).join("");
  updateWidget("calendar",`<div class="widget-head"><h2 class="widget-title">${icon("calendar")}${fmt(month,{month:"long",year:"numeric"})}</h2><div class="pair">${btn("prev","prev","Previous month")}<button class="today-action" data-act="today">Today</button>${btn("next","next","Next month")}</div></div><div class="month">${days}</div>`);
}
function errorView(key){
  updateWidget(key,titleBar(key)+`<div class="empty">${widgets[key][0]} unavailable<button class="text-btn" data-retry="${key}">Try again</button>${key==="weather"?'<button class="text-btn admin" data-act="location">Change city</button>':""}</div>`);
}
async function loadWeather(){
  const id=++weatherID;
  try{
    const data=await request("weather");
    if(id!==weatherID)return;
    weather=data;renderWeather();
  }catch{if(id===weatherID)errorView("weather")}
}
async function loadNews(){
  const id=++newsID;
  try{
    const data=await request("news?topic="+encodeURIComponent(state.topic));
    if(id!==newsID)return;
    if(!data.length)throw new Error();
    const prev=$("#news .stories")?.scrollTop||0;
    stories=data;renderNews();
    if($("#news .stories"))$("#news .stories").scrollTop=prev;
  }catch{if(id===newsID)errorView("news")}
}
async function loadRadar(){
  try{
    const data=await request("radar");
    if(!data.length)throw new Error();
    frames=data;frameIndex=frames.length-1;
    if($("#radar")&&!$("#radar .map"))renderRadar();
    frame();
  }catch{
    stopRadar();frames=[];errorView("radar");
  }
}
function renderRadar(){
  updateWidget("radar",titleBar("radar",`<div class="pair"><span class="radar-place">${safe(state.place.name.split(",")[0])}</span>${btn("map","full","Expand radar")}</div>`)+radarView());
  if($("#radar .map"))mapWatch.observe($("#radar .map"));
  frame();
}


const hint=matchMedia("(max-width:900px)").matches?"Drag or tap two cards to swap them.":"Drag cards to swap them. Drag dividers to resize.";
const findSlot=(id,layout=draft)=>{
  const r=layout.rows.findIndex(row=>row.some(([key])=>key===id));
  return [r,layout.rows[r].findIndex(([key])=>key===id)];
};
function applySizes(){
  const layout=draft||state.layout;
  $$(".row",board).forEach((el,i)=>{
    el.style.flex=`${i===0?layout.split:100-layout.split} 1 0px`;
    el.style.gridTemplateColumns=layout.rows[i].map(([,w])=>`minmax(0,${w}fr)`).join(" ");
  });
}
function controls(){
  $("#editor").hidden=!draft;
  root.classList.toggle("editing",!!draft);
  $('[data-act="undo"]').disabled=!past.length;
  $('[data-act="redo"]').disabled=!future.length;
  $("#hint").textContent=picked?`Select another card to swap with ${widgets[picked][0]}.`:hint;
  $$(".widget").forEach(w=>w.classList.toggle("picked",w.id===picked));
}
function renderBoard(){
  mapWatch.disconnect();
  const layout=draft||state.layout;
  picked=null;
  board.innerHTML=layout.rows.map((row,r)=>`<section class="row" aria-label="Row ${r+1}">${row.map(([id,w],i)=>{
    const label=widgets[id][0];
    const editing=draft?`<button class="shield" data-pick="${id}" aria-label="Move ${label}"><span>${icon("grip")}${label}</span></button>
      <button class="remove-card" data-hide="${id}" aria-label="Hide ${label}" title="Hide ${label}">${icon("minus")}</button>
      ${i<row.length-1?`<div class="divider col-split" tabindex="0" role="separator" aria-label="Resize ${label} horizontally" aria-orientation="vertical" data-cell="${r},${i}"></div>`:""}`:"";
    return `<article class="widget ${id}-widget" id="${id}" aria-label="${label}"><div class="body" ${draft?"inert":""}><div class="empty">Loading ${label.toLowerCase()}…</div></div>${editing}</article>`;
  }).join("")}${draft&&layout.rows.length===2&&!r?'<div class="divider row-split" tabindex="0" role="separator" aria-label="Resize row heights" aria-orientation="horizontal" data-cell="height"></div>':""}</section>`).join("");
  applySizes();controls();
  renderWeather();renderNews();renderNotes();renderCameras();renderCalendar();
  if($("#radar"))renderRadar();
  if(draft){
    if($("#weather")&&!weather)loadWeather();
    if($("#news")&&!stories.length)loadNews();
    if($("#radar")&&!frames.length)loadRadar();
  }
  board.setAttribute("aria-busy","false");
}
function startEdit(){
  stopRadar();
  draft=structuredClone(state.layout);past=[];future=[];
  renderBoard();
  if(location.pathname!=="/editor")history.replaceState(null,"","/editor");
}
function endEdit(){
  draft=null;past=[];future=[];
  history.replaceState(null,"","/");
  renderBoard();refresh();
}
function remember(previous){
  past.push(previous);if(past.length>40)past.shift();
  future=[];controls();
}
function revise(change){
  const before=structuredClone(draft);
  change();
  if(JSON.stringify(before)!==JSON.stringify(draft))remember(before);
  renderBoard();
}
function move(from,to,edge=""){
  if(from===to)return;
  const [ri,ci]=findSlot(from),[rj,cj]=findSlot(to);
  revise(()=>{
    const a=draft.rows[ri],b=draft.rows[rj];
    if(edge&&ri!==rj&&b.length<3){
      const [cell]=a.splice(ci,1);
      b.splice(cj+(edge==="after"?1:0),0,cell);
      for(const row of [a,b])row.forEach(c=>c[1]=12/row.length);
      draft.rows=draft.rows.filter(row=>row.length);
    }else{
      a[ci][0]=to;b[cj][0]=from;
    }
  });
}
function toggleWidget(key){
  const present=draft.rows.flat().some(([id])=>id===key);
  if(present&&draft.rows.flat().length===1){notify("Keep at least one widget");return}
  revise(()=>{
    if(present){
      const [r,i]=findSlot(key),row=draft.rows[r];
      row.splice(i,1);row.forEach(c=>c[1]=12/row.length);
      if(!row.length)draft.rows.splice(r,1);
    }else{
      if(draft.rows.length===1&&draft.rows[0].length>=2)draft.rows.push([]);
      const row=draft.rows.reduce((a,b)=>a.length<b.length?a:b);
      row.push([key,0]);row.forEach(c=>c[1]=12/row.length);
    }
  });
}
function chooser(){
  const active=draft.rows.flat().map(([id])=>id);
  modal("Widgets",`<p class="subtle">Choose what appears on your home screen.</p><div class="catalog">${Object.entries(widgets).map(([key,[title,glyph,detail]])=>`<button data-toggle="${key}" aria-pressed="${active.includes(key)}" ${active.length===1&&active.includes(key)?"disabled":""}><span class="catalog-icon">${icon(glyph)}</span><span><b>${title}</b><small>${detail}</small></span><span class="switch"></span></button>`).join("")}</div><div class="form-actions"><button data-act="close" class="primary">Done</button></div>`);
}
function resize(cell,from,dx,dy){
  if(cell==="height"){
    const max=clamp(100-230/board.clientHeight*100,50,68);
    draft.split=Math.round(clamp(from.split+100*dy/board.clientHeight,100-max,max));
  }else{
    const [r,i]=cell.split(",").map(Number);
    const row=from.rows[r],total=row[i][1]+row[i+1][1];
    const w=board.clientWidth-(row.length-1)*parseFloat(getComputedStyle(board).gap);
    const min=Math.min(total/2,Math.max(3,Math.min(4,12*285/w)));
    const size=Number(clamp(row[i][1]+dx*12/w,min,total-min).toFixed(3));
    draft.rows[r][i][1]=size;draft.rows[r][i+1][1]=+(total-size).toFixed(3);
  }
  applySizes();
}
let action=null, ignoreClick=false;
board.addEventListener("pointerdown",e=>{
  if(!draft||e.button!==0||action)return;
  const handle=e.target.closest(".divider,.shield");
  if(!handle)return;
  ignoreClick=false;
  action={handle,from:handle.dataset.pick,cell:handle.dataset.cell,original:structuredClone(draft),x:e.clientX,y:e.clientY,id:e.pointerId};
  handle.setPointerCapture(e.pointerId);
});
board.addEventListener("pointermove",e=>{
  const a=action;
  if(!a||a.id!==e.pointerId)return;
  const dx=e.clientX-a.x,dy=e.clientY-a.y;
  if(!a.moved&&Math.hypot(dx,dy)<5)return;
  a.moved=true;
  if(a.cell){
    a.handle.classList.add("active");resize(a.cell,a.original,dx,dy);
    return;
  }
  if(!a.ghost){
    a.ghost=document.createElement("span");a.ghost.className="drag-ghost";
    a.ghost.innerHTML=icon(widgets[a.from][1])+widgets[a.from][0];
    document.body.append(a.ghost);
    a.handle.closest("article").classList.add("dragging");
  }
  a.ghost.style.transform=`translate(${e.clientX+12}px,${e.clientY+12}px)`;
  const target=document.elementFromPoint(e.clientX,e.clientY)?.closest(".widget");
  if(a.target)delete a.target.dataset.drop;
  a.target=target&&target.id!==a.from?target:null;a.edge="";
  if(!a.target)return;
  const rect=target.getBoundingClientRect(),pct=(e.clientX-rect.left)/rect.width;
  const [r]=findSlot(target.id);
  if(r!==findSlot(a.from)[0]&&draft.rows[r].length<3)a.edge=pct<.21?"before":pct>.79?"after":"";
  target.dataset.drop=a.edge||"swap";
  $("#hint").textContent=a.edge?`Insert ${a.edge} ${widgets[target.id][0]}`:`Swap with ${widgets[target.id][0]}`;
});
function finishAction(e,cancel=false){
  const a=action;
  if(!a||e.pointerId!==a.id)return;
  action=null;
  a.handle.classList.remove("active");
  a.ghost?.remove();
  a.handle.closest(".widget")?.classList.remove("dragging");
  if(a.target)delete a.target.dataset.drop;
  if(!a.moved)return;
  ignoreClick=true;setTimeout(()=>ignoreClick=false,20);
  if(cancel){draft=a.original;renderBoard();return}
  if(a.cell){
    if(JSON.stringify(a.original)!==JSON.stringify(draft))remember(a.original);
  }else if(a.target)move(a.from,a.target.id,a.edge);
  controls();
}
board.addEventListener("pointerup",e=>finishAction(e));
board.addEventListener("pointercancel",e=>finishAction(e,true));
board.addEventListener("lostpointercapture",e=>finishAction(e,true));
document.addEventListener("keydown",e=>{
  if(!draft||panel.open||action)return;
  if(e.key==="Escape"){
    if(picked){picked=null;controls()}else endEdit();
  }else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="z"){
    e.preventDefault();$(e.shiftKey?'[data-act="redo"]':'[data-act="undo"]').click();
  }else if(e.target.matches(".divider")&&e.key.startsWith("Arrow")){
    e.preventDefault();
    const before=structuredClone(draft);
    resize(e.target.dataset.cell,before,e.key==="ArrowLeft"?-32:e.key==="ArrowRight"?32:0,e.key==="ArrowUp"?-20:e.key==="ArrowDown"?20:0);
    if(JSON.stringify(before)!==JSON.stringify(draft))remember(before);
  }
});
document.addEventListener("click",async e=>{
  const b=e.target.closest("button");
  if(!b||b.disabled||ignoreClick||!state)return;
  const d=b.dataset;
  if(d.pick){
    if(picked&&picked!==d.pick)move(picked,d.pick);
    else {picked=picked?null:d.pick;controls()}
    return;
  }
  if(d.hide)return toggleWidget(d.hide);
  if(d.toggle){toggleWidget(d.toggle);chooser();return}
  if(d.note!==undefined)return noteEditor(Number(d.note));
  if(d.camera!==undefined)return showCamera(Number(d.camera));
  if(d.story!==undefined)return readStory(Number(d.story));
  if(d.retry)return refresh();
  switch(d.act){
    case "theme":
      root.classList.toggle("dark");
      localStorage.setItem("homeboard-theme",root.classList.contains("dark")?"dark":"light");appearance();break;
    case "fullscreen":
      try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen()}
      catch{notify("Use your browser’s full-screen control")}break;
    case "forecast":forecast();break;
    case "earlierHours":case "laterHours":{
      const row=$(".hourly");
      row.scrollBy(d.act==="laterHours"?row.clientWidth:-row.clientWidth,0);
      break;
    }
    case "location":choosePlace();break;
    case "map":
      modal("Radar · "+state.place.name,radarView(true),"wide large-radar");
      mapWatch.observe($(".map",panel));frame();break;
    case "play":toggleRadar();break;
    case "zoomIn":case "zoomOut":zoom=clamp(zoom+(d.act==="zoomIn"?1:-1),5,10);frame();break;
    case "close":panel.close();break;
    case "addNote":noteEditor(-1);break;
    case "next":case "prev":case "today":monthOffset=d.act==="today"?0:monthOffset+(d.act==="next"?1:-1);renderCalendar();break;
    case "edit":startEdit();break;
    case "widgets":chooser();break;
    case "reset":revise(()=>draft=structuredClone(defaults));break;
    case "undo":if(past.length){future.push(draft);draft=past.pop();renderBoard()}break;
    case "redo":if(future.length){past.push(draft);draft=future.pop();renderBoard()}break;
    case "cancel":endEdit();break;
    case "save":
      if(await save({layout:draft})){endEdit();notify("Layout saved")}
      break;
  }
});
function refresh(){
  if($("#weather"))loadWeather();
  if($("#news"))loadNews();
  if($("#radar")&&!radarTimer)loadRadar();
}
async function sync(){
  if(document.hidden||draft||panel.open||saving)return;
  try{
    const latest=await request("state");
    if(draft||panel.open||saving||latest.revision===state?.revision)return;
    const initial=!state;
    if(!initial&&latest.topic!==state.topic)stories=[];
    if(!initial&&JSON.stringify(latest.place)!==JSON.stringify(state.place)){weather=null;zoom=8}
    state=latest;
    if(initial&&location.pathname==="/editor")startEdit();else {renderBoard();refresh()}
  }catch(error){
    if(!state)board.innerHTML='<div class="empty">Waiting for Homeboard…</div>';
  }
}
clock();appearance();sync();
document.addEventListener("fullscreenchange",appearance);
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){stopRadar();return}
  clock();sync();if(state&&!draft)refresh();
});
setInterval(clock,10000);
setInterval(renderRain,60000);
setInterval(sync,5000);
setInterval(()=>{if(state&&!draft&&!document.hidden){refresh();renderCalendar()}},5*60*1000);

