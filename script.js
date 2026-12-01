/* =====================================================================
   BoardNear - script.js
   Isang file na para sa lahat ng pages (home, find, post, login, messages).
   Order ng sections:
     1. CONFIG & HELPERS   (dating config.js)
     2. DATA               (dating data.js)
     3. AUTH               (dating auth.js)
     4. MAPS               (dating maps.js)
     5. HOME PAGE          (dating page-home.js)
     6. FIND PAGE          (dating page-find.js)
     7. POST PAGE          (dating page-post.js)
     8. LOGIN PAGE         (dating page-login.js)
     9. MESSAGES PAGE      (dating page-messages.js)
    10. MAIN / START       (dating main.js)
   ===================================================================== */
"use strict";


/* =====================================================================
   1. CONFIG & HELPERS
   ===================================================================== */

// Pangalan ng current page (galing sa <body data-page="...">)
const PAGE = document.body.dataset.page;

// Northern Bukidnon State College, Kihare, Tankulan, Manolo Fortich.
// Baguhin ang dalawang number kung hindi tama ang pin ng school.
const SCHOOL = { name: "Northern Bukidnon State College", lat: 8.3596, lng: 124.8686 };

// Google sign-in ay optional. Para i-on:
//  1. Gumawa ng OAuth "Web application" client ID (console.cloud.google.com > APIs & Services > Credentials)
//  2. Ilagay ang site mo (hal. http://localhost:5500) sa "Authorized JavaScript origins"
//  3. I-paste ang client ID sa baba
const CLIENT_ID = "PASTE_YOUR_CLIENT_ID.apps.googleusercontent.com";
const GOOGLE_ENABLED = !CLIENT_ID.startsWith("PASTE_");

const DAY = 864e5;                 // 1 araw sa milliseconds
const WALK_METERS_PER_MIN = 80;    // bilis ng lakad (para sa "min walk")
const PLACEHOLDER_COLORS = [
  ["#7fd1b9", "#2a9d8f"], ["#f5b700", "#e07a1f"], ["#9ad1f5", "#3d7ccf"],
  ["#f4a6b8", "#c9506f"], ["#c3e88d", "#5fa83a"], ["#d3b8f5", "#7a52c7"],
];
const PLACEHOLDER_EMOJI = ["🏠", "🛏️", "🌿", "🏡", "📚", "☀️"];
const QUICK_QUESTIONS = [
  "Is this room still available?",
  "Can I visit this week?",
  "Is the price negotiable?",
  "How much is the deposit?",
];

/* ---- Helpers ---- */

// Shortcut para sa document.querySelector
const $ = selector => document.querySelector(selector);

// Ginagawang pera ang number, hal. 1500 -> "₱1,500"
const peso = n => "₱" + n.toLocaleString("en-PH");

// Gumagawa ng unique id (oras + random)
const uid = () => Date.now() * 1000 + Math.floor(Math.random() * 1000);

// esc(): pinapalitan ang special characters (&, <, >, ", ') para hindi masira ang HTML
// at para iwas XSS kapag naglalagay ng text galing sa user.
const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = value => String(value).replace(/[&<>"']/g, c => ESCAPES[c]);

// store: safe na localStorage/sessionStorage (hindi nag-e-error kahit private mode o puno)
const store = {
  // Kumukuha ng saved value; kapag wala o may error, ibabalik ang fallback
  get(key, fallback, area = localStorage) {
    try {
      const raw = area.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch { return fallback; }
  },
  // Nagse-save ng value; true kung nagtagumpay, false kung hindi
  set(key, value, area = localStorage) {
    try { area.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  },
  // Nagbubura ng saved value
  remove(key, area = localStorage) {
    try { area.removeItem(key); } catch { /* walang magagawa */ }
  },
};

let toastTimer;
// toast(): nagpapakita ng maliit na message sa ibaba ng screen (nawawala after 2.6s)
function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}


/* =====================================================================
   2. DATA  (rooms, favorites, messages, chats + distance/photo helpers)
   ===================================================================== */

// Ang lumang version ay nagsave ng x/y "pixels" sa drawing.
// Kino-convert ito sa totoong coordinates para gumana pa rin ang mga lumang listing.
const GRID_STEP = 0.000036, GRID_CX = 300, GRID_CY = 260;

// migrateRoom(): ginagawang lat/lng ang lumang x/y ng room, tapos tinatanggal ang x/y.
function migrateRoom(room) {
  if (room.lat == null && room.x != null) {
    room.lat = SCHOOL.lat - (room.y - GRID_CY) * GRID_STEP;
    room.lng = SCHOOL.lng + (room.x - GRID_CX) * GRID_STEP;
  }
  delete room.x;
  delete room.y;
  return room;
}

// Ang saved data. Binabasa mula sa localStorage kapag nagbukas ang page.
// Lahat nakasave sa browser na ito lang, kaya hindi nakikita ng ibang computer.
let rooms = store.get("bn-user", []).map(migrateRoom);
let favs = new Set(store.get("bn-favs", []));
let msgs = store.get("bn-msgs", []);   // lumang inbox (ililipat sa chats)

// Tawagin ang mga ito pagkatapos baguhin ang list para ma-save ulit.
const saveRooms = () => store.set("bn-user", rooms);
const saveFavs = () => store.set("bn-favs", [...favs]);
const saveMsgs = () => store.set("bn-msgs", msgs);

// Chat messages ng renter at landlord. Isang chat = isang room + isang renter.
let chats = store.get("bn-chats", []);
const saveChats = () => store.set("bn-chats", chats);

// Ang mga message sa lumang inbox ay ginagawang chat messages (isang beses lang)
if (msgs.length) {
  msgs.forEach(m => chats.push({
    id: m.id, roomId: m.roomId, roomName: m.roomName, owner: m.owner, ownerName: "",
    renter: m.contact.includes("@") ? m.contact.toLowerCase() : "guest-" + m.id,
    renterName: m.from, from: "renter", text: m.text, t: m.t, read: m.read,
  }));
  msgs = [];
  saveMsgs();
  saveChats();
}

// metersFromSchool(): layo mula sa school sa metro (straight line, haversine formula),
// rounded sa pinakamalapit na 10 m.
function metersFromSchool(lat, lng) {
  const R = 6371000, rad = Math.PI / 180;   // R = radius ng earth sa metro
  const dLat = (lat - SCHOOL.lat) * rad, dLng = (lng - SCHOOL.lng) * rad;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(SCHOOL.lat * rad) * Math.cos(lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round((2 * R * Math.asin(Math.sqrt(a))) / 10) * 10;
}

// away(): layo ng isang room mula sa school (m)
const away = room => metersFromSchool(room.lat, room.lng);

// coords(): ibinabalik ang [lat, lng] ng room (format na gusto ng Leaflet)
const coords = room => [room.lat, room.lng];

// photoStyle(): CSS background ng room - ang photo niya, o kulay gradient kung walang photo.
function photoStyle(room, i = room.id) {
  // Single quotes dito kasi ang text na ito ay nasa loob ng style="...", masisira ng double quotes
  if (room.photo) return `background-image:url('${esc(room.photo)}')`;
  const [from, to] = PLACEHOLDER_COLORS[i % 6];
  return `background:linear-gradient(135deg,${from},${to})`;
}

// placeholderEmoji(): emoji na pinapakita kung walang photo ang room
const placeholderEmoji = (room, i = room.id) => (room.photo ? "" : PLACEHOLDER_EMOJI[i % 6]);


/* =====================================================================
   3. AUTH  (sino ang naka-login, Login/Sign out sa header, Google sign-in)
   ===================================================================== */

// Ang naka-login na user (o null). Binabasa mula sa localStorage, o sessionStorage kung hindi "Remember me".
let user = null;
{
  const saved = store.get("bn-auth", null) || store.get("bn-auth", null, sessionStorage);
  if (saved && saved.exp > Date.now()) user = saved;   // valid pa kung hindi pa expired
}

// isMine(): true kung ang room ay pag-aari ng naka-login na user
const isMine = room => Boolean(user) && room.owner === user.email;

// nextUrl(): saan pupunta pagkatapos mag-login. Sariling pages lang (hal. "post.html") ang pinapayagan.
function nextUrl() {
  const next = new URLSearchParams(location.search).get("next") || "";
  return /^[a-z]+\.html$/.test(next) ? next : "find.html";
}

// signOut(): binubura ang session at nire-reload ang page
function signOut() {
  user = null;
  store.remove("bn-auth");
  store.remove("bn-auth", sessionStorage);
  if (window.google && google.accounts) google.accounts.id.disableAutoSelect();
  location.reload();
}

// renderAuth(): ginuguhit ang kanang bahagi ng header (Login button, o Messages + avatar + pangalan + Sign out)
function renderAuth() {
  const box = $("#auth");
  if (!box) return;

  if (!user) {
    // Login ay kailangan lang sa pag-post ng room, kaya walang Login button sa ibang pages
    if (PAGE !== "post") { box.innerHTML = ""; return; }
    const here = location.pathname.split("/").pop() || "index.html";
    box.innerHTML = `<a class="btn pri so" href="login.html?next=${encodeURIComponent(here)}">Login</a>`;
    return;
  }

  // Bilang ng hindi pa nababasang message
  const unread = msgs.filter(m => m.owner === user.email && !m.read).length;
  const avatar = user.picture
    ? `<img class="avatar" src="${esc(user.picture)}" alt="" referrerpolicy="no-referrer">`
    : `<span class="avatar ini">${esc((user.name || "?")[0].toUpperCase())}</span>`;

  box.innerHTML =
    `<a class="btn so" href="messages.html">Messages${unread ? ` (${unread})` : ""}</a>` +
    avatar +
    `<span class="uname">${esc(user.name)}</span>` +
    `<button class="btn so" id="signOut">Sign out</button>`;
  $("#signOut").onclick = signOut;
}

/* ---- Google sign-in (naglo-load lang kung may client ID, at sa login page lang) ---- */

// parseJwt(): binabasa ang laman (payload) ng Google token para makuha ang name, email, picture
function parseJwt(token) {
  const b64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0))));
}

// onGoogleCredential(): tinatawag ng Google pagkatapos mag-sign in; sine-save ang user at pupunta sa next page
function onGoogleCredential(response) {
  try {
    const p = parseJwt(response.credential);
    user = { name: p.name || p.email, email: p.email.toLowerCase(), picture: p.picture || "", exp: Date.now() + 7 * DAY };
    store.set("bn-auth", user);
  } catch {
    toast("Login failed. Try again.");
    return;
  }
  location.href = nextUrl();
}

// loadGoogleButton(): nilo-load ang Google script at ginuguhit ang "Continue with Google" button
function loadGoogleButton() {
  const wrap = $("#gWrap");
  if (!GOOGLE_ENABLED) { wrap.hidden = true; return; }   // itago kung walang client ID
  const script = document.createElement("script");
  script.src = "https://accounts.google.com/gsi/client";
  script.async = true;
  script.onload = () => {
    google.accounts.id.initialize({ client_id: CLIENT_ID, callback: onGoogleCredential });
    google.accounts.id.renderButton($("#gBtn"), {
      theme: "outline", size: "large", text: "continue_with", shape: "rectangular", width: 300,
    });
  };
  script.onerror = () => { wrap.hidden = true; };
  document.head.appendChild(script);
}


/* =====================================================================
   4. MAPS  (shared na map helpers para sa Find at Post pages)
   ===================================================================== */

// mapsAvailable(): true kung na-load ang Leaflet map library (kailangan ng internet)
const mapsAvailable = () => typeof L !== "undefined";

// schoolIcon(): ang marker ng school - dark rounded badge na may graduation cap
function schoolIcon() {
  return L.divIcon({ className: "school-pin", html: "🎓", iconSize: [44, 32], iconAnchor: [22, 16] });
}

// addTiles(): nilalagay ang OpenStreetMap na larawan ng mapa sa isang map
function addTiles(map) {
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
}


/* =====================================================================
   5. HOME PAGE
   ===================================================================== */

// initHome(): pinupunan ang 3 stats box (rooms listed, within 500 m, cheapest)
function initHome() {
  $("#sCount").textContent = rooms.length;
  $("#sNear").textContent = rooms.filter(r => away(r) <= 500).length;
  $("#sMin").textContent = rooms.length ? peso(Math.min(...rooms.map(r => r.price))) : "–";
}


/* =====================================================================
   6. FIND A ROOM PAGE  (map, filters, room list, room dialog, message sa landlord)
   ===================================================================== */

// initFind(): ang buong Find a Room page - map, room list, at pop-up ng room
function initFind() {
  const list = $("#list"), dialog = $("#dlg");
  const filters = {};          // aling filter chips ang naka-on
  let selectedId = null;       // room na bukas ang dialog
  let map = null, markerLayer = null, lastBoundsKey = "";

  /* ---- Map ---- */
  if (mapsAvailable()) {
    map = L.map("map").setView([SCHOOL.lat, SCHOOL.lng], 16);
    addTiles(map);
    L.marker([SCHOOL.lat, SCHOOL.lng], { icon: schoolIcon(), title: SCHOOL.name }).addTo(map).bindTooltip(SCHOOL.name);
    // Mga bilog sa paligid ng school: 250 m, 500 m, 1 km
    [250, 500, 1000].forEach(radius =>
      L.circle([SCHOOL.lat, SCHOOL.lng], { radius, color: "#0f3d3e", weight: 1.5, dashArray: "5 6", fillOpacity: 0 }).addTo(map));
    markerLayer = L.layerGroup().addTo(map);
  } else {
    $("#map").innerHTML = '<p class="empty">The map could not load. Check your internet connection and refresh.</p>';
  }

  // drawMap(): naglalagay ng isang marker sa mapa para sa bawat room na pasok sa filters.
  function drawMap(visible) {
    if (!map) return;
    markerLayer.clearLayers();
    visible.forEach(room => {
      L.marker(coords(room), { title: room.name })
        .addTo(markerLayer)
        .bindTooltip(`${room.name} · ${peso(room.price)}`)
        .on("click", () => openRoom(room.id));
    });
    // I-fit lang ulit ang mapa kapag nagbago ang set ng rooms, para hindi tumalon kapag nag-heart
    const key = visible.map(r => r.id).join(",");
    if (key !== lastBoundsKey) {
      map.fitBounds([[SCHOOL.lat, SCHOOL.lng], ...visible.map(coords)], { padding: [30, 30], maxZoom: 17 });
      lastBoundsKey = key;
    }
  }

  /* ---- Room list ---- */

  // visibleRooms(): ibinabalik lang ang rooms na pasok sa filter chips, naka-sort by price o distance.
  function visibleRooms() {
    const matches = rooms.filter(r =>
      (!filters.price || r.price < 1500) &&
      (!filters.dist || away(r) <= 500) &&
      (!filters.wifi || r.wifi) &&
      (!filters.bath || r.bath) &&
      (!filters.fav || favs.has(r.id)));
    const byPrice = (a, b) => a.price - b.price;
    const byDistance = (a, b) => away(a) - away(b);
    return matches.sort($("#sort").value === "price" ? byPrice : byDistance);
  }

  // cardHTML(): gumagawa ng HTML ng isang room card
  function cardHTML(room) {
    const saved = favs.has(room.id);
    return `
<article class="card${selectedId === room.id ? " on" : ""}" data-id="${room.id}">
  <div class="photo" style="${photoStyle(room)}">${placeholderEmoji(room)}
    <button class="heart" data-fav="${room.id}" aria-pressed="${saved}" aria-label="Save ${esc(room.name)}">${saved ? "♥" : "♡"}</button>
    <span class="badge">${away(room)} m from campus</span>
  </div>
  <div class="cbody">
    <h3><button class="open" data-open="${room.id}">${esc(room.name)}</button></h3>
    <div class="meta">${esc(room.loc)}</div>
    <div class="price">${peso(room.price)}<span class="meta"> /month</span></div>
    <div>${room.wifi ? '<span class="tag">WiFi</span>' : ""}${room.bath ? '<span class="tag">Own bathroom</span>' : ""}</div>
    ${isMine(room) ? `<button class="del" data-del="${room.id}" aria-label="Delete ${esc(room.name)}">Delete</button>` : ""}
  </div>
</article>`;
  }

  // emptyHTML(): mensahe kapag walang makitang room (walang naka-post, o walang pasok sa filter)
  function emptyHTML() {
    return rooms.length
      ? '<div class="empty">No rooms match these filters. Turn one off to see more rooms.</div>'
      : '<div class="empty">No rooms posted yet.<br><a class="btn pri" href="post.html"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/><path d="M12 10v6"/><path d="M9 13h6"/></svg>Post a Room</a></div>';
  }

  // render(): ginuguhit ulit ang room list, bilang ng rooms, at mapa. Tawagin pagkatapos ng anumang pagbabago.
  function render() {
    const visible = visibleRooms();
    list.innerHTML = visible.length ? visible.map(cardHTML).join("") : emptyHTML();
    $("#result").textContent = `${visible.length} of ${rooms.length} rooms`;
    drawMap(visible);
  }

  // highlightSelected(): nilalagyan ng highlight ang card ng room na bukas
  function highlightSelected() {
    list.querySelectorAll(".card").forEach(c => c.classList.toggle("on", Number(c.dataset.id) === selectedId));
  }

  /* ---- Room dialog ---- */

  // messageAreaHTML(): ang box sa ilalim ng room details - mag-login muna, tapos mag-message sa landlord.
  function messageAreaHTML(room) {
    if (!room.owner) return '<p class="meta">This old listing has no owner account, so it cannot receive messages.</p>';
    if (!user) return '<div class="lbl">Message the landlord</div><p class="meta">Log in to chat with the landlord right here on the site.</p><a class="btn pri" href="login.html?next=find.html">Log in to message</a>';
    if (isMine(room)) return '<p class="meta">This is your room. Messages from students show up on the Messages page.</p>';
    return `
<form class="msg-form" id="msgForm" novalidate>
  <div class="lbl">Message the landlord</div>
  <div class="qs">${QUICK_QUESTIONS.map(q => `<button type="button" class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
  <textarea id="mMsg" rows="3" placeholder="Type your message, like when you want to visit" aria-label="Message"></textarea>
  <p class="err" id="mErr" role="alert"></p>
  <button class="btn pri end">Send message</button>
</form>`;
  }

  // roomDialogHTML(): gumagawa ng HTML ng pop-up ng room (photo, presyo, layo, WiFi/bath, message box)
  function roomDialogHTML(room) {
    const minutes = Math.max(1, Math.round(away(room) / WALK_METERS_PER_MIN));
    const thumbs = room.photo ? "" : `<div class="thumbs">${[0, 1, 2].map(i =>
      `<span style="${photoStyle(room, room.id + i)}">${placeholderEmoji(room, room.id + i)}</span>`).join("")}</div>`;
    const mapsLink = `https://www.google.com/maps/search/?api=1&query=${coords(room).join(",")}`;

    return `
<div class="big" style="${photoStyle(room)}">${placeholderEmoji(room)}</div>
${thumbs}
<div>
  <h3 class="room-title">${esc(room.name)}</h3>
  <div class="meta">${esc(room.loc)} · ${away(room)} m (about ${minutes} min walk)</div>
  <div class="price room-price">${peso(room.price)} <span class="meta">/month</span></div>
  <p>${esc(room.desc || "Contact the landlord for details.")}</p>
  <span class="tag">${room.wifi ? "WiFi" : "No WiFi"}</span>
  <span class="tag">${room.bath ? "Own bathroom" : "Shared bathroom"}</span>
</div>
<a class="btn" href="${mapsLink}" target="_blank" rel="noopener">Open in Google Maps</a>
${messageAreaHTML(room)}`;
  }

  // sendMessage(): sine-save ang message ng renter bilang chat, tapos pupunta sa Messages page.
  function sendMessage(room) {
    const text = $("#mMsg").value.trim();
    if (text.length < 3) {
      $("#mErr").textContent = "Write your message first.";
      $("#mMsg").focus();
      return;
    }
    chats.push({ id: uid(), roomId: room.id, roomName: room.name, owner: room.owner, ownerName: room.ownerName || "Landlord",
                 renter: user.email, renterName: user.name, from: "renter", text, t: Date.now(), read: false });
    if (!saveChats()) {
      chats.pop();   // i-undo kung hindi na-save
      $("#mErr").textContent = "Could not save the message (browser storage is full).";
      return;
    }
    // Diretso sa chat para makita ng renter ang usapan
    location.href = "messages.html#" + encodeURIComponent(`${room.id}|${user.email}`);
  }

  // openRoom(): binubuksan ang pop-up ng room na may ganitong id.
  function openRoom(id) {
    const room = rooms.find(r => r.id === id);
    if (!room) return;
    selectedId = id;
    highlightSelected();

    $("#dBody").innerHTML = roomDialogHTML(room);
    const form = $("#msgForm");
    if (form) form.onsubmit = e => { e.preventDefault(); sendMessage(room); };
    // Quick-question buttons: idinadagdag ang tanong sa textbox
    $("#dBody").querySelectorAll("[data-q]").forEach(button => {
      button.onclick = () => {
        const box = $("#mMsg");
        box.value = (box.value ? box.value + " " : "") + button.dataset.q;
        box.focus();
      };
    });
    dialog.showModal();
  }

  // deleteRoom(): binubura ang room, pero kung pag-aari lang ng naka-login na user.
  function deleteRoom(id) {
    const room = rooms.find(r => r.id === id);
    if (!room || !isMine(room)) return;
    if (!confirm(`Delete "${room.name}"? This cannot be undone.`)) return;
    rooms = rooms.filter(r => r.id !== id);
    favs.delete(id);
    saveRooms();
    saveFavs();
    render();
    toast("Room deleted");
  }

  // toggleFavorite(): heart button - i-save o i-unsave ang room.
  function toggleFavorite(id) {
    if (favs.has(id)) favs.delete(id); else favs.add(id);
    saveFavs();
    render();
  }

  /* ---- Events ---- */

  // Isang click listener para sa buong list: tinitingnan kung heart, Delete, o pangalan ng room ang na-click.
  list.addEventListener("click", e => {
    const fav = e.target.closest("[data-fav]");
    const del = e.target.closest("[data-del]");
    const open = e.target.closest("[data-open]");
    if (fav) toggleFavorite(Number(fav.dataset.fav));
    else if (del) deleteRoom(Number(del.dataset.del));
    else if (open) openRoom(Number(open.dataset.open));
  });

  // Filter chips: i-toggle ang filter kapag na-click
  $("#chips").addEventListener("click", e => {
    const chip = e.target.closest("button[data-f]");
    if (!chip) return;
    const key = chip.dataset.f;
    filters[key] = !filters[key];
    chip.setAttribute("aria-pressed", filters[key]);
    render();
  });
  $("#sort").onchange = render;

  // Pag-close ng dialog (X button, click sa dilim na background, o Esc)
  $("#dClose").onclick = () => dialog.close();
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => { selectedId = null; highlightSelected(); });

  render();
  // Kapag galing sa Post page, magpakita ng "Room posted"
  if (location.hash === "#posted") {
    toast("Room posted");
    history.replaceState(null, "", "find.html");
  }
}


/* =====================================================================
   7. POST A ROOM PAGE  (map pin picker, photo upload, pag-save ng listing)
   ===================================================================== */

// resizePhoto(): pinapaliit ang napiling photo para kasya sa browser storage.
// Ibinabalik bilang text (data URL).
function resizePhoto(file, maxWidth = 600) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
    img.src = url;
  });
}

// initPost(): ang buong Post a Room page. Kailangang naka-login para makita ang form.
function initPost() {
  // Kung hindi naka-login, "please log in" box lang ang makikita
  if (!user) {
    $("#postForm").hidden = true;
    $("#gate").hidden = false;
    return;
  }

  const locationBox = $("#pLoc"), errorBox = $("#pErr"), drop = $("#drop");
  let pos = null, pin = null, photo = "";
  let locationIsAuto = true;   // true habang ang Location box ay pinunan ng mapa, hindi ng tao
  let lookupTimer, lookupId = 0;

  /* ---- Map picker ---- */
  if (!mapsAvailable()) {
    $("#pick").innerHTML = '<p class="empty">The map could not load. Check your internet connection and refresh.</p>';
    return;
  }
  const pickMap = L.map("pick").setView([SCHOOL.lat, SCHOOL.lng], 16);
  addTiles(pickMap);
  // interactive:false para kahit malapit sa school ang tap ay malalagay pa rin ang pin
  L.marker([SCHOOL.lat, SCHOOL.lng], { icon: schoolIcon(), interactive: false, keyboard: false }).addTo(pickMap);

  // asCoordinates(): ginagawang text ang lat/lng, hal. "8.35960, 124.86860"
  const asCoordinates = (lat, lng) => `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

  // fillAddress(): tinatanong ang OpenStreetMap (Nominatim) ng pangalan ng kalye ng pin
  // at pinupunan ang Location box, nang hindi binubura ang tinype ng landlord.
  function fillAddress(lat, lng) {
    clearTimeout(lookupTimer);
    lookupTimer = setTimeout(async () => {
      const thisLookup = ++lookupId;
      const canFill = () => thisLookup === lookupId && (locationIsAuto || !locationBox.value.trim());
      let text = "";
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=en&lat=${lat}&lon=${lng}`;
        const data = await (await fetch(url)).json(), a = data.address || {};
        text = [a.road || a.pedestrian || a.amenity,
                a.neighbourhood || a.suburb || a.village || a.hamlet,
                a.city || a.town || a.municipality || a.county]
          .filter(Boolean).join(", ") || data.display_name || "";
      } catch { /* offline: coordinates ang gagamitin sa baba */ }
      if (canFill()) {
        locationBox.value = text || asCoordinates(lat, lng);
        locationIsAuto = true;
      }
    }, 400);   // maghintay ng 400ms para hindi sunod-sunod ang request
  }

  // setPin(): nilalagay (o inililipat) ang pin, pinapakita ang layo, at pinupunan ang address.
  function setPin(lat, lng) {
    pos = [lat, lng];
    if (pin) {
      pin.setLatLng(pos);
    } else {
      pin = L.marker(pos, { draggable: true }).addTo(pickMap);
      pin.on("dragend", () => setPin(pin.getLatLng().lat, pin.getLatLng().lng));
    }
    $("#pickInfo").textContent = `Pin set: ${metersFromSchool(lat, lng)} m from the school.`;
    errorBox.textContent = "";
    fillAddress(lat, lng);
  }

  pickMap.on("click", e => setPin(e.latlng.lat, e.latlng.lng));
  locationBox.addEventListener("input", () => { locationIsAuto = false; });

  // "Use my current location" button: ginagamit ang location ng phone/computer bilang pin.
  $("#useMe").onclick = () => {
    if (!navigator.geolocation) {
      errorBox.textContent = "Your browser can't get your location. Tap the map instead.";
      return;
    }
    navigator.geolocation.getCurrentPosition(
      g => { setPin(g.coords.latitude, g.coords.longitude); pickMap.setView(pos, 17); },
      () => { errorBox.textContent = "Could not get your location. Tap the map instead."; });
  };

  /* ---- Photo ---- */
  drop.onclick = () => $("#pFile").click();
  // Kapag may napiling photo: pinapaliit at pinapakita ang preview.
  $("#pFile").onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      photo = await resizePhoto(file);
      drop.style.backgroundImage = `url("${photo}")`;
      drop.textContent = "";
      errorBox.textContent = "";
    } catch {
      photo = "";
      errorBox.textContent = "That file doesn't look like a photo. Try a JPG or PNG.";
    }
  };

  /* ---- Submit ---- */

  // Form submit: chine-check ang form, sine-save ang bagong room, tapos pupunta sa Find a Room.
  $("#postForm").onsubmit = e => {
    e.preventDefault();
    const name = $("#pName").value.trim(), loc = locationBox.value.trim(), price = Number($("#pPrice").value);

    if (!name || !loc || !(price > 0)) {
      errorBox.textContent = "Fill in the boarding house name, location and a price above ₱0.";
      return;
    }
    if (!pos) {
      errorBox.textContent = "Tap the map to drop a pin where your boarding house is.";
      return;
    }

    const room = {
      id: uid(), name, loc, price,
      lat: pos[0], lng: pos[1],
      wifi: $("#pWifi").checked ? 1 : 0,
      bath: $("#pBath").checked ? 1 : 0,
      photo, owner: user.email, ownerName: user.name,
      desc: "New listing. Message the landlord for details.",
    };
    rooms.push(room);
    if (!saveRooms()) {
      rooms.pop();   // i-undo kung hindi na-save
      errorBox.textContent = "Could not save your room (browser storage is full). Try a smaller photo or remove an old listing.";
      return;
    }
    location.href = "find.html#posted";
  };
}


/* =====================================================================
   8. LOGIN PAGE  (log in, sign up, forgot password)
   ===================================================================== */

const ACCOUNTS_KEY = "bn-accounts";   // saan sine-save ang mga account sa localStorage

// Paalala: demo lang ito. Ang mga account ay nasa browser na ito lang, kaya hindi ito totoong security.

// hashPassword(): ginagawang SHA-256 hash ang salt + password (hindi sine-save ang mismong password)
async function hashPassword(password, salt) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + password));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// newSalt(): gumagawa ng random na salt para sa password
const newSalt = () => crypto.getRandomValues(new Uint32Array(2)).join("-");

// Mga mode ng form: kung aling fields at text ang ipapakita sa login / signup / forgot
const AUTH_MODES = {
  login:  { title: "Login", button: "Log In", name: 0, confirm: 0, remember: 1, forgot: 1,
            sub: 'Don\'t have an account? <a href="#" data-mode="signup">Sign up now</a>' },
  signup: { title: "Create account", button: "Sign Up", name: 1, confirm: 1, remember: 0, forgot: 0,
            sub: 'Already have an account? <a href="#" data-mode="login">Log in</a>' },
  forgot: { title: "Reset password", button: "Reset Password", name: 0, confirm: 0, remember: 0, forgot: 0,
            sub: 'Remembered it? <a href="#" data-mode="login">Back to Login</a>' },
};

// initLogin(): ang buong Login page
function initLogin() {
  // Kung naka-login na, diretso sa next page
  if (user) { location.replace(nextUrl()); return; }

  let mode = "login";
  const error = $("#aErr");
  const getAccounts = () => store.get(ACCOUNTS_KEY, {});   // kinukuha lahat ng saved accounts

  // setMode(): pinapalitan ang itsura ng form (login / signup / forgot)
  function setMode(next) {
    mode = next;
    const m = AUTH_MODES[next];
    $("#aTitle").textContent = m.title;
    $("#aSub").innerHTML = m.sub;
    $("#aBtn").textContent = m.button;
    $("#fName").hidden = !m.name;
    $("#fConf").hidden = !m.confirm;
    $("#fRem").hidden = !m.remember;
    $("#forgotRow").hidden = !m.forgot;
    $("#aNote").hidden = next !== "forgot";
    $("#passLbl").textContent = next === "forgot" ? "New password" : "Password";
    $("#aPass").autocomplete = next === "login" ? "current-password" : "new-password";
    error.textContent = "";
  }

  // startSession(): ginagawa ang session ng user (30 araw kung "Remember me", 1 araw kung hindi) at pupunta sa next page
  function startSession(email, account, remember) {
    user = { name: account.name, email, picture: "", exp: Date.now() + (remember ? 30 : 1) * DAY };
    store.set("bn-auth", user, remember ? localStorage : sessionStorage);
    location.href = nextUrl();
  }

  // submit(): ang laman ng form submit - signup, forgot password, o login depende sa mode
  async function submit(e) {
    e.preventDefault();
    error.textContent = "";
    const email = $("#aEmail").value.trim().toLowerCase();
    const password = $("#aPass").value;
    // fail(): nagpapakita ng error at nagfo-focus sa field
    const fail = (message, field) => { error.textContent = message; if (field) $(field).focus(); };

    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email address.", "#aEmail");
    if (password.length < 6) return fail("Password must be at least 6 characters.", "#aPass");
    if (!(window.crypto && crypto.subtle)) return fail("Open the site with http://localhost or https so login can work.");

    const accounts = getAccounts();

    if (mode === "signup") {
      // Gumawa ng bagong account
      const name = $("#aName").value.trim();
      if (!name) return fail("Enter your full name.", "#aName");
      if (password !== $("#aConf").value) return fail("Passwords do not match.", "#aConf");
      if (accounts[email]) return fail("An account with this email already exists. Log in instead.");
      const salt = newSalt();
      accounts[email] = { name, salt, hash: await hashPassword(password, salt) };
      if (!store.set(ACCOUNTS_KEY, accounts)) return fail("Could not save your account (browser storage is blocked or full).");
      startSession(email, accounts[email], true);

    } else if (mode === "forgot") {
      // Palitan ang password (para sa account sa device na ito lang)
      if (!accounts[email]) return fail("No account with that email on this device.");
      const salt = newSalt();
      accounts[email].salt = salt;
      accounts[email].hash = await hashPassword(password, salt);
      store.set(ACCOUNTS_KEY, accounts);
      setMode("login");
      $("#aPass").value = "";
      toast("Password updated. Log in with your new password.");

    } else {
      // Normal na login: ikumpara ang hash
      const account = accounts[email];
      if (!account || account.hash !== await hashPassword(password, account.salt)) return fail("Wrong email or password.");
      startSession(email, account, $("#aRem").checked);
    }
  }

  // Click sa mga link na may data-mode (Sign up / Log in / Forgot) - palitan ang mode
  $("#authCard").addEventListener("click", e => {
    const link = e.target.closest("[data-mode]");
    if (link) { e.preventDefault(); setMode(link.dataset.mode); }
  });
  // Eye button: ipakita o itago ang password
  $("#aEye").onclick = () => {
    const field = $("#aPass"), hidden = field.type === "password";
    field.type = hidden ? "text" : "password";
    $("#aEye").textContent = hidden ? "🙈" : "👁";
    $("#aEye").setAttribute("aria-label", hidden ? "Hide password" : "Show password");
  };
  $("#authForm").onsubmit = submit;

  setMode("login");
  loadGoogleButton();
}


/* =====================================================================
   9. MESSAGES PAGE  (private chat ng renter at landlord, parang Messenger)
   ===================================================================== */

// initInbox(): ang buong Messages page
function initInbox() {
  const box = $("#msgList");

  // Kung hindi naka-login, "Login to see your messages" lang
  if (!user) {
    box.innerHTML = '<div class="empty">Login to see your messages.<br><a class="btn pri" href="login.html?next=messages.html">Login</a></div>';
    return;
  }

  const SEND_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg>';
  const GAP = 30 * 60 * 1000;   // higit 30 minuto ang pagitan = magpakita ng time label

  // recipient(): ang kausap sa isang message ("recipient"). Kung galing sa owner, renter ang tatanggap, at kabaliktaran.
  const recipient = m => (m.from === "owner" ? m.renter : m.owner);
  // threadKey(): unique na key ng isang chat (room + renter)
  const threadKey = m => `${m.roomId}|${m.renter}`;
  // sameDay(): true kung parehong araw ang dalawang oras
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  // longTime(): buong petsa at oras, para sa time label sa chat
  const longTime = t => new Date(t).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
  // shortTime(): oras kung ngayong araw, petsa kung hindi (para sa listahan ng chats)
  const shortTime = t => sameDay(t, Date.now())
    ? new Date(t).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" })
    : new Date(t).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  // isWide(): true kung malapad ang screen (computer), false kung phone
  const isWide = () => matchMedia("(min-width: 821px)").matches;

  // avatar(): bilog na may unang letra ng pangalan at kulay na pinili base sa pangalan
  function avatar(name, small) {
    const text = name || "?";
    const sum = [...text].reduce((total, c) => total + c.charCodeAt(0), 0);
    const [from, to] = PLACEHOLDER_COLORS[sum % 6];
    return `<span class="av${small ? " sm" : ""}" style="background:linear-gradient(135deg,${from},${to})">${esc(text.trim()[0].toUpperCase())}</span>`;
  }

  let activeKey = decodeURIComponent(location.hash.slice(1));   // aling chat ang bukas
  let showChat = Boolean(activeKey);   // sa phone: false = listahan ng chats, true = isang bukas na chat
  let current = null;                  // ang usapang bukas

  // getThreads(): pinagsasama-sama ang lahat ng message sa mga chat (isa bawat room at renter) na kasama ako
  function getThreads() {
    const byKey = new Map();
    chats.filter(m => m.owner === user.email || m.renter === user.email).forEach(m => {
      const key = threadKey(m);
      if (!byKey.has(key)) byKey.set(key, { key, messages: [] });
      byKey.get(key).messages.push(m);
    });
    const threads = [...byKey.values()];
    threads.forEach(t => {
      t.messages.sort((a, b) => a.t - b.t);
      t.first = t.messages[0];
      t.last = t.messages[t.messages.length - 1];
      t.roomName = t.first.roomName;
      t.iAmOwner = t.first.owner === user.email;
      t.with = t.iAmOwner ? t.first.renterName : (t.first.ownerName || "Landlord");
      t.unread = t.messages.filter(m => recipient(m) === user.email && !m.read).length;
    });
    return threads.sort((a, b) => b.last.t - a.last.t);   // pinakabago sa taas
  }

  // conversationHTML(): isang hilera sa listahan ng chats (avatar, pangalan, huling message, oras, unread)
  function conversationHTML(t) {
    const lastIsMine = (t.last.from === "owner") === t.iAmOwner;
    return `
<button class="conv${t.key === activeKey ? " on" : ""}${t.unread ? " unread" : ""}" data-thread="${esc(t.key)}">
  ${avatar(t.with)}
  <span class="cbox">
    <span class="crow"><span class="cname">${esc(t.with)}</span><span class="ctime">${shortTime(t.last.t)}</span></span>
    <span class="crow"><span class="cprev">${lastIsMine ? "You: " : ""}${esc(t.last.text)}</span>${t.unread ? `<span class="dot">${t.unread}</span>` : ""}</span>
  </span>
</button>`;
  }

  // bubblesHTML(): mga bubble ng message na naka-grupo, parang Messenger
  // (magkasunod na message ng iisang tao ay magkakasama ang rounded corners)
  function bubblesHTML(t) {
    const list = t.messages;
    const isMine = m => (m.from === "owner") === t.iAmOwner;
    let html = "";
    list.forEach((m, i) => {
      const prev = list[i - 1], next = list[i + 1];
      const gapBefore = !prev || m.t - prev.t > GAP || !sameDay(m.t, prev.t);
      const gapAfter = !next || next.t - m.t > GAP || !sameDay(m.t, next.t);
      const starts = gapBefore || isMine(prev) !== isMine(m);   // simula ng grupo
      const ends = gapAfter || isMine(next) !== isMine(m);      // dulo ng grupo
      const mine = isMine(m);

      if (gapBefore) html += `<div class="stamp">${longTime(m.t)}</div>`;
      html += `<div class="mrow ${mine ? "me" : "them"}${starts ? " st" : ""}${ends ? " en" : ""}">
  ${mine ? "" : (ends ? avatar(t.with, true) : '<span class="av sm ghost"></span>')}
  <div class="bub">${esc(m.text)}</div>
</div>`;
    });
    const last = list[list.length - 1];
    // "Seen" o "Sent" sa huling message ko
    if ((last.from === "owner") === t.iAmOwner) html += `<div class="seen">${last.read ? "Seen" : "Sent"}</div>`;
    return html;
  }

  // draw(): ginuguhit ulit ang buong page. Kapag binuksan ang chat, minamarkahang "read" ang message ng kausap.
  function draw() {
    let threads = getThreads();
    if (!threads.length) {
      box.className = "msgs";
      box.innerHTML = '<div class="empty">No messages yet.<br>Open a room on Find a Room and tap "Send message" to start a chat.<br><a class="btn pri" href="find.html">Find a Room</a></div>';
      return;
    }
    if (!threads.some(t => t.key === activeKey)) activeKey = isWide() ? threads[0].key : "";
    current = threads.find(t => t.key === activeKey) || null;
    if (!current) showChat = false;

    // Markahang "read" ang mga natanggap na message
    if (current && (showChat || isWide())) {
      let changed = false;
      current.messages.forEach(m => { if (recipient(m) === user.email && !m.read) { m.read = true; changed = true; } });
      if (changed) { saveChats(); renderAuth(); threads = getThreads(); current = threads.find(t => t.key === activeKey); }
    }

    box.className = "messenger";
    box.dataset.view = showChat ? "chat" : "list";
    box.innerHTML = `
<aside class="convs">
  <div class="convs-head">Chats</div>
  ${threads.map(conversationHTML).join("")}
</aside>
<section class="chat">
  ${current ? `
  <div class="chat-head">
    <button class="ib back" data-back aria-label="Back to chats">&larr;</button>
    ${avatar(current.with)}
    <div class="who"><b>${esc(current.with)}</b><span>About: ${esc(current.roomName)}</span></div>
    <button class="ib" data-delthread="${esc(current.key)}" aria-label="Delete chat" title="Delete chat">&#128465;</button>
  </div>
  <div class="bubbles">${bubblesHTML(current)}</div>
  <form class="composer" id="chatForm" novalidate>
    <textarea id="chatText" rows="1" placeholder="Aa" aria-label="Message"></textarea>
    <button class="send" aria-label="Send" disabled>${SEND_ICON}</button>
  </form>` : '<div class="empty" style="margin:20px">Pick a chat to start.</div>'}
</section>`;

    // I-scroll sa pinakababa ng chat
    const scroller = box.querySelector(".bubbles");
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }

  // Click: buksan ang chat, back arrow pabalik sa listahan (phone), o basurahan para burahin ang chat
  box.addEventListener("click", e => {
    const open = e.target.closest("[data-thread]");
    const back = e.target.closest("[data-back]");
    const del = e.target.closest("[data-delthread]");
    if (open) {
      activeKey = open.dataset.thread;
      showChat = true;
      history.replaceState(null, "", "#" + encodeURIComponent(activeKey));
      draw();
    } else if (back) {
      showChat = false;
      draw();
    } else if (del) {
      if (!confirm("Delete this whole chat? The other person will not see it anymore.")) return;
      const key = del.dataset.delthread;
      chats = chats.filter(m => threadKey(m) !== key);
      saveChats();
      activeKey = "";
      showChat = false;
      history.replaceState(null, "", location.pathname);
      renderAuth();
      draw();
      toast("Chat deleted");
    }
  });

  // Submit: nagpapadala ng message - idinadagdag sa chat at ginuguhit ulit
  box.addEventListener("submit", e => {
    e.preventDefault();
    const text = $("#chatText").value.trim();
    if (!text || !current) return;
    const first = current.first;
    chats.push({ id: uid(), roomId: first.roomId, roomName: first.roomName,
                 owner: first.owner, ownerName: first.ownerName, renter: first.renter, renterName: first.renterName,
                 from: current.iAmOwner ? "owner" : "renter", text, t: Date.now(), read: false });
    saveChats();
    draw();
    $("#chatText").focus();
  });

  // Input: lumalaki ang textbox habang nagta-type, at nag-e-enable ang Send kapag may text
  box.addEventListener("input", e => {
    if (e.target.id !== "chatText") return;
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
    box.querySelector(".send").disabled = !e.target.value.trim();
  });

  // Keydown: Enter = send, Shift+Enter = bagong linya
  box.addEventListener("keydown", e => {
    if (e.target.id === "chatText" && e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      $("#chatForm").requestSubmit();
    }
  });

  draw();
}


/* =====================================================================
   10. MAIN / START  (theme toggle, mobile menu, tapos simulan ang current page)
   ===================================================================== */

// initChrome(): theme toggle (light/dark) at mobile menu button
function initChrome() {
  const root = document.documentElement;
  const nav = $("#nav"), menuButton = $("#menuBtn"), themeButton = $("#theme");

  // setTheme(): pinapalitan at sine-save ang theme, at binabago ang icon (☀ / ☾)
  function setTheme(theme) {
    root.dataset.theme = theme;
    store.set("bn-theme", theme);
    themeButton.textContent = theme === "dark" ? "☀" : "☾";
  }
  // Una: gamitin ang saved theme, kung wala, sundin ang setting ng device
  setTheme(store.get("bn-theme", null) || (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light"));
  themeButton.onclick = () => setTheme(root.dataset.theme === "dark" ? "light" : "dark");

  // Menu button (phone): buksan/isara ang nav
  menuButton.onclick = () => menuButton.setAttribute("aria-expanded", nav.classList.toggle("open"));
  nav.addEventListener("click", () => {
    nav.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  });
}

// Bawat page ay may sariling init function. Hinahanap lang kapag kailangan (lazy).
const PAGES = {
  home: () => initHome(),
  find: () => initFind(),
  post: () => initPost(),
  login: () => initLogin(),
  messages: () => initInbox(),
};

// Simula: theme/menu, header auth, tapos ang function ng kasalukuyang page
initChrome();
renderAuth();
(PAGES[PAGE] || (() => {}))();
