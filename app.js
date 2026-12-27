(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  function toggleVGAuthMode(){
    authMode = authMode === "login" ? "signup" : "login";
    $("#authTitle").textContent = authMode === "login" ? "Iniciar sesión" : "Crear cuenta";
    $("#authSubmit").textContent = authMode === "login" ? "Entrar" : "Registrarme";
    $("#usernameLabel").classList.toggle("hidden", authMode !== "signup");
    $("#authSwitchText").textContent = authMode === "login" ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?";
    $("#authSwitch").textContent = authMode === "login" ? "Crear cuenta" : "Iniciar sesión";
    $("#authPassword").autocomplete = authMode === "login" ? "current-password" : "new-password";
  }
  // Captura el clic desde el inicio, aunque otra parte de la inicialización falle.
  document.addEventListener("click", (event) => {
    const switchButton = event.target.closest("#authSwitch");
    if (!switchButton) return;
    event.preventDefault();
    toggleVGAuthMode();
  }, true);

  const cfg = window.VG_CONFIG || {};
  const configured = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    cfg.SUPABASE_URL.startsWith("https://") && !cfg.SUPABASE_URL.includes("PEGA_AQUI"));
  const sb = configured && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  let user = null, profile = null, view = "feed", activeChat = null, authMode = "login";
  let deferredInstall = null;
  const demoVideos = [
    {id:"demo1",caption:"Bienvenidos a Video Global 🌎 Comparte tus ideas y descubre nuevas historias.",username:"video_global",likes_count:128,comments_count:12,video_url:"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",demo:true},
    {id:"demo2",caption:"La creatividad conecta al mundo. ¿Qué te gustaría compartir?",username:"creadores",likes_count:86,comments_count:8,video_url:"https://www.w3schools.com/html/mov_bbb.mp4",demo:true}
  ];
  const toast = (msg) => { const status=$("#authStatus"); if($("#authDialog")?.open && status){ status.textContent=msg; status.classList.remove("hidden"); return; } const el=$("#toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),5000); };
  const showDialog = (id) => $("#"+id).showModal();
  const closeDialog = (id) => $("#"+id).close();
  const escapeHtml = (v="") => String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const initials = (name="VG") => escapeHtml(name.slice(0,2).toUpperCase());
  const requireAuth = () => { if(!user){showDialog("authDialog");return false;} return true; };
  const dateLabel = (d) => new Date(d).toLocaleDateString("es-EC",{day:"numeric",month:"short"});
  async function loadProfile(){
    if(!user){profile=null;return;}
    const {data,error}=await sb.from("profiles").select("*").eq("id",user.id).maybeSingle();
    if(error) console.warn(error);
    profile=data;
  }
  async function refreshAuth(){
    if(!sb){$("#authBtn").textContent="Configurar";return;}
    const {data}=await sb.auth.getSession(); user=data.session?.user||null;
    await loadProfile();
    $("#authBtn").textContent=user ? (profile?.username ? "@"+profile.username : "Mi cuenta") : "Entrar";
    $("#authBtn").onclick=()=>user?switchView("profile"):showDialog("authDialog");
  }
  function switchView(next){
    view=next;
    $$(".view").forEach(x=>x.classList.add("hidden"));
    const target=$("#"+next+"View"); if(target) target.classList.remove("hidden");
    $$("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===next));
    if(next==="profile") loadOwnProfile();
    if(next==="following") loadFollowing();
    if(next==="messages") loadConversations();
    if(next==="discover") loadDiscover();
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function card(video){
    const username=video.username || video.profiles?.username || "creador";
    const liked=!!video.liked_by_me;
    return `<article class="video-card" data-video="${escapeHtml(video.id)}">
      <div class="video-stage"><video src="${escapeHtml(video.video_url)}" playsinline controls preload="metadata" loop></video>
        <div class="video-caption">${video.demo?'<small>VIDEO DE MUESTRA</small>':""}<b>@${escapeHtml(username)}</b><p>${escapeHtml(video.caption||"")}</p></div>
      </div>
      <div class="video-actions">
        ${video.demo?'<span class="muted">Contenido de demostración</span>':`
        <button class="action like ${liked?"liked":""}" data-action="like" data-id="${escapeHtml(video.id)}">♥<small>${Number(video.likes_count||0)}</small></button>
        <button class="action" data-action="comments" data-id="${escapeHtml(video.id)}">▤<small>${Number(video.comments_count||0)}</small></button>`}
        <button class="action" data-action="share" data-id="${escapeHtml(video.id)}">↗<small>Compartir</small></button>
        ${video.demo?"":`<button class="action" data-action="report" data-id="${escapeHtml(video.id)}">⋯<small>Reportar</small></button>`}
      </div></article>`;
  }
  async function fetchVideos(mode="feed"){
    if(!sb) return demoVideos;
    let query=sb.from("videos").select("id,user_id,caption,video_url,created_at,comments_allowed,profiles(username),likes(count),comments(count)").eq("visibility","public").order("created_at",{ascending:false}).limit(30);
    if(mode==="following"){
      if(!user) return [];
      const {data:follows}=await sb.from("follows").select("following_id").eq("follower_id",user.id);
      const ids=(follows||[]).map(x=>x.following_id);
      if(!ids.length) return [];
      query=query.in("user_id",ids);
    }
    const {data,error}=await query;
    if(error){console.error(error);toast("No se pudieron cargar las publicaciones. Mostramos videos de muestra.");return mode==="feed"?demoVideos:[];}
    if(!data?.length) return mode==="feed"?demoVideos:[];
    let likedIds=[];
    if(user){const {data:likes}=await sb.from("likes").select("video_id").eq("user_id",user.id);likedIds=(likes||[]).map(x=>x.video_id);}
    return (data||[]).map(v=>({...v,username:v.profiles?.username,likes_count:v.likes?.[0]?.count||0,comments_count:v.comments?.[0]?.count||0,liked_by_me:likedIds.includes(v.id)}));
  }
  async function renderFeed(target="#feed",mode="feed"){
    const el=$(target); if(!el)return;
    el.innerHTML='<div class="loading">Cargando videos…</div>';
    const videos=await fetchVideos(mode);
    el.innerHTML=videos.map(card).join("");
    if(target==="#feed") $("#feedEmpty").classList.toggle("hidden",videos.length>0);
    if(!videos.length) el.innerHTML='<div class="empty-inline">Todavía no hay publicaciones en esta sección.</div>';
    observeVideos(el);
  }
  function observeVideos(root){
    const vids=root.querySelectorAll("video");
    if(!("IntersectionObserver" in window)){return;}
    const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.play().catch(()=>{});}else e.target.pause();}),{threshold:.65});
    vids.forEach(v=>io.observe(v));
  }
  async function loadFollowing(){await renderFeed("#followingFeed","following");}
  async function loadOwnProfile(){
    const h=$("#profileHeader"), grid=$("#profileVideos");
    if(!user){h.innerHTML='<div class="profile-summary"><div class="avatar">VG</div><div><h2>Tu perfil</h2><p>Inicia sesión para crear tu perfil y publicar.</p><button class="primary" id="profileLoginBtn">Entrar</button></div></div>';h.querySelector("#profileLoginBtn").addEventListener("click",()=>showDialog("authDialog"));grid.innerHTML="";return;}
    const p=profile||{};
    h.innerHTML=`<div class="profile-summary"><div class="avatar">${initials(p.username||"VG")}</div><div><h2>@${escapeHtml(p.username||"usuario")}</h2><p>${escapeHtml(p.bio||"Sin descripción todavía.")}</p><button class="secondary" id="editProfile">Editar perfil</button></div></div>`;
    $("#editProfile").onclick=editProfile;
    const {data}=await sb.from("videos").select("id,caption,video_url,created_at,profiles(username)").eq("user_id",user.id).order("created_at",{ascending:false});
    grid.innerHTML=(data||[]).map(v=>`<button class="video-thumb" data-play="${escapeHtml(v.video_url)}"><video src="${escapeHtml(v.video_url)}" muted playsinline></video><span>${escapeHtml(v.caption||"Video")}</span></button>`).join("")||'<p class="muted">Aún no has publicado videos.</p>';
    grid.querySelectorAll("[data-play]").forEach(b=>b.onclick=()=>window.open(b.dataset.play,"_blank","noopener"));
  }
  async function editProfile(){
    const username=prompt("Nombre de usuario (solo letras, números y _):",profile?.username||"");
    if(username===null)return;
    const bio=prompt("Descripción breve:",profile?.bio||"");
    if(bio===null)return;
    const clean=username.trim().toLowerCase();
    if(!/^[a-z0-9_]{3,24}$/.test(clean)){toast("Usuario: 3-24 caracteres, letras, números o _.");return;}
    const {error}=await sb.from("profiles").update({username:clean,bio:bio.slice(0,160)}).eq("id",user.id);
    if(error)toast(error.message);else{toast("Perfil actualizado.");await loadProfile();loadOwnProfile();}
  }
  async function loadDiscover(){
    const el=$("#discoverResults");el.innerHTML='<p class="muted">Cargando comunidad…</p>';
    if(!sb){el.innerHTML=demoVideos.map(v=>`<div class="discover-item"><video src="${v.video_url}" muted controls></video><p>${escapeHtml(v.caption)}</p></div>`).join("");return;}
    const {data,error}=await sb.from("videos").select("id,caption,video_url,profiles(username)").eq("visibility","public").order("created_at",{ascending:false}).limit(24);
    if(error){el.textContent="No se pudo cargar.";return;}
    const items=(data||[]).length?data:demoVideos;
    el.innerHTML=items.map(v=>`<div class="discover-item">${v.demo?'<small>VIDEO DE MUESTRA</small>':""}<video src="${escapeHtml(v.video_url)}" muted controls playsinline></video><p>@${escapeHtml(v.profiles?.username||v.username||"creador")} · ${escapeHtml(v.caption||"")}</p></div>`).join("");
  }
  async function handleLike(id,btn){
    if(!requireAuth())return;
    const {data:existing}=await sb.from("likes").select("video_id").eq("video_id",id).eq("user_id",user.id).maybeSingle();
    if(existing){const {error}=await sb.from("likes").delete().eq("video_id",id).eq("user_id",user.id);if(error)toast(error.message);else{btn.classList.remove("liked");const n=btn.querySelector("small");n.textContent=Math.max(0,Number(n.textContent)-1);}}
    else{const {error}=await sb.from("likes").insert({video_id:id,user_id:user.id});if(error)toast(error.message);else{btn.classList.add("liked");const n=btn.querySelector("small");n.textContent=Number(n.textContent)+1;}}
  }
  async function showComments(id){
    if(!sb){toast("Configura Supabase para habilitar comentarios.");return;}
    const {data,error}=await sb.from("comments").select("id,body,created_at,profiles(username)").eq("video_id",id).order("created_at",{ascending:true}).limit(100);
    if(error){toast(error.message);return;}
    const lines=(data||[]).map(c=>`@${c.profiles?.username||"usuario"}: ${c.body}`).join("\n");
    const body=prompt("Comentarios:\n"+(lines||"Sé el primero en comentar.")+"\n\nEscribe un comentario nuevo (Cancelar para salir):");
    if(body===null||!body.trim())return;
    if(!requireAuth())return;
    const {error:err}=await sb.from("comments").insert({video_id:id,user_id:user.id,body:body.trim().slice(0,500)});
    if(err)toast(err.message);else{toast("Comentario publicado.");renderFeed();}
  }
  async function reportVideo(id){
    if(!requireAuth())return;
    const reason=prompt("Motivo del reporte: acoso, privacidad, derechos de autor u otro.");
    if(!reason)return;
    const details=prompt("Detalles opcionales (no incluyas datos privados):")||"";
    const {error}=await sb.from("reports").insert({reporter_id:user.id,video_id:id,reason:reason.slice(0,80),details:details.slice(0,500)});
    toast(error?error.message:"Reporte enviado para revisión.");
  }
  async function uploadVideo(e){
    e.preventDefault();if(!requireAuth())return;
    const file=$("#videoFile").files[0];if(!file)return;
    const max=Math.min(Number(cfg.MAX_VIDEO_MB)||50,50)*1024*1024;
    if(file.size>max){toast("El video supera 50 MB. Prueba con un archivo más pequeño.");return;}
    const ext=(file.name.split(".").pop()||"").toLowerCase().replace(/[^a-z0-9]/g,"");
    const types={mp4:"video/mp4",webm:"video/webm",mov:"video/quicktime"};
    if(!types[ext] || (file.type && !file.type.startsWith("video/"))){toast("Formato no permitido. Selecciona un video MP4, WebM o MOV.");return;}
    const contentType=types[ext];
    const btn=e.submitter;btn.disabled=true;btn.textContent="Subiendo…";
    try{
      if(!crypto.randomUUID) throw new Error("Actualiza el navegador para poder subir videos.");
      const path=`${user.id}/${crypto.randomUUID()}.${ext}`;
      const {error:upErr}=await sb.storage.from(cfg.VIDEO_BUCKET||"videos").upload(path,file,{contentType,upsert:false});
      if(upErr)throw upErr;
      const {data:urlData}=sb.storage.from(cfg.VIDEO_BUCKET||"videos").getPublicUrl(path);
      const {error:dbErr}=await sb.from("videos").insert({user_id:user.id,caption:$("#videoCaption").value.trim(),video_url:urlData.publicUrl,storage_path:path,comments_allowed:$("#commentsAllowed").checked,visibility:"public"});
      if(dbErr){await sb.storage.from(cfg.VIDEO_BUCKET||"videos").remove([path]);throw dbErr;}
      closeDialog("uploadDialog");$("#uploadForm").reset();toast("¡Video publicado!");switchView("feed");renderFeed();
    }catch(err){
      console.error(err);
      const message=String(err.message||"");
      if(/bucket.*not found/i.test(message)) toast('Falta crear el bucket público "videos" en Supabase > Storage.');
      else if(/row-level security|policy|permission denied|not authorized/i.test(message)) toast("Supabase bloqueó la subida: revisa las políticas Storage del archivo supabase.sql.");
      else toast(message||"No se pudo subir el video. Revisa tu conexión e inténtalo otra vez.");
    }
    finally{btn.disabled=false;btn.textContent="Publicar video";}
  }
  async function loadConversations(){
    const list=$("#conversationList");if(!user){list.innerHTML='<p class="muted">Inicia sesión para usar mensajes.</p>';return;}
    const {data,error}=await sb.from("conversations").select("id,created_at,conversation_members(user_id,profiles(username))").order("created_at",{ascending:false}).limit(50);
    if(error){list.innerHTML='<p class="muted">No se pudieron cargar los chats.</p>';return;}
    const mine=(data||[]).filter(c=>c.conversation_members?.some(m=>m.user_id===user.id));
    list.innerHTML=mine.map(c=>{const other=c.conversation_members.find(m=>m.user_id!==user.id);return `<button class="conversation" data-chat="${c.id}">@${escapeHtml(other?.profiles?.username||"conversación")}</button>`;}).join("")||'<p class="muted">Aún no tienes conversaciones. Puedes iniciar una desde un perfil cuando esté habilitado.</p>';
    list.querySelectorAll("[data-chat]").forEach(b=>b.onclick=()=>openChat(b.dataset.chat));
  }
  async function openChat(id){
    activeChat=id;$("#messageText").disabled=false;$("#messageForm button").disabled=false;
    const {data,error}=await sb.from("messages").select("id,sender_id,body,created_at").eq("conversation_id",id).order("created_at",{ascending:true}).limit(100);
    if(error){toast(error.message);return;}
    $("#chatMessages").innerHTML=(data||[]).map(m=>`<div class="chat-bubble ${m.sender_id===user.id?"mine":""}">${escapeHtml(m.body)}</div>`).join("");
    $("#chatMessages").scrollTop=$("#chatMessages").scrollHeight;
  }
  async function sendMessage(e){
    e.preventDefault();if(!activeChat||!requireAuth())return;
    const body=$("#messageText").value.trim();if(!body)return;
    const {error}=await sb.from("messages").insert({conversation_id:activeChat,sender_id:user.id,body:body.slice(0,1000)});
    if(error)toast(error.message);else{$("#messageText").value="";openChat(activeChat);}
  }
  async function search(q){
    const el=$("#discoverResults");switchView("discover");
    if(!q.trim()){loadDiscover();return;}
    if(!sb){el.innerHTML='<p class="muted">Conecta Supabase para buscar.</p>';return;}
    const {data,error}=await sb.from("videos").select("id,caption,video_url,profiles(username)").eq("visibility","public").ilike("caption",`%${q.trim().replace(/[%_]/g,"\\$&")}%`).limit(30);
    if(error){toast(error.message);return;}
    el.innerHTML=(data||[]).map(v=>`<div class="discover-item"><video src="${escapeHtml(v.video_url)}" muted controls></video><p>@${escapeHtml(v.profiles?.username||"creador")} · ${escapeHtml(v.caption||"")}</p></div>`).join("")||'<p class="muted">Sin resultados.</p>';
  }
  function bind(){
    $$("[data-view]").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view)));
    $("#authBtn").onclick=()=>showDialog("authDialog");
    $("#uploadOpen").onclick=()=>requireAuth()&&showDialog("uploadDialog");
    $("#emptyUpload").onclick=()=>requireAuth()&&showDialog("uploadDialog");
    $("#safetyOpen").onclick=()=>showDialog("safetyDialog");
    $("#uploadForm").addEventListener("submit",uploadVideo);
    $("#messageForm").addEventListener("submit",sendMessage);
    $("#searchInput").addEventListener("keydown",e=>{if(e.key==="Enter")search(e.target.value);});
    $("#feed").addEventListener("click",e=>{
      const b=e.target.closest("[data-action]");if(!b)return;
      const id=b.dataset.id;
      if(b.dataset.action==="like")handleLike(id,b);
      if(b.dataset.action==="comments")showComments(id);
      if(b.dataset.action==="report")reportVideo(id);
      if(b.dataset.action==="share"){const url=location.href.split("#")[0]+"#video-"+id;navigator.clipboard?.writeText(url).then(()=>toast("Enlace copiado.")).catch(()=>toast(url));}
    });
    // El cambio de modo se maneja mediante el listener delegado instalado al iniciar.
    $("#authForm").addEventListener("submit",async e=>{
      e.preventDefault();if(!sb){toast("Primero configura Supabase en config.js.");return;}
      const email=$("#authEmail").value.trim(),password=$("#authPassword").value,username=$("#authUsername").value.trim().toLowerCase();
      const btn=$("#authSubmit");btn.disabled=true;$("#authStatus").textContent="Procesando…";$("#authStatus").classList.remove("hidden");
      try{
        if(authMode==="signup"){
          if(!/^[a-z0-9_]{3,24}$/.test(username)){toast("El usuario debe tener 3-24 letras, números o _.");return;}
          const {data,error}=await sb.auth.signUp({email,password,options:{data:{username}}});if(error)throw error;
          if(data.user && data.session){closeDialog("authDialog");toast("¡Cuenta creada y sesión iniciada!");}else if(data.user){toast("Solicitud recibida. Revisa tu correo para confirmar la cuenta y luego inicia sesión.");return;}else{throw new Error("Supabase no devolvió un usuario. Revisa Authentication en Supabase.");}
        }else{const {error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;closeDialog("authDialog");toast("Sesión iniciada.");}
        await refreshAuth();renderFeed();
      }catch(err){console.error("VIDEO GLOBAL AUTH:",err);toast(err.message||"Error de autenticación.");}
      finally{btn.disabled=false;}
    });
  }
  window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;$("#installBtn").classList.remove("hidden");});
  $("#installBtn").onclick=async()=>{if(deferredInstall){deferredInstall.prompt();deferredInstall=null;}};
  async function init(){
    bind();
    if(!sb){toast("Modo de vista previa: configura Supabase para activar cuentas, publicaciones y mensajes.");renderFeed();return;}
    await refreshAuth();
    sb.auth.onAuthStateChange(async()=>{await refreshAuth();renderFeed();});
    renderFeed();
    if("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(()=>{});
  }
  init();
})();
