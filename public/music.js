const picks=[
  ["0ofHAoxe9vBkTCp2UQIavz","Dreams","Fleetwood Mac","e52a59a28efa4773dd2bfe1b"],
  ["2Foc5Q5nqNiosCNqttzHof","Get Lucky","Daft Punk, Pharrell Williams, Nile Rodgers","19a88dd5c7118e87d7b1619e"],
  ["3AJwUDP919kvQ9QcozQPxg","Yellow","Coldplay","9164bafe9aaa168d93f4816a"],
  ["6dGnYIeXmHdcikdzNNDMm2","Here Comes the Sun","The Beatles","dc30583ba717007b00cceb25"],
  ["0VjIjW4GlUZAMYd2vXMi3b","Blinding Lights","The Weeknd","8863bc11d2aa12b54f5aeb36"],
  ["7tFiyTwD0nx5a1eklYtX2J","Bohemian Rhapsody","Queen","ce4f1737bc8a646c8c4bd25a"],
  ["0GjEhVFGZW8afUYGChu3Rr","Dancing Queen","ABBA","70f7a1b35d5165c85b95a0e0"],
  ["5ChkMS8OtdzJeqyybCc9R5","Billie Jean","Michael Jackson","4121faee8df82c526cbab2be"]
].map(([id,title,artist,art])=>({id:"spotify:track:"+id,title,artist,art:"https://i.scdn.co/image/ab67616d0000b273"+art}));

Object.assign(paths,{
  speaker:'<rect x="5" y="2" width="14" height="20" rx="3"/><circle cx="12" cy="14.5" r="4"/><path d="M12 6h.01" stroke-width="2.8"/>',
  speakers:'<rect x="1" y="3" width="9" height="18" rx="2"/><rect x="14" y="3" width="9" height="18" rx="2"/><circle cx="5.5" cy="14" r="2"/><circle cx="18.5" cy="14" r="2"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted:'<path d="M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6"/>',
  skip:'<path d="M5 5v14l11-7Z" fill="currentColor"/><path d="M19 5v14" stroke-width="3"/>',
  stop:'<rect x="5" y="5" width="14" height="14" fill="currentColor" rx="1"/>',
  favorite:'<path d="M12 20 4 12a5.5 5.5 0 0 1 8-7 5.5 5.5 0 0 1 8 7Z"/>',
  radio:'<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M8 8a6 6 0 0 0 0 8m8 0a6 6 0 0 0 0-8M5 5a10 10 0 0 0 0 14m14 0a10 10 0 0 0 0-14"/>',
  spotify:'<circle cx="12" cy="12" r="11" fill="currentColor" stroke="none"/><path d="M5 9q7-2.6 14 1M6 12.5q6-2.1 12 1M7 16q5-1.5 10 .7" stroke="var(--panel)" stroke-width="1.8"/>',
  outgoing:'<path d="M6 18 18 6M7 6h11v11"/>'
});

const post=(route,body)=>request("music/"+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
const clockTime=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
const image=src=>`<span class="music-cover">${icon("music")}${src?`<img alt="" referrerpolicy="no-referrer" src="${safe(src)}">`:""}</span>`;
const spotifyURL=id=>"https://open.spotify.com/"+id.slice(8).replace(":","/");

export function mount(host){
  const find=q=>$(q,host);
  let rooms=[], selected="", connections={}, busy=false, polling=false, version=0, editing=false;
  let tab="spotify", results=[], searchVersion=0, timer, ready=picks[0], lastRead=0;
  const lead=()=>rooms.find(r=>r.id===selected);
  const online=()=>lead()?.online&&lead().members.every(id=>rooms.some(r=>r.id===id&&r.online&&r.group===selected));
  host.innerHTML=`<div class="music-deck">
    <div class="music-top">
      <button class="music-account" aria-label="Music connections"><b>SONOS</b><span></span>${icon("gear")}</button>
      <div class="room-list" role="group" aria-label="Play in"></div>
    </div>
    <div class="album"></div>
    <div class="music-track"><small></small><h2></h2><p></p></div>
    <div class="timeline" hidden><time></time><input type="range" min="0" aria-label="Track position"><time></time></div>
    <div class="transport">
      <button data-command="previous" aria-label="Previous track" disabled>${icon("skip")}</button>
      <button class="play-main" aria-label="Play" disabled>${icon("play")}</button>
      <button data-command="next" aria-label="Next track" disabled>${icon("skip")}</button>
    </div>
    <div class="levels"></div>
  </div>
  <div class="music-browser">
    <div class="browse-title"><h1>Music</h1><button class="music-settings" aria-label="Set up music">${icon("settings")}Connections</button></div>
    <div class="music-search">${icon("search")}<input type="search" aria-label="Search music" maxlength="500" autocomplete="off" enterkeyhint="search"></div>
    <div class="sources" role="group" aria-label="Music source">
      <button data-source="spotify">${icon("spotify")}Spotify</button>
      <button data-source="library">${icon("favorite")}Sonos</button>
      <button data-source="radio">${icon("radio")}Radio</button>
    </div>
    <div class="result-heading"><h2></h2><button></button></div>
    <div class="music-results" aria-live="polite"></div>
  </div>`;
  host.addEventListener("error",e=>{if(e.target.matches("img"))e.target.remove()},true);
  const query=find(".music-search input"), list=find(".music-results"), levels=find(".levels"), seek=find(".timeline input");
  const main=find(".play-main"), heading=find(".result-heading h2"), more=find(".result-heading button");

  function draw(){
    const room=lead(), grouped=room?.members.length>1, available=online(), loaded=available&&room.loaded;
    const track=loaded?room:ready;
    const selector=find(".room-list");
    const roomButtons=rooms.map(r=>`<button data-room="${safe(r.id)}" aria-pressed="${!grouped&&selected===r.id}" ${r.online?"":"disabled"}>${safe(r.name)}${r.online?"":" · Offline"}</button>`).join("")+
      (rooms.length===2?`<button data-room="both" aria-pressed="${!!grouped}" ${rooms.every(r=>r.online)?"":"disabled"}>${icon("speakers")}Both</button>`:"");
    if(selector.dataset.last!==roomButtons){selector.innerHTML=roomButtons;selector.dataset.last=roomButtons}
    find(".music-account span").classList.toggle("connected",!!available);
    const cover=find(".album");
    if(cover.dataset.last!==(track.art||"")){
      cover.innerHTML=image(track.art);
      cover.dataset.last=track.art||"";
    }
    find(".music-track small").textContent=!available?(room?room.name+" unavailable":"No rooms connected"):
      !loaded?"Ready to play":room.playing?"Now playing":"Paused";
    find(".music-track h2").textContent=track.title||"Sonos audio";
    find(".music-track p").textContent=track.artist||track.album||room?.name||"";
    const toggle=loaded&&room.playing?(room.actions.includes("Pause")?"pause":"stop"):"play";
    main.dataset.command=loaded?toggle:"start";
    main.setAttribute("aria-label",loaded?toggle[0].toUpperCase()+toggle.slice(1):"Play "+ready.title);
    main.innerHTML=icon(toggle);
    main.disabled=!available||busy||!!(loaded&&!room.playing&&!room.actions.includes("Play"));
    for(const action of ["Next","Previous"]){
      find(`[data-command="${action.toLowerCase()}"]`).disabled=!available||busy||!room.actions.includes(action);
    }
    find(".timeline").hidden=!loaded||!room.duration;
    if(loaded&&room.duration){
      seek.max=room.duration;
      seek.disabled=!room.actions.includes("Seek")||busy;
      seek.nextElementSibling.textContent=clockTime(room.duration);
      tick();
    }
    const active=available?rooms.filter(r=>r.group===selected):[];
    const key=active.map(r=>r.id).join();
    if(levels.dataset.key!==key){
      levels.dataset.key=key;
      levels.innerHTML=active.map(r=>`<div class="level" data-level="${safe(r.id)}"><button></button>
        ${grouped?`<span>${safe(r.name)}</span>`:""}<input type="range" min="0" max="100" aria-label="${safe(r.name)} volume"><output></output></div>`).join("");
    }
    $$(".level",levels).forEach((line,i)=>{
      const r=active[i], button=$("button",line), slider=$("input",line);
      button.innerHTML=icon(r.mute?"muted":"sound");
      button.setAttribute("aria-label",(r.mute?"Unmute ":"Mute ")+r.name);
      button.setAttribute("aria-pressed",!!r.mute);
      button.disabled=slider.disabled=busy;
      slider.value=r.volume;
      slider.style.setProperty("--fill",r.volume+"%");
      $("output",line).textContent=r.volume;
    });
    $$(".play-item",host).forEach(b=>b.disabled=!available||busy);
    if(tab==="spotify")more.textContent=connections.spotify?"":"Set up search";
  }

  function tick(){
    const r=lead();
    if(find(".timeline").hidden||editing||!r?.duration)return;
    seek.value=Math.min(r.duration,r.elapsed+(r.playing?Math.floor((Date.now()-lastRead)/1000):0));
    seek.style.setProperty("--fill",100*seek.value/seek.max+"%");
    seek.previousElementSibling.textContent=clockTime(Number(seek.value));
  }

  async function refreshRooms(){
    if(polling||busy||editing||document.hidden||!host.isConnected)return;
    const requestVersion=version;
    polling=true;
    try{
      const data=await request("music/state");
      if(requestVersion!==version||editing||!host.isConnected)return;
      const configured=connections.spotify;
      const connected=data.sonos&&!connections.sonos;
      connections=data;
      if(connected&&panel.open&&$(".sonos-login",panel)){panel.close();notify("Sonos connected")}
      rooms=data.rooms;
      const current=selected?lead():rooms.find(r=>r.playing&&r.online)||rooms.find(r=>r.online)||rooms[0];
      selected=current?.group||selected;
      lastRead=Date.now();
      draw();
      if(configured!==data.spotify&&tab==="spotify")browse();
    }catch{
      if(requestVersion!==version)return;
      rooms.forEach(r=>r.online=false);
      draw();
      find(".music-track small").textContent="Reconnecting to Sonos";
    }finally{polling=false}
  }

  async function send(action,value,room=lead()){
    if(!room||busy)return;
    busy=true;version++;
    draw();
    try{
      await post("command",{action,value,room:room.id,members:room.members});
      if(action==="join"||action==="separate")await new Promise(resolve=>setTimeout(resolve,550));
    }catch(error){notify(error.message)}
    finally{busy=false;await refreshRooms();if(host.isConnected)draw()}
  }

  function choose(id){
    if(busy)return;
    const room=lead(), other=rooms.find(r=>r.id!==selected);
    if(id==="both"){
      if(!room||!other||room.members.length>1)return;
      modal("Play in both rooms",`<p class="cam-info">Choose the room whose audio to keep. The other room will join it at its own volume.</p>
        <div class="music-choices">${rooms.map(r=>`<button class="secondary" data-keep="${safe(r.id)}">${icon("speaker")}${safe(r.name)}${r.playing?" · Playing":""}</button>`).join("")}</div>`);
      $$(".music-choices button",panel).forEach(b=>b.onclick=()=>{
        panel.close();
        selected=b.dataset.keep;
        send("join",rooms.find(r=>r.id!==selected).id);
      });
    }else if(room?.members.length>1&&other){
      modal("Separate rooms?",`<p class="cam-info">Current audio stays in ${safe(room.name)}. ${safe(other.name)} leaves the group.</p>
        <div class="form-actions"><button class="quiet" data-act="close">Cancel</button><button class="primary">Separate rooms</button></div>`);
      $(".primary",panel).onclick=()=>{panel.close();selected=id;send("separate",other.id,room)};
    }else{selected=id;draw()}
  }

  function renderResults(items,message){
    results=items;
    list.innerHTML=items.map((item,i)=>`<div class="music-row">
      <button class="play-item" data-index="${i}" aria-label="Play ${safe(item.title)} by ${safe(item.artist)}" ${online()&&!busy?"":"disabled"}>
        ${image(item.art)}<span class="item-name"><strong>${safe(item.title)}</strong><span>${safe(item.artist)}</span></span>${icon("play")}
      </button>
      ${item.id.startsWith("spotify:")?`<a href="${safe(spotifyURL(item.id))}" target="_blank" rel="noopener noreferrer" aria-label="Open ${safe(item.title)} on Spotify" title="Open in Spotify">${icon("outgoing")}</a>`:""}
    </div>`).join("")||`<p class="music-empty">${safe(message||"No matches. Try another title or artist.")}</p>`;
    list.scrollTop=0;
  }

  let radio, library;
  async function browse(){
    if(!host.isConnected)return;
    const ticket=++searchVersion, text=query.value.trim(), term=text.toLowerCase();
    const link=/^(https:\/\/open\.spotify\.com\/|spotify:)/i.test(text);
    query.placeholder=tab==="spotify"?(connections.spotify?"Search Spotify or paste a link":"Search picks or paste a Spotify link"):
      tab==="library"?"Search favorites and saved music":"Search stations or genres";
    $$(".sources button",host).forEach(b=>b.setAttribute("aria-pressed",tab===b.dataset.source));
    heading.textContent=tab==="spotify"?(text?"Search results":"Quick picks"):tab==="library"?"Sonos favorites & library":"SomaFM stations";
    more.textContent=tab==="spotify"?(connections.spotify?"":"Set up search"):tab==="library"?"Refresh":"";
    list.innerHTML='<p class="music-empty">Loading music…</p>';
    try{
      let items;
      if(tab==="radio")items=radio??=await request("music/radio");
      if(tab==="library")items=library??=await request("music/library");
      if(tab==="spotify")items=text&&(connections.spotify||link)?await request("music/search?q="+encodeURIComponent(text)):picks;
      if(ticket!==searchVersion)return;
      const filter=items===picks||tab!=="spotify";
      renderResults(filter?items.filter(r=>(r.title+" "+r.artist).toLowerCase().includes(term)):items,
        tab==="library"&&!items.length?"Save a playable station, playlist or song in the Sonos app, then tap Refresh.":"");
      if(tab==="spotify"&&text&&!link&&!connections.spotify){
        list.insertAdjacentHTML("beforeend",`<a class="open-search" href="https://open.spotify.com/search/${encodeURIComponent(text)}" target="_blank" rel="noopener noreferrer">Search on Spotify ${icon("outgoing")}</a>`);
      }
    }catch(error){if(ticket===searchVersion)renderResults([],error.message)}
  }

  function setup(provider){
    const sonos=provider==="sonos", name=sonos?"Sonos":"Spotify";
    if(!provider||!connections.local||screenOnly){
      const local=connections.local&&!screenOnly;
      modal("Music connections",`<p class="cam-info">${rooms.filter(r=>r.online).map(r=>safe(r.name)).join(" · ")||"No local rooms found"}</p>
        <div class="music-choices">
          <button class="secondary" data-link="sonos" ${local?"":"disabled"}>${icon("speaker")}Sonos account <small>${connections.sonos?"Linked":"Local control only"}</small></button>
          <button class="secondary" data-link="spotify" ${local?"":"disabled"}>${icon("spotify")}Spotify search <small>${connections.spotify?"Connected":"Set up"}</small></button>
        </div>
        <p class="cam-info">For playback, add Spotify in the Sonos app. You can play Spotify links and quick picks without setting up catalog search.</p>
        ${local?"":`<p class="cam-info">On the host Mac, open <a target="_blank" rel="noreferrer" href="http://127.0.0.1:${safe(location.port)}/#music">Music on this Mac</a> and choose Connections to link accounts.</p>`}`);
      $$("[data-link]",panel).forEach(b=>b.onclick=()=>setup(b.dataset.link));
      return;
    }
    const connected=connections[provider];
    modal(sonos?"Sonos account":"Spotify search",`<form autocomplete="off">
      ${connected?`<p class="cam-info">${name} is connected. Disconnecting removes its stored credentials from Homeboard. Local speaker control stays available.</p>`:
        `<p class="cam-info">${sonos?`Register a <a href="https://developer.sonos.com/" target="_blank" rel="noreferrer">Sonos control integration</a>. Point only its HTTPS callback to <b>/api/music/callback</b>. You’ll sign in on Sonos. Local playback also works without this step.`:
        `Create a Web API app in the <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">Spotify dashboard</a>. Its credentials enable catalog search. Playback uses Spotify in your Sonos app.`}</p>
        <label class="field">${sonos?"Client key":"Client ID"}<input name="key" required maxlength="150" spellcheck="false"></label>
        <label class="field">Client secret<input name="secret" type="password" required autocomplete="new-password" maxlength="250"></label>
        ${sonos?'<label class="field">Registered HTTPS return address<input name="redirect" type="url" required maxlength="500" placeholder="https://your-site/api/music/callback"></label>':""}`}
      <p class="form-error" role="alert"></p>
      <div class="form-actions"><button type="button" class="quiet" data-act="close">Cancel</button>
      <button type="submit" class="${connected?"danger":"primary"}">${connected?"Disconnect":sonos?"Continue to Sonos":"Enable search"}</button></div></form>`);
    const form=$("form",panel);
    form.onsubmit=async e=>{
      e.preventDefault();
      const save=$('[type="submit"]',form);
      save.disabled=true;
      try{
        const reply=await post("connect",{provider,disconnect:connected,...Object.fromEntries(new FormData(form))});
        if(!form.isConnected)return;
        if(reply.url){
          form.innerHTML=`<p class="cam-info">Allow Homeboard to control your Sonos household, then return to Music.</p>
            <div class="form-actions"><button class="quiet" type="button" data-act="close">Close</button>
            <a class="button primary sonos-login" target="_blank" rel="noreferrer" href="${safe(reply.url)}">Sign in with Sonos</a></div>`;
          return;
        }
        panel.close();notify(name+(connected?" disconnected":" connected"));await refreshRooms();
      }catch(error){$(".form-error",form).textContent=error.message;save.disabled=false}
    };
  }

  find(".music-account").onclick=find(".music-settings").onclick=()=>setup();
  more.onclick=()=>{if(tab==="library"){library=null;browse()}else setup("spotify")};
  query.oninput=()=>{
    clearTimeout(timer);searchVersion++;
    timer=setTimeout(browse,tab==="spotify"&&connections.spotify?350:120);
  };
  query.onkeydown=e=>{if(e.key==="Enter"){clearTimeout(timer);browse()}};
  host.addEventListener("click",e=>{
    const button=e.target.closest("button");
    if(!button||button.disabled)return;
    const d=button.dataset;
    if(d.room)choose(d.room);
    if(d.command)send(d.command,d.command==="start"?ready.id:undefined);
    if(d.source){
      tab=d.source;query.value="";
      if(tab==="library")library=null;
      clearTimeout(timer);browse();
    }
    if(d.index!==undefined){
      ready=results[d.index];
      send("start",ready.id);
    }
    const line=button.closest(".level");
    if(line){
      const room=rooms.find(r=>r.id===line.dataset.level);
      send("mute",room.mute?0:1,room);
    }
  });
  host.addEventListener("input",e=>{
    if(e.target.type!=="range")return;
    editing=true;
    e.target.style.setProperty("--fill",100*e.target.value/e.target.max+"%");
    if(e.target===seek)seek.previousElementSibling.textContent=clockTime(Number(seek.value));
    else e.target.nextElementSibling.textContent=e.target.value;
  });
  host.addEventListener("change",e=>{
    if(e.target.type!=="range")return;
    editing=false;
    if(e.target===seek)send("seek",Number(seek.value));
    else send("volume",Number(e.target.value),rooms.find(r=>r.id===e.target.closest(".level").dataset.level));
  });
  host.addEventListener("pointercancel",()=>{editing=false});
  draw();browse();refreshRooms();
  let count=0;
  const interval=setInterval(()=>{
    if(!host.isConnected){clearInterval(interval);return}
    if(!document.hidden){tick();if(++count%4===0)refreshRooms()}
  },1000);
}
