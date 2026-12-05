import * as THREE from 'three';
import { L } from './layout.js?v=202612051148';
import { createTerrain, WATER_Y, waterUniforms } from './terrain.js?v=202612051148';
import { createSky, createClouds, Forest, createGround, createWaterfall, createCritters, createMiniIslands, populateMainForest, timeU } from './nature.js?v=202612051148';
import { createProps } from './props.js?v=202612051148';
import { createWorld, drawLeaderboard } from './world.js?v=202612051148';
import { createAppleTrees } from './apples.js?v=202612051148';
import { createBoards } from './boards.js?v=202612051148';
import { createQuests, Guide, TOTAL_ITEMS } from './quests.js?v=202612051148';
import { Station } from './station.js?v=202612051148';
import { FX } from './fx.js?v=202612051148';
import { HUD } from './hud.js?v=202612051148';
import { Input } from './input.js?v=202612051148';
import { initAudio, sfx } from './audio.js?v=202612051148';
import { makeCanvas, toTexture, roundRect, FONT, fillRich, TITLE, richHTML, loadFonts } from './utils.js?v=202612051148';
import { iconURL } from './icons.js?v=202612051148';
import { BINS, ITEMS, shuffled } from './items.js?v=202612051148';

const params = new URLSearchParams(location.search);
const STATS = !!params.get('stats');
// Meta Quest / phones: lighter grass and shadows, and closer culling of small far-away objects
const LITE = /OculusBrowser|Quest|Pico|Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || params.has('lite');
const $ = (id) => document.getElementById(id);

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, LITE ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = LITE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation?.(1);
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 3000);
const player = new THREE.Group();
player.add(camera);
camera.position.set(0, 1.6, 0);
scene.add(player);

// HTML icons
for (const img of document.querySelectorAll('img[data-icon]')) img.src = iconURL(img.dataset.icon, 128);

// ---------- app context ----------
const store = {
  coins: 0, goals: new Set(), backpack: [], collected: 0, lakeCleaned: 0, treesShaken: new Set(), planted: 0,
  windmill: false, fire: false, splashed: false, sorted: { correct: 0, wrong: 0 }, startTime: 0, rushBest: 0,
  apples: 0, houseVisited: false, boatRides: 0, quick: false,
  listeners: new Set(),
  emit() { for (const l of this.listeners) l(this); },
  addCoins(n) { this.coins += n; this.emit(); },
  reset() {
    Object.assign(this, { coins: 0, goals: new Set(), backpack: [], collected: 0, lakeCleaned: 0, treesShaken: new Set(), planted: 0,
      windmill: false, fire: false, splashed: false, sorted: { correct: 0, wrong: 0 }, startTime: performance.now(), rushBest: 0,
      apples: 0, houseVisited: false, boatRides: 0, shookApple: false });
    this.emit();
  },
};

const app = {
  lite: LITE,
  renderer, scene, camera, player, store, targets: [], mode: 'menu', gameMode: 'adventure', xrKind: null,
  addTarget(mesh, opts) { mesh.userData.interact = opts; this.targets.push(mesh); },
  removeTarget(mesh) { const i = this.targets.indexOf(mesh); if (i >= 0) this.targets.splice(i, 1); },
};

function lockPointer() { Promise.resolve(renderer.domElement.requestPointerLock?.()).catch(() => {}); }

function setLoading(text, pct) {
  $('loading-text').textContent = text;
  if (pct != null) $('loading-bar').style.width = Math.round(pct) + '%';
}
let marks = [], t0 = 0;
const tick = (text, pct) => { marks.push(text.split(' ')[0] + ':' + Math.round(performance.now() - t0)); setLoading(text, pct); return new Promise((r) => setTimeout(r, 0)); };

// ---------- build the world ----------
let worldObjs = [];
async function build() {
  t0 = performance.now(); marks = [];
  await tick('Loading fonts', 4);
  await loadFonts();
  app.fx = new FX(scene, camera);
  const hemi = new THREE.HemisphereLight(0xe6f4ff, 0x7fae5a, 1.5);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sun.position.set(55, 75, 48);
  sun.target.position.set(0, 0, -4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -64; sc.right = 64; sc.top = 64; sc.bottom = -64; sc.near = 20; sc.far = 260;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun, sun.target);
  const keep = new Set(scene.children);

  await tick('Painting the sky', 10);
  createSky(scene);
  app.clouds = createClouds(scene);
  await tick('Raising the floating island', 18);
  app.terrain = createTerrain(scene);
  await tick('Building the village', 30);
  app.props = createProps(scene, app.terrain);
  app.hud = new HUD(app);
  app.forest = new Forest();
  app.world = createWorld(app, app.forest);
  app.props.chimneys.push(...app.world.chimneys);
  await tick('Putting up the SDG boards', 44);
  app.boards = createBoards(app);
  await tick('Growing the forest', 55);
  const interactiveTrees = populateMainForest(app.terrain, app.forest);
  createMiniIslands(scene, app.forest);
  app.forest.build(scene);
  createGround(scene, app.terrain, LITE);
  await tick('Pouring the waterfalls', 68);
  for (const f of app.terrain.falls) createWaterfall(scene, { x: f.x, z: f.z, nx: f.nx, nz: f.nz, w: f.w, yTop: WATER_Y, drop: 70 });
  app.critters = createCritters(scene, app.terrain);
  app.critters.setFx(app.fx);
  await tick('Hiding the litter', 78);
  app.guide = new Guide(app);
  app.quests = createQuests(app, interactiveTrees);
  app.apples = createAppleTrees(app);
  worldObjs = scene.children.filter((o) => !keep.has(o) && o !== player && o !== app.guide.root && o !== app.guide.pointer);
  await tick('Opening the Recycling Arena', 90);
  app.station = new Station(app);
  app.input = new Input(app);
  refreshLeaderboard();
  setupLOD([...worldObjs, ...app.station.root.children.filter((o) => o !== app.station.beacon)]);
  await tick('Ready', 100);
  document.documentElement.dataset.build = marks.join(' ');
  renderer.shadowMap.needsUpdate = true;
}

// ---------- goals & objectives ----------
app.onGoal = (goal) => {
  store.goals.add(goal.n);
  store.addCoins(5);
  app.hud.toast(`{goal} Goal ${goal.n} discovered: ${goal.title}`, goal.color);
  const n = store.goals.size;
  if (n === 1) app.guide.say('You found your first goal! {goal} Point at a board and pull the trigger (or click) to hear it read aloud.', 7);
  else if (n === 9) app.guide.say('Halfway there: 9 of 17 goals! {star}', 4);
  else if (n === 17) {
    app.guide.say('WOW! You discovered all 17 Sustainable Development Goals! {globe} +25 bonus coins!', 7);
    store.addCoins(25);
    app.fx.fireworks(camWorld.clone(), 5);
    sfx.fanfare();
  }
};

const STATION_POS = new THREE.Vector3(L.stationSpot.x, 0, L.stationSpot.z - 1);
let objT = 0, stationHintGiven = false;
function updateObjective(camPos, dt) {
  objT -= dt;
  if (objT > 0) return;
  objT = 0.4;
  const { station, boards, quests, hud, guide, world } = app;
  if (world.ride.active) { hud.setObjective('{boat} Enjoy the ride and grab the floating litter!'); guide.setObjective(null); return; }
  if (station.playing || station.state === 'countdown') { hud.setObjective('{recycle} Sort each item into the right bin!'); guide.setObjective(null); return; }
  if (station.state === 'done') { hud.setObjective('{sparkle} Step into the portal to finish'); guide.setObjective(station.portal.position); return; }
  const bag = store.backpack.length;
  if (app.gameMode === 'quick') {
    hud.setObjective(bag ? '{bag} Press the green SORT BACKPACK button' : '{bolt} Try the RUSH CHALLENGE!');
    guide.setObjective(station.nearStation(camPos) ? null : STATION_POS);
    return;
  }
  const nb = boards.nextUndiscovered(camPos);
  const ni = quests.nearestTarget(camPos);
  let target = null, label = '';
  const goStation = bag > 0 && (quests.remaining() === 0 || (store.goals.size === 17 && (!ni || ni.d > 25)));
  if (goStation || (!nb && !ni)) { target = STATION_POS; label = bag ? `{recycle} Bring your ${bag} item${bag > 1 ? 's' : ''} to the Recycling Arena` : '{recycle} Try the Rush Challenge at the Recycling Arena'; }
  else {
    const db = nb ? nb.world.distanceTo(camPos) : 1e9, di = ni ? ni.d : 1e9;
    if (db <= di) { target = nb.world; label = `{goal} Next: SDG board ${nb.goal.n}`; }
    else { target = ni.pos; label = ni.label; }
  }
  const d = Math.round(Math.hypot(target.x - camPos.x, target.z - camPos.z));
  hud.setObjective(`${label} · ${d} m`);
  guide.setObjective(target);
  if (!stationHintGiven && bag > 0 && station.nearStation(camPos) && station.state === 'idle') {
    stationHintGiven = true;
    guide.say('Welcome to the Recycling Arena! {recycle} Press the green SORT BACKPACK button to start.', 7);
  }
}

// SDG House visit reward
function updateHouse(camPos) {
  if (store.houseVisited || !app.world.insideHouse(camPos)) return;
  store.houseVisited = true;
  store.addCoins(10);
  app.fx.coinBurst(camPos.clone().add(new THREE.Vector3(0, -0.4, 0)), 4);
  sfx.chime();
  app.hud.toast('{house} Welcome to the SDG House!  +10', '#c8372d');
  app.guide.say('This is the SDG House {house} All 17 Global Goals are on these walls. Point at a goal to hear it, and it counts as discovered!', 8);
}

// ---------- modes ----------
function placeAt(x, z, yaw = 0) {
  app.input.yaw = yaw; app.input.pitch = 0;
  if (renderer.xr.isPresenting) app.input.teleportTo(x, z, yaw);
  else { player.rotation.set(0, 0, 0); player.position.set(x, app.terrain.groundY(x, z), z); camera.position.set(0, 1.6, 0); camera.rotation.set(0, 0, 0); }
}
function placeAtStart() {
  if (app.ar) placeAt(L.stationSpot.x, L.stationSpot.z - 0.2, 0);
  else if (app.gameMode === 'quick') placeAt(L.stationSpot.x, L.stationSpot.z + 0.6, 0);
  else placeAt(L.start.x, L.start.z, 0);
}

function fillQuickBackpack() {
  const pick = shuffled(ITEMS.slice()).slice(0, 8);
  store.backpack.push(...pick);
  store.emit();
}

function introMessages(vr) {
  const g = app.guide;
  if (app.gameMode === 'quick') {
    g.greet(app.ar
      ? 'Welcome to the AR Recycling Arena! {recycle} The bins are in your room (press A or X to move them in front of you). Press the green SORT BACKPACK button, grab each item with the trigger and throw it into the right bin.'
      : vr ? 'Welcome to the Recycling Arena! {recycle} Your backpack has 8 pieces of litter. Press SORT BACKPACK, grab each item with the trigger and throw it into the right bin.'
        : 'Welcome to the Recycling Arena! {recycle} Your backpack has 8 pieces of litter. Press SORT BACKPACK, click an item, then click a bin (or press 1-4).');
    g.say('{dotGreen} Organic  {dotBlue} Recyclable  {dotRed} Hazardous  {dotYellow} E-Waste. Point at a bin and let go to throw.');
    g.unread = false;
    return;
  }
  g.greet(vr
    ? 'Hi, I’m Leafy! {leaf} Left stick: walk. Right stick: forward to teleport, sideways to turn. Trigger: grab and interact. Follow the gold arrows on the ground! I’ll fly behind you: point at me for tips.'
    : 'Hi, I’m Leafy! {leaf} WASD to walk, mouse to look, click to interact. Follow the gold arrows on the ground! I’ll fly behind you: look at me for tips.');
  g.say('Walk through the gate: discover the 17 SDG boards {goal}, collect the glowing litter {bag}, visit the SDG House {house}, ride the boat {boat}, pick apples {apple}, then sort your litter in the Recycling Arena {recycle}!');
  g.unread = false;
}

function setARView(on) {
  for (const o of worldObjs) o.visible = !on;
  scene.fog = on ? null : app.savedFog;
  app.ar = on;
  app.station.setAR(on);
}

function startGame(mode) {
  initAudio();
  app.mode = mode;
  app.input.mode = mode === 'desktop' ? 'desktop' : 'vr';
  $('overlay').classList.add('hidden');
  $('help').classList.toggle('hidden', mode !== 'desktop');
  app.hud.show(true);
  $('crosshair').classList.toggle('hidden', mode !== 'desktop' || app.input.isTouch);
  if (mode === 'ar') app.gameMode = 'quick';
  setARView(mode === 'ar');
  resetRound();
  app.guide.visible = true;
  app.guide.placed = false;
  if (mode === 'desktop' && !app.input.isTouch) lockPointer();
}

function resetRound() {
  store.reset();
  store.quick = app.gameMode === 'quick';
  app.boards.reset();
  app.quests.reset();
  app.apples.reset();
  app.world.endRide(true);
  app.station.reset();
  for (const h of [app.input.desk, ...app.input.hands]) h.held = null;
  stationHintGiven = false;
  if (store.quick) fillQuickBackpack();
  placeAtStart();
  introMessages(renderer.xr.isPresenting);
  app.input.doFade(() => {});
}

function toMenu() {
  app.mode = 'menu';
  app.input.mode = 'menu';
  app.input.riding = false;
  setARView(false);
  $('overlay').classList.remove('hidden');
  $('help').classList.add('hidden');
  $('crosshair').classList.add('hidden');
  $('results').classList.add('hidden');
  app.hud.show(false);
  app.guide.visible = false;
  camera.position.set(0, 0, 0);
}

app.recenterAR = () => { if (app.ar) placeAt(L.stationSpot.x, L.stationSpot.z - 0.2, 0); };
app.quickTeleport = (where) => {
  if (app.ar) return;
  if (app.world.ride.active) app.world.endRide(true);
  const cam = camera.getWorldPosition(new THREE.Vector3());
  const toStation = where ? where === 'station' : !app.station.nearStation(cam);
  if (toStation) app.input.teleportTo(L.stationSpot.x, L.stationSpot.z + 0.6, 0);
  else if (app.ar) return;
  else app.input.teleportTo(L.start.x, L.start.z, 0);
};

// ---------- finish & results ----------
const RANKS = [[0, 'Eco Explorer', 'sprout'], [120, 'Green Guardian', 'leaf'], [260, 'Planet Protector', 'tree'], [420, 'Earth Hero', 'globe']];
let resultsPanel = null;
const LB_KEY = 'sdgquest-lb';
function loadLB() { try { return JSON.parse(localStorage.getItem(LB_KEY) || '[]'); } catch { return []; } }
function saveLB(lb) { try { localStorage.setItem(LB_KEY, JSON.stringify(lb)); } catch { /* storage full */ } }
function refreshLeaderboard() { drawLeaderboard(app.world.leaderboard, loadLB()); }

function resultsData() {
  const s = store;
  const total = s.sorted.correct + s.sorted.wrong;
  const acc = total ? Math.round((s.sorted.correct / total) * 100) : 0;
  const rk = RANKS.filter((r) => s.coins >= r[0]).pop();
  const stars = acc >= 90 && s.sorted.correct >= 5 ? 3 : acc >= 70 ? 2 : s.sorted.correct > 0 ? 1 : 0;
  return { coins: s.coins, goals: s.goals.size, collected: s.collected, acc, correct: s.sorted.correct, planted: s.planted, apples: s.apples, rank: rk[1], rankIcon: rk[2], stars };
}

app.finish = () => {
  const r = resultsData();
  const lb = loadLB();
  const name = `Hero ${lb.length + 1}`;
  const entry = { name, score: r.coins, t: Date.now() };
  lb.push(entry); lb.sort((a, b) => b.score - a.score); saveLB(lb.slice(0, 50));
  app.lastEntry = entry;
  refreshLeaderboard();
  const place = lb.indexOf(entry) + 1;
  app.fx.fireworks(camWorld.clone().add(new THREE.Vector3(0, 0, -6)), 10);
  sfx.fanfare();
  app.guide.say(`Amazing work, ${r.rank}! You are #${place} today. {star}`, 8);
  app.hud.setObjective('{replay} Press Play Again for the next explorer');
  showResultsPanel(r, place);
  if (!renderer.xr.isPresenting) {
    document.exitPointerLock?.();
    $('res-stars').innerHTML = [0, 1, 2].map((i) => `<img src="${iconURL(i < r.stars ? 'star' : 'starEmpty', 128)}" alt="">`).join('');
    $('res-rank').innerHTML = richHTML(`{${r.rankIcon}} ${r.rank}`, iconURL);
    $('res-coins').innerHTML = richHTML(`{coin} ${r.coins}`, iconURL);
    const stats = store.quick
      ? [`{recycle} ${r.acc}% correct`, `{check} ${r.correct} sorted`]
      : [`{goal} ${r.goals}/17 goals`, `{bag} ${r.collected}/${TOTAL_ITEMS} litter`, `{recycle} ${r.acc}% correct`, `{apple} ${r.apples} apples`];
    $('res-stats').innerHTML = stats.map((s) => `<div>${richHTML(s, iconURL)}</div>`).join('');
    $('res-place').innerHTML = richHTML(`{trophy} #${place} on today’s leaderboard`, iconURL);
    $('res-name').value = '';
    $('results').classList.remove('hidden');
  }
};

function showResultsPanel(r, place) {
  if (resultsPanel) { scene.remove(resultsPanel.group); app.removeTarget(resultsPanel.btn); }
  const W = 1024, H = 760;
  const [c, g] = makeCanvas(W, H);
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#fffdf4'); bg.addColorStop(1, '#f3e6c4');
  g.fillStyle = bg; roundRect(g, 0, 0, W, H, 54); g.fill();
  g.lineWidth = 16; g.strokeStyle = '#f2a900'; roundRect(g, 8, 8, W - 16, H - 16, 48); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#1f8a4c'; g.font = `74px ${TITLE}`; g.fillText('QUEST COMPLETE!', W / 2, 86);
  const starIcons = [0, 1, 2].map((i) => (i < r.stars ? '{star}' : '{starEmpty}')).join(' ');
  g.font = `84px ${TITLE}`; g.fillStyle = '#f2a900'; fillRich(g, starIcons, W / 2, 190);
  g.fillStyle = '#c47f00'; g.font = `56px ${TITLE}`; fillRich(g, `{${r.rankIcon}} ${r.rank}`, W / 2, 292);
  g.fillStyle = '#e09a12'; g.font = `120px ${TITLE}`; fillRich(g, `{coin} ${r.coins}`, W / 2, 410, { stroke: 6, strokeStyle: '#8a5a00' });
  g.fillStyle = '#13233a'; g.font = `600 40px ${FONT}`;
  if (store.quick) fillRich(g, `{recycle} ${r.acc}% sorted correctly     {check} ${r.correct} items`, W / 2, 530);
  else {
    fillRich(g, `{goal} ${r.goals}/17 goals     {bag} ${r.collected}/${TOTAL_ITEMS} litter`, W / 2, 520);
    fillRich(g, `{recycle} ${r.acc}% correct     {apple} ${r.apples} apples`, W / 2, 580);
  }
  g.fillStyle = '#1f6fd1'; g.font = `50px ${TITLE}`; fillRich(g, `{trophy} #${place} on today’s leaderboard`, W / 2, 668);
  const group = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1875), new THREE.MeshBasicMaterial({ map: toTexture(c), transparent: true }));
  panel.renderOrder = 45;
  group.add(panel);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 32), new THREE.MeshLambertMaterial({ color: 0x2fb35a, emissive: 0x2fb35a, emissiveIntensity: 0.55 }));
  btn.rotation.x = Math.PI / 2; btn.position.set(0, -0.82, 0.02); group.add(btn);
  const [bc, bg2] = makeCanvas(512, 110);
  bg2.fillStyle = '#22a447'; roundRect(bg2, 4, 4, 504, 102, 51); bg2.fill();
  bg2.lineWidth = 6; bg2.strokeStyle = '#ffffff'; roundRect(bg2, 6, 6, 500, 98, 49); bg2.stroke();
  bg2.font = `58px ${TITLE}`; bg2.textAlign = 'center'; bg2.textBaseline = 'middle'; bg2.fillStyle = '#ffffff';
  fillRich(bg2, '{replay} PLAY AGAIN', 256, 58, { stroke: 6, strokeStyle: 'rgba(0,0,0,0.3)' });
  const bl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.17), new THREE.MeshBasicMaterial({ map: toTexture(bc), transparent: true }));
  bl.position.set(0, -1.06, 0.02); group.add(bl);
  const head = camera.getWorldPosition(new THREE.Vector3());
  const f = camera.getWorldDirection(new THREE.Vector3()); f.y = 0; f.normalize();
  group.position.copy(head).addScaledVector(f, 2.2); group.position.y = head.y + 0.1;
  group.lookAt(head.x, group.position.y, head.z);
  scene.add(group);
  app.addTarget(btn, { hint: '{replay} Play again', maxDist: 10, onSelect: () => app.restart() });
  app.addTarget(bl, { hint: '{replay} Play again', maxDist: 10, onSelect: () => app.restart() });
  resultsPanel = { group, btn, bl, t: 0 };
}

app.restart = () => {
  $('results').classList.add('hidden');
  if (resultsPanel) { scene.remove(resultsPanel.group); app.removeTarget(resultsPanel.btn); app.removeTarget(resultsPanel.bl); resultsPanel = null; }
  resetRound();
  if (!renderer.xr.isPresenting && app.mode === 'desktop' && !app.input.isTouch) lockPointer();
};

// ---------- UI wiring ----------
let pendingXR = null;
async function setupButtons() {
  const vrBtn = $('btn-vr'), arBtn = $('btn-ar');
  let vrOK = false, arOK = false;
  const supported = (kind) => (navigator.xr ? Promise.race([navigator.xr.isSessionSupported(kind).catch(() => false), new Promise((r) => setTimeout(() => r(false), 2500))]) : Promise.resolve(false));
  [vrOK, arOK] = await Promise.all([supported('immersive-vr'), supported('immersive-ar')]);
  if (!vrOK) { vrBtn.classList.add('disabled'); vrBtn.classList.remove('pulse'); $('btn-desktop').classList.add('pulse'); }
  if (!arOK) arBtn.classList.add('disabled');
  const note = (t) => { $('xr-note').textContent = t; };
  const insecure = !window.isSecureContext;
  for (const b of document.querySelectorAll('#mode-seg button')) {
    b.addEventListener('click', () => {
      for (const o of document.querySelectorAll('#mode-seg button')) o.classList.toggle('on', o === b);
      app.gameMode = b.dataset.mode;
      sfx.press?.();
    });
  }
  const startXR = async (kind) => {
    initAudio();
    pendingXR = kind;
    try {
      const session = await navigator.xr.requestSession(kind === 'ar' ? 'immersive-ar' : 'immersive-vr',
        { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
      await renderer.xr.setSession(session);
      renderer.xr.setFoveation?.(1);
      // Meta Quest: a steady 72 Hz is smoother than a stuttering 90/120 Hz
      try { if (session.supportedFrameRates?.includes?.(72) || [...(session.supportedFrameRates || [])].includes(72)) session.updateTargetFrameRate(72).catch(() => {}); } catch (e) { /* not supported */ }
    } catch (e) { pendingXR = null; note('Could not start ' + kind.toUpperCase() + ': ' + e.message); }
  };
  vrBtn.addEventListener('click', () => {
    if (!vrOK) { note(insecure ? 'VR needs a secure (https) link. See the README.' : 'No VR headset found. Open this page in the Meta Quest Browser.'); return; }
    startXR('vr');
  });
  arBtn.addEventListener('click', () => {
    if (!arOK) { note(insecure ? 'AR needs a secure (https) link. See the README.' : 'AR is not supported here. Use a Meta Quest 3 or an AR-capable phone.'); return; }
    startXR('ar');
  });
  $('btn-desktop').addEventListener('click', () => startGame('desktop'));
  $('paused').addEventListener('click', () => lockPointer());
  $('res-again').addEventListener('click', () => {
    const nm = $('res-name').value.trim();
    if (nm && app.lastEntry) { const lb = loadLB(); const e = lb.find((x) => x.t === app.lastEntry.t); if (e) { e.name = nm.slice(0, 18); saveLB(lb); refreshLeaderboard(); } }
    app.restart();
  });
  $('btn-reset-lb').addEventListener('click', () => { if (confirm('Clear today’s leaderboard?')) { saveLB([]); refreshLeaderboard(); } });
}

renderer.xr.addEventListener('sessionstart', () => { app.xrKind = pendingXR || 'vr'; startGame(app.xrKind === 'ar' ? 'ar' : 'vr'); });
renderer.xr.addEventListener('sessionend', () => { pendingXR = null; toMenu(); });

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- main loop ----------
const clock = new THREE.Clock();
const camWorld = new THREE.Vector3();
const lookTarget = new THREE.Vector3(0, -4, -4);
function attract(t) {
  const a = t * 0.04 + 1.2;
  const R = 88;
  player.position.set(Math.sin(a) * R, 24 + Math.sin(t * 0.13) * 6, -2 + Math.cos(a) * R);
  player.rotation.set(0, 0, 0);
  camera.position.set(0, 0, 0);
  camera.lookAt(lookTarget);
}

function shotView(name) {
  const views = {
    overview: [70, 30, 60, 0, -4, -4],
    start: [0, 1.6, 46.5, 0, 1.6, 30],
    hub: [0, 1.6, 47.5, 2, 2.2, 38],
    station: [0, 1.7, -38.5, 0, 1.2, -46],
    lake: [4.5, 2.6, -2.5, 14, 0, -8.5],
    house: [-3, 7.5, -8, -21.5, 3.5, -21],
    inside: [-17.5, 2.05, -21, -26, 2.4, -21],
    bridge: [5.2, 2.4, 14.5, 0.5, 0.6, 10],
    pond: [-6, 4, 22, -17, 0, 12],
    below: [80, -40, 70, 0, -10, -4],
    north: [0, 3, 30, 0, 20, -200],
  };
  const cam = params.get('cam');
  const v = cam ? cam.split(',').map(Number) : views[name] || views.overview;
  player.position.set(v[0], v[1], v[2]);
  camera.position.set(0, 0, 0);
  camera.lookAt(v[3], v[4], v[5]);
}

// ---------- distance culling ----------
// Small objects far from the player are skipped by the renderer (via layers, so game logic that
// sets .visible is never disturbed). The headset draws every object twice, so this matters most in VR.
const lod = [];
function setupLOD(objs) {
  const box = new THREE.Box3(), sph = new THREE.Sphere();
  const add = (o, depth) => {
    if (o.isInstancedMesh || o.isPoints || o.isLight) return;
    box.setFromObject(o, false);
    if (box.isEmpty()) return;
    box.getBoundingSphere(sph);
    if (sph.radius > 16) { if (depth < 3) for (const c of o.children) add(c, depth + 1); return; }
    o.updateWorldMatrix(true, false);
    lod.push({ o, local: o.worldToLocal(sph.center.clone()), r: sph.radius, far: !!o.userData.lodFar, off: false });
  };
  for (const o of objs) add(o, 0);
}
let lodT = 0;
const lodV = new THREE.Vector3();
function setLODOff(e, off) {
  if (e.off === off) return;
  e.off = off;
  e.o.traverse((c) => { if (off) c.layers.disableAll(); else c.layers.set(0); });
}
function updateLOD(dt, cam, force) {
  lodT -= dt;
  if (lodT > 0 && !force) return;
  lodT = 0.25;
  const xr = renderer.xr.isPresenting;
  const all = force === 'all' || app.mode === 'menu' || app.ar, light = xr || LITE;
  const base = all ? 1e9 : (light ? 30 : 70), per = light ? 4 : 6;
  for (const e of lod) {
    const c = e.o.localToWorld(lodV.copy(e.local));
    const lim = base + e.r * per + (e.far ? 25 : 0);
    setLODOff(e, c.distanceTo(cam) - e.r > lim);
  }
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (app.noRender) return;
  step(dt, clock.elapsedTime);
}
let simT = 0;
function step(dt, t) {
  timeU.value = t;
  waterUniforms.uTime.value = t;
  if (app.mode === 'menu') { if (app.shot) shotView(app.shot); else attract(t); }
  app.input.update(dt);
  camera.getWorldPosition(camWorld);
  const playing = app.mode !== 'menu';
  app.clouds.update(t);
  app.props.update(t, dt);
  app.world.update(t, dt, playing && !app.ar ? camWorld : null);
  app.apples.update(t, dt, camWorld, playing && !app.ar);
  app.forest.update(dt);
  app.critters.update(t, dt, camWorld);
  app.boards.update(t, dt, camWorld, playing && app.gameMode !== 'quick');
  app.quests.update(t, dt, camWorld, playing && !app.ar ? (app.input.handPositions() || []) : null);
  app.station.update(dt, t, camWorld);
  app.fx.update(dt, camWorld);
  if (playing) { updateObjective(camWorld, dt); if (!app.ar) updateHouse(camWorld); }
  app.guide.update(t, dt, camera);
  app.hud.update(dt);
  updateLOD(dt, camWorld, renderer.shadowMap.needsUpdate ? 'all' : STATS);
  if (resultsPanel) { resultsPanel.t += dt; resultsPanel.group.scale.setScalar(Math.min(1, resultsPanel.t * 3)); }
  frameN++;
  if (!app.noRender) renderer.render(scene, camera);
  if (STATS && params.get('census') === 'f') {
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const by = new Map();
    scene.traverseVisible((o) => {
      if (!(o.isMesh || o.isSprite || o.isLine || o.isPoints) || !o.layers.test(camera.layers) || (o.material && o.material.visible === false)) return;
      if (o.frustumCulled && !fr.intersectsObject(o)) return;
      let top = o; while (top.parent && top.parent !== scene) top = top.parent;
      const k = top.type + ':' + top.children.length + '@' + top.position.x.toFixed(0) + ',' + top.position.z.toFixed(0);
      by.set(k, (by.get(k) || 0) + (Array.isArray(o.material) ? o.material.length : 1));
      if (params.get('gk') && k.startsWith(params.get('gk'))) { const d = (o.type + '/' + (o.geometry?.type || '') + '/' + (o.material?.type || '') + '/' + (o.material?.color?.getHexString?.() || '') + '/p' + (o.parent?.type || '') + o.parent?.children.length); by.set('  ' + d, (by.get('  ' + d) || 0) + 1); }
    });
    document.documentElement.dataset.frc = [...by].sort((a, b) => b[1] - a[1]).slice(0, 60).map((x) => x[1] + ' ' + x[0]).join(' ; ');
  }
  if (STATS) document.documentElement.dataset.stats = `calls=${renderer.info.render.calls} tris=${renderer.info.render.triangles} geos=${renderer.info.memory.geometries} tex=${renderer.info.memory.textures} lodOff=${lod.filter((e) => e.off).length}/${lod.length} sm=${renderer.shadowMap.needsUpdate} mode=${app.mode}`;
}
let frameN = 0;

setLoading('Loading', 2);
setTimeout(async () => {
  try {
    await build();
    app.savedFog = scene.fog;
    await setupButtons();
    $('loading').classList.add('hidden');
    $('menu-buttons').classList.remove('hidden');
    renderer.setAnimationLoop(frame);
    window.__ready = true;
    if (params.get('shot')) { app.shot = params.get('shot'); $('overlay').classList.add('hidden'); }
    if (params.get('mode') === 'quick') app.gameMode = 'quick';
    if (params.get('autostart') === 'desktop') startGame('desktop');
    if (params.get('arpreview')) { app.gameMode = 'quick'; startGame('desktop'); setARView(true); resetRound(); if (params.get('yaw')) app.input.yaw = Number(params.get('yaw')); }
    if (params.get('leafy')) { const g = app.guide; g.greetT = 0; g.say('Trees clean our air and are home to birds and insects (SDG 15).'); g.hoverT = 1e9; g.moveDir.set(0, 0, 1); }
    if (params.get('selftest')) { app.noRender = true; selfTest(); }
    if (params.get('census')) {
      const rows = [];
      let totalM = 0, totalT = 0;
      for (const top of scene.children) {
        let n = 0, tri = 0;
        top.traverse((o) => {
          if (!(o.isMesh || o.isPoints || o.isSprite) || !o.visible) return;
          n++;
          const g = o.geometry; if (!g) return;
          const c = (g.index ? g.index.count : g.attributes.position.count) / 3;
          tri += c * (o.isInstancedMesh ? o.count : 1);
        });
        totalM += n; totalT += tri;
        rows.push([n, Math.round(tri), top.type + ':' + (top.name || '') + ':' + (top.children.length) + ':' + top.position.x.toFixed(0) + ',' + top.position.z.toFixed(0) + (top.isMesh ? ':' + top.geometry.type + ':' + (top.count ?? '') + ':' + (top.geometry.attributes.position.count) + ':' + top.material.type + ':' + (top.material.color ? top.material.color.getHexString() : '') : '')]);
      }
      rows.sort((a, b) => (params.get('census') === 'n' ? b[0] - a[0] : b[1] - a[1]));
      document.documentElement.dataset.census = `meshes=${totalM} tris=${Math.round(totalT)} || ` + rows.slice(0, 25).map((r) => r.join('/')).join(' ; ');
    }
  } catch (e) {
    console.error(e);
    setLoading('Error: ' + e.message);
    window.__error = e.stack || String(e);
    document.documentElement.dataset.err = (document.documentElement.dataset.err || '') + ' | build: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' ');
  }
}, 30);

// ---------- automated play-through (dev check: ?selftest=1) ----------
async function selfTest() {
  renderer.shadowMap.needsUpdate = false; // no rendering here: let distance culling run as in a real game
  const log = [];
  const push0 = log.push.bind(log);
  log.push = (x) => { push0(x); document.documentElement.dataset.test = log.join(' | '); };
  const wait = async (ms) => { for (let k = 0; k < ms; k += 33) { simT += 0.033; step(0.033, simT); } await new Promise((r) => setTimeout(r, 0)); };
  const desk = app.input.desk;
  const sortAll = async (mistake) => {
    app.station.startSort();
    for (let k = 0; k < 200 && app.station.state === 'sort'; k++) {
      await wait(300);
      const it = app.station.items.find((i) => i.state === 'tray');
      if (!it) continue;
      app.station.grab(it, desk);
      let idx = BINS.findIndex((b) => b.id === it.def.bin);
      if (mistake && !app.__mistake) { app.__mistake = true; idx = (idx + 1) % 4; }
      app.station.tossTo(desk, idx);
    }
    await wait(1500);
  };
  try {
    log.push(`targets=${app.targets.length} worldObjs=${worldObjs.length}`);
    startGame('desktop');
    await wait(600);
    log.push(`spawn y=${player.position.y.toFixed(2)} at ${player.position.x.toFixed(1)},${player.position.z.toFixed(1)}`);
    // bridge walkable + height
    const by = app.terrain.groundY(L.bridge.x, L.bridge.z), bs = app.terrain.canStand(L.bridge.x, L.bridge.z);
    log.push(`bridge y=${by.toFixed(2)} stand=${bs}`);
    // house: walk inside via teleport, panel read
    app.input.teleportTo(L.house.x + 3.5, L.house.z);
    await wait(900);
    log.push(`house inside=${app.world.insideHouse(camWorld)} visited=${store.houseVisited} y=${player.position.y.toFixed(2)}`);
    app.world.housePanels[0].panel.userData.interact.onSelect(desk);
    app.world.housePanels[16].panel.userData.interact.onSelect(desk);
    log.push(`goals after panels=${store.goals.size}`);
    // apples: pluck one + shake one tree
    const tr = app.apples.trees[0];
    tr.apples[0].hit.userData.interact.onSelect(desk);
    const shakeT = app.targets.find((o) => /Shake the apple/.test(o.userData.interact.hint || ''));
    shakeT.userData.interact.onSelect(desk);
    await wait(2500);
    log.push(`apples=${store.apples} coins=${store.coins}`);
    // boat ride (short)
    app.world.ride.dur = 3;
    const boatT = app.targets.find((o) => /Ride the boat/.test(o.userData.interact.hint || ''));
    boatT.userData.interact.onSelect(desk);
    await wait(1200);
    log.push(`riding=${app.world.ride.active} input=${app.input.riding}`);
    await wait(3500);
    log.push(`ride done=${!app.world.ride.active} rides=${store.boatRides}`);
    // nature interactions + litter
    for (const o of app.targets.slice()) { const i = o.userData.interact; if (/Shake the tree|Plant|windmill|campfire/.test(i.hint || '')) i.onSelect(desk, null); }
    await wait(1500);
    for (const it of app.quests.items) if (it.state === 'idle') it.hit.userData.interact.onSelect(desk);
    await wait(1200);
    log.push(`frames=${frameN}`);
    log.push(`collected=${store.collected}/${TOTAL_ITEMS} bag=${store.backpack.length} planted=${store.planted} trees=${store.treesShaken.size} coins=${store.coins}`);
    app.quickTeleport('station');
    await wait(800);
    await sortAll(true);
    log.push(`station=${app.station.state} correct=${store.sorted.correct} wrong=${store.sorted.wrong} coins=${store.coins}`);
    app.station.startRush();
    await wait(5000);
    log.push(`rush state=${app.station.state} items=${app.station.items.length}`);
    app.station.timeLeft = 0.1;
    await wait(1500);
    log.push(`after rush=${app.station.state}`);
    app.finish();
    await wait(800);
    log.push(`finished coins=${store.coins} lb=${loadLB().length}`);
    app.restart();
    await wait(800);
    log.push(`restart coins=${store.coins} idle=${app.quests.items.filter((i) => i.state === 'idle').length} goals=${store.goals.size}`);
    // quick arena mode
    app.gameMode = 'quick';
    app.restart();
    await wait(800);
    log.push(`quick bag=${store.backpack.length} nearStation=${app.station.nearStation(camWorld)}`);
    await sortAll(false);
    log.push(`quick sorted=${store.sorted.correct}/${store.sorted.correct + store.sorted.wrong} state=${app.station.state}`);
    // AR view toggle
    setARView(true); const hiddenN = worldObjs.filter((o) => !o.visible).length; setARView(false);
    log.push(`ar hides=${hiddenN}/${worldObjs.length} stationVisible=${app.station.root.visible}`);
    // full AR round (compact arena, no island targets)
    app.gameMode = 'quick'; setARView(true); resetRound(); await wait(800);
    const cp = camera.getWorldPosition(new THREE.Vector3());
    const b0 = app.station.bins[0];
    let islandHits = 0;
    for (let a = 0; a < 64; a++) { const d = new THREE.Vector3(Math.sin(a / 64 * 6.283), -0.2, Math.cos(a / 64 * 6.283)); const h = app.input.pick(cp, d.normalize()); if (h && !app.station.root.getObjectById(h.object.id) && h.object !== app.guide.hit) islandHits++; }
    await sortAll(false);
    log.push(`AR player=${cp.x.toFixed(1)},${cp.z.toFixed(1)} bin0=${b0.x},${b0.z.toFixed(1)} islandHits=${islandHits} sorted=${store.sorted.correct}/${store.sorted.correct + store.sorted.wrong} state=${app.station.state} portal=${app.station.portal.position.x.toFixed(1)}`);
    setARView(false); app.gameMode = 'adventure'; resetRound(); await wait(400);
    log.push(`after AR bin0=${app.station.bins[0].x},${app.station.bins[0].z.toFixed(1)} sbScale=${app.station.sb.scale.x}`);
    // Leafy: greets, then trails behind; tips wait for a hover
    const g = app.guide;
    const greetVis = g.bubble.visible;
    await wait(7000);
    const afterGreet = g.bubble.visible;
    g.say('Test tip'); await wait(100);
    const badge = g.badge.visible;
    for (let k = 0; k < 60; k++) { app.input.moveBy(0, -0.05); await wait(33); }
    const hd = camera.getWorldPosition(new THREE.Vector3()), f = camera.getWorldDirection(new THREE.Vector3());
    const toLeafy = g.root.position.clone().sub(hd); toLeafy.y = 0;
    const behind = toLeafy.normalize().dot(f.setY(0).normalize()) < 0;
    g.hit.userData.interact.onHover(); await wait(100);
    log.push(`leafy greet=${greetVis} afterGreet=${afterGreet} badge=${badge} behind=${behind} hoverCard=${g.bubble.visible} badgeAfter=${g.badge.visible} pointer=${g.pointer.visible}`);
    let off = 0; for (const e of lod) if (e.off) off++;
    log.push(`lod entries=${lod.length} culledNow=${off}`);
  } catch (e) { log.push('ERROR ' + e.message + ' ' + e.stack); }
  document.documentElement.dataset.test = log.join(' | ');
}
