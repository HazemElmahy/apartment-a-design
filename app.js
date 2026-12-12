/* Page logic: <body data-room="master|bed2|reception|kitchen|bath|all"> */
(function () {
"use strict";
var ROOMS = window.ROOMS, page = document.body.getAttribute("data-room"), ALL = page === "all";
var ZONES = [{ id: "hall", name: "Hall and outer walls", short: "Hall", W: 2.1, D: 0.98, pseudo: true }, { id: "balcony", name: "Balcony", short: "Balcony", W: 6.2, D: 2.4, pseudo: true }];   // shared spaces that are not rooms but can still be finished
function zoneOf(id) { return ZONES.filter(function (z) { return z.id === id; })[0]; }
var KEY = "apartment-b-choices", sel = {};
// ---- a whole design as one short code. It is the same list of choices the address used to carry (?reception=4&sofa=2...), with each name cut to two letters and each room to one.
// PKEYS is append-only: a shared link stores positions in this list, so never reorder or remove, only add at the end. A name missing from it still works, written out in full.
var PKEYS = ["master", "bed2", "reception", "kitchen", "bath", "layout", "hide", "curtain", "wallj", "wall", "tile", "floor", "floorc", "door", "doorh", "cerf", "cerw", "pal", "ceilj", "ceilc", "ceil", "ceilled", "ceilsp", "ceilm", "tint", "walk",
  "sofa", "style", "legs", "entry", "bench", "display", "tvmirror", "dining", "colfin", "collight", "colshelf", "colshelflt", "colshelfn", "entrymirror", "entryhooks", "tvsize", "tubshower", "niche", "wc", "basin", "basinstyle", "tubcurtain", "towel", "paper", "wctype", "tools", "bucket", "bin"];
var PROOM = { master: "M", bed2: "B", reception: "R", kitchen: "K", bath: "T" }, PROOMR = { M: "master", B: "bed2", R: "reception", K: "kitchen", T: "bath" }, PAB = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
function packQS(qs) { var out = []; new URLSearchParams(qs).forEach(function (v, k) { var i = PKEYS.indexOf(k), val = encodeURIComponent(v.replace(/(^|,)(master|bed2|reception|kitchen|bath)\./g, function (m, s, r) { return s + PROOM[r]; })).replace(/%2C/g, ",");
  out.push((i >= 0 ? PAB[Math.floor(i / 52)] + PAB[i % 52] : "_" + encodeURIComponent(k) + "=") + val); }); return "1" + out.join("~"); }
function unpackQS(code) { var q = new URLSearchParams(); if (code.charAt(0) !== "1") return ""; code.slice(1).split("~").forEach(function (p) { if (!p) return; var k, v;
  if (p.charAt(0) === "_") { var e = p.indexOf("="); if (e < 0) return; k = decodeURIComponent(p.slice(1, e)); v = p.slice(e + 1); } else { k = PKEYS[PAB.indexOf(p.charAt(0)) * 52 + PAB.indexOf(p.charAt(1))]; v = p.slice(2); } if (!k) return;
  try { v = decodeURIComponent(v); } catch (x) {} q.set(k, v.replace(/(^|,)([MBRKT])/g, function (m, s, r) { return s + PROOMR[r] + "."; })); }); return q.toString(); }
var STKEYS = ["", "-sub", "-hide", "-tint", "-wallj", "-wall", "-tile", "-floor", "-door", "-ceil2", "-cer", "-pal", "-moved"];   // everything that makes up one design in this browser
function stashState() { var o = {}, any = false; STKEYS.forEach(function (k) { var v = localStorage.getItem(KEY + k); if (v != null) { o[k] = v; any = true; } }); return any ? o : null; }
function designsGet() { try { var d = JSON.parse(localStorage.getItem(KEY + "-designs") || "[]"); return Array.isArray(d) ? d : []; } catch (e) { return []; } }
function designsSet(d) { try { localStorage.setItem(KEY + "-designs", JSON.stringify(d)); } catch (e) {} }
var SHARED = false;
try { var hd = /(?:^#|[&;])d=([^&;]+)/.exec(location.hash); if (hd) { var hq = unpackQS(hd[1]), hw = /(?:^#|[&;])w=([-0-9.,]+)/.exec(location.hash), own = /(?:^#|[&;])own=1/.test(location.hash);
  if (hq) { if (!own) { var before = stashState(); if (before) { var dl = designsGet().filter(function (q) { return !q.auto; }); dl.push({ n: "Mine, before the last shared link", raw: before, auto: 1 }); designsSet(dl); } }   // a link from someone else must not silently wipe what this person had
    STKEYS.forEach(function (k) { localStorage.removeItem(KEY + k); }); SHARED = true;
    var hl = /[&;]l=([01])(?:[&;]|$)/.exec(location.hash), ht = /[&;]t=([0-9.]+)(?:[&;]|$)/.exec(location.hash); if (hl) localStorage.setItem("walkLight", hl[1]); if (ht && +ht[1] >= 0 && +ht[1] <= 24) localStorage.setItem("walkHour", String(+ht[1]));   // the sender's lighting and time of day, so the design looks the same
    history.replaceState(null, "", location.pathname + "?" + hq + (hw ? "&walk=" + hw[1] : "") + location.hash.replace(/(^#|[&;])(d|w|own|l|t)=[^&;]*/g, "$1").replace(/[&]{2,}/g, "&").replace(/^#[&;]+/, "#").replace(/^#$/, "")); } } } catch (e) {}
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
// Paint colours: only Jotun's own interior colours (colours.js). The first entry is the default warm white; choices are kept and shared by Jotun code so they survive a catalogue update
var OLDW = ["#f1ede4", "#eadfc8", "#d9c7a8", "#cfc8bc", "#c9cccd", "#b9c4ad", "#b4c4cf", "#e3cdc2", "#e5dac8", "#4c4f52", "#e1dcd1", "#e7dfcd", "#d9d3c7", "#e0ddd3", "#f2f1e8"], WJ = (window.JOTUN || []).slice();
function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function nearJ(list, hex) { var t = hexRgb(hex), b = 0, bd = 1e9; list.forEach(function (j, i) { var q = hexRgb(j.hex), d = (q[0] - t[0]) * (q[0] - t[0]) + (q[1] - t[1]) * (q[1] - t[1]) + (q[2] - t[2]) * (q[2] - t[2]); if (d < bd) { bd = d; b = i; } }); return b; }
if (WJ.length) WJ.unshift(WJ.splice(nearJ(WJ, OLDW[0]), 1)[0]); else WJ = [{ code: "", name: "Warm white", hex: OLDW[0], fam: "White", tone: "Light", lum: 92, desc: "", url: "", ph: 0 }];
var WALLS = WJ.map(function (j) { return [(j.code ? "Jotun " + j.code + " " : "") + j.name, j.hex]; });
function codeW(code) { for (var i = 0; i < WJ.length; i++) if (WJ[i].code === String(code)) return i; return -1; }
function oldW(i) { return i > 0 && i < OLDW.length ? nearJ(WJ, OLDW[i]) : 0; }
function readCols(into, oldIdx, codes) { Object.keys(oldIdx || {}).forEach(function (k) { into[k] = oldW(oldIdx[k]); }); Object.keys(codes || {}).forEach(function (k) { var v = codeW(codes[k]); if (v >= 0) into[k] = v; }); }
function colCodes(m) { var o = {}; Object.keys(m).forEach(function (k) { if (m[k] > 0 && WJ[m[k]]) o[k] = WJ[m[k]].code; }); return o; }
function qCols(name, into, old) { try { var qd = new URLSearchParams(location.search).get(name); if (qd) qd.split(",").forEach(function (t) { var d = t.indexOf("."), id = d > 0 ? t.slice(0, d) : page, s = d > 0 ? t.slice(d + 1) : t, v = old ? oldW(parseInt(s, 10) - 1) : codeW(s); if (v >= 0) into[id] = v; }); } catch (e) {} }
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
// ---- whole-home palettes, one built around each of the four Jotun wall colours, the way a designer would: about 60% walls and ceiling, 30% big furniture and wood, 10% accent.
// The furniture colours are Jotun's own "matching colours" for that wall paint, so everything is known to sit well together. w, ceil: index in WALLS; door: index in DOORC; hd: handle
var PALS = [
  { name: "Warm earth", base: "Jotun 1832 Milky Way", note: "a golden beige", w: 11, ceil: 14, door: 3, hd: 1, sofa: "#d4cbb9", accent: "#9f7d6a", chair: "#7f644c", bed: "#c9bca9", wood: "#7f644c", store: "#efede3", rug: "#ddcbad",
    sw: [["Walls: Milky Way", "#e7dfcd"], ["Ceiling: Skylight", "#f2f1e8"], ["Sofa: Wild Earl", "#d4cbb9"], ["Wood: Olive Brown", "#7f644c"], ["Accent: Rustic Terracotta", "#9f7d6a"], ["Deep accent: Velvet Plum", "#5b494f"]],
    tips: ["<b>Mood:</b> warm, sunny and a little traditional. The yellow in the beige glows in daylight and at night under warm lamps.", "<b>Big pieces:</b> sofa and beds in oatmeal or warm cream linen or bouclé; wardrobes and cabinets in soft off-white so they melt into the wall.", "<b>Wood and metal:</b> walnut or mid-brown wood for tables, doors and chair frames; brushed brass handles and lamps.", "<b>Accents (keep to about 10%):</b> terracotta for armchairs and cushions, one or two plum pieces, a wheat-coloured rug.", "<b>Avoid:</b> cold greys and blue-whites, which make this beige look yellow and dirty."] },
  { name: "Soft stone", base: "Jotun 10341 Limestone", note: "a warm muted beige", w: 12, ceil: 14, door: 8, hd: 0, sofa: "#bbb4a8", accent: "#657078", chair: "#79736d", bed: "#e8e2d4", wood: "#c79a63", store: "#f0efea", rug: "#e8e2d4",
    sw: [["Walls: Limestone", "#d9d3c7"], ["Ceiling: Skylight", "#f2f1e8"], ["Sofa: Sable Stone", "#bbb4a8"], ["Wood: light oak", "#c79a63"], ["Accent: Elegant Blue", "#657078"], ["Small accent: Amber Red", "#9b6c5c"]],
    tips: ["<b>Mood:</b> calm, modern and hotel-like. It is the darkest of the four, so it makes the rooms feel wrapped and cosy; keep the ceiling white to hold the height.", "<b>Big pieces:</b> sofa in a stone or greige weave one or two steps darker than the wall; beds in pale linen; storage in white.", "<b>Wood and metal:</b> light oak or ash for tables and doors; matt black handles, lamps and frames for a crisp outline.", "<b>Accents (about 10%):</b> smoky blue-grey armchairs and cushions; a single amber-red or clay piece per room for warmth.", "<b>Avoid:</b> orange-toned woods and bright primary colours, which fight the muted wall."] },
  { name: "Quiet green", base: "Jotun 1024 Timeless", note: "a golden white with a grey undertone", w: 13, ceil: 14, door: 4, hd: 1, sofa: "#b0ae96", accent: "#7a7861", chair: "#cec1b1", bed: "#c9c3b6", wood: "#c79a63", store: "#efede3", rug: "#d4d3c9",
    sw: [["Walls: Timeless", "#e0ddd3"], ["Ceiling: Skylight", "#f2f1e8"], ["Sofa: Laurel", "#b0ae96"], ["Wood: oak", "#c79a63"], ["Accent: Natural Green", "#7a7861"], ["Chairs: Macchiato", "#cec1b1"]],
    tips: ["<b>Mood:</b> fresh and natural. Jotun notes this white turns slightly greenish beside warm tones, so the scheme leans into that with muted greens.", "<b>Big pieces:</b> sofa in a soft laurel or sage green; beds in washed linen; storage in off-white.", "<b>Wood and metal:</b> natural oak; doors in sage or left in cream; brass or brushed nickel both work.", "<b>Accents (about 10%):</b> deeper olive green for armchairs, macchiato beige for dining chairs, real plants, a touch of muted yellow.", "<b>Avoid:</b> pink-beige and red-brown woods, which bring out the green in the wall in an unflattering way."] },
  { name: "Bright contrast", base: "Jotun 1624 Skylight", note: "a light, golden white", w: 14, ceil: 14, door: 2, hd: 0, sofa: "#7f8b8f", accent: "#3d464e", chair: "#857c6e", bed: "#c9c3b6", wood: "#6f4e33", store: "#f2f1e8", rug: "#aaa79f",
    sw: [["Walls: Skylight", "#f2f1e8"], ["Ceiling: Skylight", "#f2f1e8"], ["Sofa: Storm Blue", "#7f8b8f"], ["Wood: walnut", "#6f4e33"], ["Accent: Midnight Blue", "#3d464e"], ["Chairs: Hipster Brown", "#857c6e"]],
    tips: ["<b>Mood:</b> the brightest and most spacious option: a soft white everywhere, with the furniture doing the talking. Best if the apartment gets limited daylight.", "<b>Big pieces:</b> sofa in a grey-blue; beds in natural linen; wardrobes in the wall white so they disappear.", "<b>Wood and metal:</b> dark walnut for tables and shelves for contrast; charcoal doors with black handles frame each opening.", "<b>Accents (about 10%):</b> midnight blue armchairs and cushions, a grey rug, taupe dining chairs.", "<b>Avoid:</b> making everything white; without the dark wood and blue the rooms will look unfinished."] }
], palN = null;
try { var pl0 = localStorage.getItem(KEY + "-pal"); if (pl0 !== null && pl0 !== "") palN = +pl0; var plq = new URLSearchParams(location.search).get("pal"); if (plq) palN = parseInt(plq, 10) - 1; if (!(palN >= 0 && palN < PALS.length)) palN = null; } catch (e) {}
function palPick(P, it) { var n = it.n || "", ar = (it.w || 0) * (it.d || 0);
  if (/\bTV\b|mirror|lamp|plant|curtain|picture|art\b|hook/i.test(n)) return null;
  return it.c === "rug" ? P.rug : it.c === "sleep" ? P.bed : it.c === "seat" ? (/sofa|couch/i.test(n) || ar >= 0.9 ? P.sofa : /armchair|accent|tub|pouf|ottoman|bench/i.test(n) ? P.accent : P.chair) : it.c === "table" ? P.wood : it.c === "store" ? P.store : null; }
function palRooms() { return ROOMS.filter(function (r) { return ALL || r.id === page; }); }
PALS.forEach(function (P) { var pw = { 11: "1832", 12: "10341", 13: "1024", 14: "1624" }; P.w = Math.max(0, codeW(pw[P.w])); P.ceil = Math.max(0, codeW(pw[P.ceil])); });
function applyPalette(i) { var P = PALS[i]; palN = i; palRooms().forEach(function (r) { wallc[r.id] = P.w; ceilc[r.id] = P.ceil; doorc[r.id] = P.door; doorh[r.id] = P.hd; });
  applyWallColors(); applyDoors(); applyCeil(); save(); syncUrl(); build(); panel(); }
function resetPalette() { palN = null; palRooms().forEach(function (r) { wallc[r.id] = 0; ceilc[r.id] = 0; delete doorc[r.id]; delete doorh[r.id]; delete tint[r.id]; }); applyWallColors(); applyDoors(); applyCeil(); save(); syncUrl(); build(); panel(); }
function palSection() { var where = ALL ? "the whole apartment" : "this room";
  var body = '<p class="muted">Four ready schemes, each built around one Jotun wall colour with furniture colours from Jotun’s own matching list. One tap sets walls, ceiling, doors and furniture for ' + where + "; you can still change any single piece afterwards.</p>";
  PALS.forEach(function (P, i) { body += '<div class="card pal"' + (i === palN ? ' data-on="1"' : "") + '><div class="cardhead"><b>' + P.name + "</b><span class=\"muted\">" + P.base + '</span></div><div class="palsw">' + P.sw.map(function (s) { return '<span title="' + s[0] + '"><i style="background:' + s[1] + '"></i><small>' + s[0] + "</small></span>"; }).join("") + "</div><ul>" + P.tips.map(function (t) { return "<li>" + t + "</li>"; }).join("") + '</ul><button type="button" class="chip" data-pal="' + i + '" aria-pressed="' + (i === palN) + '">' + (i === palN ? "Applied to " + where : "Apply to " + where) + "</button></div>"; });
  body += '<button type="button" class="chip" data-pal-reset="1">Back to the original colours</button>';
  return fold("pal", "Colour palettes", body); }
function applyTints() { SK.itemTints = {}; Object.keys(tint).forEach(function (id) { SK.itemTints[id] = {}; Object.keys(tint[id] || {}).forEach(function (k) { var t = TINTS[tint[id][k]]; if (t && t[1]) SK.itemTints[id][k] = t[1]; }); }); 
  if (palN != null) palRooms().forEach(function (r) { if (r.id === "kitchen" || r.id === "bath") return; var P = PALS[palN], tn = SK.itemTints[r.id] = SK.itemTints[r.id] || {}; effective(r).forEach(function (it) { if (!it.n || tn[it._id]) return; var cl = palPick(P, it); if (cl) tn[it._id] = cl; }); });   // the palette colours every piece the visitor has not coloured by hand
}
// doors: colour and handle finish, per room (the entrance door belongs to the reception)
var DOORC = [["Cream", "#e3d5bf"], ["Taupe", "#a99783"], ["Charcoal", "#4a4c50"], ["Walnut", "#7a4f2c"], ["Sage", "#8c9c85"], ["Navy", "#27375a"], ["Dark walnut", "#4b2e1e"], ["White", "#f1efea"], ["Natural ash", "#d8b38c"]], DOORH = ["Black", "Brass", "Nickel"], doorc = {}, doorh = {};
function hasDoor(r) { return r.ops.some(function (o) { return o.kind === "door" && o.style !== "alu" && !/balcony/i.test(o.label || ""); }); }
function doorDef(r) { return r.ops.some(function (o) { return /entrance/i.test(o.label || ""); }) ? 8 : 0; }
try { var dj = JSON.parse(localStorage.getItem(KEY + "-door") || "{}") || {}; doorc = dj.c || {}; doorh = dj.h || {}; } catch (e) {}
try { [["door", doorc, DOORC.length], ["doorh", doorh, DOORH.length]].forEach(function (f) { var qd = new URLSearchParams(location.search).get(f[0]); if (qd) qd.split(",").forEach(function (t) { var d = t.indexOf("."), id = d > 0 ? t.slice(0, d) : page, v = parseInt(d > 0 ? t.slice(d + 1) : t, 10); if (v >= 1 && v <= f[2]) f[1][id] = v - 1; }); }); } catch (e) {}
function applyDoors() { SK.doorStyle = {}; ROOMS.forEach(function (r) { if (!(doorc[r.id] >= 0 && doorc[r.id] < DOORC.length)) doorc[r.id] = doorDef(r); if (!(doorh[r.id] >= 0 && doorh[r.id] < DOORH.length)) doorh[r.id] = 0; SK.doorStyle[r.id] = { c: DOORC[doorc[r.id]][1], h: doorh[r.id] }; }); }
function setDoor(id, c, h) { if (c != null) doorc[id] = c; if (h != null) doorh[id] = h; applyDoors(); save(); syncUrl(); build(); panel(); }
// ceiling: colour (from the wall palette) and decoration, per room
var CEILS = [["Plain concrete", "No false ceiling, full height"], ["Suspended border", "Border dropped 16 cm all round, middle left high"], ["Thin false ceiling", "Whole ceiling dropped 7 cm, the cavity recessed spotlights need"]], CLED = ["No LED line", "LED corner line", "Magnetic track"], CSPOT = ["No spotlights", "Surface spotlights", "Recessed spotlights"], MAINL = ["Flush light", "Brass rings", "Mushroom pendants", "Knot rings", "Wavy ring", "Twin squares", "Crossed bars", "No main light"], ceilc = {}, ceils = {}, ceill = {}, ceilp = {}, ceilm = {};
function mainDef(id) { return id === "reception" ? 1 : 0; }
try { var cj = JSON.parse(localStorage.getItem(KEY + "-ceil2") || "{}") || {}; ceilc = {}; readCols(ceilc, cj.cj ? null : cj.c, cj.cj); ceils = cj.s || {}; ceill = cj.l || {}; ceilp = cj.p || {}; ceilm = cj.m || {}; } catch (e) {}
qCols("ceilc", ceilc, true); qCols("ceilj", ceilc, false);
try { [["ceil", ceils, 3], ["ceilled", ceill, 3], ["ceilsp", ceilp, 3], ["ceilm", ceilm, 8]].forEach(function (f) { var qd = new URLSearchParams(location.search).get(f[0]); if (qd) qd.split(",").forEach(function (t) { var d = t.indexOf("."), id = d > 0 ? t.slice(0, d) : page, v = parseInt(d > 0 ? t.slice(d + 1) : t, 10); if (v >= 1 && v <= f[2]) f[1][id] = v - 1; }); }); } catch (e) {}
function applyCeil() { ZONES.forEach(function (z) { if (!(ceilc[z.id] >= 0 && ceilc[z.id] < WALLS.length)) ceilc[z.id] = 0; }); SK.ceil = {}; ROOMS.forEach(function (r) { var id = r.id; if (!(ceilc[id] >= 0 && ceilc[id] < WALLS.length)) ceilc[id] = 0; if (!(ceils[id] >= 0 && ceils[id] < 3)) ceils[id] = 0; if (!(ceill[id] >= 0 && ceill[id] < 3)) ceill[id] = 0; if (!(ceilp[id] >= 0 && ceilp[id] < 3)) ceilp[id] = 0; if (ceilp[id] === 2 && !ceils[id]) ceilp[id] = 1; if (!(ceilm[id] >= 0 && ceilm[id] < MAINL.length)) ceilm[id] = mainDef(id); SK.ceil[id] = { c: ceilc[id] ? WALLS[ceilc[id]][1] : null, s: ceils[id], led: ceill[id], sp: ceilp[id], m: ceilm[id] }; }); }
// o: { c: colour, s: ceiling type, led: 0/1, sp: spotlights }. Recessed spotlights need a cavity, so they pull in the thin false ceiling, and going back to bare concrete turns them into surface ones
function setCeil(id, o) {
  if (o.c != null) ceilc[id] = o.c; if (o.led != null) ceill[id] = o.led; if (o.m != null) ceilm[id] = o.m;
  if (o.sp != null) { ceilp[id] = o.sp; if (o.sp === 2 && !ceils[id]) ceils[id] = 2; }
  if (o.s != null) { ceils[id] = o.s; if (o.s === 0 && ceilp[id] === 2) ceilp[id] = 1; if (o.s === 1 && !ceill[id] && !ceilp[id]) { ceill[id] = 1; ceilp[id] = 2; } }
  applyCeil(); save(); syncUrl(); build(); panel();
}
function ceilText(id) { return CEILS[ceils[id]][0] + " · " + CLED[ceill[id]].toLowerCase() + " · " + CSPOT[ceilp[id]].toLowerCase() + " \u00B7 main light: " + MAINL[ceilm[id]].toLowerCase(); }
function r0name(id) { return id === "reception" ? "One over each half of the room" : "In the middle of the room"; }
var wallc = {};
try { var wj0 = localStorage.getItem(KEY + "-wallj"); if (wj0) readCols(wallc, null, JSON.parse(wj0)); else readCols(wallc, JSON.parse(localStorage.getItem(KEY + "-wall") || "{}") || {}, null); } catch (e) {}
qCols("wall", wallc, true); qCols("wallj", wallc, false);
function applyWallColors() { ZONES.forEach(function (z) { if (!(wallc[z.id] >= 0 && wallc[z.id] < WALLS.length)) wallc[z.id] = 0; }); SK.outerWall = wallc.hall ? WALLS[wallc.hall][1] : null; SK.wallColors = {}; ROOMS.forEach(function (r) { if (!(wallc[r.id] >= 0 && wallc[r.id] < WALLS.length)) wallc[r.id] = 0; if (wallc[r.id]) SK.wallColors[r.id] = WALLS[wallc[r.id]][1]; }); }
applyWallColors(); applyDoors(); applyCeil();
function swatches(id) { return WALLS.map(function (w, i) { return '<button type="button" class="sw" data-wc="' + i + '" data-room="' + id + '" aria-label="' + w[0] + '" title="' + w[0] + '" aria-pressed="' + (i === wallc[id]) + '"><i style="background:' + w[1] + '"></i></button>'; }); }
function setWall(id, i) { wallc[id] = i; applyWallColors(); save(); syncUrl(); build(); panel(); }
function save() { try { localStorage.setItem(KEY + "-cer", JSON.stringify({ f: cerF, w: cerW })); } catch (e) {} try { localStorage.setItem(KEY + "-pal", palN == null ? "" : String(palN)); } catch (e) {} try { localStorage.setItem(KEY + "-ceil2", JSON.stringify({ cj: colCodes(ceilc), s: ceils, l: ceill, p: ceilp, m: ceilm })); } catch (e) {} try { localStorage.setItem(KEY + "-door", JSON.stringify({ c: doorc, h: doorh })); } catch (e) {} try { localStorage.setItem(KEY + "-tint", JSON.stringify(tint)); } catch (e) {} try { localStorage.setItem(KEY + "-wallj", JSON.stringify(colCodes(wallc))); localStorage.setItem(KEY + "-tile", JSON.stringify(tilec)); localStorage.setItem(KEY + "-floor", JSON.stringify({ p: floorp, c: floorc })); } catch (e) {} try { localStorage.setItem(KEY + "-hide", JSON.stringify(hidden)); } catch (e) {} try { localStorage.setItem(KEY + "-sub", JSON.stringify(sub)); } catch (e) {} try { localStorage.setItem(KEY, JSON.stringify(sel)); } catch (e) {} }
// the layout is also carried in the address so a link opens the same thing: room pages ?layout=4, apartment page ?master=1&reception=4 (numbers as on the tabs)
try { var qs = new URLSearchParams(location.search); ROOMS.forEach(function (r) { var v = parseInt(qs.get(r.id), 10); if (!(v >= 1) && r.id === page) v = parseInt(qs.get("layout"), 10); if (v >= 1 && v <= r.options.length) sel[r.id] = v - 1; }); } catch (e) {}
try { var qs2 = new URLSearchParams(location.search); ROOMS.forEach(function (r) { Object.keys(r.alts || {}).forEach(function (k) { var v = parseInt(qs2.get(k), 10); if (v >= 1 && v <= r.alts[k].list.length) sub[k] = v - 1; }); }); } catch (e) {}
try { var qh = new URLSearchParams(location.search).get("hide"); if (qh !== null) { ROOMS.forEach(function (r) { if (ALL || r.id === page) hidden[r.id] = []; }); qh.split(",").forEach(function (t) { var d = t.indexOf("."), id = d > 0 ? t.slice(0, d) : page, v = d > 0 ? t.slice(d + 1) : t; if (hidden[id] && /^[a-z]+\d+$/.test(v)) hidden[id].push(v); }); } } catch (e) {}
try { var qc = parseInt(new URLSearchParams(location.search).get("curtain"), 10); if (qc >= 1 && qc <= 3) sub.curtain = qc - 1; } catch (e) {}
if (!(sub.curtain >= 0 && sub.curtain <= 2)) sub.curtain = 0; SK.curtainMode = sub.curtain;   // how curtains open: 0 centre, 1 left, 2 right
var walk0 = null; try { walk0 = new URLSearchParams(location.search).get("walk") || sessionStorage.getItem("walkAt-" + page); } catch (e) {}   // read before the first syncUrl rewrites the address
function stateQS(A, withWalk) {   // every choice as name=value pairs; A: for the whole apartment, not just this page
  var q = new URLSearchParams();
    var hs = []; ROOMS.forEach(function (r) { if (A || r.id === page) hidden[r.id].forEach(function (v) { hs.push(A ? r.id + "." + v : v); }); }); if (hs.length) q.set("hide", hs.join(",")); else q.delete("hide");
    ROOMS.forEach(function (r) { Object.keys(r.alts || {}).forEach(function (k) { q.delete(k); }); if (A || r.id === page) altsOf(r).forEach(function (a) { q.set(a.key, sub[a.key] + 1); }); });
    if (sub.curtain) q.set("curtain", sub.curtain + 1); else q.delete("curtain");
    var ws = []; ROOMS.concat(A ? ZONES : []).forEach(function (r) { if ((A || r.id === page) && wallc[r.id]) ws.push(A ? r.id + "." + WJ[wallc[r.id]].code : WJ[wallc[r.id]].code); }); q.delete("wall"); if (ws.length) q.set("wallj", ws.join(",")); else q.delete("wallj");
    var ts = []; Object.keys(TILEROOMS).forEach(function (id) { if ((A || id === page) && tilec[id] !== TILEROOMS[id]) ts.push(A ? id + "." + (tilec[id] + 1) : tilec[id] + 1); }); if (ts.length) q.set("tile", ts.join(",")); else q.delete("tile");
    [["floor", floorp, 0], ["floorc", floorc, 1]].forEach(function (f) { var out = []; ROOMS.forEach(function (r) { if ((A || r.id === page) && f[1][r.id] !== floorDef(r.id)[f[2]]) out.push(A ? r.id + "." + (f[1][r.id] + 1) : f[1][r.id] + 1); }); if (out.length) q.set(f[0], out.join(",")); else q.delete(f[0]); });
    if (A) ROOMS.forEach(function (r) { q.set(r.id, sel[r.id] + 1); }); else q.set("layout", sel[page] + 1);
    [["door", doorc, doorDef], ["doorh", doorh, function () { return 0; }]].forEach(function (f) { var out = []; ROOMS.forEach(function (r) { if ((A || r.id === page) && hasDoor(r) && f[1][r.id] !== f[2](r)) out.push(A ? r.id + "." + (f[1][r.id] + 1) : f[1][r.id] + 1); }); if (out.length) q.set(f[0], out.join(",")); else q.delete(f[0]); });
    [["cerf", cerF], ["cerw", cerW]].forEach(function (f) { var out = []; ROOMS.concat(A ? ZONES : []).forEach(function (r) { if ((A || r.id === page) && f[1][r.id] != null && f[1][r.id] < CER.length) out.push(A ? r.id + "." + (f[1][r.id] + 1) : f[1][r.id] + 1); }); if (out.length) q.set(f[0], out.join(",")); else q.delete(f[0]); });
    if (palN != null) q.set("pal", palN + 1); else q.delete("pal");
    q.delete("ceilc"); var cjs = []; ROOMS.concat(A ? ZONES : []).forEach(function (r) { if ((A || r.id === page) && ceilc[r.id]) cjs.push(A ? r.id + "." + WJ[ceilc[r.id]].code : WJ[ceilc[r.id]].code); }); if (cjs.length) q.set("ceilj", cjs.join(",")); else q.delete("ceilj");
    [["ceil", ceils], ["ceilled", ceill], ["ceilsp", ceilp], ["ceilm", ceilm]].forEach(function (f) { var out = []; ROOMS.forEach(function (r) { if ((A || r.id === page) && (f[0] === "ceilm" ? f[1][r.id] !== mainDef(r.id) : f[1][r.id])) out.push(A ? r.id + "." + (f[1][r.id] + 1) : f[1][r.id] + 1); }); if (out.length) q.set(f[0], out.join(",")); else q.delete(f[0]); });
    var tq = []; ROOMS.forEach(function (r) { if (A || r.id === page) Object.keys(tint[r.id] || {}).forEach(function (k) { if (tint[r.id][k]) tq.push((A ? r.id + "." : "") + k + "-" + tint[r.id][k]); }); }); if (tq.length) q.set("tint", tq.join(",")); else q.delete("tint");
    if (withWalk && walking) q.set("walk", walkAt());
    return q.toString();
}
function walkAt() { return [camera.position.x, camera.position.z, yaw, pitch].map(function (v) { return v.toFixed(2); }).join(","); }
function syncUrl() {   // the address bar stays short: choices are kept in this browser, and a share link packs them into one code
  try { if (walking) sessionStorage.setItem("walkAt-" + page, walkAt()); else sessionStorage.removeItem("walkAt-" + page);   // walk mode and where you stand survive a refresh
    if (location.search) history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
}
function shareLink(code, here) { return location.origin + location.pathname + "#d=" + code + (shareLight ? "&l=" + (realLight ? 1 : 0) + "&t=" + hour : "") + (here && walking ? "&w=" + walkAt() : ""); }
function curCode() { return packQS(stateQS(true, false)); }
function openDesign(d) { if (d.raw) { STKEYS.forEach(function (k) { localStorage.removeItem(KEY + k); }); Object.keys(d.raw).forEach(function (k) { localStorage.setItem(KEY + k, d.raw[k]); }); location.replace(location.pathname); location.reload(); return; }
  location.replace(location.pathname + "#d=" + d.c + "&own=1"); location.reload(); }
function shareOut(url, btn, title) { var done = function (t) { if (!btn) return; var old = btn.textContent; btn.textContent = t; setTimeout(function () { btn.textContent = old; }, 1800); };
  if (navigator.share && TOUCHY) { navigator.share({ title: title || "Apartment design", text: title || "Have a look at this version of the apartment", url: url }).catch(function () {}); return; }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { done("Link copied"); }, function () { window.prompt("Copy this link", url); }); else window.prompt("Copy this link", url); }
var shareHere = false, shareLight = true;
function shareClick(e) { var sb = e.target.closest("[data-share],[data-dopen],[data-dshare],[data-ddel]"); if (!sb) return false; var redo = function () { panel(); if (pk && pk.kind === "share") drawPicker(); }; { var ds = designsGet(), act = sb.getAttribute("data-share");
    if (act === "here") { shareHere = sb.checked; return true; } if (act === "light") { shareLight = sb.checked; return true; }
    if (act === "now") { shareOut(shareLink(curCode(), shareHere), sb); return true; }
    if (act === "save") { var ni = sb.closest(".sharebox").querySelector("input[type=text]"), nm = (ni.value || "").trim() || "Design " + (ds.filter(function (q) { return !q.auto; }).length + 1), ex = -1; ds.forEach(function (q, i) { if (q.n === nm) ex = i; }); var ent = { n: nm, c: curCode() }; if (ex >= 0) ds[ex] = ent; else ds.push(ent); designsSet(ds); redo(); return true; }
    if (sb.hasAttribute("data-dopen")) { var od = ds[+sb.getAttribute("data-dopen")]; if (od && window.confirm("Open \u201C" + od.n + "\u201D? It replaces what is on screen now, so save that first if you want to keep it.")) openDesign(od); return true; }
    if (sb.hasAttribute("data-dshare")) { var sd = ds[+sb.getAttribute("data-dshare")]; if (sd) shareOut(shareLink(sd.c, false), sb, sd.n); return true; }
    if (sb.hasAttribute("data-ddel")) { var di = +sb.getAttribute("data-ddel"); if (ds[di] && window.confirm("Delete \u201C" + ds[di].n + "\u201D?")) { ds.splice(di, 1); designsSet(ds); redo(); } return true; } } return true; }
function shareBox() { var ds = designsGet(), h = '<div class="sharebox"><h2>Share and saved designs</h2><button type="button" class="copy" data-share="now">' + (navigator.share && TOUCHY ? "Share this design\u2026" : "Copy link to this design") + "</button>" + (walking ? '<label class="shhere"><input type="checkbox" data-share="here"' + (shareHere ? " checked" : "") + "> Open in walk mode, where I am standing</label>" : '<p class="muted shhere">To share your position, go into walk mode first; the link then can open where you stand.</p>') + '<label class="shhere"><input type="checkbox" data-share="light"' + (shareLight ? " checked" : "") + "> Include my lighting (" + (realLight ? "realistic" : "simple") + ") and time of day (" + hourText() + ")</label>" + '<p class="muted">The link carries every room\u2019s layout, colours, tiles and lights, plus what you tick above. Pieces you moved by hand are not included.</p>';
  h += '<div class="shsave"><input type="text" maxlength="40" placeholder="Name, for example Mum\u2019s idea" aria-label="Name for this design" id="design-name"><button type="button" class="chip" data-share="save">Save</button></div>';
  if (ds.length) h += '<ul class="designs">' + ds.map(function (d, i) { return "<li><b>" + esc(d.n) + '</b><span><button type="button" class="chip" data-dopen="' + i + '">Open</button>' + (d.c ? '<button type="button" class="chip" data-dshare="' + i + '">Share</button>' : "") + '<button type="button" class="chip danger" data-ddel="' + i + '" aria-label="Delete ' + esc(d.n) + '">\u00D7</button></span></li>'; }).join("") + "</ul>"; else h += '<p class="muted">Save versions here to compare them, for example yours and one each family member suggests.</p>';
  return h + "</div>"; }
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
function $(id) { return document.getElementById(id); }

// ---------- navigation ----------
$("nav").innerHTML = '<a href="index.html"' + (ALL ? ' aria-current="page"' : "") + ">Whole apartment</a>" +
  ROOMS.map(function (r) { return '<a href="' + r.id + '.html"' + (r.id === page ? ' aria-current="page"' : "") + ">" + esc(r.short || r.name) + "</a>"; }).join("") + '<a href="plan.html">Original plan</a>';

// ---------- three.js ----------
var view = $("view"), renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
var gfx = { mir: false, sh: true, hd: false }; try { Object.assign(gfx, JSON.parse(localStorage.getItem(KEY + "-gfx") || "{}") || {}); } catch (e) {}   // graphics extras the visitor can switch: mirror reflections, shadows, full sharpness
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, gfx.hd ? 2 : 1.25)); renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.72;
renderer.shadowMap.enabled = !!gfx.sh; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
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
function build() { moving = null; setTimeout(function () { applyMoves(); if (walking) collect(); }, 0); applyTints(); flying = []; held = null; setTimeout(function () { findMirrors(); world.traverse(function (o) { if (o.userData.remote && o.parent !== world) settle(o); }); }, 0);
  clearWorld();
  if (ALL) {
    // rooms that sit closer together than one wall thickness: each builds its shared wall thin enough to stop short of the other room, so every room shows its own colour and tiles on its own side
    SK.wallThin = {}; ROOMS.forEach(function (A) { var th = SK.wallThin[A.id] = {}; ROOMS.forEach(function (B) { if (A === B) return; var ox = Math.min(A.gx + A.W, B.gx + B.W) - Math.max(A.gx, B.gx) > 0.05, oy = Math.min(A.gy + A.D, B.gy + B.D) - Math.max(A.gy, B.gy) > 0.05;
      [["N", ox, A.gy - (B.gy + B.D)], ["S", ox, B.gy - (A.gy + A.D)], ["W", oy, A.gx - (B.gx + B.W)], ["E", oy, B.gx - (A.gx + A.W)]].forEach(function (q) { if (q[1] && q[2] > 0.03 && q[2] < SK.T + 0.02) th[q[0]] = Math.min(th[q[0]] || 9, q[2] - 0.02); }); }); });
    ROOMS.forEach(function (r) { var g = SK.buildRoom(r, sel[r.id], effective(r), flagsOf(r)); g.position.set(r.gx - X0, 0, r.gy); world.add(g); built.push({ room: r, group: g }); world.add(label(r.short || r.name, r.gx - X0 + r.W / 2, r.gy + r.D / 2, 3.1)); });
    SK.skin = true; var extra = new THREE.Group(); world.add(extra); extraCeil = [];
    var zcer = function (z) { return cerF[z] != null && cerF[z] < CER.length ? SK.cerFloor(cerF[z]) : SK.floorMaterial("tile"); }, zceil = function (z) { return SK.ceilMat(ceilc[z] ? WALLS[ceilc[z]][1] : undefined); };
    function slab(x, y, w, d, kind, name, colr) {
      var hz = name === "Hall" ? "hall" : null, m = hz ? zcer(hz) : kind ? SK.floorMaterial(kind) : SK.mat(colr, 0.9), f = SK.floorMesh([[x - X0 - 0.15, y - 0.15], [x - X0 + w + 0.15, y - 0.15], [x - X0 + w + 0.15, y + d + 0.15], [x - X0 - 0.15, y + d + 0.15]], m); f.position.y = -0.002; extra.add(f); if (hz) { f.userData.floor = true; f.userData.zone = hz; }
      if (name !== "Shaft") { var cf = new THREE.Mesh(f.geometry, hz ? zceil(hz) : SK.ceilMat()); cf.position.y = 2.794; cf.visible = false; extra.add(cf); extraCeil.push(cf); if (hz) { cf.userData.ceiling = true; cf.userData.zone = hz; } }
      if (name) world.add(label(name, x - X0 + w / 2, y + d / 2, 3.1));
    }
    slab(15.81, 3.99, 2.1, 0.98, "tile", "Hall"); slab(10.19, 0.25, 2.75, 4.6, null, "Stairs", "#c9c6bf"); slab(15.81, 0.25, 2.1, 1.2, null, "Shaft", "#8f9499");
    // balcony: wraps the east and south sides of bedroom 2. Its parapet is one smooth curve that grows out of the master bedroom's outer wall at the top and meets the reception's outer corner at the bottom
    var balC = [[22.98, 5.0], [23.2, 5.6], [23.42, 6.88], [23.37, 8.25], [23.24, 8.92], [23.43, 10.03], [23.18, 10.67], [22.62, 11.09], [21.92, 11.15], [21.31, 10.83], [20.27, 11.07], [18.98, 11.12], [17.9, 10.98], [17.26, 10.82]];
    var bcv = new THREE.CatmullRomCurve3(balC.map(function (p) { return new THREE.Vector3(p[0] - X0, 0, p[1]); }), false, "centripetal"), bsp = bcv.getSpacedPoints(160), PT = 0.1;
    var bal = bsp.map(function (p) { return [p.x, p.z]; }).concat([[17.26 - X0, 9.7], [21.38 - X0, 9.7], [21.38 - X0, 5.0]]);
    var bf = SK.floorMesh(bal, zcer("balcony")); bf.position.y = -0.004; extra.add(bf); bf.userData.floor = true; bf.userData.zone = "balcony";
    var bcl = new THREE.Mesh(bf.geometry, zceil("balcony")); bcl.position.y = 2.79; bcl.visible = false; bcl.userData.ceiling = true; bcl.userData.zone = "balcony"; extra.add(bcl); extraCeil.push(bcl);   // the slab of the balcony above world.add(label("Balcony", 22.4 - X0, 8.0, 1.6));
    // parapet, 1.05 m high: a smooth ribbon to look at, and short unseen blocks along it to stop you walking through
    var pm2 = SK.mat(wallc.balcony ? WALLS[wallc.balcony][1] : "#e3ded3", 0.9).clone(); pm2.side = THREE.DoubleSide;
    var nrm = bsp.map(function (p, k) { var q0 = bsp[Math.max(0, k - 1)], q1 = bsp[Math.min(bsp.length - 1, k + 1)], dx = q1.x - q0.x, dz = q1.z - q0.z, l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; });
    var psh = new THREE.Shape(); bsp.forEach(function (p, k) { var x = p.x + nrm[k][0] * PT / 2, z = p.z + nrm[k][1] * PT / 2; if (k) psh.lineTo(x, -z); else psh.moveTo(x, -z); });
    for (var k = bsp.length - 1; k >= 0; k--) psh.lineTo(bsp[k].x - nrm[k][0] * PT / 2, -(bsp[k].z - nrm[k][1] * PT / 2));
    var pgeo = new THREE.ExtrudeGeometry(psh, { depth: 1.05, bevelEnabled: false, curveSegments: 1 }); pgeo.rotateX(-Math.PI / 2); pgeo.computeVertexNormals();
    var pme = new THREE.Mesh(pgeo, pm2); pme.castShadow = pme.receiveShadow = true; pme.userData.noCollide = true; pme.userData.zone = "balcony"; pme.userData.zwall = true; extra.add(pme);
    for (var i = 0; i + 4 < bsp.length + 3; i += 4) { var a = bsp[i], b = bsp[Math.min(bsp.length - 1, i + 4)], dx = b.x - a.x, dy = b.z - a.z, L = Math.hypot(dx, dy); if (L < 0.01) continue; var me = new THREE.Mesh(new THREE.BoxGeometry(L, 1.05, 0.1), pm2);
      me.position.set((a.x + b.x) / 2, 0.525, (a.z + b.z) / 2); me.rotation.y = -Math.atan2(dy, dx); me.visible = false; me.raycast = function () {}; extra.add(me); }
    center.set((23.45 - X0) / 2, 0.6, 5.6); radius = 9.2;
  } else {
    var r = ROOMS.filter(function (q) { return q.id === page; })[0], g = SK.buildRoom(r, sel[r.id], effective(r), flagsOf(r)); world.add(g); built.push({ room: r, group: g });
    center.set(r.W / 2, 0.8, r.D / 2); radius = 0.5 * Math.sqrt(r.W * r.W + r.D * r.D + 7.8);
  }
  sun.target.position.copy(center);
  var sc = sun.shadow.camera; sc.left = sc.bottom = -radius * 1.5; sc.right = sc.top = radius * 1.5; sc.near = 0.5; sc.far = radius * 6; sc.updateProjectionMatrix(); applyLight();
  applyWalls(); if (walking) { collect(); var fp = freeSpot(camera.position.x, camera.position.z); camera.position.x = fp[0]; camera.position.z = fp[1]; } draw();
}
function applyWalls() { SK.clip.constant = (lowWalls && !walking) ? 1.15 : 99; }
var NORM = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };
function updateHidden() {
  var dx = camera.position.x - controls.target.x, dz = camera.position.z - controls.target.z, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  var top = Math.hypot(camera.position.x - controls.target.x, camera.position.z - controls.target.z) < 0.25 * (camera.position.y - controls.target.y);
  world.children.forEach(function (o) { if (o.isSprite) o.visible = !walking; });
  extraCeil.forEach(function (c) { c.visible = walking; });
  built.forEach(function (b) { if (b.group.userData.ceiling) b.group.userData.ceiling.visible = walking; if (b.group.userData.cdeco) b.group.userData.cdeco.visible = walking; var w = b.group.userData.walls; for (var s in w) w[s].visible = walking || lowWalls || !hideNear || top || (NORM[s][0] * dx + NORM[s][1] * dz) < 0.3; });
}
// ---- moving furniture in walk mode: G picks a piece up, it then travels and turns with you, G or E sets it down. Offsets are kept per room and piece
var moved = {}, moving = null;
try { moved = JSON.parse(localStorage.getItem(KEY + "-moved") || "{}") || {}; } catch (e) {}
function moveKey(it) { return it._id + "@" + it.x + "," + it.y; }
function pieceMid(it) { return [it.x + (it.w || 0) / 2, it.y + (it.d || 0) / 2]; }
function placePiece(g, m) { var c = pieceMid(g.userData.piece), cs = Math.cos(m[2]), sn = Math.sin(m[2]); g.rotation.y = m[2]; g.position.set(c[0] + m[0] - (c[0] * cs + c[1] * sn), 0, c[1] + m[1] - (-c[0] * sn + c[1] * cs)); }
function applyMoves() { built.forEach(function (b) { var mm = moved[b.room.id]; if (!mm) return; b.group.children.forEach(function (g) { var it = g.userData.piece; if (it && it._id && mm[moveKey(it)]) placePiece(g, mm[moveKey(it)]); }); }); }
function aimYaw() { var d = camera.getWorldDirection(new THREE.Vector3()); return Math.atan2(d.x, d.z); }
function pieceOf(res) { return res && res.obj && res.obj.userData.piece && res.obj.userData.piece._id && res.room ? res.obj : null; }
// Collision while carrying: every piece is a turned rectangle on the floor with a height range and a rough weight. The carried piece slides along walls and columns,
// shoves lighter pieces out of its way, and is stopped by heavier ones (and so are you, since you are holding it). Turning it is checked the same way.
function pieceMass(it, name) { var ar = (it.w || 0) * (it.d || 0), c = it.c;
  if (/\bwall\b|fitted|wardrobe|\bTV\b|mirror|kitchen|counter|fridge|freezer|cooker|oven|sink|toilet|bath|shower|basin|washing|vitrine|bookcase/i.test(name || "")) return 500;
  return c === "seat" ? (ar < 0.45 ? 8 : 45 * ar + 20) : c === "table" ? 25 * ar + 8 : c === "sleep" ? 90 : c === "store" ? 60 * ar + 25 : 30 * ar + 10; }
function pieceInfo(g, room, m) { var it = g.userData.piece, bb = new THREE.Box3().setFromObject(g), c = pieceMid(it), nm = (g.userData.item || it).n || "";
  var p = { g: g, it: it, m: m, c: c, hw: (it.w || 0) / 2, hd: (it.d || 0) / 2, y0: bb.min.y, y1: bb.max.y, mass: pieceMass(it, nm), table: it.c === "table" || it.t === "Table", seat: it.c === "seat" }, e = pieceExt(p), x = c[0] + m[0], z = c[1] + m[1];
  p.b = [Math.min(0, x - e[0]), Math.min(0, z - e[1]), Math.max(room.W, x + e[0]), Math.max(room.D + (room.bow ? room.bow.rise : 0), z + e[1])]; return p; }
function pieceExt(p) { var cs = Math.abs(Math.cos(p.m[2])), sn = Math.abs(Math.sin(p.m[2])); return [p.hw * cs + p.hd * sn, p.hw * sn + p.hd * cs]; }
function wallFix(p) { var e = pieceExt(p), x = p.c[0] + p.m[0], z = p.c[1] + p.m[1]; return [Math.max(p.b[0] - (x - e[0]), 0) + Math.min(p.b[2] - (x + e[0]), 0), Math.max(p.b[1] - (z - e[1]), 0) + Math.min(p.b[3] - (z + e[1]), 0)]; }
function pieceHit(p, q) {   // null, or the shortest shift that would move q clear of p
  if (!(p.y0 < q.y1 - 0.02 && q.y0 < p.y1 - 0.02)) return null; var tuck = (p.table && q.seat) || (q.table && p.seat), best = null, bo = 1e9;
  var H = function (o) { var s = tuck && o.table ? 0.3 : 0; return [Math.max(0.08, o.hw - s), Math.max(0.08, o.hd - s)]; }, hp = H(p), hq = H(q);   // a chair may slide part-way under a table
  var A = function (o) { var cs = Math.cos(o.m[2]), sn = Math.sin(o.m[2]); return [[cs, -sn], [sn, cs]]; }, ap = A(p), aq = A(q), dx = q.c[0] + q.m[0] - p.c[0] - p.m[0], dz = q.c[1] + q.m[1] - p.c[1] - p.m[1], ax = ap.concat(aq);
  for (var k = 0; k < 4; k++) { var n = ax[k], R = function (o, h, a2) { return h[0] * Math.abs(a2[0][0] * n[0] + a2[0][1] * n[1]) + h[1] * Math.abs(a2[1][0] * n[0] + a2[1][1] * n[1]); }, d = dx * n[0] + dz * n[1], ov = R(p, hp, ap) + R(q, hq, aq) - Math.abs(d);
    if (ov <= 0.001) return null; if (ov < bo) { bo = ov; var sg = d < 0 ? -1 : 1; best = [n[0] * ov * sg, n[1] * ov * sg]; } }
  return best; }
function moveStart(res) { var g = pieceOf(res); if (!g || held || sitting) return false; var it = g.userData.piece, room = res.room, rid = room.id, mm = moved[rid] = moved[rid] || {}, m = (mm[moveKey(it)] || [0, 0, 0]).slice(), bg = null; built.forEach(function (b) { if (b.room === room) bg = b.group; });
  var c = pieceMid(it), wx = bg.position.x + c[0] + m[0], wz = bg.position.z + c[1] + m[1], ph = aimYaw(), dx = wx - camera.position.x, dz = wz - camera.position.z, f = dx * Math.sin(ph) + dz * Math.cos(ph), rt = dx * Math.cos(ph) - dz * Math.sin(ph);
  var me = pieceInfo(g, room, m), others = []; bg.children.forEach(function (o) { var t = o.userData.piece; if (!t || !t._id || o === g || !o.visible || !(t.w > 0 && t.d > 0)) return; var p = pieceInfo(o, room, (mm[moveKey(t)] || [0, 0, 0]).slice()); if (p.y1 < 0.08) return; others.push(p); });   // rugs and other flat things never block
  (room.cols || []).forEach(function (cl) { others.push({ fixed: true, it: {}, m: [0, 0, 0], c: [cl[0] + cl[2] / 2, cl[1] + cl[3] / 2], hw: cl[2] / 2, hd: cl[3] / 2, y0: 0, y1: 2.8, mass: 1e9 }); });
  var all = [me].concat(others); all.forEach(function (p, i) { p.i = i; p.skip = {}; }); all.forEach(function (p) { all.forEach(function (q) { if (p.i < q.i && pieceHit(p, q)) p.skip[q.i] = q.skip[p.i] = 1; }); });   // pieces that already overlap (a TV above its shelf) are left alone
  moving = { g: g, it: it, rid: rid, bg: bg, m: m, f: Math.max(0.45, f), r: rt, ph0: ph, ry0: m[2], me: me, others: others, last: m.slice(), pushed: [] }; g.userData.noCollide = true; collect(); draw(); return true; }
function movePush(q, B, v) { var old = B.m.slice(); B.m[0] += v[0] * 1.02; B.m[1] += v[1] * 1.02; var wf = wallFix(B), ok = Math.abs(wf[0]) + Math.abs(wf[1]) < 1e-4;
  if (ok) for (var k = 0; k < q.others.length; k++) { var C = q.others[k]; if (C !== B && !B.skip[C.i] && pieceHit(B, C)) { ok = false; break; } }
  if (!ok) { B.m[0] = old[0]; B.m[1] = old[1]; return false; } placePiece(B.g, B.m); if (q.pushed.indexOf(B) < 0) q.pushed.push(B); return true; }
function moveStep() { if (!moving) return; var q = moving, A = q.me, ph = aimYaw(), c = pieceMid(q.it), wx = camera.position.x + q.f * Math.sin(ph) + q.r * Math.cos(ph), wz = camera.position.z + q.f * Math.cos(ph) - q.r * Math.sin(ph), k, it2, v;
  var want = [wx - q.bg.position.x - c[0], wz - q.bg.position.z - c[1], q.ry0 + ph - q.ph0]; q.m[0] = want[0]; q.m[1] = want[1]; q.m[2] = want[2];
  for (it2 = 0; it2 < 4; it2++) { v = wallFix(A); q.m[0] += v[0]; q.m[1] += v[1];
    for (k = 0; k < q.others.length; k++) { var B = q.others[k]; if (A.skip[B.i]) continue; v = pieceHit(A, B); if (!v) continue;
      if (!B.fixed && B.mass < 200 && B.mass <= A.mass && movePush(q, B, v)) continue; q.m[0] -= v[0]; q.m[1] -= v[1]; } }
  var bad = false; v = wallFix(A); if (Math.abs(v[0]) + Math.abs(v[1]) > 0.002) bad = true; for (k = 0; k < q.others.length && !bad; k++) { v = !A.skip[q.others[k].i] && pieceHit(A, q.others[k]); if (v && Math.abs(v[0]) + Math.abs(v[1]) > 0.004) bad = true; }
  if (bad) { q.m[0] = q.last[0]; q.m[1] = q.last[1]; q.m[2] = q.last[2]; q.ry0 = q.m[2] - ph + q.ph0; }   // wedged: stay where it last fitted, and do not let it turn either
  var nx = camera.position.x + q.m[0] - want[0], nz = camera.position.z + q.m[1] - want[1]; if (free(nx, nz)) { camera.position.x = nx; camera.position.z = nz; } else { q.f = Math.max(0.45, q.f - Math.hypot(q.m[0] - want[0], q.m[1] - want[1])); }   // you are holding it: what stops the piece stops you
  q.last = q.m.slice(); placePiece(q.g, q.m); draw(); }
function moveEnd() { if (!moving) return; var q = moving, rd = function (m) { return m.map(function (x) { return Math.round(x * 1000) / 1000; }); }; moving = null; delete q.g.userData.noCollide; moved[q.rid][moveKey(q.it)] = rd(q.m); q.pushed.forEach(function (B) { moved[q.rid][moveKey(B.it)] = rd(B.m); });
  try { localStorage.setItem(KEY + "-moved", JSON.stringify(moved)); } catch (e) {} toolbarState(); collect(); world.children.slice().forEach(function (o) { if (o.userData.prop && o !== held) settle(o); }); draw(); }
function moveReset(rid, it) { if (moved[rid]) { if (it) delete moved[rid][moveKey(it)]; else delete moved[rid]; } try { localStorage.setItem(KEY + "-moved", JSON.stringify(moved)); } catch (e) {} build(); }
var extraCeil = [], dirty = true, walking = false, doorsOpen = false, keys = {}, yaw = 0, pitch = 0, colliders = [], lastT = 0, RAD = 0.22;
function draw() { dirty = true; }
function collect() {
  colliders = []; world.updateMatrixWorld(true); var bx = new THREE.Box3();
  world.traverse(function (o) {
    if (!o.isMesh) return; for (var p = o; p; p = p.parent) if (p.userData && p.userData.noCollide) return;
    bx.setFromObject(o); if (bx.max.y < 0.3 || bx.min.y > 1.6) return; colliders.push([bx.min.x, bx.min.z, bx.max.x, bx.max.z, bx.min.y, bx.max.y]);
  });
  doorBlocks = [];   // a closed room door or doorway curtain blocks the way until it is opened by hand
  built.forEach(function (b) { (b.group.userData.doors || []).forEach(function (p) { var d = p.userData.door; if (d.manual || d.win) return;
    p.rotation.y = d.base; if (d.apply) d.apply(0); p.updateMatrixWorld(true); bx.setFromObject(p); doorBlocks.push({ d: d, c: [bx.min.x, bx.min.z, bx.max.x, bx.max.z] });
    var e = d.t * d.t * (3 - 2 * d.t); p.rotation.y = d.base + d.delta * e; if (d.apply) d.apply(e); p.updateMatrixWorld(true); }); });
}
var doorBlocks = [];
function inBox(c, x, z, m) { return x > c[0] - m && x < c[2] + m && z > c[1] - m && z < c[3] + m; }
function free(x, z, tall) {
  for (var k = 0; k < doorBlocks.length; k++) { var db = doorBlocks[k]; if (db.d.t < 0.6 && inBox(db.c, x, z, RAD * 0.7) && !inBox(db.c, camera.position.x, camera.position.z, RAD * 0.7)) return false; }
  var top = feet + (tall || bodyH());
  for (var i = 0; i < colliders.length; i++) { var c = colliders[i]; if (c[5] <= feet + 0.05 || c[4] >= top) continue;   // things you are standing above, or low enough to duck under, do not block
    if (x > c[0] - RAD && x < c[2] + RAD && z > c[1] - RAD && z < c[3] + RAD) return false; } return true; }
// jumping and crouching: feet is how high you stand (0 on the floor, more on top of furniture you jumped onto)
var feet = 0, vy = 0, crouch = 0, crouchHold = false;
function bodyH() { return crouch > 0.5 ? 1.15 : 1.7; }
function groundAt(x, z) { var g = 0; colliders.forEach(function (c) { if (c[5] <= feet + 0.05 && c[5] > g && inBox(c, x, z, 0.08)) g = c[5]; }); return g; }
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
var HOLDQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), DOWN = new THREE.Vector3(0, -1, 0), held = null, flying = [], pray = new THREE.Raycaster(), pv = new THREE.Vector3(), pn = new THREE.Vector3(), pq = new THREE.Vector3();
function grab(me) {
  world.updateMatrixWorld(true); world.attach(me); flying = flying.filter(function (f) { return f.me !== me; });
  sizeProp(me); held = me; draw();
}
function sizeProp(me) { if (!me.geometry.boundingBox) me.geometry.computeBoundingBox(); var sz = me.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(me.scale), d = [sz.x, sz.y, sz.z].sort(function (p, q) { return p - q; }); me.userData.sz = sz; me.userData.r = Math.max(0.025, d[1] / 2); }
function settle(me) { world.updateMatrixWorld(true); world.attach(me); sizeProp(me); flying.push({ me: me, v: new THREE.Vector3(), spin: 0, axis: new THREE.Vector3(1, 0, 0), t: 0, quiet: true }); }   // let it drop onto whatever is under it
function putDown() { if (held && held.userData.remote && tvMenu) tvMenuSet(false);   // set the held thing down where you are aiming, if that is within reach; otherwise just in front of you
  if (!held) return false; var me = held, ap = aimPoint(), res = pickAt(ap[0], ap[1]); held = null; camera.getWorldDirection(pv);
  if (res && res.dist <= REACH && res.point) me.position.copy(res.point).addScaledVector(pv, -0.06); else me.position.copy(camera.position).addScaledVector(pv, 0.5);
  me.position.y += 0.06; flying.push({ me: me, v: new THREE.Vector3(), spin: 0, axis: new THREE.Vector3(1, 0, 0), t: 0, quiet: true }); draw(); return true;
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
      var ar = arms[1], thin = Math.min(held.userData.sz.x, held.userData.sz.y, held.userData.sz.z);   // palm turned up with the fingers curled round: the thing lies along the hand, not across it
      ar.hand.rotation.y = Math.PI / 2; ar.fingers.rotation.z = 0.75; ar.thumb.rotation.set(0.5, 0, 0.9); sh.updateMatrixWorld(true);
      held.position.set(0, -0.63, -(0.02 + thin / 2)); sh.localToWorld(held.position); sh.getWorldQuaternion(held.quaternion); held.quaternion.multiply(HOLDQ);
    } if (!walking) { flying.push({ me: held, v: new THREE.Vector3(), spin: 0, axis: new THREE.Vector3(1, 0, 0), t: 0 }); held = null; } }
  flying.forEach(function (f) {
    var me = f.me, r = me.userData.r; f.t += dt; f.v.y -= 9.8 * dt; var sp = f.v.length(), step = sp * dt;
    if (f.t > 8 || me.position.y < -0.5) { me.position.y = Math.max(me.position.y, 0); rest(f, me.position.y < 0.02 ? 0 : me.position.y - r); return; }
    var hit = sp > 1e-4 ? solidHit(me.position, pv.copy(f.v).divideScalar(sp), step + r, me) : null;
    if (hit) { pn.copy(hit.face.normal).transformDirection(hit.object.matrixWorld); if (pn.dot(f.v) > 0) pn.negate();
      var vn = f.v.dot(pn); f.v.addScaledVector(pn, -1.35 * vn).multiplyScalar(0.8); f.spin *= 0.5; me.position.copy(hit.point).addScaledVector(pn, r);
      if (-vn > 1.2 && !f.quiet) footstep(); f.hits = (f.hits || 0) + 1; if (f.hits > 40) { rest(f, me.position.y - r); return; }   // wedged somewhere: stop there
      if (pn.y > 0.7 && f.v.length() < 0.9) rest(f, hit.point.y); }
    else { me.position.addScaledVector(f.v, dt); me.rotateOnAxis(f.axis, f.spin * dt); }
  });
  flying = flying.filter(function (f) { return !f.done; }); return !!held || flying.length > 0;
}
function sitAt() {   // X: sit on the seat you are aiming at, or stand up again; works with something in your hand
  if (sitting) { standUp(); return true; } var ap = aimPoint(), res = pickAt(ap[0], ap[1]); if (!canSit(res) || (res.door && res.door.key)) return false; sitOn(res); return true;
}
function useAt(x, y) { if (moving) { moveEnd(); return true; }
  if (held && TOUCH && !tvMenu && !sitting) { var rs = pickAt(x, y); if (canSit(rs) && !rs.door) { sitOn(rs); return true; } }   // on a phone the one use button also sits while you hold something
  if (held && held.userData.remote) { if (tvMenu) tvChoose(); else tvRemote(); return true; } if (held) { throwHeld(); return true; } var res = pickAt(x, y); if (res && res.prop && res.dist <= REACH) { grab(res.prop); return true; } var d = res && res.dist <= REACH ? res.door : null; if ((!d || !d.key) && walking && !sitting && canSit(res)) { sitOn(res); return true; } if (!d || !d.key) return false; doorState[d.key] = !(doorState[d.key] != null ? doorState[d.key] : d.t > 0.5); if (d.lamp) { applyLight(); toolbarState(); } draw(); return true; }
var SIDES = { N: "North", S: "South", E: "East", W: "West" };
function describe(res, floorToo) {   // name, size and finish of the door, wall or floor being looked at
  if (!res || !res.room) return ""; var id = res.room.id, d = res.door && res.door.meta;
  if (res.room.pseudo) { var zt = res.floor ? cerF[id] != null && CER[cerF[id]] ? "Ceramic: " + CER[cerF[id]].name + ", " + CER[cerF[id]].size : "Standard tiles" : res.ceil ? WALLS[ceilc[id] || 0][0] : WALLS[wallc[id] || 0][0]; return (!floorToo && res.floor) ? "" : "<b>" + res.room.short + (res.floor ? " floor" : res.ceil ? " ceiling" : id === "hall" ? " and outer walls" : " wall") + "</b><small>" + esc(zt) + "</small>"; }
  if (d) return "<b>" + d.name + "</b><span>" + d.w + " \u00D7 " + d.h + " cm" + (d.wood ? " \u00B7 4.5 cm thick" : "") + "</span><small>" + (d.wood ? DOORC[doorc[id]][0] + (d.ent ? ", one upright and four cross grooves" : ", three upright grooves") + " \u00B7 " + DOORH[doorh[id]].toLowerCase() + " lever handle" : d.kind) + "</small>";
  if (res.wall && res.wallSide) { var L = res.wallLen || 0; return "<b>" + SIDES[res.wallSide] + " wall</b><span>" + L.toFixed(2) + " m long \u00D7 2.80 m high \u00B7 " + (L * 2.8).toFixed(1) + " m\u00B2</span><small>" + (cerW[id] != null && CER[cerW[id]] ? "Ceramic: " + CER[cerW[id]].name + " (" + CER[cerW[id]].col + "), " + CER[cerW[id]].size : WALLS[wallc[id]][0] + (id in TILEROOMS ? " \u00B7 tiles: " + TILES[tilec[id]][0] : "")) + " \u00B7 15 cm thick</small>"; }
  if (res.ceil) return "<b>Ceiling</b><span>" + res.room.W.toFixed(2) + " \u00D7 " + res.room.D.toFixed(2) + " m \u00B7 " + (ceils[id] === 2 ? "2.73" : "2.80") + " m high</span><small>" + WALLS[ceilc[id]][0] + " \u00B7 " + ceilText(id) + "</small>";
  if (floorToo && res.floor) return "<b>Floor</b><span>" + res.room.W.toFixed(2) + " \u00D7 " + res.room.D.toFixed(2) + " m \u00B7 " + (res.room.W * res.room.D).toFixed(1) + " m\u00B2</span><small>" + (cerF[id] != null && CER[cerF[id]] ? "Ceramic: " + CER[cerF[id]].name + " (" + CER[cerF[id]].col + "), " + CER[cerF[id]].size : FPATS[floorp[id]][0] + " \u00B7 " + FCOLS[floorc[id]][0]) + "</small>";
  return "";
}
function changeAt(x, y) {   // walk mode: open the options of the piece, wall or floor you are looking at
  var res = pickAt(x, y); if (!res || !res.room || res.dist > REACH + 2) return false; var it = res.item || res.owner, st = document.querySelector(".stage").getBoundingClientRect();
  wheelOn = !!document.pointerLockElement || /wheel/.test(location.hash); wheel.x = wheel.y = 0;   // with the mouse captured the menu works as a wheel: no cursor, push the mouse towards a choice
  if (it) openMenu({ item: it, room: res.room }, x, y);
  else if (res.door && res.door.meta && res.door.meta.wood) { menuCtx = { doorOf: res.room.id, title: res.door.meta.name, x: x - st.left, y: y - st.top }; menu.hidden = false; drawMenu(); }
  else if (res.ceil) { menuCtx = { ceil: res.room.id, x: x - st.left, y: y - st.top }; menu.hidden = false; drawMenu(); }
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
  if (len > 40) bs.forEach(function (b) { var bx = parseFloat(b.style.left) || 0, by = parseFloat(b.style.top) || 0, bl = Math.hypot(bx, by) || 1, d = (bx * wheel.x + by * wheel.y) / (bl * len); if (d > best) { best = d; hot = b; } });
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
  var near = res && res.room && res.dist <= REACH + 2, woodDoor = near && !aimItem && res.door && res.door.meta && res.door.meta.wood, surf = near && !aimItem && !res.door && (res.wall || res.floor || res.ceil), meta = aimItem ? "" : describe(res, true);
  var canGrab = !held && res && res.prop && res.dist <= REACH, ai = aimItem ? (res.item || res.owner) : null, sitOk = !canGrab && !aimDoor && !sitting && canSit(res), kx = TOUCH ? ku : "X", kp = TOUCH ? "\u270E" : "Q", keysTxt = held && held.userData.remote ? (tvMenu ? (TOUCH ? "\u25B2\u25BC" : "W S") + " choose \u00B7 " + ku + " play \u00B7 " + (TOUCH ? "" : "R close") : ku + " TV on/off \u00B7 " + (TOUCH ? "" : "R TV menu \u00B7 ") + kp + " put down") : held ? ku + " throw \u00B7 " + kp + " put down" : canGrab ? ku + " pick up" : sitOk ? kx + " sit \u00B7 " + kc + " change" : aimDoor && (aimItem || woodDoor) ? ku + (aimDoor.sw ? " switch \u00B7 " : " open \u00B7 ") + kc + " change" : aimDoor ? ku + (aimDoor.lamp || aimDoor.sw ? " switch" : " open") : (aimItem || surf) ? kc + " change" : "";
  if (moving) keysTxt = (TOUCH ? ku : "G or E") + " set down" + (TOUCH ? "" : " \u00B7 R turn"); else if (!held && !TOUCH && aimItem && pieceOf(res) && res.dist <= REACH + 1) keysTxt = (keysTxt ? keysTxt + " \u00B7 " : "") + "G move" + ((moved[res.room.id] || {})[moveKey(pieceOf(res).userData.piece)] ? " \u00B7 \u232B put back" : "");
  if (held && sitOk && !tvMenu) keysTxt = kx + " sit \u00B7 " + keysTxt;
  if (sitting && !keysTxt) keysTxt = TOUCH ? "\u25B2 to stand up" : "W or X to stand up";
  aim.classList.toggle("on", !!aimDoor || !!canGrab || sitOk); aim.lastChild.textContent = menu.hidden ? keysTxt : "";
  var show = menu.hidden && ((ai && ai.n) || meta), tbr = tb.getBoundingClientRect();   // what you are looking at goes in a corner card under the toolbar, away from the crosshair
  info.hidden = !show; info.style.top = (tbr.bottom - st.top + 8) + "px";
  if (show) { var html = (ai && ai.n ? "<b>" + esc(ai.n) + "</b>" + (ai.s ? "<span>" + esc(ai.s + (/inch|Ø/.test(ai.s) ? "" : " cm")) + "</span>" : "") + (ai.k ? "<small>" + esc(ai.k) + "</small>" : "") : meta); if (html !== infoHtml) { infoHtml = html; info.innerHTML = html; } }
}
// ---------- walk mode: your own body (seen when you look down) and sitting ----------
var avatar = null, legs = [], arms = [], gait = 0, gaitAmt = 0, sitting = null, CALM = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
function makeAvatar() {   // the walker: a man in a blue-grey T-shirt, olive shorts, black socks and grey trainers, with dark hair, a short beard and a black watch
  function m(c, r) { return new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: r || 0.8 }); }
  function put(g, geo, x, y, z, mm, sc) { var me = new THREE.Mesh(geo, mm); me.position.set(x, y, z); if (sc) me.scale.set(sc[0], sc[1], sc[2]); me.castShadow = true; me.receiveShadow = true; g.add(me); return me; }
  function cap(g, r, len, x, y, z, mm, sc) { return put(g, new THREE.CapsuleGeometry(r, len, 8, 20), x, y, z, mm, sc); }   // rounded limb, along its length
  function sph(g, r, x, y, z, mm, sc) { return put(g, new THREE.SphereGeometry(r, 24, 16), x, y, z, mm, sc); }
  var shirt = m("#5f8597", 0.95), shorts = m("#6a6253", 0.95), shoe = m("#6c7074", 0.85), sole = m("#e9e6de", 0.7), skin = m("#d3a57f", 0.6), sock = m("#17181a", 0.9), hair = m("#1b1512", 0.95), black = m("#111214", 0.4), white = m("#f4f2ee", 0.4);
  avatar = new THREE.Group(); avatar.visible = false; scene.add(avatar);
  cap(avatar, 0.15, 0.2, 0, 1.21, 0.12, shirt, [1.3, 1, 0.8]); sph(avatar, 0.165, 0, 1.03, 0.115, shirt, [1.12, 1.05, 0.82]); sph(avatar, 0.17, 0, 0.9, 0.12, shorts, [1.1, 0.75, 0.78]);   // chest, the shirt hanging over the waist, hips
  [-1, 1].forEach(function (sd) { sph(avatar, 0.09, sd * 0.11, 1.405, 0.12, shirt, [1.35, 0.5, 0.85]); });   // shoulders sloping to the neck
  var collar = put(avatar, new THREE.TorusGeometry(0.058, 0.012, 8, 24), 0, 1.455, 0.11, shirt); collar.rotation.x = Math.PI / 2;
  cap(avatar, 0.052, 0.05, 0, 1.475, 0.1, skin); sph(avatar, 0.105, 0, 1.6, 0.07, skin, [0.9, 1.1, 1]);   // neck and head. You look out from inside the head,
  var hd = new THREE.Group(); avatar.add(hd);   // so the face and hair are drawn only in mirrors (layer 1), never in your own view
  put(hd, new THREE.SphereGeometry(0.111, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.46), 0, 1.612, 0.08, hair, [0.94, 1.12, 1.04]);
  [[0, 0.118, -0.01, 0.036], [-0.04, 0.112, 0.0, 0.034], [0.04, 0.112, 0.0, 0.034], [-0.02, 0.122, 0.05, 0.036], [0.025, 0.122, 0.05, 0.036], [0, 0.112, 0.1, 0.036], [-0.06, 0.095, 0.05, 0.032], [0.06, 0.095, 0.05, 0.032], [-0.03, 0.1, -0.035, 0.03], [0.03, 0.1, -0.035, 0.03]].forEach(function (q) { sph(hd, q[3], q[0], 1.6 + q[1], 0.07 + q[2], hair); });   // thick, slightly curly top
  put(hd, new THREE.SphereGeometry(0.1075, 28, 14, 0, Math.PI * 2, Math.PI * 0.66, Math.PI * 0.34), 0, 1.6, 0.068, hair, [0.92, 1.12, 1.02]);   // short full beard along the jaw
  put(hd, new THREE.BoxGeometry(0.05, 0.012, 0.012), 0, 1.566, -0.034, hair);   // moustache
  [-1, 1].forEach(function (sd) { sph(hd, 0.022, sd * 0.095, 1.6, 0.08, skin, [0.45, 1, 0.75]); sph(hd, 0.013, sd * 0.034, 1.615, -0.021, white); sph(hd, 0.0075, sd * 0.034, 1.615, -0.031, m("#2a1c12", 0.3));
    var br = put(hd, new THREE.BoxGeometry(0.036, 0.008, 0.012), sd * 0.035, 1.637, -0.03, hair); br.rotation.z = -sd * 0.08; });
  sph(hd, 0.015, 0, 1.59, -0.04, skin, [0.85, 1.4, 1]);   // nose
  hd.traverse(function (o) { o.layers.set(1); });
  setTimeout(function () { avatar.traverse(function (o) { o.frustumCulled = false; }); }, 0);   // always drawn: it is tiny, and mirrors must never lose it
  [-1, 1].forEach(function (sd) {
    var hip = new THREE.Group(); hip.position.set(sd * 0.095, 0.86, 0.1); avatar.add(hip); cap(hip, 0.066, 0.3, 0, -0.21, 0, skin); cap(hip, 0.086, 0.2, 0, -0.16, 0, shorts, [1.06, 1, 1.05]);   // thigh, in shorts to just above the knee
    var knee = new THREE.Group(); knee.position.set(0, -0.44, 0); hip.add(knee); sph(knee, 0.063, 0, 0, 0, skin); cap(knee, 0.048, 0.25, 0, -0.18, 0, skin); sph(knee, 0.056, 0, -0.13, 0.014, skin, [0.95, 1.7, 1]);   // knee, shin and calf
    cap(knee, 0.046, 0.05, 0, -0.325, 0, sock);
    var sh1 = cap(knee, 0.052, 0.15, 0, -0.372, -0.06, shoe); sh1.rotation.x = Math.PI / 2; sh1.scale.set(0.95, 1, 0.72);
    var so = cap(knee, 0.047, 0.16, 0, -0.404, -0.06, sole); so.rotation.x = Math.PI / 2; so.scale.set(1, 1, 0.36); cap(knee, 0.043, 0.02, 0, -0.35, 0.01, shoe);   // a rounded sole that follows the shoe, just a rim of it showing
    legs.push({ hip: hip, knee: knee, sd: sd });
    var sh = new THREE.Group(); sh.position.set(sd * 0.235, 1.38, 0.12); avatar.add(sh); sph(sh, 0.068, 0, 0, 0, shirt); cap(sh, 0.058, 0.09, 0, -0.1, 0, shirt);   // shoulder and short sleeve
    cap(sh, 0.047, 0.17, 0, -0.16, 0, skin); sph(sh, 0.044, 0, -0.285, 0, skin); cap(sh, 0.037, 0.22, 0, -0.42, 0, skin, [1, 1, 0.9]); sph(sh, 0.045, 0, -0.34, 0, skin, [1, 1.7, 0.95]);   // upper arm, elbow, forearm
    if (sd < 0) { var wb = put(sh, new THREE.CylinderGeometry(0.039, 0.039, 0.026, 20), 0, -0.535, 0, black, [1, 1, 0.9]); put(sh, new THREE.BoxGeometry(0.012, 0.042, 0.036), -0.04, -0.535, 0, black); }   // black watch on the left wrist
    var hg = new THREE.Group(); hg.position.set(0, -0.6, 0); sh.add(hg); sph(hg, 0.05, 0, 0, 0, skin, [0.5, 1, 0.95]);   // hand: palm,
    var fg = new THREE.Group(); fg.position.set(0, -0.045, 0); hg.add(fg); for (var fi = 0; fi < 4; fi++) cap(fg, 0.0095, 0.05, 0, -0.03, -0.033 + fi * 0.022, skin);   // fingers that can curl,
    var th = cap(hg, 0.011, 0.035, -sd * 0.012, -0.01, -0.055, skin); th.rotation.x = 0.7;   // and thumb
    arms.push({ g: sh, sd: sd, hand: hg, fingers: fg, thumb: th });
  });
}
function poseAvatar(dt, moved) {
  if (!avatar) makeAvatar(); avatar.visible = walking; if (!walking) return;
  gait += moved * 4.6; gaitAmt += ((moved > 1e-4 ? 1 : 0) - gaitAmt) * Math.min(1, dt * 9);
  avatar.position.set(camera.position.x, sitting ? sitting.eye - 1.6 + 0.02 : feet - 0.4 * crouch, camera.position.z); avatar.rotation.y = sitting ? sitting.yaw : yaw;   // seated, the body stays aligned with the seat while the head looks around
  legs.forEach(function (l) { var ph = gait + (l.sd > 0 ? Math.PI : 0), sw = Math.sin(ph) * 0.55 * gaitAmt;
    if (sitting) { l.hip.rotation.x = 1.5; l.knee.rotation.x = -1.5; } else { l.hip.rotation.x = sw * (1 - crouch * 0.5) + 1.15 * crouch; l.knee.rotation.x = -Math.max(0, Math.sin(ph - 1.9)) * 0.8 * gaitAmt * (1 - crouch) - 2.0 * crouch; } });
  arms.forEach(function (ar) { if (held && ar.sd > 0) return; ar.hand.rotation.y = 0; ar.fingers.rotation.z = 0; ar.thumb.rotation.set(0.7, 0, 0); ar.g.rotation.set(0, 0, 0); ar.g.rotation.x = sitting ? 0.5 : -Math.sin(gait + (ar.sd > 0 ? Math.PI : 0)) * 0.4 * gaitAmt; });
}
function sitOn(res) {   // sit where you aimed on a chair, sofa or bed; moving stands you up again where you were
  var it = res.item, bb = new THREE.Box3().setFromObject(res.obj), mx = Math.min(0.3, (bb.max.x - bb.min.x) / 2 - 0.02), mz = Math.min(0.3, (bb.max.z - bb.min.z) / 2 - 0.02);
  var px = Math.max(bb.min.x + mx, Math.min(bb.max.x - mx, res.point.x)), pz = Math.max(bb.min.z + mz, Math.min(bb.max.z - mz, res.point.z));
  var seat = it.c === "sleep" ? 0.5 : /stool/i.test(it.n) ? 0.68 : 0.45, fc = res.obj.userData.face, ny = fc ? { N: 0, S: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 }[fc] + (res.obj.rotation.y || 0) : yaw + Math.PI;   // face the way the seat faces; a bed or curved sofa: away from it, towards where you stood
  if (bb.max.x - bb.min.x < 0.9 && bb.max.z - bb.min.z < 0.9) { px = (bb.min.x + bb.max.x) / 2; pz = (bb.min.z + bb.max.z) / 2; }   // a single chair: sit in its middle
  feet = 0; vy = 0; crouch = 0; crouchHold = false;
  sitting = { back: [camera.position.x, camera.position.z], eye: seat + 0.7, yaw: ny }; camera.position.x = px; camera.position.z = pz; yaw = ny; pitch = 0; keys = {};
}
function standUp() { var p = freeSpot(sitting.back[0], sitting.back[1]); camera.position.x = p[0]; camera.position.z = p[1]; sitting = null; }
function canSit(res) { return !!(res && res.item && res.obj && res.dist <= REACH && (res.item.c === "seat" || res.item.c === "sleep")); }
function stepWalk(dt) {
  if (sitting) { var tu = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0); yaw += tu * dt * 1.9;
    if (!tvMenu && (keys.KeyW || keys.ArrowUp || keys.KeyS || keys.ArrowDown || keys.KeyA || keys.KeyD || joy.f || joy.s)) standUp();
    else { camera.position.y = sitting.eye; camera.rotation.order = "YXZ"; camera.rotation.set(pitch, yaw, 0); poseAvatar(dt, 0); return; } }
  var moved = 0;
  var turn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0); yaw += turn * dt * 1.9;
  var f = ((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); f = Math.max(-1, Math.min(1, f + joy.f)); s = Math.max(-1, Math.min(1, s + joy.s)); if (tvMenu) f = s = 0;   // the TV menu is open: the walk keys steer it instead
  if (f || s) {
    var sp = (crouch > 0.5 ? 1.1 : keys.ShiftLeft || keys.ShiftRight ? 4.0 : 2.0) * dt * Math.min(1, Math.hypot(f, s)) / Math.hypot(f, s), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    var dx = (fx * f - fz * s) * sp, dz = (fz * f + fx * s) * sp, x = camera.position.x, z = camera.position.z;
    var ox = x, oz = z; if (free(x + dx, z)) x += dx; if (free(x, z + dz)) z += dz; camera.position.x = x; camera.position.z = z;
    moved = Math.hypot(x - ox, z - oz); strideLeft -= moved; if (strideLeft <= 0) { strideLeft = 0.68; footstep(); }
  }
  var gnd = groundAt(camera.position.x, camera.position.z), onGround = feet <= gnd + 1e-4 && vy <= 0;
  if (keys.Space && onGround) { vy = 4.3; onGround = false; }   // about 0.9 m: enough to get onto a bed, a sofa or a worktop
  if (!onGround) { vy -= 11 * dt; feet += vy * dt; if (feet + 1.75 > 2.78) { feet = 2.78 - 1.75; vy = Math.min(vy, 0); } if (feet <= gnd && vy <= 0) { feet = gnd; vy = 0; footstep(); } } else feet = gnd;
  var want = (keys.KeyC || keys.ControlLeft || crouchHold) ? 1 : (crouch > 0.5 && !free(camera.position.x, camera.position.z, 1.7)) ? 1 : 0;   // stay down while there is something overhead
  crouch += (want - crouch) * Math.min(1, dt * 10); if (Math.abs(want - crouch) < 0.01) crouch = want;
  poseAvatar(dt, onGround ? moved : 0);
  camera.position.y = feet + 1.6 - 0.5 * crouch + (CALM || !onGround ? 0 : Math.sin(gait * 2) * 0.016 * gaitAmt); camera.rotation.order = "YXZ"; camera.rotation.set(pitch, yaw, 0);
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
// ---------- walk mode: true reflections ----------
// A mirror (and a switched-off TV screen, dimly) shows the room re-drawn from the mirrored viewpoint. Each one costs one more drawing of the room per frame,
// so only the two nearest that face you are live; the rest keep their plain shiny finish.
var mirrors = [], MIRMAX = 2, vcam = new THREE.PerspectiveCamera(), mN = new THREE.Vector3(), mP = new THREE.Vector3(), mV = new THREE.Vector3(), mT = new THREE.Vector3(), mQ = new THREE.Vector4(), mPl = new THREE.Plane(), mPl4 = new THREE.Vector4(), mRot = new THREE.Matrix4();
function findMirrors() {
  mirrors.forEach(function (m) { if (m.mesh.material === m.sm) m.mesh.material = m.base; if (m.rt) m.rt.dispose(); if (m.sm) m.sm.dispose(); }); mirrors = [];
  if (!gfx.mir) return;
  world.traverse(function (o) { var m = o.material; if (!o.isMesh || !m || Array.isArray(m) || !m.userData || !m.userData.mirror) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); var bb = o.geometry.boundingBox, sz = bb.getSize(new THREE.Vector3()), ax = sz.x <= sz.y && sz.x <= sz.z ? "x" : sz.y <= sz.z ? "y" : "z";
    mirrors.push({ mesh: o, base: m, ax: ax, half: sz[ax] / 2, c: bb.getCenter(new THREE.Vector3()), tint: m.userData.tv ? m.userData.mirror : 0.92, rt: null, sm: null, live: false }); });
}
function mirrorMat(q) {
  q.rt = new THREE.WebGLRenderTarget(1024, 1024, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  q.sm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, uniforms: { tD: { value: q.rt.texture }, tm: { value: new THREE.Matrix4() }, k: { value: q.tint } },
    vertexShader: "uniform mat4 tm; varying vec4 vU; void main() { vU = tm * modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform sampler2D tD; uniform float k; varying vec4 vU; void main() { vec3 c = texture2DProj(tD, vU).rgb * k; gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), 1.0); }" });
}
function tvPicture(q) { return q.mesh.userData.tvScreen && q.mesh.userData.on; }
var MIRNOCLIP = [];
function renderMirrors() {
  var want = []; if (walking) { camera.updateMatrixWorld(); mirrors.forEach(function (q) { var o = q.mesh, vis = true; for (var p = o; p; p = p.parent) if (!p.visible) vis = false; if (!vis || tvPicture(q)) return;
    mN.set(0, 0, 0); mN[q.ax] = 1; mN.transformDirection(o.matrixWorld); mP.copy(q.c).applyMatrix4(o.matrixWorld); mV.copy(camera.position).sub(mP); var side = mV.dot(mN) >= 0 ? 1 : -1, d = mV.length();
    if (d > 9 || Math.abs(mV.dot(mN)) / d < 0.08) return; q.n = mN.clone().multiplyScalar(side); q.p = mP.clone().addScaledVector(q.n, q.half + 0.001); q.d = d; want.push(q); }); }
  want.sort(function (x, y) { return x.d - y.d; }); want = want.slice(0, MIRMAX);
  mirrors.forEach(function (q) { var on = want.indexOf(q) >= 0; if (tvPicture(q)) { q.live = false; return; } if (on !== q.live || (!on && q.mesh.material !== q.base)) { q.live = on; if (on && !q.sm) mirrorMat(q); q.mesh.material = on ? q.sm : q.base; } });
  if (!want.length) return;
  var auto = renderer.shadowMap.autoUpdate, rt0 = renderer.getRenderTarget(); renderer.shadowMap.autoUpdate = false;
  want.forEach(function (q) { q.mesh.visible = false; });
  want.forEach(function (q) {
    mV.copy(q.p).sub(camera.position); mV.reflect(q.n).negate().add(q.p); mRot.extractRotation(camera.matrixWorld); mT.set(0, 0, -1).applyMatrix4(mRot).add(camera.position); mT.sub(q.p).reflect(q.n).add(q.p);
    vcam.position.copy(mV); vcam.up.set(0, 1, 0).applyMatrix4(mRot).reflect(q.n); vcam.lookAt(mT); vcam.far = camera.far; vcam.updateMatrixWorld(); vcam.fov = Math.min(125, camera.fov + 26); vcam.aspect = Math.max(1, camera.aspect); vcam.near = 0.05; vcam.updateProjectionMatrix();   // a little wider than your own view, so the mirror is always fully covered, even from close up
    q.sm.uniforms.tm.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
    mPl.setFromNormalAndCoplanarPoint(q.n, q.p); renderer.clippingPlanes = [mPl];   // cut the picture at the mirror's surface, so nothing behind it shows
    renderer.setRenderTarget(q.rt); renderer.clear(); vcam.layers.enable(1); renderer.render(scene, vcam);
  });
  renderer.clippingPlanes = MIRNOCLIP; want.forEach(function (q) { q.mesh.visible = true; }); renderer.setRenderTarget(rt0); renderer.shadowMap.autoUpdate = auto;
}
// the TV: tap the screen to switch it on. It plays a built-in moving test picture, or a video file of your own chosen with the toolbar button
var tvCan = document.createElement("canvas"); tvCan.width = 640; tvCan.height = 360; var tvTex = new THREE.CanvasTexture(tvCan); tvTex.encoding = THREE.sRGBEncoding; var tvVid = null, tvVidTex = null, tvMat = new THREE.MeshBasicMaterial({ map: tvTex, toneMapped: false });
function tvStep(t) {
  var any = false; mirrors.forEach(function (q) { if (!q.mesh.userData.tvScreen) return; var on = !!q.mesh.userData.on; if (on) { any = true; if (q.mesh.material !== tvMat) q.mesh.material = tvMat; } else if (q.mesh.material === tvMat) q.mesh.material = q.base; });
  if (typeof bRem !== "undefined") { var hasTv = walking && !!held && !!held.userData.remote; if (bRem.hidden === hasTv) bRem.hidden = !hasTv; }
  if (tvMenu && !lampTv()) tvMenu = false; var vOn = any && tvVid && !tvMenu; if (tvVid) { if (vOn && tvVid.paused) tvVid.play().catch(function () {}); if (!vOn && !tvVid.paused) tvVid.pause(); }
  if (!any || vOn) return any; var x = tvCan.getContext("2d"), w = 640, h = 360, s = t / 1000;   // slow drifting colour bands with a moving sun and a clock: enough to judge glare and viewing angles
  if (tvCh === 1) { ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"].forEach(function (c, i) { x.fillStyle = c; x.fillRect(i * w / 7, 0, w / 7 + 1, h * 0.78); }); x.fillStyle = "#111"; x.fillRect(0, h * 0.78, w, h * 0.22);
    x.fillStyle = "#fff"; x.font = "600 26px sans-serif"; x.fillText("CHANNEL 2  \u00B7  test bars  \u00B7  " + new Date().toLocaleTimeString(), w - ((s * 90) % (w + 520)), h - 26); tvOverlay(x, w, h); tvTex.needsUpdate = true; return true; }
  if (tvCh === 2) { x.fillStyle = "#05070c"; x.fillRect(0, 0, w, h); for (var j = 0; j < 5; j++) { var gx = w * (0.2 + 0.15 * j) + Math.sin(s * 0.3 + j) * 60, gy = h * 0.5 + Math.cos(s * 0.23 + j * 2) * 70, rg = x.createRadialGradient(gx, gy, 0, gx, gy, 150); rg.addColorStop(0, "rgba(" + (30 + j * 18) + ",50," + (110 - j * 12) + ",0.55)"); rg.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = rg; x.fillRect(0, 0, w, h); }
    x.fillStyle = "#000"; x.fillRect(0, 0, w, 34); x.fillRect(0, h - 34, w, 34); tvOverlay(x, w, h); tvTex.needsUpdate = true; return true; }
  var g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "hsl(" + (200 + 40 * Math.sin(s * 0.2)) + ",70%,45%)"); g.addColorStop(0.5, "hsl(" + (30 + 30 * Math.sin(s * 0.13)) + ",80%,60%)"); g.addColorStop(1, "hsl(" + (280 + 40 * Math.cos(s * 0.17)) + ",60%,35%)"); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = "rgba(255,245,210,0.9)"; x.beginPath(); x.arc(w / 2 + Math.cos(s * 0.5) * 200, h / 2 + Math.sin(s * 0.7) * 90, 46, 0, 6.3); x.fill();
  x.fillStyle = "rgba(10,20,40,0.55)"; for (var i = 0; i < 7; i++) { x.beginPath(); x.moveTo(-40 + i * 120 - (s * 30) % 120, h); x.lineTo(40 + i * 120 - (s * 30) % 120, h - 110 - 30 * (i % 3)); x.lineTo(120 + i * 120 - (s * 30) % 120, h); x.fill(); }
  var d = new Date(); x.fillStyle = "#fff"; x.font = "600 30px sans-serif"; x.fillText(("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2) + ":" + ("0" + d.getSeconds()).slice(-2), 24, 46); tvOverlay(x, w, h); tvTex.needsUpdate = true; return true;
}
var tvCh = 0, TVCH = [["Landscape", null], ["Colour bars", null], ["Dark film scene", null], ["Video 1", "media/video1.mp4"], ["Video 2", "media/video2.mp4"]], tvVids = {};
function tvSet(i) {   // 0-2 are drawn test pictures, 3-4 the two bundled videos, 5 a file of your own
  if (tvVid) tvVid.pause(); tvCh = i; tvVid = null;
  if (i >= 3) { var v = tvVids[i]; if (!v && TVCH[i]) { var el = document.createElement("video"); el.src = TVCH[i][1]; el.loop = true; el.playsInline = true; el.volume = 0.4; var tx = new THREE.VideoTexture(el); tx.encoding = THREE.sRGBEncoding; v = tvVids[i] = { el: el, tex: tx }; }
    if (v) { tvVid = v.el; tvMat.map = v.tex; tvVid.play().catch(function () {}); } else { tvCh = 0; tvMat.map = tvTex; } }
  else tvMat.map = tvTex;
  tvMat.needsUpdate = true; draw();
}
// the TV's own on-screen menu, worked with the remote: R opens it, up/down move the highlight, E plays the highlighted entry
var tvMenu = false, tvSel = 0, tvKeyUp = false, tvKeyDn = false;
function tvItems() { return TVCH.map(function (c) { return c[0]; }).concat([tvVids[5] ? "Your file" : "Your file \u2026 (choose one)"]); }
function tvMenuSet(open) {
  if (open && !lampTv()) tvRemote();   // pressing menu on a TV that is off switches it on first
  tvMenu = open; if (open) { tvSel = Math.min(tvCh, 5); if (tvVid) tvVid.pause(); tvMat.map = tvTex; tvMat.needsUpdate = true; } else tvSet(tvCh); draw();
}
function lampTv() { return mirrors.some(function (q) { return q.mesh.userData.tvScreen && q.mesh.userData.on; }) || built.some(function (b) { return (b.group.userData.doors || []).some(function (p) { var d = p.userData.door; return d.tv && d.key && doorState[d.key]; }); }); }
function tvNav() {   // called every frame: the walk keys steer the menu while it is open
  if (!tvMenu) { tvKeyUp = tvKeyDn = false; return; } var up = !!(keys.ArrowUp || keys.KeyW), dn = !!(keys.ArrowDown || keys.KeyS), n = tvItems().length;
  if (up && !tvKeyUp) tvSel = (tvSel + n - 1) % n; if (dn && !tvKeyDn) tvSel = (tvSel + 1) % n; tvKeyUp = up; tvKeyDn = dn;
}
function tvChoose() { var i = tvSel; if (i === 5 && !tvVids[5]) { tvMenu = false; if (document.pointerLockElement) document.exitPointerLock(); tvFile.click(); return; } tvMenu = false; tvSet(i); }
function tvOverlay(x, w, h) {
  if (!tvMenu) return; var it = tvItems(), rh = 40, y0 = 78;
  x.fillStyle = "rgba(8,10,14,0.86)"; x.fillRect(0, 0, 330, h); x.fillStyle = "#fff"; x.font = "600 24px sans-serif"; x.fillText("Media", 26, 44); x.fillStyle = "rgba(255,255,255,0.25)"; x.fillRect(26, 56, 278, 2);
  it.forEach(function (t, i) { var y = y0 + i * rh; if (i === tvSel) { x.fillStyle = "#4fc7bb"; x.fillRect(14, y - 4, 302, rh - 6); } x.fillStyle = i === tvSel ? "#06201d" : "#e8eaed"; x.font = (i === tvSel ? "600 " : "") + "20px sans-serif"; x.fillText((i === tvCh ? "\u25B6 " : "   ") + t, 26, y + 20); });
  x.fillStyle = "rgba(255,255,255,0.6)"; x.font = "14px sans-serif"; x.fillText("\u25B2\u25BC choose   OK play   MENU close", 26, h - 18);
}
function tvPicker() {   // the remote's menu button: choose what the TV plays
  var st = document.querySelector(".stage").getBoundingClientRect(), ap = aimPoint(); if (document.pointerLockElement === null && !TOUCH) { /* the mouse is free: an ordinary menu */ }
  menuCtx = { tvPick: 1, x: ap[0] - st.left, y: ap[1] - st.top }; wheelOn = !!document.pointerLockElement || /wheel/.test(location.hash); wheel.x = wheel.y = 0; menu.hidden = false; drawMenu(); wheelSync();
}
function tvRemote() {   // the remote control: T switches the nearest TV on or off from wherever you stand
  var best = null, bd = 1e9, wp = new THREE.Vector3(); built.forEach(function (b) { (b.group.userData.doors || []).forEach(function (p) { var d = p.userData.door; if (!d.tv || !d.key) return; p.children[0].getWorldPosition(wp); var dd = wp.distanceTo(camera.position); if (dd < bd) { bd = dd; best = d; } }); });
  if (best) { doorState[best.key] = !(doorState[best.key] != null ? doorState[best.key] : best.t > 0.5); draw(); } return !!best;
}
function loop(t) {
  var dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
  tvNav(); if (walking) { stepWalk(dt); moveStep(); updateAim(t); dirty = true; if (t - walkUrlT > 800) { walkUrlT = t; var wk = [camera.position.x, camera.position.z, yaw, pitch].map(function (v) { return v.toFixed(2); }).join(","); if (wk !== walkUrl) { walkUrl = wk; syncUrl(); } } }
  if (stepDoors(dt)) dirty = true;
  if (stepProps(dt)) dirty = true;
  if (walking && realLight) skyStep();
  if (tvStep(t)) dirty = true;
  if (dirty) { dirty = false; updateHidden(); renderMirrors(); renderer.render(scene, camera); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
// ---------- walk mode: realistic lighting with a time of day ----------
// Simple lighting (the default) lights every room evenly so the furniture is easy to judge. Realistic lighting closes the ceiling to the sun, so daylight only
// comes in through open windows and doors, moves the sun with the hour, darkens the sky at night and leaves the rest to the ceiling lights.
var realLight = false, hour = 14, hemi = null, ENV0 = scene.environment, BG0 = scene.background.clone();
try { realLight = localStorage.getItem("walkLight") === "1"; var hs0 = parseFloat(localStorage.getItem("walkHour")); if (hs0 >= 0 && hs0 <= 24) hour = hs0; } catch (e) {}
scene.children.forEach(function (o) { if (o.isHemisphereLight) hemi = o; });
function mixc(c1, c2, f) { return new THREE.Color(c1).convertSRGBToLinear().lerp(new THREE.Color(c2).convertSRGBToLinear(), Math.max(0, Math.min(1, f))); }
function lampDoors() { var out = []; built.forEach(function (b) { (b.group.userData.doors || []).forEach(function (p) { if (p.userData.door.lamp) out.push(p.userData.door); }); }); return out; }
function lampsOn() { return lampDoors().some(function (d) { return d.key && doorState[d.key]; }); }
function envLevel(k, cb) {   // how strongly surfaces reflect the surroundings (mirrors, metal), and how bright the ceiling reads
  world.traverse(function (o) { if (o.material) [].concat(o.material).forEach(function (m) { if (m.envMapIntensity !== undefined) m.envMapIntensity = k; }); });
  var glow = realLight && walking ? 0 : 0.8; built.forEach(function (b) { (b.group.userData.ceilMats || []).forEach(function (m) { m.emissiveIntensity = glow; }); }); extraCeil.forEach(function (m) { m.material.emissiveIntensity = glow; });
}
var envK = -1, envC = -1, dayNow = 0, skyCol = new THREE.Color(1, 1, 1);
function skyStep() {   // daylight entering through each window or balcony door: more with the shutters open, a little through closed louvres, less through the insect screen
  var got = 0; built.forEach(function (b) { (b.group.userData.sky || []).forEach(function (q) { var open = q.shut ? (0.1 + 0.9 * q.shut.t) * (1 - 0.2 * (1 - q.net.t)) : 1;
    q.light.intensity = dayNow * open * Math.min(2.2, 0.75 + 0.75 * q.area); q.light.color.copy(skyCol); got = Math.max(got, dayNow * open); }); });
  if (realLight && walking) { var lit = lampsOn() ? 1 : 0, k = Math.round((0.03 + 0.12 * lit + 0.14 * got) * 50) / 50, cb = Math.round((0.05 + 0.62 * lit + 0.5 * got) * 25) / 25;   // reflections and the ceiling follow the light that is really in the room
    if (k !== envK || cb !== envC) { envK = k; envC = cb; envLevel(k, Math.min(1, cb)); } }
}
function applyLight() { SK.hour = hour; built.forEach(function (b) { if (b.group.userData.clock) b.group.userData.clock(hour); });
  var on = realLight && walking; built.forEach(function (b) { if (b.group.userData.ceiling) b.group.userData.ceiling.castShadow = on; if (b.group.userData.roof) { b.group.userData.roof.visible = on; b.group.userData.roof.castShadow = on; } }); extraCeil.forEach(function (m) { m.castShadow = on; });
  lampDoors().forEach(function (d) { var cs = on && !ALL; d.lights.forEach(function (pl) { if (pl.castShadow === cs) return; pl.castShadow = cs; world.traverse(function (o) { if (o.material) [].concat(o.material).forEach(function (m) { m.needsUpdate = true; }); }); }); });
  dayNow = 0; if (!on) { skyStep(); envK = -1; envLevel(1, 1); scene.environment = ENV0; scene.background.copy(BG0); if (hemi) hemi.intensity = 0.35; sun.intensity = 1.25; sun.color.set(0xfff4e2); sun.position.set(center.x - radius * 0.9, radius * 2.2, center.z + radius * 1.1); draw(); return; }
  var a = Math.PI * (hour - 6) / 12, el = Math.sin(a), day = Math.max(0, Math.min(1, el * 3.5 + 0.25)), up = Math.max(0, el);   // sun: east at 6, high in the south at noon, west at 18
  envK = -1; var dir = new THREE.Vector3(Math.cos(a), up * 1.5 + 0.06, 0.7 * Math.max(0, Math.sin(a)) + 0.05).normalize();
  sun.position.copy(center).addScaledVector(dir, radius * 3); sun.intensity = 2.1 * Math.max(0, Math.min(1, el * 4)); sun.color.copy(mixc("#ff9a52", "#fff4e2", up * 2.2));
  if (hemi) hemi.intensity = 0.02; dayNow = day; skyCol = mixc("#ffb27a", "#e6f0ff", up * 3); skyStep();   // no general daylight indoors: it only comes in through the openings
  scene.background.copy(mixc("#070b18", "#bcd9ee", day)); if (day > 0.05 && day < 0.7) scene.background.lerp(mixc("#f2a46b", "#f2a46b", 1), 0.45 * (1 - Math.abs(day - 0.38) / 0.33));
  draw();
}
SK.hour = hour;
function stepHour(d) { hour = (hour + d + 24) % 24; if (!realLight) { realLight = true; try { localStorage.setItem("walkLight", "1"); } catch (e) {} } try { localStorage.setItem("walkHour", hour); } catch (e) {} timeIn.value = hour; applyLight(); toolbarState(); }
function hourText() { var h = Math.floor(hour) % 24, m = Math.round((hour - Math.floor(hour)) * 60); return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m; }
function startWalk() {
  walking = true; controls.enabled = false; applyWalls(); collect(); tip.hidden = true; aim.hidden = false; audio(); strideLeft = 0.3;
  var sx, sz, lx, lz;
  if (ALL) { var rc = ROOMS.filter(function (q) { return q.id === "reception"; })[0]; sx = rc.gx - X0 + 0.5; sz = rc.gy + 1.0; lx = sx + 3; lz = sz + 2.5; }
  else { sx = center.x; sz = center.z; lx = sx; lz = sz - 1; }
  var p = freeSpot(sx, sz); camera.position.set(p[0], 1.6, p[1]); yaw = Math.atan2(-(lx - p[0]), -(lz - p[1])); pitch = 0;
  camera.fov = 72; camera.near = 0.05; camera.updateProjectionMatrix(); toolbarState(); applyLight(); draw(); syncUrl();
}
function stopWalk() { moveEnd();
  walking = false; sitting = null; feet = 0; vy = 0; crouch = 0; crouchHold = false; if (avatar) avatar.visible = false; controls.enabled = true; aim.hidden = true; info.hidden = true; if (document.pointerLockElement) document.exitPointerLock();
  camera.fov = 40; camera.near = 0.1; camera.rotation.order = "XYZ"; camera.updateProjectionMatrix(); applyWalls(); toolbarState(); applyLight(); setView("3d"); syncUrl();
}
window.addEventListener("keydown", function (e) { if (/SELECT|INPUT|TEXTAREA/.test(e.target.tagName)) return; keys[e.code] = true; if (walking && /^Arrow|Space/.test(e.code)) e.preventDefault(); if (e.code === "Escape" && pk) { closePicker(); return; } if (walking && e.code === "Escape" && !document.pointerLockElement) stopWalk(); if (walking && !e.repeat && e.code === "KeyG") { if (moving) moveEnd(); else { var apm = aimPoint(), rsm = pickAt(apm[0], apm[1]); if (rsm && rsm.dist <= REACH + 1) moveStart(rsm); } } if (walking && !moving && !e.repeat && e.code === "Backspace") { var apb = aimPoint(), rsb = pickAt(apb[0], apb[1]), gb = pieceOf(rsb); if (gb && (moved[rsb.room.id] || {})[moveKey(gb.userData.piece)]) { moveReset(rsb.room.id, gb.userData.piece); toolbarState(); } } if (walking && moving && e.code === "KeyR") { moving.ry0 += (e.shiftKey ? -1 : 1) * Math.PI / 12; } if (walking && !e.repeat && e.code === "KeyX") sitAt(); if (walking && e.code === "KeyT") stepHour(e.shiftKey ? -1 : 1); if (walking && !e.repeat && e.code === "KeyV") setFull(!document.body.classList.contains("immerse")); if (walking && !e.repeat && e.code === "KeyQ") putDown(); if (walking && !e.repeat && e.code === "KeyR" && held && held.userData.remote) tvMenuSet(!tvMenu); if (walking && !e.repeat && (e.code === "KeyE" || e.code === "Enter")) { var ap = aimPoint(); useAt(ap[0], ap[1]); }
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
  else { var dh = it ? "" : describe(pickAt(e.clientX, e.clientY), false); if (dh) { tip.hidden = false; tip.innerHTML = dh; tip.style.left = (e.clientX - b.left + 14) + "px"; tip.style.top = (e.clientY - b.top + 14) + "px"; } else tip.hidden = true; }
});
renderer.domElement.addEventListener("pointerleave", function () { tip.hidden = true; });

// ---------- side panel ----------
var CAT = { sleep: "#8fb0de", store: "#c79d68", seat: "#7fbd9d", table: "#e0c05a", fix: "#aab6bb", decor: "#d79bb7" };
function pieces(opt) {
  return '<ul class="pieces">' + opt.items.filter(function (it) { return it.n && it.c !== "rug"; }).map(function (it) {
    return '<li><i style="background:' + CAT[it.c] + '"></i><span>' + esc(it.n) + (it.k ? "<small>" + esc(it.k) + "</small>" : "") + '</span><span class="sz">' + esc(it.s) + "</span></li>"; }).join("") + "</ul>";
}
var TOUCHY = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
// ---- ceramics from the catalogue, per room: one for the floor, one for the walls
var CER = window.CERAMICS || [], cerF = {}, cerW = {};
try { var cq0 = JSON.parse(localStorage.getItem(KEY + "-cer") || "{}") || {}; cerF = cq0.f || {}; cerW = cq0.w || {}; } catch (e) {}
try { [["cerf", cerF], ["cerw", cerW]].forEach(function (f) { var qd = new URLSearchParams(location.search).get(f[0]); if (qd) qd.split(",").forEach(function (t) { var d = t.indexOf("."), id = d > 0 ? t.slice(0, d) : page, v = parseInt(d > 0 ? t.slice(d + 1) : t, 10); if (v >= 1 && v <= CER.length) f[1][id] = v - 1; }); }); } catch (e) {}
function applyCer() { SK.cer = {}; ROOMS.forEach(function (r) { var ok = function (v) { return v != null && v >= 0 && v < CER.length ? v : null; }; SK.cer[r.id] = { floor: ok(cerF[r.id]), wall: ok(cerW[r.id]) }; }); }
function setCer(kind, rid, id) { var m = kind === "floor" ? cerF : cerW; if (id == null) delete m[rid]; else m[rid] = id; applyCer(); save(); syncUrl(); build(); panel(); }
applyCer(); SK.onTex = function () { draw(); };
// ---- the picker: a side sheet for walls, floors and ceilings, with every choice, a preview and the tile's full details. It replaces the ring menu for those surfaces
var pickerEl = document.createElement("div"); pickerEl.id = "picker"; pickerEl.hidden = true; document.querySelector("aside").appendChild(pickerEl);
var pk = null, PKLOOK = ["Plain, cement & soft stone", "Marble & veined stone", "Wood look", "Decor & pattern"];
function roomOf(id) { return ROOMS.concat(ZONES).filter(function (r) { return r.id === id; })[0]; }
function openPicker(kind, rid, extra) { if (document.pointerLockElement) document.exitPointerLock(); document.body.classList.add("picking"); var asd = document.querySelector("aside"); asd.scrollTop = 0; var cur = kind === "floor" ? cerF[rid] : kind === "wall" ? cerW[rid] : null;
  pk = { kind: kind, rid: rid, id: extra && extra.id, zone: extra && extra.zone, title: extra && extra.title, tab: kind === "item" || kind === "door" ? kind : kind === "ceil" ? "ceil" : cur != null || kind === "floor" ? "cer" : "paint", f: { use: kind === "floor" ? "floor" : "wall", look: "", fam: "", size: "", fin: "", q: "" }, limit: 60 }; pickerEl.hidden = false; drawPicker(); }
function closePicker() { document.body.classList.remove("picking"); pk = null; pickerEl.hidden = true; pickerEl.innerHTML = ""; }
function pkCur() { return pk.kind === "floor" ? cerF[pk.rid] : cerW[pk.rid]; }
function pkList() { var f = pk.f, q = f.q.trim().toLowerCase(); return CER.filter(function (t) { return (!f.use || t.use === f.use || t.use === "both") && (!f.look || t.look === f.look) && (!f.fam || t.fam === f.fam) && (!f.size || t.size === f.size) && (!f.fin || t.fin === f.fin) && (!q || (t.name + " " + t.col).toLowerCase().indexOf(q) >= 0); }); }
function pkOpts(key, label, vals) { return '<label class="pksel"><span>' + label + '</span><select data-pkf="' + key + '"><option value="">All</option>' + vals.map(function (v) { return '<option value="' + esc(v[0]) + '"' + (pk.f[key] === v[0] ? " selected" : "") + ">" + esc(v[1]) + "</option>"; }).join("") + "</select></label>"; }
function pkCount(key, base) { var c = {}; base.forEach(function (t) { c[t[key]] = (c[t[key]] || 0) + 1; }); return Object.keys(c).filter(function (k) { return k; }).sort(function (x, y) { return c[y] - c[x]; }).map(function (k) { return [k, k + " (" + c[k] + ")"]; }); }
function pkSelHtml() { var id = pkCur(), t = id != null ? CER[id] : null, r = roomOf(pk.rid); if (!t) return '<p class="muted">No ceramic chosen for ' + (pk.kind === "floor" ? "this floor" : "these walls") + " yet" + (pk.kind === "floor" ? ", so it shows the standard " + (FPATS[floorp[pk.rid]] || ["tiles"])[0].toLowerCase() : "") + ". Pick one below to see it in the room, with all its details here.</p>";
  var area = pk.kind === "floor" ? r.W * r.D : 2 * (r.W + r.D) * 2.8, n = Math.ceil(area / (t.w * t.h / 10000) * 1.1), rows = [["Collection", t.col], ["Tile", t.name], ["Size", t.size], ["Made for", t.use === "both" ? "floor and wall" : t.use], ["Type", t.kind], ["Surface", t.fin], ["Edge", t.edge], ["Thickness", t.thk], ["Water absorption", t.abs], ["Wear class (PEI)", t.pei], ["Slip test (SRT)", t.srt], ["Look", t.look], ["Colour family", t.fam]].filter(function (q) { return q[1]; });
  return '<div class="pkbig"><img src="tiles/t/' + t.id + '.jpg" alt=""><div><b>' + esc(t.name) + "</b><span>" + esc(t.col) + " · " + t.size + "</span></div></div><table>" + rows.map(function (q) { return "<tr><th>" + q[0] + "</th><td>" + esc(String(q[1])) + "</td></tr>"; }).join("") + "</table>" +
    '<p class="muted">' + (pk.kind === "floor" ? "Floor of " : "All walls of ") + esc(r.short || r.name) + ": about " + area.toFixed(1) + " m²" + (pk.kind === "wall" ? " before taking off doors and windows" : "") + ", roughly " + n + " tiles with 10% for cuts." + (t.use !== "both" && t.use !== pk.kind ? " <b>Note:</b> the maker lists this one for " + t.use + "s." : "") + '</p><div class="pkrow"><a class="chip" target="_blank" rel="noopener" href="' + esc(t.url) + '">Open on Cleopatra’s site</a><button type="button" class="chip" data-pk="nocer">Remove ceramic</button></div>'; }
function pkGridHtml() { var list = pkList(), cur = pkCur(); return '<p class="muted" id="pkcount">' + list.length + " tile" + (list.length === 1 ? "" : "s") + '</p><div class="pkgrid">' + list.slice(0, pk.limit).map(function (t) { return '<button type="button" class="pkt" data-pkid="' + t.id + '" aria-pressed="' + (t.id === cur) + '" title="' + esc(t.name + " · " + t.col) + '"><img loading="lazy" src="tiles/s/' + t.id + '.jpg" alt=""><b>' + esc(t.name) + "</b><small>" + t.size + " · " + (t.fin || "—") + "</small></button>"; }).join("") + "</div>" + (list.length > pk.limit ? '<button type="button" class="chip" data-pk="more">Show more (' + (list.length - pk.limit) + " left)</button>" : ""); }
// ---- mini previews: the choice is built for real and photographed once with the page's own renderer, then kept
var thRT = null, thScene = null, thCam = null, thCache = {}, thFn = {}, thBusy = false, THW = 360, THH = 270, THBLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
function thRender(objs, pos, tgt, fov) {
  if (!thRT) { thRT = new THREE.WebGLRenderTarget(THW, THH); thRT.texture.encoding = THREE.sRGBEncoding; thScene = new THREE.Scene(); thScene.environment = ENV0; thScene.background = new THREE.Color("#dfe4e2").convertSRGBToLinear(); var hl = new THREE.HemisphereLight(0xffffff, 0xa8a096, 0.38), dl = new THREE.DirectionalLight(0xffffff, 0.45); dl.position.set(2, 5, 3); thScene.add(hl); thScene.add(dl); thCam = new THREE.PerspectiveCamera(40, THW / THH, 0.05, 80); }
  objs.forEach(function (o) { thScene.add(o); }); thCam.fov = fov; thCam.position.copy(pos); thCam.lookAt(tgt); thCam.updateProjectionMatrix();
  var rt0 = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate, lc = renderer.localClippingEnabled; renderer.shadowMap.autoUpdate = false; renderer.localClippingEnabled = false;
  var buf = new Uint8Array(THW * THH * 4); try { renderer.setRenderTarget(thRT); renderer.render(thScene, thCam); renderer.readRenderTargetPixels(thRT, 0, 0, THW, THH, buf); } finally { renderer.setRenderTarget(rt0); renderer.shadowMap.autoUpdate = au; renderer.localClippingEnabled = lc; objs.forEach(function (o) { thScene.remove(o); }); }
  var cv = document.createElement("canvas"); cv.width = THW; cv.height = THH; var cx = cv.getContext("2d"), im = cx.createImageData(THW, THH); for (var y = 0; y < THH; y++) im.data.set(buf.subarray((THH - 1 - y) * THW * 4, (THH - y) * THW * 4), y * THW * 4); cx.putImageData(im, 0, 0); return cv.toDataURL("image/jpeg", 0.82); }
function thItems(r, items) { if (!items || !items.length) return null; var root = SK.buildRoom(r, sel[r.id], items.map(function (it, i) { return Object.assign({}, it, { _id: "pv" + i }); }), flagsOf(r)), grp = new THREE.Group(); root.children.filter(function (g) { return g.userData && g.userData.piece; }).forEach(function (g) { grp.add(g); }); if (!grp.children.length) return null;
  var bb = new THREE.Box3().setFromObject(grp), ce = bb.getCenter(new THREE.Vector3()), rad = Math.max(0.25, bb.getSize(new THREE.Vector3()).length() / 2); return thRender([grp], ce.clone().add(new THREE.Vector3(0.7, 0.62, 1).normalize().multiplyScalar(rad * 2.9)), ce, 40); }
function thCeil(r, over, lamp) { var keep = SK.ceil[r.id], root; SK.ceil[r.id] = Object.assign({ c: keep.c, s: 0, led: 0, sp: 0, m: 7 }, over); try { root = SK.buildRoom(r, sel[r.id], [], flagsOf(r)); } finally { SK.ceil[r.id] = keep; }
  if (root.userData.ceiling) root.userData.ceiling.visible = true; if (root.userData.cdeco) root.userData.cdeco.visible = true; var cx = r.id === "reception" ? r.W * 0.27 : r.W / 2, cz = r.D / 2;
  var cms = root.userData.ceilMats || [], ei = cms.map(function (m) { return m.emissiveIntensity; }); cms.forEach(function (m) { m.emissiveIntensity = 0.12; });
  try { return lamp ? thRender([root], new THREE.Vector3(cx + 1.2, 1.7, cz + 1.2), new THREE.Vector3(cx, 2.52, cz), 40) : thRender([root], new THREE.Vector3(r.W * 0.5, 0.35, r.D * 0.8), new THREE.Vector3(r.W * 0.88, 2.8, r.D * 0.08), 72); } finally { cms.forEach(function (m, i) { m.emissiveIntensity = ei[i]; }); } }
function thImg(key, fn) { if (!(key in thCache)) thFn[key] = fn; return '<img class="th" alt="" data-th="' + esc(key) + '" src="' + (thCache[key] || THBLANK) + '">'; }
function thPump() { if (thBusy || !pk) return; var el = null; pickerEl.querySelectorAll("img[data-th]").forEach(function (q) { if (!el && !(q.getAttribute("data-th") in thCache)) el = q; }); if (!el) return; var key = el.getAttribute("data-th"); thBusy = true;
  setTimeout(function () { var u = null; try { u = thFn[key] ? thFn[key]() : null; } catch (e) { console.warn("preview", key, String(e && e.stack || e)); } thCache[key] = u || THBLANK; delete thFn[key]; pickerEl.querySelectorAll("img[data-th]").forEach(function (q) { if (q.getAttribute("data-th") === key) { q.src = thCache[key]; if (!u) q.classList.add("none"); } }); thBusy = false; draw(); thPump(); }, 25); }
function pkCards(attr, arr, cur, thumb, extraAttr) { return '<div class="pkcards">' + arr.map(function (n, i) { return '<button type="button" class="pkcard" ' + attr + '="' + i + '"' + (extraAttr ? extraAttr(i) : "") + ' aria-pressed="' + (i === cur) + '">' + thumb(i) + "<b>" + esc(n.join ? n[0] : n) + "</b>" + (n.join && n[1] ? "<small>" + esc(n[1]) + "</small>" : "") + "</button>"; }).join("") + "</div>"; }
function pkItem() { var r = roomOf(pk.rid), list = effective(r), it = null; list.forEach(function (q) { if (q._id === pk.id) it = q; }); var zone = it ? it._zone : pk.zone, groups = zone ? altsOf(r).filter(function (a) { return a.def.zone === zone; }) : [], h = "";
  if (it && it.s) h += '<p class="muted">' + esc(it.s) + (/inch|Ø/.test(it.s) ? "" : " cm") + "</p>"; if (pk.warn) h += '<p class="pkwarn">' + pk.warn + "</p>";
  groups.forEach(function (a) { h += "<h3>" + esc(a.def.title) + "</h3>" + pkCards("data-pksub", a.def.list.map(function (q) { return [q.short || q.name, q.short && q.name !== q.short ? q.name : ""]; }), sub[a.key], function (i) { return thImg("i|" + r.id + "|" + sel[r.id] + "|" + a.key + "|" + i, function () { return thItems(r, a.def.list[i].items); }); }, function () { return ' data-pkkey="' + a.key + '"'; }); });
  if (it) { var tc = (tint[r.id] || {})[it._id] || 0; h += "<h3>Colour</h3>" + '<div class="pknamed">' + TINTS.map(function (w, i) { return '<button type="button" data-pktint="' + i + '" aria-pressed="' + (i === tc) + '"><i style="background:' + (w[1] || "linear-gradient(135deg,#fff 44%,#c0564b 44%,#c0564b 56%,#fff 56%)") + '"></i><span>' + esc(w[0]) + "</span></button>"; }).join("") + "</div>";
    h += '<h3>This piece</h3><div class="pkrow">' + (walking ? '<button type="button" class="chip" data-pk="move">Move it</button>' : "") + ((moved[r.id] || {})[moveKey(it)] ? '<button type="button" class="chip" data-pk="unmove">Put back in place</button>' : "") + '<button type="button" class="chip danger" data-pk="remove">Remove</button></div>'; }
  return h; }
function setGfx(gk) { gfx[gk] = !gfx[gk]; try { localStorage.setItem(KEY + "-gfx", JSON.stringify(gfx)); } catch (e2) {} if (gk === "sh") { location.reload(); return; } if (gk === "hd") { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, gfx.hd ? 2 : 1.25)); resize(); } findMirrors(); draw(); }
function dayPart() { return hour < 5 ? "Night" : hour < 7.5 ? "Sunrise" : hour < 11.5 ? "Morning" : hour < 14 ? "Midday" : hour < 17 ? "Afternoon" : hour < 19 ? "Sunset" : hour < 21 ? "Evening" : "Night"; }
function pkSettings() { var tog = function (attr, on, title, note) { return '<button type="button" class="chip gfx" ' + attr + ' aria-pressed="' + !!on + '"><b>' + title + ": " + (on ? "on" : "off") + "</b><small>" + note + "</small></button>"; };
  return "<h3>Lighting</h3>" + '<div class="pktabs"><button type="button" data-set="lit0" aria-pressed="' + !realLight + '">Simple</button><button type="button" data-set="lit1" aria-pressed="' + realLight + '">Realistic</button></div><p class="muted">Simple is even and fast. Realistic uses the sun through the windows and the room lamps, in walk mode.</p>' +
    '<h3>Time of day</h3><div class="pktime"><div class="pkclock"><span id="pkicon">' + (hour >= 6 && hour < 18.5 ? "\u2600" : "\u263E") + '</span><b id="pkhour">' + hourText() + '</b><em id="pkpart">' + dayPart() + '</em></div><input type="range" min="0" max="24" step="0.5" value="' + hour + '" data-set="hour" aria-label="Time of day"><div class="pkticks"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div><div class="pkquick">' + [["Sunrise", 6.5], ["Noon", 12], ["Afternoon", 16], ["Sunset", 18], ["Night", 22]].map(function (q) { return '<button type="button" class="chip" data-hour="' + q[1] + '">' + q[0] + "</button>"; }).join("") + '</div></div><p class="muted">Shows in realistic lighting and on the wall clocks.</p>' +
    '<h3>Sound</h3><div class="chips one">' + tog('data-set="snd"', soundOn, "Footsteps", "steps while walking inside") + "</div>" +
    '<h3>Graphics and speed</h3><p class="muted">Switch extras off if the view feels slow, on if your device keeps up.</p><div class="chips one">' + tog('data-set="gmir"', gfx.mir, "Mirror reflections", "mirrors and the TV glass show the room; the heaviest extra") + tog('data-set="gsh"', gfx.sh, "Shadows", "furniture and sunlight cast shadows (the page reloads)") + tog('data-set="ghd"', gfx.hd, "Full sharpness", "draws every pixel of a high-density screen") + "</div>" +
    '<h3>View</h3><div class="chips one">' + tog('data-set="door"', doorsOpen, "Doors open", "all doors at once; tap a door to move just that one") + (walking ? tog('data-set="full"', document.body.classList.contains("immerse"), "Full screen", "hides the top bar and this side panel while walking") : "") + "</div>" +
    (anyMoved() ? '<h3>Furniture</h3><div class="pkrow"><button type="button" class="chip" data-set="reset">Put every moved piece back</button></div>' : ""); }
function surfCard(kind, id) { var cer = kind === "floor" ? cerF[id] : kind === "wall" ? cerW[id] : null, t = cer != null ? CER[cer] : null, j = kind === "ceil" ? WJ[ceilc[id]] : WJ[wallc[id]];
  var sw = t ? '<i style="background-image:url(tiles/s/' + t.id + '.jpg)"></i>' : kind === "floor" ? '<i style="background:' + FCOLS[floorc[id]][1] + '"></i>' : '<i style="background:' + j.hex + '"></i>';
  var txt = t ? "<b>" + esc(t.name) + "</b><small>Cleopatra " + esc(t.col) + " · " + t.size + "</small>" : kind === "floor" ? "<b>" + FPATS[floorp[id]][0] + "</b><small>" + FCOLS[floorc[id]][0] + "</small>" : "<b>" + esc(j.name) + "</b><small>" + (j.code ? "Jotun " + j.code + " · " : "") + j.fam + "</small>";
  return '<button type="button" class="surf" data-openpk="' + kind + '" data-room="' + id + '">' + sw + '<span><em>' + (kind === "wall" ? "Walls" : kind === "floor" ? "Floor" : "Ceiling") + "</em>" + (kind === "ceil" ? "<b>" + MAINL[ceilm[id]] + "</b><small>" + esc(j.name) + " \u00B7 " + CEILS[ceils[id]][0] + "</small>" : txt) + "</span><u>Change</u></button>"; }
var JFAM = ["White", "Beige and brown", "Grey and black", "Yellow", "Peach and orange", "Red and pink", "Violet", "Blue", "Green"];
function pkcList() { var f = pk.cf, q = f.q.trim().toLowerCase(); return WJ.map(function (j, i) { return i; }).filter(function (i) { var j = WJ[i]; return (!f.fam || j.fam === f.fam) && (!f.tone || j.tone === f.tone) && (!f.ph || j.ph) && (!q || (j.code + " " + j.name).toLowerCase().indexOf(q) >= 0); }); }
function pkcGrid(cur) { var l = pkcList(); return '<p class="muted">' + l.length + " colour" + (l.length === 1 ? "" : "s") + '</p><div class="pkgrid">' + l.slice(0, pk.climit).map(function (i) { var j = WJ[i]; return '<button type="button" class="pkt pkc" data-pkcol="' + i + '" aria-pressed="' + (i === cur) + '" title="' + esc(WALLS[i][0]) + '"><i style="background:' + j.hex + '"></i><b>' + esc(j.name) + "</b><small>" + j.code + (j.ph ? " · photo" : "") + "</small></button>"; }).join("") + "</div>" + (l.length > pk.climit ? '<button type="button" class="chip" data-pk="cmore">Show more (' + (l.length - pk.climit) + " left)</button>" : ""); }
function pkcSel(cur, note) { var j = WJ[cur], r = roomOf(pk.rid), rgb = hexRgb(j.hex), area = pk.kind === "ceil" ? r.W * r.D : 2 * (r.W + r.D) * 2.8, rows = [["Colour", j.name], ["Jotun code", j.code], ["Family", j.fam + (j.guess ? " (sorted by its screen colour)" : "")], ["Depth", j.tone + ", lightness " + j.lum + " of 100"], ["Screen colour", j.hex.toUpperCase() + " · RGB " + rgb.join(", ")]].filter(function (q) { return q[1]; });
  var ph = ""; for (var n = 0; n < j.ph; n++) ph += '<img loading="lazy" src="colours/p/' + j.code + (n ? "b" : "") + '.jpg" alt="Room painted in ' + esc(j.name) + '">';
  return '<div id="pksel"><div class="pkswatch" style="background:' + j.hex + '"></div><div class="pkbig"><div><b>' + esc(j.name) + "</b><span>" + (j.code ? "Jotun " + j.code : "Default") + "</span></div></div><table>" + rows.map(function (q) { return "<tr><th>" + q[0] + "</th><td>" + esc(String(q[1])) + "</td></tr>"; }).join("") + "</table>" + (j.desc ? "<p>" + esc(j.desc) + "</p>" : "") + (ph ? '<div class="pkphotos">' + ph + "</div>" : "") +
    '<p class="muted">' + (note || "") + (pk.kind === "ceil" ? "Ceiling of " : "All walls of ") + esc(r.short || r.name) + ": about " + area.toFixed(1) + " m²" + (pk.kind === "ceil" ? "" : " before taking off doors and windows") + ", roughly " + Math.ceil(area * 2 / 10) + " litres for two coats (at about 10 m² per litre; check the tin). Screens only approximate paint, so try a sample on the wall first.</p>" + (j.url ? '<div class="pkrow"><a class="chip" target="_blank" rel="noopener" href="' + esc(j.url) + '">Open on Jotun’s site</a></div>' : "") + "</div>"; }
function pkcHtml(cur, note) { var cnt = {}; WJ.forEach(function (j) { cnt[j.fam] = (cnt[j.fam] || 0) + 1; }); var f = pk.cf, sel = function (key, label, vals) { return '<label class="pksel"><span>' + label + '</span><select data-pkc="' + key + '"><option value="">All</option>' + vals.map(function (v) { return '<option value="' + esc(v[0]) + '"' + (String(f[key]) === v[0] ? " selected" : "") + ">" + esc(v[1]) + "</option>"; }).join("") + "</select></label>"; };
  return pkcSel(cur, note) + '<h3>Jotun interior colours</h3><input type="search" class="pkq" placeholder="Search by colour name or code" value="' + esc(f.q) + '" data-pkc="q"><div class="pkfams">' + [["", "All", "linear-gradient(135deg,#f2f1e8,#b9af9f,#657078)"]].concat(JFAM.map(function (n) { var m = WJ.filter(function (j) { return j.fam === n && j.tone !== "Dark"; }); return [n, n + " (" + (cnt[n] || 0) + ")", (m[Math.floor(m.length * 0.7)] || { hex: "#888" }).hex]; })).map(function (q) { return '<button type="button" data-pkfam="' + q[0] + '" aria-pressed="' + (f.fam === q[0]) + '"><i style="background:' + q[2] + '"></i>' + q[1] + "</button>"; }).join("") + '</div><div class="pkfilters">' + sel("tone", "Depth", [["Light", "Light"], ["Medium", "Medium"], ["Dark", "Dark"]]) + sel("ph", "Room photos", [["1", "Only colours with photos"]]) + '</div><div id="pkcres">' + pkcGrid(cur) + "</div>"; }
function drawPicker() { if (!pk) return; if (!pk.cf) { pk.cf = { fam: "", tone: "", ph: "", q: "" }; pk.climit = 90; } var r = roomOf(pk.rid), id = pk.rid, pit = null; if (pk.kind === "item") effective(r).forEach(function (q) { if (q._id === pk.id) pit = q; }); var h = '<div class="pkhead"><button type="button" class="pkback" data-pk="close">\u2039 Back</button><b>' + (pk.kind === "settings" ? "Settings" : pk.kind === "share" ? "Share and saved designs" : pk.kind === "item" ? esc(pit ? pit.n : pk.title || "Piece") : pk.kind === "door" ? esc(pk.title || "Door") : (pk.kind === "floor" ? "Floor" : pk.kind === "wall" ? "Walls" : r.pseudo ? "Ceiling" : "Ceiling and lights") + " \u00B7 " + esc(pk.kind === "wall" && r.pseudo ? r.name : r.short || r.name)) + "</b></div>";
  var tabs = pk.kind === "wall" && !r.pseudo ? [["paint", "Paint"], ["cer", "Ceramic tiles"]] : [];
  if (tabs.length) h += '<div class="pktabs">' + tabs.map(function (t) { return '<button type="button" data-pktab="' + t[0] + '" aria-pressed="' + (pk.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>";
  var named = function (attr, arr, cur) { return '<div class="pknamed">' + arr.map(function (w, i) { return '<button type="button" ' + attr + '="' + i + '" aria-pressed="' + (i === cur) + '"><i style="background:' + w[1] + '"></i><span>' + esc(w[0]) + "</span></button>"; }).join("") + "</div>"; };
  var chips = function (attr, arr, cur) { return '<div class="chips one">' + arr.map(function (n, i) { return '<button type="button" class="chip" ' + attr + '="' + i + '" aria-pressed="' + (i === cur) + '">' + esc(n.join ? n[0] : n) + "</button>"; }).join("") + "</div>"; };
  if (pk.kind === "settings") h += pkSettings();
  else if (pk.kind === "share") h += shareBox().replace("<h2>Share and saved designs</h2>", "");
  else if (pk.tab === "item") h += pkItem();
  else if (pk.tab === "door") h += "<h3>Door colour</h3>" + named("data-pkdc", DOORC, doorc[id]) + "<h3>Handle</h3>" + chips("data-pkdh", DOORH, doorh[id]);
  else if (pk.tab === "paint") { h += (cerW[id] != null ? '<p class="muted">These walls are tiled with ' + esc(CER[cerW[id]].name) + ". Choosing a paint colour takes the tiles off.</p>" : "") + pkcHtml(wallc[id], "");
    if (id in TILEROOMS) h += "<h3>Simple drawn tile patterns</h3>" + chips("data-pktile", TILES, tilec[id]); }
  else if (pk.tab === "built") h += (cerF[id] != null ? '<p class="muted">This floor is laid with ' + esc(CER[cerF[id]].name) + ". Choosing a pattern here takes the ceramic off.</p>" : "") + "<h3>Pattern</h3>" + chips("data-pkfp", FPATS, cerF[id] != null ? -1 : floorp[id]) + "<h3>Colour</h3>" + named("data-pkfc", FCOLS, cerF[id] != null ? -1 : floorc[id]);
  else if (pk.tab === "ceil" && r.pseudo) h += pkcHtml(ceilc[id], "");
  else if (pk.tab === "ceil") { var ck = "c|" + id + "|" + sel[id] + "|" + ceilc[id] + "|", cth = function (o, lamp) { return thImg(ck + Object.keys(o).map(function (k) { return k + o[k]; }).join("-"), function () { return thCeil(r, o, lamp); }); };
    h += "<h3>Main light</h3>" + '<p class="muted">' + r0name(id) + ".</p>" + pkCards("data-pkcm", MAINL, ceilm[id], function (i) { return cth({ m: i }, true); }) + "<h3>Ceiling type</h3>" + pkCards("data-pkcs", CEILS, ceils[id], function (i) { return cth({ s: i }); }) + "<h3>LED lights</h3>" + pkCards("data-pkcl", CLED, ceill[id], function (i) { return cth({ led: i }); }) + "<h3>Spotlights</h3>" + pkCards("data-pkcp", CSPOT, ceilp[id], function (i) { return cth({ sp: i, s: i === 2 ? 2 : 0 }); }) + "<h3>Ceiling colour</h3>" + pkcHtml(ceilc[id], ""); }
  else { var base = CER.filter(function (t) { return !pk.f.use || t.use === pk.f.use || t.use === "both"; });
    h += '<div id="pksel">' + pkSelHtml() + '</div><h3>Cleopatra Ceramics catalogue</h3><input type="search" class="pkq" placeholder="Search by tile or collection name" value="' + esc(pk.f.q) + '" data-pkf="q"><div class="pkfilters">' +
      pkOpts("use", "Made for", [["floor", "Floor"], ["wall", "Wall"]]) + pkOpts("look", "Look", PKLOOK.map(function (l) { return [l, l]; })) + pkOpts("fam", "Colour", pkCount("fam", base)) + pkOpts("size", "Size", pkCount("size", base)) + pkOpts("fin", "Surface", pkCount("fin", base)) + '</div><div id="pkres">' + pkGridHtml() + "</div>"; }
  pickerEl.innerHTML = h; thPump(); }
pickerEl.addEventListener("input", function (e) { if (!pk || !e.target.getAttribute) return; if (e.target.getAttribute("data-set") === "hour") { hour = +e.target.value; try { localStorage.setItem("walkHour", hour); } catch (e3) {} timeIn.value = hour; applyLight(); toolbarState(); document.getElementById("pkhour").textContent = hourText(); document.getElementById("pkpart").textContent = dayPart(); document.getElementById("pkicon").textContent = hour >= 6 && hour < 18.5 ? "\u2600" : "\u263E"; return; } var fc = e.target.getAttribute("data-pkc"); if (fc) { pk.cf[fc] = e.target.value; pk.climit = 90; if (fc === "q") document.getElementById("pkcres").innerHTML = pkcGrid(pk.kind === "ceil" ? ceilc[pk.rid] : wallc[pk.rid]); else drawPicker(); return; } var f = e.target.getAttribute("data-pkf"); if (!f) return; pk.f[f] = e.target.value; pk.limit = 60; if (f === "q") document.getElementById("pkres").innerHTML = pkGridHtml(); else drawPicker(); });
pickerEl.addEventListener("click", function (e) { if (!pk) return; if (pk.kind === "share" && shareClick(e)) return; var b = e.target.closest("button"); if (!b) return; var id = pk.rid, g = function (n) { return b.hasAttribute(n) ? +b.getAttribute(n) : null; }, v;
  if (b.getAttribute("data-pk") === "close") { closePicker(); return; } if (b.getAttribute("data-pk") === "more") { pk.limit += 120; document.getElementById("pkres").innerHTML = pkGridHtml(); return; }
  if (b.hasAttribute("data-hour")) { hour = +b.getAttribute("data-hour"); try { localStorage.setItem("walkHour", hour); } catch (e5) {} timeIn.value = hour; applyLight(); toolbarState(); drawPicker(); return; }
  var st = b.getAttribute("data-set"); if (st) { if (st === "lit0" || st === "lit1") { realLight = st === "lit1"; try { localStorage.setItem("walkLight", realLight ? "1" : "0"); } catch (e4) {} applyLight(); } else if (st === "snd") bSnd.click(); else if (st === "door") bDoor.click(); else if (st === "full") setFull(!document.body.classList.contains("immerse")); else if (st === "reset") bBack.click(); else if (st.charAt(0) === "g") setGfx(st.slice(1)); toolbarState(); if (pk) drawPicker(); return; }
  if (pk.kind === "item") { var ir = roomOf(id), ia = b.getAttribute("data-pk"), mit = null, mg = null; pk.warn = "";
    if (b.hasAttribute("data-pksub")) { var kk = b.getAttribute("data-pkkey"), ks = +b.getAttribute("data-pksub"), why = ks !== sub[kk] && clashOf(ir, kk, ks); if (why) pk.warn = "<b>Doesn\u2019t fit there.</b> It would hit " + esc(why) + ". Move that first."; else { sub[kk] = ks; hidden[id] = hidden[id].filter(function (q) { return q.replace(/\d+$/, "") !== kk; }); save(); syncUrl(); build(); panel(); } drawPicker(); return; }
    if (b.hasAttribute("data-pktint")) { tint[id] = tint[id] || {}; var tv = +b.getAttribute("data-pktint"); if (tv) tint[id][pk.id] = tv; else delete tint[id][pk.id]; save(); syncUrl(); build(); panel(); drawPicker(); return; }
    if (ia === "move" || ia === "unmove") { effective(ir).forEach(function (q) { if (q._id === pk.id) mit = q; }); built.forEach(function (bb) { if (bb.room === ir) bb.group.children.forEach(function (gg) { if (gg.userData.piece && gg.userData.piece._id === pk.id) mg = gg; }); }); if (ia === "unmove") { if (mit) moveReset(id, mit); drawPicker(); } else { closePicker(); if (mg) moveStart({ obj: mg, room: ir }); } return; }
    if (ia === "remove") { if (hidden[id].indexOf(pk.id) < 0) hidden[id].push(pk.id); save(); syncUrl(); build(); panel(); closePicker(); return; } }
  if ((v = g("data-pkdc")) != null) { setDoor(id, v, null); drawPicker(); return; } if ((v = g("data-pkdh")) != null) { setDoor(id, null, v); drawPicker(); return; }
  if (b.getAttribute("data-pk") === "cmore") { pk.climit += 180; drawPicker(); return; } if (b.hasAttribute("data-pkfam")) { pk.cf.fam = b.getAttribute("data-pkfam"); pk.climit = 90; drawPicker(); return; }
  if ((v = g("data-pkcol")) != null) { if (pk.kind === "ceil") setCeil(id, { c: v }); else { delete cerW[id]; applyCer(); wallc[id] = v; applyWallColors(); save(); syncUrl(); build(); panel(); } drawPicker(); return; }
  if (b.hasAttribute("data-pktab")) pk.tab = b.getAttribute("data-pktab");
  else if (b.getAttribute("data-pk") === "nocer") setCer(pk.kind, id, null);
  else if ((v = g("data-pkid")) != null) setCer(pk.kind, id, v);
  else if ((v = g("data-pkwc")) != null) { delete cerW[id]; applyCer(); wallc[id] = v; applyWallColors(); save(); syncUrl(); build(); panel(); }
  else if ((v = g("data-pktile")) != null) { delete cerW[id]; applyCer(); setTile(id, v); }
  else if ((v = g("data-pkfp")) != null) { delete cerF[id]; applyCer(); setFloor(id, v, null); }
  else if ((v = g("data-pkfc")) != null) { delete cerF[id]; applyCer(); setFloor(id, null, v); }
  else if ((v = g("data-pkcc")) != null) setCeil(id, { c: v }); else if ((v = g("data-pkcs")) != null) setCeil(id, { s: v }); else if ((v = g("data-pkcl")) != null) setCeil(id, { led: v }); else if ((v = g("data-pkcp")) != null) setCeil(id, { sp: v }); else if ((v = g("data-pkcm")) != null) setCeil(id, { m: v });
  drawPicker(); });
var openSec = { pal: true };   // which fold-out sections the visitor has opened, kept across redraws
function fold(id, title, body) { return '<details data-sec="' + id + '"' + (openSec[id] ? " open" : "") + "><summary>" + title + "</summary>" + body + "</details>"; }
function panel() {
  var h = "", copy = shareBox();
  if (ALL) {
    h += '<h1>Whole apartment</h1><p class="muted">Tap the arrows to change a room.</p>' + palSection();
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
    h += palSection() + '<h2>Walls and floor</h2>' + surfCard("wall", r.id) + surfCard("floor", r.id);
    if (hasDoor(r)) { var dn = doorDef(r) === 8 ? "Entrance door" : "Door";
      h += "<h2>" + dn + ' colour</h2><div class="swrow" role="group" aria-label="' + dn + ' colour">' + DOORC.map(function (c, i) { return '<button type="button" class="sw" data-dc="' + i + '" data-room="' + r.id + '" aria-label="' + c[0] + '" title="' + c[0] + '" aria-pressed="' + (i === doorc[r.id]) + '"><i style="background:' + c[1] + '"></i></button>'; }).join("") + '</div><p class="muted swname">' + DOORC[doorc[r.id]][0] + "</p>";
      h += "<h2>" + dn + ' handle</h2><div class="chips" role="group" aria-label="' + dn + ' handle">' + DOORH.map(function (n, i) { return '<button type="button" class="chip" data-dh="' + i + '" data-room="' + r.id + '" aria-pressed="' + (i === doorh[r.id]) + '">' + n + "</button>"; }).join("") + "</div>"; }
    var chipRow = function (lab, attr, arr, cur) { return '<div class="chips one" role="group" aria-label="' + lab + '">' + arr.map(function (n, i) { return '<button type="button" class="chip" ' + attr + '="' + i + '" data-room="' + r.id + '" aria-pressed="' + (i === cur) + '">' + (n.join ? n[0] : n) + "</button>"; }).join("") + "</div>"; };
    h += "<h2>Ceiling and lights</h2>" + surfCard("ceil", r.id);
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
  if (shareClick(e)) return;
  if (e.target.closest("#restore")) { ROOMS.forEach(function (r) { if (ALL || r.id === page) hidden[r.id] = []; }); save(); syncUrl(); build(); panel(); closeMenu(); return; }
  var tb = e.target.closest("[data-tile]"); if (tb) { closeMenu(); setTile(tb.getAttribute("data-room"), +tb.getAttribute("data-tile")); var tf = $("panel").querySelector('[data-tile="' + tb.getAttribute("data-tile") + '"]'); if (tf) tf.focus({ preventScroll: true }); return; }
  var pb = e.target.closest("[data-pal],[data-pal-reset]"); if (pb) { openSec.pal = true; if (pb.hasAttribute("data-pal")) applyPalette(+pb.getAttribute("data-pal")); else resetPalette(); return; }
  var opk = e.target.closest("[data-openpk]"); if (opk) { openPicker(opk.getAttribute("data-openpk"), opk.getAttribute("data-room")); return; }
  var pc = e.target.closest("[data-pcs],[data-pcc],[data-pcl],[data-pcp],[data-pcm]"); if (pc) { var po = {}; [["data-pcs", "s"], ["data-pcc", "c"], ["data-pcl", "led"], ["data-pcp", "sp"], ["data-pcm", "m"]].forEach(function (f) { if (pc.hasAttribute(f[0])) po[f[1]] = +pc.getAttribute(f[0]); }); setCeil(pc.getAttribute("data-room"), po); return; }
  var db = e.target.closest("[data-dc],[data-dh]"); if (db) { var da = db.hasAttribute("data-dc") ? "data-dc" : "data-dh", dv = +db.getAttribute(da); setDoor(db.getAttribute("data-room"), da === "data-dc" ? dv : null, da === "data-dh" ? dv : null); var df = $("panel").querySelector("[" + da + '="' + dv + '"]'); if (df) df.focus({ preventScroll: true }); return; }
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
    if (o.userData.skin) { res.wall = true; res.room = zoneOf("hall"); return first || res; }   // the hall side of a room's wall
    if (o.userData.zone) { res.room = zoneOf(o.userData.zone); if (o.userData.zwall) res.wall = true; else if (o.userData.ceiling === true) res.ceil = true; else res.floor = true; return first || res; }
    for (p = o; p; p = p.parent) { if (!res.item && !res.door && p.userData) { if (p.userData.door) res.door = p.userData.door; else if (p.userData.item) res.item = p.userData.item; else if (p.userData.ceiling === true && !res.wall && !res.floor) res.ceil = true; else if (p.userData.wall) { res.wall = true; res.wallSide = p.userData.wall; res.wallLen = p.userData.wallLen; } else if (p.userData.floor) res.floor = true; }
      if (!res.owner && p.userData && p.userData.item) { res.owner = p.userData.item; res.obj = p; }   // the piece a door or drawer belongs to
      built.forEach(function (q) { if (q.group === p) res.room = q.room; }); }
    if (res.door && first) return res;   // a window or door seen through clear glass (the shower screen) wins over the glass
    if (!first && res.item && o.material && o.material.transparent && o.material.opacity < 0.5) { first = res; continue; }
    return first || res; }
  return first;
}
function closeMenu() { menu.hidden = true; menuCtx = null; wheelOn = false; }
function ring(title, size, btn, back) {   // lay the buttons out in a circle around the tapped point
  var n = btn.length, R = n <= 1 ? 0 : n === 2 ? 94 : n <= 4 ? 100 : n <= 6 ? 110 : 118, st = document.querySelector(".stage").getBoundingClientRect();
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
  if (menuCtx && (menuCtx.floor || menuCtx.wall || menuCtx.ceil)) { var mk = menuCtx.floor ? "floor" : menuCtx.wall ? "wall" : "ceil", mr = menuCtx.floor || menuCtx.wall || menuCtx.ceil; closeMenu(); openPicker(mk, mr); return; }
  if (menuCtx && menuCtx.doorOf) { var dk = menuCtx; closeMenu(); openPicker("door", dk.doorOf, { title: dk.title }); return; }
  if (menuCtx && menuCtx.room && menuCtx.id && !menuCtx.curtain && !menuCtx.tvPick) { var ik = menuCtx; closeMenu(); openPicker("item", ik.room.id, { id: ik.id, zone: ik.zone, title: ik.title }); return; }   // walls, floors and ceilings have too many choices for a ring: they open the side sheet
  if (menuCtx && menuCtx.curtain) { drawCurtainMenu(); return; }
  if (menuCtx && menuCtx.tvPick) { var tb2 = TVCH.map(function (c, i) { return '<button type="button" class="rb" data-tvc="' + i + '" aria-pressed="' + (i === tvCh) + '">' + c[0] + "</button>"; });
    tb2.push('<button type="button" class="rb" data-tvc="5"' + (tvCh === 5 ? ' aria-pressed="true"' : "") + "><b>Your file</b><small>choose\u2026</small></button>"); ring("TV: what to play", "", tb2, false); return; }
  if (menuCtx && menuCtx.ceil) { var cid = menuCtx.ceil, rb = function (attr, arr, cur) { return arr.map(function (n, i) { return '<button type="button" class="rb" ' + attr + '="' + i + '" aria-pressed="' + (i === cur) + '">' + (n.join ? n[0] : n) + "</button>"; }); };
    if (!menuCtx.level) ring("Ceiling", "", ['<button type="button" class="rb" data-wl="colour"><b>Colour</b><small>' + esc(WALLS[ceilc[cid]][0]) + '</small></button>', '<button type="button" class="rb" data-wl="style"><b>Ceiling type</b><small>' + CEILS[ceils[cid]][0] + '</small></button>', '<button type="button" class="rb" data-wl="main"><b>Main light</b><small>' + MAINL[ceilm[cid]] + '</small></button>', '<button type="button" class="rb" data-wl="led"><b>LED lights</b><small>' + (ceill[cid] ? CLED[ceill[cid]] : "None") + '</small></button>', '<button type="button" class="rb" data-wl="spot"><b>Spotlights</b><small>' + CSPOT[ceilp[cid]].replace(" spotlights", "").replace("No", "None") + "</small></button>"], false);
    else if (menuCtx.level === "style") ring("Ceiling type", CEILS[ceils[cid]][1], rb("data-cs", CEILS, ceils[cid]), true);
    else if (menuCtx.level === "main") ring("Main light", r0name(cid), rb("data-cm", MAINL, ceilm[cid]), true);
    else if (menuCtx.level === "led") ring("LED lights", "", rb("data-cl", CLED, ceill[cid]), true);
    else if (menuCtx.level === "spot") ring("Spotlights", "Recessed ones need a false ceiling", rb("data-cp", CSPOT, ceilp[cid]), true);
    else ring("Ceiling colour", WALLS[ceilc[cid]][0], WALLS.map(function (w, i) { return '<button type="button" class="rb sw" data-cc="' + i + '" aria-label="' + w[0] + '" title="' + w[0] + '" aria-pressed="' + (i === ceilc[cid]) + '"><i style="background:' + w[1] + '"></i></button>'; }), true);
    return; }
  if (menuCtx && menuCtx.doorOf) { var did = menuCtx.doorOf;   // door: Colour / Handle, then that group's choices
    if (!menuCtx.level) ring(menuCtx.title, "", ['<button type="button" class="rb" data-wl="colour"><b>Colour</b><small>' + esc(DOORC[doorc[did]][0]) + '</small></button>', '<button type="button" class="rb" data-wl="handle"><b>Handle</b><small>' + DOORH[doorh[did]] + "</small></button>"], false);
    else if (menuCtx.level === "handle") ring("Door handle", "", DOORH.map(function (n, i) { return '<button type="button" class="rb" data-mdh="' + i + '" aria-pressed="' + (i === doorh[did]) + '">' + n + "</button>"; }), true);
    else ring("Door colour", DOORC[doorc[did]][0], DOORC.map(function (w, i) { return '<button type="button" class="rb sw" data-mdc="' + i + '" aria-label="' + w[0] + '" title="' + w[0] + '" aria-pressed="' + (i === doorc[did]) + '"><i style="background:' + w[1] + '"></i></button>'; }), true);
    return; }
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
    if (it && walking) btn.push('<button type="button" class="rb" data-act="move"><b>Move</b><small>carry it, tap \u25CF to set down</small></button>');
    if (it && (moved[r.id] || {})[moveKey(it)]) btn.push('<button type="button" class="rb" data-act="unmove">Put back in place</button>');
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
  if (menuCtx.tvPick) { var tc = +b.getAttribute("data-tvc"); closeMenu(); if (tc === 5) { if (document.pointerLockElement) document.exitPointerLock(); tvFile.click(); } else tvSet(tc); return; }
  if (menuCtx.ceil) { var kc2 = menuCtx;
    if (act === "back") menuCtx.level = null; else if (b.hasAttribute("data-wl")) menuCtx.level = b.getAttribute("data-wl");
    else [["data-cc", "c"], ["data-cs", "s"], ["data-cl", "led"], ["data-cp", "sp"], ["data-cm", "m"]].forEach(function (f) { if (b.hasAttribute(f[0])) { var o = {}; o[f[1]] = +b.getAttribute(f[0]); setCeil(kc2.ceil, o); } });
    menuCtx = kc2; menu.hidden = false; drawMenu(); return; }
  if (menuCtx.doorOf) { var kd = menuCtx;
    if (act === "back") menuCtx.level = null; else if (b.hasAttribute("data-wl")) menuCtx.level = b.getAttribute("data-wl");
    else if (b.hasAttribute("data-mdc")) setDoor(kd.doorOf, +b.getAttribute("data-mdc"), null); else if (b.hasAttribute("data-mdh")) setDoor(kd.doorOf, null, +b.getAttribute("data-mdh"));
    menuCtx = kd; menu.hidden = false; drawMenu(); return; }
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
  if (act === "move" || act === "unmove") { var mit = null, mg = null, mb = null; effective(r).forEach(function (q) { if (q._id === menuCtx.id) mit = q; }); built.forEach(function (b) { if (b.room === r) { mb = b; b.group.children.forEach(function (g) { if (g.userData.piece && g.userData.piece._id === menuCtx.id) mg = g; }); } });
    closeMenu(); if (act === "unmove") { if (mit) moveReset(r.id, mit); } else if (mg) moveStart({ obj: mg, room: r }); return; }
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
  if (typeof bBack !== "undefined") bBack.hidden = !anyMoved();
  if (typeof bFull !== "undefined") { bFull.hidden = bTime.hidden = !walking; if (!walking && document.body.classList.contains("immerse")) setFull(false); bFull.textContent = document.body.classList.contains("immerse") ? "Exit full screen" : "Full screen"; bTime.textContent = "Time +1h" + (realLight ? "" : " (" + hourText() + ")"); }
  if (typeof bLit !== "undefined") { bLit.hidden = true; bLit.textContent = realLight ? "Lighting: realistic" : "Lighting: simple"; bLit.setAttribute("aria-pressed", String(realLight)); timeBox.hidden = true; timeBox.firstChild.textContent = "Time " + hourText(); }
  hint.hidden = walking && (TOUCHY || navigator.maxTouchPoints > 0);   // the labelled thumb controls say it all, and need the room
  pad.hidden = !walking || !(TOUCHY || navigator.maxTouchPoints > 0 || /showpad/.test(location.hash)); if (typeof bSnd !== "undefined") { bSnd.hidden = true; bSnd.textContent = soundOn ? "Steps sound: on" : "Steps sound: off"; bSnd.setAttribute("aria-pressed", String(soundOn)); }
  hint.textContent = walking && TOUCH ? "Left thumb: push the stick to walk \u00B7 drag the view to look \u00B7 aim the dot, then Use or Change" : walking ? "Click the view to look with the mouse · W A S D to walk · Space jumps · C crouches · X sits · G moves a piece · T time · V full screen · aim the dot: click or E opens, F changes the piece · Esc frees the mouse" : HINT0;
}
bWalk.addEventListener("click", function () { if (walking) stopWalk(); else { startWalk(); if (TOUCHY) setFull(true); } bWalk.blur(); });
// on-screen walk buttons and finger look, for phones and tablets
var joy = { f: 0, s: 0 };
var pad = document.createElement("div"); pad.className = "dpad"; pad.hidden = true; pad.setAttribute("aria-label", "Walk controls");
// a thumb stick: push it any way to walk that way, harder to go faster; looking is done by dragging the view
var stick = document.createElement("div"); stick.className = "joy"; stick.setAttribute("aria-label", "Walk: push the stick the way you want to go"); stick.innerHTML = "<i></i>"; pad.appendChild(stick);
(function () { var knob = stick.firstChild, pid = null, R = 46;
  function mv(e) { var bx = stick.getBoundingClientRect(), dx = e.clientX - (bx.left + bx.width / 2), dy = e.clientY - (bx.top + bx.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(1, R / d); dx *= k; dy *= k; knob.style.transform = "translate(" + dx + "px," + dy + "px)"; var fx = dx / R, fy = -dy / R; joy.s = Math.abs(fx) < 0.18 ? 0 : fx; joy.f = Math.abs(fy) < 0.18 ? 0 : fy; }
  function end() { pid = null; joy.f = joy.s = 0; knob.style.transform = ""; stick.classList.remove("on"); }
  stick.addEventListener("pointerdown", function (e) { e.preventDefault(); pid = e.pointerId; try { stick.setPointerCapture(pid); } catch (x) {} stick.classList.add("on"); mv(e); });
  stick.addEventListener("pointermove", function (e) { if (e.pointerId === pid) mv(e); }); stick.addEventListener("pointerup", end); stick.addEventListener("pointercancel", end); stick.addEventListener("lostpointercapture", end); stick.addEventListener("contextmenu", function (e) { e.preventDefault(); }); })();
var acts = document.createElement("div"); acts.className = "acts"; pad.appendChild(acts);
var bUse = document.createElement("button"); bUse.type = "button"; bUse.className = "use"; bUse.textContent = "\u25CF"; bUse.setAttribute("aria-label", "Use what the crosshair points at");
bUse.addEventListener("click", function () { var ap = aimPoint(); useAt(ap[0], ap[1]); }); bUse.innerHTML = "<b>" + bUse.textContent + "</b><small>Use</small>"; acts.appendChild(bUse);
var bChg = document.createElement("button"); bChg.type = "button"; bChg.className = "chg"; bChg.textContent = "\u270E"; bChg.setAttribute("aria-label", "Change the piece the crosshair points at");
bChg.addEventListener("click", function () { if (held) { putDown(); return; } if (!menu.hidden) closeMenu(); else { var ap = aimPoint(); changeAt(ap[0], ap[1]); } }); bChg.innerHTML = "<b>" + bChg.textContent + "</b><small>Change</small>"; acts.appendChild(bChg);
var bJump = document.createElement("button"); bJump.type = "button"; bJump.className = "jmp"; bJump.textContent = "\u2912"; bJump.setAttribute("aria-label", "Jump");
bJump.addEventListener("pointerdown", function (e) { e.preventDefault(); keys.Space = true; setTimeout(function () { keys.Space = false; }, 120); }); bJump.innerHTML = "<b>" + bJump.textContent + "</b><small>Jump</small>"; acts.appendChild(bJump);
var bCr = document.createElement("button"); bCr.type = "button"; bCr.className = "crh"; bCr.textContent = "\u2913"; bCr.setAttribute("aria-label", "Crouch or stand"); bCr.setAttribute("aria-pressed", "false");
bCr.addEventListener("click", function () { crouchHold = !crouchHold; bCr.classList.toggle("on", crouchHold); bCr.setAttribute("aria-pressed", crouchHold); }); bCr.innerHTML = "<b>" + bCr.textContent + "</b><small>Crouch</small>"; acts.appendChild(bCr);
var bSit = document.createElement("button"); bSit.type = "button"; bSit.className = "sit"; bSit.innerHTML = "<b>\u2305</b><small>Sit</small>"; bSit.setAttribute("aria-label", "Sit on the seat the dot points at, or stand up"); bSit.addEventListener("click", function () { sitAt(); }); acts.appendChild(bSit);
document.querySelector(".stage").appendChild(pad);
var bSnd = document.createElement("button"); bSnd.type = "button"; bSnd.className = bWalk.className; bSnd.hidden = true; bWalk.parentNode.insertBefore(bSnd, bWalk.nextSibling);
bSnd.addEventListener("click", function () { soundOn = !soundOn; try { localStorage.setItem("walkSound", soundOn ? "1" : "0"); } catch (e) {} if (soundOn) { audio(); footstep(); } toolbarState(); bSnd.blur(); });
var bLit = document.createElement("button"); bLit.type = "button"; bLit.className = bWalk.className; bLit.hidden = true; bSnd.parentNode.insertBefore(bLit, bSnd.nextSibling);
bLit.addEventListener("click", function () { realLight = !realLight; try { localStorage.setItem("walkLight", realLight ? "1" : "0"); } catch (e) {} applyLight(); toolbarState(); bLit.blur(); });
var timeBox = document.createElement("label"); timeBox.className = "timebox"; timeBox.hidden = true; timeBox.innerHTML = '<span>Time</span><input type="range" min="0" max="24" step="0.5" aria-label="Time of day">'; bLit.parentNode.insertBefore(timeBox, bLit.nextSibling);
var timeIn = timeBox.querySelector("input"); timeIn.value = hour;
timeIn.addEventListener("input", function () { hour = +timeIn.value; try { localStorage.setItem("walkHour", hour); } catch (e) {} applyLight(); timeBox.firstChild.textContent = "Time " + hourText(); });
timeIn.addEventListener("change", function () { timeIn.blur(); }); timeIn.addEventListener("pointerup", function () { timeIn.blur(); });
var bTime = document.createElement("button"); bTime.type = "button"; bTime.className = bWalk.className; bTime.hidden = true; bTime.title = "Move the time of day one hour on (T; Shift+T goes back)"; timeBox.parentNode.insertBefore(bTime, timeBox.nextSibling);
bTime.addEventListener("click", function (e) { stepHour(e.shiftKey ? -1 : 1); bTime.blur(); });
// full screen for walking: hides the page header and the side panel, and asks the browser for real full screen where it allows it
var bFull = document.createElement("button"); bFull.type = "button"; bFull.className = bWalk.className; bFull.hidden = true; bTime.parentNode.insertBefore(bFull, bTime.nextSibling);
// phones: full screen turns the phone's view sideways where the browser allows it (Android); where it cannot (iPhone), a short note asks to turn the phone
function landscape() { try { if (TOUCHY && screen.orientation && screen.orientation.lock) { var lp = screen.orientation.lock("landscape"); if (lp && lp.catch) lp.catch(function () {}); } } catch (e) {} }
var turnEl = document.createElement("div"); turnEl.className = "turntip"; turnEl.hidden = true; turnEl.textContent = "\u21BB Turn your phone sideways for a wider view"; document.querySelector(".stage").appendChild(turnEl);
function turnTip(on) { setTimeout(function () { turnEl.hidden = !(on && TOUCHY && window.innerHeight > window.innerWidth && document.body.classList.contains("immerse")); if (!turnEl.hidden) setTimeout(function () { turnEl.hidden = true; }, 6000); }, 900); }
window.addEventListener("resize", function () { if (window.innerWidth > window.innerHeight) turnEl.hidden = true; });
function setFull(on) { document.body.classList.toggle("immerse", on); try { if (on && !document.fullscreenElement && document.documentElement.requestFullscreen) { var pr = document.documentElement.requestFullscreen(); if (pr && pr.then) pr.then(landscape, function () {}); } else if (!on && document.fullscreenElement) document.exitFullscreen(); if (!on && screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {} turnTip(on); resize(); toolbarState(); setTimeout(resize, 150); }
bFull.addEventListener("click", function () { setFull(!document.body.classList.contains("immerse")); bFull.blur(); });
document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement && document.body.classList.contains("immerse")) setFull(false); else setTimeout(resize, 60); });
var bSet = document.createElement("button"); bSet.type = "button"; bSet.className = bWalk.className; bSet.textContent = "\u2699 Settings"; bSet.title = "Lighting, time of day, sound and graphics"; tb.appendChild(bSet);
bSet.addEventListener("click", function () { if (pk && pk.kind === "settings") closePicker(); else openPicker("settings", ROOMS[0].id); bSet.blur(); });
var bShare = document.createElement("button"); bShare.type = "button"; bShare.className = bWalk.className; bShare.textContent = "Share"; bShare.title = "Share this design as a link"; tb.appendChild(bShare);
bShare.addEventListener("click", function () { if (pk && pk.kind === "share") closePicker(); else openPicker("share", ROOMS[0].id); bShare.blur(); });
var bBack = document.createElement("button"); bBack.type = "button"; bBack.className = bWalk.className; bBack.hidden = true; bBack.textContent = "Reset positions"; bBack.title = "Put every moved piece back where the layout has it"; bFull.parentNode.insertBefore(bBack, bFull.nextSibling);
function anyMoved() { return built.some(function (b) { var mm = moved[b.room.id]; return mm && Object.keys(mm).length > 0; }); }
bBack.addEventListener("click", function () { moveEnd(); built.forEach(function (b) { delete moved[b.room.id]; }); try { localStorage.setItem(KEY + "-moved", JSON.stringify(moved)); } catch (e) {} build(); toolbarState(); bBack.blur(); });
var bRem = document.createElement("button"); bRem.type = "button"; bRem.className = bWalk.className; bRem.hidden = true; bRem.textContent = "TV: menu"; timeBox.parentNode.insertBefore(bRem, timeBox.nextSibling);
bRem.addEventListener("click", function () { tvMenuSet(!tvMenu); bRem.blur(); });
var tvFile = document.createElement("input"); tvFile.type = "file"; tvFile.accept = "video/*"; tvFile.hidden = true; document.body.appendChild(tvFile);
tvFile.addEventListener("change", function () { var f = tvFile.files && tvFile.files[0]; if (!f) return; if (tvVids[5]) { tvVids[5].el.pause(); URL.revokeObjectURL(tvVids[5].el.src); tvVids[5].tex.dispose(); }
  var el = document.createElement("video"); el.src = URL.createObjectURL(f); el.loop = true; el.playsInline = true; el.volume = 0.4; var tx = new THREE.VideoTexture(el); tx.encoding = THREE.sRGBEncoding; tvVids[5] = { el: el, tex: tx }; tvSet(5); });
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
if (SHARED) save();   // a design that arrived by link becomes this browser\u2019s current one
if (/sharecode/.test(location.hash)) setTimeout(function () { console.log("SHARE " + shareLink(curCode(), false) + " ADDR " + location.href); }, 1500);   // test hook
if (location.hash === "#walk") startWalk();
if (/openshare/.test(location.hash)) setTimeout(function () { openPicker("share", ROOMS[0].id); }, 2600);   // test hook
if (/opensettings/.test(location.hash)) setTimeout(function () { openPicker("settings", ROOMS[0].id); }, 2600);   // test hook
try { var qw = (walk0 || "").split(",").map(Number); if (qw.length === 4 && qw.every(isFinite)) { startWalk(); var fw = freeSpot(qw[0], qw[1]); camera.position.x = fw[0]; camera.position.z = fw[1]; yaw = qw[2]; pitch = Math.max(-1.3, Math.min(1.3, qw[3])); syncUrl(); } } catch (e) {}
var wm = /walkat([-\d.,]+)/.exec(location.hash); if (wm) { var w4 = wm[1].split(",").map(Number); startWalk(); camera.position.x = w4[0]; camera.position.z = w4[1]; yaw = w4[2] || 0; pitch = w4[3] || 0;   // for testing: #walkatX,Z,yaw,pitch and ;use to press the crosshair
  if (/use/.test(location.hash)) setTimeout(function () { stepWalk(0); camera.updateMatrixWorld(true); var ap = aimPoint(); useAt(ap[0], ap[1]); }, 400);
  if (/thr(?!2)/.test(location.hash)) setTimeout(function () { var ap = aimPoint(); useAt(ap[0], ap[1]); }, 1500);
  var tk = /keys=([A-Za-z,]+)/.exec(location.hash); if (tk) setTimeout(function () { tk[1].split(',').forEach(function (k) { keys[k] = true; }); }, 2300);   // test hook: hold keys down
  if (/tlog/.test(location.hash)) setTimeout(function () { console.log('STATE feet', feet.toFixed(2), 'crouch', crouch.toFixed(2), 'eye', camera.position.y.toFixed(2), 'pos', camera.position.x.toFixed(2), camera.position.z.toFixed(2)); }, 6000);
  var tl = /lit=([0-9.]+)(L?)/.exec(location.hash); if (tl) setTimeout(function () { realLight = true; hour = +tl[1]; if (tl[2]) lampDoors().forEach(function (d) { if (d.key) doorState[d.key] = true; }); applyLight(); toolbarState(); }, 2300);   // test hook: realistic light at an hour, L = lamps on
  if (/nopad/.test(location.hash)) { var np = document.querySelector('.dpad'); if (np) np.style.display = 'none'; }
  if (/tvrem/.test(location.hash)) setTimeout(function () { tvRemote(); }, 4500);
  if (/getrem/.test(location.hash)) setTimeout(function () { world.traverse(function (o) { if (o.userData.remote && !held) grab(o); }); }, 3000);
  var tch = /chan(\d)/.exec(location.hash); if (tch) setTimeout(function () { tvSet(+tch[1]); }, 5200);
  if (/tvmenu/.test(location.hash)) setTimeout(function () { tvMenuSet(true); keys.KeyS = true; setTimeout(function () { keys.KeyS = false; }, 200); }, 5200);
  if (/putd/.test(location.hash)) setTimeout(function () { putDown(); }, 6000);
  if (/full/.test(location.hash)) setTimeout(function () { setFull(true); }, 2600);
  if (/tplus/.test(location.hash)) setTimeout(function () { stepHour(1); stepHour(1); stepHour(1); }, 2800);
  var tmv = /mv=([0-9.]+),(-?[0-9.]+)/.exec(location.hash); if (tmv) setTimeout(function () { var ap = aimPoint(), rs = pickAt(ap[0], ap[1]); console.log('MOVE', rs && rs.item && rs.item.n, moveStart(rs)); if (moving) { for (var ti = 0; ti < 20; ti++) { moving.f += +tmv[1] / 20; moving.ry0 += +tmv[2] / 20; moveStep(); } console.log('MOVED', JSON.stringify(moving.m), 'pushed', moving.pushed.length, 'mass', moving.me.mass); moveEnd(); } }, 3200);
  if (/sitx/.test(location.hash)) setTimeout(function () { stepWalk(0); camera.updateMatrixWorld(true); world.traverse(function (o) { if (o.userData.remote && !held) grab(o); }); sitAt(); }, 4500);
  if (/uselate/.test(location.hash)) setTimeout(function () { stepWalk(0); camera.updateMatrixWorld(true); var ap = aimPoint(); useAt(ap[0], ap[1]); }, 4500);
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
