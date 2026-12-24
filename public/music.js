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
  queue:'<path d="M3 5h18M3 11h10M3 17h7M17 11v9l6-4.5Z"/>',
  tv:'<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8M8 10v2m4-5v8m4-6v4"/>',
  speaker:'<rect x="5" y="2" width="14" height="20" rx="3"/><circle cx="12" cy="14.5" r="4"/><path d="M12 6h.01" stroke-width="2.8"/>',
  speakers:'<rect x="1" y="3" width="9" height="18" rx="2"/><rect x="14" y="3" width="9" height="18" rx="2"/><circle cx="5.5" cy="14" r="2"/><circle cx="18.5" cy="14" r="2"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted:'<path d="M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6"/>',
  skip:'<path d="M5 5v14l11-7Z" fill="currentColor"/><path d="M19 5v14" stroke-width="3"/>',
  stop:'<rect x="5" y="5" width="14" height="14" fill="currentColor" rx="1"/>',
  youtube:'<rect x="1" y="4" width="22" height="16" rx="4" fill="#f03" stroke="none"/><path d="M10 8v8l6-4Z" fill="white" stroke="none"/>',
  radio:'<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M8 8a6 6 0 0 0 0 8m8 0a6 6 0 0 0 0-8M5 5a10 10 0 0 0 0 14m14 0a10 10 0 0 0 0-14"/>',
  spotify:'<circle cx="12" cy="12" r="11" fill="currentColor" stroke="none"/><path d="M5 9q7-2.6 14 1M6 12.5q6-2.1 12 1M7 16q5-1.5 10 .7" stroke="var(--panel)" stroke-width="1.8"/>',
  outgoing:'<path d="M6 18 18 6M7 6h11v11"/>'
});

const post=(route,body)=>request("music/"+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
const clockTime=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
const image=(src,lazy=false)=>`<span class="music-cover">${icon("music")}${src?`<img alt="" referrerpolicy="no-referrer" ${lazy?"data-src":"src"}="${safe(src)}">`:""}</span>`;
const spotifyURL=id=>"https://open.spotify.com/"+id.slice(8).replace(":","/");

export function mount(host){
  const find=q=>$(q,host);
  const volumeTargets=new Map();
  let rooms=[], selected="", connections={}, busy=false, polling=null, version=0, editing=false;
  const login=new URLSearchParams(location.search).get("playlists");
  let tab=login===null?"spotify":"playlists", queue, results=[], searchVersion=0, timer, ready=picks[0], lastRead=0;
  if(login!==null){
    history.replaceState(null,"",location.pathname+"#music");
    if(login==="connected")notify("Spotify playlists connected");
    if(login==="cancelled")notify("Spotify sign-in canceled");
    if(login==="failed"||login==="expired")notify("Spotify sign-in didn’t finish. Try again.");
  }
  const lead=()=>rooms.find(r=>r.id===selected);
  const online=()=>lead()?.online&&lead().members.every(id=>rooms.some(r=>r.id===id&&r.online&&r.group===selected));
  host.innerHTML=`<div class="music-deck">
    <div class="music-glow" aria-hidden="true"></div>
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
      <button data-command="stop" aria-label="Stop Spotify Radio" title="Stop Spotify Radio" hidden>${icon("stop")}</button>
    </div>
    <div class="levels"></div>
  </div>
  <div class="music-browser">
    <div class="browse-title"><h1>Music</h1><button class="music-settings" aria-label="Set up music">${icon("settings")}Connections</button></div>
    <div class="spotify-views" hidden>
      <div role="group" aria-label="Spotify view">
        <button data-mode="spotify">Search</button><button data-mode="playlists">Playlists</button>
      </div>
      <button data-pin hidden>${icon("plus")}Pin link</button>
      <button data-refresh hidden>Refresh</button>
    </div>
    <div class="sources" role="group" aria-label="Music source">
      <button data-source="spotify">${icon("spotify")}Spotify</button>
      <button data-source="queue">${icon("queue")}Queue</button>
      <button data-source="radio">${icon("radio")}Radio</button>
      <button data-source="youtube" disabled title="YouTube Radio isn’t connected yet">${icon("youtube")}YouTube Radio</button>
    </div>
    <form class="music-search" role="search">${icon("search")}<input type="search" aria-label="Search music" maxlength="500" autocomplete="off" enterkeyhint="search"></form>
    <div class="result-heading"><h2></h2><button></button></div>
    <div class="music-results" aria-live="polite"></div>
  </div>`;
  enableKeyboard(find(".music-browser"));
  host.addEventListener("error",e=>{if(e.target.matches("img"))e.target.remove()},true);
  const query=find(".music-search input"), list=find(".music-results"), levels=find(".levels"), seek=find(".timeline input");
  const main=find(".play-main"), stop=find('[data-command="stop"]');
  const heading=find(".result-heading h2"), more=find(".result-heading button");

  const views=find(".spotify-views");
  find(".sources").after(views);
  const artInView=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting)continue;
      artInView.unobserve(target);
      target.src=target.dataset.src;
    }
  });

  function draw(){
    const room=lead(), grouped=room?.members.length>1, available=online(), loaded=available&&room.loaded;
    const track=loaded?room:ready, tv=loaded&&room.source==="TV";
    const selector=find(".room-list");
    const roomButtons=rooms.map(r=>`<button data-room="${safe(r.id)}" aria-pressed="${!grouped&&selected===r.id}" ${r.online?"":"disabled"}>${icon(r.source==="TV"?"tv":"speaker")}${safe(r.name)}${r.online?"":" · Offline"}</button>`).join("")+
      (rooms.length===2?`<button data-room="both" aria-pressed="${!!grouped}" ${rooms.every(r=>r.online)?"":"disabled"}>${icon("speakers")}Both</button>`:"");
    if(selector.dataset.last!==roomButtons){selector.innerHTML=roomButtons;selector.dataset.last=roomButtons}
    find(".music-account span").classList.toggle("connected",!!available);
    const cover=find(".album"), art=tv?"tv":track.art||"";
    if(cover.dataset.last!==art){
      cover.innerHTML=tv?icon("tv"):image(track.art);
      const glow=find(".music-glow");
      glow.replaceChildren();
      if(track.art)glow.append($("img",cover).cloneNode());
      cover.dataset.last=art;
    }
    find(".transport").hidden=tv;
    find(".music-track small").textContent=!available?(room?room.name+" unavailable":"No rooms connected"):
      !loaded?"Ready to play":tv?(room.playing?"Now playing":"Connected"):(room.source?room.source+" · ":"")+(room.playing?"Now playing":"Paused");
    find(".music-track h2").textContent=track.title||"Sonos audio";
    find(".music-track p").textContent=track.artist||track.album||room?.name||"";
    const toggle=loaded&&room.playing?(room.actions.includes("Pause")?"pause":"stop"):"play";
    main.dataset.command=loaded?toggle:"start";
    main.setAttribute("aria-label",loaded?toggle[0].toUpperCase()+toggle.slice(1):"Play "+ready.title);
    main.innerHTML=icon(toggle);
    main.disabled=!available||busy||!!(loaded&&!room.playing&&!room.actions.includes("Play"));
    stop.hidden=!loaded||!room.autoplay||toggle==="stop"||!room.actions.includes("Stop");
    stop.disabled=busy;
    for(const action of ["Next","Previous"]){
      find(`[data-command="${action.toLowerCase()}"]`).disabled=!available||busy||!room.actions.includes(action);
    }
    find(".timeline").hidden=!loaded||!room.duration;
    if(loaded&&room.duration){
      seek.max=room.duration;
      seek.disabled=busy||!room.actions.some(action=>action==="Seek"||action==="X_DLNA_SeekTime");
      seek.nextElementSibling.textContent=clockTime(room.duration);
      tick();
    }
    const active=available?rooms.filter(r=>r.group===selected):[];
    const key=active.map(r=>r.id).join();
    if(levels.dataset.key!==key){
      levels.dataset.key=key;
      levels.innerHTML=active.map(r=>`<div class="level" data-level="${safe(r.id)}">
        <button data-step="-1" aria-label="Decrease ${safe(r.name)} volume">${icon("minus")}</button>
        <button data-mute></button>${grouped?`<span>${safe(r.name)}</span>`:""}
        <input type="range" min="0" max="100" aria-label="${safe(r.name)} volume"><output></output>
        <button data-step="1" aria-label="Increase ${safe(r.name)} volume">${icon("plus")}</button></div>`).join("");
    }
    $$(".level",levels).forEach((line,i)=>{
      const r=active[i], button=$("[data-mute]",line), slider=$("input",line);
      const volume=volumeTargets.get(r.id)??r.volume, locked=busy&&!volumeTargets.size;
      $('[data-step="-1"]',line).disabled=locked||volume===0;
      $('[data-step="1"]',line).disabled=locked||volume===100;
      button.innerHTML=icon(r.mute?"muted":"sound");
      button.setAttribute("aria-label",(r.mute?"Unmute ":"Mute ")+r.name);
      button.setAttribute("aria-pressed",!!r.mute);
      button.disabled=slider.disabled=busy||volumeTargets.size>0;
      slider.value=volume;
      slider.style.setProperty("--fill",volume+"%");
      $("output",line).textContent=volume;
    });
    $$(".play-item,.playlist-play",host).forEach(b=>b.disabled=!available||busy);
    if(tab==="queue")markCurrent();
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
    if(polling===version||busy||editing||document.hidden||!host.isConnected)return;
    const requestVersion=version;
    polling=requestVersion;
    try{
      const data=await request("music/state");
      if(requestVersion!==version||editing||!host.isConnected)return;
      const configured=connections.spotify, linked=connections.playlists;
      const connected=data.sonos&&!connections.sonos;
      connections=data;
      if(connected&&panel.open&&$(".sonos-login",panel)){panel.close();notify("Sonos connected")}
      const prior=lead();
      rooms=data.rooms;
      const current=selected?lead():rooms.find(r=>r.online&&r.playing&&r.source!=="TV")||
        rooms.find(r=>r.online&&r.queueTrack)||rooms.find(r=>r.online)||rooms[0];
      const changed=current&&current.group!==selected;
      selected=current?.group||selected;
      lastRead=Date.now();
      draw();
      if(tab==="queue"&&(changed||prior?.online!==lead()?.online||prior?.members.length!==lead()?.members.length||
         (queue&&(queue.room!==selected||prior?.queueSize!==lead()?.queueSize||prior?.queueTrack!==lead()?.queueTrack||prior?.title!==lead()?.title)))){
        queue=null;
        browse();
      }else if((configured!==data.spotify&&tab==="spotify")||
               (tab==="playlists"&&(linked!==data.playlists||configured!==data.spotify)))browse();
    }catch{
      if(requestVersion!==version)return;
      rooms.forEach(r=>r.online=false);
      draw();
      find(".music-track small").textContent="Reconnecting to Sonos";
    }finally{if(polling===requestVersion)polling=null}
  }

  async function send(action,value,room=lead()){
    if(!room||busy)return;
    busy=true;version++;
    draw();
    try{
      const selection=action==="start"?{value:value.id,radio:value.radio}:{value};
      await post("command",{action,...selection,room:room.id,members:room.members});
      if(action==="join"||action==="separate")await new Promise(resolve=>setTimeout(resolve,550));
    }catch(error){notify(error.message)}
    finally{busy=false;await refreshRooms();if(host.isConnected)draw()}
  }

  async function stepVolume(room,step){
    const pending=volumeTargets.size;
    volumeTargets.set(room.id,(volumeTargets.get(room.id)??room.volume)+step);
    if(pending)return draw();
    while(volumeTargets.size){
      const [id,value]=volumeTargets.entries().next().value;
      const target=rooms.find(r=>r.id===id&&r.online);
      if(target)await send("volume",value,target);
      if(volumeTargets.get(id)===value)volumeTargets.delete(id);
    }
    draw();
  }

  function choose(id){
    if(busy)return;
    const room=lead(), other=rooms.find(r=>r.id!==selected);
    if(id==="both"){
      if(!room||!other||room.members.length>1)return;
      modal("Play in both rooms",`<p class="cam-info">Choose the room whose audio to keep. The other room will join it at its own volume.</p>
        <div class="music-choices">${rooms.map(r=>`<button class="secondary" data-keep="${safe(r.id)}">${icon("speaker")}${safe(r.name)}${r.source==="TV"?" · TV":r.playing?" · Playing":""}</button>`).join("")}</div>`);
      $$(".music-choices button",panel).forEach(b=>b.onclick=()=>{
        panel.close();
        selected=b.dataset.keep;
        send("join",rooms.find(r=>r.id!==selected).id);
      });
    }else if(room?.members.length>1&&other){
      modal("Separate rooms?",`<p class="cam-info">Current audio stays in ${safe(room.name)}. ${safe(other.name)} leaves the group.</p>
        <div class="form-actions"><button class="quiet" data-act="close">Cancel</button><button class="primary">Separate rooms</button></div>`);
      $(".primary",panel).onclick=()=>{panel.close();selected=id;send("separate",other.id,room)};
    }else if(id!==selected){
      selected=id;
      draw();
      if(tab==="queue"){query.value="";browse()}
    }
  }

  function markCurrent(){
    const r=lead();
    for(const b of $$(".play-item",list)){
      const item=results[b.dataset.index];
      const current=!!item.number&&item.number===r?.queueTrack&&queue?.room===selected;
      const action=current&&r.playing?"pause":"play";
      b.setAttribute("aria-current",current);
      b.setAttribute("aria-label",(action==="play"?"Play ":"Pause ")+item.title+" by "+item.artist);
      if(!b.lastElementChild.classList.contains("icon-"+action))b.lastElementChild.outerHTML=icon(action);
    }
  }

  function renderResults(items,message){
    artInView.disconnect();
    results=items;
    list.innerHTML=items.map((item,i)=>`<div class="music-row">
      <button class="play-item" data-index="${i}" aria-label="Play ${safe(item.title)}${item.radio||item.id.startsWith("spotify:artist:")?", ":" by "}${safe(item.artist)}" ${online()&&!busy?"":"disabled"}>
        ${item.number?`<span class="queue-number">${item.number}</span>`:""}${image(item.art,true)}<span class="item-name"><strong>${safe(item.title)}</strong><span>${safe(item.artist)}</span></span>${icon("play")}
      </button>
      ${item.id.startsWith("spotify:")?`<a href="${safe(spotifyURL(item.id))}" target="_blank" rel="noopener noreferrer" aria-label="Open ${safe(item.title)} on Spotify" title="Open in Spotify">${icon("outgoing")}</a>`:""}
    </div>`).join("")||`<p class="music-empty">${safe(message||"No matches. Try another title or artist.")}</p>`;
    $$("img[data-src]",list).forEach(img=>artInView.observe(img));
    list.scrollTop=0;
    if(tab==="queue"){
      markCurrent();
      const active=$('[aria-current="true"]',list);
      if(active&&!query.value&&list.scrollHeight>list.clientHeight)list.scrollTop=active.getBoundingClientRect().top-list.getBoundingClientRect().top-8;
    }
  }

  let playlists=[];
  async function loadPlaylists(ticket,offset=0){
    const page=await request("music/playlists?offset="+offset);
    if(ticket!==searchVersion||!host.isConnected)return;
    const scroll=offset?list.scrollTop:0;
    playlists=offset&&page.linked?playlists.concat(page.items):page.items;
    const pinned=new Set(page.pins.map(p=>p.id));
    const saved=playlists.filter(p=>!pinned.has(p.id));
    results=[];
    function tiles(title,items,canRemove=false){
      if(!items.length)return "";
      return `<section class="playlist-section"><h2>${title}</h2><div class="playlist-grid">${items.map(item=>{
        const index=results.push(item)-1;
        return `<div class="playlist-tile">
          <button class="playlist-play" data-index="${index}" aria-label="Play ${safe(item.title)}" ${online()&&!busy?"":"disabled"}>
            ${image(item.art,true)}${icon("play")}<strong>${safe(item.title)}</strong>
          </button>
          <a href="${safe(spotifyURL(item.id))}" target="_blank" rel="noopener noreferrer" aria-label="Open ${safe(item.title)} on Spotify">
            ${icon("spotify")}<span>${safe(item.artist)}</span>${icon("outgoing")}
          </a>
          ${canRemove?`<button data-unpin="${index}" aria-label="Unpin ${safe(item.title)}">${icon("close")}</button>`:""}
        </div>`;
      }).join("")}</div></section>`;
    }
    const local=connections.local&&!screenOnly&&location.hostname==="127.0.0.1";
    const signIn=`<div class="playlist-intro">
      ${icon("spotify")}<h2>Your playlists</h2>
      <p>${local?"Sign in to show your own, followed and private playlists on every Homeboard display.":"Sign in on the host Mac to show your own, followed and private playlists on every Homeboard display."}</p>
      ${local?`<button class="primary" data-login>${connections.spotify?"Sign in with Spotify":"Set up Spotify"}</button>`:
        `<a href="http://127.0.0.1:${safe(location.port)}/?playlists#music" target="_blank" rel="noreferrer">Open on the Mac ${icon("outgoing")}</a>`}
    </div>`;
    artInView.disconnect();
    list.innerHTML=(page.message?`<p class="playlist-message" role="status">${safe(page.message)}</p>`:"")+
      tiles("Pinned",page.pins,true)+(!page.linked?signIn:"")+
      tiles("Saved from Spotify",saved.filter(p=>p.fromSpotify))+
      tiles("Your playlists",saved.filter(p=>!p.fromSpotify))+
      (page.linked&&!playlists.length&&!page.message?'<p class="playlist-message">Save a playlist in Spotify, then tap Refresh.</p>':"")+
      (page.next?`<button class="secondary" data-offset="${page.next}">Load more playlists</button>`:"")+
      (!page.pins.length?`<button class="pin-mix" data-pin>${icon("pin")}<span><b>Pin a favorite mix</b>Copy a playlist link from Spotify to keep Discover Weekly, Daily Mix or another favorite here.</span>${icon("plus")}</button>`:"");
    $$("img[data-src]",list).forEach(img=>artInView.observe(img));
    list.scrollTop=scroll;
  }

  function editPin(item){
    modal(item?"Unpin playlist?":"Pin a Spotify playlist",`<form>
      ${item?`<p class="cam-info">Remove <b>${safe(item.title)}</b> from Homeboard? It will stay in Spotify.</p>`:
        `<p class="cam-info">In Spotify, open a playlist or mix and choose Share → Copy link. Pinned links are visible on every Homeboard display.</p>
        <label class="field">Spotify playlist link<input required name="link" maxlength="1000" autocomplete="off" placeholder="https://open.spotify.com/playlist/…" autofocus></label>`}
      <p class="form-error" role="alert"></p><div class="form-actions"><button type="button" class="quiet" data-act="close">Cancel</button>
      <button type="submit" class="primary">${item?"Unpin":"Pin playlist"}</button></div></form>`);
    const form=$("form",panel);
    form.onsubmit=async e=>{
      e.preventDefault();
      const save=$('[type="submit"]',form);
      save.disabled=true;
      try{
        await post("pin",{link:item?item.id:form.elements.link.value.trim(),remove:!!item});
        if(form.isConnected)panel.close();
        if(tab==="playlists")browse();
        notify(item?"Playlist unpinned":"Playlist pinned");
      }catch(error){$(".form-error",form).textContent=error.message;save.disabled=false}
    };
  }

  let radio;
  async function browse(){
    if(!host.isConnected)return;
    const ticket=++searchVersion, text=query.value.trim(), term=text.toLowerCase();
    const link=/^(https:\/\/open\.spotify\.com\/|spotify:)/i.test(text);
    query.placeholder=tab==="spotify"?(connections.spotify?"Search Spotify or paste a link":"Search picks or paste a Spotify link"):
      tab==="queue"?"Search this queue":"Search stations or genres";
    const showing=tab==="playlists";
    views.hidden=tab!=="spotify"&&!showing;
    query.parentElement.hidden=heading.parentElement.hidden=showing;
    $$(".sources button",host).forEach(b=>b.setAttribute("aria-pressed",(showing?"spotify":tab)===b.dataset.source));
    $$("[data-mode]",views).forEach(b=>b.setAttribute("aria-pressed",tab===b.dataset.mode));
    $$("[data-pin],[data-refresh]",views).forEach(b=>b.hidden=!showing);
    heading.textContent=tab==="spotify"?(text?"Search results":"Quick picks"):
      tab==="queue"?(lead()?.members.length>1?"Group":lead()?.name||"Sonos")+" queue":"SomaFM stations";
    more.textContent=tab==="spotify"?(connections.spotify?"":"Set up search"):tab==="queue"?"Refresh":"";
    list.innerHTML='<p class="music-empty">Loading music…</p>';
    try{
      if(showing)return await loadPlaylists(ticket);
      let items;
      if(tab==="queue"){
        if(!online())return renderResults([],"Choose an available room to see its queue.");
        if(queue?.room!==selected){
          const data=await request("music/queue?room="+encodeURIComponent(selected));
          if(ticket!==searchVersion)return;
          queue={...data,room:selected};
        }
        items=queue.items;
        if(items.length)heading.textContent+=" · "+(items.length===queue.total?queue.total:items.length+" of "+queue.total);
        if(!items.length)return renderResults([],"This queue is empty. Choose a track from Spotify to get started.");
      }
      if(tab==="radio")items=radio??=await request("music/radio");
      if(tab==="spotify")items=text&&(connections.spotify||link)?await request("music/search?q="+encodeURIComponent(text)):picks;
      if(ticket!==searchVersion)return;
      const filter=items===picks||tab!=="spotify";
      renderResults(filter?items.filter(r=>(r.title+" "+r.artist).toLowerCase().includes(term)):items);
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
          <button class="secondary" data-link="playlists" ${local&&connections.spotify?"":"disabled"}>${icon("queue")}Spotify playlists <small>${connections.playlists?"Connected":"Sign in"}</small></button>
          <button class="secondary" data-link="spotify" ${local?"":"disabled"}>${icon("spotify")}Spotify search <small>${connections.spotify?"Connected":"Set up"}</small></button>
        </div>
        <p class="cam-info">For playback, add Spotify in the Sonos app. You can play Spotify links and quick picks without setting up catalog search.</p>
        ${local?"":`<p class="cam-info">On the host Mac, open <a target="_blank" rel="noreferrer" href="http://127.0.0.1:${safe(location.port)}/#music">Music on this Mac</a> and choose Connections to link accounts.</p>`}`);
      $$("[data-link]",panel).forEach(b=>b.onclick=()=>setup(b.dataset.link));
      return;
    }
    if(provider==="playlists"){
      const linked=connections.playlists;
      if(!linked&&location.hostname!=="127.0.0.1"){
        location.assign(`http://127.0.0.1:${location.port}/?playlists#music`);
        return;
      }
      modal("Spotify playlists",`<p class="cam-info">${linked?"Disconnecting hides your library on every display. Pinned links and Spotify search stay available.":"Give Homeboard read-only access to your playlists, including private and collaborative ones. Everyone using the display can see them."}</p>
        <div class="form-actions"><button class="quiet" data-act="close">Cancel</button>
        <button class="${linked?"danger":"primary"}" data-continue>${linked?"Disconnect playlists":"Sign in with Spotify"}</button></div>`);
      $("[data-continue]",panel).onclick=e=>spotifyLogin(e.currentTarget,linked);
      return;
    }
    const connected=connections[provider];
    modal(sonos?"Sonos account":"Spotify search",`<form autocomplete="off">
      ${connected?`<p class="cam-info">${name} is connected. Disconnecting removes its stored credentials from Homeboard. ${!sonos&&connections.playlists?"This also disconnects your playlists. ":""}Local speaker control stays available.</p>`:
        `<p class="cam-info">${sonos?`Register a <a href="https://developer.sonos.com/" target="_blank" rel="noreferrer">Sonos control integration</a>. Point only its HTTPS callback to <b>/api/music/callback</b>. You’ll sign in on Sonos. Local playback also works without this step.`:
        `Create a Web API app in the <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">Spotify dashboard</a>. Use <b>http://127.0.0.1:${safe(location.port)}/callback</b> as the redirect URI for playlist sign-in. Playback uses Spotify in your Sonos app.`}</p>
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

  async function spotifyLogin(button,disconnect=false){
    button.disabled=true;
    try{
      const reply=await post("spotify-login",{disconnect});
      if(reply.url){location.assign(reply.url);return}
      panel.close();notify("Spotify playlists disconnected");await refreshRooms();
    }catch(error){button.disabled=false;notify(error.message)}
  }

  find(".music-account").onclick=find(".music-settings").onclick=()=>setup();
  more.onclick=()=>{
    if(tab==="spotify")return setup("spotify");
    if(tab==="queue")queue=null;
    browse();
  };
  query.oninput=()=>{
    clearTimeout(timer);searchVersion++;
    timer=setTimeout(browse,tab==="spotify"&&connections.spotify?350:120);
  };
  query.form.onsubmit=e=>{e.preventDefault();clearTimeout(timer);browse()};
  host.addEventListener("click",e=>{
    const button=e.target.closest("button");
    if(!button||button.disabled)return;
    const d=button.dataset;
    if(d.pin!==undefined)editPin();
    if(d.unpin!==undefined)editPin(results[d.unpin]);
    if(d.login!==undefined)connections.spotify?spotifyLogin(button):setup("spotify");
    if(d.refresh!==undefined)browse();
    if(d.offset){
      button.disabled=true;
      loadPlaylists(++searchVersion,Number(d.offset)).catch(error=>{button.disabled=false;notify(error.message)});
    }
    if(d.room)choose(d.room);
    if(d.command)send(d.command,d.command==="start"?ready:undefined);
    if(d.source||d.mode){
      tab=d.source||d.mode;query.value="";
      if(tab==="queue")queue=null;
      clearTimeout(timer);browse();
    }
    if(d.index!==undefined){
      const item=results[d.index], room=lead();
      if(button.getAttribute("aria-current")==="true")return send(room.playing?"pause":"play");
      if(room.source==="TV"){
        modal("Switch from TV to music?",`<p class="cam-info">Playing <b>${safe(item.title)}</b> will replace TV audio in ${safe(room.name)}${room.members.length>1?" and its grouped speakers":""}.</p>
          <div class="form-actions"><button class="quiet" data-act="close">Cancel</button><button class="primary">Play music</button></div>`);
        $(".primary",panel).onclick=()=>{panel.close();send("start",item,room)};
      }else{
        if(!item.number&&tab!=="playlists")ready=item;
        send("start",item);
      }
    }
    const line=button.closest(".level");
    if(line){
      const room=rooms.find(r=>r.id===line.dataset.level);
      if(d.step)stepVolume(room,Number(d.step));
      else send("mute",room.mute?0:1,room);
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
  draw();
  if(tab!=="playlists")browse();
  refreshRooms();
  let count=0;
  const interval=setInterval(()=>{
    if(!host.isConnected){clearInterval(interval);artInView.disconnect();return}
    if(!document.hidden&&!host.hidden){tick();if(++count%4===0)refreshRooms()}
  },1000);
}
