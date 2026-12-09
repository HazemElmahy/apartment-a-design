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
function altsOf(r) { var o = r.options[sel[r.id]]; return [].concat(o.alt || []).filter(function (k) { return r.alts && r.alts[k]; }).map(function (k) { var a = r.alts[k]; if (!(sub[k] >= 0 && sub[k] < a.list.length)) sub[k] = a.first || 0; return { key: k, def: a, cur: a.list[sub[k]] }; }); }
// pieces the visitor removed, per room: ids are "b3" (4th piece of the layout) or "entry0" (1st piece of the chosen shoe cabinet)
var hidden = {};
try { hidden = JSON.parse(localStorage.getItem(KEY + "-hide") || "{}") || {}; } catch (e) {}
ROOMS.forEach(function (r) { if (!Array.isArray(hidden[r.id])) hidden[r.id] = []; });
function effective(r) {   // every piece to draw for the current choices, each with an id and the zone whose options apply to it
  var list = [], hid = hidden[r.id], skip = false;
  r.options[sel[r.id]].items.forEach(function (it, i) { list.push(Object.assign({}, it, { _id: "b" + i, _zone: it.zone || null })); });
  altsOf(r).forEach(function (a) { (a.cur.items || []).forEach(function (it, i) { list.push(Object.assign({}, it, { _id: a.key + i, _alt: a.key, _zone: a.def.zone || null })); }); });
  return list.filter(function (it) { if (it.n) skip = hid.indexOf(it._id) >= 0; return !skip; });   // unnamed pieces belong to the named one before them
}
// Choices marked "solid" stand on the floor: one may not overlap another piece or the swing of a door.
// Returns what variant i of choice `key` would hit (a name), or null when it fits.
function clashOf(r, key, i) {
  var a = r.alts && r.alts[key]; if (!a || !a.solid) return null;
  var old = sub[key]; sub[key] = i; var list = effective(r).filter(function (q) { return q.n && !q.niche; }); sub[key] = old;
  var mine = list.filter(function (q) { return q._alt === key; }), others = list.filter(function (q) { return q._alt !== key; }), hit = null;
  mine.forEach(function (m) {
    others.forEach(function (o) { if (!hit && Math.min(m.x + m.w, o.x + o.w) - Math.max(m.x, o.x) > 0.02 && Math.min(m.y + m.d, o.y + o.d) - Math.max(m.y, o.y) > 0.02) hit = "the " + o.n.toLowerCase(); });
    (r.ops || []).forEach(function (o) { if (hit || a.solid === 2 || o.kind !== "door" || /balcony/i.test(o.label || "")) return;
      var h = o.hinge === "b" ? o.b : o.a, hx = o.wall === "W" ? 0 : o.wall === "E" ? r.W : h, hy = o.wall === "N" ? 0 : o.wall === "S" ? r.D : h;
      var dx = hx - Math.max(m.x, Math.min(hx, m.x + m.w)), dy = hy - Math.max(m.y, Math.min(hy, m.y + m.d));
      if (Math.sqrt(dx * dx + dy * dy) < (o.b - o.a) - 0.02) hit = "the door when it opens"; });
  });
  return hit;
}
function clashes(r) { var out = []; altsOf(r).forEach(function (a) { var c = clashOf(r, a.key, sub[a.key]); if (c) out.push(a.cur.name + " is in the way of " + c + "."); }); return out; }
function flagsOf(r) { var f = null; altsOf(r).forEach(function (a) { if (a.cur.set) f = Object.assign(f || {}, a.cur.set); }); return f; }
// wall colour per room: an index into WALLS; address ?wall=3 on a room page, ?wall=reception.3,master.2 on the apartment page
var WALLS = [["Warm white", "#f1ede4"], ["Cream", "#eadfc8"], ["Sand", "#d9c7a8"], ["Greige", "#cfc8bc"], ["Soft grey", "#c9cccd"], ["Sage", "#b9c4ad"], ["Dusty blue", "#b4c4cf"], ["Blush", "#e3cdc2"], ["Vanilla latte", "#e5dac8"], ["Charcoal", "#4c4f52"], ["Breeze", "#e1dcd1"]];
// wall tiles (bathroom and kitchen): an index into TILES; address ?tile=3 on a room page, ?tile=bath.3 on the apartment page
var TILES = [["Painted", null], ["Large slabs, 60 × 120", "large"], ["30 × 60, brick bond", "brick"], ["Small squares, 15 × 15", "square"], ["Strip mosaic", "strip"]];
var TILEROOMS = { bath: 1, kitchen: 0 }, tilec = {};   // rooms that offer tiles, with their default
try { tilec = JSON.parse(localStorage.getItem(KEY + "-tile") || "{}") || {}; } catch (e) {}
try { var qt = new URLSearchParams(location.search).get("tile"); if (qt) qt.split(",").forEach(function (t) { var d = t.indexOf("."), id = d > 0 ? t.slice(0, d) : page, v = parseInt(d > 0 ? t.slice(d + 1) : t, 10); if (v >= 1 && v <= TILES.length && id in TILEROOMS) tilec[id] = v - 1; }); } catch (e) {}
function applyTiles() { SK.wallTiles = {}; Object.keys(TILEROOMS).forEach(function (id) { if (!(tilec[id] >= 0 && tilec[id] < TILES.length)) tilec[id] = TILEROOMS[id]; SK.wallTiles[id] = TILES[tilec[id]][1]; }); }
applyTiles();
// floors: pattern and colour per room; address ?floor=2&floorc=3 on a room page, ?floor=bath.2&floorc=bath.3 on the apartment page
var FPATS = [["Wood planks", "planks"], ["Chevron wood", "chevron"], ["Tiles, 60 × 60", "tile60"], ["Large slabs, 60 × 120", "slab"], ["Checkerboard, 30 × 30", "checker"], ["Hexagon mosaic", "hex"]];
var FCOLS = [["Oak", "#c79a63"], ["Light oak", "#dcc39a"], ["Walnut", "#7d5637"], ["Grey wash", "#b3aca0"], ["Light stone", "#dedbd4"], ["White", "#f3f1ec"], ["Sand", "#d9c7a8"], ["Terracotta", "#b9775c"], ["Charcoal", "#4c4f52"]];
function floorDef(id) { return id === "bath" || id === "kitchen" ? [2, 4] : [0, 0]; }   // default [pattern, colour]
var floorp = {}, floorc = {};
try { var fl = JSON.parse(localStorage.getItem(KEY + "-floor") || "{}") || {}; floorp = fl.p || {}; floorc = fl.c || {}; } catch (e) {}
function readPer(name, into, max) { try { var q = new URLSearchParams(location.search).get(name); if (q) q.split(",").forEach(function (t) { var d = t.indexOf("."), id = d > 0 ? t.slice(0, d) : page, v = parseInt(d > 0 ? t.slice(d + 1) : t, 10); if (v >= 1 && v <= max) into[id] = v - 1; }); } catch (e) {} }
readPer("floor", floorp, FPATS.length); readPer("floorc", floorc, FCOLS.length);
function applyFloors() { SK.floors = {}; ROOMS.forEach(function (r) { var d = floorDef(r.id); if (!(floorp[r.id] >= 0 && floorp[r.id] < FPATS.length)) floorp[r.id] = d[0]; if (!(floorc[r.id] >= 0 && floorc[r.id] < FCOLS.length)) floorc[r.id] = d[1]; SK.floors[r.id] = { pat: FPATS[floorp[r.id]][1], col: FCOLS[floorc[r.id]][1] }; }); }
applyFloors();
function setFloor(id, pat, colr) { if (pat != null) floorp[id] = pat; if (colr != null) floorc[id] = colr; applyFloors(); save(); syncUrl(); build(); panel(); }
function setTile(id, i) { tilec[id] = i; applyTiles(); save(); syncUrl(); build(); panel(); }
var TINTS = [["Original", null], ["White", "#f2f0ea"], ["Cream", "#e6dcc6"], ["Beige", "#cdb999"], ["Oak", "#c79a63"], ["Walnut", "#6f4e33"], ["Grey", "#9a9c9c"], ["Charcoal", "#3d4043"], ["Black", "#1c1d1f"], ["Sage", "#9fb09a"], ["Blue", "#7f9fb5"], ["Terracotta", "#b9775c"]];
var tint = {};   // a colour chosen for one piece: tint[room][piece id] = index in TINTS
try { tint = JSON.parse(localStorage.getItem(KEY + "-tint") || "{}") || {}; } catch (e) {}
try { var qt = new URLSearchParams(location.search).get("tint"); if (qt !== null) { tint = {}; qt.split(",").forEach(function (t) { var d = t.indexOf("."), id = d > 0 ? t.slice(0, d) : page, v = (d > 0 ? t.slice(d + 1) : t).split("-"), n = parseInt(v[1], 10); if (/^[a-z]+\d+$/.test(v[0]) && n >= 1 && n < TINTS.length) { tint[id] = tint[id] || {}; tint[id][v[0]] = n; } }); } } catch (e) {}
function applyTints() { SK.itemTints = {}; Object.keys(tint).forEach(function (id) { SK.itemTints[id] = {}; Object.keys(tint[id] || {}).forEach(function (k) { var t = TINTS[tint[id][k]]; if (t && t[1]) SK.itemTints[id][k] = t[1]; }); }); }
var wallc = {};
try { wallc = JSON.parse(localStorage.getItem(KEY + "-wall") || "{}") || {}; } catch (e) {}
try { var qw = new URLSearchParams(location.search).get("wall"); if (qw) qw.split(",").forEach(function (t) { var d = t.indexOf("."), id = d > 0 ? t.slice(0, d) : page, v = parseInt(d > 0 ? t.slice(d + 1) : t, 10); if (v >= 1 && v <= WALLS.length) wallc[id] = v - 1; }); } catch (e) {}
function applyWallColors() { SK.wallColors = {}; ROOMS.forEach(function (r) { if (!(wallc[r.id] >= 0 && wallc[r.id] < WALLS.length)) wallc[r.id] = 0; if (wallc[r.id]) SK.wallColors[r.id] = WALLS[wallc[r.id]][1]; }); }
applyWallColors();
function swatches(id) { return WALLS.map(function (w, i) { return '<button type="button" class="sw" data-wc="' + i + '" data-room="' + id + '" aria-label="' + w[0] + '" title="' + w[0] + '" aria-pressed="' + (i === wallc[id]) + '"><i style="background:' + w[1] + '"></i></button>'; }); }
function setWall(id, i) { wallc[id] = i; applyWallColors(); save(); syncUrl(); build(); panel(); }
function save() { try { localStorage.setItem(KEY + "-tint", JSON.stringify(tint)); } catch (e) {} try { localStorage.setItem(KEY + "-wall", JSON.stringify(wallc)); localStorage.setItem(KEY + "-tile", JSON.stringify(tilec)); localStorage.setItem(KEY + "-floor", JSON.stringify({ p: floorp, c: floorc })); } catch (e) {} try { localStorage.setItem(KEY + "-hide", JSON.stringify(hidden)); } catch (e) {} try { localStorage.setItem(KEY + "-sub", JSON.stringify(sub)); } catch (e) {} try { localStorage.setItem(KEY, JSON.stringify(sel)); } catch (e) {} }
// the layout is also carried in the address so a link opens the same thing: room pages ?layout=4, apartment page ?master=1&reception=4 (numbers as on the tabs)
try { var qs = new URLSearchParams(location.search); ROOMS.forEach(function (r) { var v = parseInt(qs.get(ALL ? r.id : "layout"), 10); if ((ALL || r.id === page) && v >= 1 && v <= r.options.length) sel[r.id] = v - 1; }); } catch (e) {}
try { var qs2 = new URLSearchParams(location.search); ROOMS.forEach(function (r) { Object.keys(r.alts || {}).forEach(function (k) { var v = parseInt(qs2.get(k), 10); if (v >= 1 && v <= r.alts[k].list.length) sub[k] = v - 1; }); }); } catch (e) {}
try { var qh = new URLSearchParams(location.search).get("hide"); if (qh !== null) { ROOMS.forEach(function (r) { if (ALL || r.id === page) hidden[r.id] = []; }); qh.split(",").forEach(function (t) { var d = t.indexOf("."), id = d > 0 ? t.slice(0, d) : page, v = d > 0 ? t.slice(d + 1) : t; if (hidden[id] && /^[a-z]+\d+$/.test(v)) hidden[id].push(v); }); } } catch (e) {}
try { var qc = parseInt(new URLSearchParams(location.search).get("curtain"), 10); if (qc >= 1 && qc <= 3) sub.curtain = qc - 1; } catch (e) {}
if (!(sub.curtain >= 0 && sub.curtain <= 2)) sub.curtain = 0; SK.curtainMode = sub.curtain;   // how curtains open: 0 centre, 1 left, 2 right
var walk0 = null; try { walk0 = new URLSearchParams(location.search).get("walk"); } catch (e) {}   // read before the first syncUrl rewrites the address
function syncUrl() {
  try { var q = new URLSearchParams(location.search);
    var hs = []; ROOMS.forEach(function (r) { if (ALL || r.id === page) hidden[r.id].forEach(function (v) { hs.push(ALL ? r.id + "." + v : v); }); }); if (hs.length) q.set("hide", hs.join(",")); else q.delete("hide");
    ROOMS.forEach(function (r) { Object.keys(r.alts || {}).forEach(function (k) { q.delete(k); }); if (ALL || r.id === page) altsOf(r).forEach(function (a) { q.set(a.key, sub[a.key] + 1); }); });
    if (sub.curtain) q.set("curtain", sub.curtain + 1); else q.delete("curtain");
    var ws = []; ROOMS.forEach(function (r) { if ((ALL || r.id === page) && wallc[r.id]) ws.push(ALL ? r.id + "." + (wallc[r.id] + 1) : wallc[r.id] + 1); }); if (ws.length) q.set("wall", ws.join(",")); else q.delete("wall");
    var ts = []; Object.keys(TILEROOMS).forEach(function (id) { if ((ALL || id === page) && tilec[id] !== TILEROOMS[id]) ts.push(ALL ? id + "." + (tilec[id] + 1) : tilec[id] + 1); }); if (ts.length) q.set("tile", ts.join(",")); else q.delete("tile");
    [["floor", floorp, 0], ["floorc", floorc, 1]].forEach(function (f) { var out = []; ROOMS.forEach(function (r) { if ((ALL || r.id === page) && f[1][r.id] !== floorDef(r.id)[f[2]]) out.push(ALL ? r.id + "." + (f[1][r.id] + 1) : f[1][r.id] + 1); }); if (out.length) q.set(f[0], out.join(",")); else q.delete(f[0]); });
    if (ALL) ROOMS.forEach(function (r) { q.set(r.id, sel[r.id] + 1); }); else q.set("layout", sel[page] + 1);
    var tq = []; ROOMS.forEach(function (r) { if (ALL || r.id === page) Object.keys(tint[r.id] || {}).forEach(function (k) { if (tint[r.id][k]) tq.push((ALL ? r.id + "." : "") + k + "-" + tint[r.id][k]); }); }); if (tq.length) q.set("tint", tq.join(",")); else q.delete("tint");
    if (walking) q.set("walk", [camera.position.x, camera.position.z, yaw, pitch].map(function (v) { return v.toFixed(2); }).join(",")); else q.delete("walk");   // walk mode and where you stand survive a refresh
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
function build() { applyTints(); flying = []; held = null;
  clearWorld();
  if (ALL) {
    ROOMS.forEach(function (r) { var g = SK.buildRoom(r, sel[r.id], effective(r), flagsOf(r)); g.position.set(r.gx - X0, 0, r.gy); world.add(g); built.push({ room: r, group: g }); world.add(label(r.short || r.name, r.gx - X0 + r.W / 2, r.gy + r.D / 2, 3.1)); });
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
    var r = ROOMS.filter(function (q) { return q.id === page; })[0], g = SK.buildRoom(r, sel[r.id], effective(r), flagsOf(r)); world.add(g); built.push({ room: r, group: g });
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
  doorBlocks = [];   // a closed room door or doorway curtain blocks the way until it is opened by hand
  built.forEach(function (b) { (b.group.userData.doors || []).forEach(function (p) { var d = p.userData.door; if (d.manual || d.win) return;
    p.rotation.y = d.base; if (d.apply) d.apply(0); p.updateMatrixWorld(true); bx.setFromObject(p); doorBlocks.push({ d: d, c: [bx.min.x, bx.min.z, bx.max.x, bx.max.z] });
    var e = d.t * d.t * (3 - 2 * d.t); p.rotation.y = d.base + d.delta * e; if (d.apply) d.apply(e); p.updateMatrixWorld(true); }); });
}
var doorBlocks = [];
function inBox(c, x, z, m) { return x > c[0] - m && x < c[2] + m && z > c[1] - m && z < c[3] + m; }
function free(x, z) {
  for (var k = 0; k < doorBlocks.length; k++) { var db = doorBlocks[k]; if (db.d.t < 0.6 && inBox(db.c, x, z, RAD * 0.7) && !inBox(db.c, camera.position.x, camera.position.z, RAD * 0.7)) return false; }
  for (var i = 0; i < colliders.length; i++) { var c = colliders[i]; if (x > c[0] - RAD && x < c[2] + RAD && z > c[1] - RAD && z < c[3] + RAD) return false; } return true; }
function freeSpot(x, z) { for (var r = 0; r < 4; r += 0.15) for (var a = 0; a < 6.28; a += 0.4) { var px = x + r * Math.cos(a), pz = z + r * Math.sin(a); if (free(px, pz)) return [px, pz]; } return [x, z]; }
// ---------- walk mode: footsteps and a crosshair to use what you look at ----------
var walkUrlT = 0, walkUrl = "";
var strideLeft = 0.3, actx = null, noiseBuf = null, foot = 0, soundOn = true; try { soundOn = localStorage.getItem("walkSound") !== "0"; } catch (e) {}
function audio() {
  if (!soundOn) return null; var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  if (!actx) { try { actx = new AC(); } catch (e) { return null; } var n = Math.floor(actx.sampleRate * 0.2); noiseBuf = actx.createBuffer(1, n, actx.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  if (actx.state === "suspended") actx.resume(); return actx;
}
function footstep() {   // a soft synthesised step: a short low thump of filtered noise, left and right slightly different
  var a = audio(); if (!a) return; var t = a.currentTime, src = a.createBufferSource(), lp = a.createBiquadFilter(), g = a.createGain(); foot = 1 - foot;
  src.buffer = noiseBuf; lp.type = "lowpass"; lp.frequency.value = (foot ? 420 : 340) * (0.9 + Math.random() * 0.2); lp.Q.value = 1.2;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
  src.connect(lp); lp.connect(g); g.connect(a.destination); src.start(t); src.stop(t + 0.18);
}
var aim = document.createElement("div"); aim.id = "aim"; aim.hidden = true; aim.innerHTML = "<i></i><span></span>"; document.querySelector(".stage").appendChild(aim);
var aimDoor = null, aimT = 0, REACH = 3, infoHtml = "";
var info = document.createElement("div"); info.id = "info"; info.hidden = true; document.querySelector(".stage").appendChild(info);
function aimPoint() { var b = renderer.domElement.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }
// ---------- small things: pick up, carry and throw ----------
var DOWN = new THREE.Vector3(0, -1, 0), held = null, flying = [], pray = new THREE.Raycaster(), pv = new THREE.Vector3(), pn = new THREE.Vector3(), pq = new THREE.Vector3();
function grab(me) {
  world.updateMatrixWorld(true); world.attach(me); flying = flying.filter(function (f) { return f.me !== me; });
  if (!me.geometry.boundingBox) me.geometry.computeBoundingBox(); var sz = me.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(me.scale), d = [sz.x, sz.y, sz.z].sort(function (p, q) { return p - q; });
  me.userData.sz = sz; me.userData.r = Math.max(0.025, d[1] / 2); held = me; draw();
}
function throwHeld() {
  var me = held; held = null; camera.getWorldDirection(pv); me.position.copy(camera.position).addScaledVector(pv, 0.2); me.position.y -= 0.08;   // leaves from just in front of the eyes, which is always clear space
  flying.push({ me: me, v: pv.clone().multiplyScalar(6.5).add(new THREE.Vector3(0, 1.4, 0)), spin: 6 + Math.random() * 6, axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), t: 0 });
}
function solidHit(from, dir, far, self) {   // the first real surface along a path: not other loose things, not hidden or see-through helper surfaces
  pray.set(from, dir); pray.far = far; pray.camera = camera; var hits = pray.intersectObjects(world.children, true);
  for (var i = 0; i < hits.length; i++) { var o = hits[i].object, ok = o !== self && o.isMesh && !o.userData.prop && hits[i].face && !(o.material && o.material.transparent && o.material.opacity < 0.05); for (var p = o; p && ok; p = p.parent) if (!p.visible) ok = false; if (ok) return hits[i]; }
  return null;
}
function rest(f, y) {   // settle lying on its flattest side
  var me = f.me, sz = me.userData.sz, thin = Math.min(sz.x, sz.y, sz.z), yaw0 = Math.random() * 6.28;
  me.rotation.set(sz.z === thin ? Math.PI / 2 : 0, yaw0, sz.x === thin ? Math.PI / 2 : 0, "YXZ"); me.position.y = y + thin / 2; f.done = true;
}
function stepProps(dt) {
  if (held) { camera.getWorldDirection(pv); pq.set(-pv.z, 0, pv.x).normalize(); held.position.copy(camera.position).addScaledVector(pv, 0.5).addScaledVector(pq, 0.22); held.position.y -= 0.2; held.quaternion.copy(camera.quaternion);
    if (walking && avatar && arms.length) {   // the right arm reaches out and the thing sits in that hand
      var sh = arms[1].g; avatar.updateMatrixWorld(true); pn.copy(held.position); avatar.worldToLocal(pn); pn.sub(sh.position).normalize(); sh.quaternion.setFromUnitVectors(DOWN, pn);
      sh.updateMatrixWorld(true); held.position.set(0, -0.63, 0); sh.localToWorld(held.position); held.position.y += Math.min(0.08, held.userData.r * 0.6);
    } if (!walking) { flying.push({ me: held, v: new THREE.Vector3(), spin: 0, axis: new THREE.Vector3(1, 0, 0), t: 0 }); held = null; } }
  flying.forEach(function (f) {
    var me = f.me, r = me.userData.r; f.t += dt; f.v.y -= 9.8 * dt; var sp = f.v.length(), step = sp * dt;
    if (f.t > 8 || me.position.y < -0.5) { me.position.y = Math.max(me.position.y, 0); rest(f, me.position.y < 0.02 ? 0 : me.position.y - r); return; }
    var hit = sp > 1e-4 ? solidHit(me.position, pv.copy(f.v).divideScalar(sp), step + r, me) : null;
    if (hit) { pn.copy(hit.face.normal).transformDirection(hit.object.matrixWorld); if (pn.dot(f.v) > 0) pn.negate();
      var vn = f.v.dot(pn); f.v.addScaledVector(pn, -1.35 * vn).multiplyScalar(0.8); f.spin *= 0.5; me.position.copy(hit.point).addScaledVector(pn, r);
      if (-vn > 1.2) footstep(); f.hits = (f.hits || 0) + 1; if (f.hits > 40) { rest(f, me.position.y - r); return; }   // wedged somewhere: stop there
      if (pn.y > 0.7 && f.v.length() < 0.9) rest(f, hit.point.y); }
    else { me.position.addScaledVector(f.v, dt); me.rotateOnAxis(f.axis, f.spin * dt); }
  });
  flying = flying.filter(function (f) { return !f.done; }); return !!held || flying.length > 0;
}
function useAt(x, y) { if (held) { throwHeld(); return true; } var res = pickAt(x, y); if (res && res.prop && res.dist <= REACH) { grab(res.prop); return true; } var d = res && res.dist <= REACH ? res.door : null; if ((!d || !d.key) && walking && !sitting && canSit(res)) { sitOn(res); return true; } if (!d || !d.key) return false; doorState[d.key] = !(doorState[d.key] != null ? doorState[d.key] : d.t > 0.5); draw(); return true; }
function changeAt(x, y) {   // walk mode: open the options of the piece, wall or floor you are looking at
  var res = pickAt(x, y); if (!res || !res.room || res.dist > REACH + 2) return false; var it = res.item || res.owner, st = document.querySelector(".stage").getBoundingClientRect();
  wheelOn = !!document.pointerLockElement || /wheel/.test(location.hash); wheel.x = wheel.y = 0;   // with the mouse captured the menu works as a wheel: no cursor, push the mouse towards a choice
  if (it) openMenu({ item: it, room: res.room }, x, y);
  else if (res.floor || res.wall) { menuCtx = res.floor ? { floor: res.room.id, x: x - st.left, y: y - st.top } : { wall: res.room.id, x: x - st.left, y: y - st.top }; menu.hidden = false; drawMenu(); }
  else return false; wheelSync(); return true;
}
var wheelOn = false, wheel = { x: 0, y: 0 };
function wheelSync() {   // draw the wheel pointer and mark the choice it points at
  if (!wheelOn || menu.hidden) return; var dot = menu.querySelector(".wp"); if (!dot) { dot = document.createElement("i"); dot.className = "wp"; menu.appendChild(dot); var cap = menu.querySelector(".cap"); if (cap && !cap.querySelector(".wh")) { var tip2 = document.createElement("span"); tip2.className = "wh"; tip2.textContent = "Push the mouse to a choice and click \u00B7 click the middle to go back"; cap.appendChild(tip2); } }
  var bs = [].slice.call(menu.querySelectorAll(".rb")), far = 60; bs.forEach(function (b) { far = Math.max(far, Math.hypot(parseFloat(b.style.left) || 0, parseFloat(b.style.top) || 0)); });
  var len = Math.hypot(wheel.x, wheel.y), mx = far + 24; if (len > mx) { wheel.x *= mx / len; wheel.y *= mx / len; len = mx; }
  dot.style.left = wheel.x + "px"; dot.style.top = wheel.y + "px";
  var hot = menu.querySelector(".hub"), best = -2;
  if (len > 30) bs.forEach(function (b) { var bx = parseFloat(b.style.left) || 0, by = parseFloat(b.style.top) || 0, bl = Math.hypot(bx, by) || 1, d = (bx * wheel.x + by * wheel.y) / (bl * len); if (d > best) { best = d; hot = b; } });
  [].forEach.call(menu.querySelectorAll(".hot"), function (q) { q.classList.remove("hot"); }); if (hot) hot.classList.add("hot");
}
function wheelMove(e) { wheel.x += (e.movementX || 0) * 0.9; wheel.y += (e.movementY || 0) * 0.9; wheelSync(); }
function wheelClick() {   // choose what the pointer is on; after every choice it returns to the middle, where a click goes back or closes
  var hot = menu.querySelector(".hot") || menu.querySelector(".hub"); if (hot) hot.click(); wheel.x = wheel.y = 0; if (menu.hidden) wheelOn = false; else wheelSync();
}
function updateAim(now) {
  if (now - aimT < 110) return; aimT = now; var p = aimPoint(), st = document.querySelector(".stage").getBoundingClientRect(), res = pickAt(p[0], p[1]);
  aimDoor = res && res.door && res.dist <= REACH && res.door.key ? res.door : null; aim.style.left = (p[0] - st.left) + "px"; aim.style.top = (p[1] - st.top) + "px";
  var aimItem = res && res.room && res.dist <= REACH + 2 && (res.item || res.owner) ? 1 : 0, ku = TOUCH ? "\u25CF" : "E", kc = TOUCH ? "\u270E" : "F";
  var canGrab = !held && res && res.prop && res.dist <= REACH, ai = aimItem ? (res.item || res.owner) : null, sitOk = !held && !canGrab && !aimDoor && !sitting && canSit(res), keysTxt = held ? ku + " throw" : canGrab ? ku + " pick up" : sitOk ? ku + " sit \u00B7 " + kc + " change" : aimDoor && aimItem ? ku + " open \u00B7 " + kc + " change" : aimDoor ? ku + " open" : aimItem ? kc + " change" : "";
  if (sitting && !keysTxt) keysTxt = TOUCH ? "\u25B2 to stand up" : "W to stand up";
  aim.classList.toggle("on", !!aimDoor || !!canGrab || sitOk); aim.lastChild.textContent = menu.hidden ? keysTxt : "";
  var show = menu.hidden && ai && ai.n, tbr = tb.getBoundingClientRect();   // what you are looking at goes in a corner card under the toolbar, away from the crosshair
  info.hidden = !show; info.style.top = (tbr.bottom - st.top + 8) + "px";
  if (show) { var html = (ai && ai.n ? "<b>" + esc(ai.n) + "</b>" + (ai.s ? "<span>" + esc(ai.s + (/inch|Ø/.test(ai.s) ? "" : " cm")) + "</span>" : "") + (ai.k ? "<small>" + esc(ai.k) + "</small>" : "") : ""); if (html !== infoHtml) { infoHtml = html; info.innerHTML = html; } }
}
// ---------- walk mode: your own body (seen when you look down) and sitting ----------
var avatar = null, legs = [], arms = [], gait = 0, gaitAmt = 0, sitting = null, CALM = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
function makeAvatar() {
  function m(c, r) { return new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: r || 0.8 }); }
  function bx(g, w, h, d, x, y, z, mm) { var me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; g.add(me); return me; }
  function put(g, geo, x, y, z, mm, sc) { var me = new THREE.Mesh(geo, mm); me.position.set(x, y, z); if (sc) me.scale.set(sc[0], sc[1], sc[2]); me.castShadow = true; me.receiveShadow = true; g.add(me); return me; }
  function cap(g, r, len, x, y, z, mm, sc) { return put(g, new THREE.CapsuleGeometry(r, len, 8, 20), x, y, z, mm, sc); }   // rounded limb, along its length
  function sph(g, r, x, y, z, mm, sc) { return put(g, new THREE.SphereGeometry(r, 24, 16), x, y, z, mm, sc); }
  var shirt = m("#4f6d7a", 0.9), trouser = m("#2e3440", 0.9), shoe = m("#f1efe9", 0.6), sole = m("#2a2b2e", 0.7), skin = m("#d9b08c", 0.65);
  avatar = new THREE.Group(); avatar.visible = false; scene.add(avatar);
  cap(avatar, 0.15, 0.24, 0, 1.17, 0.12, shirt, [1.2, 1, 0.72]); sph(avatar, 0.17, 0, 0.92, 0.12, trouser, [1.08, 0.75, 0.7]);   // chest and hips
  cap(avatar, 0.05, 0.05, 0, 1.47, 0.1, skin); sph(avatar, 0.105, 0, 1.6, 0.07, skin, [0.9, 1.1, 1]);   // neck and head: you look out from inside it, it only shows in your shadow
  [-1, 1].forEach(function (sd) {
    var hip = new THREE.Group(); hip.position.set(sd * 0.095, 0.86, 0.1); avatar.add(hip); cap(hip, 0.078, 0.3, 0, -0.21, 0, trouser);
    var knee = new THREE.Group(); knee.position.set(0, -0.44, 0); hip.add(knee); sph(knee, 0.07, 0, 0, 0, trouser); cap(knee, 0.058, 0.27, 0, -0.19, 0, trouser, [1, 1, 1.1]);
    var sh1 = cap(knee, 0.05, 0.15, 0, -0.375, -0.06, shoe, [0.95, 1, 0.8]); sh1.rotation.x = Math.PI / 2; sh1.scale.set(0.95, 1, 0.75);
    put(knee, new THREE.BoxGeometry(0.094, 0.018, 0.24), 0, -0.412, -0.06, sole);
    legs.push({ hip: hip, knee: knee, sd: sd });
    var sh = new THREE.Group(); sh.position.set(sd * 0.225, 1.38, 0.12); avatar.add(sh); sph(sh, 0.062, 0, 0, 0, shirt); cap(sh, 0.05, 0.17, 0, -0.14, 0, shirt);
    cap(sh, 0.038, 0.22, 0, -0.42, 0, skin, [1, 1, 0.9]); sph(sh, 0.043, 0, -0.285, 0, skin);   // forearm and elbow
    sph(sh, 0.05, 0, -0.6, 0, skin, [0.55, 1, 0.95]);   // palm
    for (var fi = 0; fi < 4; fi++) cap(sh, 0.0095, 0.045, 0, -0.665, -0.033 + fi * 0.022, skin);   // fingers
    var th = cap(sh, 0.011, 0.035, -sd * 0.012, -0.61, -0.055, skin); th.rotation.x = 0.7;   // thumb
    arms.push({ g: sh, sd: sd });
  });
}
function poseAvatar(dt, moved) {
  if (!avatar) makeAvatar(); avatar.visible = walking; if (!walking) return;
  gait += moved * 4.6; gaitAmt += ((moved > 1e-4 ? 1 : 0) - gaitAmt) * Math.min(1, dt * 9);
  avatar.position.set(camera.position.x, sitting ? sitting.eye - 1.6 + 0.02 : 0, camera.position.z); avatar.rotation.y = sitting ? sitting.yaw : yaw;   // seated, the body stays aligned with the seat while the head looks around
  legs.forEach(function (l) { var ph = gait + (l.sd > 0 ? Math.PI : 0), sw = Math.sin(ph) * 0.55 * gaitAmt;
    if (sitting) { l.hip.rotation.x = 1.5; l.knee.rotation.x = -1.5; } else { l.hip.rotation.x = sw; l.knee.rotation.x = -Math.max(0, Math.sin(ph - 1.9)) * 0.8 * gaitAmt; } });
  arms.forEach(function (ar) { if (held && ar.sd > 0) return; ar.g.rotation.set(0, 0, 0); ar.g.rotation.x = sitting ? 0.5 : -Math.sin(gait + (ar.sd > 0 ? Math.PI : 0)) * 0.4 * gaitAmt; });
}
function sitOn(res) {   // sit where you aimed on a chair, sofa or bed; moving stands you up again where you were
  var it = res.item, bb = new THREE.Box3().setFromObject(res.obj), mx = Math.min(0.3, (bb.max.x - bb.min.x) / 2 - 0.02), mz = Math.min(0.3, (bb.max.z - bb.min.z) / 2 - 0.02);
  var px = Math.max(bb.min.x + mx, Math.min(bb.max.x - mx, res.point.x)), pz = Math.max(bb.min.z + mz, Math.min(bb.max.z - mz, res.point.z));
  var seat = it.c === "sleep" ? 0.5 : /stool/i.test(it.n) ? 0.68 : 0.45, fc = res.obj.userData.face, ny = fc ? { N: 0, S: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 }[fc] : yaw + Math.PI;   // face the way the seat faces; a bed or curved sofa: away from it, towards where you stood
  if (bb.max.x - bb.min.x < 0.9 && bb.max.z - bb.min.z < 0.9) { px = (bb.min.x + bb.max.x) / 2; pz = (bb.min.z + bb.max.z) / 2; }   // a single chair: sit in its middle
  sitting = { back: [camera.position.x, camera.position.z], eye: seat + 0.7, yaw: ny }; camera.position.x = px; camera.position.z = pz; yaw = ny; pitch = 0; keys = {};
}
function standUp() { var p = freeSpot(sitting.back[0], sitting.back[1]); camera.position.x = p[0]; camera.position.z = p[1]; sitting = null; }
function canSit(res) { return !!(res && res.item && res.obj && res.dist <= REACH && (res.item.c === "seat" || res.item.c === "sleep")); }
function stepWalk(dt) {
  if (sitting) { var tu = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0); yaw += tu * dt * 1.9;
    if (keys.KeyW || keys.ArrowUp || keys.KeyS || keys.ArrowDown || keys.KeyA || keys.KeyD) standUp();
    else { camera.position.y = sitting.eye; camera.rotation.order = "YXZ"; camera.rotation.set(pitch, yaw, 0); poseAvatar(dt, 0); return; } }
  var moved = 0;
  var turn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0); yaw += turn * dt * 1.9;
  var f = ((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (f || s) {
    var sp = (keys.ShiftLeft || keys.ShiftRight ? 4.0 : 2.0) * dt / Math.hypot(f, s), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    var dx = (fx * f - fz * s) * sp, dz = (fz * f + fx * s) * sp, x = camera.position.x, z = camera.position.z;
    var ox = x, oz = z; if (free(x + dx, z)) x += dx; if (free(x, z + dz)) z += dz; camera.position.x = x; camera.position.z = z;
    moved = Math.hypot(x - ox, z - oz); strideLeft -= moved; if (strideLeft <= 0) { strideLeft = 0.68; footstep(); }
  }
  poseAvatar(dt, moved);
  camera.position.y = 1.6 + (CALM ? 0 : Math.sin(gait * 2) * 0.016 * gaitAmt); camera.rotation.order = "YXZ"; camera.rotation.set(pitch, yaw, 0);
}
var tmpV = new THREE.Vector3();
var doorState = {};   // doors opened or closed one by one, by tapping them
function stepDoors(dt) {
  var moved = false;
  built.forEach(function (b) { (b.group.userData.doors || []).forEach(function (p, di) {
    var d = p.userData.door, dk = b.room.id + ":" + di, target = (doorState[dk] != null ? doorState[dk] : (doorsOpen && !d.manual)) ? 1 : 0; d.key = dk;
    if (!d.seen && !walking) { d.seen = 1; if (target) d.t = 0.999; }   // a rebuilt door starts where it was left
    if (d.t !== target) { d.t = Math.max(0, Math.min(1, d.t + (target > d.t ? 1 : -1) * dt * 1.8)); var e = d.t * d.t * (3 - 2 * d.t); p.rotation.y = d.base + d.delta * e; if (d.apply) d.apply(e); moved = true; }
  }); });
  return moved;
}
function loop(t) {
  var dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
  if (walking) { stepWalk(dt); updateAim(t); dirty = true; if (t - walkUrlT > 800) { walkUrlT = t; var wk = [camera.position.x, camera.position.z, yaw, pitch].map(function (v) { return v.toFixed(2); }).join(","); if (wk !== walkUrl) { walkUrl = wk; syncUrl(); } } }
  if (stepDoors(dt)) dirty = true;
  if (stepProps(dt)) dirty = true;
  if (dirty) { dirty = false; updateHidden(); renderer.render(scene, camera); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
function startWalk() {
  walking = true; controls.enabled = false; applyWalls(); collect(); tip.hidden = true; aim.hidden = false; audio(); strideLeft = 0.3;
  var sx, sz, lx, lz;
  if (ALL) { var rc = ROOMS.filter(function (q) { return q.id === "reception"; })[0]; sx = rc.gx - X0 + 0.5; sz = rc.gy + 1.0; lx = sx + 3; lz = sz + 2.5; }
  else { sx = center.x; sz = center.z; lx = sx; lz = sz - 1; }
  var p = freeSpot(sx, sz); camera.position.set(p[0], 1.6, p[1]); yaw = Math.atan2(-(lx - p[0]), -(lz - p[1])); pitch = 0;
  camera.fov = 72; camera.near = 0.05; camera.updateProjectionMatrix(); toolbarState(); draw(); syncUrl();
}
function stopWalk() {
  walking = false; sitting = null; if (avatar) avatar.visible = false; controls.enabled = true; aim.hidden = true; info.hidden = true; if (document.pointerLockElement) document.exitPointerLock();
  camera.fov = 40; camera.near = 0.1; camera.rotation.order = "XYZ"; camera.updateProjectionMatrix(); applyWalls(); toolbarState(); setView("3d"); syncUrl();
}
window.addEventListener("keydown", function (e) { if (/SELECT|INPUT|TEXTAREA/.test(e.target.tagName)) return; keys[e.code] = true; if (walking && /^Arrow|Space/.test(e.code)) e.preventDefault(); if (walking && e.code === "Escape" && !document.pointerLockElement) stopWalk(); if (walking && !e.repeat && (e.code === "KeyE" || e.code === "Enter")) { var ap = aimPoint(); useAt(ap[0], ap[1]); }
  if (walking && !e.repeat && e.code === "KeyF") { if (!menu.hidden) closeMenu(); else { var ac = aimPoint(); changeAt(ac[0], ac[1]); } } });
window.addEventListener("keyup", function (e) { keys[e.code] = false; });
window.addEventListener("blur", function () { keys = {}; });
renderer.domElement.addEventListener("click", function () { if (walking && document.pointerLockElement === renderer.domElement) { if (wheelOn && !menu.hidden) { wheelClick(); return; } var ap = aimPoint(); useAt(ap[0], ap[1]); return; }
  if (walking && !document.pointerLockElement && renderer.domElement.requestPointerLock) { try { var q = renderer.domElement.requestPointerLock(); if (q && q.catch) q.catch(function () {}); } catch (e) {} } });
document.addEventListener("mousemove", function (e) {
  if (!walking) return; if (document.pointerLockElement !== renderer.domElement && !(e.buttons & 1)) return;
  if (wheelOn && !menu.hidden) { wheelMove(e); return; }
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
  if (it && it.c !== "rug") { tip.hidden = false; tip.innerHTML = "<b>" + esc(it.n) + "</b>" + (it.s ? "<span>" + esc(it.s + (/inch|Ø/.test(it.s) ? "" : " cm")) + "</span>" : "") + (it.k ? "<small>" + esc(it.k) + "</small>" : ""); tip.style.left = (e.clientX - b.left + 14) + "px"; tip.style.top = (e.clientY - b.top + 14) + "px"; }
  else tip.hidden = true;
});
renderer.domElement.addEventListener("pointerleave", function () { tip.hidden = true; });

// ---------- side panel ----------
var CAT = { sleep: "#8fb0de", store: "#c79d68", seat: "#7fbd9d", table: "#e0c05a", fix: "#aab6bb", decor: "#d79bb7" };
function pieces(opt) {
  return '<ul class="pieces">' + opt.items.filter(function (it) { return it.n && it.c !== "rug"; }).map(function (it) {
    return '<li><i style="background:' + CAT[it.c] + '"></i><span>' + esc(it.n) + (it.k ? "<small>" + esc(it.k) + "</small>" : "") + '</span><span class="sz">' + esc(it.s) + "</span></li>"; }).join("") + "</ul>";
}
var TOUCHY = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
var openSec = {};   // which fold-out sections the visitor has opened, kept across redraws
function fold(id, title, body) { return '<details data-sec="' + id + '"' + (openSec[id] ? " open" : "") + "><summary>" + title + "</summary>" + body + "</details>"; }
function panel() {
  var h = "", copy = '<button type="button" class="copy" id="copy-link">Copy link to this design</button>';
  if (ALL) {
    h += '<h1>Whole apartment</h1><p class="muted">Tap the arrows to change a room.</p>';
    ROOMS.forEach(function (r) {
      var n = r.options.length;
      h += '<div class="card"><div class="cardhead"><b>' + esc(r.short || r.name) + '</b><a href="' + r.id + '.html?layout=' + (sel[r.id] + 1) + altsOf(r).map(function (a) { return "&" + a.key + "=" + (sub[a.key] + 1); }).join("") + '">Open room</a></div>' +
        '<div class="step"><button type="button" data-room="' + r.id + '" data-d="-1" aria-label="Previous layout for ' + esc(r.short || r.name) + '">‹</button><div><span>' + esc(r.options[sel[r.id]].name) + "</span><small>" + (sel[r.id] + 1) + " of " + n + '</small></div><button type="button" data-room="' + r.id + '" data-d="1" aria-label="Next layout for ' + esc(r.short || r.name) + '">›</button></div></div>';
    });
    var nh = 0; ROOMS.forEach(function (r) { nh += hidden[r.id].length; });
    h += '<p class="tapnote">' + (TOUCHY ? "Tap" : "Click") + " any piece in the 3D view to change or remove it, or a wall or the floor to change its colour and pattern.</p>";
    if (nh) h += '<button type="button" class="copy" id="restore">Put back ' + nh + " removed piece" + (nh > 1 ? "s" : "") + "</button>";
    h += copy;
  } else {
    var r = built[0].room, o = r.options[sel[r.id]], al = altsOf(r);
    h += "<h1>" + esc(r.name) + '</h1><p class="dims">' + r.W.toFixed(2) + " × " + r.D.toFixed(2) + " m · " + (r.W * r.D).toFixed(1) + " m²</p>";
    h += '<h2>Layout</h2><div class="chips one" role="group" aria-label="Layout">' + r.options.map(function (q, i) { return '<button type="button" class="chip" data-i="' + i + '" aria-pressed="' + (i === sel[r.id]) + '">' + esc(q.name) + "</button>"; }).join("") + "</div>";
    o = Object.assign({}, o, { items: effective(r) });
    clashes(r).forEach(function (t) { h += '<p class="tapnote warnnote">' + esc(t) + "</p>"; });
    h += '<h2>Wall colour</h2><div class="swrow" role="group" aria-label="Wall colour">' + swatches(r.id).join("") + '</div><p class="muted swname">' + WALLS[wallc[r.id]][0] + "</p>";
    if (r.id in TILEROOMS) h += '<h2>Wall tiles</h2><div class="chips one" role="group" aria-label="Wall tiles">' + TILES.map(function (t, i) { return '<button type="button" class="chip" data-tile="' + i + '" data-room="' + r.id + '" aria-pressed="' + (i === tilec[r.id]) + '">' + esc(t[0]) + "</button>"; }).join("") + "</div>";
    h += '<p class="tapnote">' + (TOUCHY ? "Tap" : "Click") + " any piece in the 3D view to change or remove it, or a wall or the floor to change its colour and pattern. " + (TOUCHY ? "Tap a door, the bathroom window or the curtain to open it; press and hold the curtain" : "Click a door, the bathroom window or the curtain to open it; right-click or hold the curtain") + " to change how it opens.</p>";
    if (hidden[r.id].length) h += '<button type="button" class="copy" id="restore">Put back ' + hidden[r.id].length + " removed piece" + (hidden[r.id].length > 1 ? "s" : "") + "</button>";
    h += copy;
    h += fold("about", "About this layout", '<p class="idea">' + esc(o.idea) + "</p>" + al.map(function (a) { return '<p class="muted"><b>' + esc(a.def.title) + ":</b> " + esc(a.cur.idea) + "</p>"; }).join("") + '<ul class="notes">' + o.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>");
    h += fold("pieces", "Furniture and sizes (cm)", pieces(o));
    h += fold("room", "About the room", '<p class="muted">' + esc(r.fixed) + "</p>");
  }
  $("panel").innerHTML = h;
}
$("panel").addEventListener("toggle", function (e) { var d = e.target; if (d.tagName === "DETAILS") openSec[d.getAttribute("data-sec")] = d.open; }, true);
$("panel").addEventListener("click", function (e) {
  var c = e.target.closest("#copy-link");
  if (c) { var done = function () { c.textContent = "Link copied"; setTimeout(function () { c.textContent = "Copy link to this design"; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).then(done, function () { window.prompt("Copy this link", location.href); }); else window.prompt("Copy this link", location.href);
    return; }
  if (e.target.closest("#restore")) { ROOMS.forEach(function (r) { if (ALL || r.id === page) hidden[r.id] = []; }); save(); syncUrl(); build(); panel(); closeMenu(); return; }
  var tb = e.target.closest("[data-tile]"); if (tb) { closeMenu(); setTile(tb.getAttribute("data-room"), +tb.getAttribute("data-tile")); var tf = $("panel").querySelector('[data-tile="' + tb.getAttribute("data-tile") + '"]'); if (tf) tf.focus({ preventScroll: true }); return; }
  var w = e.target.closest(".sw"); if (w) { closeMenu(); setWall(w.getAttribute("data-room"), +w.getAttribute("data-wc")); var wf = $("panel").querySelector('.sw[data-wc="' + w.getAttribute("data-wc") + '"]'); if (wf) wf.focus({ preventScroll: true }); return; }
  var b = e.target.closest(".chip, .step button"); if (!b) return; var again; closeMenu();
  if (b.hasAttribute("data-d")) { var id = b.getAttribute("data-room"), n = ROOMS.filter(function (q) { return q.id === id; })[0].options.length; sel[id] = (sel[id] + +b.getAttribute("data-d") + n) % n; hidden[id] = []; tint[id] = {}; again = '.step button[data-room="' + id + '"][data-d="' + b.getAttribute("data-d") + '"]'; }
  else if (b.hasAttribute("data-key")) { sub[b.getAttribute("data-key")] = +b.getAttribute("data-sub"); again = '.chip[data-key="' + b.getAttribute("data-key") + '"][data-sub="' + b.getAttribute("data-sub") + '"]'; }
  else { if (sel[page] !== +b.getAttribute("data-i")) { hidden[page] = []; tint[page] = {}; } sel[page] = +b.getAttribute("data-i"); again = '.chip[data-i="' + b.getAttribute("data-i") + '"]'; }
  save(); syncUrl(); build(); panel(); var f = $("panel").querySelector(again); if (f) f.focus({ preventScroll: true });
});

// ---------- tap a piece: its options, remove; tap a door: open or close ----------
var menu = document.createElement("div"); menu.id = "menu"; menu.hidden = true; menu.setAttribute("role", "dialog"); menu.setAttribute("aria-label", "Piece options"); document.querySelector(".stage").appendChild(menu);
var menuCtx = null;
function pickAt(x, y) {
  var b = renderer.domElement.getBoundingClientRect(); mouse.set((x - b.left) / b.width * 2 - 1, -(y - b.top) / b.height * 2 + 1); updateHidden(); camera.updateMatrixWorld(); world.updateMatrixWorld(true); ray.setFromCamera(mouse, camera);
  var hits = ray.intersectObjects(world.children, true), first = null;
  for (var i = 0; i < hits.length; i++) { var o = hits[i].object, vis = true, p, res = { item: null, door: null, room: null, dist: hits[i].distance, prop: hits[i].object.userData.prop ? hits[i].object : null, point: hits[i].point.clone(), obj: null };
    for (p = o; p; p = p.parent) if (!p.visible) vis = false; if (!vis) continue;
    for (p = o; p; p = p.parent) { if (!res.item && !res.door && p.userData) { if (p.userData.door) res.door = p.userData.door; else if (p.userData.item) res.item = p.userData.item; else if (p.userData.wall) res.wall = true; else if (p.userData.floor) res.floor = true; }
      if (!res.owner && p.userData && p.userData.item) { res.owner = p.userData.item; res.obj = p; }   // the piece a door or drawer belongs to
      built.forEach(function (q) { if (q.group === p) res.room = q.room; }); }
    if (res.door && first) return res;   // a window or door seen through clear glass (the shower screen) wins over the glass
    if (!first && res.item && o.material && o.material.transparent && o.material.opacity < 0.5) { first = res; continue; }
    return first || res; }
  return first;
}
function closeMenu() { menu.hidden = true; menuCtx = null; wheelOn = false; }
function ring(title, size, btn, back) {   // lay the buttons out in a circle around the tapped point
  var n = btn.length, R = n <= 1 ? 0 : n === 2 ? 62 : n <= 4 ? 84 : n <= 6 ? 100 : 118, st = document.querySelector(".stage").getBoundingClientRect();
  var cx = Math.max(R + 46, Math.min(menuCtx.x, st.width - R - 46)), cy = Math.max(R + 128, Math.min(menuCtx.y, st.height - R - 46));
  if (n === 1) cy = Math.max(190, Math.min(menuCtx.y, st.height - 34));
  var h = '<div class="cap" style="bottom:' + (n === 1 ? 112 : R + 50) + 'px"><b>' + esc(title) + "</b>" + (size ? "<span>" + esc(size) + "</span>" : "") + "</div>";
  h += '<button type="button" class="hub" data-act="' + (back ? "back" : "close") + '" aria-label="' + (back ? "Back" : "Close") + '">' + (back ? "‹" : "×") + "</button>";
  btn.forEach(function (b, i) { var a = -Math.PI / 2 + i * 2 * Math.PI / Math.max(n, 1), x = n === 1 ? 0 : Math.cos(a) * R, y = n === 1 ? -62 : Math.sin(a) * R;
    h += b.replace('class="rb', 'style="left:' + x.toFixed(0) + "px;top:" + y.toFixed(0) + "px;animation-delay:" + (i * 25) + 'ms" class="rb'); });
  menu.innerHTML = h; menu.style.left = cx + "px"; menu.style.top = cy + "px";
}
var CURTAIN = ["From the centre", "From the left", "From the right"];
function curtainOpen(k) { return doorState[k] != null ? doorState[k] : doorsOpen; }
function drawCurtainMenu() {
  var k = menuCtx.curtain, m = sub.curtain || 0;
  var btn = [].concat(CURTAIN.map(function (t, i) { return '<button type="button" class="rb" data-cm="' + i + '" aria-pressed="' + (i === m) + '">' + t + "</button>"; }));
  ring("Curtain opens", "", btn, false);
}
function drawMenu() {
  if (menuCtx && menuCtx.curtain) { drawCurtainMenu(); return; }
  if (menuCtx && menuCtx.floor) { var fid = menuCtx.floor;   // floor: first Colour / Pattern, then that group's choices
    if (!menuCtx.level) ring("Floor", "", ['<button type="button" class="rb" data-wl="colour"><b>Colour</b><small>' + esc(FCOLS[floorc[fid]][0]) + '</small></button>', '<button type="button" class="rb" data-wl="pattern"><b>Pattern</b><small>' + esc(FPATS[floorp[fid]][0]) + "</small></button>"], false);
    else if (menuCtx.level === "pattern") ring("Floor pattern", "", FPATS.map(function (t, i) { return '<button type="button" class="rb" data-fp="' + i + '" aria-pressed="' + (i === floorp[fid]) + '">' + esc(t[0]) + "</button>"; }), true);
    else ring("Floor colour", FCOLS[floorc[fid]][0], FCOLS.map(function (w, i) { return '<button type="button" class="rb sw" data-fc="' + i + '" aria-label="' + w[0] + '" title="' + w[0] + '" aria-pressed="' + (i === floorc[fid]) + '"><i style="background:' + w[1] + '"></i></button>'; }), true);
    return; }
  if (menuCtx && menuCtx.wall) { var wid = menuCtx.wall, tiled = wid in TILEROOMS;   // tiled rooms: first Colour / Tiles, then that group's choices
    if (tiled && !menuCtx.level) ring("Wall", "", ['<button type="button" class="rb" data-wl="colour"><b>Colour</b><small>' + esc(WALLS[wallc[wid]][0]) + '</small></button>', '<button type="button" class="rb" data-wl="tiles"><b>Tiles</b><small>' + esc(TILES[tilec[wid]][0]) + "</small></button>"], false);
    else if (tiled && menuCtx.level === "tiles") ring("Wall tiles", "", TILES.map(function (t, i) { return '<button type="button" class="rb" data-wt="' + i + '" aria-pressed="' + (i === tilec[wid]) + '">' + esc(t[0]) + "</button>"; }), true);
    else ring("Wall colour", WALLS[wallc[wid]][0], swatches(wid).map(function (b) { return b.replace('class="sw"', 'class="rb sw"'); }), tiled);
    return; }   // a ring of round buttons around the tapped point: first the groups, then one group's choices
  if (!menuCtx) return; var r = menuCtx.room, list = effective(r), it = null; list.forEach(function (q) { if (q._id === menuCtx.id) it = q; });
  var zone = it ? it._zone : menuCtx.zone, groups = zone ? altsOf(r).filter(function (a) { return a.def.zone === zone; }) : [], btn = [], lvl = null;
  groups.forEach(function (a) { if (a.key === menuCtx.level) lvl = a; });
  if (it && menuCtx.level === "__tint") { var cur = (tint[r.id] || {})[it._id] || 0;
    ring(it.n, "Colour: " + TINTS[cur][0], TINTS.map(function (t, i) { return '<button type="button" class="rb sw" data-tc="' + i + '" aria-label="' + t[0] + '" title="' + t[0] + '" aria-pressed="' + (i === cur) + '"><i style="background:' + (t[1] || "linear-gradient(135deg,#fff 44%,#c0564b 44%,#c0564b 56%,#fff 56%)") + '"></i></button>'; }), true); return; }
  if (lvl) lvl.def.list.forEach(function (q, i) { btn.push('<button type="button" class="rb" data-key="' + lvl.key + '" data-sub="' + i + '" aria-pressed="' + (i === sub[lvl.key]) + '"' + (i !== sub[lvl.key] && clashOf(r, lvl.key, i) ? ' data-blocked="1"' : "") + '>' + esc(q.short || q.name) + "</button>"); });
  else {
    groups.forEach(function (a) { btn.push('<button type="button" class="rb" data-grp="' + a.key + '"><b>' + esc(a.def.title) + "</b><small>" + esc(a.cur.short || a.cur.name) + "</small></button>"); });
    if (it) { var tc = (tint[r.id] || {})[it._id] || 0; btn.push('<button type="button" class="rb" data-act="tint"><b>Colour</b><small>' + esc(TINTS[tc][0]) + "</small></button>"); }
    if (it) btn.push('<button type="button" class="rb danger" data-act="remove">Remove</button>');
  }
  var title = lvl ? lvl.def.title : (it ? it.n : menuCtx.title), size = (!lvl && it && it.s) ? it.s + (/inch|Ø/.test(it.s) ? "" : " cm") : "";
  ring(title, size, btn, !!lvl); menuCtx.zone = zone; if (it) menuCtx.title = it.n;
}
function openMenu(res, x, y) {
  var st = document.querySelector(".stage").getBoundingClientRect();
  menuCtx = { room: res.room, id: res.item._id, zone: res.item._zone, title: res.item.n, level: null, x: x - st.left, y: y - st.top }; menu.hidden = false; tip.hidden = true; drawMenu();
}
function tapAt(x, y, held) {   // held: a long press or a right-click
  built.forEach(function (b) { (b.group.userData.doors || []).forEach(function (p, di) { p.userData.door.key = b.room.id + ":" + di; }); });   // doors are named here too, in case no frame has run since the last rebuild
  var res = pickAt(x, y);
  if (held && res && res.door && res.door.curtain && res.door.key) { var st = document.querySelector(".stage").getBoundingClientRect(); menuCtx = { curtain: res.door.key, x: x - st.left, y: y - st.top }; menu.hidden = false; tip.hidden = true; drawMenu(); return; }
  if (res && res.door) { var k = res.door.key; if (k) { doorState[k] = !(doorState[k] != null ? doorState[k] : (doorsOpen && !res.door.manual)); draw(); } closeMenu(); return; }
  if (res && res.item && res.room) openMenu(res, x, y);
  else if (res && res.floor && res.room && menu.hidden) { var sf = document.querySelector(".stage").getBoundingClientRect(); menuCtx = { floor: res.room.id, x: x - sf.left, y: y - sf.top }; menu.hidden = false; tip.hidden = true; drawMenu(); }
  else if (res && res.wall && res.room && menu.hidden) { var sw = document.querySelector(".stage").getBoundingClientRect(); menuCtx = { wall: res.room.id, x: x - sw.left, y: y - sw.top }; menu.hidden = false; tip.hidden = true; drawMenu(); }
  else closeMenu();
}
var down = null, holdT = 0, heldAt = 0;
function endHold() { clearTimeout(holdT); holdT = 0; }
renderer.domElement.addEventListener("pointerdown", function (e) {
  endHold(); down = (walking || e.button > 0) ? null : { x: e.clientX, y: e.clientY, t: performance.now() };
  if (down) holdT = setTimeout(function () { if (!down) return; var d = down; down = null; heldAt = performance.now(); tapAt(d.x, d.y, true); }, 550);   // long press
});
renderer.domElement.addEventListener("pointermove", function (e) { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 8) { down = null; endHold(); } });
renderer.domElement.addEventListener("pointerup", function (e) { endHold(); var d = down; down = null; if (!d || walking) return; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) tapAt(e.clientX, e.clientY, false); });
renderer.domElement.addEventListener("pointercancel", function () { down = null; endHold(); });
renderer.domElement.addEventListener("contextmenu", function (e) {
  if (walking) return; if (performance.now() - heldAt < 1200) { e.preventDefault(); return; }   // a touch long press already handled it
  var res = pickAt(e.clientX, e.clientY); if (res && (res.door || (res.item && res.room))) { e.preventDefault(); down = null; endHold(); tapAt(e.clientX, e.clientY, true); } });
document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) closeMenu(); });
menu.addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b || !menuCtx) return; var r = menuCtx.room, act = b.getAttribute("data-act");
  if (act === "close") { closeMenu(); return; }
  if (menuCtx.floor) { var kf = menuCtx;
    if (act === "back") menuCtx.level = null; else if (b.hasAttribute("data-wl")) menuCtx.level = b.getAttribute("data-wl");
    else if (b.hasAttribute("data-fp")) setFloor(kf.floor, +b.getAttribute("data-fp"), null); else if (b.hasAttribute("data-fc")) setFloor(kf.floor, null, +b.getAttribute("data-fc"));
    menuCtx = kf; menu.hidden = false; drawMenu(); return; }
  if (menuCtx.wall) { var keep = menuCtx;
    if (act === "back") menuCtx.level = null; else if (b.hasAttribute("data-wl")) menuCtx.level = b.getAttribute("data-wl");
    else if (b.hasAttribute("data-wc")) setWall(keep.wall, +b.getAttribute("data-wc")); else if (b.hasAttribute("data-wt")) setTile(keep.wall, +b.getAttribute("data-wt"));
    menuCtx = keep; menu.hidden = false; drawMenu(); return; }
  if (menuCtx.curtain) {
    if (act === "toggle") { doorState[menuCtx.curtain] = !curtainOpen(menuCtx.curtain); draw(); }
    else if (b.hasAttribute("data-cm")) { sub.curtain = +b.getAttribute("data-cm"); SK.curtainMode = sub.curtain; save(); syncUrl(); build(); }
    drawMenu(); return; }
  if (act === "back") { menuCtx.level = null; drawMenu(); return; }
  if (b.hasAttribute("data-grp")) { menuCtx.level = b.getAttribute("data-grp"); drawMenu(); return; }
  if (act === "tint") { menuCtx.level = "__tint"; drawMenu(); wheelSync(); return; }
  if (b.hasAttribute("data-tc")) { tint[r.id] = tint[r.id] || {}; var tv = +b.getAttribute("data-tc"); if (tv) tint[r.id][menuCtx.id] = tv; else delete tint[r.id][menuCtx.id]; save(); syncUrl(); build(); panel(); drawMenu(); wheelSync(); return; }
  if (act === "remove") { if (hidden[r.id].indexOf(menuCtx.id) < 0) hidden[r.id].push(menuCtx.id); save(); syncUrl(); build(); panel(); closeMenu(); return; }
  if (b.hasAttribute("data-key")) { var k = b.getAttribute("data-key"), why = +b.getAttribute("data-sub") !== sub[k] && clashOf(r, k, +b.getAttribute("data-sub"));
    if (why) { var cap = menu.querySelector(".cap"); cap.className = "cap warn"; cap.innerHTML = "<b>Doesn't fit there</b><span>It would hit " + esc(why) + ". Move that first.</span>"; return; }
    sub[k] = +b.getAttribute("data-sub"); hidden[r.id] = hidden[r.id].filter(function (v) { return v.replace(/\d+$/, "") !== k; });
    save(); syncUrl(); build(); panel(); menu.querySelectorAll(".rb[data-key]").forEach(function (q) { q.setAttribute("aria-pressed", String(+q.getAttribute("data-sub") === sub[k])); }); }
});

// ---------- toolbar ----------
$("btn-3d").addEventListener("click", function () { if (walking) stopWalk(); else setView("3d"); });
$("btn-top").addEventListener("click", function () { if (walking) stopWalk(); setView("top"); });
var tb = document.querySelector(".toolbar"), bWalk = document.createElement("button"), bDoor = document.createElement("button"), hint = document.querySelector(".hint");
bWalk.type = bDoor.type = "button"; bWalk.id = "btn-walk"; bDoor.id = "btn-doors"; tb.appendChild(bDoor); tb.appendChild(bWalk);
var HINT0 = (window.matchMedia && matchMedia("(pointer: coarse)").matches) ? "Drag to rotate \u00B7 two fingers to move \u00B7 pinch to zoom" : hint.textContent; hint.textContent = HINT0;
function toolbarState() {
  bWalk.textContent = walking ? "Leave walk mode" : "Walk inside"; bWalk.setAttribute("aria-pressed", String(walking));
  bDoor.textContent = doorsOpen ? "Doors: open" : "Doors: closed"; bDoor.hidden = walking; $("btn-walls").hidden = walking;
  pad.hidden = !walking; if (typeof bSnd !== "undefined") { bSnd.hidden = !walking; bSnd.textContent = soundOn ? "Steps sound: on" : "Steps sound: off"; bSnd.setAttribute("aria-pressed", String(soundOn)); }
  hint.textContent = walking && TOUCH ? "Drag to look \u00B7 buttons to walk \u00B7 aim the dot: \u25CF opens, \u270E changes the piece" : walking ? "Click the view to look with the mouse · W A S D to walk · aim the dot: click or E opens, F changes the piece · Esc frees the mouse" : HINT0;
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
var bUse = document.createElement("button"); bUse.type = "button"; bUse.className = "use"; bUse.textContent = "\u25CF"; bUse.setAttribute("aria-label", "Use what the crosshair points at");
bUse.addEventListener("click", function () { var ap = aimPoint(); useAt(ap[0], ap[1]); }); pad.appendChild(bUse);
var bChg = document.createElement("button"); bChg.type = "button"; bChg.className = "chg"; bChg.textContent = "\u270E"; bChg.setAttribute("aria-label", "Change the piece the crosshair points at");
bChg.addEventListener("click", function () { if (!menu.hidden) closeMenu(); else { var ap = aimPoint(); changeAt(ap[0], ap[1]); } }); pad.appendChild(bChg);
document.querySelector(".stage").appendChild(pad);
var bSnd = document.createElement("button"); bSnd.type = "button"; bSnd.className = bWalk.className; bSnd.hidden = true; bWalk.parentNode.insertBefore(bSnd, bWalk.nextSibling);
bSnd.addEventListener("click", function () { soundOn = !soundOn; try { localStorage.setItem("walkSound", soundOn ? "1" : "0"); } catch (e) {} if (soundOn) { audio(); footstep(); } toolbarState(); bSnd.blur(); });
var look = null, cv = renderer.domElement;
cv.addEventListener("pointerdown", function (e) { if (!walking || e.pointerType === "mouse") return; look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
cv.addEventListener("pointermove", function (e) {
  if (!walking || !look || e.pointerId !== look.id) return; var dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY;
  yaw += dx * 0.005; pitch = Math.max(-1.3, Math.min(1.3, pitch + dy * 0.005));
});
function endLook(e) { if (look && e.pointerId === look.id) look = null; }
cv.addEventListener("pointerup", endLook); cv.addEventListener("pointercancel", endLook);
var TOUCH = (window.matchMedia && matchMedia("(pointer: coarse)").matches);
bDoor.addEventListener("click", function () { doorState = {}; doorsOpen = !doorsOpen; toolbarState(); });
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
try { var qw = (walk0 || "").split(",").map(Number); if (qw.length === 4 && qw.every(isFinite)) { startWalk(); var fw = freeSpot(qw[0], qw[1]); camera.position.x = fw[0]; camera.position.z = fw[1]; yaw = qw[2]; pitch = Math.max(-1.3, Math.min(1.3, qw[3])); syncUrl(); } } catch (e) {}
var wm = /walkat([-\d.,]+)/.exec(location.hash); if (wm) { var w4 = wm[1].split(",").map(Number); startWalk(); camera.position.x = w4[0]; camera.position.z = w4[1]; yaw = w4[2] || 0; pitch = w4[3] || 0;   // for testing: #walkatX,Z,yaw,pitch and ;use to press the crosshair
  if (/use/.test(location.hash)) setTimeout(function () { stepWalk(0); camera.updateMatrixWorld(true); var ap = aimPoint(); useAt(ap[0], ap[1]); }, 400);
  if (/thr(?!2)/.test(location.hash)) setTimeout(function () { var ap = aimPoint(); useAt(ap[0], ap[1]); }, 1500);
  if (/nopad/.test(location.hash)) { var np = document.querySelector('.dpad'); if (np) np.style.display = 'none'; }
  if (/grab/.test(location.hash)) setTimeout(function () { stepWalk(0); camera.updateMatrixWorld(true); var ap = aimPoint(); useAt(ap[0], ap[1]); }, 2300);
  if (/thr2/.test(location.hash)) setTimeout(function () { yaw += Math.PI; stepWalk(0); camera.updateMatrixWorld(true); var ap = aimPoint(); useAt(ap[0], ap[1]); for (var si = 0; si < 900 && flying.length; si++) stepProps(0.016); }, 3600);
  if (/chg/.test(location.hash)) setTimeout(function () { var ap = aimPoint(); changeAt(ap[0], ap[1]); }, 400); 
  var wh = /wheel([-\d.]+),([-\d.]+)/.exec(location.hash); if (wh) setTimeout(function () { wheelMove({ movementX: +wh[1] / 0.9, movementY: +wh[2] / 0.9 }); if (/wclick/.test(location.hash)) { wheelClick(); if (/wclick2/.test(location.hash)) { wheelMove({ movementX: +wh[1] / 0.9, movementY: +wh[2] / 0.9 }); } } }, 900);
  if (/rmv/.test(location.hash)) setTimeout(function () { var rb = menu.querySelector('[data-act="remove"]'); if (rb) rb.click(); }, 900); }
var cm = /cam([-\d.,]+)/.exec(location.hash); if (cm) { var cv6 = cm[1].split(",").map(Number); camera.position.set(cv6[0], cv6[1], cv6[2]); controls.target.set(cv6[3], cv6[4], cv6[5]); controls.update(); hideNear = false; draw(); }   // for testing: #cam3,2,2,0,1,2
var tm = /tap([\d.]+),([\d.]+)/.exec(location.hash); if (tm) setTimeout(function () { var b = renderer.domElement.getBoundingClientRect(); tapAt(b.left + b.width * +tm[1], b.top + b.height * +tm[2], /hold/.test(location.hash)); var gm = /grp=(\w+)/.exec(location.hash); if (gm && menuCtx) { menuCtx.level = gm[1]; drawMenu(); } }, 2500);   // for testing: #tap0.3,0.6
if (/doors/.test(location.hash)) { doorsOpen = true; toolbarState(); }
window.__ready = true;
})();
