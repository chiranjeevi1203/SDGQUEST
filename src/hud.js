// HUD: HTML overlay on desktop/mobile, wrist panel + floating toast in VR.
import * as THREE from 'three';
import { makeCanvas, toTexture, roundRect, wrapText, FONT, EMOJI, fillRich, TITLE, plainText, richHTML } from './utils.js?v=202612051148';
import { TOTAL_ITEMS } from './quests.js?v=202612051148';
import { iconURL } from './icons.js?v=202612051148';

const $ = (id) => document.getElementById(id);

export class HUD {
  constructor(app) {
    this.app = app;
    this.el = {
      hud: $('hud'), coins: $('hud-coins'), goals: $('hud-goals'), bag: $('hud-bag'),
      objective: $('objective'), toast: $('toast'), hint: $('hint'), crosshair: $('crosshair'),
      rush: $('rush'), rushTime: $('rush-time'), rushCombo: $('rush-combo'),
    };
    this.toastT = 0;
    this.dirty = true;
    app.store.listeners.add(() => { this.dirty = true; this.bump(); });

    // VR toast attached to the camera
    const [c, g] = makeCanvas(1024, 200);
    this.tCanvas = c; this.tCtx = g; this.tTex = toTexture(c);
    this.vrToast = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.166), new THREE.MeshBasicMaterial({ map: this.tTex, transparent: true, depthTest: false }));
    this.vrToast.position.set(0, -0.3, -1.25);
    this.vrToast.renderOrder = 40;
    this.vrToast.visible = false;
    app.camera.add(this.vrToast);

    // VR wrist panel
    const [wc, wg] = makeCanvas(512, 320);
    this.wCanvas = wc; this.wCtx = wg; this.wTex = toTexture(wc);
    this.wrist = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.125), new THREE.MeshBasicMaterial({ map: this.wTex, transparent: true }));
    this.wrist.position.set(0, 0.07, 0.09);
    this.wrist.rotation.x = -1.0;
    this.wrist.renderOrder = 35;
    this.objectiveText = '';
    this.game = null;
  }

  attachWrist(grip) { grip.add(this.wrist); }

  bump() {
    const c = this.el.coins.parentElement;
    c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
  }

  toast(text, color = '#3a9d4f', dur = 3.4) {
    this.el.toast.innerHTML = richHTML(text, iconURL);
    this.el.toast.style.setProperty('--accent', color);
    this.el.toast.classList.add('show');
    this.toastT = dur;
    // VR version
    const g = this.tCtx, W = 1024, H = 200;
    g.clearRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(30,52,70,0.94)'); gr.addColorStop(1, 'rgba(14,26,40,0.94)');
    g.fillStyle = gr; roundRect(g, 6, 6, W - 12, H - 12, 44); g.fill();
    g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,0.75)'; roundRect(g, 8, 8, W - 16, H - 16, 42); g.stroke();
    g.fillStyle = color; roundRect(g, 22, 30, 16, H - 60, 8); g.fill();
    g.fillStyle = '#ffffff'; g.font = `600 40px ${FONT}`; g.textBaseline = 'middle';
    wrapText(g, text, 62, plainText(text).length > 46 ? 72 : 100, W - 110, 54, 2);
    this.tTex.needsUpdate = true;
    this.vrToast.visible = this.app.renderer.xr.isPresenting;
    this.vrT = dur;
  }

  setObjective(text) {
    if (text === this.objectiveText) return;
    this.objectiveText = text;
    this.el.objective.innerHTML = text ? richHTML(text, iconURL) : '';
    this.el.objective.style.opacity = text ? 1 : 0;
    this.dirty = true;
  }

  setHint(text) {
    if (this.hintText === text) return;
    this.hintText = text;
    this.el.hint.innerHTML = text ? richHTML(text, iconURL) : '';
    this.el.hint.style.opacity = text ? 1 : 0;
    this.el.crosshair.classList.toggle('active', !!text);
  }

  setGame(info) {
    const key = info ? `${info.time}|${info.combo}` : '';
    if (key === this.gameKey) return;
    this.gameKey = key;
    this.game = info;
    this.el.rush.classList.toggle('hidden', !info);
    if (info) { this.el.rushTime.textContent = info.time; this.el.rushCombo.textContent = info.combo; }
    this.dirty = true;
  }

  show(on) { this.el.hud.classList.toggle('hidden', !on); this.el.objective.classList.toggle('hidden', !on); }

  update(dt) {
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.el.toast.classList.remove('show'); }
    if (this.vrT > 0) {
      this.vrT -= dt;
      this.vrToast.visible = this.app.renderer.xr.isPresenting && this.vrT > 0;
      this.vrToast.material.opacity = Math.min(1, this.vrT * 3);
    }
    if (!this.dirty) return;
    this.dirty = false;
    const s = this.app.store;
    this.el.coins.textContent = s.coins;
    this.el.goals.textContent = s.goals.size;
    this.el.bag.textContent = `${s.backpack.length}`;
    // wrist
    const g = this.wCtx, W = 512, H = 320;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(16,30,46,0.94)'; roundRect(g, 4, 4, W - 8, H - 8, 34); g.fill();
    g.lineWidth = 6; g.strokeStyle = '#ffd23f'; roundRect(g, 6, 6, W - 12, H - 12, 32); g.stroke();
    g.textBaseline = 'middle';
    g.font = `56px ${TITLE}`; g.fillStyle = '#ffd23f'; fillRich(g, `{coin} ${s.coins}`, 30, 62);
    g.font = `40px ${TITLE}`; g.fillStyle = '#ffffff';
    fillRich(g, `{goal} ${s.goals.size}/17`, 30, 130);
    fillRich(g, `{bag} ${s.backpack.length}  (${s.collected}/${TOTAL_ITEMS})`, 230, 130);
    if (this.game) { g.fillStyle = '#ffb347'; fillRich(g, `{timer} ${this.game.time}s  {flame}×${this.game.combo}`, 30, 190); }
    g.font = `600 28px ${FONT}`; g.fillStyle = '#d6ecff';
    wrapText(g, this.objectiveText || '', 30, this.game ? 250 : 200, W - 60, 34, 3);
    this.wTex.needsUpdate = true;
  }
}
