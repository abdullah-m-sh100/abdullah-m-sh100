// Builds the animated SVGs in ../assets. Run: npm install && npm run build
// Text is converted to outlines because GitHub does not load web fonts inside images.
import fs from "node:fs";
import opentype from "opentype.js";

const C = {
  bg: "#101827", surface: "#1C293B", accent: "#C58C65", soft: "#E2B38E",
  text: "#F5F1EB", muted: "#98A4B5", border: "#344052",
};

const load = (p) => {
  const b = fs.readFileSync(new URL(`./node_modules/@fontsource/${p}.woff`, import.meta.url));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const F = {
  r: load("inter/files/inter-latin-400-normal"),
  m: load("inter/files/inter-latin-500-normal"),
  s: load("inter/files/inter-latin-600-normal"),
  b: load("inter/files/inter-latin-700-normal"),
  mono: load("space-mono/files/space-mono-latin-700-normal"),
};
const width = (s, size, f = "r", ls = 0) => F[f].getAdvanceWidth(s, size, { letterSpacing: ls });
const T = (s, x, y, size, f = "r", fill = C.text, ls = 0, attr = "") =>
  `<path ${attr} fill="${fill}" d="${F[f].getPath(s, x, y, size, { letterSpacing: ls }).toPathData(1)}"/>`;
const wrap = (s, max, size, f = "r") => {
  const lines = [""];
  for (const w of s.split(" ")) {
    const next = (lines.at(-1) + " " + w).trim();
    if (width(next, size, f) > max) lines.push(w); else lines[lines.length - 1] = next;
  }
  return lines;
};

const logoSrc = fs.readFileSync(new URL("./logo.svg", import.meta.url), "utf8");
const logoInner = logoSrc.replace(/^<svg[^>]*>/, "").replace("</svg>", "").replace(/fill="[^"]*"/g, "");
const logo = (x, y, h) => `<g fill="${C.accent}" transform="translate(${x} ${y}) scale(${h / 1047}) translate(-83 -120)">${logoInner}</g>`;

const svg = (name, w, h, title, css, body, m = 0) => {
  const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${w + 2 * m} ${h + 2 * m}" width="${w + 2 * m}" height="${h + 2 * m}" role="img" aria-label="${title.replace(/&/g, "&amp;")}"><style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}.packet{display:none}}</style>${body}</svg>`;
  fs.writeFileSync(new URL(`../assets/${name}.svg`, import.meta.url), out);
  console.log(name.padEnd(18), (out.length / 1024).toFixed(1) + " KB");
};

const frame = (w, h, r = 16) =>
  `<defs><clipPath id="f"><rect width="${w}" height="${h}" rx="${r}"/></clipPath>
  <pattern id="g" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M64 0H0V64" fill="none" stroke="${C.border}" stroke-opacity=".38"/></pattern>
  <radialGradient id="sh"><stop offset=".35" stop-color="#060A12" stop-opacity=".7"/><stop offset="1" stop-color="#060A12" stop-opacity="0"/></radialGradient>
  <radialGradient id="gl"><stop stop-color="${C.accent}" stop-opacity=".2"/><stop offset="1" stop-color="${C.accent}" stop-opacity="0"/></radialGradient></defs>`;
const outline = (w, h, r = 16) => `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${r}" fill="none" stroke="${C.border}"/>`;

/* ---------- 3D helpers ----------
   GitHub runs no JavaScript in images, so depth is precomputed. In an orthographic
   view a rotating flat face is a 2D matrix; thickness is a stack of shifted slices. */
const TILT = 0.5;
const D = { slab: "#111B2A", slabEdge: "#2B394C", copper: "#8A5D40", soft: "#B48460", slate: "#232F40", muted: "#6B7788", key: "#0A101B" };
const mat = (deg) => {
  const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  return `matrix(${[c, s * TILT, -s, c * TILT, 0, 0].map((n) => +n.toFixed(4)).join(",")})`;
};
const rotCss = (mid, amp, dur) => `.rot{animation:rot ${dur}s linear infinite}@keyframes rot{${Array.from({ length: 33 }, (_, i) =>
  `${+(i * 3.125).toFixed(3)}%{transform:${mat(mid + amp * Math.sin((i / 32) * 2 * Math.PI))}}`).join("")}}`;
const rot = (inner, mid = 45) => `<g class="rot" transform="${mat(mid)}">${inner}</g>`;
// Extrude any flat shape from height z0 to z1. `shape(fill, extra)` returns the markup.
const extrude = (shape, z0, z1, top, side, edge = "") => {
  let o = "";
  for (let z = z0; z < z1; z += 2) o += `<g transform="translate(0 ${-z})">${rot(shape(side))}</g>`;
  return o + `<g transform="translate(0 ${-z1})">${rot(shape(top, edge))}</g>`;
};
const rr = (x, y, w, h, r) => (fill, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
// Upright cylinder: it looks the same from every angle, so it never needs rotating.
const disk = (x, y, r, h, top, side, k = TILT, extra = "") =>
  `<path d="M${x - r} ${y - h}v${h}a${r} ${r * k} 0 0 0 ${2 * r} 0v${-h}z" fill="${side}"/><ellipse cx="${x}" cy="${y - h}" rx="${r}" ry="${r * k}" fill="${top}" ${extra}/>`;

/* ---------- hero: a request falling through the three layers of an app and back ---------- */
const LOOP = 7, GAP = 150;
const ringKf = (n, times) => {
  const k = {};
  k[0] = "transform:scale(.15);opacity:0";
  for (const t of times) {
    k[t] = "transform:scale(.15);opacity:0"; k[t + 0.5] = "transform:scale(.15);opacity:1"; k[t + 15] = "transform:scale(1);opacity:0"; k[t + 15.1] = "transform:scale(.15);opacity:0";
  }
  k[100] = "transform:scale(.15);opacity:0";
  return `.r${n}{opacity:0;animation:r${n} ${LOOP}s linear infinite}@keyframes r${n}{${Object.entries(k).sort((a, b) => a[0] - b[0]).map(([p, v]) => `${p}%{${v}}`).join("")}}`;
};
const drop = (n, y0, y1, d0, d1, u0, u1) => `.p${n}{opacity:0;animation:p${n} ${LOOP}s cubic-bezier(.5,0,.5,1) infinite}@keyframes p${n}{0%,${d0}%{transform:translateY(${y0}px);opacity:0}${d0 + 2}%{opacity:1}${d1}%{transform:translateY(${y1}px);opacity:1}${d1 + 0.1}%{transform:translateY(${y1}px);opacity:0}${u0}%{transform:translateY(${y1}px);opacity:0}${u0 + 2}%{opacity:1}${u1}%{transform:translateY(${y0}px);opacity:1}${u1 + 0.1}%,100%{transform:translateY(${y0}px);opacity:0}}`;
const heroCss = `${rotCss(45, 13, 14)}${ringKf(1, [1, 84])}${ringKf(2, [19, 68])}${ringKf(3, [42])}
${drop(1, 14, GAP - 12, 3, 19, 70, 84)}${drop(2, 14, GAP - 54, 26, 42, 54, 68)}
.fl{animation:fl 7s ease-in-out infinite alternate}@keyframes fl{from{transform:translateY(-4px)}to{transform:translateY(5px)}}
.in{animation:in 1.1s cubic-bezier(.16,1,.3,1) backwards}@keyframes in{from{transform:translateY(-90px);opacity:0}}
.led{animation:led 1.6s steps(2,jump-none) infinite}@keyframes led{from{opacity:.25}to{opacity:1}}
.req{animation:req ${LOOP}s linear infinite}.res{opacity:0;animation:res ${LOOP}s linear infinite}
@keyframes req{0%,48%{opacity:1}51%,96%{opacity:0}99%,100%{opacity:1}}
@keyframes res{0%,51%{opacity:0}54%,93%{opacity:1}96%,100%{opacity:0}}
.up{animation:up .8s cubic-bezier(.16,1,.3,1) backwards}@keyframes up{from{transform:translateY(110%)}}
.fade{animation:fade .8s ease-out backwards}@keyframes fade{from{opacity:0}}
.ping{transform-box:fill-box;transform-origin:center;animation:ping 2.4s ease-out infinite}
@keyframes ping{from{transform:scale(1);opacity:.7}to{transform:scale(2.8);opacity:0}}`;
const slab = extrude(rr(-90, -90, 180, 180, 16), -14, 0, C.surface, D.slab, `stroke="${C.border}" stroke-width="1.5"`);
const ring = (n) => rot(`<circle class="r${n}" r="86" fill="${C.accent}" fill-opacity=".14" stroke="${C.soft}" stroke-width="2.500"/>`);
const interfaceTop = rot(`<path d="M-90-60H90" stroke="${C.border}" stroke-width="1.5"/>${[0, 1, 2].map((i) => `<circle cx="${-70 + i * 14}" cy="-75" r="4" fill="${i ? C.border : C.accent}"/>`).join("")}<path d="M-70 26h64M-70 42h84M-70 58h50" stroke="${C.muted}" stroke-opacity=".55" stroke-width="6" stroke-linecap="round"/>`) +
  extrude(rr(-72, -44, 88, 50, 7), 0, 12, C.accent, D.copper) + extrude(rr(30, -44, 44, 50, 7), 0, 8, C.border, D.slate) + extrude(rr(30, 22, 44, 44, 7), 0, 8, C.border, D.slate);
const serverTop = [-68, -20, 28].map((y, i) => extrude(rr(-70, y, 140, 36, 7), 0, 14, C.border, D.slate) +
  `<g transform="translate(0 -14)">${rot(`<path d="M-54 ${y + 18}h${[62, 44, 54][i]}" stroke="${C.muted}" stroke-opacity=".6" stroke-width="5" stroke-linecap="round"/>${[0, 1, 2].map((j) => `<circle class="led" style="animation-delay:${-(i * 0.7 + j * 0.45).toFixed(2)}s" cx="${26 + j * 14}" cy="${y + 18}" r="4.500" fill="${C.accent}"/>`).join("")}`)}</g>`).join("");
const dataTop = [0, 1, 2].map((i) => disk(0, -i * 17, 54, 13, i === 2 ? C.accent : C.soft, D.copper)).join("") + `<ellipse cy="-47" rx="36" ry="18" fill="none" stroke="${C.soft}" stroke-width="2"/>`;
const label = (y, a, b) => `<path d="M124 ${y}h16" stroke="${C.accent}" stroke-width="1.500"/><circle cx="140" cy="${y}" r="3" fill="${C.accent}"/>${T(a, 152, y - 5, 12.5, "mono", C.muted, 0.08)}${T(b, 152, y + 16, 16.5, "s")}`;
const packet = (n) => `<g class="p${n} packet"><circle r="13" fill="${C.soft}" fill-opacity=".25"/><circle r="7" fill="${C.soft}"/></g>`;
const layer = (i, inner) => `<g transform="translate(0 ${i * GAP})"><g class="in" style="animation-delay:${0.15 + (2 - i) * 0.18}s"><g class="fl" style="animation-delay:${-i * 2.3}s">${inner}</g></g></g>`;
const wire = `<path d="M0 0V${GAP}" stroke="${C.accent}" stroke-opacity=".5" stroke-width="1.500" stroke-dasharray="3 6"/>`;
const tower = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">
  <ellipse cy="${2 * GAP + 34}" rx="190" ry="95" fill="url(#sh)"/>
  ${layer(2, slab + ring(3) + dataTop)}<g transform="translate(0 ${GAP})"><path d="M0 0V${GAP - 50}" stroke="${C.accent}" stroke-opacity=".5" stroke-width="1.500" stroke-dasharray="3 6"/>${packet(2)}</g>
  ${layer(1, slab + serverTop + `<g transform="translate(0 -14)">${ring(2)}</g>`)}${wire}${packet(1)}
  ${layer(0, slab + interfaceTop + ring(1))}
  ${label(0, "INTERFACE", "React · Next")}${label(GAP, "SERVER", "Node · Express")}${label(2 * GAP, "DATA", "MongoDB")}</g>`;
const request = (x, y, s) => `<g class="req">${T("GET", x, y, s, "mono", C.accent)}${T("/api/projects", x + s * 2.6, y, s, "mono", C.muted)}</g><g class="res">${T("200", x, y, s, "mono", C.accent)}${T("OK", x + s * 2.6, y, s, "mono", C.text)}</g>`;
const lines = (arr, x, y, size, lh) => arr.map(([s, c], i) => {
  const by = y + i * lh;
  return `<clipPath id="l${i}"><rect x="0" y="${by - size}" width="1200" height="${size * 1.28}"/></clipPath><g clip-path="url(#l${i})">${T(s, x, by, size, "b", c, -0.03, `class="up" style="animation-delay:${0.1 + i * 0.12}s"`)}</g>`;
}).join("");
const badge = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><rect width="${width("Available for new projects", 17, "m") + 52}" height="38" rx="19" fill="${C.surface}" stroke="${C.border}"/>
  <circle class="ping" cx="21" cy="19" r="5" fill="${C.accent}"/><circle cx="21" cy="19" r="5" fill="${C.accent}"/>${T("Available for new projects", 36, 25, 17, "m", C.soft)}</g>`;
const heroTitle = "Abdullah Abu Shamla, full-stack MERN developer. Websites and web applications built for your business.";
const head = [["Websites and", C.text], ["web applications", C.text], ["built for your business.", C.accent]];

svg("hero", 1200, 580, heroTitle, heroCss, `${frame(1200, 580)}<g clip-path="url(#f)"><rect width="1200" height="580" fill="${C.bg}"/><rect width="1200" height="580" fill="url(#g)"/><ellipse cx="885" cy="270" rx="420" ry="330" fill="url(#gl)"/>
${logo(56, 52, 38)}${T("Abdullah Abu Shamla", 108, 81, 27, "s", C.text, -0.01)}
${badge(56, 158, 1)}${lines(head, 54, 278, 62, 74)}
<g class="fade" style="animation-delay:.55s">${T("Full-stack developer, MERN stack.", 56, 486, 23, "r", C.muted)}${T("Based in Palestine, working with clients worldwide.", 56, 520, 23, "r", C.muted)}</g>
${tower(885, 112, 1)}${request(1037, 520, 13)}</g>${outline(1200, 580)}`);

svg("hero-mobile", 400, 760, heroTitle, heroCss, `${frame(400, 760)}<g clip-path="url(#f)"><rect width="400" height="760" fill="${C.bg}"/><rect width="400" height="760" fill="url(#g)"/><ellipse cx="150" cy="520" rx="260" ry="280" fill="url(#gl)"/>
${logo(26, 28, 26)}${T("Abdullah Abu Shamla", 62, 48, 19, "s", C.text, -0.01)}
${badge(26, 78, 0.82)}${lines(head, 25, 158, 31, 38)}
<g class="fade" style="animation-delay:.55s">${T("Full-stack developer, MERN stack.", 26, 268, 15, "r", C.muted)}${T("Based in Palestine, working worldwide.", 26, 291, 15, "r", C.muted)}</g>
${tower(136, 394, 0.86)}${request(228, 734, 13)}</g>${outline(400, 760)}`);

/* ---------- stack: chips are keys that press down one after another ---------- */
const groups = [
  ["Front-end", ["React.js", "Next.js", "TypeScript", "JavaScript", "Tailwind CSS", "HTML", "CSS"]],
  ["Back-end", ["Node.js", "Express.js", "REST APIs", "API integration", "Laravel integration"]],
  ["Database", ["MongoDB", "Data modeling", "CRUD operations"]],
  ["Workflow", ["Git", "GitHub", "Performance", "Accessibility", "Technical SEO", "Testing"]],
];
const icons = [
  `<path d="M3 5h18v14H3zM3 9.500h18M6.500 7.300h.01M9 7.300h.01"/>`,
  `<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14"/>`,
  `<path d="M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0zM4 6c0 4 16 4 16 0M4 12c0 4 16 4 16 0"/>`,
  `<path d="M6 8v8M6 8a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM6 21a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM18 8a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM18 8c0 5-12 3-12 8"/>`,
];
const stack = (name, W, cols, k) => {
  const gap = 20 * k, pad = 28 * k, cw = (W - gap * (cols - 1)) / cols, fs1 = 20 * k, ch = 44 * k, dz = 7 * k;
  let idx = 0;
  const cards = groups.map(([title, chips], gi) => {
    let x = pad, y = 86 * k, body = "";
    for (const c of chips) {
      const w = width(c, fs1, "m") + 34 * k;
      if (x + w > cw - pad) { x = pad; y += ch + dz + 13 * k; }
      const r = `x="${x.toFixed(1)}" width="${w.toFixed(1)}" rx="${9 * k}"`, d = `style="animation-delay:${(idx++ * 0.4).toFixed(2)}s"`;
      body += `<rect ${r} y="${y + dz}" height="${ch}" fill="${D.key}"/><rect class="hi" ${d} ${r} y="${y + dz}" height="${ch}" fill="${D.copper}"/>
        <g class="key" ${d}><rect ${r} y="${y}" height="${ch}" fill="${D.slabEdge}" stroke="${C.border}"/><rect class="hi" ${d} ${r} y="${y}" height="${ch}" fill="${D.copper}" stroke="${C.accent}"/>${T(c, x + 17 * k, y + 29 * k, fs1, "m")}</g>`;
      x += w + 11 * k;
    }
    const icon = `<g transform="translate(${pad} ${28 * k}) scale(${1.25 * k})" fill="none" stroke="${C.accent}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icons[gi]}</g>`;
    return { h: y + ch + dz + pad, body: icon + T(title, pad + 44 * k, 51 * k, 24 * k, "s") + body };
  });
  let Y = 0, out = "";
  for (let i = 0; i < cards.length; i += cols) {
    const row = cards.slice(i, i + cols), h = Math.max(...row.map((c) => c.h));
    row.forEach((c, j) => { out += `<g transform="translate(${j * (cw + gap)} ${Y})"><rect x=".5" y=".5" width="${cw - 1}" height="${h - 1}" rx="12" fill="${C.surface}" stroke="${C.border}"/>${c.body}</g>`; });
    Y += h + gap;
  }
  const total = (idx * 0.4).toFixed(2);
  svg(name, W, Math.ceil(Y - gap), "Tech stack. " + groups.map(([t, c]) => `${t}: ${c.join(", ")}`).join(". "),
    `.hi{opacity:0;animation:hi ${total}s ease-out infinite}@keyframes hi{0%{opacity:0}1.500%,4%{opacity:1}11%,100%{opacity:0}}.key{animation:key ${total}s ease-out infinite}@keyframes key{0%{transform:none}1.500%,3%{transform:translateY(${(dz * 0.75).toFixed(1)}px)}7%,100%{transform:none}}`, out);
};
stack("stack", 1200, 2, 1);
stack("stack-mobile", 400, 1, 0.74);

/* ---------- project cards: a small 3D scene of what each product does (400 x 170) ---------- */
// Items arrive one after another, hold, then leave together.
const arrive = (n, from, step, dur) => Array.from({ length: n }, (_, i) => `.a${i}{animation:a${i} ${dur}s cubic-bezier(.3,0,.3,1) infinite}@keyframes a${i}{0%,${+(i * step).toFixed(1)}%{transform:translateY(${from}px);opacity:0}${+(i * step + 9).toFixed(1)}%,93%{transform:none;opacity:1}100%{transform:none;opacity:0}}`).join("");

const voice = (() => { // sound rippling out through a field of columns
  const N = 7, a = 12.5, p = 14.8, cells = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) cells.push([i - 3, j - 3]);
  return cells.sort((m, n) => m[0] + m[1] - n[0] - n[1]).map(([i, j]) => {
    const dist = Math.hypot(i, j), near = dist < 1.2, mid = dist < 2.6;
    const [top, l, r] = near ? [C.soft, C.accent, D.copper] : mid ? [C.accent, D.copper, "#6B4833"] : [C.border, D.slabEdge, D.slate];
    const h = Math.max(8, 46 - dist * 9);
    return `<g transform="translate(${(200 + (i - j) * p).toFixed(1)} ${(102 + ((i + j) * p) / 2).toFixed(1)})" clip-path="url(#k)"><g class="c" style="--h:${(h * 0.75).toFixed(1)}px;animation-delay:${(dist * 0.28 - 3).toFixed(2)}s"><g transform="translate(0 ${-h.toFixed(1)})"><path d="M${-a} 0L0 ${a / 2}V80H${-a}z" fill="${l}"/><path d="M${a} 0L0 ${a / 2}V80H${a}z" fill="${r}"/><path d="M0 ${-a / 2}L${a} 0 0 ${a / 2} ${-a} 0z" fill="${top}"/></g></g></g>`;
  }).join("");
})();
const coins = (() => {
  let n = 0;
  return [2, 3, 5, 7].map((c, s) => Array.from({ length: c }, (_, i) => `<g class="a${n++}">${disk(101 + s * 66, 142 - i * 11, 27, 8, i === c - 1 && s === 3 ? C.soft : C.accent, D.copper, 0.42, `stroke="${C.soft}" stroke-opacity=".7"`)}</g>`).join("")).join("");
})();
const burger = [
  disk(200, 138, 62, 13, C.soft, D.copper, 0.3),
  disk(200, 121, 65, 11, D.slate, "#18212F", 0.3),
  `<path d="M200 92L268 111 200 132 132 111z" fill="${C.soft}"/><path d="M132 111L200 132 268 111v4l-68 21-68-21z" fill="${D.soft}"/>`,
  `<path d="M134 102c0-24 132-24 132 0q-7 12-15 5-8 13-17 6-8 11-17 4-8 10-17 1-8 10-17-1-9 7-17-4-9 7-17-6-8 7-15-5z" fill="${C.muted}"/>`,
  `<path d="M137 90c0-66 126-66 126 0 0 25-126 25-126 0z" fill="${C.accent}"/><path d="M137 90c0 25 126 25 126 0-8 17-118 17-126 0z" fill="${D.copper}"/><path d="M170 62l7-3M193 52h8M220 58l7 3M184 73h8M209 72h8M236 76l6 3" stroke="${C.text}" stroke-width="3.500" stroke-linecap="round"/>`,
].map((s, i) => `<g class="b${i}">${s}</g>`).join("");
const cup = disk(200, 146, 78, 5, C.border, D.slate, 0.3) + `<ellipse cx="200" cy="141" rx="50" ry="14" fill="${D.slate}"/>
  <path d="M243 88c38-8 36 36-8 34" fill="none" stroke="${D.copper}" stroke-width="9" stroke-linecap="round"/>
  <path d="M150 74c0 34 14 66 28 70q22 6 44 0c14-4 28-36 28-70z" fill="${C.accent}"/><path d="M212 90h38c-3 26-15 50-28 54q-10 3-22 3c10-14 12-34 12-57z" fill="${D.copper}" fill-opacity=".45"/>
  <ellipse cx="200" cy="74" rx="50" ry="17" fill="${C.soft}"/><ellipse cx="200" cy="75" rx="43" ry="13.500" fill="#3A2A22"/>
  <g transform="translate(200 75) scale(1 .31)"><g class="sw"><path d="M-30 0a30 30 0 0 1 30-30M30 0a30 30 0 0 1-30 30M-15 0a15 15 0 0 0 15 15M15 0a15 15 0 0 0-15-15" fill="none" stroke="${C.soft}" stroke-width="6" stroke-linecap="round"/></g></g>` +
  [180, 200, 220].map((x, i) => `<path class="st" style="animation-delay:${-i * 1.2}s" pathLength="1" d="M${x} ${60 - (i % 2) * 4}c-11-13 11-20 0-36" fill="none" stroke="${C.text}" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>`).join("");
const lessons = [2, 1, 0].map((i) => `<g transform="translate(200 ${56 + i * 35})"><g class="fl" style="animation-delay:${-i * 1.6}s">${extrude(rr(-62, -44, 124, 88, 10), -8, 0, i ? C.surface : D.slabEdge, D.slate, `stroke="${C.border}" stroke-width="1.500"`)}${i ? "" :
  extrude(rr(-46, -30, 42, 42, 21), 0, 8, C.accent, D.copper) + `<g transform="translate(0 -8)">${rot(`<path transform="translate(-25 -9) rotate(-45)" d="M-6-10L11 0-6 10z" fill="${C.bg}"/>`)}</g>`}${rot(`${i ? "" : `<path d="M10-20h36M10-4h24" stroke="${C.muted}" stroke-width="5" stroke-linecap="round"/>`}<path d="M-44 28h88" stroke="${C.border}" stroke-width="7" stroke-linecap="round"/><path class="pr" style="animation-delay:${i * 0.4}s" pathLength="1" d="M-44 28h${88 - i * 24}" stroke="${C.accent}" stroke-width="7" stroke-linecap="round"/>`)}</g></g>`).join("");
const tables = [84, 200, 316].map((x, t) => {
  const stool = (dx, dy, n) => `<g class="h" style="animation-delay:${(t * 0.7 + n * 0.18).toFixed(2)}s">${disk(x + dx, 92 + dy, 11, 15, C.border, D.slate)}<ellipse class="lit" style="animation-delay:${(t * 0.7 + n * 0.18).toFixed(2)}s" cx="${x + dx}" cy="${77 + dy}" rx="11" ry="5.500" fill="${C.accent}"/></g>`;
  return stool(-34, -17, 0) + stool(34, -17, 1) + disk(x, 108, 14, 4, D.slate, D.slab) + disk(x, 106, 4, 30, C.muted, D.muted) + disk(x, 80, 35, 6, D.slabEdge, D.slab, 0.5, `stroke="${C.muted}" stroke-opacity=".6"`) +
    `<ellipse cx="${x}" cy="73" rx="17" ry="8.500" fill="${C.text}"/><ellipse cx="${x}" cy="73" rx="10" ry="5" fill="${C.soft}"/>` + stool(-34, 27, 2) + stool(34, 27, 3);
}).join("");

const pole = (() => { // barber's pole: stripes slide up inside a lit cylinder
  const stripes = Array.from({ length: 8 }, (_, i) => `<path d="M166 ${8 + i * 30}q34 26 68-10v14q-34 36-68 10z" fill="${i % 2 ? C.accent : D.muted}"/>`).join("");
  return `<ellipse cx="200" cy="150" rx="74" ry="15" fill="#060A12" fill-opacity=".55"/>` + disk(200, 148, 44, 8, C.border, D.slate, 0.3) + disk(200, 138, 37, 10, C.accent, D.copper, 0.3) +
    `<clipPath id="pc"><path d="M172 46h56v80a28 8 0 0 1-56 0z"/></clipPath><g clip-path="url(#pc)"><path d="M172 40h56v100h-56z" fill="${C.text}"/><g class="po">${stripes}</g><path d="M172 40h10v100h-10zM218 40h10v100h-10z" fill="${C.bg}" fill-opacity=".35"/><path d="M188 40h7v100h-7z" fill="#fff" fill-opacity=".3"/></g>` +
    disk(200, 48, 37, 10, C.accent, D.copper, 0.3) + `<circle class="gb" cx="200" cy="25" r="15" fill="${C.soft}"/><circle cx="195" cy="20" r="4" fill="${C.text}" fill-opacity=".6"/>`;
})();

const projects = [
  ["barberflow", "BarberFlow", "Full-stack barbershop booking with live slots and an admin dashboard.", "Next.js · Express · MongoDB",
    `.po{animation:po 3.200s linear infinite}@keyframes po{to{transform:translateY(-60px)}}.gb{animation:gb 3.200s ease-in-out infinite alternate}@keyframes gb{from{opacity:.7}to{opacity:1}}`, pole],
  ["nervu-ai", "Nervu.AI", "Voice-based job interview practice with structured AI feedback.", "React · Laravel",
    `.c{animation:c 1.500s ease-in-out infinite alternate}@keyframes c{from{transform:translateY(var(--h))}to{transform:none}}`,
    `<clipPath id="k"><path d="M-12.500-120V0L0 6.300 12.500 0V-120z"/></clipPath>${voice}`],
  ["smartspend", "SmartSpend", "Bilingual dashboard for tracking income, expenses and balances.", "React · Vite", arrive(17, -56, 3.2, 8), coins],
  ["nesto-burgers", "Nesto Burgers", "Bilingual restaurant site with a menu, cart and WhatsApp ordering.", "React",
    [0, 1, 2, 3, 4].map((i) => `.b${i}{animation:b${i} 5s cubic-bezier(.65,0,.35,1) infinite}@keyframes b${i}{0%,18%,100%{transform:none}48%,70%{transform:translateY(${[8, 3, -3, -9, -20][i]}px)}}`).join(""), burger],
  ["koppee-coffee", "Koppee Coffee", "Coffeehouse website with a digital menu and table reservations.", "React · Vite",
    `.sw{animation:sw 7s linear infinite}@keyframes sw{to{transform:rotate(360deg)}}.st{stroke-dasharray:.4 1;animation:st 3.600s linear infinite}@keyframes st{from{stroke-dashoffset:.4}to{stroke-dashoffset:-1}}`, cup],
  ["shifra", "Shifra", "Online training center with course search, filtering and enrollment.", "React · Vite",
    `${rotCss(45, 16, 11)}.fl{animation:fl 3s ease-in-out infinite alternate}@keyframes fl{from{transform:translateY(-3px)}to{transform:translateY(3px)}}.pr{stroke-dasharray:1 2;animation:pr 6s cubic-bezier(.65,0,.35,1) infinite}@keyframes pr{0%{stroke-dashoffset:.95}45%,90%{stroke-dashoffset:0}100%{stroke-dashoffset:.95}}`, lessons],
  ["simple-table", "Simple Table", "Responsive single-page website for a restaurant in Denver.", "React · Vite",
    `.h{animation:h 6s ease-in-out infinite}@keyframes h{0%,4%{transform:none}9%{transform:translateY(-7px)}14%,100%{transform:none}}.lit{animation:lit 6s ease-in-out infinite}@keyframes lit{0%,5%{opacity:0}11%,82%{opacity:1}92%,100%{opacity:0}}`, tables],
];
for (const [id, title, desc, tech, css, scene] of projects) {
  const d = wrap(desc, 344, 15).map((l, i) => T(l, 28, 234 + i * 22, 15, "r", C.muted)).join("");
  svg(`project-${id}`, 400, 312, `${title}: ${desc}`, css,
    `<defs><clipPath id="f"><rect width="400" height="312" rx="12"/></clipPath><radialGradient id="gl"><stop stop-color="${C.accent}" stop-opacity=".16"/><stop offset="1" stop-color="${C.accent}" stop-opacity="0"/></radialGradient></defs><g clip-path="url(#f)"><rect width="400" height="312" fill="${C.surface}"/><rect width="400" height="172" fill="${C.bg}"/><ellipse cx="200" cy="110" rx="190" ry="90" fill="url(#gl)"/><rect y="172" width="400" height="140" fill="${C.surface}"/>${scene}<path d="M0 172h400" stroke="${C.border}"/></g>
    ${T(title, 28, 208, 20, "s")}${d}${T(tech, 28, 288, 13, "m", C.accent)}
    <path d="M356 288l12-12M359 276h9v9" fill="none" stroke="${C.muted}" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/>${outline(400, 312, 12)}`, 4);
}

/* ---------- buttons ---------- */
for (const [id, label, primary] of [["portfolio", "View my portfolio", 1], ["linkedin", "LinkedIn"], ["email", "Email me"], ["x", "X"]]) {
  const w = Math.round(width(label, 16, "s") + 48);
  svg(`button-${id}`, w, 44, label, primary ? `.sh{animation:sh 5s ease-in-out infinite}@keyframes sh{0%,60%{transform:translateX(-80px)}100%{transform:translateX(${w + 80}px)}}` : "",
    `<clipPath id="c"><rect width="${w}" height="44" rx="8"/></clipPath><rect x=".5" y=".5" width="${w - 1}" height="43" rx="8" fill="${primary ? C.accent : C.surface}" stroke="${primary ? C.accent : C.border}"/>${primary ? `<g clip-path="url(#c)"><path class="sh" d="M-40 44L-10 0H20L-10 44z" fill="${C.soft}" fill-opacity=".7"/></g>` : ""}${T(label, 24, 28, 16, "s", primary ? C.bg : C.text)}`, 3);
}
