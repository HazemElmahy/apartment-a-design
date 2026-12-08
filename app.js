/* Page logic: <body data-room="master|bed2|reception|kitchen|bath|all"> */
(function () {
"use strict";
var ROOMS = window.ROOMS, page = document.body.getAttribute("data-room"), ALL = page === "all";
var KEY = "apartment-b-choices", sel = {};
ROOMS.forEach(function (r) { sel[r.id] = r.pick; });
try { var saved = JSON.parse(localStorage.getItem(KEY) || "{}"); ROOMS.forEach(function (r) { if (saved[r.id] >= 0 && saved[r.id] < r.options.length) sel[r.id] = saved[r.id]; }); } catch (e) {}
// a second, smaller choice some layouts share (r.alts), e.g. the entrance corner of the reception; address parameter is its key, ?entry=2
var sub = {};
try { sub = JSON.parse(localStorage.getItem(KEY + "-sub") || "{}") || {}; } catch (e) {}
function altOf(r) { var o = r.options[sel[r.id]], a = o.alt && r.alts && r.alts[o.alt]; if (!a) return null; if (!(sub[o.alt] >= 0 && sub[o.alt] < a.list.length)) sub[o.alt] = 0; return { key: o.alt, def: a, cur: a.list[sub[o.alt]] }; }
function extraItems(r) { var a = altOf(r); return a ? a.cur.items : null; }
function save() { try { localStorage.setItem(KEY + "-sub", JSON.stringify(sub)); } catch (e) {} try { localStorage.setItem(KEY, JSON.stringify(sel)); } catch (e) {} }
// the layout is also carried in the address so a link opens the same thing: room pages ?layout=4, apartment page ?master=1&reception=4 (numbers as on the tabs)
try { var qs = new URLSearchParams(location.search); ROOMS.forEach(function (r) { var v = parseInt(qs.get(ALL ? r.id : "layout"), 10); if ((ALL || r.id === page) && v >= 1 && v <= r.options.length) sel[r.id] = v - 1; }); } catch (e) {}
try { var qs2 = new URLSearchParams(location.search); ROOMS.forEach(function (r) { Object.keys(r.alts || {}).forEach(function (k) { var v = parseInt(qs2.get(k), 10); if (v >= 1 && v <= r.alts[k].list.length) sub[k] = v - 1; }); }); } catch (e) {}
function syncUrl() {
  try { var q = new URLSearchParams(location.search);
    ROOMS.forEach(function (r) { Object.keys(r.alts || {}).forEach(function (k) { q.delete(k); }); if (ALL || r.id === page) { var a = altOf(r); if (a) q.set(a.key, sub[a.key] + 1); } });
    if (ALL) ROOMS.forEach(function (r) { q.set(r.id, sel[r.id] + 1); }); else q.set("layout", sel[page] + 1);
    history.replaceState(null, "", location.pathname + "?" + q.toString() + location.hash); } catch (e) {}
}
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
function $(id) { return document.getElementById(id); }

// ---------- navigation ----------
$("nav").innerHTML = '<a href="index.html"' + (ALL ? ' aria-current="page"' : "") + ">Whole apartment</a>" +
  ROOMS.map(function (r) { return '<a href="' + r.id + '.html"' + (r.id === page ? ' aria-current="page"' : "") + ">" + esc(r.short || r.name) + "</a>"; }).join("") + '<a href="plan.html">Original plan</a>';

// ---------- three.js ----------
var view = $("view"), renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.72;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
view.appendChild(renderer.domElement);
var scene = new THREE.Scene(); scene.background = new THREE.Color("#e8eceb").convertSRGBToLinear();
try { var pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture; } catch (e) {}
scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b2a4, 0.35));
var sun = new THREE.DirectionalLight(0xfff4e2, 1.25); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun); scene.add(sun.target);
var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200), controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.maxPolarAngle = Math.PI / 2 - 0.03; controls.enableDamping = false; controls.screenSpacePanning = false;

var world = new THREE.Group(); scene.add(world);
var built = [];          // {room, group}
var center = new THREE.Vector3(), radius = 5, hideNear = true, lowWalls = ALL;
var X0 = 10.07;          // apartment origin in the building plan

function clearWorld() { while (world.children.length) world.remove(world.children[0]); built = []; }
function label(text, x, y, z) {
  var c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 512; c.height = 96;
  g.font = "600 44px 'IBM Plex Sans', 'Segoe UI', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 10; g.strokeStyle = "rgba(255,255,255,.92)"; g.strokeText(text, 256, 48); g.fillStyle = "#1b2a2e"; g.fillText(text, 256, 48);
  var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(3.6, 0.675, 1); s.position.set(x, z, y); s.renderOrder = 10; return s;
}
function build() {
  clearWorld();
  if (ALL) {
    ROOMS.forEach(function (r) { var g = SK.buildRoom(r, sel[r.id], extraItems(r)); g.position.set(r.gx - X0, 0, r.gy); world.add(g); built.push({ room: r, group: g }); world.add(label(r.short || r.name, r.gx - X0 + r.W / 2, r.gy + r.D / 2, 3.1)); });
    var extra = new THREE.Group(); world.add(extra);
    function slab(x, y, w, d, kind, name, colr) {
      var m = kind ? SK.floorMaterial(kind) : SK.mat(colr, 0.9), f = SK.floorMesh([[x - X0 - 0.15, y - 0.15], [x - X0 + w + 0.15, y - 0.15], [x - X0 + w + 0.15, y + d + 0.15], [x - X0 - 0.15, y + d + 0.15]], m); f.position.y = -0.002; extra.add(f);
      if (name) world.add(label(name, x - X0 + w / 2, y + d / 2, 3.1));
    }
    slab(15.81, 3.99, 2.1, 0.98, "tile", "Hall"); slab(10.19, 0.25, 2.75, 4.6, null, "Stairs", "#c9c6bf"); slab(15.81, 0.25, 2.1, 1.2, null, "Shaft", "#8f9499");
    var bal = [[21.38, 5.1], [23.18, 5.53], [23.42, 6.88], [23.37, 8.25], [23.24, 8.92], [23.43, 10.03], [23.18, 10.67], [22.62, 11.09], [21.92, 11.15], [21.31, 10.83], [20.27, 11.07], [18.98, 11.12], [17.39, 10.95], [17.23, 9.7], [21.38, 9.7]];
    var bf = SK.floorMesh(bal.map(function (p) { return [p[0] - X0, p[1]]; }), SK.floorMaterial("tile")); bf.position.y = -0.004; extra.add(bf); world.add(label("Balcony", 22.4 - X0, 8.0, 1.6));
    // balcony parapet, 1.05 m high
    var pm2 = SK.mat("#e3ded3", 0.9);
    for (var i = 0; i < 12; i++) { var a = bal[i], b = bal[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), me = new THREE.Mesh(new THREE.BoxGeometry(L + 0.1, 1.05, 0.1), pm2);
      me.position.set((a[0] + b[0]) / 2 - X0, 0.525, (a[1] + b[1]) / 2); me.rotation.y = -Math.atan2(dy, dx); me.castShadow = me.receiveShadow = true; extra.add(me); }
    center.set((23.45 - X0) / 2, 0.6, 5.6); radius = 9.2;
  } else {
    var r = ROOMS.filter(function (q) { return q.id === page; })[0], g = SK.buildRoom(r, sel[r.id], extraItems(r)); world.add(g); built.push({ room: r, group: g });
    center.set(r.W / 2, 0.8, r.D / 2); radius = 0.5 * Math.sqrt(r.W * r.W + r.D * r.D + 7.8);
  }
  sun.target.position.copy(center); sun.position.set(center.x - radius * 0.9, radius * 2.2, center.z + radius * 1.1);
  var sc = sun.shadow.camera; sc.left = sc.bottom = -radius * 1.5; sc.right = sc.top = radius * 1.5; sc.near = 0.5; sc.far = radius * 6; sc.updateProjectionMatrix();
  applyWalls(); if (walking) { collect(); var fp = freeSpot(camera.position.x, camera.position.z); camera.position.x = fp[0]; camera.position.z = fp[1]; } draw();
}
function applyWalls() { SK.clip.constant = (lowWalls && !walking) ? 1.15 : 99; }
var NORM = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };
function updateHidden() {
  var dx = camera.position.x - controls.target.x, dz = camera.position.z - controls.target.z, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  var top = Math.hypot(camera.position.x - controls.target.x, camera.position.z - controls.target.z) < 0.25 * (camera.position.y - controls.target.y);
  world.children.forEach(function (o) { if (o.isSprite) o.visible = !walking; });
  built.forEach(function (b) { var w = b.group.userData.walls; for (var s in w) w[s].visible = walking || lowWalls || !hideNear || top || (NORM[s][0] * dx + NORM[s][1] * dz) < 0.3; });
}
var dirty = true, walking = false, doorsOpen = false, keys = {}, yaw = 0, pitch = 0, colliders = [], lastT = 0, RAD = 0.22;
function draw() { dirty = true; }
function collect() {
  colliders = []; world.updateMatrixWorld(true); var bx = new THREE.Box3();
  world.traverse(function (o) {
    if (!o.isMesh) return; for (var p = o; p; p = p.parent) if (p.userData && p.userData.noCollide) return;
    bx.setFromObject(o); if (bx.max.y < 0.3 || bx.min.y > 1.6) return; colliders.push([bx.min.x, bx.min.z, bx.max.x, bx.max.z]);
  });
}
function free(x, z) { for (var i = 0; i < colliders.length; i++) { var c = colliders[i]; if (x > c[0] - RAD && x < c[2] + RAD && z > c[1] - RAD && z < c[3] + RAD) return false; } return true; }
function freeSpot(x, z) { for (var r = 0; r < 4; r += 0.15) for (var a = 0; a < 6.28; a += 0.4) { var px = x + r * Math.cos(a), pz = z + r * Math.sin(a); if (free(px, pz)) return [px, pz]; } return [x, z]; }
function stepWalk(dt) {
  var turn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0); yaw += turn * dt * 1.9;
  var f = ((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (f || s) {
    var sp = (keys.ShiftLeft || keys.ShiftRight ? 4.0 : 2.0) * dt / Math.hypot(f, s), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    var dx = (fx * f - fz * s) * sp, dz = (fz * f + fx * s) * sp, x = camera.position.x, z = camera.position.z;
    if (free(x + dx, z)) x += dx; if (free(x, z + dz)) z += dz; camera.position.x = x; camera.position.z = z;
  }
  camera.position.y = 1.6; camera.rotation.order = "YXZ"; camera.rotation.set(pitch, yaw, 0);
}
var tmpV = new THREE.Vector3();
function stepDoors(dt) {
  var moved = false;
  built.forEach(function (b) { (b.group.userData.doors || []).forEach(function (p) {
    var d = p.userData.door, target = doorsOpen ? 1 : 0;
    if (walking) { tmpV.copy(d.center); b.group.localToWorld(tmpV); target = Math.hypot(tmpV.x - camera.position.x, tmpV.z - camera.position.z) < 1.5 ? 1 : 0; }
    if (d.t !== target) { d.t = Math.max(0, Math.min(1, d.t + (target > d.t ? 1 : -1) * dt * 1.8)); var e = d.t * d.t * (3 - 2 * d.t); p.rotation.y = d.base + d.delta * e; moved = true; }
  }); });
  return moved;
}
function loop(t) {
  var dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
  if (walking) { stepWalk(dt); dirty = true; }
  if (stepDoors(dt)) dirty = true;
  if (dirty) { dirty = false; updateHidden(); renderer.render(scene, camera); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
function startWalk() {
  walking = true; controls.enabled = false; applyWalls(); collect(); tip.hidden = true;
  var sx, sz, lx, lz;
  if (ALL) { var rc = ROOMS.filter(function (q) { return q.id === "reception"; })[0]; sx = rc.gx - X0 + 0.5; sz = rc.gy + 1.0; lx = sx + 3; lz = sz + 2.5; }
  else { sx = center.x; sz = center.z; lx = sx; lz = sz - 1; }
  var p = freeSpot(sx, sz); camera.position.set(p[0], 1.6, p[1]); yaw = Math.atan2(-(lx - p[0]), -(lz - p[1])); pitch = 0;
  camera.fov = 72; camera.near = 0.05; camera.updateProjectionMatrix(); toolbarState(); draw();
}
function stopWalk() {
  walking = false; controls.enabled = true; if (document.pointerLockElement) document.exitPointerLock();
  camera.fov = 40; camera.near = 0.1; camera.rotation.order = "XYZ"; camera.updateProjectionMatrix(); applyWalls(); toolbarState(); setView("3d");
}
window.addEventListener("keydown", function (e) { if (/SELECT|INPUT|TEXTAREA/.test(e.target.tagName)) return; keys[e.code] = true; if (walking && /^Arrow|Space/.test(e.code)) e.preventDefault(); if (walking && e.code === "Escape" && !document.pointerLockElement) stopWalk(); });
window.addEventListener("keyup", function (e) { keys[e.code] = false; });
window.addEventListener("blur", function () { keys = {}; });
renderer.domElement.addEventListener("click", function () { if (walking && !document.pointerLockElement && renderer.domElement.requestPointerLock) { try { var q = renderer.domElement.requestPointerLock(); if (q && q.catch) q.catch(function () {}); } catch (e) {} } });
document.addEventListener("mousemove", function (e) {
  if (!walking) return; if (document.pointerLockElement !== renderer.domElement && !(e.buttons & 1)) return;
  yaw -= (e.movementX || 0) * 0.0026; pitch = Math.max(-1.3, Math.min(1.3, pitch - (e.movementY || 0) * 0.0026));
});
function resize() { var w = view.clientWidth, h = view.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); draw(); }
function setView(kind) {
  var fit = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.aspect < 1.2 ? 1.25 : 0.95);
  controls.target.copy(center);
  if (kind === "top") camera.position.set(center.x, center.y + fit * 0.95, center.z + 0.01);
  else { var e = THREE.MathUtils.degToRad(ALL ? 48 : 36), a = THREE.MathUtils.degToRad(ALL ? 20 : 38); camera.position.set(center.x - Math.sin(a) * Math.cos(e) * fit, center.y + Math.sin(e) * fit, center.z + Math.cos(a) * Math.cos(e) * fit); }
  controls.update(); draw();
}
controls.addEventListener("change", draw); window.addEventListener("resize", resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(view);

// ---------- hover: name and size of a piece ----------
var tip = $("tip"), ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
renderer.domElement.addEventListener("pointermove", function (e) {
  if (e.buttons || walking) { tip.hidden = true; return; }
  var b = renderer.domElement.getBoundingClientRect(); mouse.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); ray.setFromCamera(mouse, camera);
  var hits = ray.intersectObjects(world.children, true), it = null;
  for (var i = 0; i < hits.length && !it; i++) { var o = hits[i].object, vis = true; for (var p = o; p; p = p.parent) { if (!p.visible) vis = false; } if (!vis) continue; for (p = o; p; p = p.parent) if (p.userData && p.userData.item) { it = p.userData.item; break; } if (!it) break; }
  if (it && it.c !== "rug") { tip.hidden = false; tip.textContent = it.n + (it.s ? "  ·  " + it.s + (/inch|Ø/.test(it.s) ? "" : " cm") : ""); tip.style.left = (e.clientX - b.left + 14) + "px"; tip.style.top = (e.clientY - b.top + 14) + "px"; }
  else tip.hidden = true;
});
renderer.domElement.addEventListener("pointerleave", function () { tip.hidden = true; });

// ---------- side panel ----------
var CAT = { sleep: "#8fb0de", store: "#c79d68", seat: "#7fbd9d", table: "#e0c05a", fix: "#aab6bb", decor: "#d79bb7" };
function pieces(opt) {
  return '<ul class="pieces">' + opt.items.filter(function (it) { return it.n && it.c !== "rug"; }).map(function (it) {
    return '<li><i style="background:' + CAT[it.c] + '"></i><span>' + esc(it.n) + (it.k ? "<small>" + esc(it.k) + "</small>" : "") + '</span><span class="sz">' + esc(it.s) + "</span></li>"; }).join("") + "</ul>";
}
function panel() {
  var h = "";
  if (ALL) {
    h += '<h1>Whole apartment</h1><p class="muted">Choose one layout per room. Your choices are remembered and also used on the room pages.</p>';
    ROOMS.forEach(function (r) {
      h += '<div class="pickrow"><label for="pick-' + r.id + '">' + esc(r.name) + '</label><select id="pick-' + r.id + '" data-room="' + r.id + '">' +
        r.options.map(function (o, i) { return '<option value="' + i + '"' + (i === sel[r.id] ? " selected" : "") + ">" + esc(o.name) + (i === r.pick ? " (my pick)" : "") + "</option>"; }).join("") +
        '</select><a href="' + r.id + '.html?layout=' + (sel[r.id] + 1) + (altOf(r) ? "&" + altOf(r).key + "=" + (sub[altOf(r).key] + 1) : "") + '">Open room</a></div>';
    });
  } else {
    var r = built[0].room, o = r.options[sel[r.id]];
    h += "<h1>" + esc(r.name) + '</h1><p class="dims">' + r.W.toFixed(2) + " × " + r.D.toFixed(2) + " m · " + (r.W * r.D).toFixed(1) + ' m²</p><p class="muted">' + esc(r.fixed) + "</p>";
    h += '<div class="tabs" role="group" aria-label="Layout options">' + r.options.map(function (q, i) { return '<button type="button" class="tab" data-i="' + i + '" aria-pressed="' + (i === sel[r.id]) + '">' + (i + 1) + ". " + esc(q.name) + (i === r.pick ? '<span class="mine">my pick</span>' : "") + "</button>"; }).join("") + "</div>";
    h += '<p class="idea">' + esc(o.idea) + "</p>";
    var al = altOf(r);
    if (al) { h += "<h2>" + esc(al.def.title) + '</h2><div class="tabs" role="group" aria-label="' + esc(al.def.title) + '">' + al.def.list.map(function (q, i) { return '<button type="button" class="tab" data-sub="' + i + '" aria-pressed="' + (i === sub[al.key]) + '">' + String.fromCharCode(65 + i) + ". " + esc(q.name) + "</button>"; }).join("") + '</div><p class="idea">' + esc(al.cur.idea) + "</p>";
      o = Object.assign({}, o, { items: o.items.concat(al.cur.items) }); }
    h += '<h2>Pieces, width × depth in cm</h2>' + pieces(o) + "<h2>What this gives you</h2><ul class=\"notes\">" + o.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>";
  }
  $("panel").innerHTML = h;
}
$("panel").addEventListener("click", function (e) { var b = e.target.closest(".tab"); if (!b) return; if (b.hasAttribute("data-sub")) { var al = altOf(built[0].room); if (al) sub[al.key] = +b.getAttribute("data-sub"); } else sel[page] = +b.getAttribute("data-i"); save(); syncUrl(); build(); panel(); });
$("panel").addEventListener("change", function (e) { var s = e.target; if (s.tagName !== "SELECT") return; sel[s.getAttribute("data-room")] = +s.value; save(); syncUrl(); build(); panel(); });

// ---------- toolbar ----------
$("btn-3d").addEventListener("click", function () { if (walking) stopWalk(); else setView("3d"); });
$("btn-top").addEventListener("click", function () { if (walking) stopWalk(); setView("top"); });
var tb = document.querySelector(".toolbar"), bWalk = document.createElement("button"), bDoor = document.createElement("button"), hint = document.querySelector(".hint");
bWalk.type = bDoor.type = "button"; bWalk.id = "btn-walk"; bDoor.id = "btn-doors"; tb.appendChild(bDoor); tb.appendChild(bWalk);
var HINT0 = hint.textContent;
function toolbarState() {
  bWalk.textContent = walking ? "Leave walk mode" : "Walk inside"; bWalk.setAttribute("aria-pressed", String(walking));
  bDoor.textContent = doorsOpen ? "Doors: open" : "Doors: closed"; bDoor.hidden = walking; $("btn-walls").hidden = walking;
  pad.hidden = !walking;
  hint.textContent = walking && TOUCH ? "Drag on the view to look around \u00B7 use the buttons to walk and turn \u00B7 doors open as you approach" : walking ? "Click the view to look around with the mouse · W A S D or arrow keys to walk · Shift to run · doors open as you approach · Esc to release the mouse" : HINT0;
}
bWalk.addEventListener("click", function () { if (walking) stopWalk(); else startWalk(); bWalk.blur(); });
// on-screen walk buttons and finger look, for phones and tablets
var pad = document.createElement("div"); pad.className = "dpad"; pad.hidden = true; pad.setAttribute("aria-label", "Walk controls");
[["ArrowLeft", "Turn left", "\u27F2"], ["KeyW", "Walk forward", "\u25B2"], ["ArrowRight", "Turn right", "\u27F3"], ["KeyA", "Step left", "\u25C0"], ["KeyS", "Walk back", "\u25BC"], ["KeyD", "Step right", "\u25B6"]].forEach(function (d) {
  var b = document.createElement("button"); b.type = "button"; b.textContent = d[2]; b.setAttribute("aria-label", d[1]);
  function on(e) { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} keys[d[0]] = true; b.classList.add("on"); }
  function off() { keys[d[0]] = false; b.classList.remove("on"); }
  b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointercancel", off); b.addEventListener("lostpointercapture", off);
  b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  pad.appendChild(b);
});
document.querySelector(".stage").appendChild(pad);
var look = null, cv = renderer.domElement;
cv.addEventListener("pointerdown", function (e) { if (!walking || e.pointerType === "mouse") return; look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
cv.addEventListener("pointermove", function (e) {
  if (!walking || !look || e.pointerId !== look.id) return; var dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY;
  yaw += dx * 0.005; pitch = Math.max(-1.3, Math.min(1.3, pitch + dy * 0.005));
});
function endLook(e) { if (look && e.pointerId === look.id) look = null; }
cv.addEventListener("pointerup", endLook); cv.addEventListener("pointercancel", endLook);
var TOUCH = (window.matchMedia && matchMedia("(pointer: coarse)").matches);
bDoor.addEventListener("click", function () { doorsOpen = !doorsOpen; toolbarState(); });
toolbarState();
var bw = $("btn-walls");
function wallLabel() { bw.textContent = ALL ? (lowWalls ? "Walls: low" : "Walls: full height") : (hideNear ? "Near walls: hidden" : "Near walls: shown"); bw.setAttribute("aria-pressed", String(ALL ? lowWalls : hideNear)); }
bw.addEventListener("click", function () { if (ALL) { lowWalls = !lowWalls; applyWalls(); } else hideNear = !hideNear; wallLabel(); draw(); });
wallLabel();

var hm = /o(\d)/.exec(location.hash); if (hm && !ALL && +hm[1] < ROOMS.filter(function (q) { return q.id === page; })[0].options.length) sel[page] = +hm[1];
syncUrl(); build(); panel(); resize(); setView("3d");
// imported furniture models (needs the site to be served over http)
if (THREE.MTLLoader && THREE.OBJLoader) new THREE.MTLLoader().setPath("models/dressing/").load("model.mtl", function (mt) {
  mt.preload(); new THREE.OBJLoader().setMaterials(mt).setPath("models/dressing/").load("model.obj", function (o) {
    o.scale.setScalar(0.01); o.updateMatrixWorld(true); var bb = new THREE.Box3().setFromObject(o);
    o.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
    o.traverse(function (c) { if (c.isMesh) { c.castShadow = c.receiveShadow = true; } });
    var g = new THREE.Group(); g.add(o); SK.models.dressing = g; build();
  });
});
if (location.hash === "#walk") startWalk();
if (location.hash === "#doors") { doorsOpen = true; toolbarState(); }
window.__ready = true;
})();
