/* chem/weigh.js — 托盘天平：固体药品按质量精确取用（0.1 ~ 5.0 g） */
import { SP } from '../domain/chemdata.js';
import { $, num } from '../core/util.js';

const MAX = 5, MIN = 0.1, STEP = 0.1;
let box = null, onOK = null, curId = null, curMass = 2;

function weighBox() {
  if (box) return box;
  box = document.createElement('div');
  box.className = 'weigh-mask';
  box.innerHTML = `
    <div class="weigh-card" role="dialog" aria-label="称取固体药品">
      <div class="weigh-hd"><b>托盘天平 · 称取固体</b><button class="weigh-x" title="关闭">×</button></div>
      <div class="weigh-body">
        <svg class="weigh-svg" viewBox="0 0 220 96" aria-hidden="true">
          <rect x="26" y="76" width="168" height="8" rx="3" fill="#c3d2e0"/>
          <rect x="104" y="24" width="12" height="54" rx="3" fill="#d6e2ee"/>
          <path d="M110,24 L40,20 M110,24 L180,20" stroke="#c3d2e0" stroke-width="3" stroke-linecap="round" fill="none"/>
          <path d="M24,20 h32 l-6,14 h-20 z" fill="#e7eff7" stroke="#a9bccd" stroke-width="1.4"/>
          <path d="M164,20 h32 l-6,14 h-20 z" fill="#e7eff7" stroke="#a9bccd" stroke-width="1.4"/>
          <circle cx="110" cy="30" r="7" fill="none" stroke="#8fb0cc" stroke-width="2"/>
          <path d="M110,30 L106,26" stroke="#e06a6a" stroke-width="2" stroke-linecap="round"/>
          <ellipse class="w-pan-left" cx="40" cy="18" rx="14" ry="3" fill="none" stroke="#9db6cb" stroke-width="1.2"/>
          <ellipse class="w-pan-right" cx="180" cy="18" rx="14" ry="3" fill="none" stroke="#9db6cb" stroke-width="1.2"/>
        </svg>
        <div class="weigh-read"><b class="w-val">2.0</b><span>g</span></div>
        <div class="weigh-scale"><input class="w-range" type="range" min="${MIN}" max="${MAX}" step="${STEP}" value="2"></div>
        <div class="weigh-quick">
          <button data-m="0.5">0.5 g</button><button data-m="1">1.0 g</button>
          <button data-m="2">2.0 g</button><button data-m="3">3.0 g</button><button data-m="5">5.0 g</button>
        </div>
        <div class="weigh-tip">托盘天平精确到 0.1 g。称好后点台面上的容器加入，质量会影响反应物的量。</div>
      </div>
      <div class="weigh-ft"><button class="weigh-cancel">取消</button><button class="weigh-ok">确定并取用</button></div>
    </div>`;
  document.body.appendChild(box);
  const rng = box.querySelector('.w-range'), val = box.querySelector('.w-val');
  const sync = m => {
    curMass = Math.max(MIN, Math.min(MAX, Math.round(m * 10) / 10));
    rng.value = curMass;
    val.textContent = num(curMass, 1);
    box.querySelector('.w-pan-right').setAttribute('ry', 3 + curMass * 0.6);
    box.querySelector('.w-pan-right').setAttribute('opacity', 0.5 + curMass / 10);
  };
  rng.addEventListener('input', () => sync(+rng.value));
  box.querySelectorAll('.weigh-quick button').forEach(b => b.addEventListener('click', () => sync(+b.dataset.m)));
  box.querySelector('.weigh-ok').addEventListener('click', () => {
    const cb = onOK, id = curId, m = curMass;
    close();
    if (cb) cb(m, id);
  });
  box.querySelector('.weigh-cancel').addEventListener('click', close);
  box.querySelector('.weigh-x').addEventListener('click', close);
  box.addEventListener('click', e => { if (e.target === box) close(); });
  return box;
}

function close() {
  if (box) box.classList.remove('on');
  onOK = null; curId = null;
}

/** 打开称量框：askMass('caco3', (mass, id) => {...}) */
export function askMass(id, cb) {
  const b = weighBox();
  const sp = SP[id];
  if (!sp) return;
  curId = id; onOK = cb;
  b.querySelector('.weigh-hd b').textContent = '托盘天平 · 称取' + sp.n;
  b.querySelector('.weigh-tip').innerHTML =
    '托盘天平精确到 0.1 g。<b>' + sp.n + '</b>（' + sp.f + '）称好后点台面上的容器加入，质量会影响反应物的量。';
  b.querySelector('.w-range').value = curMass;
  b.querySelector('.w-val').textContent = num(curMass, 1);
  b.classList.add('on');
}
export function weighOpen() { return !!(box && box.classList.contains('on')); }
export function weighClose() { close(); }
