/* opt/svg.js — 光热实验台的 SVG 分发器（v5.120 从 opt/core.js 拆出）：按当前模型挑场景渲染函数 */

import { O } from './core.js';
import { reflectScene, mirrorScene, refractScene, lensScene, pinholeScene, shadowScene, disperseScene, concaveScene, totScene } from './scenes-light.js';
import { thermoScene, meltScene, boilScene, heatScene, speedScene } from './scenes-heat.js';

export function optSVG() {
  const m = O.model;
  if (m === 'mirror') return mirrorScene();
  if (m === 'refract') return refractScene();
  if (m === 'lens') return lensScene();
  if (m === 'pinhole') return pinholeScene();
  if (m === 'shadow') return shadowScene();
  if (m === 'disperse') return disperseScene();
  if (m === 'concave') return concaveScene();
  if (m === 'totrefl') return totScene();
  if (m === 'thermo') return thermoScene();
  if (m === 'melt') return meltScene();
  if (m === 'boil') return boilScene();
  if (m === 'heatmix') return heatScene();
  if (m === 'specheat') return speedScene();
  return reflectScene();
}