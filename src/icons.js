// Hand-drawn vector icons (no emoji). Drawn into canvases for 3D labels and as data-URLs for the HTML HUD.
const TAU = Math.PI * 2;

function outline(g, w = 0.09, color = '#1c2a20') { g.lineWidth = w; g.strokeStyle = color; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
function grad(g, c1, c2, y0 = -1, y1 = 1) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, c1); gr.addColorStop(1, c2); return gr; }
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }
function shine(g, x, y, rx, ry, a = 0.45) { g.save(); g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.ellipse(x, y, rx, ry, -0.5, 0, TAU); g.fill(); g.restore(); }

const ICONS = {
  coin(g) {
    circle(g, 0, 0, 0.9); g.fillStyle = grad(g, '#ffe27a', '#e09a12'); g.fill(); outline(g, 0.1, '#8a5a00');
    circle(g, 0, 0, 0.64); g.lineWidth = 0.08; g.strokeStyle = 'rgba(138,90,0,0.55)'; g.stroke();
    g.fillStyle = '#b87400'; g.beginPath(); g.moveTo(0, -0.42); g.lineTo(0.3, 0); g.lineTo(0, 0.42); g.lineTo(-0.3, 0); g.closePath(); g.fill();
    shine(g, -0.35, -0.4, 0.28, 0.14);
  },
  goal(g) {
    const cols = ['#e5243b', '#ffffff', '#e5243b', '#ffffff'];
    [0.9, 0.68, 0.46, 0.24].forEach((r, i) => { circle(g, 0, 0, r); g.fillStyle = cols[i]; g.fill(); });
    circle(g, 0, 0, 0.9); outline(g, 0.1);
    g.save(); g.rotate(-0.7);
    g.fillStyle = '#ffd23f'; g.fillRect(-0.05, -1.05, 0.1, 1.0);
    g.beginPath(); g.moveTo(0, -1.1); g.lineTo(-0.18, -0.85); g.lineTo(0.18, -0.85); g.closePath(); g.fill(); outline(g, 0.06);
    g.restore();
    circle(g, 0, 0, 0.1); g.fillStyle = '#1c2a20'; g.fill();
  },
  bag(g) {
    g.beginPath(); g.moveTo(-0.25, -0.6); g.quadraticCurveTo(0, -1.05, 0.25, -0.6); g.lineWidth = 0.16; g.strokeStyle = '#6b3d1f'; g.stroke();
    g.beginPath(); g.moveTo(-0.7, -0.45); g.quadraticCurveTo(-0.8, 0.9, -0.55, 0.9); g.lineTo(0.55, 0.9); g.quadraticCurveTo(0.8, 0.9, 0.7, -0.45); g.quadraticCurveTo(0, -0.75, -0.7, -0.45); g.closePath();
    g.fillStyle = grad(g, '#f2a65a', '#c9652a'); g.fill(); outline(g);
    g.beginPath(); g.roundRect(-0.42, 0.05, 0.84, 0.55, 0.12); g.fillStyle = '#e07b39'; g.fill(); outline(g, 0.07);
    g.fillStyle = '#ffd23f'; g.fillRect(-0.08, 0.02, 0.16, 0.18);
    shine(g, -0.38, -0.3, 0.16, 0.09);
  },
  leaf(g) {
    g.beginPath(); g.moveTo(-0.75, 0.8); g.bezierCurveTo(-0.9, -0.3, 0, -0.95, 0.85, -0.85); g.bezierCurveTo(0.9, 0.1, 0.2, 0.85, -0.75, 0.8); g.closePath();
    g.fillStyle = grad(g, '#8fe05a', '#2f9e44'); g.fill(); outline(g);
    g.beginPath(); g.moveTo(-0.75, 0.8); g.quadraticCurveTo(0, 0, 0.7, -0.7); g.lineWidth = 0.08; g.strokeStyle = '#1f6e2e'; g.stroke();
    for (const t of [0.3, 0.55]) { g.beginPath(); g.moveTo(-0.75 + t * 1.45, 0.8 - t * 1.5); g.lineTo(-0.75 + t * 1.45 + 0.25, 0.8 - t * 1.5 + 0.18); g.stroke(); }
    shine(g, -0.1, -0.35, 0.22, 0.1, 0.35);
  },
  recycle(g) {
    for (let k = 0; k < 3; k++) {
      g.save(); g.rotate((k * TAU) / 3);
      g.beginPath(); g.moveTo(-0.32, -0.62); g.lineTo(0.22, -0.62); g.lineTo(0.48, -0.2); g.lineTo(0.62, -0.28); g.lineTo(0.5, 0.12); g.lineTo(0.1, 0.0); g.lineTo(0.26, -0.08); g.lineTo(0.1, -0.36); g.lineTo(-0.18, -0.36); g.closePath();
      g.fillStyle = grad(g, '#5fb6ff', '#1f6fd1'); g.fill(); outline(g, 0.07);
      g.restore();
    }
  },
  hazard(g) {
    g.beginPath(); g.moveTo(0, -0.95); g.lineTo(0.95, 0.75); g.lineTo(-0.95, 0.75); g.closePath();
    g.fillStyle = grad(g, '#ff7a5c', '#d63a2f'); g.fill(); outline(g, 0.1);
    g.fillStyle = '#fff4e0';
    g.beginPath(); g.roundRect(-0.09, -0.45, 0.18, 0.62, 0.08); g.fill();
    circle(g, 0, 0.44, 0.1); g.fill();
  },
  plug(g) {
    g.fillStyle = '#d9dde2';
    g.fillRect(-0.32, -0.95, 0.14, 0.38); g.fillRect(0.18, -0.95, 0.14, 0.38);
    g.beginPath(); g.roundRect(-0.55, -0.62, 1.1, 0.75, 0.18); g.fillStyle = grad(g, '#ffd84a', '#e0a100'); g.fill(); outline(g);
    g.beginPath(); g.moveTo(0, 0.13); g.quadraticCurveTo(0, 0.6, 0.45, 0.65); g.quadraticCurveTo(0.85, 0.7, 0.8, 0.95); g.lineWidth = 0.16; g.strokeStyle = '#3b3b3b'; g.stroke();
    g.fillStyle = '#7a5600'; g.beginPath(); g.moveTo(0.06, -0.48); g.lineTo(-0.14, -0.18); g.lineTo(0.02, -0.18); g.lineTo(-0.06, 0.02); g.lineTo(0.16, -0.3); g.lineTo(0.0, -0.3); g.closePath(); g.fill();
  },
  timer(g) {
    g.fillStyle = '#5b6b78'; g.fillRect(-0.15, -1.0, 0.3, 0.16);
    circle(g, 0, 0.1, 0.82); g.fillStyle = grad(g, '#ffffff', '#dbe7ee'); g.fill(); outline(g, 0.12);
    g.beginPath(); g.moveTo(0, 0.1); g.lineTo(0, -0.45); g.moveTo(0, 0.1); g.lineTo(0.35, 0.3); g.lineWidth = 0.12; g.strokeStyle = '#e0453a'; g.stroke();
  },
  flame(g) {
    g.beginPath(); g.moveTo(0, -1); g.bezierCurveTo(0.5, -0.5, 0.85, -0.1, 0.7, 0.4); g.bezierCurveTo(0.6, 0.85, 0.2, 0.98, 0, 0.98); g.bezierCurveTo(-0.5, 0.98, -0.8, 0.6, -0.72, 0.2); g.bezierCurveTo(-0.65, -0.2, -0.3, -0.3, -0.25, -0.65); g.bezierCurveTo(-0.05, -0.45, 0.05, -0.6, 0, -1); g.closePath();
    g.fillStyle = grad(g, '#ffd23f', '#ff5a1f'); g.fill(); outline(g);
    g.beginPath(); g.moveTo(0, -0.1); g.bezierCurveTo(0.35, 0.2, 0.35, 0.75, 0, 0.78); g.bezierCurveTo(-0.35, 0.75, -0.3, 0.3, 0, -0.1); g.fillStyle = '#fff2a8'; g.fill();
  },
  star(g) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 0.95, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = grad(g, '#ffe680', '#f2a900'); g.fill(); outline(g);
    shine(g, -0.2, -0.3, 0.18, 0.1);
  },
  starEmpty(g) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 0.95, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fill(); outline(g, 0.08, 'rgba(255,255,255,0.5)');
  },
  trophy(g) {
    g.beginPath(); g.moveTo(-0.62, -0.85); g.lineTo(0.62, -0.85); g.quadraticCurveTo(0.6, 0.15, 0, 0.3); g.quadraticCurveTo(-0.6, 0.15, -0.62, -0.85); g.closePath();
    g.fillStyle = grad(g, '#ffe680', '#e09a12'); g.fill(); outline(g);
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.62, -0.5, 0.26, s > 0 ? -1.6 : 1.6 - Math.PI, s > 0 ? 1.4 : Math.PI + 1.7, s < 0); g.lineWidth = 0.13; g.strokeStyle = '#e09a12'; g.stroke(); }
    g.fillStyle = '#c98500'; g.fillRect(-0.1, 0.28, 0.2, 0.3);
    g.beginPath(); g.roundRect(-0.45, 0.55, 0.9, 0.35, 0.08); g.fillStyle = '#8a5a3a'; g.fill(); outline(g, 0.07);
    shine(g, -0.28, -0.5, 0.12, 0.22);
  },
  check(g) {
    circle(g, 0, 0, 0.92); g.fillStyle = grad(g, '#6ee07a', '#2f9e44'); g.fill(); outline(g);
    g.beginPath(); g.moveTo(-0.45, 0.02); g.lineTo(-0.12, 0.35); g.lineTo(0.48, -0.32); g.lineWidth = 0.2; g.strokeStyle = '#ffffff'; g.stroke();
  },
  cross(g) {
    circle(g, 0, 0, 0.92); g.fillStyle = grad(g, '#ff7a6b', '#d63a2f'); g.fill(); outline(g);
    g.beginPath(); g.moveTo(-0.35, -0.35); g.lineTo(0.35, 0.35); g.moveTo(0.35, -0.35); g.lineTo(-0.35, 0.35); g.lineWidth = 0.2; g.strokeStyle = '#ffffff'; g.stroke();
  },
  tree(g) {
    g.fillStyle = '#7a4a2a'; g.fillRect(-0.12, 0.2, 0.24, 0.75);
    for (const [x, y, r] of [[0, -0.35, 0.55], [-0.42, 0.05, 0.42], [0.42, 0.05, 0.42]]) { circle(g, x, y, r); g.fillStyle = grad(g, '#8fe05a', '#3f9e2c', y - r, y + r); g.fill(); outline(g, 0.07); }
    shine(g, -0.15, -0.6, 0.16, 0.09, 0.4);
  },
  drop(g) {
    g.beginPath(); g.moveTo(0, -0.95); g.bezierCurveTo(0.45, -0.35, 0.75, 0.05, 0.72, 0.35); g.arc(0, 0.35, 0.72, 0, Math.PI); g.bezierCurveTo(-0.75, 0.05, -0.45, -0.35, 0, -0.95); g.closePath();
    g.fillStyle = grad(g, '#7fe3ff', '#1f8fd1'); g.fill(); outline(g);
    shine(g, -0.28, 0.2, 0.12, 0.22, 0.6);
  },
  bolt(g) {
    g.beginPath(); g.moveTo(0.2, -1); g.lineTo(-0.55, 0.12); g.lineTo(-0.05, 0.12); g.lineTo(-0.25, 1); g.lineTo(0.6, -0.2); g.lineTo(0.08, -0.2); g.closePath();
    g.fillStyle = grad(g, '#fff07a', '#f2a900'); g.fill(); outline(g);
  },
  sound(g) {
    g.beginPath(); g.moveTo(-0.85, -0.3); g.lineTo(-0.45, -0.3); g.lineTo(0, -0.75); g.lineTo(0, 0.75); g.lineTo(-0.45, 0.3); g.lineTo(-0.85, 0.3); g.closePath();
    g.fillStyle = '#ffffff'; g.fill(); outline(g, 0.08);
    for (const r of [0.35, 0.65]) { g.beginPath(); g.arc(0.05, 0, r, -0.8, 0.8); g.lineWidth = 0.12; g.strokeStyle = '#ffffff'; g.stroke(); }
  },
  hand(g) {
    g.beginPath(); g.roundRect(-0.55, -0.2, 1.05, 1.05, 0.35); g.fillStyle = grad(g, '#ffd9b3', '#e8a878'); g.fill(); outline(g, 0.08);
    for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(-0.52 + i * 0.27, -0.85 + Math.abs(i - 1.5) * 0.12, 0.22, 0.8, 0.11); g.fillStyle = '#f2c49a'; g.fill(); outline(g, 0.06); }
  },
  pin(g) {
    g.beginPath(); g.moveTo(0, 0.98); g.bezierCurveTo(-0.3, 0.45, -0.72, 0.1, -0.72, -0.25); g.arc(0, -0.25, 0.72, Math.PI, 0); g.bezierCurveTo(0.72, 0.1, 0.3, 0.45, 0, 0.98); g.closePath();
    g.fillStyle = grad(g, '#ff7a6b', '#d63a2f'); g.fill(); outline(g);
    circle(g, 0, -0.25, 0.28); g.fillStyle = '#ffffff'; g.fill();
  },
  apple(g) {
    g.beginPath(); g.moveTo(0, -0.45); g.bezierCurveTo(0.55, -0.85, 1.05, -0.2, 0.75, 0.4); g.bezierCurveTo(0.55, 0.9, 0.2, 0.95, 0, 0.8); g.bezierCurveTo(-0.2, 0.95, -0.55, 0.9, -0.75, 0.4); g.bezierCurveTo(-1.05, -0.2, -0.55, -0.85, 0, -0.45); g.closePath();
    g.fillStyle = grad(g, '#ff6b5e', '#c41f2b'); g.fill(); outline(g);
    g.beginPath(); g.moveTo(0, -0.45); g.lineTo(0.05, -0.85); g.lineWidth = 0.1; g.strokeStyle = '#5a3d1e'; g.stroke();
    g.beginPath(); g.ellipse(0.28, -0.78, 0.22, 0.1, -0.4, 0, TAU); g.fillStyle = '#4caf50'; g.fill();
    shine(g, -0.38, -0.15, 0.14, 0.24);
  },
  boat(g) {
    g.beginPath(); g.moveTo(-0.95, 0.15); g.lineTo(0.95, 0.15); g.lineTo(0.6, 0.65); g.lineTo(-0.6, 0.65); g.closePath(); g.fillStyle = grad(g, '#c98a4b', '#7a4a2a', 0.15, 0.65); g.fill(); outline(g);
    g.fillStyle = '#5b3a22'; g.fillRect(-0.04, -0.9, 0.08, 1.05);
    g.beginPath(); g.moveTo(0.08, -0.85); g.lineTo(0.75, 0.05); g.lineTo(0.08, 0.05); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); outline(g, 0.06);
    g.beginPath(); g.moveTo(-0.95, 0.85); g.quadraticCurveTo(-0.5, 0.7, 0, 0.85); g.quadraticCurveTo(0.5, 1.0, 0.95, 0.85); g.lineWidth = 0.08; g.strokeStyle = '#4fc3f7'; g.stroke();
  },
  house(g) {
    g.beginPath(); g.moveTo(-1, -0.15); g.quadraticCurveTo(-0.5, -0.3, 0, -0.95); g.quadraticCurveTo(0.5, -0.3, 1, -0.15); g.closePath(); g.fillStyle = grad(g, '#3aa6a0', '#1f6e6a'); g.fill(); outline(g);
    g.beginPath(); g.rect(-0.65, -0.15, 1.3, 1.0); g.fillStyle = '#fff4e0'; g.fill(); outline(g, 0.07);
    g.fillStyle = '#c0392b'; g.fillRect(-0.62, -0.15, 0.14, 1.0); g.fillRect(0.48, -0.15, 0.14, 1.0);
    g.beginPath(); g.roundRect(-0.2, 0.3, 0.4, 0.55, [0.2, 0.2, 0, 0]); g.fillStyle = '#7a2a1a'; g.fill();
  },
  wind(g) {
    g.lineWidth = 0.14; g.strokeStyle = '#ffffff'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-0.9, -0.35); g.lineTo(0.35, -0.35); g.arc(0.35, -0.6, 0.25, Math.PI / 2, -Math.PI * 0.9, true); g.stroke();
    g.beginPath(); g.moveTo(-0.9, 0.05); g.lineTo(0.6, 0.05); g.stroke();
    g.beginPath(); g.moveTo(-0.9, 0.42); g.lineTo(0.2, 0.42); g.arc(0.2, 0.67, 0.25, -Math.PI / 2, Math.PI * 0.9); g.stroke();
  },
  sprout(g) {
    g.beginPath(); g.ellipse(0, 0.72, 0.8, 0.22, 0, 0, TAU); g.fillStyle = '#7a4a2a'; g.fill(); outline(g, 0.07);
    g.beginPath(); g.moveTo(0, 0.6); g.lineTo(0, -0.1); g.lineWidth = 0.12; g.strokeStyle = '#3f9e2c'; g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.35, -0.3, 0.38, 0.2, s * -0.5, 0, TAU); g.fillStyle = grad(g, '#8fe05a', '#3f9e2c'); g.fill(); outline(g, 0.07); }
  },
  sparkle(g) {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 0.22 : 0.95, a = (i * Math.PI) / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = grad(g, '#ffffff', '#ffe27a'); g.fill(); outline(g, 0.07, '#b88a00');
  },
  arrow(g) {
    g.beginPath(); g.moveTo(-0.8, -0.25); g.lineTo(0.15, -0.25); g.lineTo(0.15, -0.65); g.lineTo(0.9, 0); g.lineTo(0.15, 0.65); g.lineTo(0.15, 0.25); g.lineTo(-0.8, 0.25); g.closePath();
    g.fillStyle = grad(g, '#ffe27a', '#f2a900'); g.fill(); outline(g);
  },
  vr(g) {
    g.beginPath(); g.roundRect(-0.95, -0.5, 1.9, 1.0, 0.35); g.fillStyle = grad(g, '#ffffff', '#cfd8dc'); g.fill(); outline(g);
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.45, 0, 0.3, 0.24, 0, 0, TAU); g.fillStyle = '#263238'; g.fill(); }
    g.beginPath(); g.moveTo(-0.15, 0.5); g.quadraticCurveTo(0, 0.2, 0.15, 0.5); g.fillStyle = '#90a4ae'; g.fill();
  },
  ar(g) {
    g.beginPath(); g.moveTo(0, -0.95); g.lineTo(0.85, -0.5); g.lineTo(0.85, 0.5); g.lineTo(0, 0.95); g.lineTo(-0.85, 0.5); g.lineTo(-0.85, -0.5); g.closePath();
    g.fillStyle = 'rgba(127,227,255,0.35)'; g.fill(); outline(g, 0.1, '#ffffff');
    g.beginPath(); g.moveTo(-0.85, -0.5); g.lineTo(0, -0.05); g.lineTo(0.85, -0.5); g.moveTo(0, -0.05); g.lineTo(0, 0.95); g.lineWidth = 0.08; g.strokeStyle = '#ffffff'; g.stroke();
  },
  screen(g) {
    g.beginPath(); g.roundRect(-0.95, -0.75, 1.9, 1.2, 0.12); g.fillStyle = grad(g, '#7fe3ff', '#1f8fd1'); g.fill(); outline(g, 0.1, '#ffffff');
    g.fillStyle = '#ffffff'; g.fillRect(-0.1, 0.45, 0.2, 0.3); g.fillRect(-0.45, 0.72, 0.9, 0.12);
  },
  crown(g) {
    g.beginPath(); g.moveTo(-0.9, 0.55); g.lineTo(-0.9, -0.45); g.lineTo(-0.45, 0.0); g.lineTo(0, -0.7); g.lineTo(0.45, 0.0); g.lineTo(0.9, -0.45); g.lineTo(0.9, 0.55); g.closePath();
    g.fillStyle = grad(g, '#ffe680', '#e09a12'); g.fill(); outline(g);
    for (const x of [-0.45, 0, 0.45]) { circle(g, x, 0.3, 0.1); g.fillStyle = '#e5243b'; g.fill(); }
  },
  portal(g) {
    circle(g, 0, 0, 0.9); g.fillStyle = grad(g, '#b388ff', '#3ad6b0'); g.fill(); outline(g, 0.12, '#ffd23f');
    g.beginPath(); for (let a = 0; a < 12; a += 0.2) { const r = 0.05 * a; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.lineWidth = 0.1; g.strokeStyle = '#ffffff'; g.stroke();
  },
  globe(g) {
    circle(g, 0, 0, 0.9); g.fillStyle = grad(g, '#5fd0ff', '#1f7fd1'); g.fill();
    g.save(); circle(g, 0, 0, 0.9); g.clip();
    g.fillStyle = '#5fcf4a';
    g.beginPath(); g.moveTo(-0.6, -0.7); g.bezierCurveTo(-0.1, -0.8, 0.0, -0.4, -0.25, -0.15); g.bezierCurveTo(-0.45, 0.1, -0.2, 0.4, -0.45, 0.6); g.bezierCurveTo(-0.9, 0.4, -0.95, -0.4, -0.6, -0.7); g.fill();
    g.beginPath(); g.moveTo(0.2, -0.3); g.bezierCurveTo(0.6, -0.55, 0.95, -0.1, 0.75, 0.25); g.bezierCurveTo(0.6, 0.6, 0.25, 0.75, 0.15, 0.4); g.bezierCurveTo(0.35, 0.1, 0.05, 0.0, 0.2, -0.3); g.fill();
    g.restore();
    circle(g, 0, 0, 0.9); outline(g);
    shine(g, -0.35, -0.4, 0.22, 0.12, 0.5);
  },
  replay(g) {
    g.beginPath(); g.arc(0, 0.05, 0.68, -2.6, 2.2); g.lineWidth = 0.24; g.strokeStyle = '#ffffff'; g.stroke();
    g.save(); g.rotate(-2.6); g.translate(0.68, 0.05);
    g.beginPath(); g.moveTo(-0.32, 0.05); g.lineTo(0.32, 0.05); g.lineTo(0, -0.38); g.closePath(); g.fillStyle = '#ffffff'; g.fill();
    g.restore();
  },
  medal1(g) { medal(g, '#ffe27a', '#e0a100', '1'); },
  medal2(g) { medal(g, '#f4f7fa', '#a7b4c0', '2'); },
  medal3(g) { medal(g, '#ffc48a', '#c0703a', '3'); },
  dotGreen(g) { dot(g, '#2fa84f'); },
  dotBlue(g) { dot(g, '#2a7de1'); },
  dotRed(g) { dot(g, '#e0453a'); },
  dotYellow(g) { dot(g, '#f2b705'); },
  heart(g) {
    g.beginPath(); g.moveTo(0, 0.85); g.bezierCurveTo(-1.1, 0.0, -0.9, -0.9, -0.42, -0.85); g.bezierCurveTo(-0.15, -0.82, 0, -0.6, 0, -0.45); g.bezierCurveTo(0, -0.6, 0.15, -0.82, 0.42, -0.85); g.bezierCurveTo(0.9, -0.9, 1.1, 0.0, 0, 0.85); g.closePath();
    g.fillStyle = grad(g, '#ff7a8a', '#e0304a'); g.fill(); outline(g);
    shine(g, -0.45, -0.45, 0.16, 0.1);
  },
};

function medal(g, c1, c2, txt) {
  g.fillStyle = '#2a7de1'; g.beginPath(); g.moveTo(-0.5, -1); g.lineTo(-0.15, -1); g.lineTo(0.1, -0.35); g.lineTo(-0.2, -0.3); g.closePath(); g.fill();
  g.fillStyle = '#e0453a'; g.beginPath(); g.moveTo(0.5, -1); g.lineTo(0.15, -1); g.lineTo(-0.1, -0.35); g.lineTo(0.2, -0.3); g.closePath(); g.fill();
  circle(g, 0, 0.25, 0.68); g.fillStyle = grad(g, c1, c2, -0.4, 0.9); g.fill(); outline(g, 0.09, 'rgba(60,40,0,0.7)');
  circle(g, 0, 0.25, 0.5); g.lineWidth = 0.06; g.strokeStyle = 'rgba(255,255,255,0.6)'; g.stroke();
  g.fillStyle = 'rgba(60,40,0,0.75)'; g.font = '0.75px "Lilita One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, 0.3);
}
function dot(g, c) {
  circle(g, 0, 0, 0.75); g.fillStyle = c; g.fill(); outline(g, 0.12, 'rgba(255,255,255,0.9)');
  shine(g, -0.25, -0.3, 0.18, 0.1, 0.5);
}

// ---------- SDG goal glyphs: white silhouettes, drawn on the goal colour (like the official tiles) ----------
const W = '#ffffff';
const GOAL_GLYPHS = {
  1(g) { // family
    for (const [x, s] of [[-0.55, 0.9], [0, 1.1], [0.55, 0.8]]) {
      circle(g, x, -0.45 * s, 0.17 * s); g.fillStyle = W; g.fill();
      g.beginPath(); g.roundRect(x - 0.18 * s, -0.24 * s, 0.36 * s, 0.95 * s, 0.12 * s); g.fill();
    }
  },
  2(g) { // bowl with steam
    g.beginPath(); g.moveTo(-0.85, 0.05); g.lineTo(0.85, 0.05); g.quadraticCurveTo(0.8, 0.8, 0, 0.8); g.quadraticCurveTo(-0.8, 0.8, -0.85, 0.05); g.fillStyle = W; g.fill();
    g.lineWidth = 0.12; g.strokeStyle = W; g.lineCap = 'round';
    for (const x of [-0.35, 0, 0.35]) { g.beginPath(); g.moveTo(x, -0.15); g.bezierCurveTo(x - 0.2, -0.35, x + 0.2, -0.5, x, -0.8); g.stroke(); }
  },
  3(g) { // heartbeat
    g.lineWidth = 0.14; g.strokeStyle = W; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-0.95, 0.05); g.lineTo(-0.45, 0.05); g.lineTo(-0.25, -0.5); g.lineTo(0.05, 0.6); g.lineTo(0.3, -0.2); g.lineTo(0.45, 0.05); g.lineTo(0.95, 0.05); g.stroke();
    g.beginPath(); g.moveTo(0.6, -0.4); g.bezierCurveTo(0.35, -0.65, 0.4, -0.95, 0.6, -0.85); g.bezierCurveTo(0.8, -0.95, 0.85, -0.65, 0.6, -0.4); g.fillStyle = W; g.fill();
  },
  4(g) { // open book + pencil
    g.fillStyle = W;
    g.beginPath(); g.moveTo(-0.05, -0.35); g.quadraticCurveTo(-0.5, -0.6, -0.95, -0.4); g.lineTo(-0.95, 0.6); g.quadraticCurveTo(-0.5, 0.42, -0.05, 0.65); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0.05, -0.35); g.quadraticCurveTo(0.5, -0.6, 0.95, -0.4); g.lineTo(0.95, 0.6); g.quadraticCurveTo(0.5, 0.42, 0.05, 0.65); g.closePath(); g.fill();
    g.save(); g.translate(0.45, -0.55); g.rotate(0.6); g.fillRect(-0.06, -0.45, 0.12, 0.45); g.restore();
  },
  5(g) { // equality symbol in circle
    g.lineWidth = 0.14; g.strokeStyle = W; circle(g, 0, -0.15, 0.5); g.stroke();
    g.fillStyle = W; g.fillRect(-0.28, -0.3, 0.56, 0.11); g.fillRect(-0.28, -0.08, 0.56, 0.11);
    g.fillRect(-0.06, 0.35, 0.12, 0.55); g.fillRect(-0.28, 0.58, 0.56, 0.12);
  },
  6(g) { // drop in glass
    g.fillStyle = W;
    g.beginPath(); g.moveTo(-0.6, -0.85); g.lineTo(0.6, -0.85); g.lineTo(0.45, 0.85); g.lineTo(-0.45, 0.85); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.beginPath(); g.moveTo(0, -0.45); g.bezierCurveTo(0.25, -0.1, 0.35, 0.1, 0.3, 0.28); g.arc(0, 0.28, 0.3, 0, Math.PI); g.bezierCurveTo(-0.35, 0.1, -0.25, -0.1, 0, -0.45); g.fill();
  },
  7(g) { // sun
    g.fillStyle = W; circle(g, 0, 0, 0.38); g.fill();
    for (let i = 0; i < 12; i++) { g.save(); g.rotate((i * TAU) / 12); g.beginPath(); g.moveTo(-0.08, -0.52); g.lineTo(0.08, -0.52); g.lineTo(0, -0.92); g.closePath(); g.fill(); g.restore(); }
  },
  8(g) { // rising bar chart
    g.fillStyle = W;
    [[-0.8, 0.35], [-0.35, 0.05], [0.1, -0.2], [0.55, -0.5]].forEach(([x, y]) => g.fillRect(x, y, 0.32, 0.85 - y));
    g.lineWidth = 0.12; g.strokeStyle = W; g.beginPath(); g.moveTo(-0.85, 0.05); g.lineTo(-0.2, -0.35); g.lineTo(0.2, -0.45); g.lineTo(0.75, -0.9); g.stroke();
  },
  9(g) { // cubes
    g.fillStyle = W;
    const cube = (x, y, s) => { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y - s * 0.5); g.lineTo(x + s, y + s * 0.5); g.lineTo(x, y + s); g.lineTo(x - s, y + s * 0.5); g.lineTo(x - s, y - s * 0.5); g.closePath(); g.fill(); };
    cube(0, -0.42, 0.42); cube(-0.44, 0.38, 0.42); cube(0.44, 0.38, 0.42);
  },
  10(g) { // equals in a diamond
    g.lineWidth = 0.13; g.strokeStyle = W;
    g.beginPath(); g.moveTo(0, -0.9); g.lineTo(0.9, 0); g.lineTo(0, 0.9); g.lineTo(-0.9, 0); g.closePath(); g.stroke();
    g.fillStyle = W; g.fillRect(-0.4, -0.22, 0.8, 0.14); g.fillRect(-0.4, 0.08, 0.8, 0.14);
  },
  11(g) { // city skyline
    g.fillStyle = W;
    g.fillRect(-0.9, 0.0, 0.4, 0.85); g.fillRect(-0.45, -0.6, 0.38, 1.45); g.fillRect(-0.02, -0.25, 0.42, 1.1); g.fillRect(0.45, -0.85, 0.45, 1.7);
    g.beginPath(); g.moveTo(-0.95, 0.05); g.lineTo(-0.7, -0.3); g.lineTo(-0.45, 0.05); g.fill();
  },
  12(g) { // infinity loop
    g.lineWidth = 0.2; g.strokeStyle = W;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(0.35, -0.55, 0.95, -0.45, 0.9, 0); g.bezierCurveTo(0.95, 0.45, 0.35, 0.55, 0, 0); g.bezierCurveTo(-0.35, -0.55, -0.95, -0.45, -0.9, 0); g.bezierCurveTo(-0.95, 0.45, -0.35, 0.55, 0, 0); g.stroke();
  },
  13(g) { // eye with globe
    g.fillStyle = W;
    g.beginPath(); g.moveTo(-0.95, 0); g.quadraticCurveTo(0, -0.85, 0.95, 0); g.quadraticCurveTo(0, 0.85, -0.95, 0); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.35)'; circle(g, 0, 0, 0.34); g.fill();
    g.fillStyle = W; g.beginPath(); g.ellipse(-0.08, -0.05, 0.12, 0.2, 0.3, 0, TAU); g.fill();
  },
  14(g) { // fish + waves
    g.fillStyle = W;
    g.beginPath(); g.moveTo(-0.6, -0.2); g.quadraticCurveTo(0, -0.75, 0.55, -0.2); g.quadraticCurveTo(0, 0.35, -0.6, -0.2); g.fill();
    g.beginPath(); g.moveTo(0.45, -0.2); g.lineTo(0.9, -0.55); g.lineTo(0.9, 0.15); g.closePath(); g.fill();
    g.lineWidth = 0.12; g.strokeStyle = W;
    for (const y of [0.35, 0.68]) { g.beginPath(); g.moveTo(-0.9, y); for (let x = -0.9; x < 0.85; x += 0.3) { g.quadraticCurveTo(x + 0.075, y - 0.12, x + 0.15, y); g.quadraticCurveTo(x + 0.225, y + 0.12, x + 0.3, y); } g.stroke(); }
  },
  15(g) { // tree + birds
    g.fillStyle = W;
    g.fillRect(-0.08, 0.1, 0.16, 0.75);
    g.beginPath(); g.moveTo(0, -0.9); g.lineTo(0.6, 0.25); g.lineTo(-0.6, 0.25); g.closePath(); g.fill();
    g.fillRect(-0.9, 0.8, 1.8, 0.1);
    g.lineWidth = 0.08; g.strokeStyle = W;
    g.beginPath(); g.moveTo(0.5, -0.75); g.quadraticCurveTo(0.62, -0.88, 0.72, -0.75); g.quadraticCurveTo(0.82, -0.88, 0.94, -0.75); g.stroke();
  },
  16(g) { // dove
    g.fillStyle = W;
    g.beginPath(); g.moveTo(-0.9, 0.1); g.quadraticCurveTo(-0.3, -0.1, 0.1, 0.15); g.quadraticCurveTo(0.45, -0.85, 0.95, -0.85); g.quadraticCurveTo(0.6, -0.4, 0.55, 0.05); g.quadraticCurveTo(0.4, 0.6, -0.2, 0.55); g.lineTo(-0.55, 0.75); g.lineTo(-0.45, 0.4); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-0.9, 0.1); g.lineTo(-1.0, -0.05); g.lineTo(-0.75, 0.02); g.fill();
  },
  17(g) { // linked rings
    g.lineWidth = 0.14; g.strokeStyle = W;
    for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5 - Math.PI / 2; circle(g, Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.36); g.stroke(); }
  },
};

export function drawGoalGlyph(g, n, cx, cy, size) {
  const fn = GOAL_GLYPHS[n];
  if (!fn) return;
  g.save(); g.translate(cx, cy); g.scale(size / 2, size / 2);
  g.lineCap = 'round'; g.lineJoin = 'round';
  fn(g);
  g.restore();
}

export const ICON_NAMES = Object.keys(ICONS);

export function drawIcon(g, name, cx, cy, size) {
  const fn = ICONS[name];
  if (!fn) return;
  g.save();
  g.translate(cx, cy);
  g.scale(size / 2, size / 2);
  // soft drop shadow
  g.shadowColor = 'rgba(0,0,0,0.28)';
  g.shadowBlur = size * 0.06;
  g.shadowOffsetY = size * 0.03;
  fn(g);
  g.restore();
}

const urlCache = new Map();
export function iconURL(name, px = 96) {
  const key = name + px;
  if (urlCache.has(key)) return urlCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = px;
  drawIcon(c.getContext('2d'), name, px / 2, px / 2, px * 0.86);
  const u = c.toDataURL();
  urlCache.set(key, u);
  return u;
}

// Inline icon image tag for HTML text.
export const iconImg = (name, cls = 'ico') => `<img class="${cls}" src="${iconURL(name)}" alt="">`;
