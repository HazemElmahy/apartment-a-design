/* Builds a furnished 3D room from the layout data in rooms.js. Plan coordinates: x east, y south, z up (metres). three.js: X = x, Y = z, Z = y. */
(function () {
"use strict";
var H = 2.8, T = 0.15, OPP = { N: "S", S: "N", E: "W", W: "E" };
var SK = window.SK = { H: H, T: T, models: {} };
SK.clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);   // walls are cut above this height
var cache = {}, G = null, rng = Math.random;

function col(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
function mat(hex, rough, metal) {
  var k = hex + "|" + rough + "|" + metal;
  if (!cache[k]) cache[k] = new THREE.MeshStandardMaterial({ color: col(hex), roughness: rough === undefined ? 0.6 : rough, metalness: metal || 0 });
  return cache[k];
}
function special(key, make) { if (!cache[key]) cache[key] = make(); return cache[key]; }
var WALL = function () { return special("wall", function () { return new THREE.MeshStandardMaterial({ color: col("#f1ede4"), roughness: 0.9, clippingPlanes: [SK.clip], side: THREE.DoubleSide }); }); };
var COLM = function () { return special("colm", function () { return new THREE.MeshStandardMaterial({ color: col("#d9d3c6"), roughness: 0.9, clippingPlanes: [SK.clip], side: THREE.DoubleSide }); }); };
var WGLASS = function () { return special("wglass", function () { return new THREE.MeshStandardMaterial({ color: col("#bfe3f2"), roughness: 0.05, transparent: true, opacity: 0.35, clippingPlanes: [SK.clip] }); }); };
var GLASS = function () { return special("glass", function () { return new THREE.MeshStandardMaterial({ color: col("#dff1f7"), roughness: 0.05, transparent: true, opacity: 0.3 }); }); };
var MIRROR = function () { return mat("#eef3f5", 0.03, 1); };
var WOOD = function () { return mat("#b48a5a", 0.5); }, WOOD_D = function () { return mat("#6f4e33", 0.5); }, WHITE = function () { return mat("#f4f4f1", 0.4); };
var STEEL = function () { return mat("#b9bec2", 0.3, 0.9); }, DARK = function () { return mat("#1b1d20", 0.25); };
var FABRIC = function () { return mat("#7d8f86", 0.95); }, FABRIC2 = function () { return mat("#c9b9a0", 0.95); };
var BOOKS = ["#8c3b32", "#2f5d7c", "#d2a24c", "#3f6b4f", "#ece5d5", "#5b4a6e", "#c7683b", "#27333b"];

function seeded(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function uni(a, b) { return a + (b - a) * rng(); }
function pick(arr) { return arr[Math.floor(rng() * arr.length)]; }

function add(mesh, noShadow) { mesh.castShadow = !noShadow; mesh.receiveShadow = true; G.add(mesh); return mesh; }
function box(x0, y0, x1, y1, z0, z1, m, bevel) {
  var w = Math.abs(x1 - x0), d = Math.abs(y1 - y0), h = Math.abs(z1 - z0), g;
  if (bevel && THREE.RoundedBoxGeometry) g = new THREE.RoundedBoxGeometry(w, h, d, bevel > 0.055 ? 6 : 3, Math.max(0.002, Math.min(bevel, Math.min(w, h, d) / 2 - 0.002)));
  else g = new THREE.BoxGeometry(w, h, d);
  var me = new THREE.Mesh(g, m); me.position.set((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2); return add(me);
}
function rbox(r, z0, z1, m, bevel) { return box(r[0], r[1], r[2], r[3], z0, z1, m, bevel); }
function cyl(cx, cy, rx, ry, z0, z1, m) {
  var me = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, z1 - z0, 36), m); me.scale.set(rx, 1, ry); me.position.set(cx, (z0 + z1) / 2, cy); return add(me);
}
function disc(r, f, zc, rad, m) {   // round door on the front face of an appliance
  var g = new THREE.CylinderGeometry(rad, rad, 0.02, 36), me = new THREE.Mesh(g, m), cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
  if (f === "W" || f === "E") { me.rotation.z = Math.PI / 2; me.position.set(f === "W" ? r[0] - 0.01 : r[2] + 0.01, zc, cy); }
  else { me.rotation.x = Math.PI / 2; me.position.set(cx, zc, f === "N" ? r[1] - 0.01 : r[3] + 0.01); }
  return add(me);
}
function sphere(cx, cy, z, rad, m) { var me = new THREE.Mesh(new THREE.SphereGeometry(rad, 16, 12), m); me.position.set(cx, z, cy); return add(me); }
function obox(ax, ay, bx, by, th, z0, z1, m) {   // wall piece from a to b in plan, thickness th on the outer (south) side
  var dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), me = new THREE.Mesh(new THREE.BoxGeometry(L + 0.01, z1 - z0, th), m);
  var nx = -dy / L, ny = dx / L; if (ny < 0) { nx = -nx; ny = -ny; }
  me.position.set((ax + bx) / 2 + nx * th / 2, (z0 + z1) / 2, (ay + by) / 2 + ny * th / 2); me.rotation.y = -Math.atan2(dy, dx); return add(me);
}

function sideRect(r, s, th) { return { N: [r[0], r[1], r[2], r[1] + th], S: [r[0], r[3] - th, r[2], r[3]], W: [r[0], r[1], r[0] + th, r[3]], E: [r[2] - th, r[1], r[2], r[3]] }[s]; }
function shrink(r, s, th) { return { N: [r[0], r[1] + th, r[2], r[3]], S: [r[0], r[1], r[2], r[3] - th], W: [r[0] + th, r[1], r[2], r[3]], E: [r[0], r[1], r[2] - th, r[3]] }[s]; }
function inset(r, d) { return [r[0] + d, r[1] + d, r[2] - d, r[3] - d]; }
function longx(r) { return (r[2] - r[0]) >= (r[3] - r[1]); }
function sidesOf(f) { return (f === "N" || f === "S") ? ["W", "E"] : ["N", "S"]; }
function push(r, f, e) { var v = { N: [0, -e, 0, -e], S: [0, e, 0, e], W: [-e, 0, -e, 0], E: [e, 0, e, 0] }[f]; return [r[0] + v[0], r[1] + v[1], r[2] + v[2], r[3] + v[3]]; }

function books(r, z, fill) {
  var lx = longx(r), L = lx ? r[2] - r[0] : r[3] - r[1], p = 0.03;
  while (p < L * fill) {
    var w = uni(0.03, 0.06), h = uni(0.19, 0.27), m = mat(pick(BOOKS), 0.7);
    if (rng() < 0.12) { p += uni(0.05, 0.15); continue; }
    if (lx) box(r[0] + p, r[1] + 0.03, r[0] + p + w, r[3] - 0.03, z, z + h, m); else box(r[0] + 0.03, r[1] + p, r[2] - 0.03, r[1] + p + w, z, z + h, m);
    p += w + 0.004;
  }
}
function seams(r, f, z0, z1, n, m) {
  for (var i = 1; i < n; i++) {
    if (f === "N" || f === "S") { var x = r[0] + (r[2] - r[0]) * i / n, y = f === "N" ? r[1] : r[3]; box(x - 0.004, y - 0.004, x + 0.004, y + 0.004, z0, z1, m); }
    else { var yy = r[1] + (r[3] - r[1]) * i / n, xx = f === "W" ? r[0] : r[2]; box(xx - 0.004, yy - 0.004, xx + 0.004, yy + 0.004, z0, z1, m); }
  }
}

function Room(r, opt) {
  this.r = r; this.opt = opt; this.W = r.W; this.D = r.D; this.prev = null; this.prevname = "";
  this.tables = opt.items.filter(function (it) { return it.c === "table"; }).map(function (it) { return [it.x + it.w / 2, it.y + it.d / 2]; });
}
var P = Room.prototype;
P.rect = function (it) { return [it.x, it.y, it.x + it.w, it.y + it.d]; };
P.touching = function (it) { var r = this.rect(it), t = []; if (r[1] < 0.12) t.push("N"); if (this.D - r[3] < 0.12) t.push("S"); if (r[0] < 0.12) t.push("W"); if (this.W - r[2] < 0.12) t.push("E"); return t; };
P.toward = function (it, tx, ty) {
  var r = this.rect(it), dx = tx - (r[0] + r[2]) / 2, dy = ty - (r[1] + r[3]) / 2, w = r[2] - r[0], d = r[3] - r[1];
  var horiz = Math.abs(w - d) > 0.12 ? d > w : Math.abs(dx) > Math.abs(dy);
  return horiz ? (dx > 0 ? "E" : "W") : (dy > 0 ? "S" : "N");
};
P.front = function (it) {
  var t = this.touching(it), r = this.rect(it), w = r[2] - r[0], d = r[3] - r[1];
  var cand = t.filter(function (x) { return Math.abs(w - d) < 0.12 || ((x === "N" || x === "S") === (w > d)); }).map(function (x) { return OPP[x]; });
  var f = this.toward(it, this.W / 2, this.D / 2);
  return (cand.indexOf(f) >= 0 || !cand.length) ? f : cand[0];
};
P.seatFace = function (it) {
  var r = this.rect(it), cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, best = null, bd = 1e9;
  this.tables.forEach(function (p) { var q = (p[0] - cx) * (p[0] - cx) + (p[1] - cy) * (p[1] - cy); if (q < bd) { bd = q; best = p; } });
  if (!best || bd > 2.2 * 2.2) return this.front(it);
  return this.toward(it, best[0], best[1]);
};

P.bed = function (it) {
  var r = this.rect(it), head = longx(r) ? (r[0] <= this.W - r[2] ? "W" : "E") : (r[1] <= this.D - r[3] ? "N" : "S");
  rbox(sideRect(r, head, 0.07), 0, 1.15, FABRIC2(), 0.02);
  var body = shrink(r, head, 0.07), L = longx(r) ? r[2] - r[0] : r[3] - r[1];
  rbox(body, 0.06, 0.3, WOOD_D()); rbox(inset(body, 0.02), 0.3, 0.52, WHITE(), 0.04);
  rbox(shrink(body, head, L * 0.3), 0.31, 0.57, mat(pick(["#6f8fb5", "#8a9a7b", "#b98f7a"]), 0.95), 0.04);
  var pz = sideRect(inset(body, 0.08), head, 0.42), wid = longx(r) ? it.d : it.w, n = wid >= 1.4 ? 2 : 1, ab = sidesOf(head);
  for (var i = 0; i < n; i++) {
    var span = (head === "N" || head === "S") ? pz[2] - pz[0] : pz[3] - pz[1];
    rbox(n === 2 ? sideRect(pz, ab[i], span / 2 - 0.03) : pz, 0.52, 0.66, WHITE(), 0.05);
  }
};
P.nightstand = function (it) {
  var r = this.rect(it); rbox(r, 0, 0.5, WOOD()); seams2(r, this.front(it), 0.25);
  var cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2; cyl(cx, cy, 0.05, 0.05, 0.5, 0.72, DARK());
  var sh = cyl(cx, cy, 0.11, 0.11, 0.72, 0.9, special("lamp", function () { return new THREE.MeshStandardMaterial({ color: col("#fff1cf"), emissive: col("#ffe2a0"), emissiveIntensity: 0.9, roughness: 0.6 }); })); sh.castShadow = false;
};
function seams2(r, f, z) { rbox(push(sideRect(r, f, 0.004), f, 0.003), z - 0.005, z + 0.005, DARK()); }
P.wardrobe = function (it) {
  var r = this.rect(it), f = this.front(it), n = it.n.toLowerCase(), h = n.indexOf("fitted") >= 0 ? 2.7 : 2.4;
  rbox(r, 0, h, mat("#e9e2d3", 0.55)); var ns = (f === "N" || f === "S"), L = ns ? r[2] - r[0] : r[3] - r[1];
  var sliding = n.indexOf("sliding") >= 0, nd = Math.max(2, Math.round(L / (sliding ? 1.0 : 0.6))); seams(r, f, 0.05, h - 0.03, nd, mat("#5d5547", 0.6));
  (sliding ? [1] : (nd >= 6 ? [3, 4] : [])).forEach(function (d) {
    var a = d / nd, b = (d + 1) / nd, fr = push(sideRect(r, f, 0.01), f, 0.012);
    if (ns) fr = [r[0] + L * a + 0.03, fr[1], r[0] + L * b - 0.03, fr[3]]; else fr = [fr[0], r[1] + L * a + 0.03, fr[2], r[1] + L * b - 0.03];
    rbox(fr, 0.1, h - 0.1, MIRROR());
  });
};
P.shelving = function (it) {
  var r = this.rect(it), f = this.front(it), h = it.H || 2.0, m = WOOD(), ab = sidesOf(f);
  rbox(sideRect(r, ab[0], 0.03), 0, h - 0.025, m); rbox(sideRect(r, ab[1], 0.03), 0, h - 0.025, m); rbox(sideRect(inset(r, 0.004), OPP[f], 0.015), 0, h - 0.025, m);
  for (var z = 0.06; z < h - 0.05; z += 0.36) { rbox(inset(r, 0.004), z - 0.025, z, m); if (z + 0.3 < h) books(inset(r, 0.035), z, uni(0.55, 0.92)); }
  rbox(r, h - 0.025, h, m);
};
P.plantAt = function (cx, cy, rad, z0) {
  z0 = z0 || 0; var h = rad * 1.6; cyl(cx, cy, rad, rad, z0, z0 + h, mat("#c8c2b6", 0.7)); var g = mat("#3f7a4a", 0.8);
  for (var i = 0; i < 5; i++) { var a = uni(0, 6.28), d = rad * uni(0, 0.9), rr = rad * uni(0.9, 1.5); sphere(cx + d * Math.cos(a), cy + d * Math.sin(a), z0 + h + rr * 0.6 + i * rad * 0.55, rr, g); }
};
P.cabinet = function (it) {
  var r = this.rect(it), f = this.front(it), n = it.n.toLowerCase(), self = this;
  var h = it.H || (n.indexOf("tv") >= 0 ? 0.35 : n.indexOf("shoe") >= 0 ? 1.0 : n.indexOf("console") >= 0 ? 0.75 : 0.85), L = Math.max(r[2] - r[0], r[3] - r[1]);
  if (n.indexOf("console") >= 0) {
    rbox(r, h - 0.04, h, WOOD_D()); sidesOf(f).forEach(function (sd) { rbox(sideRect(inset(r, 0.03), sd, 0.04), 0, h - 0.04, WOOD_D()); });
    [0.25, 0.75].forEach(function (k) { if (longx(r)) self.plantAt(r[0] + (r[2] - r[0]) * k, (r[1] + r[3]) / 2, 0.12, h); else self.plantAt((r[0] + r[2]) / 2, r[1] + (r[3] - r[1]) * k, 0.12, h); });
    return;
  }
  rbox(r, h > 0.5 ? 0.04 : 0, h, n.indexOf("towel") >= 0 ? WHITE() : mat("#d8c7a8", 0.5)); seams(r, f, 0.06, h - 0.03, Math.max(2, Math.round(L / 0.5)), mat("#5d5547", 0.6));
  if (n.indexOf("sideboard") >= 0) { var cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2; cyl(cx + (longx(r) ? 0.5 : 0), cy + (longx(r) ? 0 : 0.5), 0.07, 0.07, h, h + 0.28, mat("#2f5d7c", 0.3)); }
};
P.desk = function (it) {
  var r = this.rect(it), f = this.front(it), back = OPP[f], n = (it.n + " " + (it.k || "")).toLowerCase(), ab = sidesOf(f);
  var dm = it.white ? WHITE() : WOOD(); rbox(r, 0.71, 0.75, dm); rbox(sideRect(r, ab[0], 0.03), 0, 0.71, dm); rbox(sideRect(r, ab[1], 0.03), 0, 0.71, dm);
  rbox(sideRect(shrink(r, ab[0], 0.03), ab[0], 0.42), 0.08, 0.71, WHITE());
  var c = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], st = sideRect(shrink(r, back, 0.16), back, 0.03), scr = mat("#0c0d10", 0.15);
  (it.plain ? [] : [-0.33, 0.33]).forEach(function (k) {
    if (longx(r)) { box(c[0] + k - 0.3, st[1], c[0] + k + 0.3, st[3], 0.87, 1.23, scr); box(c[0] + k - 0.1, st[1] - 0.06, c[0] + k + 0.1, st[3] + 0.06, 0.75, 0.765, DARK()); box(c[0] + k - 0.02, st[1], c[0] + k + 0.02, st[3], 0.76, 0.9, DARK()); }
    else { box(st[0], c[1] + k - 0.3, st[2], c[1] + k + 0.3, 0.87, 1.23, scr); box(st[0] - 0.06, c[1] + k - 0.1, st[2] + 0.06, c[1] + k + 0.1, 0.75, 0.765, DARK()); box(st[0], c[1] + k - 0.02, st[2], c[1] + k + 0.02, 0.76, 0.9, DARK()); }
  });
  var kb = sideRect(shrink(r, f, 0.12), f, 0.14);
  if (it.plain) { /* second arm of a corner desk: no screens */ } else if (longx(r)) box(c[0] - 0.22, kb[1], c[0] + 0.22, kb[3], 0.75, 0.765, mat("#3a3d42", 0.5)); else box(kb[0], c[1] - 0.22, kb[2], c[1] + 0.22, 0.75, 0.765, mat("#3a3d42", 0.5));
  if (n.indexOf("shelves above") >= 0 && this.touching(it).indexOf(back) >= 0) [1.3, 1.65, 2.0].forEach(function (z) { var sh = sideRect(r, back, 0.25); rbox(sh, z - 0.03, z, dm); books(inset(sh, 0.02), z, uni(0.5, 0.9)); });
};
P.chair = function (it, kind) {
  var r = this.rect(it), f = this.seatFace(it), cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
  if (kind === "stool") { var h = this.prevname.indexOf("bar") >= 0 ? 0.68 : 0.45; cyl(cx, cy, it.w * 0.42, it.d * 0.42, h - 0.06, h, FABRIC2()); cyl(cx, cy, 0.025, 0.025, 0.02, h - 0.06, STEEL()); cyl(cx, cy, 0.16, 0.16, 0, 0.02, STEEL()); return; }
  if (kind === "deskchair") {
    cyl(cx, cy, 0.24, 0.24, 0.44, 0.52, DARK()); cyl(cx, cy, 0.03, 0.03, 0.05, 0.44, STEEL()); cyl(cx, cy, 0.27, 0.27, 0.02, 0.05, DARK());
    rbox(sideRect([cx - 0.24, cy - 0.24, cx + 0.24, cy + 0.24], OPP[f], 0.06), 0.56, 1.0, DARK(), 0.02); return;
  }
  var q = inset(r, 0.01), m = mat("#6e5a45", 0.6); rbox(q, 0.42, 0.47, FABRIC2(), 0.015); rbox(sideRect(q, OPP[f], 0.04), 0.47, 0.9, m);
  [q[0], q[2] - 0.035].forEach(function (lx) { [q[1], q[3] - 0.035].forEach(function (ly) { box(lx, ly, lx + 0.035, ly + 0.035, 0, 0.42, m); }); });
};
P.sofa = function (it, arm) {   // it.round: soft rounded style; it.legs === 1: raised on wooden legs
  var r = this.rect(it), f = this.seatFace(it), back = OPP[f], m = arm ? mat("#a9805f", 0.9) : (it.fab ? mat(it.fab, 0.95) : FABRIC()), ab = sidesOf(f);
  var rd = !!it.round, lg = it.legs === 1, zb = lg ? 0.15 : 0.05, aw = arm ? 0.14 : rd ? 0.26 : 0.18, bt = rd ? 0.28 : 0.22, bv = rd ? 0.12 : 0.05, ah = rd ? 0.6 : 0.62, bh = rd ? 0.8 : 0.82;
  rbox(sideRect(r, back, bt), zb, bh, m, bv); var body = shrink(r, back, bt - 0.02), seat = body;   // it.corner names an end that turns the corner: a back there instead of an arm
  ab.forEach(function (sd) { if (it.noarm === sd) return; var cn = it.corner === sd, th = cn ? bt : aw; rbox(sideRect(body, sd, th), zb, cn ? bh : ah, m, bv); seat = shrink(seat, sd, th - 0.02); });
  rbox(seat, zb + 0.03, 0.36, m, rd ? 0.06 : 0.03);
  var ns = (f === "N" || f === "S"), L = ns ? seat[2] - seat[0] : seat[3] - seat[1], n = Math.max(1, Math.round(L / 0.75)), mc = arm ? m : mat(it.fab2 || "#92a59b", 0.95);
  for (var i = 0; i < n; i++) {
    var c = ns ? [seat[0] + L * i / n + 0.01, seat[1], seat[0] + L * (i + 1) / n - 0.01, seat[3]] : [seat[0], seat[1] + L * i / n + 0.01, seat[2], seat[1] + L * (i + 1) / n - 0.01];
    rbox(c, 0.36, rd ? 0.5 : 0.47, mc, rd ? 0.07 : 0.04); rbox(sideRect(shrink(c, back, 0.02), back, rd ? 0.2 : 0.16), 0.47, rd ? 0.84 : 0.8, mc, rd ? 0.09 : 0.05);
  }
  if (lg) { var q = inset(r, 0.08); [q[0], q[2]].forEach(function (x) { [q[1], q[3]].forEach(function (y) { cyl(x, y, 0.025, 0.025, 0, zb + 0.03, WOOD_D()); }); }); }
};
P.curvedsofa = function (it) {   // modules set along the bowed wall, each turned to the wall's tangent
  var bow = this.r.bow, D = this.D, rd = !!it.round, lg = it.legs === 1, zb = lg ? 0.15 : 0.05, AW = rd ? 0.26 : 0.18, bt = rd ? 0.28 : 0.22, bv = rd ? 0.12 : 0.05, ah = rd ? 0.6 : 0.62, bh = rd ? 0.8 : 0.82;
  var la = it.noarm === "W" ? 0 : AW, n = Math.max(2, Math.round((it.w - AW - la) / 0.72)), mw = (it.w - AW - la) / n, dep = 0.95, G0 = G, m = it.fab ? mat(it.fab, 0.95) : FABRIC(), mc = mat(it.fab2 || "#92a59b", 0.95);
  function wallAt(x) { var u = x / bow.to; return [D + 4 * bow.rise * u * (1 - u), 4 * bow.rise * (1 - 2 * u) / bow.to]; }
  function module(xc, w, arm) {
    var wa = wallAt(xc), s = wa[1], L = Math.hypot(1, s), off = 0.05 + dep / 2;
    G = new THREE.Group(); G.position.set(xc + s / L * off, 0, wa[0] - off / L); G.rotation.y = -Math.atan(s); G0.add(G);
    var a = -w / 2 - 0.03, b = w / 2 + 0.03, f = -dep / 2, k = dep / 2;
    box(a, k - bt, b, k, zb, bh, m, bv);
    if (arm) { box(a, f, b, k - bt + 0.02, zb, ah, m, bv); if (lg) [f + 0.08, k - 0.08].forEach(function (y) { cyl(0, y, 0.025, 0.025, 0, zb + 0.03, WOOD_D()); }); }
    else { box(a, f, b, k - bt + 0.02, zb + 0.03, 0.36, m, rd ? 0.06 : 0.03); box(-w / 2 + 0.015, f, w / 2 - 0.015, k - bt + 0.02, 0.36, rd ? 0.5 : 0.47, mc, rd ? 0.07 : 0.04); box(-w / 2 + 0.015, k - bt - (rd ? 0.2 : 0.16), w / 2 - 0.015, k - bt, 0.47, rd ? 0.84 : 0.8, mc, rd ? 0.09 : 0.05); }
  }
  if (!la) {   // joined to a straight section on the left: fill the wedge the turned first module leaves open
    var w0 = wallAt(it.x)[0], x0 = it.x - 0.03, x1 = it.x + 0.22;
    box(x0, w0 - 1.0, x1, w0 - 0.05, zb + 0.03, 0.355, m); box(x0, w0 - 1.0, x1, w0 - 0.25, 0.355, 0.465, mc); box(x0, w0 - 0.27, x1, w0 - 0.05, zb, 0.795, m);
  }
  if (la) module(it.x + AW / 2, AW, true); module(it.x + it.w - AW / 2, AW, true);
  for (var i = 0; i < n; i++) module(it.x + la + mw * (i + 0.5), mw, false);
  G = G0;
};
P.tubchair = function (it) {   // rounded armchair: a low shell wrapping the seat, on legs or down to the floor
  var r = this.rect(it), f = this.seatFace(it), G0 = G, R = Math.min(it.w, it.d) / 2, lg = it.legs === 1, zb = lg ? 0.2 : 0.04, m = mat(it.fab || "#a39078", 0.95), mc = mat(it.fab2 || "#b5a48d", 0.95);
  G = new THREE.Group(); G.position.set((r[0] + r[2]) / 2, 0, (r[1] + r[3]) / 2); G.rotation.y = { N: 0, S: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 }[f]; G0.add(G);
  cyl(0, 0, R - 0.04, R - 0.04, zb, 0.36, m); cyl(0, -0.03, R - 0.12, R - 0.1, 0.36, 0.47, mc);
  var span = 1.85, bev = 0.035, Ro = R - bev, Ri = R - 0.15, a0 = -Math.PI / 2 - span, a1 = -Math.PI / 2 + span, sh = new THREE.Shape(), h = 0.74;
  sh.absarc(0, 0, Ro, a0, a1, false); sh.absarc(0, 0, Ri, a1, a0, true); sh.closePath();
  var sg = new THREE.ExtrudeGeometry(sh, { depth: h - zb - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 28 }); sg.rotateX(-Math.PI / 2);
  var shell = new THREE.Mesh(sg, m); shell.position.y = zb + bev; add(shell);
  box(-0.17, R - 0.3, 0.17, R - 0.2, 0.48, 0.74, mc, 0.045).rotation.x = 0.2;
  if (lg) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { cyl(p[0] * (R - 0.17), p[1] * (R - 0.17), 0.025, 0.025, 0, zb + 0.02, WOOD_D()); });
  G = G0;
};
P.accent = function (it) {   // slim armchair: high back, thin sloped arms, thin metal legs
  var r = this.rect(it), f = this.seatFace(it), G0 = G, w = it.w, d = it.d, m = mat(it.fab || "#8a3c1d", 0.9), gold = mat("#c9a24a", 0.3, 0.9), a = -w / 2, b = w / 2, k = d / 2;
  G = new THREE.Group(); G.position.set((r[0] + r[2]) / 2, 0, (r[1] + r[3]) / 2); G.rotation.y = { N: 0, S: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 }[f]; G0.add(G);
  [[a + 0.07, -k + 0.07], [b - 0.07, -k + 0.07], [a + 0.07, k - 0.07], [b - 0.07, k - 0.07]].forEach(function (p) { if (it.legs !== 0) cyl(p[0], p[1], 0.014, 0.014, 0, 0.18, gold); });
  box(a + 0.02, -k + 0.02, b - 0.02, k - 0.04, it.legs === 0 ? 0.03 : 0.17, 0.33, m, 0.04); box(a + 0.08, -k, b - 0.08, k - 0.14, 0.33, 0.45, m, 0.04);
  box(a + 0.03, k - 0.15, b - 0.03, k, 0.2, 0.98, m, 0.06).rotation.x = 0.1;
  [[a, a + 0.08], [b - 0.08, b]].forEach(function (x) { box(x[0], -k + 0.02, x[1], k - 0.03, 0.26, 0.62, m, 0.035).rotation.x = -0.24; });
  box(-0.17, k - 0.27, 0.17, k - 0.17, 0.46, 0.78, mat("#e6dfd2", 0.95), 0.04).rotation.x = 0.22;
  G = G0;
};
// build a piece in its own frame: x along the wall, front at -y, back (the wall) at +y
P.local = function (it, f, fn) {
  var r = this.rect(it), ew = (f === "E" || f === "W"), G0 = G;
  G = new THREE.Group(); G.position.set((r[0] + r[2]) / 2, 0, (r[1] + r[3]) / 2); G.rotation.y = { N: 0, S: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 }[f]; G0.add(G);
  fn(ew ? it.d : it.w, ew ? it.w : it.d); G = G0;
};
P.blobmirror = function (it) {   // tall floor mirror with an irregular rounded outline and a dark wooden frame
  this.local(it, this.front(it), function (W, D) {
    var k = D / 2, sx = W / 0.9, pts = [[-0.42, 0.12], [-0.1, 0], [0.3, 0.03], [0.44, 0.2], [0.4, 0.8], [0.42, 1.35], [0.25, 1.75], [-0.02, 1.9], [-0.25, 1.75], [-0.3, 1.35], [-0.22, 0.95], [-0.38, 0.5]];
    function blob(f) { var c = new THREE.CatmullRomCurve3(pts.map(function (q) { return new THREE.Vector3(-q[0] * sx * f, 0.95 + (q[1] - 0.95) * (f < 1 ? f + 0.03 : 1), 0); }), true), sh = new THREE.Shape(); c.getPoints(90).forEach(function (v, i) { if (i) sh.lineTo(v.x, v.y); else sh.moveTo(v.x, v.y); }); return sh; }
    var fr = new THREE.Mesh(new THREE.ExtrudeGeometry(blob(1), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 }), mat("#3a2418", 0.45)); fr.position.set(0, 0.012, k - 0.045); add(fr);
    var gl = new THREE.Mesh(new THREE.ExtrudeGeometry(blob(0.9), { depth: 0.01, bevelEnabled: false }), MIRROR()); gl.position.set(0, 0.012, k - 0.064); add(gl);
  });
};
P.vitrine = function (it) {   // glass display cabinet: cream frame, glass doors and shelves, two drawers, gold legs
  var H = it.H || 2.0;
  this.local(it, this.front(it), function (W, D) {
    var k = D / 2, cr = mat("#efe8d8", 0.35), gold = mat("#c9a24a", 0.3, 0.9), z0 = 0.12, zd = 0.46, r2 = seeded(11);
    [[-W / 2 + 0.07, -k + 0.07], [W / 2 - 0.07, -k + 0.07], [-W / 2 + 0.07, k - 0.06], [W / 2 - 0.07, k - 0.06], [0, -k + 0.07]].forEach(function (q) { cyl(q[0], q[1], 0.02, 0.02, 0, z0 + 0.01, gold); });
    box(-W / 2, -k + 0.02, W / 2, k, z0, zd, cr, 0.02);                                      // drawer base
    box(-W / 2, k - 0.03, W / 2, k, zd, H - 0.05, cr);                                        // back
    box(-W / 2, -k, -W / 2 + 0.09, k, zd, H - 0.05, cr, 0.04); box(W / 2 - 0.09, -k, W / 2, k, zd, H - 0.05, cr, 0.04);   // rounded side posts
    box(-W / 2 - 0.01, -k - 0.01, W / 2 + 0.01, k, H - 0.07, H, cr, 0.03);                    // top
    [-1, 1].forEach(function (sg) { box(sg * 0.02, -k + 0.005, sg * (W / 2 - 0.03), -k + 0.03, z0 + 0.04, zd - 0.04, mat("#e6dece", 0.4), 0.006); box(sg * (W / 4) - 0.07, -k - 0.012, sg * (W / 4) + 0.07, -k + 0.006, 0.3, 0.315, DARK()); });
    var gl = box(-W / 2 + 0.09, -k + 0.005, W / 2 - 0.09, -k + 0.015, zd, H - 0.07, GLASS()); gl.castShadow = false; box(-0.004, -k, 0.004, -k + 0.016, zd, H - 0.07, STEEL());
    var lamp = special("lamp", function () { return new THREE.MeshStandardMaterial({ color: col("#fff1cf"), emissive: col("#ffe2a0"), emissiveIntensity: 0.9, roughness: 0.6 }); });
    box(-W / 2 + 0.12, -k + 0.06, W / 2 - 0.12, k - 0.06, H - 0.08, H - 0.07, lamp).castShadow = false;
    var china = [mat("#f4f1ea", 0.3), mat("#d9c07a", 0.3, 0.7), mat("#dfeef2", 0.1)], n = 4, step = (H - 0.1 - zd) / n;
    for (var i = 0; i < n; i++) { var z = zd + i * step; if (i) { var sh = box(-W / 2 + 0.09, -k + 0.03, W / 2 - 0.09, k - 0.03, z - 0.008, z, GLASS()); sh.castShadow = false; }
      for (var x = -W / 2 + 0.2; x < W / 2 - 0.15; x += 0.16 + r2() * 0.1) { var m = china[Math.floor(r2() * 3)], hh = 0.06 + r2() * 0.14, rr = 0.03 + r2() * 0.035; cyl(x, (r2() - 0.5) * 0.12, rr, rr, z, z + hh, m); if (r2() < 0.35) sphere(x, 0, z + hh + rr * 0.6, rr * 0.8, m); } }
  });
};
P.shoecab = function (it) {   // slim cabinet with tilting drawers, on legs, wooden top with a vase and a frame
  var H = it.H || 1.2, n = it.tilt || 3;
  this.local(it, this.front(it), function (W, D) {
    var k = D / 2, hh = (H - 0.2) / n, front = mat("#f1ece2", 0.5);
    [[-W / 2 + 0.05, -k + 0.06], [W / 2 - 0.05, -k + 0.06], [-W / 2 + 0.05, k - 0.04], [W / 2 - 0.05, k - 0.04]].forEach(function (q) { cyl(q[0], q[1], 0.018, 0.018, 0, 0.13, WOOD()); });
    box(-W / 2, -k + 0.03, W / 2, k, 0.12, H - 0.03, WHITE(), 0.008); box(-W / 2 - 0.01, -k, W / 2 + 0.01, k, H - 0.03, H, WOOD());
    for (var i = 0; i < n; i++) { var z0 = 0.16 + i * hh, pn = box(-W / 2 + 0.03, -k, W / 2 - 0.03, -k + 0.025, z0, z0 + hh - 0.05, front, 0.006); pn.rotation.x = -0.16; pn.position.z -= 0.025;
      box(-0.07, -k - 0.05, 0.07, -k - 0.035, z0 + hh - 0.13, z0 + hh - 0.112, WOOD()); }
    if (H < 1.5) {
      cyl(-W / 4, 0, 0.045, 0.045, H, H + 0.17, mat("#e6dfd0", 0.6)); var gr = mat("#5f7a4f", 0.85);
      [[0, 0, 0.27, 0.05], [-0.05, 0.02, 0.34, 0.045], [0.05, -0.02, 0.36, 0.045], [0, 0.01, 0.44, 0.04]].forEach(function (q) { sphere(-W / 4 + q[0], q[1], H + q[2], q[3], gr); });
      box(0.03, k - 0.04, 0.33, k - 0.02, H, H + 0.42, DARK()); box(0.055, k - 0.046, 0.305, k - 0.036, H + 0.03, H + 0.39, mat("#e9dfcf", 0.8));
      cyl(0.18, k - 0.05, 0.07, 0.03, H + 0.14, H + 0.28, mat("#b08a5f", 0.8));
    }
  });
};
P.hooks = function (it) {   // three wooden pegs with a bag and a scarf
  this.local(it, this.front(it), function (W, D) {
    var k = D / 2;
    [-0.12, 0, 0.12].forEach(function (x) { var pg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.07, 16), WOOD()); pg.rotation.x = Math.PI / 2; pg.position.set(x, 1.68, k - 0.035); add(pg); });
    box(-0.124, k - 0.06, -0.116, k - 0.05, 1.27, 1.68, mat("#c9a24a", 0.3, 0.9)); box(-0.21, k - 0.1, -0.03, k - 0.03, 1.1, 1.28, mat("#cdb892", 0.7), 0.015);
    box(0.075, k - 0.075, 0.165, k - 0.02, 1.12, 1.7, mat("#9c8c7a", 0.95), 0.02);
  });
};
P.ovalmirror = function (it) {
  this.local(it, this.front(it), function (W, D) {
    var k = D / 2, zc = 1.32, hh = 0.62;
    function oval(rx, rz, y, m) { var me = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.02, 48), m); me.scale.set(rx, 1, rz); me.rotation.x = Math.PI / 2; me.position.set(0, zc, y); add(me); }
    oval(W / 2, hh, k - 0.01, DARK()); oval(W / 2 - 0.018, hh - 0.018, k - 0.016, MIRROR());
  });
};
P.sbench = function (it) {   // storage bench: fluted wooden base, padded seat
  this.local(it, this.front(it), function (W, D) {
    var k = D / 2, wd = mat("#c9a57a", 0.5), sl = mat("#b8915f", 0.5);
    [[-W / 2 + 0.05, -k + 0.05], [W / 2 - 0.05, -k + 0.05], [-W / 2 + 0.05, k - 0.05], [W / 2 - 0.05, k - 0.05]].forEach(function (q) { cyl(q[0], q[1], 0.02, 0.02, 0, 0.1, WOOD()); });
    box(-W / 2, -k + 0.012, W / 2, k, 0.09, 0.36, wd);
    for (var x = -W / 2 + 0.02; x < W / 2 - 0.01; x += 0.034) box(x - 0.009, -k, x + 0.009, -k + 0.014, 0.1, 0.35, sl);
    box(-0.08, -k - 0.004, 0.08, -k + 0.02, 0.29, 0.315, DARK());
    box(-W / 2 - 0.005, -k, W / 2 + 0.005, k, 0.36, 0.47, mat("#b9a98f", 0.95), 0.04);
  });
};
P.roundchair = function (it) {   // dining chair with a curved upholstered back on a slim wooden frame
  var f = this.seatFace(it), wm = mat(it.wood || "#6b4630", 0.45), up = mat("#d9cfbf", 0.95);
  this.local(it, f, function (W, D) {
    var R = Math.min(W, D) / 2;
    [[-1, -1], [1, -1]].forEach(function (q) { cyl(q[0] * (R - 0.07), q[1] * (R - 0.08), 0.016, 0.016, 0, 0.43, wm); });
    [[-1, 1], [1, 1]].forEach(function (q) { cyl(q[0] * (R - 0.06), q[1] * (R - 0.09), 0.016, 0.016, 0, 0.7, wm); });
    cyl(0, 0, R - 0.03, R - 0.04, 0.4, 0.43, wm); cyl(0, -0.01, R - 0.04, R - 0.05, 0.43, 0.49, up);
    var span = 1.15, bev = 0.02, sh = new THREE.Shape(), a0 = -Math.PI / 2 - span, a1 = -Math.PI / 2 + span;
    sh.absarc(0, 0, R - bev, a0, a1, false); sh.absarc(0, 0, R - 0.085, a1, a0, true); sh.closePath();
    var g = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 20 }); g.rotateX(-Math.PI / 2);
    var bk = new THREE.Mesh(g, up); bk.position.y = 0.62; add(bk);
  });
};
P.bench = function (it) { var r = this.rect(it), q = inset(r, 0.04); if (/shoe/i.test(it.n)) rbox(q, 0.1, 0.125, WOOD_D()); rbox(r, 0.3, 0.45, FABRIC2(), 0.03); [q[0], q[2] - 0.04].forEach(function (lx) { [q[1], q[3] - 0.04].forEach(function (ly) { box(lx, ly, lx + 0.04, ly + 0.04, 0, 0.3, WOOD_D()); }); }); };
P.table = function (it, h, m) {
  var r = this.rect(it), cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2; m = m || WOOD();
  if (it.oval) {   // rounded-end top on four tapered legs, with a vase
    var wm = mat(it.wood || "#c9a57a", 0.45), w = it.w, d = it.d, rad = Math.min(w, d) * (it.oval === 2 ? 0.5 : 0.4) - 0.001, sh = new THREE.Shape(), a = w / 2, b = d / 2;
    sh.moveTo(-a + rad, -b); sh.lineTo(a - rad, -b); sh.absarc(a - rad, -b + rad, rad, -Math.PI / 2, 0, false); sh.lineTo(a, b - rad); sh.absarc(a - rad, b - rad, rad, 0, Math.PI / 2, false);
    sh.lineTo(-a + rad, b); sh.absarc(-a + rad, b - rad, rad, Math.PI / 2, Math.PI, false); sh.lineTo(-a, -b + rad); sh.absarc(-a + rad, -b + rad, rad, Math.PI, Math.PI * 1.5, false);
    var tg = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 20 }); tg.rotateX(-Math.PI / 2);
    var top = new THREE.Mesh(tg, wm); top.position.set(cx, h - 0.03, cy); add(top);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { var lg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.017, h - 0.04, 14), wm); lg.position.set(cx + q[0] * (a - 0.2), (h - 0.04) / 2, cy + q[1] * (b - 0.3)); add(lg); });
    cyl(cx, cy, 0.05, 0.05, h, h + 0.17, mat("#e6dfd0", 0.6)); [[0, 0, 0.27, 0.05], [-0.05, 0.02, 0.33, 0.045], [0.05, -0.02, 0.35, 0.045]].forEach(function (q) { sphere(cx + q[0], cy + q[1], h + q[2], q[3], mat("#5f7a4f", 0.85)); });
    return;
  }
  if (it.r) { cyl(cx, cy, it.w / 2, it.d / 2, h - 0.04, h, m); cyl(cx, cy, 0.05, 0.05, 0.02, h - 0.04, WOOD_D()); cyl(cx, cy, Math.min(0.3, it.w * 0.3), Math.min(0.3, it.d * 0.3), 0, 0.02, WOOD_D()); return; }
  rbox(r, h - 0.04, h, m); var q = inset(r, 0.05);
  [q[0], q[2] - 0.05].forEach(function (lx) { [q[1], q[3] - 0.05].forEach(function (ly) { box(lx, ly, lx + 0.05, ly + 0.05, 0, h - 0.04, WOOD_D()); }); });
};
P.dressing = function (it) {
  var r = this.rect(it), f = this.front(it);
  if (it.model && SK.models[it.model]) {   // imported model: its front faces +Z, turn it to face the room
    var piv = new THREE.Group(); piv.add(SK.models[it.model].clone()); piv.rotation.y = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 }[f];
    piv.position.set((r[0] + r[2]) / 2, 0, (r[1] + r[3]) / 2); G.add(piv); return;
  }
  this.table(it, 0.76, WHITE()); rbox(inset(r, 0.03), 0.6, 0.72, WHITE());
  var w = sideRect(r, OPP[f], 0.03), lx = longx(w), k = (lx ? w[2] - w[0] : w[3] - w[1]) * 0.2;
  rbox(lx ? [w[0] + k, w[1], w[2] - k, w[3]] : [w[0], w[1] + k, w[2], w[3] - k], 0.8, 1.22, MIRROR());
};
P.tv = function (it) { var small = (it.s || "").indexOf("43") >= 0; rbox(this.rect(it), small ? 1.25 : 0.68, small ? 1.8 : 1.51, mat("#0c0d10", 0.12)); };
P.mirror = function (it) { var n = it.n.toLowerCase(), z = n.indexOf("standing") >= 0 ? [0.05, 1.75] : n.indexOf("above") >= 0 ? [1.0, 1.9] : [0.1, 2.1]; rbox(this.rect(it), z[0], z[1], MIRROR()); };
P.worktop = function (it) {
  var r = this.rect(it), f = this.front(it), L = Math.max(r[2] - r[0], r[3] - r[1]), back = OPP[f], cab = mat("#e6e1d6", 0.5), sm = mat("#6b665c", 0.6);
  rbox(shrink(r, f, 0.03), 0.1, 0.86, cab); rbox(shrink(r, f, 0.06), 0, 0.1, DARK()); rbox(r, 0.86, 0.9, mat("#3b3f44", 0.25));
  seams(shrink(r, f, 0.03), f, 0.12, 0.84, Math.max(2, Math.round(L / 0.6)), sm);
  if (this.touching(it).indexOf(back) >= 0 && back !== "E") { var up = sideRect(r, back, 0.35); rbox(up, 1.45, 2.2, cab); seams(up, f, 1.47, 2.18, Math.max(2, Math.round(L / 0.6)), sm); }
};
P.sink = function (it) {
  var r = this.rect(it), f = this.front(it); rbox(inset(r, 0.02), 0.895, 0.906, STEEL()); rbox(inset(r, 0.07), 0.9, 0.909, mat("#5d6266", 0.3, 0.9));
  var b = sideRect(r, OPP[f], 0.06), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, d = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }[f];
  cyl(cx, cy, 0.015, 0.015, 0.9, 1.18, STEEL()); box(Math.min(cx, cx + d[0] * 0.16) - 0.012, Math.min(cy, cy + d[1] * 0.16) - 0.012, Math.max(cx, cx + d[0] * 0.16) + 0.012, Math.max(cy, cy + d[1] * 0.16) + 0.012, 1.16, 1.18, STEEL());
};
P.wm = function (it) {
  var r = this.rect(it), f = this.front(it), q = r;
  if (it.n.toLowerCase().indexOf("under") >= 0) { q = push(sideRect(inset(r, 0.01), f, 0.04), f, 0.022); rbox(q, 0.02, 0.84, WHITE()); }
  else rbox(r, 0, 0.85, WHITE(), 0.01);
  disc(q, f, 0.42, 0.21, STEEL()); disc(push(q, f, 0.006), f, 0.42, 0.17, mat("#30363b", 0.15));
};
P.cooker = function (it) {
  var r = this.rect(it), f = this.front(it), back = OPP[f], cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2; rbox(r, 0, 0.9, STEEL()); rbox(inset(r, 0.01), 0.9, 0.912, DARK());
  [-0.14, 0.14].forEach(function (dx) { [-0.14, 0.14].forEach(function (dy) { cyl(cx + dx, cy + dy, 0.075, 0.075, 0.912, 0.925, mat("#2b2e31", 0.5)); }); });
  rbox(inset2(push(sideRect(r, f, 0.01), f, 0.012), f, 0.05), 0.15, 0.72, mat("#15171a", 0.15));
  rbox(sideRect(r, back, 0.5), 1.5, 1.6, STEEL()); var bk = sideRect(r, back, 0.3), c = [(bk[0] + bk[2]) / 2, (bk[1] + bk[3]) / 2]; box(c[0] - 0.13, c[1] - 0.13, c[0] + 0.13, c[1] + 0.13, 1.6, 2.5, STEEL());
};
function inset2(r, f, e) { return (f === "N" || f === "S") ? [r[0] + e, r[1], r[2] - e, r[3]] : [r[0], r[1] + e, r[2], r[3] - e]; }
P.tall = function (it, h, m) {
  var r = this.rect(it), f = this.front(it); rbox(r, 0.02, h, m, 0.01);
  rbox(push(sideRect(r, f, 0.01), f, 0.006), h * 0.62, h * 0.62 + 0.012, DARK());
  var hd = push(sideRect(inset2(sideRect(r, f, 0.02), f, 0.04), sidesOf(f)[0], 0.025), f, 0.03), hm = mat("#8b9094", 0.3, 0.9);
  rbox(hd, h * 0.3, h * 0.55, hm); rbox(hd, h * 0.68, h * 0.9, hm);
};
P.chest = function (it) { var r = this.rect(it); rbox(r, 0.02, 0.8, WHITE(), 0.015); rbox(r, 0.805, 0.86, WHITE(), 0.015); };
P.bar = function (it) { var r = this.rect(it), ab = sidesOf(this.front(it)); rbox(r, 0.98, 1.02, WOOD()); ab.forEach(function (sd) { rbox(sideRect(inset(r, 0.15), sd, 0.03), 0.7, 0.98, DARK()); }); };
P.shower = function (it) {
  var r = this.rect(it), t = this.touching(it); rbox(r, 0, 0.05, WHITE(), 0.01);
  "NSEW".split("").forEach(function (sd) { if (t.indexOf(sd) < 0) { var g = rbox(sideRect(r, sd, 0.012), 0.05, 2.0, GLASS()); g.castShadow = false; } });
  var w = t.indexOf("W") >= 0, cx = w ? r[0] + 0.08 : r[2] - 0.08, cy = t.indexOf("N") >= 0 ? r[1] + 0.08 : r[3] - 0.08;
  cyl(cx, cy, 0.012, 0.012, 0.9, 2.1, STEEL()); cyl(cx + (w ? 0.15 : -0.15), cy + 0.1, 0.11, 0.11, 2.08, 2.1, STEEL()); rbox(inset(r, 0.3), 0.05, 0.053, mat("#c9cdd0", 0.3));
};
P.toilet = function (it) {
  var r = this.rect(it), back = OPP[this.front(it)]; rbox(sideRect(r, back, 0.18), 0.38, 0.82, WHITE(), 0.02);
  var b = shrink(r, back, 0.16), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, rx = (b[2] - b[0]) / 2, ry = (b[3] - b[1]) / 2;
  cyl(cx, cy, rx * 0.8, ry * 0.8, 0, 0.38, WHITE()); cyl(cx, cy, rx, ry, 0.38, 0.42, WHITE());
};
P.vanity = function (it) {
  var r = this.rect(it), f = this.front(it), back = OPP[f], cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2; rbox(r, 0.3, 0.8, WOOD()); rbox(r, 0.8, 0.87, WHITE(), 0.01); seams(r, f, 0.32, 0.78, 2, DARK());
  cyl(cx, cy, (r[2] - r[0]) * 0.33, (r[3] - r[1]) * 0.33, 0.87, 0.875, mat("#b9c2c6", 0.2)); var b = sideRect(r, back, 0.07); cyl((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0.014, 0.014, 0.87, 1.02, STEEL());
  var mc = sideRect(r, back, 0.13); rbox(mc, 1.2, 1.9, WHITE()); rbox(push(sideRect(mc, f, 0.006), f, 0.007), 1.22, 1.88, MIRROR());
};
P.tub = function (it) {
  var r = this.rect(it); rbox(r, 0, 0.14, WHITE()); "NSEW".split("").forEach(function (sd) { rbox(sideRect(r, sd, 0.07), 0.14, 0.56, WHITE(), 0.02); });
  rbox(inset(r, 0.07), 0.14, 0.145, mat("#dfe9ec", 0.15)); cyl(r[0] + 0.035, (r[1] + r[3]) / 2, 0.014, 0.014, 0.56, 0.75, STEEL());
};
P.wallshelf = function (it) { var r = this.rect(it); rbox(r, 1.42, 1.45, WOOD()); books(inset(r, 0.02), 1.45, 0.6); };

var KEYS = [["organic mirror", "blobmirror"], ["display cabinet", "vitrine"], ["tilting shoe", "shoecab"], ["wall hooks", "hooks"], ["oval mirror", "ovalmirror"], ["storage bench", "sbench"], ["dressing", "dressing"], ["curved sofa", "curvedsofa"], ["tv on", "tv"], ["wall tv", "tv"], ["mirror", "mirror"], ["nightstand", "nightstand"], ["wardrobe", "wardrobe"], ["wall shelf", "wallshelf"], ["bookcase", "shelving"], ["library", "shelving"],
  ["desk chair", "deskchair"], ["dining chairs", "chair"], ["stool", "stool"], ["desk", "desk"], ["sofa", "sofa"], ["armchair", "armchair"], ["bench", "bench"], ["dressing", "dressing"],
  ["coffee table", "coffee"], ["side table", "side"], ["dining table", "dining"], ["tv shelf", "cabinet"], ["sideboard", "cabinet"], ["cabinet", "cabinet"], ["console", "cabinet"], ["plant", "plant"],
  ["washing machine", "wm"], ["worktop", "worktop"], ["breakfast bar", "bar"], ["sink", "sink"], ["cooker", "cooker"], ["fridge", "fridge"], ["chest", "chest"], ["freezer", "freezer"],
  ["bathtub", "tub"], ["shower", "shower"], ["toilet", "toilet"], ["vanity", "vanity"], ["bed", "bed"], ["chair", "chair"]];
P.kind = function (it) {
  if (it.c === "rug") return "rug"; var n = it.n.toLowerCase(); if (!n) return this.prev;
  for (var i = 0; i < KEYS.length; i++) if (n.indexOf(KEYS[i][0]) >= 0) return KEYS[i][1];
  return "box";
};
P.buildItem = function (it0) {
  var it = Object.assign({}, it0), k = this.kind(it), r = this.rect(it), s = it.s || "", nums = s.match(/\d+/g) || [];
  if (it.n) this.prevname = it.n.toLowerCase(); this.prev = k;
  if (this.flags && (k === "sofa" || k === "armchair" || k === "curvedsofa")) Object.assign(it, this.flags);
  if (s.split("×").length === 3 && !/^[62] ×/.test(s)) it.H = +nums[2] / 100;
  switch (k) {
    case "rug": var rm = mat(pick(["#b9a98c", "#9aa7a0", "#c2b2a0"]), 1), rg = it.r ? cyl((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, it.w / 2, it.d / 2, 0.002, 0.014, rm) : rbox(r, 0.002, 0.014, rm); rg.castShadow = false; break;
    case "bed": this.bed(it); break; case "nightstand": this.nightstand(it); break; case "wardrobe": this.wardrobe(it); break;
    case "shelving": this.shelving(it); break; case "cabinet": this.cabinet(it); break; case "desk": this.desk(it); break;
    case "chair": case "deskchair": case "stool": if (it.rb && k === "chair") this.roundchair(it); else this.chair(it, k); break;
    case "curvedsofa": if (this.r.bow) this.curvedsofa(it); else this.sofa(it, false); break; case "sofa": this.sofa(it, false); break; case "armchair": if (it.round) this.tubchair(it); else if (it.slim) this.accent(it); else this.sofa(it, true); break; case "bench": this.bench(it); break; case "blobmirror": this.blobmirror(it); break; case "vitrine": this.vitrine(it); break; case "shoecab": this.shoecab(it); break; case "hooks": this.hooks(it); break; case "ovalmirror": this.ovalmirror(it); break; case "sbench": this.sbench(it); break;
    case "coffee": this.table(it, 0.4); break; case "side": this.table(it, 0.5); if (/plant/i.test(it.n)) this.plantAt((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 0.15, 0.5); break; case "dining": this.table(it, 0.75); break;
    case "dressing": this.dressing(it); break; case "tv": this.tv(it); break; case "mirror": this.mirror(it); break; case "wallshelf": this.wallshelf(it); break;
    case "plant": this.plantAt((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, it.w * 0.4); break;
    case "worktop": this.worktop(it); break; case "bar": this.bar(it); break; case "sink": this.sink(it); break; case "wm": this.wm(it); break; case "cooker": this.cooker(it); break;
    case "fridge": this.tall(it, 1.85, mat("#aeb4b8", 0.35, 0.8)); break; case "freezer": this.tall(it, 1.7, WHITE()); break; case "chest": this.chest(it); break;
    case "shower": this.shower(it); break; case "toilet": this.toilet(it); break; case "vanity": this.vanity(it); break; case "tub": this.tub(it); break;
    default: rbox(r, 0, 0.6, WOOD());
  }
};

function floorTex(kind) {
  return special("tex" + kind, function () {
    var c = document.createElement("canvas"), x = c.getContext("2d"), t;
    if (kind === "tile") { c.width = c.height = 256; x.fillStyle = "#9a968d"; x.fillRect(0, 0, 256, 256); x.fillStyle = "#d9d6cf"; x.fillRect(3, 3, 250, 250); t = new THREE.CanvasTexture(c); t.repeat.set(1 / 0.6, 1 / 0.6); }
    else {
      c.width = 1024; c.height = 768; var rows = 12, rh = 768 / rows, r2 = seeded(7);
      for (var i = 0; i < rows; i++) { var off = (i % 3) * 341 + r2() * 60;
        for (var j = -2; j < 3; j++) { var v = r2(); x.fillStyle = "rgb(" + Math.round(176 + v * 18) + "," + Math.round(132 + v * 16) + "," + Math.round(84 + v * 14) + ")"; x.fillRect(off + j * 512, i * rh, 512, rh); x.fillStyle = "#6e4d30"; x.fillRect(off + j * 512, i * rh, 2, rh); }
        x.fillStyle = "#6e4d30"; x.fillRect(0, i * rh, 1024, 1.5); }
      t = new THREE.CanvasTexture(c); t.repeat.set(1 / 2.56, 1 / 1.92);
    }
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  });
}
SK.floorMaterial = function (kind) { return special("floor" + kind, function () { return new THREE.MeshStandardMaterial({ map: floorTex(kind), roughness: 0.55 }); }); };
SK.floorMesh = function (pts, m) {   // pts in plan coordinates
  var sh = new THREE.Shape(); pts.forEach(function (p, i) { if (i) sh.lineTo(p[0], -p[1]); else sh.moveTo(p[0], -p[1]); });
  var g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); var me = new THREE.Mesh(g, m); me.receiveShadow = true; return me;
};

function windowZ(o) { var l = o.label || ""; return l.indexOf("high") >= 0 ? [1.8, 2.6] : l.indexOf("shaft") >= 0 ? [1.1, 1.95] : [1.3, 2.15]; }

/* Returns a THREE.Group with userData.walls = {N,S,E,W} (groups that can be hidden) */
SK.buildRoom = function (r, optIndex, extra, flags) {
  var opt = r.options[optIndex]; if (extra) opt = Object.assign({}, opt, { items: extra });   // the page passes the full list of pieces to draw
  var room = new Room(r, opt); room.flags = flags || null; var root = new THREE.Group(), W = r.W, D = r.D, bow = r.bow, bowpts = [];
  rng = seeded(r.id.split("").reduce(function (a, c) { return a + c.charCodeAt(0); }, 0) * 7 + optIndex);
  var pts = [[-T, -T], [W + T, -T], [W + T, D + T]];
  if (bow) { for (var i = 0; i <= 12; i++) { var t = i / 12; bowpts.push([bow.to * (1 - t), D + 4 * bow.rise * t * (1 - t)]); }
    pts.push([bow.to, D + T]); bowpts.slice(1, -1).forEach(function (p) { pts.push([p[0], p[1] + T]); }); }
  pts.push([-T, D + T]);
  root.add(SK.floorMesh(pts, SK.floorMaterial(r.id === "kitchen" || r.id === "bath" ? "tile" : "wood")));
  var walls = {}, doors = [];
  function addDoor(sd, o) {
    var fr = { N: [[o.a, -T / 2], [o.b, -T / 2], [0, 1]], S: [[o.a, D + T / 2], [o.b, D + T / 2], [0, -1]], W: [[-T / 2, o.a], [-T / 2, o.b], [1, 0]], E: [[W + T / 2, o.a], [W + T / 2, o.b], [-1, 0]] }[sd];
    var h = o.hinge === "b" ? fr[1] : fr[0], e = o.hinge === "b" ? fr[0] : fr[1], w = o.b - o.a, inn = fr[2];
    var dm = special("door", function () { return new THREE.MeshStandardMaterial({ color: col("#8a6442"), roughness: 0.55, clippingPlanes: [SK.clip] }); });
    var hm = special("doorh", function () { return new THREE.MeshStandardMaterial({ color: col("#c9ccce"), roughness: 0.3, metalness: 0.9, clippingPlanes: [SK.clip] }); });
    var piv = new THREE.Group(); piv.position.set(h[0], 0, h[1]);
    if (/balcony/i.test(o.label || "")) {   // balcony doors: white frame with glass, so they read differently from room doors
      var fm = special("bdoor", function () { return new THREE.MeshStandardMaterial({ color: col("#f7f7f4"), roughness: 0.4, clippingPlanes: [SK.clip] }); });
      var lw = w - 0.02, bar = 0.09;
      [[lw, bar, lw / 2, bar / 2], [lw, bar, lw / 2, 2.07 - bar / 2], [lw, bar, lw / 2, 0.95], [bar, 2.07, bar / 2, 1.035], [bar, 2.07, lw - bar / 2, 1.035]].forEach(function (q) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(q[0], q[1], 0.05), fm); m.position.set(q[2] + 0.01, q[3], 0); m.castShadow = m.receiveShadow = true; piv.add(m); });
      var gl = new THREE.Mesh(new THREE.BoxGeometry(lw - bar, 2.07 - bar, 0.012), WGLASS()); gl.position.set(w / 2, 1.035, 0); piv.add(gl);
    } else {
    var leaf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 2.07, 0.045), dm); leaf.position.set(w / 2, 1.035, 0); leaf.castShadow = leaf.receiveShadow = true; piv.add(leaf);
    }
    var hd = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.11), hm); hd.position.set(w - 0.1, 1.0, 0); piv.add(hd);
    var base = -Math.atan2(e[1] - h[1], e[0] - h[0]), open = -Math.atan2(inn[1], inn[0]), d = open - base;
    while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    piv.rotation.y = base; piv.userData.noCollide = true;
    piv.userData.door = { base: base, delta: d * 0.96, t: 0, center: new THREE.Vector3((h[0] + e[0]) / 2, 1, (h[1] + e[1]) / 2) };
    G.add(piv); doors.push(piv);
  }
  function addCurtain(sd, o) {   // two pleated panels on a rod across an open doorway; they gather to the sides when opened
    var fr = { N: [[o.a, -T / 2], [o.b, -T / 2], [0, 1]], S: [[o.a, D + T / 2], [o.b, D + T / 2], [0, -1]], W: [[-T / 2, o.a], [-T / 2, o.b], [1, 0]], E: [[W + T / 2, o.a], [W + T / 2, o.b], [-1, 0]] }[sd];
    var a = fr[0], b = fr[1], inn = fr[2], w = o.b - o.a, off = T / 2 + 0.07, piv = new THREE.Group();
    var cm = special("curtain", function () { return new THREE.MeshStandardMaterial({ color: col("#cdbfa8"), roughness: 1, clippingPlanes: [SK.clip] }); });
    var rm = special("crod", function () { return new THREE.MeshStandardMaterial({ color: col("#3a2a1e"), roughness: 0.4, clippingPlanes: [SK.clip] }); });
    piv.position.set(a[0] + inn[0] * off, 0, a[1] + inn[1] * off); piv.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, w + 0.24, 12), rm); rod.rotation.z = Math.PI / 2; rod.position.set(w / 2, 2.14, 0); piv.add(rod);
    var mode = SK.curtainMode || 0, full = w + 0.12, parts = mode === 1 ? [[0, full]] : mode === 2 ? [[1, full]] : [[0, full / 2], [1, full / 2]];   // [anchored at the far end?, length]
    var halves = parts.map(function (q) {
      var side = q[0], len = q[1], g = new THREE.Group(); g.position.x = side ? w + 0.06 : -0.06; piv.add(g);
      var n = Math.max(4, Math.round(len / 0.075)), st = len / n;
      for (var i = 0; i < n; i++) { var pl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 2.1, 10), cm); pl.position.set((side ? -1 : 1) * (i + 0.5) * st, 1.07, (i % 2 ? 0.012 : -0.012)); pl.castShadow = pl.receiveShadow = true; g.add(pl); }
      return g; });
    piv.userData.noCollide = true;
    piv.userData.door = { base: piv.rotation.y, delta: 0, t: 0, center: new THREE.Vector3((a[0] + b[0]) / 2, 1, (a[1] + b[1]) / 2), curtain: true, apply: function (e) { halves.forEach(function (g) { g.scale.x = 1 - (halves.length > 1 ? 0.76 : 0.8) * e; }); } };
    G.add(piv); doors.push(piv);
  }
  "NSEW".split("").forEach(function (sd) {
    G = walls[sd] = new THREE.Group(); root.add(G); var wm = WALL(), ns = (sd === "N" || sd === "S"), L = ns ? W : D, ext = ns ? T : 0;
    function seg(a, b, z0, z1, m, t0, t1) {
      if (b - a < 1e-4 || z1 - z0 < 1e-4) return; m = m || wm; t0 = t0 || 0; t1 = t1 === undefined ? T : t1; var o;
      if (sd === "N") o = box(a, -t1, b, -t0, z0, z1, m); else if (sd === "S") o = box(a, D + t0, b, D + t1, z0, z1, m); else if (sd === "W") o = box(-t1, a, -t0, b, z0, z1, m); else o = box(W + t0, a, W + t1, b, z0, z1, m);
      if (m !== wm) o.castShadow = false;
    }
    var cur = (bow && sd === "S") ? bow.to : -ext;
    r.ops.filter(function (o) { return o.wall === sd; }).sort(function (a, b) { return a.a - b.a; }).forEach(function (o) {
      seg(cur, o.a, 0, H);
      if (o.kind === "window") { var z = windowZ(o); seg(o.a, o.b, 0, z[0]); seg(o.a, o.b, z[1], H); seg(o.a, o.b, z[0], z[1], WGLASS(), 0.07, 0.09); }
      else { seg(o.a, o.b, 2.1, H); if (o.kind === "door") addDoor(sd, o); else if (o.curtain) addCurtain(sd, o); }
      cur = o.b;
    });
    seg(cur, L + ext, 0, H);
    if (bow && sd === "S") for (var i = 0; i < bowpts.length - 1; i++) {
      var a = bowpts[i + 1], b = bowpts[i], mid = (a[0] + b[0]) / 2;
      if (mid >= 1.18 && mid <= 2.13) { obox(a[0], a[1], b[0], b[1], T, 0, 1.15, wm); obox(a[0], a[1], b[0], b[1], T, 2.1, H, wm); var gl = obox(a[0], a[1] + 0.07, b[0], b[1] + 0.07, 0.02, 1.15, 2.1, WGLASS()); gl.castShadow = false; }
      else obox(a[0], a[1], b[0], b[1], T, 0, H, wm);
    }
  });
  var free = new THREE.Group(); root.add(free);
  (r.cols || []).forEach(function (c) {   // a column on a wall hides together with that wall; a free-standing one always shows
    var sd = null;
    if (c[2] >= c[3]) sd = c[1] < 0.05 ? "N" : (D - c[1] - c[3] < 0.05 ? "S" : null); else sd = c[0] < 0.05 ? "W" : (W - c[0] - c[2] < 0.05 ? "E" : null);
    G = sd ? walls[sd] : free; box(c[0], c[1], c[0] + c[2], c[1] + c[3], 0, H, COLM());
  });
  var label = null;
  opt.items.forEach(function (it) {
    G = new THREE.Group(); if (it.n) label = it; G.userData.item = it.n ? it : label; root.add(G); room.buildItem(it);
  });
  root.userData.walls = walls; root.userData.doors = doors; return root;
};
SK.box = function (group, x0, y0, x1, y1, z0, z1, m) { G = group; return box(x0, y0, x1, y1, z0, z1, m); };
SK.mat = mat; SK.wallMat = WALL;
})();
