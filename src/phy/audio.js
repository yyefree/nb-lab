/* phy/audio.js — 通断挡蜂鸣音（WebAudio 方波，导通时连续响、断开立即停） */

let ctx = null;
let osc = null;
let gain = null;
let armed = false;      /* 需要用户手势后才能出声 */

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC(); } catch (e) { return null; }
  return ctx;
}

/* 浏览器要求用户交互后才能播放声音：首次指针按下时解锁 */
function arm() {
  if (armed) return;
  armed = true;
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', arm, { once: true, passive: true });
  document.addEventListener('keydown', arm, { once: true });
}

function startBeep() {
  const c = ensureCtx();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  if (osc) return;
  osc = c.createOscillator();
  gain = c.createGain();
  osc.type = 'square';
  osc.frequency.value = 2200;      /* 常见通断挡蜂鸣频率 */
  gain.gain.value = 0.0;
  osc.connect(gain); gain.connect(c.destination);
  osc.start();
  /* 轻微渐入，避免爆音 */
  gain.gain.linearRampToValueAtTime(0.05, c.currentTime + 0.012);
}

function stopBeep() {
  if (!osc) return;
  const o = osc, g = gain, c = ctx;
  osc = null; gain = null;
  try {
    if (c) {
      g.gain.cancelScheduledValues(c.currentTime);
      g.gain.linearRampToValueAtTime(0.0, c.currentTime + 0.02);
      o.stop(c.currentTime + 0.03);
    } else o.stop();
  } catch (e) { /* 已停止 */ }
}

/* 由渲染层每帧调用：on=true 持续蜂鸣，on=false 静音 */
function syncBeep(on) {
  if (on) startBeep(); else stopBeep();
}

export { syncBeep };
