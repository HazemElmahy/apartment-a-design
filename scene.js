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
// Wall tile patterns, drawn once on a canvas and repeated in real metres (see retile): [period width, period height] in metres
var TILEDEF = { large: [1.2, 0.6], brick: [0.6, 0.6], square: [0.3, 0.3], strip: [1.2, 0.6] };
function tileTex(kind) {
  return special("tiletex" + kind, function () {
    var d = TILEDEF[kind], c = document.createElement("canvas"), PX = 512 / 1.2; c.width = Math.round(d[0] * PX); c.height = Math.round(d[1] * PX);
    var x = c.getContext("2d"), Wp = c.width, Hp = c.height, rnd = seeded(kind.length * 977 + 5), grout = "#aaa69d";
    x.fillStyle = grout; x.fillRect(0, 0, Wp, Hp);
    function tile(x0, y0, w, h, g) { var v = 244 + Math.round(rnd() * 11); x.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; x.fillRect(x0 + g / 2, y0 + g / 2, w - g, h - g); }
    if (kind === "large") { tile(0, 0, Wp, Hp, 2.5); x.strokeStyle = "rgba(120,120,125,.10)"; x.lineWidth = 1.5; for (var i = 0; i < 7; i++) { x.beginPath(); var sy = rnd() * Hp; x.moveTo(0, sy); x.bezierCurveTo(Wp * 0.3, sy + (rnd() - 0.5) * 90, Wp * 0.6, sy + (rnd() - 0.5) * 90, Wp, sy + (rnd() - 0.5) * 60); x.stroke(); } }
    else if (kind === "brick") { tile(0, 0, Wp, Hp / 2, 3); tile(-Wp / 2, Hp / 2, Wp, Hp / 2, 3); tile(Wp / 2, Hp / 2, Wp, Hp / 2, 3); }
    else if (kind === "square") { for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) tile(a * Wp / 2, b * Hp / 2, Wp / 2, Hp / 2, 4); }
    else { var rows = 12, rh = Hp / rows; for (var r = 0; r < rows; r++) { var px = -rnd() * 120; while (px < Wp) { var len = 70 + rnd() * 170; tile(px, r * rh, len, rh, 3); if (px < 0) tile(px + Wp, r * rh, len, rh, 3); px += len; } } }
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / d[0], 1 / d[1]); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  });
}
function retile(me, ns) {   // give a wall box texture coordinates in metres: along the wall and up, so the pattern runs through every segment
  var g = me.geometry, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, P = me.position;
  for (var i = 0; i < p.count; i++) { var X = p.getX(i) + P.x, Y = p.getY(i) + P.y, Z = p.getZ(i) + P.z, al = ns ? X : Z, ac = ns ? Z : X, na = Math.abs(ns ? n.getX(i) : n.getZ(i)), ny = Math.abs(n.getY(i));
    if (ny > 0.5) uv.setXY(i, al, ac); else if (na > 0.5) uv.setXY(i, ac, Y); else uv.setXY(i, al, Y); }
  uv.needsUpdate = true;
}
var WALL = function (c, tile) { c = c || "#f1ede4"; if (tile && TILEDEF[tile]) return special("wall" + c + "|" + tile, function () { return new THREE.MeshStandardMaterial({ color: col(c), map: tileTex(tile), roughness: 0.3, clippingPlanes: [SK.clip], side: THREE.DoubleSide }); });
  return special("wall" + c, function () { return new THREE.MeshStandardMaterial({ color: col(c), roughness: 0.9, clippingPlanes: [SK.clip], side: THREE.DoubleSide }); }); };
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

function prop(me) { me.userData.prop = 1; return me; }   // a small loose thing that can be picked up and thrown in walk mode
function books(r, z, fill) {
  var lx = longx(r), L = lx ? r[2] - r[0] : r[3] - r[1], p = 0.03;
  while (p < L * fill) {
    var w = uni(0.03, 0.06), h = uni(0.19, 0.27), m = mat(pick(BOOKS), 0.7);
    if (rng() < 0.12) { p += uni(0.05, 0.15); continue; }
    if (lx) prop(box(r[0] + p, r[1] + 0.03, r[0] + p + w, r[3] - 0.03, z, z + h, m)); else prop(box(r[0] + 0.03, r[1] + p, r[2] - 0.03, r[1] + p + w, z, z + h, m));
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
  if (it.face) return it.face;   // set where the shape alone cannot tell, such as a square piece in a corner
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
  var r = this.rect(it), self = this; rbox(r, 0, 0.5, WOOD());
  this.local(it, this.front(it), function (W, D) { [[0.02, 0.245], [0.255, 0.48]].forEach(function (z) { ldrawer(self, -W / 2, W / 2, z[0], z[1], -D / 2, D, WOOD(), function () { box(-0.05, -0.03, 0.05, -0.018, (z[0] + z[1]) / 2 - 0.006, (z[0] + z[1]) / 2 + 0.006, DARK()); }); }); });
  var cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2; cyl(cx, cy, 0.05, 0.05, 0.5, 0.72, DARK());
  var sh = cyl(cx, cy, 0.11, 0.11, 0.72, 0.9, special("lamp", function () { return new THREE.MeshStandardMaterial({ color: col("#fff1cf"), emissive: col("#ffe2a0"), emissiveIntensity: 0.9, roughness: 0.6 }); })); sh.castShadow = false;
};
function seams2(r, f, z) { rbox(push(sideRect(r, f, 0.004), f, 0.003), z - 0.005, z + 0.005, DARK()); }
P.wardrobe = function (it) {   // hinged doors, or sliding ones, open when tapped; clothes on a rail inside
  var r = this.rect(it), f = this.front(it), n = it.n.toLowerCase(), h = n.indexOf("fitted") >= 0 ? 2.7 : 2.4, self = this, bm = mat("#e9e2d3", 0.55);
  rbox(r, 0, h, bm); var sliding = n.indexOf("sliding") >= 0;
  this.local(it, f, function (W, D) {
    var nd = Math.max(2, Math.round(W / (sliding ? 1.0 : 0.6))), w = W / nd, zf = -D / 2, mid = Math.floor(nd / 2);
    for (var i = 0; i < nd; i++) (function (i) { var xa = -W / 2 + i * w, xb = xa + w, mir = sliding ? i === 1 : (nd >= 6 && (i === mid - 1 || i === mid));
      lcavity(xa, xb, 0.05, h - 0.03, zf, [0.4, h - 0.32]); box(xa + 0.03, zf - 0.008, xb - 0.03, zf - 0.004, h - 0.42, h - 0.4, STEEL());
      for (var c = 0; c < 4; c++) { var cx0 = xa + 0.07 + c * (w - 0.14) / 4; box(cx0, zf - 0.007, cx0 + (w - 0.14) / 4 - 0.02, zf - 0.003, h - 1.25 - (c % 2) * 0.25, h - 0.43, mat(BOOKS[(i * 3 + c) % BOOKS.length], 0.9)); }
      if (sliding) lslide(self, xa, xb, 0.05, h - 0.03, zf, i % 2 ? -1 : 1, i % 2, bm, function () { if (mir) box(xa + 0.03, -0.036, xb - 0.03, -0.03, 0.1, h - 0.1, MIRROR()); else lhandle(i % 2 ? xb - 0.05 : xa + 0.05, 0.95, 1.25); });
      else ldoor(self, xa, xb, 0.05, h - 0.03, zf, i % 2 === 0, bm, function (sg, ww) { if (mir) box(Math.min(sg * 0.03, sg * (ww - 0.03)), -0.036, Math.max(sg * 0.03, sg * (ww - 0.03)), -0.03, 0.1, h - 0.1, MIRROR()); else lhandle(sg * (ww - 0.04), 0.95, 1.25); });
    })(i);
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
  var bm = n.indexOf("towel") >= 0 ? WHITE() : mat("#d8c7a8", 0.5), zb = h > 0.5 ? 0.04 : 0; rbox(r, zb, h, bm);
  this.local(it, f, function (W, D) {   // low units get drawers, taller ones hinged doors; each opens when tapped
    var nu = Math.max(2, Math.round(W / 0.5)), w = W / nu, zf = -D / 2;
    for (var i = 0; i < nu; i++) (function (i) { var xa = -W / 2 + i * w, xb = xa + w;
      if (h <= 0.5) ldrawer(self, xa, xb, zb + 0.02, h - 0.02, zf, D, bm, function () { box((xa + xb) / 2 - 0.06, -0.03, (xa + xb) / 2 + 0.06, -0.018, h - 0.09, h - 0.078, mat("#3b3a37", 0.4, 0.5)); });
      else { lcavity(xa, xb, zb + 0.02, h - 0.02, zf, [(zb + h) / 2]); ldoor(self, xa, xb, zb + 0.02, h - 0.02, zf, i % 2 === 0, bm, function (sg, ww) { lhandle(sg * (ww - 0.04), h - 0.3, h - 0.1); }); }
    })(i);
  });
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
  var r = this.rect(it), ew = (f === "E" || f === "W"), G0 = G, tw = this.touching(it), pos = { N: "E", S: "W", E: "S", W: "N" }[f];
  LOC = { hw: (ew ? it.d : it.w) / 2, pos: tw.indexOf(pos) >= 0, neg: tw.indexOf(OPP[pos]) >= 0 };   // a door hinged at an end that is on a wall opens a little less, so it stops at the wall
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
  var H = it.H || 2.0, self = this;
  this.local(it, this.front(it), function (W, D) {
    var k = D / 2, cr = mat("#efe8d8", 0.35), gold = mat("#c9a24a", 0.3, 0.9), z0 = 0.12, zd = 0.46, r2 = seeded(11);
    [[-W / 2 + 0.07, -k + 0.07], [W / 2 - 0.07, -k + 0.07], [-W / 2 + 0.07, k - 0.06], [W / 2 - 0.07, k - 0.06], [0, -k + 0.07]].forEach(function (q) { cyl(q[0], q[1], 0.02, 0.02, 0, z0 + 0.01, gold); });
    box(-W / 2, -k + 0.02, W / 2, k, z0, zd, cr, 0.02);                                      // drawer base
    box(-W / 2, k - 0.03, W / 2, k, zd, H - 0.05, cr);                                        // back
    box(-W / 2, -k, -W / 2 + 0.09, k, zd, H - 0.05, cr, 0.04); box(W / 2 - 0.09, -k, W / 2, k, zd, H - 0.05, cr, 0.04);   // rounded side posts
    box(-W / 2 - 0.01, -k - 0.01, W / 2 + 0.01, k, H - 0.07, H, cr, 0.03);                    // top
    [-1, 1].forEach(function (sg) { var xa = Math.min(sg * 0.02, sg * (W / 2 - 0.03)), xb = Math.max(sg * 0.02, sg * (W / 2 - 0.03));   // two drawers and two glass doors, each opens when tapped
      ldrawer(self, xa, xb, z0 + 0.04, zd - 0.04, -k + 0.03, D - 0.06, mat("#e6dece", 0.4), function () { box(sg * (W / 4) - 0.07, -0.042, sg * (W / 4) + 0.07, -0.024, 0.3, 0.315, DARK()); });
      var G0 = G, g = G = new THREE.Group(); g.position.set(sg * (W / 2 - 0.09), 0, -k + 0.015); G0.add(g);
      var gl = box(Math.min(0, -sg * (W / 2 - 0.092)), -0.01, Math.max(0, -sg * (W / 2 - 0.092)), 0, zd, H - 0.07, GLASS()); gl.castShadow = false; box(-sg * (W / 2 - 0.092) - 0.004, -0.016, -sg * (W / 2 - 0.092) + 0.004, 0, zd, H - 0.07, STEEL());
      opener(self, g, function (e) { g.rotation.y = -sg * 1.6 * e; }); G = G0; });
    var lamp = special("lamp", function () { return new THREE.MeshStandardMaterial({ color: col("#fff1cf"), emissive: col("#ffe2a0"), emissiveIntensity: 0.9, roughness: 0.6 }); });
    box(-W / 2 + 0.12, -k + 0.06, W / 2 - 0.12, k - 0.06, H - 0.08, H - 0.07, lamp).castShadow = false;
    var china = [mat("#f4f1ea", 0.3), mat("#d9c07a", 0.3, 0.7), mat("#dfeef2", 0.1)], n = 4, step = (H - 0.1 - zd) / n;
    for (var i = 0; i < n; i++) { var z = zd + i * step; if (i) { var sh = box(-W / 2 + 0.09, -k + 0.03, W / 2 - 0.09, k - 0.03, z - 0.008, z, GLASS()); sh.castShadow = false; }
      for (var x = -W / 2 + 0.2; x < W / 2 - 0.15; x += 0.16 + r2() * 0.1) { var m = china[Math.floor(r2() * 3)], hh = 0.06 + r2() * 0.14, rr = 0.03 + r2() * 0.035; prop(cyl(x, (r2() - 0.5) * 0.12, rr, rr, z, z + hh, m)); if (r2() < 0.35) prop(sphere(x, 0, z + hh + rr * 0.6, rr * 0.8, m)); } }
  });
};
P.shoecab = function (it) {   // slim cabinet with tilting drawers, on legs, wooden top with a vase and a frame
  var H = it.H || 1.2, n = it.tilt || 3, self = this;
  this.local(it, this.front(it), function (W, D) {
    var k = D / 2, hh = (H - 0.2) / n, front = mat("#f1ece2", 0.5);
    [[-W / 2 + 0.05, -k + 0.06], [W / 2 - 0.05, -k + 0.06], [-W / 2 + 0.05, k - 0.04], [W / 2 - 0.05, k - 0.04]].forEach(function (q) { cyl(q[0], q[1], 0.018, 0.018, 0, 0.13, WOOD()); });
    box(-W / 2, -k + 0.03, W / 2, k, 0.12, H - 0.03, WHITE(), 0.008); box(-W / 2 - 0.01, -k, W / 2 + 0.01, k, H - 0.03, H, WOOD());
    for (var i = 0; i < n; i++) (function (i) { var z0 = 0.16 + i * hh; lcavity(-W / 2 + 0.03, W / 2 - 0.03, z0, z0 + hh - 0.05, -k + 0.03, []);
      var G0 = G, g = G = new THREE.Group(); g.position.set(0, z0, -k); G0.add(g);   // each drawer tilts out when tapped, shoes inside
      box(-W / 2 + 0.03, -0.025, W / 2 - 0.03, 0, 0, hh - 0.05, front, 0.006); box(-0.07, -0.05, 0.07, -0.035, hh - 0.13, hh - 0.112, WOOD());
      box(-W / 2 + 0.05, 0, W / 2 - 0.05, 0.13, 0, 0.012, mat("#d9d2c2", 0.7)); [-1, 1].forEach(function (sg) { box(sg * W / 4 - 0.09, 0.005, sg * W / 4 - 0.01, 0.1, 0.012, 0.2, mat(sg < 0 ? "#3a3f45" : "#8c5a3c", 0.7), 0.02); box(sg * W / 4 + 0.01, 0.005, sg * W / 4 + 0.09, 0.1, 0.012, 0.2, mat(sg < 0 ? "#3a3f45" : "#8c5a3c", 0.7), 0.02); });
      g.rotation.x = -0.16; opener(self, g, function (e) { g.rotation.x = -0.16 - 0.75 * e; }); G = G0; })(i);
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
  var self = this;
  this.local(it, this.front(it), function (W, D) {
    var k = D / 2, wd = mat("#c9a57a", 0.5), sl = mat("#b8915f", 0.5);
    [[-W / 2 + 0.05, -k + 0.05], [W / 2 - 0.05, -k + 0.05], [-W / 2 + 0.05, k - 0.05], [W / 2 - 0.05, k - 0.05]].forEach(function (q) { cyl(q[0], q[1], 0.02, 0.02, 0, 0.1, WOOD()); });
    box(-W / 2, -k + 0.012, W / 2, k, 0.09, 0.36, wd);
    for (var x = -W / 2 + 0.02; x < W / 2 - 0.01; x += 0.034) box(x - 0.009, -k, x + 0.009, -k + 0.014, 0.1, 0.35, sl);
    box(-0.08, -k - 0.004, 0.08, -k + 0.02, 0.29, 0.315, DARK());
    box(-W / 2 + 0.02, -k + 0.03, W / 2 - 0.02, k - 0.02, 0.358, 0.363, mat("#3a3530", 0.8)); box(-W / 2 + 0.06, -k + 0.07, -0.02, k - 0.06, 0.363, 0.368, mat("#8fa6a0", 0.95)); box(0.04, -k + 0.08, W / 2 - 0.08, k - 0.08, 0.363, 0.368, mat("#d9c9a8", 0.95));   // inside: dark well with a folded throw and a cushion
    var G0 = G, g = G = new THREE.Group(); g.position.set(0, 0.37, k); G0.add(g); box(-W / 2 - 0.005, -D, W / 2 + 0.005, 0, 0, 0.1, mat("#b9a98f", 0.95), 0.04);   // the padded seat is the lid: it lifts when tapped
    opener(self, g, function (e) { g.rotation.x = 1.2 * e; }); G = G0;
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
P.tv = function (it) { var small = (it.s || "").indexOf("43") >= 0, hm = /×\s*(\d+)/.exec(it.s || ""), h = it.tvh || (hm && !small ? +hm[1] / 100 : 0), zc = 1.08;   // it.tvh: screen height in metres, centred 108 cm above the floor
  rbox(this.rect(it), h ? zc - h / 2 : small ? 1.25 : 0.68, h ? zc + h / 2 : small ? 1.8 : 1.51, mat("#0c0d10", 0.12)); };
P.mirror = function (it) { var n = it.n.toLowerCase(), z = n.indexOf("standing") >= 0 ? [0.05, 1.75] : n.indexOf("above") >= 0 ? [1.0, 1.9] : [0.1, 2.1]; rbox(this.rect(it), z[0], z[1], MIRROR()); };
function tintGroup(g, hex) {   // recolour a piece: its largest plain surface (body, upholstery) takes the chosen colour, details keep theirs
  var area = {}, mats = {}, bb = new THREE.Box3(), sz = new THREE.Vector3();
  g.updateMatrixWorld(true); g.traverse(function (o) { var m = o.material; if (!o.isMesh || !m || !m.isMeshStandardMaterial || m.transparent || m.metalness > 0.6 || (m.emissiveIntensity > 0 && m.emissive && m.emissive.getHex() > 0)) return;
    bb.setFromObject(o); bb.getSize(sz); area[m.uuid] = (area[m.uuid] || 0) + 2 * (sz.x * sz.y + sz.y * sz.z + sz.x * sz.z); mats[m.uuid] = m; });
  var best = null; Object.keys(area).forEach(function (k) { if (!best || area[k] > area[best]) best = k; }); if (!best) return;
  var src = mats[best], nm = special("tint" + best + hex, function () { var c = src.clone(); c.color = col(hex); return c; });
  g.traverse(function (o) { if (o.isMesh && o.material === src) o.material = nm; });
}
var LOC = { hw: 0, pos: false, neg: false };
function swing(left, xh, full) { return (left ? LOC.neg && xh < -LOC.hw + 0.06 : LOC.pos && xh > LOC.hw - 0.06) ? Math.min(full, 1.45) : full; }
function opener(self, g, apply) {   // a part that moves or switches only when it is tapped
  g.userData.door = { base: 0, delta: 0, t: 0, manual: true, center: new THREE.Vector3(), apply: apply }; g.userData.noCollide = true; (self.openers = self.openers || []).push(g);
}
var WATER = function () { return special("water", function () { return new THREE.MeshStandardMaterial({ color: col("#a9d8ee"), roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false, clippingPlanes: [SK.clip] }); }); };
function tapGroup(self, build, streams) {   // a tap or shower: tapping it runs the water. streams: [x, y, radius, zBottom, zTop]
  var G0 = G, g = G = new THREE.Group(); G0.add(g); build();
  var ws = streams.map(function (q) { var w = cyl(q[0], q[1], q[2], q[2], q[3], q[4], WATER()); w.castShadow = w.receiveShadow = false; w.visible = false; w.userData.q = q; return w; });
  opener(self, g, function (e) { ws.forEach(function (w) { var q = w.userData.q; w.visible = e > 0.02; w.scale.y = Math.max(0.02, e); w.position.y = q[4] - (q[4] - q[3]) * e / 2; }); }); G = G0;
}
// doors and drawers for furniture drawn in a piece's own frame (P.local): x along the front, the front face at depth zf, opening towards -z
function lcavity(xa, xb, z0, z1, zf, shelves) { box(xa + 0.012, zf - 0.003, xb - 0.012, zf, z0 + 0.012, z1 - 0.012, mat("#3a3530", 0.8)); (shelves || []).forEach(function (z) { box(xa + 0.012, zf - 0.005, xb - 0.012, zf, z, z + 0.014, mat("#8d8474", 0.7)); }); }
function ldoor(self, xa, xb, z0, z1, zf, left, m, extra) {
  var G0 = G, g = new THREE.Group(), gi = G = new THREE.Group(), sg = left ? 1 : -1, w = xb - xa, mx = swing(left, left ? xa : xb, 1.7); g.position.set(left ? xa : xb, 0, zf - 0.03); gi.position.z = 0.03; g.add(gi); G0.add(g);   // the hinge is on the outer face, so the open door's thickness stays on its own side
  box(Math.min(sg * 0.002, sg * (w - 0.002)), -0.03, Math.max(sg * 0.002, sg * (w - 0.002)), 0, z0, z1, m, 0.003); if (extra) extra(sg, w);
  opener(self, g, function (e) { g.rotation.y = sg * mx * e; }); G = G0;
}
function ldrawer(self, xa, xb, z0, z1, zf, dep, m, extra) {
  var G0 = G, g = G = new THREE.Group(), tm = mat("#e4dccb", 0.6); g.position.set(0, 0, zf); G0.add(g);
  box(xa + 0.002, -0.018, xb - 0.002, 0, z0 + 0.002, z1 - 0.002, m, 0.003);
  box(xa + 0.02, 0, xb - 0.02, dep - 0.06, z0 + 0.02, z0 + 0.03, tm); box(xa + 0.02, 0, xa + 0.03, dep - 0.06, z0 + 0.02, z1 - 0.03, tm); box(xb - 0.03, 0, xb - 0.02, dep - 0.06, z0 + 0.02, z1 - 0.03, tm); box(xa + 0.02, dep - 0.07, xb - 0.02, dep - 0.06, z0 + 0.02, z1 - 0.03, tm);
  if (extra) extra(); opener(self, g, function (e) { g.position.z = zf - (dep - 0.1) * e; }); G = G0;
}
function lslide(self, xa, xb, z0, z1, zf, dir, layer, m, extra) {   // sliding door: moves sideways over its neighbour
  var G0 = G, g = G = new THREE.Group(); g.position.set(0, 0, zf - layer * 0.034); G0.add(g);
  box(xa + 0.002, -0.03, xb - 0.002, 0, z0, z1, m, 0.003); if (extra) extra();
  opener(self, g, function (e) { g.position.x = dir * (xb - xa - 0.06) * e; }); G = G0;
}
function lhandle(x, z0, z1) { box(x - 0.006, -0.052, x + 0.006, -0.03, z0, z1, mat("#3b3a37", 0.4, 0.5), 0.004); }
P.worktop = function (it) {   // base cabinets with hinged doors under a stone top; wall cabinets where the back is on a solid wall
  // it.corner: the end (N/S/E/W) hidden behind another run of the same L; it.join: the end where the wall cabinets reach over to meet that run; it.noup: no wall cabinets
  var self = this, f = this.front(it), back = OPP[f], up = !it.noup && this.touching(it).indexOf(back) >= 0 && back !== "E";
  var sgn = function (side) { return side ? (({ N: { W: -1, E: 1 }, S: { W: 1, E: -1 }, E: { S: 1, N: -1 }, W: { N: 1, S: -1 } })[f][side] || 0) : 0; }, cs = sgn(it.corner), js = sgn(it.join);
  this.local(it, f, function (W, D) {
    var B = D / 2, hw = W / 2, cab = mat("#e6e1d6", 0.5), inn = mat("#cfc8ba", 0.7), blk = mat("#17181a", 0.4), UD = 0.35;
    function bx(x0, x1, u0, u1, z0, z1, m, bv) { return box(x0, B - u1, x1, B - u0, z0, z1, m, bv); }
    function run(x0, x1, dep, z0, z1, low) {   // an open carcass with a shelf, closed by doors that swing out when tapped
      bx(x0, x1, 0, 0.018, z0, z1, inn); bx(x0, x1, 0, dep - 0.02, z0, z0 + 0.018, inn); bx(x0, x1, 0, dep - 0.02, z1 - 0.018, z1, inn); bx(x0, x1, 0.018, dep - 0.04, (z0 + z1) / 2 - 0.009, (z0 + z1) / 2 + 0.009, inn);
      var n = Math.max(1, Math.round((x1 - x0) / 0.5)), w = (x1 - x0) / n, i;
      for (i = 0; i <= n; i++) { var xx = x0 + i * w; bx(Math.max(x0, xx - 0.009), Math.min(x1, xx + 0.009), 0, dep - 0.02, z0, z1, inn); }
      for (i = 0; i < n; i++) (function (i) { var sg = i % 2 === 0 ? 1 : -1, G0 = G, dg = new THREE.Group(), di = G = new THREE.Group(), xh = sg > 0 ? x0 + i * w : x0 + (i + 1) * w, mx = swing(sg > 0, xh, 1.75); dg.position.set(xh, 0, B - dep); di.position.z = 0.02; dg.add(di); G0.add(dg);
        var a = sg * 0.002, b = sg * (w - 0.002), hx = sg * (w - 0.05);
        box(Math.min(a, b), -0.02, Math.max(a, b), 0, z0 + 0.002, z1 - 0.002, cab, 0.003);
        if (low) box(hx - 0.006, -0.045, hx + 0.006, -0.02, z1 - 0.3, z1 - 0.07, blk, 0.004); else box(hx - 0.006, -0.045, hx + 0.006, -0.02, z0 + 0.07, z0 + 0.3, blk, 0.004);
        opener(self, dg, function (e) { dg.rotation.y = sg * mx * e; }); G = G0; })(i);
    }
    bx(-hw, hw, 0, D - 0.06, 0, 0.1, blk);
    var b0 = -hw + (cs < 0 ? D : 0), b1 = hw - (cs > 0 ? D : 0);
    if (cs) bx(cs < 0 ? -hw : b1, cs < 0 ? b0 : hw, 0, D - 0.02, 0.1, 0.86, cab);
    run(b0, b1, D, 0.1, 0.86, true);
    bx(-hw, hw, 0, D, 0.86, 0.9, mat("#3b3f44", 0.25));
    if (up) {
      var u0 = -hw - (js < 0 ? D - UD : 0), u1 = hw + (js > 0 ? D - UD : 0), d0 = u0 + (cs < 0 ? UD : 0), d1 = u1 - (cs > 0 ? UD : 0);
      if (cs) bx(cs < 0 ? u0 : d1, cs < 0 ? d0 : u1, 0, UD - 0.02, 1.45, 2.2, cab);
      run(d0, d1, UD, 1.45, 2.2, false);
    }
  });
};
P.sink = function (it) {
  var r = this.rect(it), f = this.front(it); rbox(inset(r, 0.02), 0.895, 0.906, STEEL()); rbox(inset(r, 0.07), 0.9, 0.909, mat("#5d6266", 0.3, 0.9));
  var b = sideRect(r, OPP[f], 0.06), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, d = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }[f];
  tapGroup(this, function () { cyl(cx, cy, 0.015, 0.015, 0.9, 1.18, STEEL()); box(Math.min(cx, cx + d[0] * 0.16) - 0.012, Math.min(cy, cy + d[1] * 0.16) - 0.012, Math.max(cx, cx + d[0] * 0.16) + 0.012, Math.max(cy, cy + d[1] * 0.16) + 0.012, 1.16, 1.18, STEEL()); }, [[cx + d[0] * 0.16, cy + d[1] * 0.16, 0.007, 0.908, 1.16]]);
};
P.wm = function (it) {
  var r = this.rect(it), f = this.front(it), q = r;
  if (/top.load/i.test(it.n)) {   // top loader: lid on top, control panel along the back
    rbox(r, 0, 0.88, WHITE(), 0.012); var lr = inset(shrink(r, OPP[f], 0.13), 0.04), bk = OPP[f], ns = f === "N" || f === "S", lx = ns ? (lr[0] + lr[2]) / 2 : (bk === "E" ? lr[2] : lr[0]), ly = ns ? (bk === "S" ? lr[3] : lr[1]) : (lr[1] + lr[3]) / 2, G0 = G, lg = G = new THREE.Group(); lg.position.set(lx, 0.882, ly); G0.add(lg);   // lid lifts when tapped
    box(lr[0] - lx, lr[1] - ly, lr[2] - lx, lr[3] - ly, 0, 0.015, mat("#c9ced2", 0.25), 0.006);
    opener(this, lg, function (e) { if (ns) lg.rotation.x = (f === "N" ? 1 : -1) * 1.5 * e; else lg.rotation.z = (f === "E" ? 1 : -1) * 1.5 * e; }); G = G0;
    cyl((lr[0] + lr[2]) / 2, (lr[1] + lr[3]) / 2, 0.19, 0.19, 0.879, 0.882, mat("#2a2f33", 0.3, 0.6)); cyl((lr[0] + lr[2]) / 2, (lr[1] + lr[3]) / 2, 0.21, 0.21, 0.878, 0.881, STEEL());
    rbox(sideRect(r, OPP[f], 0.12), 0.88, 0.96, WHITE(), 0.01); rbox(push(inset2(sideRect(r, OPP[f], 0.01), f, 0.06), f, 0.115), 0.9, 0.945, mat("#30363b", 0.2)); return; }
  if (it.n.toLowerCase().indexOf("under") >= 0) { q = push(sideRect(inset(r, 0.01), f, 0.04), f, 0.022); rbox(q, 0.02, 0.84, WHITE()); }
  else rbox(r, 0, 0.85, WHITE(), 0.01);
  disc(q, f, 0.42, 0.21, STEEL()); disc(push(q, f, 0.006), f, 0.42, 0.17, mat("#30363b", 0.15));
};
P.gaspipe = function (it) {   // surface gas pipe on a wall: it.pipe is a list of runs, each a list of [along, height] points
  var r = this.rect(it), ns = (r[2] - r[0]) > (r[3] - r[1]), c = ns ? (r[1] + r[3]) / 2 : (r[0] + r[2]) / 2, e = 0.012, m = mat("#d8b02a", 0.45, 0.3);
  (it.pipe || []).forEach(function (run) { for (var i = 1; i < run.length; i++) { var a = run[i - 1], b = run[i], a0 = Math.min(a[0], b[0]) - e, a1 = Math.max(a[0], b[0]) + e, z0 = Math.min(a[1], b[1]) - e, z1 = Math.max(a[1], b[1]) + e;
    if (ns) box(a0, c - e, a1, c + e, z0, z1, m, 0.008); else box(c - e, a0, c + e, a1, z0, z1, m, 0.008); } });
};
P.heater = function (it) {   // electric water heater: a white tank hung on the wall, pipes down from its base
  var r = this.rect(it), cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, rad = Math.min(r[2] - r[0], r[3] - r[1]) / 2;
  cyl(cx, cy, rad, rad, 1.5, 2.2, WHITE()); cyl(cx, cy, rad - 0.02, rad - 0.02, 1.47, 1.5, mat("#c9ced2", 0.4)); cyl(cx, cy, rad - 0.02, rad - 0.02, 2.2, 2.23, mat("#c9ced2", 0.4));
  [-0.07, 0.07].forEach(function (d) { cyl(cx, cy + d, 0.011, 0.011, 1.3, 1.47, STEEL()); });
  cyl(cx - rad + 0.01, cy, 0.02, 0.02, 1.62, 1.66, mat("#d0483a", 0.4));
};
P.cooker = function (it) {
  var r = this.rect(it), f = this.front(it), back = OPP[f], cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
  if (Math.max(r[2] - r[0], r[3] - r[1]) >= 0.85) {   // 90 cm five-burner range: black body on feet, steel top, raised lid at the back, hood above
    var ns = f === "N" || f === "S", blk = mat("#17181a", 0.35), gl = mat("#0b0c0d", 0.08), dk = mat("#2b2e31", 0.5), d = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }[f];
    var sl = function (q, a0, a1) { return ns ? [cx + a0, q[1], cx + a1, q[3]] : [q[0], cy + a0, q[2], cy + a1]; }, pt = function (al, dp) { return ns ? [cx + al, cy + d[1] * dp] : [cx + d[0] * dp, cy + al]; };
    [[-0.4, -0.22], [-0.4, 0.22], [0.4, -0.22], [0.4, 0.22]].forEach(function (p) { var c = pt(p[0], p[1]); cyl(c[0], c[1], 0.022, 0.022, 0, 0.05, blk); });
    rbox(r, 0.05, 0.835, blk, 0.006); rbox(r, 0.835, 0.85, STEEL(), 0.004);
    [[-0.3, -0.13, 0.05], [-0.3, 0.14, 0.04], [0, 0, 0.065], [0.3, -0.13, 0.04], [0.3, 0.14, 0.05]].forEach(function (p) { var c = pt(p[0], p[1]);
      cyl(c[0], c[1], p[2], p[2], 0.85, 0.862, dk); cyl(c[0], c[1], p[2] * 0.55, p[2] * 0.55, 0.862, 0.872, mat("#0f1011", 0.4)); });
    [-0.3, 0, 0.3].forEach(function (al) { var g = inset(sl(shrink(shrink(r, f, 0.05), back, 0.05), al - 0.14, al + 0.14), 0); [0, 1].forEach(function (k) {   // cast grates: a frame of thin bars over each burner group
        var e = sideRect(g, k ? f : back, 0.012); rbox(e, 0.868, 0.88, blk); var m = ns ? [g[0] + k * 0.268, g[1], g[0] + k * 0.268 + 0.012, g[3]] : [g[0], g[1] + k * 0.268, g[2], g[1] + k * 0.268 + 0.012]; rbox(m, 0.868, 0.88, blk); });
      rbox(ns ? [g[0] + 0.134, g[1], g[0] + 0.146, g[3]] : [g[0], g[1] + 0.134, g[2], g[1] + 0.146], 0.868, 0.88, blk); });
    var fr = push(sideRect(r, f, 0.01), f, 0.008);
    rbox(push(sl(fr, -0.35, 0.35), f, -0.007), 0.22, 0.6, mat("#3a3d40", 0.6)); [0.32, 0.46].forEach(function (z) { rbox(push(sl(fr, -0.34, 0.34), f, -0.005), z, z + 0.008, STEEL()); });
    var dr = sl(fr, -0.37, 0.37), hr = push(sl(fr, -0.36, 0.36), f, 0.03), px = (dr[0] + dr[2]) / 2, py = (dr[1] + dr[3]) / 2, G0 = G, dg = G = new THREE.Group(); dg.position.set(px, 0.2, py); G0.add(dg);   // oven door drops open when tapped
    box(dr[0] - px, dr[1] - py, dr[2] - px, dr[3] - py, 0, 0.42, gl); box(hr[0] - px, hr[1] - py, hr[2] - px, hr[3] - py, 0.455, 0.475, STEEL()); box(Math.min(dr[0], hr[0]) - px, Math.min(dr[1], hr[1]) - py, Math.max(dr[2], hr[2]) - px, Math.max(dr[3], hr[3]) - py, 0.42, 0.44, blk);
    opener(this, dg, function (e) { if (ns) dg.rotation.x = (f === "S" ? 1 : -1) * 1.45 * e; else dg.rotation.z = (f === "W" ? 1 : -1) * 1.45 * e; }); G = G0;
    [-0.35, -0.2, -0.12, -0.04, 0.22, 0.31].forEach(function (al) { disc(sl(fr, al - 0.03, al + 0.03), f, 0.76, 0.024, mat("#0b0c0d", 0.3)); });
    var lr = sideRect(r, back, 0.012), lx = ns ? cx : (f === "W" ? lr[0] : lr[2]), ly = ns ? (f === "N" ? lr[1] : lr[3]) : cy, L0 = G, lg = G = new THREE.Group(); lg.position.set(lx, 0.89, ly); L0.add(lg);   // steel lid: stands open at the back, folds down over the burners when tapped
    box(lr[0] - lx, lr[1] - ly, lr[2] - lx, lr[3] - ly, 0, 0.56, STEEL());
    opener(this, lg, function (e) { if (ns) lg.rotation.x = (f === "S" ? 1 : -1) * Math.PI / 2 * e; else lg.rotation.z = (f === "W" ? 1 : -1) * Math.PI / 2 * e; }); G = L0;
    rbox(sideRect(r, back, 0.012), 0.85, 0.89, STEEL());
    var hd = sideRect(r, back, 0.5); rbox(hd, 1.5, 1.6, STEEL()); var hb = sideRect(r, back, 0.3), hc = [(hb[0] + hb[2]) / 2, (hb[1] + hb[3]) / 2]; box(hc[0] - 0.13, hc[1] - 0.13, hc[0] + 0.13, hc[1] + 0.13, 1.6, 2.5, STEEL());
    return; }
  rbox(r, 0, 0.9, STEEL()); rbox(inset(r, 0.01), 0.9, 0.912, DARK());
  [-0.14, 0.14].forEach(function (dx) { [-0.14, 0.14].forEach(function (dy) { cyl(cx + dx, cy + dy, 0.075, 0.075, 0.912, 0.925, mat("#2b2e31", 0.5)); }); });
  rbox(inset2(push(sideRect(r, f, 0.01), f, 0.012), f, 0.05), 0.15, 0.72, mat("#15171a", 0.15));
  rbox(sideRect(r, back, 0.5), 1.5, 1.6, STEEL()); var bk = sideRect(r, back, 0.3), c = [(bk[0] + bk[2]) / 2, (bk[1] + bk[3]) / 2]; box(c[0] - 0.13, c[1] - 0.13, c[0] + 0.13, c[1] + 0.13, 1.6, 2.5, STEEL());
};
function inset2(r, f, e) { return (f === "N" || f === "S") ? [r[0] + e, r[1], r[2] - e, r[3]] : [r[0], r[1] + e, r[2], r[3] - e]; }
P.tall = function (it, h, m, one) {   // fridge or upright freezer: two doors hinged on one side, each opens when tapped
  var self = this;
  this.local(it, this.front(it), function (W, D) {
    var B = D / 2, hw = W / 2, zs = h * 0.62, hm = mat("#8b9094", 0.3, 0.9), lin = mat("#eef0ef", 0.4), sh = mat("#a9b2b7", 0.3);
    function bx(x0, x1, u0, u1, z0, z1, mm, bv) { return box(x0, B - u1, x1, B - u0, z0, z1, mm, bv); }
    bx(-hw, hw, 0, D - 0.05, 0.02, h, m, 0.01); bx(-hw + 0.03, hw - 0.03, D - 0.051, D - 0.048, 0.06, h - 0.03, lin); if (!one) bx(-hw + 0.03, hw - 0.03, D - 0.05, D - 0.046, zs - 0.02, zs + 0.02, m);
    [0.22, 0.36, 0.5, 0.76, 0.88].forEach(function (k) { bx(-hw + 0.04, hw - 0.04, D - 0.05, D - 0.045, h * k, h * k + 0.012, sh); });
    (one ? [[0.02, h, 0.42, 0.72]] : [[0.02, zs - 0.006, 0.3, 0.55], [zs + 0.006, h, 0.68, 0.9]]).forEach(function (z) { var G0 = G, dg = new THREE.Group(), di = G = new THREE.Group(), mx = swing(false, hw, 1.6); dg.position.set(hw, 0, B - D); di.position.z = 0.05; dg.add(di); G0.add(dg);
      box(-W + 0.002, -0.05, 0, 0, z[0], z[1], m, 0.01); box(-W + 0.04, -0.08, -W + 0.065, -0.05, h * z[2], h * z[3], hm);
      opener(self, dg, function (e) { dg.rotation.y = -mx * e; }); G = G0; });
  });
};
P.chest = function (it) {   // chest freezer: the lid lifts when tapped
  var self = this;
  this.local(it, this.front(it), function (W, D) { var B = D / 2, hw = W / 2;
    box(-hw, -B, hw, B, 0.02, 0.8, WHITE(), 0.015); box(-hw + 0.04, -B + 0.04, hw - 0.04, B - 0.04, 0.795, 0.802, mat("#cfd6da", 0.4));
    var G0 = G, dg = G = new THREE.Group(); dg.position.set(0, 0.805, B); G0.add(dg); box(-hw, -D, hw, 0, 0, 0.055, WHITE(), 0.015); box(-0.12, -D - 0.02, 0.12, -D, 0.01, 0.035, mat("#8b9094", 0.3, 0.9));
    opener(self, dg, function (e) { dg.rotation.x = 1.15 * e; }); G = G0; });
};
P.bar = function (it) { var r = this.rect(it), ab = sidesOf(this.front(it)); rbox(r, 0.98, 1.02, WOOD()); ab.forEach(function (sd) { rbox(sideRect(inset(r, 0.15), sd, 0.03), 0.7, 0.98, DARK()); }); };
P.shower = function (it) {
  var r = this.rect(it), t = this.touching(it); rbox(r, 0, 0.05, WHITE(), 0.01);
  "NSEW".split("").forEach(function (sd) { if (t.indexOf(sd) < 0) { var g = rbox(sideRect(r, sd, 0.012), 0.05, 2.0, GLASS()); g.castShadow = false; } });
  var w = t.indexOf("W") >= 0, cx = w ? r[0] + 0.08 : r[2] - 0.08, cy = t.indexOf("N") >= 0 ? r[1] + 0.08 : r[3] - 0.08;
  tapGroup(this, function () { cyl(cx, cy, 0.012, 0.012, 0.9, 2.1, STEEL()); cyl(cx + (w ? 0.15 : -0.15), cy + 0.1, 0.11, 0.11, 2.08, 2.1, STEEL()); }, [[cx + (w ? 0.15 : -0.15), cy + 0.1, 0.1, 0.055, 2.08]]); rbox(inset(r, 0.3), 0.05, 0.053, mat("#c9cdd0", 0.3));
};
P.toilet = function (it) {   // simple close-coupled toilet: cistern on the wall, skirted D-shaped pan, soft-close lid
  var r = this.rect(it), lw = (r[2] - r[0]) > (r[3] - r[1]), tw = this.touching(it).filter(function (x) { return (x === "E" || x === "W") === lw; }), f = it.f || (tw.length ? OPP[tw[0]] : this.front(it)), hz = f === "E" || f === "W", sg = (f === "E" || f === "S") ? 1 : -1;
  var L = hz ? r[2] - r[0] : r[3] - r[1], Wd = hz ? r[3] - r[1] : r[2] - r[0], o = hz ? (sg > 0 ? r[0] : r[2]) : (sg > 0 ? r[1] : r[3]), mid = hz ? (r[1] + r[3]) / 2 : (r[0] + r[2]) / 2;
  function R(u0, u1, k) { var a = o + sg * u0, b = o + sg * u1, lo = Math.min(a, b), hi = Math.max(a, b), h = Wd * k / 2; return hz ? [lo, mid - h, hi, mid + h] : [mid - h, lo, mid + h, hi]; }
  function E(u, ru, k, z0, z1, m) { var c = o + sg * u, h = Wd * k / 2; if (hz) cyl(c, mid, ru, h, z0, z1, m); else cyl(mid, c, h, ru, z0, z1, m); }
  var w = WHITE(), cd = it.wchung ? 0.12 : 0.17, ce = cd + (L - cd) * 0.52, ru = L - ce;
  if (it.wchung) {   // wall-hung pan on a boxed-in frame that hides the cistern; flush plate on the frame
    var fm = mat("#b7b9ba", 0.6), fk = 0.5 / Wd;
    rbox(R(0, cd, fk), 0, 1.15, fm, 0.004); rbox(R(-0.002, cd + 0.002, fk), 0.575, 0.579, mat("#a3a5a6", 0.6)); rbox(R(cd, cd + 0.012, 0.24 / Wd), 0.93, 1.08, w, 0.004);
    rbox(R(cd + 0.012, cd + 0.017, 0.045 / Wd).map(function (v, n) { return v + (((hz ? n % 2 === 1 : n % 2 === 0)) ? -0.045 : 0); }), 0.985, 1.03, STEEL()); rbox(R(cd + 0.012, cd + 0.017, 0.045 / Wd).map(function (v, n) { return v + (((hz ? n % 2 === 1 : n % 2 === 0)) ? 0.045 : 0); }), 0.985, 1.03, STEEL());
    rbox(R(cd, ce, 0.8), 0.2, 0.39, w, 0.03); E(ce, ru * 0.94, 0.8, 0.2, 0.39, w); rbox(R(cd, ce, 0.6), 0.13, 0.22, w, 0.03); E(ce - 0.02, ru * 0.7, 0.6, 0.13, 0.22, w);   // pan, clear of the floor
  } else {
  rbox(R(0, cd, 0.92), 0.4, 0.8, w, 0.025); rbox(R(-0.004, cd + 0.008, 0.96), 0.8, 0.83, w, 0.01); E(cd / 2, 0.022, 0.11, 0.83, 0.838, STEEL());   // cistern, lid, flush button
  rbox(R(0, ce, 0.74), 0, 0.39, w, 0.02); E(ce, ru * 0.92, 0.74, 0, 0.39, w);                       // skirted pan
  }
  rbox(R(cd, ce, 0.9), 0.39, 0.415, w, 0.008); E(ce, ru, 0.9, 0.39, 0.415, w);                      // seat
  rbox(R(cd + 0.01, ce, 0.86), 0.415, 0.432, w, 0.006); E(ce, ru - 0.012, 0.86, 0.415, 0.432, w);   // lid
  if (it.bin) {   // small pedal bin on the floor beside the pan: 1 = on the toilet's left (as you sit), 2 = on its right
    var bs = (it.bin === 1 ? -1 : 1) * (hz ? sg : -sg), bc = mid + bs * (Wd / 2 + 0.12), bu = o + sg * (cd + 0.13), bxp = hz ? bu : bc, byp = hz ? bc : bu;
    cyl(bxp, byp, 0.095, 0.095, 0, 0.27, mat("#1c1d1f", 0.5)); cyl(bxp, byp, 0.1, 0.1, 0.27, 0.295, mat("#c9a26a", 0.5)); cyl(bxp + (hz ? sg * 0.1 : 0), byp + (hz ? 0 : sg * 0.1), 0.03, 0.03, 0, 0.015, STEEL());
  }
  if (it.paper) {   // paper holder on the wall behind, beside the cistern: 1 = on the toilet's left (as you sit), 2 = on its right
    var sd = (it.paper === 1 ? -1 : 1) * (hz ? sg : -sg), c = mid + sd * (Wd / 2 + (it.wchung ? 0.2 : 0.14)), st = STEEL();
    var P2 = function (u0, u1, h) { var a = o + sg * u0, b = o + sg * u1, lo = Math.min(a, b), hi = Math.max(a, b); return hz ? [lo, c - h, hi, c + h] : [c - h, lo, c + h, hi]; };
    rbox(P2(0, 0.012, 0.07), 0.69, 0.75, st); rbox(P2(0, 0.085, 0.006), 0.712, 0.724, st);
    var roll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.105, 28), mat("#fbfaf6", 0.95)), uc = o + sg * 0.078;
    if (hz) { roll.rotation.x = Math.PI / 2; roll.position.set(uc, 0.7, c); } else { roll.rotation.z = Math.PI / 2; roll.position.set(c, 0.7, uc); } add(roll);
  }
};
P.vanity = function (it) {   // vstyle 1: wall-hung drawer unit with a countertop bowl and round mirror; otherwise a plain wall-hung basin, shelf and mirror
  var style = it.vstyle || 0, self = this; this.openers = this.openers || [];
  this.local(it, this.front(it), function (W, D) {
    var B = D / 2, blk = mat("#1c1d1f", 0.4, 0.4), wh = WHITE(), bowl = mat("#dfe6e9", 0.15);
    function bx(x0, x1, u0, u1, z0, z1, m, bv) { return box(x0, B - u1, x1, B - u0, z0, z1, m, bv); }
    if (it.bucket === 2) mopBucket(B, 0.18, 0.03);   // tucked under the basin (every type hangs at least 40 cm clear of the floor)
    function round(rx, rz, zc, u, th, m) { var me = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, th, 48), m); me.scale.set(rx, 1, rz); me.rotation.x = Math.PI / 2; me.position.set(0, zc, B - u); add(me); }
    if (style >= 1) {
      var blackTop = style === 2, gm = blackTop ? mat("#f3f3f0", 0.2) : mat("#6b7076", 0.25), top = blackTop ? mat("#17181a", 0.2) : mat("#eceae5", 0.3), dp = D - 0.02, hw = W / 2;
      bx(-hw + 0.01, hw - 0.01, 0, dp - 0.02, 0.42, 0.8, mat(blackTop ? "#8d9093" : "#3c4045", 0.5));
      [[0.42, 0.604], [0.616, 0.8]].forEach(function (zz, di) {   // two handle-less drawers; each slides out when tapped
        var G0 = G, dg = G = new THREE.Group(); G0.add(dg); var tm = mat("#e9e9e6", 0.5), z0 = zz[0], z1 = zz[1];
        bx(-hw, hw, dp - 0.02, dp, z0, z1, gm, 0.006);                                                             // front
        bx(-hw + 0.03, hw - 0.03, 0.06, dp - 0.02, z0 + 0.015, z0 + 0.027, tm);                                    // tray: bottom, sides, back
        bx(-hw + 0.03, -hw + 0.042, 0.06, dp - 0.02, z0 + 0.015, z1 - 0.04, tm); bx(hw - 0.042, hw - 0.03, 0.06, dp - 0.02, z0 + 0.015, z1 - 0.04, tm); bx(-hw + 0.03, hw - 0.03, 0.06, 0.072, z0 + 0.015, z1 - 0.04, tm);
        if (di) { bx(-hw + 0.07, -hw + 0.07 + Math.min(0.3, W * 0.35), 0.1, dp - 0.06, z0 + 0.027, z0 + 0.1, mat("#8fa6a0", 0.95), 0.02); cyl(hw - 0.12, B - dp / 2, 0.035, 0.035, z0 + 0.027, z0 + 0.13, mat("#f2f0ea", 0.4)); }
        else bx(-hw + 0.07, hw - 0.07, 0.1, dp - 0.06, z0 + 0.027, z0 + 0.09, mat("#e9e4d8", 0.95), 0.02);
        dg.userData.door = { base: 0, delta: 0, t: 0, manual: true, center: new THREE.Vector3(0, 0.6, 0), apply: function (e) { dg.position.z = -(dp - 0.1) * e; } };
        dg.userData.noCollide = true; self.openers.push(dg); G = G0; });
      bx(-hw - 0.01, hw + 0.01, 0, D, 0.8, 0.83, top, 0.006);                                                 // stone top
      var bw = Math.min(0.24, hw - 0.06), cx = -Math.min(0.08, hw - bw - 0.03), cu = D * 0.55;
      if (blackTop) { cx = 0; bw = Math.min(0.25, hw - 0.06); bx(-hw - 0.01, hw + 0.01, 0, 0.02, 0.83, 0.9, top); bx(cx - bw, cx + bw, cu - 0.18, cu + 0.18, 0.83, 0.96, wh, 0.03); bx(cx - bw + 0.025, cx + bw - 0.025, cu - 0.155, cu + 0.155, 0.958, 0.963, bowl, 0.002); }   // upstand and rectangular bowl
      else { cyl(cx, B - cu, bw, 0.16, 0.83, 0.95, wh); cyl(cx, B - cu, bw - 0.02, 0.14, 0.951, 0.954, bowl); }       // countertop bowl
      (function (tx) { tapGroup(self, function () { cyl(tx, B - 0.06, 0.016, 0.016, 0.83, 1.1, STEEL()); bx(tx - 0.014, tx + 0.014, 0.06, 0.2, 1.075, 1.1, STEEL()); }, [[tx, B - 0.19, 0.006, 0.955, 1.075]]); })(cx); if (blackTop) cx = hw - 0.2;   // tall mixer
      cyl(hw - 0.09, B - 0.12, 0.03, 0.03, 0.83, 0.92, mat("#b8924a", 0.3, 0.8));                             // brass cup
      if (blackTop) { round(0.4, 0.4, 1.58, 0.02, 0.04, blk); round(0.37, 0.37, 1.58, 0.03, 0.045, MIRROR()); }  // big round mirror in a black frame
      else { round(0.33, 0.33, 1.5, 0.012, 0.024, mat("#f6f1e4", 0.3)); round(0.3, 0.3, 1.5, 0.02, 0.03, MIRROR()); }  // round mirror with a light rim
    } else {
      var bw2 = Math.min(0.27, W / 2 - 0.02), bd = Math.min(0.42, D);
      bx(-bw2, bw2, 0, bd, 0.68, 0.85, wh, 0.035); bx(-bw2 + 0.04, bw2 - 0.04, 0.09, bd - 0.04, 0.848, 0.853, bowl, 0.002);   // wall-hung basin
      tapGroup(self, function () { cyl(-0.02, B - 0.05, 0.016, 0.016, 0.85, 0.99, blk); bx(-0.032, -0.008, 0.05, 0.15, 0.965, 0.99, blk); }, [[-0.02, B - 0.14, 0.006, 0.853, 0.965]]);   // black tap
      cyl(0.13, B - 0.05, 0.027, 0.027, 0.85, 0.96, wh); cyl(0.13, B - 0.05, 0.01, 0.01, 0.96, 1.0, blk);                    // soap
      cyl(0, B - 0.13, 0.022, 0.022, 0.4, 0.68, blk); bx(-0.02, 0.02, 0, 0.13, 0.4, 0.44, blk);                              // trap
      bx(-bw2 - 0.02, bw2 + 0.02, 0, 0.11, 1.12, 1.14, blk);                                                                // shelf
      cyl(-0.18, B - 0.055, 0.03, 0.03, 1.14, 1.22, blk); cyl(-0.1, B - 0.055, 0.03, 0.03, 1.14, 1.21, mat("#c98a63", 0.7)); cyl(0.17, B - 0.055, 0.03, 0.03, 1.14, 1.23, wh);
      bx(-0.2, 0.2, 0, 0.022, 1.27, 1.97, blk, 0.01); bx(-0.188, 0.188, 0.018, 0.026, 1.282, 1.958, MIRROR());              // framed mirror
    }
  });
};
P.towelrail = function (it) {   // wall-mounted double towel rail with a bath towel and a hand towel
  this.local(it, this.front(it), function (W, D) {
    var B = D / 2, st = STEEL(), hw = W / 2;
    function rail(u, z) { var me = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, W, 12), st); me.rotation.z = Math.PI / 2; me.position.set(0, z, B - u); add(me);
      [-hw + 0.02, hw - 0.02].forEach(function (x) { box(x - 0.008, B - u, x + 0.008, B, z - 0.008, z + 0.008, st); }); }
    rail(0.08, 1.25); rail(0.05, 0.95);
    var t1 = mat("#8fa6a0", 0.95), t2 = mat("#e9e4d8", 0.95);
    box(-hw + 0.06, B - 0.096, -hw + 0.06 + W * 0.5, B - 0.084, 0.72, 1.262, t1, 0.005); box(-hw + 0.06, B - 0.078, -hw + 0.06 + W * 0.5, B - 0.066, 0.9, 1.262, t1, 0.005);
    box(hw - 0.06 - W * 0.3, B - 0.066, hw - 0.06, B - 0.054, 0.68, 0.962, t2, 0.005); box(hw - 0.06 - W * 0.3, B - 0.048, hw - 0.06, B - 0.036, 0.78, 0.962, t2, 0.005);
  });
};
function mopBucket(B, bw, u) {   // slim rectangular mop bucket with a wringer, in a piece's local frame: against the wall plane B, u metres off it
  box(-bw, B - u - 0.2, bw, B - u, 0, 0.28, mat("#5f86b3", 0.5), 0.02); box(-bw + 0.015, B - u - 0.185, bw - 0.015, B - u - 0.015, 0.278, 0.283, mat("#2f4763", 0.6)); box(bw - 0.14, B - u - 0.185, bw - 0.015, B - u - 0.015, 0.24, 0.3, mat("#d9dde0", 0.5), 0.01);
}
P.tools = function (it) {   // wall rail with clips holding a mop and a floor squeegee; optionally a slim bucket on the floor below (the rail then sits higher)
  this.local(it, this.front(it), function (W, D) {
    var B = D / 2, st = STEEL(), hw = W / 2, blk = mat("#1c1d1f", 0.5), hd = mat("#d8a23a", 0.5), up = it.bucket === 1 ? 0.3 : 0;
    box(-hw, B - 0.02, hw, B, 1.5 + up, 1.54 + up, st, 0.004);
    [-hw * 0.5, hw * 0.5].forEach(function (x, i) {
      box(x - 0.025, B - 0.07, x + 0.025, B - 0.02, 1.5 + up, 1.54 + up, blk, 0.006);
      cyl(x, B - 0.05, 0.011, 0.011, (i ? 0.3 : 0.2) + up, 1.62 + up, i ? hd : st);
      if (i) { box(x - 0.012, B - 0.062, x + 0.012, B - 0.038, 0.24 + up, 0.32 + up, blk); box(x - Math.min(0.17, hw * 0.48), B - 0.066, x + Math.min(0.17, hw * 0.48), B - 0.034, 0.2 + up, 0.25 + up, blk, 0.004); }   // squeegee blade
      else { cyl(x, B - 0.05, 0.03, 0.03, 0.2 + up, 0.26 + up, mat("#3f6fa8", 0.5)); cyl(x, B - 0.05, 0.06, 0.045, 0.03 + up, 0.2 + up, mat("#e6e2d6", 1)); }                                           // mop head
    });
    if (it.bucket === 1) mopBucket(B, Math.min(0.18, hw - 0.01), 0.01);
  });
};
P.tub = function (it) {
  var r = this.rect(it); rbox(r, 0, 0.14, WHITE()); "NSEW".split("").forEach(function (sd) { rbox(sideRect(r, sd, 0.07), 0.14, 0.56, WHITE(), 0.02); });
  rbox(inset(r, 0.07), 0.14, 0.145, mat("#dfe9ec", 0.15)); if (!it.mix) { cyl(r[0] + 0.035, (r[1] + r[3]) / 2, 0.014, 0.014, 0.56, 0.75, STEEL()); return; }
  // shower column on the chosen wall: mixer and filling spout low over the tub, riser, rain head and a hand shower
  var m = it.mix, st = STEEL(), cy = (r[1] + r[3]) / 2, px = m === "W" ? r[0] + 0.03 : m === "E" ? r[2] - 0.03 : r[0] + 0.55, py = m === "N" ? r[1] + 0.03 : cy, dx = m === "W" ? 1 : m === "E" ? -1 : 0, dy = m === "N" ? 1 : 0;
  function along(a, b, h) { return [Math.min(px + dx * a - dy * h, px + dx * b + dy * h), Math.min(py + dy * a - dx * h, py + dy * b + dx * h), Math.max(px + dx * a - dy * h, px + dx * b + dy * h), Math.max(py + dy * a - dx * h, py + dy * b + dx * h)]; }
  var self = this; tapGroup(self, function () {
  rbox(along(-0.02, 0.04, 0.11), 0.78, 0.83, st, 0.01);                     // mixer bar with two knobs
  cyl(px + dx * 0.01 - dy * 0.13, py + dy * 0.01 - dx * 0.13, 0.022, 0.022, 0.775, 0.835, st); cyl(px + dx * 0.01 + dy * 0.13, py + dy * 0.01 + dx * 0.13, 0.022, 0.022, 0.775, 0.835, st);
  rbox(along(0.02, 0.2, 0.014), 0.76, 0.785, st); rbox(along(0.18, 0.2, 0.014), 0.72, 0.785, st);   // spout over the tub
  cyl(px, py, 0.011, 0.011, 0.83, 2.1, st); rbox(along(0, 0.3, 0.009), 2.09, 2.108, st);               // riser and arm
  cyl(px + dx * 0.3, py + dy * 0.3, 0.12, 0.12, 2.06, 2.08, st);                                         // rain head
  cyl(px + dx * 0.05 + dy * 0.07, py + dy * 0.05 + dx * 0.07, 0.016, 0.016, 1.3, 1.5, st);              // hand shower in its holder
  }, [[px + dx * 0.3, py + dy * 0.3, 0.11, 0.15, 2.06], [px + dx * 0.19, py + dy * 0.19, 0.008, 0.15, 0.72]]);   // tapping the column runs the rain head and the spout
};
P.niche = function (it) {   // what sits in a wall recess (the recess itself is cut when the walls are built); top wall only for now
  var n = it.niche, dp = n.depth || 0.1, x0 = it.x, x1 = it.x + it.w, z = n.z0;
  rbox([x0, -dp - 0.002, x1, -dp + 0.004], n.z0, n.z1, mat("#d9d5cc", 0.8)); rbox([x0, -dp, x1, 0], n.z0 - 0.004, n.z0 + 0.004, mat("#e4e1da", 0.5));
  var am = mat("#6b3f22", 0.3), wh = mat("#f2f0ea", 0.4), bx = x0 + 0.25;
  [[0, am], [0.09, am], [0.2, wh]].forEach(function (q) { cyl(bx + q[0], -dp / 2, 0.03, 0.03, z, z + 0.13, q[1]); cyl(bx + q[0], -dp / 2, 0.01, 0.01, z + 0.13, z + 0.17, DARK()); });
  rbox([bx + 0.32, -dp + 0.015, bx + 0.44, -0.015], z, z + 0.05, mat("#c9a35a", 0.9), 0.02);
  cyl(x1 - 0.35, -dp / 2, 0.035, 0.035, z, z + 0.1, mat("#8a8f8c", 0.6)); cyl(x1 - 0.35, -dp / 2, 0.06, 0.05, z + 0.1, z + 0.19, mat("#5f8a4e", 0.9));
};
P.wallshelf = function (it) { var r = this.rect(it); rbox(r, 1.42, 1.45, WOOD()); books(inset(r, 0.02), 1.45, 0.6); };

var KEYS = [["gas pipe", "gaspipe"], ["water heater", "heater"], ["cleaning tools", "tools"], ["towel rail", "towelrail"], ["shower curtain", "railcurtain"], ["wall niche", "niche"], ["organic mirror", "blobmirror"], ["display cabinet", "vitrine"], ["tilting shoe", "shoecab"], ["wall hooks", "hooks"], ["oval mirror", "ovalmirror"], ["storage bench", "sbench"], ["dressing", "dressing"], ["curved sofa", "curvedsofa"], ["tv on", "tv"], ["wall tv", "tv"], ["mirror", "mirror"], ["nightstand", "nightstand"], ["wardrobe", "wardrobe"], ["wall shelf", "wallshelf"], ["bookcase", "shelving"], ["library", "shelving"],
  ["desk chair", "deskchair"], ["dining chairs", "chair"], ["stool", "stool"], ["desk", "desk"], ["sofa", "sofa"], ["armchair", "armchair"], ["bench", "bench"], ["dressing", "dressing"],
  ["coffee table", "coffee"], ["side table", "side"], ["dining table", "dining"], ["tv shelf", "cabinet"], ["sideboard", "cabinet"], ["cabinet", "cabinet"], ["console", "cabinet"], ["plant", "plant"],
  ["washing machine", "wm"], ["worktop", "worktop"], ["breakfast bar", "bar"], ["sink", "sink"], ["cooker", "cooker"], ["fridge", "fridge"], ["chest", "chest"], ["freezer", "freezer"],
  ["bathtub", "tub"], ["shower", "shower"], ["toilet", "toilet"], ["vanity", "vanity"], ["basin", "vanity"], ["bed", "bed"], ["chair", "chair"]];
P.kind = function (it) {
  if (it.c === "rug") return "rug"; var n = it.n.toLowerCase(); if (!n) return this.prev;
  for (var i = 0; i < KEYS.length; i++) if (n.indexOf(KEYS[i][0]) >= 0) return KEYS[i][1];
  return "box";
};
P.buildItem = function (it0) {
  var it = Object.assign({}, it0), k = this.kind(it), r = this.rect(it), s = it.s || "", nums = s.match(/\d+/g) || [];
  if (it.n) this.prevname = it.n.toLowerCase(); this.prev = k;
  if (this.flags && (k === "sofa" || k === "armchair" || k === "curvedsofa" || k === "vanity" || k === "toilet" || k === "tools")) Object.assign(it, this.flags);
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
    case "worktop": this.worktop(it); break; case "bar": this.bar(it); break; case "sink": this.sink(it); break; case "wm": this.wm(it); break; case "heater": this.heater(it); break; case "gaspipe": this.gaspipe(it); break; case "cooker": this.cooker(it); break;
    case "fridge": this.tall(it, 1.85, mat("#aeb4b8", 0.35, 0.8)); break; case "freezer": this.tall(it, 1.7, WHITE(), true); break; case "chest": this.chest(it); break;
    case "shower": this.shower(it); break; case "toilet": this.toilet(it); break; case "vanity": this.vanity(it); break; case "tub": this.tub(it); break; case "niche": this.niche(it); break; case "railcurtain": break; case "towelrail": this.towelrail(it); break; case "tools": this.tools(it); break;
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
// Floor patterns the visitor can pick: drawn in light greys so the chosen colour tints them. [period width, period height] in metres
var FLOORDEF = { planks: [2.56, 1.92], chevron: [1.0, 0.56], tile60: [0.6, 0.6], slab: [1.2, 0.6], checker: [0.6, 0.6], hex: [0.12 * Math.sqrt(3) / 2 * 2, 0.36] };
function floorTex2(kind) {
  return special("ftex" + kind, function () {
    var d = FLOORDEF[kind], c = document.createElement("canvas"), x = c.getContext("2d"), rnd = seeded(kind.length * 31 + kind.charCodeAt(0)), Wp, Hp, i, j;
    function g(v) { v = Math.round(v); return "rgb(" + v + "," + v + "," + v + ")"; }
    if (kind === "planks") { Wp = c.width = 1024; Hp = c.height = 768; var rows = 12, rh = Hp / rows;
      for (i = 0; i < rows; i++) { var off = (i % 3) * 341 + rnd() * 60; for (j = -2; j < 3; j++) { x.fillStyle = g(222 + rnd() * 30); x.fillRect(off + j * 512, i * rh, 512, rh); x.fillStyle = g(120); x.fillRect(off + j * 512, i * rh, 2, rh); } x.fillStyle = g(120); x.fillRect(0, i * rh, Wp, 1.5); } }
    else if (kind === "chevron") { Wp = c.width = 512; Hp = c.height = 288; var cw = 256, h = 72, sh = [[], []]; for (i = 0; i < 4; i++) { sh[0].push(222 + rnd() * 30); sh[1].push(222 + rnd() * 30); }
      x.lineWidth = 1.5; x.strokeStyle = g(120);
      for (i = -8; i < 10; i++) { var k = ((i % 4) + 4) % 4;
        x.fillStyle = g(sh[0][k]); x.beginPath(); x.moveTo(0, i * h); x.lineTo(cw, i * h - cw); x.lineTo(cw, (i + 1) * h - cw); x.lineTo(0, (i + 1) * h); x.closePath(); x.fill(); x.stroke();
        x.fillStyle = g(sh[1][k]); x.beginPath(); x.moveTo(cw, i * h - cw); x.lineTo(2 * cw, i * h); x.lineTo(2 * cw, (i + 1) * h); x.lineTo(cw, (i + 1) * h - cw); x.closePath(); x.fill(); x.stroke(); } }
    else if (kind === "hex") { Wp = c.width = 256; Hp = c.height = Math.round(256 * d[1] / d[0]); var R = Hp / 6; x.fillStyle = g(150); x.fillRect(0, 0, Wp, Hp);
      var hexAt = function (cx, cy) { x.fillStyle = g(232 + rnd() * 20); x.beginPath(); for (var a = 0; a < 6; a++) { var an = Math.PI / 6 + a * Math.PI / 3; x.lineTo(cx + Math.cos(an) * (R - 3), cy + Math.sin(an) * (R - 3)); } x.closePath(); x.fill(); };
      [0, 1].forEach(function (row) { var cy = row * 3 * R; [-1, 0, 1, 2].forEach(function (q) { hexAt(q * Wp / 2 * 1 + (0), cy + (Math.abs(q) % 2 ? 1.5 * R : 0)); hexAt(q * Wp / 2, cy + (Math.abs(q) % 2 ? 1.5 * R : 0) + 3 * R); hexAt(q * Wp / 2, cy + (Math.abs(q) % 2 ? 1.5 * R : 0) - 3 * R); }); }); }
    else { Wp = c.width = kind === "slab" ? 512 : 256; Hp = c.height = 256; x.fillStyle = g(150); x.fillRect(0, 0, Wp, Hp);
      if (kind === "checker") { for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) { x.fillStyle = g((i + j) % 2 ? 105 : 246); x.fillRect(i * 128 + 1.5, j * 128 + 1.5, 125, 125); } }
      else { x.fillStyle = g(240); x.fillRect(2, 2, Wp - 4, Hp - 4); x.strokeStyle = "rgba(110,110,115,.10)"; x.lineWidth = 1.5; for (i = 0; i < 5; i++) { x.beginPath(); var sy = rnd() * Hp; x.moveTo(2, sy); x.bezierCurveTo(Wp * 0.3, sy + (rnd() - 0.5) * 80, Wp * 0.6, sy + (rnd() - 0.5) * 80, Wp - 2, sy + (rnd() - 0.5) * 50); x.stroke(); } } }
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / d[0], 1 / d[1]); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  });
}
SK.floorMaterial2 = function (kind, c) { return special("floor2" + kind + c, function () { return new THREE.MeshStandardMaterial({ color: col(c), map: floorTex2(kind), roughness: kind === "planks" || kind === "chevron" ? 0.55 : 0.35 }); }); };
SK.floorMesh = function (pts, m) {   // pts in plan coordinates
  var sh = new THREE.Shape(); pts.forEach(function (p, i) { if (i) sh.lineTo(p[0], -p[1]); else sh.moveTo(p[0], -p[1]); });
  var g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); var me = new THREE.Mesh(g, m); me.receiveShadow = true; return me;
};

// frosted glass with a geometric fluted pattern (bathroom door and window): lets light through, not the view
function frostTex() {
  return special("frosttex", function () {
    var c = document.createElement("canvas"); c.width = 256; c.height = 768; var x = c.getContext("2d");
    x.fillStyle = "#e6ecee"; x.fillRect(0, 0, 256, 768);
    var polys = [[[120, 0], [256, 0], [256, 250], [190, 330], [80, 200], [120, 110]], [[80, 200], [190, 330], [190, 470], [80, 560]], [[190, 470], [256, 420], [256, 768], [110, 768], [110, 540]], [[0, 470], [80, 470], [80, 560], [0, 560]]];
    polys.forEach(function (pg, k) {
      x.save(); x.beginPath(); pg.forEach(function (q, i) { if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.closePath(); x.clip();
      x.fillStyle = "#cbd6da"; x.fillRect(0, 0, 256, 768); x.strokeStyle = "rgba(255,255,255,.9)"; x.lineWidth = 2;
      for (var i = 0; i < 768; i += 6) { x.beginPath(); if (k === 3) { x.moveTo(0, i); x.lineTo(256, i); } else { x.moveTo(i, 0); x.lineTo(i, 768); } x.stroke(); }
      x.restore();
      x.strokeStyle = "#98a5ab"; x.lineWidth = 4; x.beginPath(); pg.forEach(function (q, i) { if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.closePath(); x.stroke();
    });
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  });
}
var FROST = function () { return special("frost", function () { return new THREE.MeshStandardMaterial({ map: frostTex(), roughness: 0.55, transparent: true, opacity: 0.93, clippingPlanes: [SK.clip], side: THREE.DoubleSide }); }); };
var FROSTP = function () { return special("frostp", function () { return new THREE.MeshStandardMaterial({ color: col("#e3e9eb"), roughness: 0.55, transparent: true, opacity: 0.93, clippingPlanes: [SK.clip], side: THREE.DoubleSide }); }); };
var ALU = function () { return special("alu", function () { return new THREE.MeshStandardMaterial({ color: col("#1c1d1f"), roughness: 0.45, metalness: 0.5, clippingPlanes: [SK.clip] }); }); };
function windowZ(o) { var l = o.label || ""; if (o.z) return o.z; return l.indexOf("high") >= 0 ? [1.8, 2.6] : l.indexOf("shaft") >= 0 ? [1.1, 1.95] : [1.3, 2.15]; }

/* Returns a THREE.Group with userData.walls = {N,S,E,W} (groups that can be hidden) */
SK.buildRoom = function (r, optIndex, extra, flags) {
  var opt = r.options[optIndex]; if (extra) opt = Object.assign({}, opt, { items: extra });   // the page passes the full list of pieces to draw
  var room = new Room(r, opt); room.flags = flags || null; var WCOL = (SK.wallColors || {})[r.id] || null, WTILE = (SK.wallTiles || {})[r.id] || null; var root = new THREE.Group(), W = r.W, D = r.D, bow = r.bow, bowpts = [];
  rng = seeded(r.id.split("").reduce(function (a, c) { return a + c.charCodeAt(0); }, 0) * 7 + optIndex);
  var pts = [[-T, -T], [W + T, -T], [W + T, D + T]];
  if (bow) { for (var i = 0; i <= 12; i++) { var t = i / 12; bowpts.push([bow.to * (1 - t), D + 4 * bow.rise * t * (1 - t)]); }
    pts.push([bow.to, D + T]); bowpts.slice(1, -1).forEach(function (p) { pts.push([p[0], p[1] + T]); }); }
  pts.push([-T, D + T]);
  var fsel = (SK.floors || {})[r.id], fmesh = SK.floorMesh(pts, fsel && FLOORDEF[fsel.pat] ? SK.floorMaterial2(fsel.pat, fsel.col) : SK.floorMaterial(r.id === "kitchen" || r.id === "bath" ? "tile" : "wood")); fmesh.userData.floor = true; root.add(fmesh);
  var walls = {}, doors = [], niches = (opt.items || []).filter(function (it) { return it.niche; }).map(function (it) { var n = it.niche, ns = n.wall === "N" || n.wall === "S"; return { wall: n.wall, a: ns ? it.x : it.y, b: ns ? it.x + it.w : it.y + it.d, z0: n.z0, z1: n.z1, depth: n.depth || 0.1 }; });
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
    } else if (o.style === "alu") {   // slim black aluminium frame with one frosted, patterned pane
      var aw = w - 0.02, ab = 0.035;
      [[aw, ab, aw / 2, ab / 2], [aw, ab, aw / 2, 2.07 - ab / 2], [ab, 2.07, ab / 2, 1.035], [ab, 2.07, aw - ab / 2, 1.035]].forEach(function (q) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(q[0], q[1], 0.04), ALU()); m.position.set(q[2] + 0.01, q[3], 0); m.castShadow = m.receiveShadow = true; piv.add(m); });
      var ag = new THREE.Mesh(new THREE.BoxGeometry(aw - ab, 2.07 - ab, 0.01), [FROSTP(), FROSTP(), FROSTP(), FROSTP(), FROST(), FROST()]); ag.position.set(w / 2, 1.035, 0); ag.castShadow = true; piv.add(ag);
      hm = ALU();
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
  function addSlider(sd, o, z) {   // frosted two-leaf sliding window in a slim black frame; tap to slide one leaf open. Optional extractor fan square above
    var fr = { N: [[o.a, -T / 2], [o.b, -T / 2], [0, 1]], S: [[o.a, D + T / 2], [o.b, D + T / 2], [0, -1]], W: [[-T / 2, o.a], [-T / 2, o.b], [1, 0]], E: [[W + T / 2, o.a], [W + T / 2, o.b], [-1, 0]] }[sd];
    var a = fr[0], b = fr[1], inn = fr[2], w = o.b - o.a, h = z[1] - z[0], off = T / 2 - 0.08, piv = new THREE.Group(), fb = 0.03;
    piv.position.set(a[0] + inn[0] * off, 0, a[1] + inn[1] * off); piv.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    function bar(g, x0, x1, y0, y1, dz, th) { var m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, th), ALU()); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, dz); m.castShadow = true; g.add(m); return m; }
    bar(piv, 0, w, z[0], z[0] + fb, 0, 0.07); bar(piv, 0, w, z[1] - fb, z[1], 0, 0.07); bar(piv, 0, fb, z[0], z[1], 0, 0.07); bar(piv, w - fb, w, z[0], z[1], 0, 0.07);
    var lw = (w - 2 * fb) / 2 + 0.015, sb = 0.025, leaves = [0, 1].map(function (k) {
      var g = new THREE.Group(), dz = k ? -0.014 : 0.014; g.position.x = k ? w - fb - lw : fb; piv.add(g);
      bar(g, 0, lw, z[0] + fb, z[0] + fb + sb, dz, 0.022); bar(g, 0, lw, z[1] - fb - sb, z[1] - fb, dz, 0.022); bar(g, 0, sb, z[0] + fb, z[1] - fb, dz, 0.022); bar(g, lw - sb, lw, z[0] + fb, z[1] - fb, dz, 0.022);
      var gl = new THREE.Mesh(new THREE.BoxGeometry(lw - 2 * sb, h - 2 * fb - 2 * sb, 0.008), FROSTP()); gl.position.set(lw / 2, (z[0] + z[1]) / 2, dz); g.add(gl);
      bar(g, k ? sb + 0.02 : lw - sb - 0.03, k ? sb + 0.03 : lw - sb - 0.02, (z[0] + z[1]) / 2 - 0.05, (z[0] + z[1]) / 2 + 0.05, dz + (dz > 0 ? 0.016 : -0.016), 0.012);
      return g; });
    var x0 = leaves[0].position.x, x1 = leaves[1].position.x, travel = w - 2 * fb - lw - 0.03;
    if (o.fan) {   // square extractor fan above the window
      var fs = o.fan, fx = o.fanx != null ? o.fanx - o.a : w / 2, fy = z[1] + 0.12 + fs / 2, wm0 = special("fanw", function () { return new THREE.MeshStandardMaterial({ color: col("#c9cdd0"), roughness: 0.5, clippingPlanes: [SK.clip] }); });
      [0.08 + 0.012, 0.08 - T - 0.012].forEach(function (dz) {
        var pl = new THREE.Mesh(new THREE.BoxGeometry(fs, fs, 0.024), wm0); pl.position.set(fx, fy, dz); piv.add(pl);
        var ring = new THREE.Mesh(new THREE.CylinderGeometry(fs * 0.4, fs * 0.4, 0.03, 28), ALU()); ring.rotation.x = Math.PI / 2; ring.position.set(fx, fy, dz); piv.add(ring);
        for (var i = 0; i < 5; i++) { var bl = new THREE.Mesh(new THREE.BoxGeometry(fs * 0.72, 0.012, 0.036), wm0); bl.position.set(fx, fy + (i - 2) * fs * 0.13, dz); piv.add(bl); }
      });
    }
    piv.userData.noCollide = true;
    piv.userData.door = { base: piv.rotation.y, delta: 0, t: 0, center: new THREE.Vector3((a[0] + b[0]) / 2, (z[0] + z[1]) / 2, (a[1] + b[1]) / 2), win: true, apply: function (e) { if (o.slide) leaves[1].position.x = x1 - travel * e; else leaves[0].position.x = x0 + travel * e; } };   // o.slide: the other leaf is the one that moves
    G.add(piv); doors.push(piv);
  }
  function addCurtain(sd, o) {   // two pleated panels on a rod across an open doorway; they gather to the sides when opened
    var fr = { N: [[o.a, -T / 2], [o.b, -T / 2], [0, 1]], S: [[o.a, D + T / 2], [o.b, D + T / 2], [0, -1]], W: [[-T / 2, o.a], [-T / 2, o.b], [1, 0]], E: [[W + T / 2, o.a], [W + T / 2, o.b], [-1, 0]] }[sd] || [[0, 0], [1, 0], [0, 0]];
    var a = fr[0], b = fr[1], inn = fr[2], w = o.b - o.a, off = T / 2 + 0.07, piv = new THREE.Group(), zb = 0.02, zt = 2.12;
    var cm = special("curtain", function () { return new THREE.MeshStandardMaterial({ color: col("#cdbfa8"), roughness: 1, clippingPlanes: [SK.clip] }); });
    var rm = special("crod", function () { return new THREE.MeshStandardMaterial({ color: col("#3a2a1e"), roughness: 0.4, clippingPlanes: [SK.clip] }); });
    if (o.line) {   // a free-standing rail (shower curtain) between two points instead of across a doorway
      a = o.line[0]; b = o.line[1]; inn = [0, 0]; off = 0; w = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])) - 0.12; a = [a[0] + (b[0] - a[0]) * 0.06 / (w + 0.12), a[1] + (b[1] - a[1]) * 0.06 / (w + 0.12)]; zb = o.zb; zt = o.zt;
      cm = special("scurtain", function () { return new THREE.MeshStandardMaterial({ color: col("#e9eef0"), roughness: 0.8, clippingPlanes: [SK.clip] }); });
      rm = special("srod", function () { return new THREE.MeshStandardMaterial({ color: col("#b9bec2"), roughness: 0.3, metalness: 0.9, clippingPlanes: [SK.clip] }); });
    }
    piv.position.set(a[0] + inn[0] * off, 0, a[1] + inn[1] * off); piv.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, w + 0.24, 12), rm); rod.rotation.z = Math.PI / 2; rod.position.set(w / 2, zt + 0.02, 0); piv.add(rod);
    var mode = SK.curtainMode || 0, full = w + 0.12, parts = mode === 1 ? [[0, full]] : mode === 2 ? [[1, full]] : [[0, full / 2], [1, full / 2]];   // [anchored at the far end?, length]
    var halves = parts.map(function (q) {
      var side = q[0], len = q[1], g = new THREE.Group(); g.position.x = side ? w + 0.06 : -0.06; piv.add(g);
      var n = Math.max(4, Math.round(len / 0.075)), st = len / n;
      for (var i = 0; i < n; i++) { var pl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, zt - zb, 10), cm); pl.position.set((side ? -1 : 1) * (i + 0.5) * st, (zt + zb) / 2, (i % 2 ? 0.012 : -0.012)); pl.castShadow = pl.receiveShadow = true; g.add(pl); }
      return g; });
    piv.userData.noCollide = true;
    piv.userData.door = { base: piv.rotation.y, delta: 0, t: 0, center: new THREE.Vector3((a[0] + b[0]) / 2, 1, (a[1] + b[1]) / 2), curtain: true, rail: !!o.line, apply: function (e) { halves.forEach(function (g) { g.scale.x = 1 - (halves.length > 1 ? 0.76 : 0.8) * e; }); } };
    G.add(piv); doors.push(piv);
  }
  "NSEW".split("").forEach(function (sd) {
    G = walls[sd] = new THREE.Group(); G.userData.wall = sd; root.add(G); var wm = WALL(WCOL, WTILE), ns = (sd === "N" || sd === "S"), L = ns ? W : D, ext = ns ? T : 0;
    function seg(a, b, z0, z1, m, t0, t1) {
      if (b - a < 1e-4 || z1 - z0 < 1e-4) return; m = m || wm; t0 = t0 || 0; t1 = t1 === undefined ? T : t1; var o;
      if (sd === "N") o = box(a, -t1, b, -t0, z0, z1, m); else if (sd === "S") o = box(a, D + t0, b, D + t1, z0, z1, m); else if (sd === "W") o = box(-t1, a, -t0, b, z0, z1, m); else o = box(W + t0, a, W + t1, b, z0, z1, m);
      if (m !== wm) o.castShadow = false; else if (WTILE) retile(o, ns);
    }
    var seg0 = seg, nc = niches.filter(function (q) { return q.wall === sd; })[0];
    if (nc) seg = function (a, b, z0, z1, m, t0, t1) {   // a recess in this wall: the band between its heights is built thinner over its length
      if (m || z0 >= nc.z1 || z1 <= nc.z0 || b <= nc.a || a >= nc.b) return seg0(a, b, z0, z1, m, t0, t1);
      var xa = Math.max(a, nc.a), xb = Math.min(b, nc.b), za = Math.max(z0, nc.z0), zb = Math.min(z1, nc.z1);
      seg0(a, xa, z0, z1); seg0(xb, b, z0, z1); seg0(xa, xb, z0, za); seg0(xa, xb, zb, z1); seg0(xa, xb, za, zb, undefined, nc.depth, T);
    };
    var cur = (bow && sd === "S") ? bow.to : -ext;
    r.ops.filter(function (o) { return o.wall === sd; }).sort(function (a, b) { return a.a - b.a; }).forEach(function (o) {
      seg(cur, o.a, 0, H);
      if (o.kind === "window") { var z = windowZ(o); seg(o.a, o.b, 0, z[0]); seg(o.a, o.b, z[1], H); if (o.frost) addSlider(sd, o, z); else seg(o.a, o.b, z[0], z[1], WGLASS(), 0.07, 0.09); }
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
  (opt.items || []).forEach(function (it) { if (!it.rail) return; G = new THREE.Group(); root.add(G); var hz = it.w >= it.d;
    addCurtain(null, { line: hz ? [[it.x, it.y + it.d / 2], [it.x + it.w, it.y + it.d / 2]] : [[it.x + it.w / 2, it.y], [it.x + it.w / 2, it.y + it.d]], zb: it.rail.zb || 0.45, zt: it.rail.zt || 2.0 }); });
  var free = new THREE.Group(); root.add(free);
  function decoColumn(c) {   // the free-standing column as a feature: finish, lighting and shelves chosen by tapping it
    var f = room.flags, fin = f.colfin || 0, lt = f.collight || 0, sh = f.colshelf || 0, shl = f.colshelflt || 0, x0 = c[0], x1 = c[0] + c[2], y0 = c[1], y1 = c[1] + c[3], cy = (y0 + y1) / 2, i;
    function cm(hex, rough, metal, glow) { return special("col" + hex + rough + metal + glow, function () { return new THREE.MeshStandardMaterial({ color: col(hex), roughness: rough, metalness: metal || 0, emissive: glow ? col(hex) : new THREE.Color(0), emissiveIntensity: glow ? 0.9 : 0, clippingPlanes: [SK.clip] }); }); }
    G = new THREE.Group(); G.userData.item = { n: "Concrete column", s: Math.round(c[2] * 100) + " × " + Math.round(c[3] * 100), _id: "column", _zone: "column" }; root.add(G);
    box(x0, y0, x1, y1, 0, H, fin === 1 ? cm("#33221a", 0.7) : fin === 3 ? cm("#3b3e41", 0.85) : fin === 4 ? cm("#a29f98", 0.95) : (WCOL ? WALL(WCOL) : COLM()));
    var skin = fin === 1 ? 0.016 : fin === 2 ? 0.008 : 0;
    if (fin === 1) { var wd = cm("#8b5c3c", 0.55), ny = Math.round((y1 - y0) / 0.047), sy = (y1 - y0) / ny, nx = Math.round((x1 - x0 + 0.032) / 0.047), sx = (x1 - x0 + 0.032) / nx;   // vertical walnut slats on all four faces
      for (i = 0; i < ny; i++) { var a = y0 + (i + 0.19) * sy; box(x0 - 0.016, a, x0, a + sy * 0.62, 0, H, wd); box(x1, a, x1 + 0.016, a + sy * 0.62, 0, H, wd); }
      for (i = 0; i < nx; i++) { var b = x0 - 0.016 + (i + 0.19) * sx; box(b, y0 - 0.016, b + sx * 0.62, y0, 0, H, wd); box(b, y1, b + sx * 0.62, y1 + 0.016, 0, H, wd); } }
    if (fin === 2) { box(x0 - 0.008, y0 + 0.03, x0, y1 - 0.03, 0.08, H - 0.08, MIRROR()); box(x1, y0 + 0.03, x1 + 0.008, y1 - 0.03, 0.08, H - 0.08, MIRROR()); }
    var brass = cm("#b08a4a", 0.3, 0.9), colG = G;
    function face(sgn) { return sgn < 0 ? x0 - skin : x1 + skin; }
    function lamp(build, lx, lz) {   // a light that is switched by tapping it: its own glowing material, wash and a small real light
      var gm = new THREE.MeshStandardMaterial({ color: col("#f1eadb"), roughness: 0.4, emissive: col("#ffd9a0"), emissiveIntensity: 0, clippingPlanes: [SK.clip] });
      var wm = new THREE.MeshBasicMaterial({ color: col("#ffd9a0"), transparent: true, opacity: 0, depthWrite: false, clippingPlanes: [SK.clip] });
      var lg = G = new THREE.Group(); colG.add(lg); build(gm, wm); G = colG;
      var pl = new THREE.PointLight(0xffd9a0, 0, 4.5, 2); pl.position.set(lx, lz, cy); lg.add(pl);
      lg.userData.noCollide = true;
      lg.userData.door = { base: 0, delta: 0, t: 0, manual: true, center: new THREE.Vector3(lx, lz, cy), apply: function (e) { gm.emissiveIntensity = 1.1 * e; wm.opacity = 0.2 * e; pl.intensity = 0.9 * e; } };
      room.openers = room.openers || []; room.openers.push(lg);
    }
    ({ 1: [-1], 2: [1], 3: [-1, 1] }[lt] || []).forEach(function (sgn) { var fx = face(sgn);   // vertical tube wall light on a brass mount
      box(fx, cy - 0.035, fx + sgn * 0.018, cy + 0.035, 1.55, 1.65, brass, 0.004); box(fx, cy - 0.012, fx + sgn * 0.07, cy + 0.012, 1.588, 1.612, brass); cyl(fx + sgn * 0.07, cy, 0.026, 0.026, 1.56, 1.64, brass);
      lamp(function (gm, wm) { cyl(fx + sgn * 0.07, cy, 0.022, 0.022, 1.22, 1.98, gm); var w = box(fx + sgn * 0.001, cy - 0.3, fx + sgn * 0.003, cy + 0.3, 0.95, 2.25, wm); w.castShadow = w.receiveShadow = false; }, fx + sgn * 0.25, 1.6); });
    if (lt === 4) lamp(function (gm, wm) { [-1, 1].forEach(function (sgn) { var fx = face(sgn); box(fx, cy - 0.007, fx + sgn * 0.006, cy + 0.007, 0.04, H - 0.04, gm); var w = box(fx + sgn * 0.001, cy - 0.09, fx + sgn * 0.002, cy + 0.09, 0.04, H - 0.04, wm); w.castShadow = w.receiveShadow = false; }); }, x0 - 0.3, 1.4);   // LED lines floor to ceiling, switched together
    if (lt === 5) lamp(function (gm, wm) { var e = skin + 0.006, e2 = skin + 0.002; [0.65, 1.15, 1.6, 2.05].forEach(function (z) {   // horizontal LED bands wrapping all four faces, clear of the shelf heights
      box(x0 - e, y0 - e, x1 + e, y1 + e, z, z + 0.014, gm); var w = box(x0 - e2, y0 - e2, x1 + e2, y1 + e2, z - 0.11, z + 0.125, wm); w.castShadow = w.receiveShadow = false; }); }, x0 - 0.3, 1.4);
    if (lt === 6) { [-1, 1].forEach(function (sgn) { var fx = face(sgn);   // horizontal brass bar light high on each wide face, like a picture light
        box(fx, cy - 0.035, fx + sgn * 0.018, cy + 0.035, 2.07, 2.15, brass, 0.004); box(fx, cy - 0.012, fx + sgn * 0.07, cy + 0.012, 2.098, 2.122, brass); box(Math.min(fx + sgn * 0.045, fx + sgn * 0.095), cy - 0.04, Math.max(fx + sgn * 0.045, fx + sgn * 0.095), cy + 0.04, 2.085, 2.135, brass, 0.02);
        lamp(function (gm, wm) { var xa = Math.min(fx + sgn * 0.05, fx + sgn * 0.09), xb = Math.max(fx + sgn * 0.05, fx + sgn * 0.09);
          box(xa, y0 + 0.07, xb, cy - 0.04, 2.09, 2.13, gm, 0.018); box(xa, cy + 0.04, xb, y1 - 0.07, 2.09, 2.13, gm, 0.018);
          var w = box(fx + sgn * 0.001, y0 + 0.03, fx + sgn * 0.003, y1 - 0.03, 1.5, 2.4, wm); w.castShadow = w.receiveShadow = false; }, fx + sgn * 0.25, 2.0); }); }
    if (sh) { var sgn = sh === 1 ? -1 : 1, fx = face(sgn), same = lt === 3 || lt === 4 || (lt === 1 && sgn < 0) || (lt === 2 && sgn > 0), wn = cm("#6b4630", 0.5);   // walnut shelves; only the low ones when the light is on the same face
      (same || f.colshelfn ? [0.45, 0.88] : [0.45, 0.9, 1.35, 1.8]).forEach(function (z, k) { var xa = Math.min(fx, fx + sgn * 0.18), xb = Math.max(fx, fx + sgn * 0.18);
        box(xa, y0 + 0.04, xb, y1 - 0.04, z, z + 0.03, wn, 0.004);
        if (k % 2) { prop(cyl((xa + xb) / 2, y0 + 0.2, 0.045, 0.045, z + 0.03, z + 0.17, cm("#d9d2c4", 0.7))); prop(cyl((xa + xb) / 2, y1 - 0.22, 0.06, 0.06, z + 0.03, z + 0.09, cm("#8a8f8c", 0.6))); }
        else books([xa + 0.02, y0 + 0.07, xb - 0.02, y1 - 0.25], z + 0.03, 0.8); });
      if (shl) lamp(function (gm, wm) { (same || f.colshelfn ? [0.45, 0.88] : [0.45, 0.9, 1.35, 1.8]).forEach(function (z) {   // LED strip under each shelf, washing the column face below it
        var xo = fx + sgn * 0.15; box(Math.min(xo, xo + sgn * 0.012), y0 + 0.06, Math.max(xo, xo + sgn * 0.012), y1 - 0.06, z - 0.007, z, gm);
        var w = box(Math.min(fx + sgn * 0.001, fx + sgn * 0.003), y0 + 0.04, Math.max(fx + sgn * 0.001, fx + sgn * 0.003), y1 - 0.04, z - 0.3, z, wm); w.castShadow = w.receiveShadow = false; }); }, fx + sgn * 0.3, 1.1); }
  }
  (r.cols || []).forEach(function (c) {   // a column on a wall hides together with that wall; a free-standing one always shows
    var sd = null;
    if (c[2] >= c[3]) sd = c[1] < 0.05 ? "N" : (D - c[1] - c[3] < 0.05 ? "S" : null); else sd = c[0] < 0.05 ? "W" : (W - c[0] - c[2] < 0.05 ? "E" : null);
    if (!sd && room.flags && room.flags.colfin != null) { decoColumn(c); return; }
    G = sd ? walls[sd] : free; box(c[0], c[1], c[0] + c[2], c[1] + c[3], 0, H, WCOL ? WALL(WCOL) : COLM());
  });
  var label = null;
  opt.items.forEach(function (it) {
    G = new THREE.Group(); if (it.n) label = it; G.userData.item = it.n ? it : label; root.add(G); room.buildItem(it);
    if (it.c === "seat" && !(r.bow && /curved/i.test((it.n ? it : label || it).n || ""))) { try { G.userData.face = room.seatFace(it); } catch (e) {} }   // which way a seat faces, so someone sitting on it faces the same way
    var tn = (SK.itemTints || {})[r.id], lab = it.n ? it : label; if (tn && lab && tn[lab._id]) tintGroup(G, tn[lab._id]);
  });
  root.userData.walls = walls; root.userData.doors = doors.concat(room.openers || []); return root;
};
SK.box = function (group, x0, y0, x1, y1, z0, z1, m) { G = group; return box(x0, y0, x1, y1, z0, z1, m); };
SK.mat = mat; SK.wallMat = WALL;
})();
