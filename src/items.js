// Waste items + bins definitions and their little 3D models.
import * as THREE from 'three';
import { labelTexture } from './utils.js?v=202612051148';

export const BINS = [
  { id: 'organic', label: 'Organic', sub: 'Wet waste', color: '#2fa84f', icon: 'leaf' },
  { id: 'recycle', label: 'Recyclable', sub: 'Dry waste', color: '#2a7de1', icon: 'recycle' },
  { id: 'hazard', label: 'Hazardous', sub: 'Toxic waste', color: '#e0453a', icon: 'hazard' },
  { id: 'ewaste', label: 'E-Waste', sub: 'Electronics', color: '#f2b705', icon: 'plug' },
];
export const binById = Object.fromEntries(BINS.map((b) => [b.id, b]));

export const ITEMS = [
  { name: 'Banana Peel', bin: 'organic', shape: 'banana', tip: 'Food scraps turn into rich compost that feeds new plants.' },
  { name: 'Apple Core', bin: 'organic', shape: 'apple', tip: 'Fruit waste is organic, so it composts in a few weeks.' },
  { name: 'Vegetable Peels', bin: 'organic', shape: 'veg', tip: 'Peels and stalks make great compost for gardens.' },
  { name: 'Eggshells', bin: 'organic', shape: 'egg', tip: 'Crushed eggshells add calcium to compost.' },
  { name: 'Dry Leaves', bin: 'organic', shape: 'leaf', tip: 'Leaves are nature’s own compost: never burn them!' },
  { name: 'Plastic Bottle', bin: 'recycle', shape: 'bottle', tip: 'PET bottles can be recycled into clothes and new bottles.' },
  { name: 'Newspaper', bin: 'recycle', shape: 'paper', tip: 'Recycling 1 tonne of paper saves around 17 trees.' },
  { name: 'Cardboard Box', bin: 'recycle', shape: 'box', tip: 'Flatten cardboard so it is easier to recycle.' },
  { name: 'Aluminium Can', bin: 'recycle', shape: 'can', tip: 'Aluminium can be recycled forever without losing quality.' },
  { name: 'Glass Bottle', bin: 'recycle', shape: 'glass', tip: 'Glass is 100% recyclable, again and again.' },
  { name: 'Battery', bin: 'hazard', shape: 'battery', tip: 'Batteries leak toxic metals into soil and water.' },
  { name: 'Paint Can', bin: 'hazard', shape: 'paint', tip: 'Leftover paint and solvents are toxic chemicals.' },
  { name: 'Old Medicines', bin: 'hazard', shape: 'pills', tip: 'Expired medicines pollute water: return them safely.' },
  { name: 'CFL Bulb', bin: 'hazard', shape: 'bulb', tip: 'CFL bulbs contain mercury: never break or bin them.' },
  { name: 'Pesticide Spray', bin: 'hazard', shape: 'spray', tip: 'Pesticides poison soil, water and wildlife.' },
  { name: 'Old Phone', bin: 'ewaste', shape: 'phone', tip: 'Phones contain gold, copper and rare metals that can be recovered.' },
  { name: 'Charger & Cable', bin: 'ewaste', shape: 'charger', tip: 'Cables hold copper that can be recycled.' },
  { name: 'Old Laptop', bin: 'ewaste', shape: 'laptop', tip: 'E-waste is the fastest-growing waste stream on Earth.' },
  { name: 'Headphones', bin: 'ewaste', shape: 'headphones', tip: 'Give electronics to certified e-waste recyclers.' },
  { name: 'Computer Mouse', bin: 'ewaste', shape: 'mouse', tip: 'Electronics have circuit boards that need special recycling.' },
];

const matCache = {};
const mat = (color, o = {}) => {
  const key = color + JSON.stringify(o);
  return matCache[key] || (matCache[key] = new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.55, metalness: o.m ?? 0, transparent: !!o.o, opacity: o.o ?? 1, emissive: o.e ?? 0x000000 }));
};
function mesh(geo, color, o, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat(color, o));
  m.position.set(...pos); m.rotation.set(...rot);
  m.castShadow = true;
  return m;
}

function shapeModel(shape) {
  const g = new THREE.Group();
  const add = (...a) => g.add(mesh(...a));
  switch (shape) {
    case 'banana': {
      add(new THREE.TorusGeometry(0.09, 0.028, 8, 14, Math.PI * 0.95), '#f5d33a', {}, [0, 0.03, 0], [Math.PI / 2, 0, 0]);
      add(new THREE.TorusGeometry(0.07, 0.02, 6, 10, Math.PI * 0.7), '#e6c22e', {}, [0.02, 0.05, 0.03], [Math.PI / 2, 0, 1.2]);
      add(new THREE.SphereGeometry(0.02, 6, 4), '#5a3d1e', {}, [-0.09, 0.03, 0]);
      break;
    }
    case 'apple':
      add(new THREE.SphereGeometry(0.06, 12, 10), '#d8483a', {}, [0, 0.07, 0]);
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 10), '#f3e5b5', {}, [0, 0.07, 0]);
      add(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 4), '#5a3d1e', {}, [0, 0.14, 0]);
      break;
    case 'veg':
      for (let i = 0; i < 3; i++) add(new THREE.IcosahedronGeometry(0.06, 0), i ? '#7bc043' : '#f08a24', { r: 0.8 }, [Math.cos(i * 2) * 0.05, 0.05, Math.sin(i * 2) * 0.05], [i, i * 2, 0]);
      break;
    case 'egg':
      add(new THREE.SphereGeometry(0.045, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), '#f6efe2', {}, [0, 0.03, 0], [Math.PI, 0, 0.3]);
      add(new THREE.SphereGeometry(0.04, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), '#efe2cc', {}, [0.07, 0.03, 0.02], [Math.PI, 0, -0.4]);
      break;
    case 'leaf':
      for (let i = 0; i < 3; i++) add(new THREE.IcosahedronGeometry(0.07, 0), ['#d9822b', '#c8552a', '#e6b13a'][i], {}, [i * 0.05 - 0.05, 0.02 + i * 0.01, (i % 2) * 0.04], [0, i, 0]);
      g.children.forEach((c) => c.scale.set(1, 0.18, 0.6));
      break;
    case 'bottle':
      add(new THREE.CylinderGeometry(0.045, 0.045, 0.17, 14), '#9ad4f5', { o: 0.75, r: 0.1 }, [0, 0.085, 0]);
      add(new THREE.CylinderGeometry(0.02, 0.045, 0.05, 14), '#9ad4f5', { o: 0.75, r: 0.1 }, [0, 0.195, 0]);
      add(new THREE.CylinderGeometry(0.022, 0.022, 0.025, 10), '#2a7de1', {}, [0, 0.232, 0]);
      add(new THREE.CylinderGeometry(0.046, 0.046, 0.05, 14), '#ffffff', {}, [0, 0.09, 0]);
      break;
    case 'paper':
      add(new THREE.BoxGeometry(0.24, 0.03, 0.17), '#ebe6d9', {}, [0, 0.015, 0]);
      add(new THREE.BoxGeometry(0.16, 0.005, 0.03), '#555555', {}, [-0.02, 0.033, -0.05]);
      add(new THREE.BoxGeometry(0.1, 0.005, 0.06), '#9aa6b2', {}, [0.05, 0.033, 0.03]);
      break;
    case 'box':
      add(new THREE.BoxGeometry(0.2, 0.15, 0.16), '#c08a52', { r: 0.9 }, [0, 0.075, 0]);
      add(new THREE.BoxGeometry(0.205, 0.01, 0.04), '#d9b98a', {}, [0, 0.152, 0]);
      break;
    case 'can':
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 16), '#cfd6dc', { m: 0.8, r: 0.25 }, [0, 0.06, 0]);
      add(new THREE.CylinderGeometry(0.0355, 0.0355, 0.06, 16), '#d63a3a', {}, [0, 0.06, 0]);
      break;
    case 'glass':
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.15, 14), '#3a8f4a', { o: 0.8, r: 0.1 }, [0, 0.075, 0]);
      add(new THREE.CylinderGeometry(0.016, 0.04, 0.07, 14), '#3a8f4a', { o: 0.8, r: 0.1 }, [0, 0.185, 0]);
      break;
    case 'battery':
      add(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 12), '#222222', {}, [0, 0.05, 0]);
      add(new THREE.CylinderGeometry(0.0255, 0.0255, 0.035, 12), '#e9a23b', {}, [0, 0.08, 0]);
      add(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 8), '#d0d0d0', { m: 0.8 }, [0, 0.105, 0]);
      break;
    case 'paint':
      add(new THREE.CylinderGeometry(0.065, 0.065, 0.1, 16), '#c9d1d8', { m: 0.6, r: 0.35 }, [0, 0.05, 0]);
      add(new THREE.CylinderGeometry(0.066, 0.066, 0.015, 16), '#7d4bd1', {}, [0, 0.105, 0]);
      add(new THREE.BoxGeometry(0.04, 0.03, 0.002), '#7d4bd1', {}, [0, 0.08, 0.066]);
      break;
    case 'pills':
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 12), '#f08a24', { o: 0.85 }, [0, 0.045, 0]);
      add(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 12), '#ffffff', {}, [0, 0.1, 0]);
      add(new THREE.CapsuleGeometry(0.012, 0.025, 4, 8), '#e94b5a', {}, [0.06, 0.012, 0.03], [0, 0, Math.PI / 2]);
      break;
    case 'bulb':
      add(new THREE.CylinderGeometry(0.022, 0.03, 0.05, 12), '#eeeeee', {}, [0, 0.025, 0]);
      for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.025, 0.009, 6, 12), '#fffbe8', { e: 0x444433 }, [0, 0.06 + i * 0.025, 0], [Math.PI / 2, 0, 0]);
      break;
    case 'spray':
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.17, 14), '#2f9e44', {}, [0, 0.085, 0]);
      add(new THREE.CylinderGeometry(0.02, 0.03, 0.03, 10), '#eeeeee', {}, [0, 0.185, 0]);
      add(new THREE.BoxGeometry(0.03, 0.02, 0.02), '#222222', {}, [0.015, 0.205, 0]);
      break;
    case 'phone':
      add(new THREE.BoxGeometry(0.075, 0.012, 0.15), '#1e1e24', { r: 0.3 }, [0, 0.006, 0]);
      add(new THREE.PlaneGeometry(0.066, 0.135), '#3a6ea8', { e: 0x0a1a33, r: 0.1 }, [0, 0.0125, 0], [-Math.PI / 2, 0, 0]);
      break;
    case 'charger':
      add(new THREE.BoxGeometry(0.05, 0.04, 0.05), '#f2f2f2', {}, [0, 0.02, 0]);
      add(new THREE.TorusGeometry(0.06, 0.006, 5, 20), '#f2f2f2', {}, [0.06, 0.006, 0], [Math.PI / 2, 0, 0]);
      break;
    case 'laptop':
      add(new THREE.BoxGeometry(0.28, 0.016, 0.2), '#9aa3ad', { m: 0.5, r: 0.35 }, [0, 0.008, 0]);
      add(new THREE.BoxGeometry(0.28, 0.18, 0.012), '#9aa3ad', { m: 0.5, r: 0.35 }, [0, 0.1, -0.1], [-0.3, 0, 0]);
      add(new THREE.PlaneGeometry(0.25, 0.15), '#2b4c7e', { e: 0x0a1a33 }, [0, 0.1, -0.092], [-0.3, 0, 0]);
      break;
    case 'headphones':
      add(new THREE.TorusGeometry(0.075, 0.012, 6, 16, Math.PI), '#333333', {}, [0, 0.03, 0]);
      for (const s of [1, -1]) add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), '#e0453a', {}, [s * 0.075, 0.03, 0], [0, 0, Math.PI / 2]);
      g.rotation.x = 0;
      break;
    case 'mouse':
      add(new THREE.SphereGeometry(0.04, 12, 8), '#7a838c', { r: 0.4 }, [0, 0.02, 0]);
      g.children[0].scale.set(1, 0.55, 1.5);
      add(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4), '#333333', {}, [0, 0.01, -0.11], [Math.PI / 2, 0, 0]);
      break;
    default:
      add(new THREE.BoxGeometry(0.12, 0.12, 0.12), '#888888', {}, [0, 0.06, 0]);
  }
  return g;
}

const templates = new Map();
const labelMats = new Map();
// Returns a fresh group: model scaled up a bit for readability + floating label (named 'label').
export function makeItemModel(def, { scale = 1.6, label = true } = {}) {
  if (!templates.has(def.shape)) templates.set(def.shape, shapeModel(def.shape));
  const g = new THREE.Group();
  const model = templates.get(def.shape).clone();
  model.scale.setScalar(scale);
  model.name = 'model';
  g.add(model);
  if (label) {
    if (!labelMats.has(def.name)) labelMats.set(def.name, new THREE.SpriteMaterial({ map: labelTexture('', def.name, { w: 384, h: 92, fontSize: 44, pill: 'rgba(20,34,52,0.88)' }), depthWrite: false }));
    const s = new THREE.Sprite(labelMats.get(def.name));
    s.scale.set(0.44, 0.105, 1);
    s.position.y = 0.42;
    s.name = 'label';
    g.add(s);
  }
  return g;
}

export function shuffled(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
