"use strict";
const $ = (q, parent = document) => parent.querySelector(q);
const $$ = (q, parent = document) => [...parent.querySelectorAll(q)];
const board = $("#board"), dock = $("#dock"), panel = $("#panel"), root = document.documentElement;
const screenOnly = location.pathname === "/display";
const defaults = { rows: [[["weather",4],["radar",4],["notes",4]],[["timer",4],["cameras",4],["upcoming",4]]], split: 50 };
const widgets = {
  weather:["Weather","cloud","Current conditions and hourly forecast"],
  radar:["Radar","radar","Local precipitation and playback"],
  notes:["Notes","note","Shared, editable sticky notes"],
  lights:["Lights","bulb","See and switch household lights"],
  timer:["Timer","timer","Two countdowns or alarms on this screen"],
  climate:["Thermostat & Fan","thermometer","Google Nest and Living Room Fan controls"],
  cameras:["Blink cameras","camera","Latest snapshots and live video on tap"],
  upcoming:["Up Next","list","Next four household calendar events"],
  calendar:["Calendar","calendar","Household events and notes by text"]
};
const pages={
  home:["Home","home"],all:["All Widgets","grid"],calendar:widgets.calendar,music:["Music","music"],
  climate:["Climate","thermometer"],lights:widgets.lights,weather:["Weather","weather"],radar:widgets.radar,
  notes:widgets.notes,timer:widgets.timer,cameras:["Cameras","camera"],upcoming:widgets.upcoming,settings:["Settings","gear"]
};
const linkedPages=["music","calendar","lights","all","climate"];
let beforeAll="home";
const paths = {
  mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/>',
  bulb:'<path d="M9 17c0-3.5-4-4.2-4-9a7 7 0 0 1 14 0c0 4.8-4 5.5-4 9Z"/><path d="M9.5 20h5m-4 2.5h3"/>',
  people:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 5a3.5 3.5 0 0 1 0 6.5M18 14a6 6 0 0 1 4 5v1"/>',
  music:'<path d="M9 18V5l12-3v13M9 9l12-3"/><ellipse cx="5.5" cy="18.5" rx="3.5" ry="2.5"/><ellipse cx="17.5" cy="15.5" rx="3.5" ry="2.5"/>',
  grid:'<g fill="currentColor" stroke="none">'+[3,10,17].flatMap(x=>[3,10,17].map(y=>`<rect x="${x}" y="${y}" width="4" height="4" rx="1"/>`)).join("")+'</g>',
  list:'<path d="M10 5h11M10 12h11M10 19h11"/><circle cx="4" cy="5" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="19" r="1"/>',
  home:'<path d="m2.5 10.5 8.2-7.1a2 2 0 0 1 2.6 0l8.2 7.1M5 9v10a2 2 0 0 0 2 2h3v-7h4v7h3a2 2 0 0 0 2-2V9"/>',
  gear:'<path d="M10 2h4l.6 2.7 2 .9 2.4-1.3 2.7 3-1.5 2.3.6 2 2.2 1-.9 3.9-2.7.1-1.4 1.7.4 2.5-3.6 1.7-1.7-2h-2.2l-1.7 2-3.6-1.7.4-2.5-1.4-1.7-2.7-.1L1 12.6l2.2-1 .6-2-1.5-2.3 2.7-3 2.4 1.3 2-.9Z"/><circle cx="12" cy="12" r="3.5"/>',
  weather:'<circle cx="15.5" cy="8.5" r="4"/><path d="M15.5 1v1M8 8.5h1m13 0h1M10.2 3.2l.7.7m9.2 9.2.7.7m0-10.6-.7.7"/><path fill="var(--panel)" d="M5.5 21a3.5 3.5 0 0 1-.2-7 5 5 0 0 1 9.8.7 3.2 3.2 0 1 1 .4 6.3Z"/>',
  moon:'<path d="M20.5 14.1A9 9 0 0 1 9.9 3.5a9 9 0 1 0 10.6 10.6Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  full:'<path d="M3.5 9V4h5M15.5 4h5v5m0 6v5h-5m-7 0h-5v-5"/>',
  layout:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  radar:'<circle cx="12" cy="12" r="9.6"/><path d="M16.8 10A5.2 5.2 0 1 1 14 7.2M12 12l6.6-6.6"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  note:'<path d="M14 21H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8Zm0 0v-5a2 2 0 0 1 2-2h5M8 8h8m-8 4h3"/>',
  thermometer:'<path d="M14 13.5V5a3 3 0 0 0-6 0v8.5a5 5 0 1 0 6 0ZM11 8v9m7-12h2m-2 4h1"/><circle cx="11" cy="17.5" r="1" fill="currentColor"/>',
  humidity:'<path d="M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12ZM9 14a3 3 0 0 0 3 3"/>',
  cool:'<path d="M12 2v20M3.34 7l17.32 10m0-10L3.34 17M9 4l3 3 3-3m0 16-3-3-3 3M3.8 10.7l4.1-1.1-1.1-4.1m10.4 13-1.1-4.1 4.1-1.1M3.8 13.3l4.1 1.1-1.1 4.1m10.4-13-1.1 4.1 4.1 1.1"/>',
  heat:'<path d="M11 2c5 3.5 2.5 8.5 5.5 9.3 1-1.4 1.2-3.1 1.2-3.1A9 9 0 0 1 20 14a8 8 0 0 1-16 0c0-5.5 6.4-7.5 7-12Z"/><path d="M12 13c-4 4-4 7 0 9 4-2 4-5 0-9Z"/>',
  swap:'<path d="M3 8h17l-4-4M21 16H4l4 4"/>',
  fan:'<circle cx="12" cy="12" r="2"/>'+[0,90,180,270].map(a=>`<path transform="rotate(${a} 12 12)" d="M10.5 10.5C6 6.5 8.5 2 13 2c3 0 4 2.5 2.2 4.2-1.3 1.2-2.2 2-2.3 4"/>`).join(""),
  settings:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
  camera:'<rect x="2" y="5" width="13.5" height="14" rx="3"/><path d="m15.5 10 6-3.4v10.8l-6-3.4"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h1m3 0h1m3 0h1"/>',
  plus:'<path d="M5 12h14M12 5v14"/>', minus:'<path d="M5 12h14"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>',
  play:'<path d="M6 3.7q0-1.3 1-0.7L21 12 7 21q-1 .6-1-.7Z" fill="currentColor" stroke="none"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  timer:'<circle cx="12" cy="13.6" r="8.3"/><path d="M9.5 2h5m-2.5 0v3m6.2 2.5L20.5 5M12 9.2v4.5l2.6 1.5"/>',
  alarm:'<circle cx="12" cy="13.2" r="8.2"/><path d="M2.4 6.4 6 2.8M18 2.8l3.6 3.6M6.3 19.2 4.5 21.5m13.2-2.3 1.8 2.3M12 9v4.2l3 1.7"/>',
  speaker:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  up:'<path d="m6 15 6-6 6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>', prev:'<path d="m15 6-6 6 6 6"/>', next:'<path d="m9 6 6 6-6 6"/>',
  location:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  pin:'<path d="M7 3h10l-1 8 3 3v1H5v-1l3-3Z" fill="currentColor"/><path d="M12 15v7"/>',
  reset:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>', undo:'<path d="m9 4-6 6 6 6M4 10h10a6 6 0 0 1 6 6v3"/>',
  redo:'<path d="m15 4 6 6-6 6m5-6H10a6 6 0 0 0-6 6v3"/>', check:'<path d="m4 12 5 5L20 6"/>',
  pencil:'<path d="m15.5 5 3.5 3.5M4 20l4.5-1 12-12a2.5 2.5 0 0 0-3.5-3.5l-12 12Z"/><path d="M13 20h8"/>',
  trash:'<path d="M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7"/>',
  grip:'<path d="M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1" stroke-width="3.5"/>',
  cloud:'<path d="M6.5 19a5 5 0 0 1-.5-10 6.5 6.5 0 0 1 12.5 1.8 4.2 4.2 0 0 1-.5 8.2Z"/>',
  backspace:'<path d="M9 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-7-7Z"/><path d="m12 10 4 4m0-4-4 4"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.2"/><path d="m16 16 5 5"/>'
};
const icon = name => `<svg class="icon icon-${name}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const btn = (action, glyph, title, cls="square") => `<button type="button" class="${cls}" data-act="${action}" aria-label="${title}" title="${title}">${icon(glyph)}</button>`;
function titleBar(key,controls=""){
  const [label,glyph]=widgets[key]||pages[key];
  return `<div class="widget-head"><h2 class="widget-title">${icon(glyph)}${label}</h2>${controls}</div>`;
}
let state, draft, past=[], future=[], picked=null, weather, frames=[], monthOffset=0;
let toastID, searchID, saving=false, weatherID=0, radarID=0;
const colors=["yellow","mint","blue","rose","lilac"];
const onMac = ["127.0.0.1","localhost"].includes(location.hostname);
const setupURL = "http://127.0.0.1:8787/blink";
let blinkState={phase:"loading"}, cameraPage=0, viewing, checking=false, setupRequested=location.pathname==="/blink";
const fmt = (date,opts) => date.toLocaleString("en-US",opts);
const shortTime = date => fmt(date,{hour:"numeric",minute:"2-digit"});
const clamp = (value,min,max) => Math.max(min,Math.min(max,value));

root.classList.toggle("display",screenOnly);
root.classList.toggle("dark", localStorage.getItem("homeboard-theme")==="dark");
$$("[data-i]").forEach(el=>el.insertAdjacentHTML("afterbegin",icon(el.dataset.i)));
dock.innerHTML=Object.entries(pages).filter(([key])=>key!=="settings").map(([key,[label,glyph]])=>
  `<button data-page="${key}" aria-controls="board" ${key==="climate"?'title="Thermostat & Fan"':""}>
    ${icon(glyph)}<span>${label}</span>${key==="lights"?"<small hidden></small>":""}</button>`).join("")+
  '<button data-act="ai" aria-haspopup="dialog" aria-controls="panel"><img src="/openai.svg" alt=""><span>AI</span></button>';

function clock(){
  const now=new Date(), time=shortTime(now).split(/\s+/);
  $("#time").textContent=time[0];
  $("#ampm").textContent=time[1];
  $("#weekday").textContent=fmt(now,{weekday:"long"});
  $("#date").textContent=fmt(now,{month:"long",day:"numeric",year:"numeric"});
}
function appearance(){
  const dark=root.classList.contains("dark");
  const theme=$('[data-act="theme"]');
  theme.innerHTML=icon(dark?"sun":"moon");
  theme.title=dark?"Light mode":"Dark mode";
  theme.setAttribute("aria-label",theme.title);
  if($("#settings")){
    $("#settings [data-act=theme]").setAttribute("aria-pressed",dark);
    const toggle=$("#settings [data-act=fullscreen]");
    toggle.hidden=!document.fullscreenEnabled;
    toggle.setAttribute("aria-pressed",!!document.fullscreenElement);
  }
}
function notify(message){
  $("#toast").textContent=message;
  $("#toast").hidden=false;
  clearTimeout(toastID);
  toastID=setTimeout(()=>$("#toast").hidden=true,3800);
}
function enableKeyboard(host){
  for(const field of $$("input,textarea",host)){
    if(!["text","search","textarea","email","url","tel","password"].includes(field.type)||field.readOnly)continue;
    const numeric=field.inputMode==="numeric"||field.type==="tel";
    field.inputMode="none";
    let keyboard;
    field.addEventListener("click",()=>{
      if(document.activeElement!==field||keyboard?.isConnected)return;
      $("#keyboard")?.remove();
      keyboard=showKeyboard(field,field.closest("dialog")||host,numeric);
    });
  }
}
function showKeyboard(field,host,numbers){
  const keyboard=document.createElement("div");
  keyboard.id="keyboard";
  keyboard.setAttribute("role","group");
  keyboard.setAttribute("aria-label","On-screen keyboard");
  let caps=false;
  const key=(value,label=safe(value),attr="")=>
    `<button type="button" tabindex="-1" data-key="${safe(value)}" ${attr}>${label}</button>`;
  const row=keys=>[...keys].map(k=>key(caps?k.toUpperCase():k)).join("");
  function draw(){
    const action=field.type==="search"?"Search":"Done";
    keyboard.innerHTML=`<div>${row(numbers?"1234567890":"qwertyuiop")}</div>
      <div class="${numbers?"":"middle"}">${row(numbers?"@#$%&-+()/":"asdfghjkl")}</div>
      <div>${numbers?row("_=:;!?\"'*"):key("caps","CAP",`aria-pressed="${caps}"`)+row("zxcvbnm")}
        ${key("back",icon("backspace"),'aria-label="Backspace"')}</div>
      <div>${key("mode",numbers?"ABC":"123")}${key(",")}${key("space","Space")}${key(".")}
        ${field.type==="textarea"?key("return","Return"):""}${key("done",action)}${key("hide",icon("down"),'aria-label="Hide keyboard"')}</div>`;
  }
  keyboard.onmousedown=e=>e.preventDefault();
  keyboard.onclick=e=>{
    e.stopPropagation();
    const k=e.target.closest("button")?.dataset.key;
    if(!k||document.activeElement!==field)return;
    if(k==="caps"){caps=!caps;draw();return}
    if(k==="mode"){numbers=!numbers;draw();return}
    if(k==="done"||k==="hide"){
      if(k==="done"&&field.type==="search")field.form?.requestSubmit();
      keyboard.remove();
      field.blur();
      return;
    }
    if(k==="back")document.execCommand("delete");
    else document.execCommand("insertText",false,k==="space"?" ":k==="return"?"\n":k);
  };
  draw();
  host.append(keyboard);
  if(host===panel)field.scrollIntoView({block:"nearest"});
  return keyboard;
}

function modal(title,body,kind=""){
  panel.className=kind;
  panel.innerHTML=`<div class="modal-head"><h2 id="panel-title">${safe(title)}</h2>${btn("close","close","Close","square soft")}</div>${body}`;
  if(kind!=="climate-setup")enableKeyboard(panel);
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
  $("[autofocus]",panel)?.focus();
}
panel.addEventListener("click",e=>{
  if(e.target!==panel||$("#keyboard",panel))return;
  const b=panel.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close();
});
panel.addEventListener("close",()=>{
  soundTest?.stop();soundTest=null;
  clearTimeout(searchID);
  stopVideo();
  stopRadar();
  if(!panel.open)panel.replaceChildren();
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
const aiPost=(route,body,signal)=>request("ai/"+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal});
const manageUsage='<a href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener">Manage usage</a>';
function aiAccount({accounts,active},message=""){
  const options=Object.entries(accounts).map(([id,email])=>`<option value="${safe(id)}">${safe(email)} · ${safe(id.slice(-5))}</option>`).join("");
  modal("AI account",`<form id="ai-account" method="dialog" autocomplete="off">
    ${active?`<p>Using the ChatGPT plan for <strong>${safe(accounts[active])}</strong>.</p>
      <p>Sign out to change the account or reset your display PIN. ${manageUsage}</p>`:
      `<p>Allow Homeboard to use your ChatGPT plan for answers. Choose a private PIN to use your plan on the shared display.</p>
      ${options?`<label class="field">ChatGPT account<select name="client">${options}<option value="">Add another account</option></select></label>`:""}
      <label class="field">New six-digit display PIN<input type="password" name="pin" autocomplete="new-password" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required></label>`}
    <p class="form-error" role="alert">${safe(message)}</p>
    <div class="form-actions"><button type="button" id="ai-back" class="quiet">Back</button>
      ${active?'<button class="secondary">Sign out</button>':'<button class="primary"><img src="/openai.svg" alt="">Continue with ChatGPT</button>'}
    </div></form>`,"ai-setup");
  $("#ai-back").onclick=()=>askAI();
  $("#ai-account").onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget;
    const data=Object.fromEntries(new FormData(form));
    for(const button of $$("button",form))button.disabled=true;
    try{
      if(active){
        const {revoked}=await aiPost("logout",{});
        if(form.isConnected)askAI(revoked?"signedOut":"unconfirmed");
      }else{
        const {url}=await aiPost("login",data);
        if(form.isConnected)location.assign(url);
      }
    }catch(error){
      $(".form-error",form).textContent=error.message;
      for(const button of $$("button",form))button.disabled=false;
    }
  };
}
async function askAI(result=""){
  let info;
  try{info=await request("ai",{signal:AbortSignal.timeout(5000)})}
  catch{notify("Can’t reach AI on the Homeboard Mac. Try again.");return}
  const admin=info.accounts&&!screenOnly;
  if(admin&&result==="welcome"&&info.connected){
    modal("You’re using your ChatGPT plan",`<p>Homeboard questions now use your plan. ${manageUsage} in ChatGPT settings.</p>
      <div class="form-actions"><button id="ai-continue" class="primary">Got it</button></div>`);
    $("#ai-continue").onclick=()=>askAI();
    return;
  }
  const message={expired:"Sign-in expired. Try again.",cancelled:"Sign-in was cancelled.",
    limited:"This account hasn’t granted access to an eligible ChatGPT plan.",
    failed:"Couldn’t verify this ChatGPT account. Check your plan and try again.",
    unconfirmed:"Signed out locally. Check app access in ChatGPT settings to confirm disconnection."}[result];
  if(admin&&message)return aiAccount(info,message);
  const voice=info.connected&&info.voice&&window.isSecureContext&&navigator.mediaDevices?.getUserMedia&&window.MediaRecorder?.isTypeSupported("audio/webm;codecs=opus");
  const prompt=info.connected?`<h3>What would you like to know?</h3>
    <div class="ai-examples"><button>How many teaspoons are in a tablespoon?</button><button>What can I make with rice and eggs?</button></div>`:
    `<h3>Connect your ChatGPT plan</h3>${admin?'<button id="ai-connect" class="primary">Set up AI</button>':
    '<p>On the Homeboard Mac, open <strong>http://127.0.0.1:8787</strong> and choose AI → Set up AI.</p>'}`;
  modal("Ask AI",`<div id="ai-result" class="scroll" aria-live="polite"><div class="ai-intro">${prompt}</div></div>
    <form id="ai-form" method="dialog" autocomplete="off">
      <p id="ai-status" role="status"></p>
      <div class="ai-entry">
        <textarea name="question" aria-label="Question" placeholder="Type a question…" rows="2" maxlength="1000" autofocus></textarea>
        ${admin||!info.connected?"":'<input type="password" name="pin" autocomplete="off" placeholder="6-digit PIN" aria-label="AI PIN" inputmode="numeric" maxlength="6">'}
        ${btn("ai-mic","mic",voice?"Speak a question":"Voice input needs a local microphone and transcription setup","round")}
        <button class="primary" type="submit">Ask ${icon("up")}</button>
      </div>
      ${info.connected?`<div class="ai-plan subtle">Using ChatGPT plan ${admin?manageUsage+'<button type="button" id="ai-account-link" class="text-btn">Account</button>':"· Enter your private PIN to ask"}</div>`:""}
    </form>`,"ai-panel");
  $("#panel-title").insertAdjacentHTML("afterbegin",'<img src="/openai.svg" alt="">');
  const form=$("#ai-form"),field=form.elements.question,pin=form.elements.pin;
  const answer=$("#ai-result"),status=$("#ai-status"),ask=$("[type=submit]",form),mic=$("[data-act=ai-mic]",form);
  const account=$("#ai-connect")||$("#ai-account-link");
  const controller=new AbortController();
  let recorder,stopID;
  if(account)account.onclick=()=>aiAccount(info);
  for(const button of $$(".ai-examples button",answer))button.onclick=()=>{
    field.value=button.textContent;
    field.focus();
  };
  function busy(text=""){
    status.textContent=text;
    status.classList.remove("form-error");
    field.disabled=ask.disabled=!!text;
    if(pin)pin.disabled=!!text;
    if(account)account.disabled=!!text;
    for(const button of $$(".ai-examples button",answer))button.disabled=!!text;
    mic.disabled=!voice||!!text;
  }
  function failed(error){
    busy();
    status.classList.add("form-error");
    status.textContent=error instanceof TypeError?"Can’t reach Homeboard. Try again.":error.message;
  }
  busy();
  field.onkeydown=e=>{
    if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(ask.disabled)return;
    const question=field.value.trim();
    if(!question){field.focus();field.click();return}
    if(!info.connected){failed(new Error("Connect your plan on the Mac, then reopen AI."));return}
    if(pin&&!/^[0-9]{6}$/.test(pin.value)){pin.focus();pin.click();return}
    $("#keyboard",panel)?.remove();
    const body={question,pin:pin?.value};
    if(pin)pin.value="";
    answer.innerHTML=`<p class="ai-question">${safe(question)}</p>`;
    answer.scrollTop=0;
    field.value="";
    busy("Thinking…");
    try{
      const data=await aiPost("ask",body,controller.signal);
      answer.insertAdjacentHTML("beforeend",`<div class="reader">${safe(data.answer)}</div>`);
      field.placeholder="Ask another question…";
      busy();
    }catch(error){
      field.value=question;
      answer.replaceChildren();
      failed(error);
    }
  };
  panel.addEventListener("close",()=>{
    controller.abort();
    clearTimeout(stopID);
    if(recorder?.state==="recording")recorder.stop();
    recorder?.stream.getTracks().forEach(track=>track.stop());
  },{once:true});
  mic.onclick=async()=>{
    if(recorder?.state==="recording"){mic.disabled=true;recorder.stop();return}
    busy("Opening microphone…");
    let stream;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!form.isConnected||!panel.open||controller.signal.aborted){stream.getTracks().forEach(track=>track.stop());return}
      recorder=new MediaRecorder(stream,{mimeType:"audio/webm;codecs=opus",audioBitsPerSecond:64000});
      const chunks=[];
      recorder.ondataavailable=e=>chunks.push(e.data);
      recorder.onstop=async()=>{
        clearTimeout(stopID);
        stream.getTracks().forEach(track=>track.stop());
        if(!panel.open||controller.signal.aborted)return;
        mic.setAttribute("aria-label",mic.title="Speak a question");
        mic.innerHTML=icon("mic");
        busy("Transcribing…");
        try{
          const {text}=await request("ai/transcribe",{method:"POST",body:new Blob(chunks,{type:"audio/webm"}),signal:controller.signal});
          const question=(field.value+" "+text).trim();
          if(question.length>field.maxLength)throw new Error("That question is too long. Try a shorter recording.");
          field.value=question;
          busy();
          status.textContent="Check the text, then tap Ask.";
        }catch(error){failed(error)}
      };
      recorder.start();
      stopID=setTimeout(()=>recorder.stop(),30000);
      busy("Listening… Tap Stop when you’re done.");
      mic.disabled=false;
      mic.setAttribute("aria-label",mic.title="Stop recording");
      mic.textContent="Stop";
    }catch{
      stream?.getTracks().forEach(track=>track.stop());
      failed(new Error("Microphone unavailable. Check its permission or type your question."));
    }
  };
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
      <div class="map-tools">
        ${btn("zoomIn","plus","Zoom in","zoom") + btn("zoomOut","minus","Zoom out","zoom")}
      </div>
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
  if(e.target.matches(".radar-range .track")){frameIndex=Number(e.target.value);stopRadar()}
});

function noteContent(note){
  return note.text?note.title+"\n"+note.text:note.title;
}
function renderNotes(){
  const count=state.notes.length;
  const list=state.notes.map((note,i)=>`<button class="note" data-color="${note.color}" data-note="${i}">
    ${memberTag(note.member,true)}<span>${safe(noteContent(note))}</span>${note.pinned?icon("pin"):""}</button>`).join("");
  updateWidget("notes",titleBar("notes",btn("addNote","plus","New note","square colored admin"))+
    (count?`<div class="notes scroll">${list}</div>`:`<div class="empty">${icon("note")}No notes yet<button class="text-btn admin" data-act="addNote">Add a note</button></div>`));
}
function noteEditor(i){
  const old=state.notes[i];
  const note=old||{title:"",text:"",color:colors[state.notes.length%colors.length],pinned:false};
  const content=noteContent(note);
  const assignment=note.member?`<p class="note-owner">Assigned to ${memberTag(note.member,true)}${safe(note.member.name)}</p>`:"";
  const reader=`${assignment}<p class="reader">${safe(content)}</p>`;
  if(screenOnly){
    modal("Note",reader);return;
  }
  const assigned=homeMembers.findIndex(m=>m.name===note.member?.name&&m.color===note.member.color);
  modal(old?"Edit note":"New note",`<form id="note-form">
    <label class="field">Note<textarea name="content" required autofocus rows="4" maxlength="1666" placeholder="What do you want to remember?">${safe(content)}</textarea></label>
    <div class="label-row note-options">
      <fieldset class="event-members"><legend>Assignee <output>${safe(note.member?.name||"Unassigned")}</output></legend>
        ${homeMembers.map((member,index)=>`<label ${memberStyle(member)} title="${safe(member.name)}">
          <input type="radio" name="member" value="${index}" aria-label="${safe(member.name)}" ${assigned===index?"checked":""}>${memberTag(member,true)}</label>`).join("")}
      </fieldset>
      <label class="pin-choice"><input type="checkbox" name="pin" ${note.pinned?"checked":""}>Pin to top</label>
    </div>
    <div class="form-actions">${old?btn("delete","trash","Delete note","square delete"):""}<button type="button" class="quiet" data-act="close">Cancel</button><button class="primary">Save note</button></div>
    </form>`);
  if(old)$('[data-act="delete"]').onclick=()=>{
    modal("Delete note?",`${reader}<div class="form-actions"><button id="keep" class="quiet">Keep note</button><button class="danger" id="remove">Delete note</button></div>`);
    $("#keep").onclick=()=>noteEditor(i);
    $("#remove").onclick=async()=>{
      if(await save({notes:state.notes.filter((_,n)=>n!==i)})){
        panel.close();renderNotes();notify("Note deleted");
      }
    };
  };
  $(".note-options fieldset").onchange=e=>$(".note-options output").textContent=homeMembers[e.target.value].name;
  $("#note-form").onsubmit=async e=>{
    e.preventDefault();
    const data=new FormData(e.target),field=e.target.elements.content;
    const value={...note,pinned:data.has("pin")};
    if(data.has("member"))value.member=homeMembers[data.get("member")];
    if(field.value!==field.defaultValue){
      const [title,...lines]=field.value.trim().split("\n");
      if(!title){field.focus();return}
      value.title=title;
      value.text=lines.join("\n");
    }
    const notes=state.notes.slice();
    if(old)notes[i]=value;else notes.unshift(value);
    notes.sort((a,b)=>Number(b.pinned)-Number(a.pinned));
    if(await save({notes})){panel.close();renderNotes();notify("Note saved")}
  };
}
const blinkRequest = (route,body={}) => request("blink/"+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
const thumbURL = c => "/api/blink/image/"+encodeURIComponent(c.id)+"?v="+c.image;
function snapshotTime(c){
  if(!c.image)return "No snapshot yet";
  if(!c.time)return "Latest snapshot";
  const date=new Date(c.time*1000);
  return (date.toDateString()===new Date().toDateString()?"":fmt(date,{month:"short",day:"numeric"})+" · ")+shortTime(date);
}
async function loadBlink(){
  if(checking||(!$("#cameras")&&!setupRequested&&!location.hash.startsWith("#blink=")))return;
  checking=true;
  let pairingError;
  const code=location.hash.match(/^#blink=([0-9]{8})$/)?.[1];
  if(code){
    history.replaceState(null,"",location.pathname);
    try{await blinkRequest("pair",{code})}catch(error){pairingError=error.message}
  }
  try{
    const value=await request("blink/status");
    if(JSON.stringify(value)!==JSON.stringify(blinkState)||value.phase==="ready"&&Date.now()/1000-value.checked>240){
      blinkState=value;
      if(value.phase!=="ready"&&$(".cam-player",panel))panel.close();
      renderCameras();
    }
    if(code&&!pairingError&&value.phase==="ready")notify("This screen is paired with Blink");
    if(setupRequested){
      setupRequested=false;
      history.replaceState(null,"","/");
      blinkSetup();
    }
  }catch{blinkState={phase:"offline"};renderCameras()}
  finally{checking=false}
  if(pairingError)notify(pairingError);
}
function renderCameras(){
  if(!$("#cameras"))return;
  const {phase,cameras=[],checked}=blinkState;
  const admin=onMac&&!screenOnly;
  const settings=admin?btn("blink","settings","Camera settings","square soft"):"";
  if(!cameras.length){
    const messages={
      loading:["Checking cameras…",""],
      setup:["Connect your Blink cameras","See the latest snapshots and tap to watch live."],
      verify:["Finish signing in","Enter the code Blink sent you on this Mac."],
      locked:["Pair this screen","Get a pairing code from Camera settings on your Mac."],
      reconnect:["Sign in again","Reconnect Blink on your Mac to see your cameras."],
      offline:["Blink is unavailable","Check your connection and try again."],
      ready:["No cameras found","Check that your cameras appear in the Blink app."]
    };
    const [title,detail]=messages[phase];
    const label=phase==="locked"?"Pair screen":phase==="verify"?"Enter code":admin?"Connect Blink":"Connect on Mac";
    let action="";
    if(phase==="offline")action='<button class="secondary" data-act="blinkRetry">Try again</button>';
    else if(phase==="locked"||(["setup","verify","reconnect"].includes(phase)&&!screenOnly))
      action='<button class="primary" data-act="blink">'+label+'</button>';
    updateWidget("cameras",titleBar("cameras",["ready","offline"].includes(phase)?settings:"")+
      `<div class="cam-empty"><div class="cam-emblem">${icon("camera")}</div><div><b>${title}</b><p>${detail}</p></div>${action}</div>`);
    return;
  }
  const pages=Math.ceil(cameras.length/2);
  cameraPage=(cameraPage+pages)%pages;
  const page=cameras.slice(cameraPage*2,cameraPage*2+2);
  const arrows=pages>1?`<button data-cam-page="-1" class="square" aria-label="Previous cameras">${icon("prev")}</button><span>${cameraPage+1}/${pages}</span><button data-cam-page="1" class="square" aria-label="Next cameras">${icon("next")}</button>`:"";
  const late=Date.now()/1000-checked>240;
  const cards=page.map(c=>`<button class="camera" data-camera="${safe(c.id)}" aria-label="Watch ${safe(c.name)} live">
    ${c.image?`<img alt="" src="${thumbURL(c)}">`:""}
    <span class="cam-signals">${c.low?"<small>Low battery</small>":""}${c.motion?"<small>Motion</small>":""}</span>
    <span class="cam-meta"><span><b>${safe(c.name)}</b><small>${safe(snapshotTime(c))}</small></span>${icon("play")}</span>
  </button>`).join("");
  updateWidget("cameras",titleBar("cameras",`<div class="pair cam-tools">${late?'<span class="small-tag">Offline</span>':""}${arrows}${settings}</div>`)+`<div class="cameras">${cards}</div>`);
}
function cameraError(error){
  const message=$("#cam-error",panel);
  if(message){message.textContent=error.message;message.hidden=false}
  else notify(error.message);
}
async function blinkAction(route,body={}){
  const value=await blinkRequest(route,body);
  blinkState=value;
  cameraPage=0;
  renderCameras();
  return value;
}
function blinkSetup(){
  const {phase,cameras=[]}=blinkState;
  if(phase==="offline"&&onMac){
    modal("Blink unavailable",'<p class="cam-info">Check your connection and try again. Your saved session is still on this Mac.</p><div class="form-actions"><button class="quiet" data-act="blinkDisconnect">Disconnect</button><button class="primary" data-act="close">Close</button></div>');
    return;
  }
  if(phase==="ready"&&onMac){
    modal("Camera settings",`<p class="cam-info">${cameras.length} connected · Snapshots update after activity. Tap a camera for a short live view.</p>
      <div class="cam-list">${cameras.map(c=>`<div>${icon("camera")}<b>${safe(c.name)}</b><span>${safe(snapshotTime(c))}</span></div>`).join("")}</div>
      <p class="cam-info">Pair only screens you trust. Disconnecting removes access from every screen.</p>
      <div class="form-actions cam-buttons"><button class="quiet" data-act="blinkDisconnect">Disconnect</button><button class="secondary" data-act="pairCode">Pair screen</button><button class="primary" data-act="close">Done</button></div>`);
    return;
  }
  if(phase!=="locked"&&!onMac){
    modal("Connect Blink",`<p class="cam-info">Open setup on the Mac running Homeboard. Enter your Blink login there to connect your cameras.</p><div class="form-actions"><a class="button primary" href="${setupURL}">Open Mac setup ${icon("next")}</a></div>`);
    return;
  }
  const pairing=phase==="locked", verify=phase==="verify";
  const route=pairing?"pair":verify?"verify":"login";
  const title=pairing?"Pair this screen":verify?"Verify your Blink account":"Connect Blink";
  const info=pairing?`On the Mac running Homeboard, open <a href="${setupURL}" target="_blank" rel="noopener">Camera settings</a> and choose Pair screen. Enter that eight-digit code here.`:
    verify?"Enter the verification code Blink sent you by text or email.":
    "Sign in here on your Mac. Homeboard uses BlinkPy to connect to Blink and saves a session in Docker. Your password is never saved by Homeboard.";
  const fields=pairing||verify?`<label class="field">${pairing?"Pairing code":"Blink verification code"}<input name="code" type="text" inputmode="numeric" pattern="[0-9]{${pairing?"8":"4,10"}}" maxlength="${pairing?8:10}" required autofocus autocomplete="one-time-code"></label>`:
    '<label class="field">Blink email<input name="email" type="email" required autofocus autocomplete="username"></label><label class="field">Password<input name="password" type="password" required autocomplete="current-password"></label>';
  modal(title,`<form id="cam-form" method="post"><p class="cam-info">${info}</p>${fields}<p id="cam-error" class="form-error" role="alert" hidden></p>
    <div class="form-actions"><button type="button" data-act="${verify?"blinkCancel":"close"}" class="quiet">${verify?"Start again":"Cancel"}</button>
    <button class="primary">${pairing?"Pair screen":verify?"Verify":"Sign in"}</button></div></form>`);
  $("#cam-form").onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget, button=$(".primary",form), label=button.textContent;
    const values=Object.fromEntries(new FormData(form));
    if(form.elements.password)form.elements.password.value="";
    if(form.elements.code)form.elements.code.value="";
    button.disabled=true;button.textContent=pairing?"Pairing…":"Connecting…";
    $("#cam-error",form).hidden=true;
    try{
      if(pairing){await blinkRequest(route,values);await loadBlink();panel.close();notify("Screen paired");return}
      const result=await blinkAction(route,values);
      if(!form.isConnected)return;
      if(result.phase==="verify"||!result.displayIP){blinkSetup();return}
      modal("Blink connected",`<p class="cam-info">Homeboard found ${result.cameras.length} camera${result.cameras.length===1?"":"s"}. You can view them here or pair this browser with your usual dashboard.</p>
        <div class="form-actions cam-buttons"><button class="secondary" data-act="close">Stay on this Mac</button><button id="open-paired" class="primary">Open dashboard</button></div>`);
      $("#open-paired").onclick=async()=>{
        try{const {code}=await blinkRequest("code");location.replace(`http://${result.displayIP}:8787/#blink=${code}`)}catch(error){cameraError(error)}
      };
    }catch(error){cameraError(error)}
    finally{button.disabled=false;button.textContent=label}
  };
}
async function newPairCode(){
  try{
    const {code}=await blinkRequest("code");
    modal("Pair another screen",`<p class="cam-info">On the other screen, choose Pair screen in the Blink widget and enter this one-time code.</p>
      <div class="pair-number">${code.slice(0,4)} ${code.slice(4)}</div>
      <p class="cam-info">Expires in two minutes. Paired screens have camera access for 90 days.</p>
      <div class="form-actions"><button class="secondary" data-act="pairCode">New code</button><button class="primary" data-act="close">Done</button></div>`);
  }catch(error){cameraError(error)}
}
function confirmDisconnect(){
  modal("Disconnect Blink?",'<p class="cam-info">This removes the saved Blink session and camera access on all paired screens. Your Blink account and recordings will stay unchanged.</p><div class="form-actions"><button class="quiet" data-act="close">Cancel</button><button id="disconnect" class="danger">Disconnect</button></div>');
  $("#disconnect").onclick=async()=>{
    try{await blinkAction("disconnect");panel.close();notify("Blink disconnected")}catch(error){cameraError(error)}
  };
}
function stopVideo(){
  if(!viewing)return;
  viewing.abort();
  viewing=null;
  if($("#live-state",panel))panel.close();
}
async function showCamera(id){
  const c=blinkState.cameras?.find(camera=>camera.id===id);
  if(!c)return;
  viewing?.abort();
  const controller=new AbortController();
  viewing=controller;
  const still=c.image?thumbURL(c):"";
  modal(c.name,`<div class="cam-player"><img ${still?`src="${still}"`:"hidden"} alt="${safe(c.name)} camera"><span id="live-state" role="status">Connecting…</span></div>
    <div class="label-row cam-footer"><span class="subtle" id="cam-message">Starting live view…</span><button id="live-toggle" class="secondary" data-act="stopVideo">Stop</button></div>`,"wide photo camera-view");
  const img=$(".cam-player img",panel), badge=$("#live-state"), message=$("#cam-message"), toggle=$("#live-toggle");
  let started=false,problem="";
  try{
    const response=await fetch("/api/blink/live",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id}),signal:controller.signal});
    if(!response.ok)throw new Error((await response.json()).error);
    const reader=response.body.getReader(),decoder=new TextDecoder();
    let buffer="";
    while(true){
      const {value,done}=await reader.read();
      if(done||controller.signal.aborted)break;
      buffer+=decoder.decode(value,{stream:true});
      const frames=buffer.split("\n");
      buffer=frames.pop();
      if(!frames.length)continue;
      const frame=frames.at(-1);
      if(frame.startsWith("!")){problem=frame.slice(1);break}
      img.src="data:image/jpeg;base64,"+frame;
      img.hidden=false;
      if(!started){
        started=true;badge.textContent="Live";badge.classList.add("is-live");
        message.textContent="Live video · Closes automatically to save battery";
      }
    }
  }catch(error){if(!controller.signal.aborted)problem=error.message}
  if(controller.signal.aborted)return;
  viewing=null;badge.classList.remove("is-live");
  badge.textContent=still?"Snapshot":"No image";
  if(still)img.src=still;else img.hidden=true;
  message.textContent=(problem|| (started?"Live view ended.":"Live view unavailable."))+" "+snapshotTime(c);
  delete toggle.dataset.act;
  toggle.dataset.camera=id;toggle.textContent="Try live";
  loadBlink();
}
const householdDate = new Intl.DateTimeFormat("sv-SE",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"});
const calendarAdmin = onMac&&!screenOnly;
const eventColors = {
  1:["Lavender","#7986cb"],2:["Sage","#33b679"],3:["Grape","#8e24aa"],4:["Flamingo","#e67c73"],
  5:["Banana","#f6bf26"],6:["Tangerine","#f4511e"],7:["Peacock","#039be5"],8:["Graphite","#616161"],
  9:["Blueberry","#3f51b5"],10:["Basil","#0b8043"],11:["Tomato","#d50000"]
};
let calendarData, agendaData, calendarRequest=0, homeMembers=[];
function calendarMonth(){
  const today=householdDate.format(new Date());
  const first=new Date(today.slice(0,7)+"-01T12:00");
  first.setMonth(first.getMonth()+monthOffset);
  return {today,first,month:first.getFullYear()+"-"+String(first.getMonth()+1).padStart(2,"0")};
}
function eventTime(entry,range=false){
  if(!entry.time)return "All day";
  const clock=time=>shortTime(new Date("2000-01-01T"+time)).replace(":00","").replace(/\s+/g," ");
  const start=clock(entry.time);
  if(!range)return entry.startDay&&entry.day!==entry.startDay?"Continues":start;
  const end=clock(entry.endTime);
  if(entry.startDay){
    const date=day=>fmt(new Date(day+"T12:00"),{month:"short",day:"numeric",year:"numeric"});
    return `${date(entry.startDay)}, ${start} – ${date(entry.endDay)}, ${end}`;
  }
  return (start.slice(-2)===end.slice(-2)?start.slice(0,-3):start)+"–"+end;
}
function memberStyle(member,span){
  return `style="--member:${member?eventColors[member.color][1]:"var(--muted)"}${span?";--span:"+span:""}"`;
}
function memberTag(member,compact=false){
  if(!member)return "";
  const {name}=member;
  const label=compact?name.split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join("").toUpperCase():name;
  return `<i class="member-tag" ${memberStyle(member)} title="${safe(name)}">${safe(label)}</i>`;
}
function memberLabels(members){
  return members.map(member=>`<div role="listitem" ${memberStyle(member)}>${memberTag(member,true)}<span>${safe(member.name)}</span></div>`).join("");
}
let lightStates, lightRead=0;
const switching=new Set();
function renderLights(){
  const badge=$("[data-page=lights] small",dock);
  const on=lightStates?.filter(light=>light.on===true).length;
  badge.hidden=!on;
  badge.textContent=on||"";
  badge.parentElement.setAttribute("aria-label",on?`Lights, ${on} on`:"Lights");
  const list=$("#lights .light-list");
  if(!list)return;
  const count=$("#lights .light-count");
  if(!lightStates?.length){
    count.textContent="";
    const message=lightStates===undefined?"Checking lights…":lightStates===null?"Can’t reach lights. Retrying…":"No lights configured";
    list.innerHTML=`<div class="empty">${message}</div>`;
    return;
  }
  const online=lightStates.filter(light=>light.on!==null);
  count.textContent=online.length===lightStates.length?`${online.filter(light=>light.on).length} of ${online.length} on`:
    `${lightStates.length-online.length} offline`;
  if(list.children.length!==lightStates.length||lightStates.some((light,i)=>list.children[i].dataset.name!==light.name)){
    list.style.setProperty("--light-rows",Math.ceil(lightStates.length/2));
    list.innerHTML=lightStates.map(({name})=>`<div class="light-row" data-name="${safe(name)}">
      <span class="light-icon">${icon("bulb")}</span><span class="light-name">${safe(name)}</span>
      <button data-light="${safe(name)}"><span></span><span class="switch"></span></button>
    </div>`).join("");
  }
  lightStates.forEach(({name,on},i)=>{
    const row=list.children[i],button=$("button",row),busy=switching.has(name);
    row.classList.toggle("lit",on===true);
    button.disabled=on===null;
    button.setAttribute("aria-label",on===null?`${name}, offline`:name);
    if(on===null){
      button.removeAttribute("role");
      button.removeAttribute("aria-checked");
    }else{
      button.setAttribute("role","switch");
      button.setAttribute("aria-checked",on);
    }
    button.setAttribute("aria-busy",busy);
    button.firstElementChild.textContent=busy?"…":on===null?"Offline":on?"On":"Off";
    button.lastElementChild.hidden=on===null;
  });
}
async function loadLights(){
  if(document.hidden||switching.size)return;
  const read=++lightRead;
  let rows;
  try{rows=await request("lights")}
  catch{rows=lightStates?.map(light=>({...light,on:null}))||null}
  if(read!==lightRead)return;
  lightStates=rows;
  renderLights();
}
async function switchLight(name){
  const light=lightStates.find(item=>item.name===name);
  if(draft||switching.has(name)||light.on===null)return;
  lightRead++;
  switching.add(name);
  renderLights();
  try{
    const result=await request("lights",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({name,on:!light.on})});
    light.on=result.on;
  }catch{
    light.on=null;
    notify(`Couldn’t confirm ${name}. Checking again…`);
  }finally{
    switching.delete(name);
    renderLights();
    if(light.on===null)loadLights();
  }
}
const climatePost=(route,body)=>request("climate/"+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
let fanState, fanRead=0, fanPending=false;
function showFan(active){
  const fan=$("#climate .living-fan");
  if(!fan)return;
  const slider=$("#fan-speed",fan),track=$(".fan-track",fan),light=$("#fan-light",fan);
  const speed=active===slider?slider.valueAsNumber:fanState?.speed;
  const brightness=active===light?light.valueAsNumber:fanState?.brightness;
  const ready=Number.isInteger(speed),dimmable=Number.isInteger(brightness);
  track.hidden=!ready;
  slider.disabled=fanPending||!ready;
  $(".fan-light",fan).hidden=!dimmable;
  light.disabled=fanPending||!dimmable;
  if(dimmable){
    if(active!==light)light.value=brightness;
    light.style.setProperty("--pct",brightness+"%");
    light.setAttribute("aria-valuetext",brightness?brightness+"%":"Off, 0%");
    $("output[for=fan-light]",fan).textContent=brightness+"%";
  }
  const output=$("output[for=fan-speed]",fan);
  if(!ready){
    output.textContent=fanState===undefined?"Checking Bond…":fanState===null?"Bond offline":"Set up on Mac";
    return;
  }
  if(active!==slider)slider.value=speed;
  slider.setAttribute("aria-valuetext",speed?"Speed "+speed:"Off");
  track.style.setProperty("--fill",100*slider.valueAsNumber/slider.max+"%");
  $$(".fan-stops span",fan).forEach((label,i)=>label.classList.toggle("chosen",i===speed));
  const label=active===slider&&speed!==fanState.speed?(fanPending?"Sending…":"Set to"):"Last sent";
  output.innerHTML=label+" · <b>"+(speed?"Speed "+speed:"Off")+"</b>";
}
async function loadFan(){
  const fan=$("#climate .living-fan");
  if(!fan||document.hidden||fanPending||$("input:active",fan))return;
  const read=++fanRead;
  let result;
  try{result=await request("climate/fan")}catch{result=null}
  if(read!==fanRead||$("input:active",fan))return;
  fanState=result;
  showFan();
}
async function setFan(slider){
  if(draft||fanPending)return;
  const {name,valueAsNumber:value}=slider;
  fanRead++;
  fanPending=true;
  showFan(slider);
  try{
    fanState=await climatePost("fan",{[name]:value});
    if(fanState[name]!==value)notify("Bond hasn’t confirmed the new "+name+". Check Bond Home.");
  }catch(error){fanState=null;notify(error.message)}
  finally{fanPending=false;showFan();if(!fanState)loadFan()}
}
let nestState, nestRead=0, nestPending=false;
function showNest(){
  const nest=$("#climate .nest");
  if(!nest)return;
  if(!nestState?.mode){
    nest.innerHTML=`<div class="nest-empty">Google Nest<small>${nestState===undefined?"Checking Nest…":nestState===null?"Nest unavailable":"Set up on Mac"}</small></div>`;
    return;
  }
  const {inside,humidity,mode,target,canSwitch}=nestState;
  const label={HEAT:"Heat",COOL:"Cool",HEATCOOL:"Heat • Cool",ECO:"Eco",OFF:"Off"}[mode]||"Unavailable";
  const active=mode==="HEAT"||mode==="COOL";
  const toggle=active&&canSwitch;
  const badge=active?icon(mode.toLowerCase())+label:label;
  nest.dataset.mode=mode;
  nest.innerHTML=`<div class="nest-room">
      <small>Nest · Inside</small>
      <div><strong aria-label="${inside} degrees Fahrenheit">${inside}°</strong>
        ${humidity===null?"":`<small aria-label="Humidity ${humidity}%">${icon("humidity")}${humidity}%</small>`}</div>
    </div>
    <div class="nest-control">
      ${toggle?`<button data-act="nestMode" aria-label="${label}, switch to ${mode==="HEAT"?"Cool":"Heat"}"><span>${badge}${icon("swap")}</span></button>`:`<span>${badge}</span>`}
      ${active&&target!==null?`<div class="nest-target">
        ${btn("nestDown","minus","Lower Nest target by 1°F")}
        <strong aria-label="Target ${target} degrees Fahrenheit">${target}°</strong>
        ${btn("nestUp","plus","Raise Nest target by 1°F")}
      </div>`:"<small>Check Google Home</small>"}
    </div>`;
  for(const button of $$("button",nest))button.disabled=nestPending;
}
async function loadNest(){
  if(!$("#climate")||document.hidden||nestPending)return;
  const read=++nestRead;
  let next;
  try{next=await request("climate/nest")}catch{next=null}
  if(read!==nestRead||JSON.stringify(next)===JSON.stringify(nestState))return;
  nestState=next;
  showNest();
}
async function changeNest(action){
  if(!nestState?.mode||draft||nestPending)return;
  const {mode,target}=nestState;
  const toggle=action==="nestMode";
  const goal=target+(action==="nestUp"?1:-1);
  nestRead++;
  nestPending=true;
  showNest();
  try{
    nestState=await climatePost("nest",toggle?{mode,toggle}:{mode,target:goal});
    if(toggle?nestState.mode===mode:nestState.target!==goal)notify("Nest hasn’t confirmed the change yet.");
  }catch(error){notify(error.message);nestState=null}
  finally{nestPending=false;showNest();if(!nestState)loadNest()}
}
function renderClimate(){
  const full=board.dataset.view==="climate";
  const controls=full?(onMac&&!screenOnly?btn("climateSetup","gear","Climate setup"):""):
    '<button class="square soft" data-page="climate" aria-label="Expand climate controls">'+icon("full")+'</button>';
  updateWidget("climate",titleBar("climate",controls)+`<div class="climate-controls">
    <section class="nest" aria-label="Google Nest"></section>
    <section class="living-fan">
      <div class="fan-heading"><label for="fan-speed">${icon("fan")}Living Room Fan</label><output for="fan-speed"></output></div>
      <div class="fan-track" hidden>
        <div class="fan-stops" aria-hidden="true">${["Off",1,2,3,4,5,6].map(x=>`<span>${x}</span>`).join("")}</div>
        <input type="range" id="fan-speed" name="speed" min="0" max="6" step="1" disabled>
      </div>
      <div class="fan-light" hidden>
        <label for="fan-light">${icon("bulb")}Fan light</label>
        <input type="range" class="track" id="fan-light" name="brightness" min="0" max="100" step="1" disabled>
        <output for="fan-light"></output>
      </div>
    </section>
  </div>`);
  for(const slider of $$("#climate input")){
    slider.oninput=()=>{fanRead++;showFan(slider)};
    slider.onchange=()=>setFan(slider);
    slider.onpointercancel=()=>showFan();
  }
  showFan();
  showNest();
}
async function climateSetup(host="",result=""){
  if(!onMac||screenOnly)return;
  let config;
  try{config=await request("climate/setup")}catch(error){notify(error.message);return}
  const message={connected:"Google Nest connected.",limited:"Nest connected. This thermostat doesn’t report support for both Heat and Cool.",
    selection:"Grant access to exactly one Nest thermostat and try again.",expired:"Sign-in expired or was cancelled. Start again.",
    failed:"Could not connect. Check your Device Access project, permissions and thermostat connection."}[result];
  const callback=location.origin+"/api/climate/callback";
  const dashboard="http://127.0.0.1:8787/api/climate/callback";
  modal("Climate setup",`<div class="calendar-setup">
    ${message?`<p class="cal-result" role="status">${safe(message)}</p>`:""}
    <form id="bond-form" method="dialog" autocomplete="off">
      <h3>Living Room Fan</h3>
      <details ${config.host||result?"":"open"}><summary>${config.host?"Paired · Reconnect fan":"Pair with Bond"}</summary>
      <p>In Bond Home, tap <strong>Devices</strong> and select the fan or bridge. In its settings, tap <strong>Advanced → Local Token</strong> to copy the token. Connecting checks all six speeds without changing the fan.</p>
      <label class="field">Bond IP address<input name="host" type="text" required value="${safe(config.host||host)}" placeholder="From Network Info"></label>
      <label class="field">Local Token<input name="token" type="password" autocomplete="new-password" required></label>
      <p class="form-error" role="alert"></p>
      <div class="form-actions"><button class="primary">Connect fan</button></div></details>
    </form>
    <form id="nest-form" method="dialog" autocomplete="off">
      <h3>Google Nest</h3>
      <details ${!config.nest&&(config.host||result)?"open":""}><summary>${config.nest?"Paired · Reconnect Nest":"Set up thermostat"}</summary>
      <p>1. Open the <a href="https://console.nest.google.com/device-access" target="_blank" rel="noopener">Device Access Console</a> with the personal Google account that controls Nest. Google charges a one-time, nonrefundable US$5 registration fee if you haven’t registered.</p>
      <p>2. In Google Cloud, enable the <a href="https://console.cloud.google.com/apis/library/smartdevicemanagement.googleapis.com" target="_blank" rel="noopener">Smart Device Management API</a>. Set up Google Auth Platform, choose External and add your Google account as a test user if in Testing. Testing access expires after seven days.</p>
      <p>3. Create a <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Web application OAuth client</a>. Add ${callback===dashboard?"this authorized redirect URI":"both authorized redirect URIs on separate rows"} and download the client JSON to this Mac.
      <code>${safe(callback)}</code>${callback===dashboard?"":`<code>${dashboard}</code>`}</p>
      <p>4. Create a Device Access project with that client ID. Leave events disabled. Copy the Device Access Project ID here and select the downloaded file. At sign-in, allow access to one thermostat.</p>
      <label class="field">Device Access Project ID<input name="project" type="text" required></label>
      <label class="field">Web application JSON<input name="client" type="file" accept=".json,application/json" required></label>
      <p class="form-error" role="alert"></p>
      <div class="form-actions"><button class="primary">Connect Nest</button></div></details>
    </form></div>`,"climate-setup");
  $("#bond-form").onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget;
    e.submitter.disabled=true;
    try{
      const data=new FormData(form);
      fanState=await climatePost("bond",{host:data.get("host").trim(),token:data.get("token").trim()});
      fanRead++;
      form.reset();
      if(form.isConnected)panel.close();
      showFan();
      notify("Living Room Fan connected.");
    }catch(error){$(".form-error",form).textContent=error.message;e.submitter.disabled=false}
  };
  $("#nest-form").onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget;
    e.submitter.disabled=true;
    try{
      const {web}=JSON.parse(await form.elements.client.files[0].text());
      const {url}=await climatePost("google",{project:form.elements.project.value.trim(),web});
      if(form.isConnected)location.assign(url);
    }catch(error){
      $(".form-error",form).textContent=error instanceof SyntaxError?"Select the JSON file from Google Cloud.":error.message;
      e.submitter.disabled=false;
    }
  };
}
async function loadMusicPreview(){
  const preview=$("#music-preview .now-playing");
  if(!preview||document.hidden||preview.hasAttribute("aria-busy"))return;
  preview.setAttribute("aria-busy","true");
  try{
    const {rooms}=await request("music/state");
    const room=rooms.find(r=>r.online&&r.playing&&r.source!=="TV")||rooms.find(r=>r.online&&r.loaded)||rooms.find(r=>r.online);
    const title=room?.title||(room?"Ready to play":"No rooms connected");
    const detail=room?[room.name,room.artist].filter(Boolean).join(" · "):"Open Music to set up Sonos";
    preview.innerHTML=`<span class="music-cover">${icon("music")}${room?.art?`<img alt="" referrerpolicy="no-referrer" src="${safe(room.art)}">`:""}</span>
      <div><b>${safe(title)}</b><small>${safe(detail)}</small></div>`;
  }catch{preview.textContent="Sonos unavailable"}
  finally{preview.removeAttribute("aria-busy")}
}
let upcomingData, upcomingRefresh;
function renderUpcoming(){
  clearTimeout(upcomingRefresh);
  const list=$("#upcoming .upcoming-list");
  if(!list)return;
  const now=Date.now(), today=householdDate.format(now);
  const tomorrow=householdDate.format(Date.parse(today+"T12:00Z")+86400000);
  const shortDate=day=>fmt(new Date(day+"T12:00"),{month:"short",day:"numeric"});
  const events=(upcomingData?.events||[]).filter(entry=>entry.end>now);
  const status=!upcomingData?"Loading calendar…":upcomingData.error?"Calendar unavailable. Retrying…":
    !upcomingData.connected?"Connect Google Calendar on the host Mac.":"No upcoming events";
  const rows=events.map((entry,index)=>{
    const last=householdDate.format(entry.end-1);
    const day=last!==entry.day?shortDate(entry.day)+" – "+shortDate(last):
      entry.day===today?"Today":entry.day===tomorrow?"Tomorrow":
      fmt(new Date(entry.day+"T12:00"),{weekday:"short",month:"short",day:"numeric"});
    const minutes=Math.ceil((entry.start-now)/60000);
    const soon=index===0&&entry.time&&minutes<=60?(minutes<=0?"Now":`In ${minutes} min`):"";
    const range=eventTime(entry,true);
    return `<button class="upcoming-event" data-day="${entry.day<today?today:entry.day}" aria-haspopup="dialog" ${memberStyle(entry.member)}>
      ${memberTag(entry.member,true)||'<i class="member-tag" aria-label="Unassigned">–</i>'}
      <span><b>${safe(entry.title)}</b><small>${day}<span> · ${range}</span></small></span>
      <span><time>${range}</time>${soon?`<strong>${soon}</strong>`:""}</span>
    </button>`;
  }).join("");
  list.innerHTML=rows||`<div class="empty">${status}</div>`;
  if(!draft)upcomingRefresh=setTimeout(loadUpcoming,Math.min(30000,...events.map(entry=>entry.end-now)));
}
async function loadUpcoming(){
  const list=$("#upcoming .upcoming-list");
  if(!list||draft||document.hidden)return;
  clearTimeout(upcomingRefresh);
  let data;
  try{data=await request("calendar/upcoming")}
  catch{data={...upcomingData,error:true}}
  if(!list.isConnected)return;
  upcomingData=data;
  renderUpcoming();
}
function renderCalendar(){
  if(!$("#calendar"))return;
  const {first,month,today}=calendarMonth();
  const data=calendarData?.month===month?calendarData:null;
  const events=data?.events||[], reviews=data?.reviews||[];
  const full=board.dataset.view==="calendar";
  const members=calendarData?.members||homeMembers;
  const legend=full&&members.length?`<div class="calendar-members" role="list" aria-label="Calendar members">${memberLabels(members)}</div>`:"";
  const weekdays=full?["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]:[..."SMTWTFS"];
  const length=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  const rows=Array.from({length},()=>[]);
  for(const item of events){
    if(!item.startDay)continue;
    const i=Number(item.day.slice(-2))-1, weekday=(first.getDay()+i)%7;
    if(i&&weekday&&item.day!==item.startDay)continue;
    const remaining=(Date.parse(item.endDay)-Date.parse(item.day))/86400000+(item.endTime==="00:00"?0:1);
    const span=Math.min(remaining,7-weekday,length-i);
    let lane=0;
    while(rows[i][lane]!==undefined)lane++;
    rows[i][lane]={item,span};
    for(let j=1;j<span;j++)rows[i+j][lane]=null;
  }
  const days=weekdays.map(d=>`<b>${d}</b>`).join("")+"<i></i>".repeat(first.getDay())+
    Array.from({length},(_,i)=>{
      const day=month+"-"+String(i+1).padStart(2,"0"), list=events.filter(item=>item.day===day);
      const label=fmt(new Date(day+"T12:00"),{dateStyle:"full"})+(list.length?`, ${list.length} event${list.length===1?"":"s"}`:"");
      const names=[...new Set(list.map(item=>item.member?.name).filter(Boolean))];
      const dots=[...new Set(list.map(item=>item.member?.color))].slice(0,3).map(color=>
        `<i style="background:${color?eventColors[color][1]:"var(--muted)"}"></i>`).join("");
      const row=rows[i];
      for(const item of list){
        if(item.startDay)continue;
        let lane=0;
        while(row[lane]!==undefined)lane++;
        row[lane]={item};
      }
      const chips=Array.from(row.slice(0,3),slot=>{
        if(!slot)return "<small></small>";
        const {item,span}=slot;
        const time=item.time?`<time>${eventTime(item)}</time> `:"";
        return `<small ${span?'class="range"':""} ${memberStyle(item.member,span)}>${memberTag(item.member,true)}${time}${safe(item.title)}</small>`;
      }).join("");
      const more=n=>{const count=row.slice(n).filter(slot=>slot!==undefined).length;return count?"+"+count:""};
      const layer=full&&row.some(slot=>slot?.span>1)?`style="z-index:${7-(first.getDay()+i)%7}"`:"";
      return `<button class="cal-day" data-day="${day}" ${layer} aria-label="${safe([label,...names].join(", "))}" ${day===today?'aria-current="date"':""}>
        <span>${i+1}${dots?`<i class="day-dots">${dots}</i>`:""}</span>${chips}${row.length>1?`<em data-two="${more(2)}" data-three="${more(3)}">${more(1)}</em>`:""}</button>`;
    }).join("")+"<i></i>".repeat((7-(first.getDay()+length)%7)%7);
  const next=events.find(item=>item.day>=today)||events[0];
  const status=data?.error||(data?.waiting?`${data.waiting} waiting to sync`:"");
  const review=reviews.length?`<button class="review-count" data-act="reviews">${reviews.length} to review</button>`:"";
  const setup=calendarAdmin&&full?btn("calendarSetup","gear","Calendar settings"):"";
  const add=full&&(!calendarData||calendarData.connected)?`<button class="primary new-event" data-act="addEvent" aria-label="Add event" ${calendarData?"":"disabled"}>${icon("plus")}<span>Add event</span></button>`:"";
  const notice=full&&data?.connected===false?
    (calendarAdmin?'<button data-act="calendarSetup" class="text-btn">Connect Google Calendar and Twilio</button>':"Connect Google Calendar on the host Mac."):"";
  const foot=status||review||notice?`<div class="calendar-info" role="status">${review}${status?`<span>${safe(status)}</span>`:notice}</div>`:
    next?`<button class="cal-next" data-day="${next.day}"><strong>${next.day===today?"Today":fmt(new Date(next.day+"T12:00"),{month:"short",day:"numeric"})}</strong>${memberTag(next.member,true)}<span>${safe(next.title)}</span><time>${eventTime(next)}</time></button>`:"";
  updateWidget("calendar",`<div class="widget-head"><h2 class="widget-title">${icon("calendar")}${fmt(first,{month:"long",year:"numeric"})}</h2>
    <div class="pair">${btn("prev","prev","Previous month")}<button class="today-action" data-act="today">Today</button>${btn("next","next","Next month")}${setup}${add}</div>${legend}</div>
    <div class="month${full?" with-entries":""}">${days}</div>${foot}`);
}
async function loadCalendar(){
  const agenda=$("#panel[open] [data-agenda]");
  if((!$("#calendar")&&!agenda)||draft||document.hidden)return;
  const {month:visibleMonth,today}=calendarMonth(), id=++calendarRequest;
  const month=agenda?agenda.dataset.agenda.slice(0,7):visibleMonth;
  const previous=agenda?agendaData:calendarData;
  let data;
  try{data=await request("calendar?month="+month)}
  catch{data={...(previous?.month===month?previous:{}),error:"Calendar unavailable. Retrying…"}}
  if(id!==calendarRequest)return;
  const next={...data,month,today};
  if($("#calendar")&&month===calendarMonth().month&&JSON.stringify(next)!==JSON.stringify(calendarData)){
    calendarData=next;
    renderCalendar();
  }
  const selected=$("#panel[open] [data-agenda]")?.dataset.agenda;
  if(selected?.startsWith(month)&&JSON.stringify(next)!==JSON.stringify(agendaData))showDay(selected,next);
}
function eventDetails(entry){
  const date=day=>fmt(new Date(day+"T12:00"),{month:"short",day:"numeric",year:"numeric"});
  const when=entry.startDay&&entry.time?eventTime(entry,true):
    `${entry.startDay?date(entry.startDay)+" – "+date(entry.endDay):date(entry.day)} · ${eventTime(entry,true)}`;
  return `<strong>${safe(entry.title)}</strong><time>${when}</time>${memberTag(entry.member)}
    ${entry.description?`<p>${safe(entry.description)}</p>`:""}`;
}
function showDay(day,data=calendarData){
  agendaData=data?.month===day.slice(0,7)?data:null;
  const list=agendaData?.events?.filter(entry=>entry.day===day);
  const title=fmt(new Date(day+"T12:00"),{weekday:"long",month:"long",day:"numeric",year:"numeric"});
  const content=list?.length?list.map(entry=>`<div class="agenda-item" ${memberStyle(entry.member)}>
      <div>${eventDetails(entry)}</div>
      <div class="agenda-actions">
        <button data-edit-event="${safe(entry.id)}" aria-label="Edit ${safe(entry.title)}" title="Edit event">${icon("pencil")}</button>
        <button data-delete-event="${safe(entry.id)}" aria-label="Delete ${safe(entry.title)}" title="Delete event">${icon("trash")}</button>
      </div></div>`).join(""):
    `<p class="subtle">${safe(agendaData?.error||(!list?"Loading calendar…":"No events on this day."))}</p>`;
  modal(title,`<div data-agenda="${day}">
    ${list?.length?`<p class="subtle">${list.length} event${list.length===1?"":"s"}</p>`:""}${content}
    ${agendaData?.connected?`<button class="primary" data-act="addEvent" data-date="${day}">${icon("plus")}Add event</button>`:""}
    </div>`,"agenda");
}
function calendarPost(route,body){
  return request("calendar/"+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
}
async function refreshEvent(form,day){
  if($("#upcoming"))loadUpcoming();
  if(!form.isConnected)return loadCalendar();
  if($("#calendar")){
    const start=new Date(day+"T12:00"), now=new Date(calendarMonth().today+"T12:00");
    monthOffset=(start.getFullYear()-now.getFullYear())*12+start.getMonth()-now.getMonth();
  }
  showDay(day,null);
  await loadCalendar();
}
function deleteEvent(entry){
  modal("Delete event?",`<form id="delete-event">
    <div class="agenda-item" ${memberStyle(entry.member)}><div>${eventDetails(entry)}</div></div>
    <p class="subtle">${entry.startDay?"This removes the entire date range":"This removes the event"} from the Household calendar for everyone.</p>
    <p class="form-error" role="alert"></p>
    <div class="form-actions"><button type="button" class="quiet" autofocus>Cancel</button>
      <button type="submit" class="danger">Delete event</button></div></form>`,"agenda");
  const form=$("#delete-event"), submit=$("[type=submit]",form);
  $(".quiet",form).onclick=()=>showDay(entry.day,agendaData);
  form.onsubmit=async e=>{
    e.preventDefault();
    if(submit.disabled)return;
    const error=$(".form-error",form);
    error.textContent="";
    submit.disabled=true;
    submit.textContent="Deleting…";
    try{
      await calendarPost("events/delete",{id:entry.id,versions:entry.versions});
    }catch(reason){
      error.textContent=reason.message;
      submit.disabled=false;
      submit.textContent="Delete event";
      return;
    }
    await refreshEvent(form,entry.day);
  };
}
function eventForm(day,entry){
  const {month,today}=calendarMonth(), members=[...(day?agendaData:calendarData).members];
  day=entry?.startDay||day||(today.startsWith(month)?today:month+"-01");
  const hour=day===today?Math.min(23,Number(fmt(new Date(),{hour:"2-digit",hourCycle:"h23",timeZone:"America/New_York"}))+1):9;
  const id=entry?.id||Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,"0")).join("");
  const action=entry?"Save changes":"Add event";
  let assigned=members.findIndex(m=>m.name===entry?.member?.name&&m.color===entry.member.color);
  if(entry?.member&&assigned<0)assigned=members.push(entry.member)-1;
  modal(entry?"Edit Event":"Add Event",`<form id="event-form" autocomplete="off">
    <div class="event-fields">
      <label class="field">Title<input name="title" maxlength="1600" required placeholder="Event title" value="${safe(entry?.title)}"></label>
      <label class="all-day">${icon("calendar")}All day<input type="checkbox" name="allDay" role="switch"></label>
      <div class="event-dates">
        <label class="field">Starts<input required type="date" name="date" value="${day}"></label>
        <label class="field">Start time<input required type="time" name="time" value="${String(hour).padStart(2,"0")}:00"></label>
        <label class="field">Ends<input required type="date" name="endDate" value="${day}"></label>
        <label class="field">End time<input required type="time" name="endTime"></label>
      </div>
      <div class="durations" role="group" aria-label="Duration">
        <button type="button" data-minutes="30">30 min</button><button type="button" data-minutes="60">1 hour</button>
        <button type="button" data-minutes="120">2 hours</button>
      </div>
      <fieldset class="event-members"><legend>Assign to</legend>
        ${members.map((member,i)=>`<label ${memberStyle(member)}><input type="radio" name="member" value="${i}" aria-label="${safe(member.name)}">${memberTag(member,true)}${safe(member.name)}</label>`).join("")}
        <label><input type="radio" name="member" value="" ${entry?.member?"":"checked"}>Unassigned</label>
      </fieldset>
      <label class="field">Description<textarea name="description" rows="2" maxlength="8192" placeholder="Add details">${safe(entry?.description)}</textarea></label>
    </div>
    <p class="form-error" role="alert"></p>
    <div class="form-actions"><button type="button" class="quiet">Cancel</button>
      <button type="submit" class="primary">${action}</button></div>
  </form>`,"event-panel");
  const form=$("#event-form"), {date,time,endDate,endTime,allDay}=form.elements;
  const buttons=$$("[data-minutes]",form);
  $(".quiet",form).onclick=()=>entry?showDay(entry.day,agendaData):panel.close();
  let minutes=60, days=0;
  function markDuration(duration){
    buttons.forEach(button=>button.setAttribute("aria-pressed",Number(button.dataset.minutes)===duration));
  }
  function updateEnd(){
    if(!date.value||!time.value||allDay.checked)return;
    const end=new Date(date.valueAsNumber+time.valueAsNumber+minutes*60000).toISOString();
    endDate.value=end.slice(0,10);
    endTime.value=end.slice(11,16);
    markDuration(minutes);
  }
  if(entry){
    allDay.checked=time.disabled=endTime.disabled=!entry.time;
    endDate.value=entry.endDay||entry.day;
    if(entry.time){
      time.value=entry.time;
      endTime.value=entry.endTime;
      minutes=(endDate.valueAsNumber+endTime.valueAsNumber-date.valueAsNumber-time.valueAsNumber)/60000;
      markDuration(minutes);
    }else{
      days=(endDate.valueAsNumber-date.valueAsNumber)/86400000;
      time.value="09:00";
      endTime.value="10:00";
    }
    if(assigned>=0)form.elements.member.value=String(assigned);
  }else updateEnd();
  buttons.forEach(button=>button.onclick=()=>{minutes=Number(button.dataset.minutes);updateEnd()});
  allDay.onchange=()=>{
    time.disabled=endTime.disabled=allDay.checked;
    if(allDay.checked){
      if(endTime.value==="00:00"&&endDate.value>date.value)endDate.valueAsNumber-=86400000;
      days=date.value&&endDate.value>=date.value?(endDate.valueAsNumber-date.valueAsNumber)/86400000:0;
    }else{
      if(!time.value)time.value="09:00";
      if(!endTime.value)endTime.value="10:00";
      minutes=days*1440+(endTime.valueAsNumber-time.valueAsNumber)/60000;
      if(minutes<=0||endTime.value==="00:00")minutes+=1440;
      updateEnd();
    }
  };
  date.onchange=time.onchange=()=>{
    if(allDay.checked&&date.value)endDate.valueAsNumber=date.valueAsNumber+days*86400000;
    else updateEnd();
  };
  endDate.onchange=endTime.onchange=()=>{
    if(allDay.checked){
      if(date.value&&endDate.value>=date.value)days=(endDate.valueAsNumber-date.valueAsNumber)/86400000;
      return;
    }
    const duration=(endDate.valueAsNumber+endTime.valueAsNumber-date.valueAsNumber-time.valueAsNumber)/60000;
    if(duration>0)minutes=duration;
    markDuration(duration);
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const submit=$("[type=submit]",form), error=$(".form-error",form);
    if(submit.disabled)return;
    const values=Object.fromEntries(new FormData(form));
    submit.disabled=true;
    $(".event-fields",form).inert=true;
    submit.textContent="Saving…";
    error.textContent="";
    try{
      await calendarPost(entry?"events/edit":"events",{...values,id,versions:entry?.versions,allDay:allDay.checked,
        member:members[values.member]===members[assigned]?undefined:members[values.member]||null});
    }catch(reason){
      error.textContent=reason.message;
      $(".event-fields",form).inert=false;
      submit.disabled=false;
      submit.textContent=action;
      error.scrollIntoView({block:"nearest"});
      return;
    }
    const selected=entry?.day;
    const keep=selected>=values.date&&(selected<values.endDate||(selected===values.endDate&&(allDay.checked||values.endTime!=="00:00")));
    await refreshEvent(form,keep?selected:values.date);
  };
}
function showReviews(){
  const reviews=calendarData.reviews;
  modal("Check dates",`<p class="subtle">${calendarAdmin?"Check the date and times for each note.":"Open Calendar on the host Mac to set these dates."}</p>`+
    reviews.map(item=>`<div class="review-item"><span>${memberTag(item.member)}<b>${safe(item.review)}</b><small>Received ${safe(item.received)}</small></span>
      ${calendarAdmin?`<button class="text-btn" data-review="${item.id}">Set date</button>`:""}</div>`).join(""));
}
function reviewNote(id){
  const item=calendarData.reviews.find(entry=>entry.id===id);
  if(!item||!calendarAdmin)return;
  modal("Review event",`<form id="review-form">${memberTag(item.member)}
    <label class="field">Title<input required name="title" maxlength="1600" value="${safe(item.review)}"></label>
    <label class="field">Date<input required name="date" type="date"></label>
    <div class="event-dates">
      <label class="field">Start time<input name="time" type="time"></label>
      <label class="field">End time<input name="endTime" type="time"></label>
    </div>
    <p class="subtle">Times are Eastern. Leave both blank for all day, or enter just a start time for one hour.</p>
    <p class="form-error" role="alert"></p>
    <div class="form-actions"><button type="button" class="quiet" data-act="reviews">Back</button><button class="primary">Add to calendar</button></div></form>`);
  $("#review-form").onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget;
    e.submitter.disabled=true;
    try{
      await calendarPost("review",{id,...Object.fromEntries(new FormData(form))});
      if(form.isConnected)panel.close();
      notify("Date saved. Syncing with Google Calendar…");loadCalendar();
    }catch(error){$(".form-error",form).textContent=error.message;e.submitter.disabled=false}
  };
}
async function calendarMembers(){
  if(screenOnly)return;
  let config;
  try{config=await request("calendar/members")}catch(error){notify(error.message);return}
  modal("User management",`<form id="member-form" autocomplete="off">
    <p class="subtle">Saved numbers can add notes and events by text. Household automatically accepts pending invitations from saved email addresses, even when events overlap. Separate addresses with commas.${config.members.some(m=>m.last4)?" Leave masked contacts blank to keep them. Enter a new number or a full email list to replace them.":""}</p>
    <div id="members"></div>
    <button type="button" class="text-btn" id="add-member">${icon("plus")}Add user</button>
    <p class="form-error" role="alert"></p>
    <div class="form-actions"><button type="button" class="quiet" data-act="close">Cancel</button><button class="primary">Save changes</button></div>
  </form>`,"member-settings");
  const form=$("#member-form"), list=$("#members");
  let sequence=0;
  function addMember(person={},index){
    const id=++sequence;
    const used=$$('input[type="radio"]:checked',list).map(input=>input.value);
    const color=person.color||Object.keys(eventColors).find(key=>!used.includes(key))||"1";
    list.insertAdjacentHTML("beforeend",`<fieldset class="member-row" aria-label="User ${id}">
      <label class="field">Display name<input name="name" required maxlength="40" value="${safe(person.name)}" placeholder="Name"></label>
      <label class="field">Mobile number<input name="number" type="tel" ${person.last4?"":"required"} value="${safe(person.number)}" placeholder="${person.last4?"••• ••• "+safe(person.last4):"(555) 010-0101"}"></label>
      ${btn("removeMember","trash","Remove user","square soft")}
      <label class="field member-emails">Email addresses<input name="emails" type="email" multiple autocapitalize="none" spellcheck="false"
        value="${safe(person.emails?.join(", "))}" placeholder="${person.emailCount?`${person.emailCount} saved`:"home@example.com, work@example.com"}"></label>
      ${person.emailCount?'<label class="clear-emails"><input type="checkbox" name="clearEmails"> Remove saved email addresses</label>':""}
      <div class="member-colors" role="radiogroup" aria-label="User color">
        ${Object.entries(eventColors).map(([key,[label,hex]])=>`<label title="${label}" style="--member:${hex}">
          <input type="radio" name="color-${id}" value="${key}" aria-label="${label}" ${key===color?"checked":""}>${icon("check")}</label>`).join("")}
        <output>${eventColors[color][0]}</output>
      </div>
    </fieldset>`);
    const row=list.lastElementChild;
    if(person.last4)row.dataset.index=index;
    enableKeyboard(row);
    const clear=$("[name=clearEmails]",row);
    if(clear)clear.onchange=()=>{$("[name=emails]",row).disabled=clear.checked};
    row.onchange=e=>{if(e.target.type==="radio")$("output",row).textContent=eventColors[e.target.value][0]};
    $("button",row).onclick=()=>{row.remove();$("#add-member").focus()};
  }
  config.members.forEach(addMember);
  if(!config.members.length)addMember();
  $("#add-member").onclick=()=>{addMember();$("input",list.lastElementChild).focus()};
  form.onsubmit=async e=>{
    e.preventDefault();
    const members=$$(".member-row",list).map(row=>{
      const input=$("[name=emails]",row), masked=$("[name=clearEmails]",row);
      const emails=input.value?input.value.split(","):[];
      return {name:$("[name=name]",row).value,number:$("[name=number]",row).value,
        color:$('input[type="radio"]:checked',row).value,index:row.dataset.index&&Number(row.dataset.index),
        emails:masked?.checked?[]:masked&&!emails.length?undefined:emails};
    });
    e.submitter.disabled=true;
    try{
      await calendarPost("members",{members,revision:config.revision});
      if(form.isConnected)panel.close();
      sync();
      loadCalendar();
      loadUpcoming();
      notify(members.length?"Users saved":"No numbers can add notes or events by text");
    }catch(error){$(".form-error",form).textContent=error.message;e.submitter.disabled=false}
  };
}
async function calendarSetup(result){
  if(!calendarAdmin)return;
  let config;
  try{config=await request("calendar/setup")}catch(error){notify(error.message);return}
  const message={connected:"Google Calendar connected.",expired:"Sign-in expired or was cancelled. Try again.",
    failed:"Could not connect. Check that the Calendar API is enabled and sign in with the calendar owner’s account."}[result];
  modal("Household calendar",`<div class="calendar-setup">
    ${message?`<p class="cal-result" role="status">${safe(message)}</p>`:""}
    <form id="google-form">
      <h3>Google Calendar</h3>
      <p>${config.connected?`Household is connected. In <a href="https://calendar.google.com/calendar/u/0/r/settings" target="_blank" rel="noopener">Google Calendar settings</a>, share Household with family members and allow them to edit events.`:
        `Enable the <a href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noopener">Calendar API</a> and create a <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Desktop app OAuth client</a>. The Google account you sign in with will own a new calendar called Household. Homeboard only requests access to calendars it creates.`}</p>
      <details ${config.connected?"":"open"}><summary>${config.connected?"Reconnect Google":"Connect the calendar owner"}</summary>
      <p>For ongoing access, use an In production OAuth app. Google expires Calendar access after seven days for external apps in Testing.</p>
      <label class="field">Desktop app JSON<input name="client" type="file" accept=".json,application/json" required></label>
      <button class="secondary">Sign in with Google</button></details><p class="form-error" role="alert"></p>
    </form>
    <form id="sms-form" autocomplete="off">
      <h3>Twilio texts</h3>
      <p>In <a href="https://console.twilio.com/" target="_blank" rel="noopener">Twilio</a>, add your number to a Messaging Service and choose “Receive the message”. Grant the restricted key only <code>twilio/messaging/messages/list</code>.</p>
      <p>${config.members.length?`${config.members.length} approved mobile number${config.members.length===1?"":"s"}.`:"No numbers approved yet."} Manage names, numbers, emails and colors in <a href="/calendar-members">User management</a>.</p>
      <label class="field">Twilio number<input required name="number" type="tel" placeholder="+1 555 010 0100" value="${safe(config.number)}"></label>
      <label class="field">Account SID<input required name="account" placeholder="AC…" value="${safe(config.account)}"></label>
      <label class="field">Restricted key SID<input required name="key" placeholder="SK…" value="${safe(config.key)}"></label>
      <label class="field">Key secret<input type="password" autocomplete="new-password" name="secret" ${config.key?'placeholder="Leave blank to keep the saved key"':"required"}></label>
      <p>New texts are checked every 30 seconds. Dates use Eastern time. Homeboard sends no replies. Twilio may respond to keywords like STOP or HELP.</p>
      <p class="form-error" role="alert">${safe(config.error)}</p>
      <div class="form-actions"><button type="button" data-act="close" class="quiet">Close</button><button class="primary">Save Twilio</button></div>
    </form></div>`);
  $("#google-form").onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget;
    e.submitter.disabled=true;
    try{
      const json=JSON.parse(await form.elements.client.files[0].text());
      const {url}=await calendarPost("google",{installed:json.installed});
      if(form.isConnected)location.assign(url);
    }catch(error){
      $(".form-error",form).textContent=error instanceof SyntaxError?"Select the JSON file from Google Cloud.":error.message;
      e.submitter.disabled=false;
    }
  };
  $("#sms-form").onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget;
    e.submitter.disabled=true;
    try{
      await calendarPost("twilio",Object.fromEntries(new FormData(form)));
      if(form.isConnected)panel.close();
      notify(!config.members.length?"Twilio saved. Add users to allow texts.":config.connected?"Twilio connected. Ready for new texts.":"Twilio saved. Connect Google to sync events.");loadCalendar();
    }catch(error){$(".form-error",form).textContent=error.message;e.submitter.disabled=false}
  };
}
const timerAlert=$("#timer-alert"), enableSound=$("#timer-enable");
const timers=[null,null];
const ringLimit=3*60*1000;
const marimbaStart=3.52;
const numberOffsets=[
  0,0.43,0.96,1.48,2.23,2.78,3.37,3.87,4.31,4.83,5.34,5.87,6.3,
  6.86,7.57,8.24,9.0,9.71,10.38,10.98,11.5,12.21,12.95,13.74,14.61,15.42,
  16.31,17.1,17.76,18.58,19.08,19.82,20.51,21.24,22.06,22.89,23.85,24.61,25.25,
  25.9,26.54,27.3,28.05,28.8,29.69,30.5,31.38,32.14,32.83,33.57,34.06,34.78,
  35.5,36.25,37.13,37.98,38.89,39.66,40.28,41.0,41.62,42.51,43.4,44.28,45.28,
  46.28,47.32,48.26,49.03,49.97,50.55,51.4,52.33,53.17,54.12,55.17,56.2,57.08,
  57.85,58.72,59.3,60.01,60.74,61.44,62.32,63.14,64.01,64.75,65.46,66.2,66.74,
  67.49,68.21,69.01,69.83,70.67,71.6,72.47,73.15,73.95
];
const presetClips={1:[73.95,75.74],5:[75.74,78.39],10:[78.39,80.54],15:[80.54,82.9],30:[82.9,85.01]};
const hourClips={one:[85.01,85.68],many:[85.68,86.28],last:[87.47,89.09]};
const minuteClips={one:[86.28,86.69],many:[86.69,87.47],last:[89.09,90.63]};
const secondClips={last:[90.63,92.82]};
const announcements=new Map();
let nextTimer, timerTick, audio, chime, chimeLoading, ringing, soundTest, voice;
const digits=n=>String(n).padStart(2,"0");
const alarmDay=date=>date.toDateString()===new Date().toDateString()?"Today":"Tomorrow";
function timerText(ms){
  const seconds=Math.ceil(ms/1000);
  return (seconds>=3600?Math.floor(seconds/3600)+":":"")+digits(Math.floor(seconds/60)%60)+":"+digits(seconds%60);
}
async function loadTimerAudio(name){
  const response=await fetch("/"+name+".mp3");
  if(!response.ok)throw new Error("Timer audio unavailable");
  return audio.decodeAudioData(await response.arrayBuffer());
}
function prepareSound(){
  if(!audio){
    audio=new AudioContext();
    audio.onstatechange=tickTimer;
  }
  if(audio.state!=="running")audio.resume().catch(tickTimer);
  if(!chimeLoading){
    chimeLoading=loadTimerAudio("marimba").then(buffer=>{chime=buffer},()=>{
      chimeLoading=null;
      notify("Marimba is unavailable. Check the connection and try again.");
    }).then(tickTimer);
  }
  return chimeLoading;
}
async function announceTimer(timer){
  let buffer;
  try{
    voice??=loadTimerAudio("timer-voice");
    buffer=await voice;
  }catch{
    voice=null;
    return notify("Timer started. Voice unavailable.");
  }
  if(!timers.includes(timer)||timer.end<=Date.now()||timerAlert.open||audio.state!=="running")return;
  const preset=presetClips[timer.duration/60000];
  const parts=[];
  if(preset)parts.push(preset);
  else{
    const seconds=timer.duration/1000;
    const units=[[Math.floor(seconds/3600),hourClips],[Math.floor(seconds/60)%60,minuteClips],[seconds%60,secondClips]]
      .filter(([value])=>value);
    units.forEach(([value,clips],i)=>{
      parts.push([numberOffsets[value-1],numberOffsets[value]]);
      parts.push(i===units.length-1?clips.last:value===1?clips.one:clips.many);
    });
  }
  let startAt=Math.max(audio.currentTime,...Array.from(announcements.values(),item=>item.until));
  const sources=[];
  for(const [start,end] of parts){
    const source=audio.createBufferSource();
    source.buffer=buffer;
    source.connect(audio.destination);
    source.start(startAt,start,end-start);
    sources.push(source);
    startAt+=end-start;
  }
  announcements.set(timer,{sources,until:startAt+.15});
  sources.at(-1).onended=()=>announcements.delete(timer);
}
function playChime(repeat,start=0,offset=0){
  const source=audio.createBufferSource();
  source.buffer=chime;source.loop=repeat;
  source.loopStart=marimbaStart;
  source.loopEnd=chime.duration;
  source.connect(audio.destination);
  source.start(Math.max(0,start),offset);
  if(repeat)source.stop(start+ringLimit/1000);
  return source;
}
function syncSound(alarm,now){
  const ready=audio?.state==="running"&&chime;
  const target=alarm&&ready?audio.currentTime+(alarm.end-now)/1000:null;
  if(ringing&&(target===null||ringing.timer!==alarm||Math.abs(target-ringing.time)>.25)){
    ringing.source.stop();
    ringing=null;
  }
  if(target!==null&&!ringing){
    const offset=clamp((now-(alarm.alertedAt??now))/1000,0,marimbaStart);
    ringing={timer:alarm,time:target,source:playChime(true,target,offset)};
  }
  if(target!==null&&alarm.end<=now&&!alarm.alertedAt){
    alarm.alertedAt=now;
    sessionStorage.setItem("homeboard-timer",JSON.stringify(timers));
  }
  enableSound.hidden=!alarm||timerAlert.open||(audio?.state==="running"&&!!chimeLoading);
  if(timerAlert.open){
    const number=timers.indexOf(nextTimer)+1;
    const label=nextTimer.duration?"Timer "+number+" · "+timerText(nextTimer.duration):"Alarm "+number;
    $("#timer-detail").textContent=ready?label:label+" · Sound unavailable on this screen";
  }
}
enableSound.onclick=()=>{
  try{prepareSound();tickTimer()}catch{notify("Sound is unavailable on this screen")}
};
function addTimer({duration,end}){
  const index=timers.indexOf(null);
  if(index===-1)return;
  soundTest?.stop();
  timers[index]=duration?{duration,end:Date.now()+duration}:{end};
  updateTimers();
  if(duration&&audio)announceTimer(timers[index]);
}
function updateTimers(){
  if(timers.some(Boolean))sessionStorage.setItem("homeboard-timer",JSON.stringify(timers));
  else sessionStorage.removeItem("homeboard-timer");
  if(timers.some(t=>t?.end)){
    try{prepareSound()}catch{notify("Sound is unavailable on this screen")}
  }
  renderTimer();
  tickTimer();
}
function tickTimer(){
  clearTimeout(timerTick);
  const now=Date.now();
  const pending=timers.filter(t=>t?.end).sort((a,b)=>a.end-b.end);
  const alarm=pending.find(t=>t.end+ringLimit>now);
  nextTimer=pending[0];
  if(nextTimer?.end+ringLimit<=now&&pending[1]?.end<=now)nextTimer=pending[1];
  $("#countdown").hidden=!nextTimer;
  if(nextTimer){
    const label=$("#countdown span"),end=new Date(nextTimer.end);
    let text=nextTimer.duration?timerText(Math.max(0,nextTimer.end-now)):shortTime(end);
    if(nextTimer.duration&&nextTimer.end>now&&$("#frame-volume input[id]"))text="Ends "+end.toLocaleTimeString("en-US");
    if(label.textContent!==text)label.textContent=text;
  }
  for(const [timer,{sources}] of announcements){
    if(timers.includes(timer)&&nextTimer.end>now)continue;
    for(const source of sources)source.stop();
    announcements.delete(timer);
  }
  if(nextTimer?.end<=now){
    $("#timer-message").textContent=nextTimer.duration?"Time’s up":shortTime(new Date(nextTimer.end));
    if(!timerAlert.open){
      soundTest?.stop();
      timerAlert.showModal();
    }
  }
  syncSound(alarm,now);
  if(!alarm)return;
  if(timerAlert.open){
    timerTick=setTimeout(tickTimer,alarm.end>now?alarm.end-now:alarm.end+ringLimit-now);
    return;
  }
  let delay=Math.min(nextTimer.end-now,timers.some(t=>t?.duration&&t.end)?1000:30000);
  for(const face of $$("[data-timer-index]")){
    const timer=timers[face.dataset.timerIndex];
    if(!timer.end)continue;
    if(timer.duration){
      const left=timer.end-now,display=$("[role=timer]",face);
      display.textContent=timerText(left);
      display.classList.toggle("long",left>3599000);
      $(".timer-progress",face).style.strokeDashoffset=100*(1-left/timer.duration);
      delay=Math.min(delay,left%1000||1000);
    }else $(".alarm-time span",face).textContent=alarmDay(new Date(timer.end));
  }
  timerTick=setTimeout(tickTimer,delay);
}
$("#timer-alert button").onclick=()=>timerAlert.close();
timerAlert.onclose=()=>{
  timers[timers.indexOf(nextTimer)]=null;
  updateTimers();
};
function timerPresets(duration){
  return `<div class="timer-presets">${[1,5,10,15,30].map(m=>
    `<button type="button" data-minutes="${m}"${duration===m*60000?' aria-current="true"':""}>${m} min</button>`).join("")}</div>`;
}
function renderTimer(){
  const manager=$(".timer-manager",panel);
  if(!$("#timer")&&!manager)return;
  const full=timers.every(Boolean),first=timers.find(Boolean);
  const heading=full?["Timers","timer"]:first&&!first.duration?["Alarm","alarm"]:widgets.timer;
  const faces=timers.map((timer,index)=>{
    if(!timer)return "";
    const label=(timer.duration?"Timer ":"Alarm ")+(index+1);
    let body;
    if(timer.duration){
      const left=timer.remaining??Math.max(0,timer.end-Date.now());
      const control=timer.remaining?btn("resumeTimer","play","Resume "+label):btn("pauseTimer","pause","Pause "+label);
      body=`${control}<div class="timer-dial">
        <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="93"/><circle class="timer-progress" cx="100" cy="100" r="93" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100*(1-left/timer.duration)}" transform="rotate(-90 100 100)"/></svg>
        <div>${full?`<small>${label}</small>`:""}<b role="timer" class="${left>3599000?"long":""}">${timerText(left)}</b><span>${timer.remaining?"Paused":"Ends "+shortTime(new Date(timer.end))}</span></div>
      </div>${btn("stopTimer","close","Stop "+label)}`;
    }else{
      const date=new Date(timer.end);
      body=`<div class="alarm-time">${full?`<small>${label}</small>`:""}<b>${shortTime(date)}</b><span>${alarmDay(date)}</span>
        ${full?btn("stopTimer","close","Cancel "+label):'<button data-act="stopTimer" class="secondary">Cancel alarm</button>'}</div>`;
    }
    return `<div class="timer-face" role="group" aria-label="${label}" data-timer-index="${index}">${body}</div>`;
  }).join("");
  const empty=`<div class="timer-face"><div class="timer-empty">${icon("timer")}Set timer or alarm</div></div>`;
  const list=`<div class="timer-list${full?" paired":""}">${faces||empty}</div>`;
  if(manager){
    if(full)manager.innerHTML=list;
    else {manager.remove();panel.close()}
  }
  const add=full?"":`<button data-act="timer" aria-label="${first?"Add":"Set"} timer or alarm" aria-haspopup="dialog" class="square colored">${icon("plus")}</button>`;
  updateWidget("timer",`<div class="widget-head"><h2 class="widget-title">${icon(heading[1])}${heading[0]}</h2>${add}</div>${list}${full?"":timerPresets(first?.duration)}`);
}

function timerPopup(){
  if(timers.every(Boolean)){
    modal("Timers",'<div class="timer-manager"></div><p class="subtle">Stop one to add another.</p>');
    return renderTimer();
  }
  let alarm=false,pm=false;
  const unit=(label,value,max,min=0)=>`<div class="timer-unit">
    ${btn("increase","up","Increase "+label,"step")}
    <input inputmode="numeric" maxlength="2" autocomplete="off" aria-label="${label}" value="${digits(value)}" data-min="${min}" data-max="${max}">
    <span>${label}</span>${btn("decrease","down","Decrease "+label,"step")}</div>`;
  modal(timers.some(Boolean)?"Add timer or alarm":"Timer & alarm",`<div class="timer-modes">
    <button id="mode-countdown">${icon("timer")}Countdown</button><button id="mode-alarm">${icon("alarm")}Alarm</button>
    </div><form id="timer-form">
    <div id="countdown-fields">
      <div class="timer-units">${unit("Hours",0,99)}<b>:</b>${unit("Minutes",15,59)}<b>:</b>${unit("Seconds",0,59)}</div>
      ${timerPresets()}
    </div>
    <div id="alarm-fields">
      <div class="timer-units">${unit("Hours",7,12,1)}<b>:</b>${unit("Minutes",30,59)}
        <div class="timer-period"><button type="button">AM</button><button type="button">PM</button></div>
      </div>
      <div class="alarm-preview" aria-live="polite">${icon("calendar")}<span></span></div>
    </div>
    <div class="timer-sound"><button type="button" class="text-btn" id="test-sound">${icon("speaker")}Test sound</button>
      <span role="status">Keep Homeboard open on this screen.</span></div>
    <button class="primary" type="submit"></button>
    </form>`,"timer-setup");
  const form=$("#timer-form"), submit=$("[type=submit]",form);
  const countdown=$("#countdown-fields"),alarmFields=$("#alarm-fields");
  const fields=$$("input",countdown),timeFields=$$("input",alarmFields);
  const number=input=>clamp(Number(input.value),Number(input.dataset.min),Number(input.dataset.max));
  function length(){
    const [h,m,s]=fields.map(number);
    return (h*3600+m*60+s)*1000;
  }
  function alarmTime(){
    const [h,m]=timeFields.map(number);
    const now=new Date(),date=new Date(now);
    date.setHours(h%12+(pm?12:0),m,0,0);
    if(date<=now)date.setDate(date.getDate()+1);
    return date;
  }
  function preview(){
    submit.disabled=!alarm&&!length();
    if(alarm){
      const date=alarmTime();
      $(".alarm-preview span").textContent=alarmDay(date)+", "+fmt(date,{month:"long",day:"numeric"})+" at "+shortTime(date);
      $$(".timer-period button").forEach((b,i)=>b.setAttribute("aria-pressed",!!i===pm));
    }else{
      $$("[data-minutes]",form).forEach(b=>b.setAttribute("aria-pressed",length()===Number(b.dataset.minutes)*60000));
    }
  }
  function selectMode(isAlarm){
    alarm=isAlarm;
    countdown.hidden=alarm;
    alarmFields.hidden=!alarm;
    $("#mode-countdown").setAttribute("aria-pressed",!alarm);
    $("#mode-alarm").setAttribute("aria-pressed",alarm);
    submit.innerHTML=alarm?icon("alarm")+"Set alarm":icon("play")+"Start timer";
    preview();
  }
  $("#mode-countdown").onclick=()=>selectMode(false);
  $("#mode-alarm").onclick=()=>selectMode(true);
  $$(".timer-period button").forEach((b,i)=>b.onclick=()=>{pm=!!i;preview()});
  $$("[data-minutes]",form).forEach(b=>b.onclick=()=>{
    fields.forEach((field,i)=>field.value=i===1?digits(b.dataset.minutes):"00");
    preview();
  });
  for(const input of [...fields,...timeFields]){
    const step=by=>{
      const min=Number(input.dataset.min),max=Number(input.dataset.max),value=number(input)+by;
      input.value=digits(value>max?min:value<min?max:value);
      preview();
    };
    input.onfocus=()=>input.select();
    input.onclick=()=>input.select();
    input.oninput=()=>{input.value=input.value.replace(/\D/g,"");preview()};
    input.onblur=()=>{input.value=digits(number(input))};
    input.onkeydown=e=>{
      if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();step(e.key==="ArrowUp"?1:-1)}
    };
    $("[data-act=increase]",input.parentElement).onclick=()=>step(1);
    $("[data-act=decrease]",input.parentElement).onclick=()=>step(-1);
  }
  $("#test-sound").onclick=async()=>{
    const status=$(".timer-sound span");
    try{
      await prepareSound();
      if(!status.isConnected||!panel.open||timerAlert.open)return;
      if(!chime){status.textContent="Marimba unavailable. Try again.";return}
      soundTest?.stop();
      const test=soundTest=playChime(false);
      status.textContent="Listen for HAL, then Marimba.";
      test.onended=()=>{if(soundTest===test)status.textContent="Keep Homeboard open on this screen."};
    }catch{status.textContent="Sound is unavailable on this screen."}
  };
  form.onsubmit=e=>{
    e.preventDefault();
    if(submit.disabled)return;
    addTimer(alarm?{end:alarmTime().getTime()}:{duration:length()});
    panel.close();
  };
  selectMode(alarm);
}

function errorView(key){
  const heading=key==="radar"&&!board.dataset.view?"":titleBar(key);
  updateWidget(key,heading+`<div class="empty">${widgets[key][0]} unavailable<button class="text-btn" data-retry="${key}">Try again</button>${key==="weather"?'<button class="text-btn admin" data-act="location">Change city</button>':""}</div>`);
}
async function loadWeather(){
  const id=++weatherID;
  try{
    const data=await request("weather");
    if(id!==weatherID)return;
    weather=data;renderWeather();
  }catch{if(id===weatherID)errorView("weather")}
}
async function loadRadar(){
  const id=++radarID;
  try{
    const data=await request("radar");
    if(id!==radarID)return;
    if(!data.length)throw new Error();
    frames=data;frameIndex=frames.length-1;
    if($("#radar")&&!$("#radar .map"))renderRadar();
    frame();
  }catch{
    if(id!==radarID)return;
    stopRadar();frames=[];errorView("radar");
  }
}
function renderRadar(){
  const expanded=board.dataset.view==="radar";
  const heading=expanded?titleBar("radar",`<div class="pair"><span class="radar-place">${safe(state.place.name.split(",")[0])}</span></div>`):"";
  updateWidget("radar",heading+radarView(expanded));
  if($("#radar .map"))mapWatch.observe($("#radar .map"));
  frame();
}


const hint=matchMedia("(max-width:900px)").matches?"Drag or tap two cards to swap them.":"Drag cards to swap them. Drag dividers to resize.";
const findSlot=(id,layout=draft)=>{
  const r=layout.rows.findIndex(row=>row.some(([key])=>key===id));
  return [r,layout.rows[r].findIndex(([key])=>key===id)];
};
function rowWidths(row){
  const widths=row.map(([,w])=>w);
  const space=12-widths.reduce((sum,w)=>sum+w,0);
  if(space>.01)widths.push(space);
  return widths;
}
function applySizes(){
  const layout=draft||state.layout;
  $$(".row",board).forEach((el,i)=>{
    el.style.flex=`${i===0?layout.split:100-layout.split} 1 0px`;
    el.style.gridTemplateColumns=rowWidths(layout.rows[i]).map(w=>`minmax(0,${w}fr)`).join(" ");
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
function sleepSettings(){
  const section=$("#sleep");
  if(!section)return;
  if(!window.fully?.getStringSetting||!window.fully?.setStringSetting){
    section.innerHTML=`<button data-act="sleepSettings" aria-describedby="frame-back">${icon("alarm")}<span>Sleep Mode</span><small>Set sleep and wake times</small>${icon("next")}</button>`;
    return;
  }
  const disabled=0,daily=8;
  let raw,rules;
  try{
    raw=fully.getStringSetting("sleepSchedule");
    rules=JSON.parse(raw||"[]");
  }catch{
    section.innerHTML='<div>Couldn’t read Sleep Mode from Fully Kiosk.</div>';
    return;
  }
  const rule=rules?.[0];
  if(!Array.isArray(rules)||rules.length>1||(rules.length&&(![disabled,daily].includes(rule?.dayOfWeek)||!rule.sleepTime||!rule.wakeupTime))){
    section.innerHTML='<div>Manage this custom sleep schedule in Fully Kiosk → Power Settings.</div>';
    return;
  }
  const toggle=$("#sleep-mode"),off=$("#screen-off"),on=$("#screen-on");
  let enabled=rule?.dayOfWeek===daily;
  toggle.setAttribute("aria-pressed",enabled);
  off.value=rule?.sleepTime||"22:00";
  on.value=rule?.wakeupTime||"07:00";
  toggle.onclick=off.onchange=on.onchange=e=>{
    if(!off.value||!on.value||off.value===on.value){
      notify("Choose different times for screen off and screen on");
      return renderSettings();
    }
    if(e.currentTarget===toggle)enabled=!enabled;
    try{
      if(fully.getStringSetting("sleepSchedule")!==raw){
        notify("The schedule changed in Fully Kiosk. Check the new times.");
        return renderSettings();
      }
      raw=JSON.stringify([{dayOfWeek:enabled?daily:disabled,sleepTime:off.value,wakeupTime:on.value}]);
      fully.setStringSetting("sleepSchedule",raw);
      if(fully.getStringSetting("sleepSchedule")!==raw)throw new Error();
      toggle.setAttribute("aria-pressed",enabled);
    }catch{
      notify("Couldn’t save Sleep Mode. Check Fully Kiosk’s power settings.");
      renderSettings();
    }
  };
}
function renderSettings(){
  const onFrame=screenOnly&&(window.fully||typeof FullyKiosk!=="undefined");
  board.innerHTML=`<div id="settings" class="scroll">
    <h1>${icon("gear")}Settings</h1>
    <h2>This screen</h2>
    <section>
      <button data-act="theme">${icon("moon")}Dark mode<span class="switch"></span></button>
      ${onFrame?`<div id="frame-volume">${icon("speaker")}Volume
        <input type="range" class="track" aria-label="Volume" min="0" value="0" disabled><output>…</output>
        <button type="button" class="secondary" hidden>Retry</button></div>`:""}
      <button data-act="fullscreen">${icon("full")}Full screen<span class="switch"></span></button>
      ${onFrame?`
        <button data-act="browserSettings" aria-describedby="frame-back">${icon("settings")}<span>Browser settings</span>${icon("next")}</button>
        <button data-act="androidSettings" aria-describedby="frame-back">${icon("gear")}<span>Android settings</span>${icon("next")}</button>`:""}
    </section>
    ${onFrame?`<p id="frame-back">${icon("home")}<span><strong>Swipe left from the right edge</strong> once per page to return to the dashboard.<br>If Fully asks for permissions, tap <strong>Cancel</strong> to leave them unchanged.</span></p>`:""}
    ${onFrame?`<section id="sleep" aria-label="Sleep Mode" aria-describedby="sleep-help">
      <button id="sleep-mode">${icon("alarm")}Sleep Mode<span class="switch"></span></button>
      <label>${icon("moon")}Screen off<input id="screen-off" type="time" required></label>
      <label>${icon("sun")}Screen on<input id="screen-on" type="time" required></label>
    </section>
    <p id="sleep-help">Keep Sleep Mode off in Skylight Calendar to avoid a second schedule.</p>`:""}
    ${screenOnly?"":`<h2>Shared across screens</h2>
    <section>
      <button data-act="edit">${icon("layout")}Home layout${icon("next")}</button>
      <button data-act="location">${icon("location")}Weather location<small>${safe(state.place.name)}</small>${icon("next")}</button>
      <button data-act="calendarMembers">${icon("people")}User management<small>Phone numbers, emails &amp; colors</small>${icon("next")}</button>
      ${onMac?`<a href="/calendar-setup">${icon("calendar")}Household calendar${icon("next")}</a>`:""}
      ${onMac?`<a href="/climate-setup">${icon("thermometer")}Thermostat &amp; Fan${icon("next")}</a>`:""}
      ${onMac?`<a href="/blink">${icon("camera")}Blink cameras${icon("next")}</a>`:""}
    </section>`}
  </div>`;
  if(onFrame)frameVolume();
  appearance();
  sleepSettings();
}
function frameVolume(){
  const row=$("#frame-volume"),slider=$("input",row),output=$("output",row),retry=$("button",row);
  function showLevel(){
    const percent=Math.round(slider.valueAsNumber*100/Number(slider.max))+"%";
    slider.style.setProperty("--pct",percent);
    slider.setAttribute("aria-valuetext",percent);
    output.textContent=percent;
  }
  async function update(level,canRetry=true){
    slider.disabled=true;
    slider.hidden=false;
    retry.hidden=true;
    if(level===undefined)output.textContent="…";
    slider.id="frame-volume-"+crypto.getRandomValues(new Uint32Array(3)).join("-");
    if(nextTimer?.duration)tickTimer();
    try{
      const actual=await request("frame-volume",{method:"POST",signal:AbortSignal.timeout(12000),headers:{"Content-Type":"application/json"},
        body:JSON.stringify({id:slider.id,level})});
      slider.max=actual.max;
      slider.value=actual.level;
      showLevel();
      slider.disabled=false;
    }catch{
      if(!row.isConnected)return;
      slider.hidden=true;
      if(level!==undefined)notify("Couldn’t confirm the volume change. Checking the current level.");
      if(canRetry){
        output.textContent="Checking…";
        setTimeout(()=>{if(row.isConnected)update(undefined,false)},1000);
      }else{
        output.textContent="Unavailable";
        retry.hidden=false;
      }
    }finally{
      slider.removeAttribute("id");
      if(row.isConnected&&nextTimer?.duration)tickTimer();
    }
  }
  slider.oninput=showLevel;
  slider.onchange=()=>update(slider.valueAsNumber);
  retry.onclick=()=>update();
  update();
}
function renderBoard(){
  mapWatch.disconnect();
  const view=board.dataset.view;
  const all=view==="all";
  dock.hidden=!!draft;
  for(const button of $$("button",dock)){
    if(button.dataset.page===(view||"home"))button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  }
  $("[data-page=all]",dock).setAttribute("aria-pressed",all);
  $("#normal .calendar-members").hidden=!!view&&!all;
  $('#normal [data-act="edit"]').hidden=!!view;
  const title=view==="climate"?widgets.climate[0]:view?pages[view][0]:"Home";
  document.title=view?title+" · Homeboard":"Homeboard";
  board.setAttribute("aria-label",view?title:"Home dashboard");
  board.setAttribute("aria-busy","false");
  const player=$("#music");
  if(view==="music"){
    if(player){
      if(player.hidden){board.replaceChildren(player);player.hidden=false}
    }else{
      board.innerHTML='<section id="music" aria-label="Sonos music player"></section>';
      const host=$("#music");
      import("./music.js").then(module=>{if(host.isConnected)module.mount(host)})
        .catch(()=>host.textContent="Music could not load. Refresh the page to try again.");
    }
    return;
  }
  if(view==="settings")return renderSettings();
  const rows=all?[...defaults.rows,[["calendar"],["music"],["climate"]]]:view?[[[view,12]]]:(draft||state.layout).rows;
  picked=null;
  board.innerHTML=rows.map((row,r)=>`<section class="row" aria-label="Row ${r+1}">${row.map(([id],i)=>{
    const label=(widgets[id]||pages[id])[0];
    const editing=draft?`<button class="shield" data-pick="${id}" aria-label="Move ${label}"><span>${icon("grip")}${label}</span></button>
      <button class="remove-card" data-hide="${id}" aria-label="Hide ${label}" title="Hide ${label}">${icon("minus")}</button>
      ${i<row.length-1?`<div class="divider col-split" tabindex="0" role="separator" aria-label="Resize ${label} horizontally" aria-orientation="vertical" data-cell="${r},${i}"></div>`:""}`:"";
    const preview=all&&id!=="climate";
    const expand=preview||(!view&&!draft)?`<button class="expand" data-page="${id}" aria-label="Open ${label}">${icon("full")}</button>`:"";
    return `<article class="widget ${id}-widget" id="${id==="music"?"music-preview":id}" aria-label="${label}"><div class="body" ${draft||preview?"inert":""}><div class="empty">Loading ${label.toLowerCase()}…</div></div>${editing}${expand}</article>`;
  }).join("")}${draft&&rows.length===2&&!r?'<div class="divider row-split" tabindex="0" role="separator" aria-label="Resize row heights" aria-orientation="horizontal" data-cell="height"></div>':""}</section>`).join("");
  if(all&&player){player.hidden=true;board.append(player)}
  if(!view)applySizes();
  controls();
  renderWeather();renderNotes();renderCameras();renderCalendar();renderTimer();
  if($("#climate"))renderClimate();
  if(all)updateWidget("music-preview",titleBar("music")+'<div class="now-playing">Checking Sonos…</div>');
  if($("#lights")){
    const expand=view?"":icon("next")+'<button class="open-lights" data-page="lights" aria-label="Open all lights"></button>';
    updateWidget("lights",titleBar("lights",`<div class="pair"><span class="light-count"></span>${expand}</div>`)+
      '<div class="light-list scroll"></div>');
    renderLights();
    if(draft&&!lightStates)loadLights();
  }
  if($("#upcoming")){
    updateWidget("upcoming",titleBar("upcoming",icon("next")+
      '<button class="open-calendar" data-page="calendar" aria-label="Open full calendar"></button>')+
      '<div class="upcoming-list"></div>');
    renderUpcoming();
  }
  if($("#radar"))renderRadar();
  if(draft){
    if($("#weather")&&!weather)loadWeather();
    if($("#radar")&&!frames.length)loadRadar();
  }
}
function startEdit(){
  stopRadar();
  delete board.dataset.view;
  draft=structuredClone(state.layout);past=[];future=[];
  renderBoard();
  if(location.pathname!=="/editor")history.replaceState(null,"","/editor");
}
function endEdit(){
  draft=null;past=[];future=[];
  history.replaceState(null,"","/");
  renderBoard();refresh();loadBlink();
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
function distribute(row){
  const spareThird=row.length===2&&row.every(([key])=>key==="timer"||key==="cameras");
  row.forEach(cell=>cell[1]=spareThird?4:12/row.length);
}
function move(from,to,edge=""){
  if(from===to)return;
  const [ri,ci]=findSlot(from),[rj,cj]=findSlot(to);
  revise(()=>{
    const a=draft.rows[ri],b=draft.rows[rj];
    if(edge&&ri!==rj&&b.length<3){
      const [cell]=a.splice(ci,1);
      b.splice(cj+(edge==="after"?1:0),0,cell);
      distribute(a);distribute(b);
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
      row.splice(i,1);distribute(row);
      if(!row.length)draft.rows.splice(r,1);
    }else{
      if(draft.rows.length===1&&draft.rows[0].length>=2)draft.rows.push([]);
      const row=draft.rows.reduce((a,b)=>a.length<b.length?a:b);
      row.push([key,0]);distribute(row);
    }
  });
}
function chooser(){
  const active=draft.rows.flat().map(([id])=>id);
  modal("Widgets",`<p class="subtle">Choose up to six widgets for your home screen.</p><div class="catalog">${Object.entries(widgets).map(([key,[title,glyph,detail]])=>`<button data-toggle="${key}" aria-pressed="${active.includes(key)}" ${(active.includes(key)?active.length===1:active.length>=6)?"disabled":""}><span class="catalog-icon">${icon(glyph)}</span><span><b>${title}</b><small>${detail}</small></span><span class="switch"></span></button>`).join("")}</div><div class="form-actions"><button data-act="close" class="primary">Done</button></div>`);
}
function resize(cell,from,dx,dy){
  if(cell==="height"){
    const max=clamp(100-230/board.clientHeight*100,50,68);
    draft.split=Math.round(clamp(from.split+100*dy/board.clientHeight,100-max,max));
  }else{
    const [r,i]=cell.split(",").map(Number);
    const row=from.rows[r],total=row[i][1]+row[i+1][1];
    const w=board.clientWidth-(rowWidths(row).length-1)*parseFloat(getComputedStyle(board).gap);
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
  const keyboard=$("#keyboard");
  if(keyboard&&(e.key==="Escape"||e.key==="Tab"||(e.key==="Enter"&&e.target.type!=="textarea"))){
    if(e.key==="Escape")e.preventDefault();
    keyboard.remove();
    return;
  }
  if(!draft||panel.open||timerAlert.open||action)return;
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
function openPage(page){
  panel.close();
  const current=board.dataset.view||"home";
  if(page==="all"){
    if(current==="all")page=beforeAll;
    else beforeAll=current;
  }
  if(page===current)return;
  stopRadar();
  if(linkedPages.includes(page))history.replaceState(null,"",location.pathname+"#"+page);
  else if(linkedPages.includes(location.hash.slice(1)))history.replaceState(null,"",location.pathname);
  if(page==="home")delete board.dataset.view;else board.dataset.view=page;
  renderBoard();refresh();loadBlink();
  window.scrollTo(0,0);
  $(`button[data-page="${page}"]`,dock)?.focus({preventScroll:true});
}
window.addEventListener("hashchange",()=>{
  if(!state||draft||!["/","/display"].includes(location.pathname))return;
  if(linkedPages.includes(location.hash.slice(1)))openPage(location.hash.slice(1));
  else if(linkedPages.includes(board.dataset.view))openPage("home");
});
document.addEventListener("click",async e=>{
  if(e.target.inputMode!=="none")$("#keyboard")?.remove();
  const b=e.target.closest("button");
  if(!b||b.disabled||ignoreClick||!state)return;
  const d=b.dataset;
  if(b.matches(".open-calendar"))monthOffset=0;
  if(d.act==="timer")return timerPopup();
  if(d.minutes&&b.closest("#timer"))return addTimer({duration:Number(d.minutes)*60000});
  const face=b.closest("[data-timer-index]");
  if(face){
    const index=face.dataset.timerIndex,timer=timers[index];
    if(d.act==="stopTimer")timers[index]=null;
    if(d.act==="pauseTimer")timers[index]={duration:timer.duration,remaining:Math.max(1,timer.end-Date.now())};
    if(d.act==="resumeTimer")timers[index]={duration:timer.duration,end:Date.now()+timer.remaining};
    return updateTimers();
  }
  if(d.page)return openPage(d.page);
  if(d.light)return switchLight(d.light);
  if(d.pick){
    if(picked&&picked!==d.pick)move(picked,d.pick);
    else {picked=picked?null:d.pick;controls()}
    return;
  }
  if(d.hide)return toggleWidget(d.hide);
  if(d.toggle){toggleWidget(d.toggle);chooser();return}
  if(d.day){
    showDay(d.day);
    if(b.closest("#upcoming"))loadCalendar();
    return;
  }
  if(d.editEvent||d.deleteEvent){
    const day=b.closest("[data-agenda]").dataset.agenda;
    const entry=agendaData.events.find(item=>item.day===day&&item.id===(d.editEvent||d.deleteEvent));
    return d.editEvent?eventForm(day,entry):deleteEvent(entry);
  }
  if(d.review)return reviewNote(d.review);
  if(d.note!==undefined)return noteEditor(Number(d.note));
  if(d.camera!==undefined)return showCamera(d.camera);
  if(d.camPage){cameraPage+=Number(d.camPage);renderCameras();return}
  if(d.retry)return refresh();
  switch(d.act){
    case "ai":askAI();break;
    case "theme":
      root.classList.toggle("dark");
      localStorage.setItem("homeboard-theme",root.classList.contains("dark")?"dark":"light");appearance();break;
    case "fullscreen":
      try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen()}
      catch{notify("Use your browser’s full-screen control")}break;
    case "browserSettings":case "androidSettings":case "sleepSettings":{
      const route=d.act.replace("Settings","-settings");
      const label=$("span",b),title=label.textContent;
      b.disabled=true;
      b.id=route+"-"+crypto.getRandomValues(new Uint32Array(3)).join("-");
      label.textContent="Opening "+title+"…";
      try{
        const result=await request(route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:b.id})});
        if(result.opened&&b.isConnected)openPage("home");
      }catch{
        if(b.isConnected)notify(d.act==="sleepSettings"?"Open Browser settings → Power Settings → Schedule Wakeup and Sleep.":
          d.act==="androidSettings"?"Can’t open Android settings. Check the frame’s connection to the Mac and any kiosk restrictions.":
          "Swipe right from the left edge, then tap Settings in Fully Kiosk.");
      }finally{
        b.removeAttribute("id");
        b.disabled=false;
        label.textContent=title;
      }
      break;
    }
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
    case "blink":blinkSetup();break;
    case "pairCode":newPairCode();break;
    case "blinkCancel":
      try{await blinkAction("cancel");blinkSetup()}catch(error){cameraError(error)}
      break;
    case "blinkDisconnect":confirmDisconnect();break;
    case "stopVideo":stopVideo();break;
    case "blinkRetry":loadBlink();break;
    case "calendarSetup":calendarSetup();break;
    case "addEvent":eventForm(d.date);break;
    case "calendarMembers":calendarMembers();break;
    case "reviews":showReviews();break;
    case "next":case "prev":case "today":monthOffset=d.act==="today"?0:monthOffset+(d.act==="next"?1:-1);renderCalendar();loadCalendar();break;
    case "edit":startEdit();break;
    case "widgets":chooser();break;
    case "reset":revise(()=>draft=structuredClone(defaults));break;
    case "climateSetup":climateSetup();break;
    case "nestMode":case "nestDown":case "nestUp":changeNest(d.act);break;
    case "undo":if(past.length){future.push(draft);draft=past.pop();renderBoard()}break;
    case "redo":if(future.length){past.push(draft);draft=future.pop();renderBoard()}break;
    case "cancel":endEdit();break;
    case "save":
      if(await save({layout:draft})){endEdit();notify("Layout saved")}
      break;
  }
});
function refresh(){
  loadFan();
  loadNest();
  if(!lightStates||$("#lights"))loadLights();
  loadMusicPreview();
  loadUpcoming();
  loadCalendar();
  if($("#weather"))loadWeather();
  if($("#radar")&&!radarTimer)loadRadar();
}
let disconnected=false;
async function sync(){
  if(document.hidden||draft||panel.open||saving)return;
  try{
    const {members,...latest}=await request("state",{signal:AbortSignal.timeout(4000)});
    if(draft||panel.open||saving)return;
    if(JSON.stringify(members)!==JSON.stringify(homeMembers)){
      homeMembers=members;
      $("#normal .calendar-members").innerHTML=memberLabels(members);
    }
    if(latest.revision===state?.revision){
      if(!disconnected)return;
    }else{
      const initial=!state;
      if(!initial&&JSON.stringify(latest.place)!==JSON.stringify(state.place)){weather=null;zoom=8}
      state=latest;
      if(initial&&linkedPages.includes(location.hash.slice(1))&&["/","/display"].includes(location.pathname))board.dataset.view=location.hash.slice(1);
      if(initial&&location.pathname==="/editor")startEdit();else renderBoard();
    }
    disconnected=false;
    if(!draft)refresh();
    loadBlink();
  }catch(error){
    disconnected=true;
    if(!state)board.innerHTML='<div class="empty">Waiting for Homeboard…</div>';
  }
}
const openingSetup=location.pathname==="/calendar-setup", openingMembers=location.pathname==="/calendar-members";
if(openingMembers)board.dataset.view="settings";
if(location.pathname==="/climate-setup")board.dataset.view="climate";
if(openingSetup||location.hash==="#calendar")board.dataset.view="calendar";
clock();appearance();sync().then(()=>{
  const signIn=new URLSearchParams(location.search).get("ai");
  if(onMac&&signIn){
    history.replaceState(null,"","/");
    askAI(signIn);
  }
  if(location.pathname==="/climate-setup"){
    const host=location.hash.slice(1);
    const result=new URLSearchParams(location.search).get("nest");
    history.replaceState(null,"","/#climate");
    climateSetup(host,result);
  }
  if(openingMembers){
    history.replaceState(null,"","/");
    calendarMembers();
  }
  if(openingSetup){
    const result=new URLSearchParams(location.search).get("google");
    history.replaceState(null,"","/#calendar");
    calendarSetup(result);
  }
});
setInterval(()=>{if(!panel.open||$("#panel [data-agenda]"))loadCalendar()},30000);
setInterval(()=>{if(!document.hidden&&!draft&&$("#cameras")&&!viewing)loadBlink()},30000);
document.addEventListener("fullscreenchange",appearance);
document.addEventListener("visibilitychange",()=>{
  if(document.hidden&&panel.classList.contains("ai-panel"))panel.close();
  if(document.hidden){stopRadar();stopVideo();return}
  if(nextTimer)tickTimer();
  clock();sync();if(state&&!draft){refresh();loadBlink()}
});
const savedTimer=sessionStorage.getItem("homeboard-timer");
if(savedTimer){
  let saved;
  try{saved=JSON.parse(savedTimer)}catch{sessionStorage.removeItem("homeboard-timer")}
  const entries=Array.isArray(saved)?saved:[saved];
  timers.forEach((_,i)=>{
    const item=entries[i];
    if(Number.isFinite(item?.end)||Number.isFinite(item?.remaining))timers[i]=item;
  });
  updateTimers();
}
setInterval(clock,10000);
setInterval(renderRain,60000);
setInterval(sync,5000);
setInterval(()=>{if(!draft)loadFan()},5000);
setInterval(()=>{if(!draft)loadNest()},30000);
setInterval(()=>{if(!draft){loadLights();loadMusicPreview()}},10000);
setInterval(()=>{if(state&&!draft&&!document.hidden){refresh();renderCalendar()}},5*60*1000);

