/* phy3d/state3d.js — 3D 视图的共享可变状态（v5.120 从 phy3d/scene3d.js 拆出）
   相机、画布尺寸、canvas/raf/drag 等运行期句柄集中一处，供 geom3d / hand3d / scene3d 共用，
   避免拆分后各自持有一份副本。 */

const CAM0 = { yaw: -0.62, pitch: 0.62, dist: 26, f: 1.55, tx: 0, ty: 1.4, tz: 0.6 };

const S3 = {
  cam: Object.assign({}, CAM0),
  w: 700, h: 560, dpr: 1,
  cvs: null, ctx: null, raf: 0, rafId: 0, lastAt: 0, on: false, t0: 0,
  hintEl: null,
  drag: null,
  stat: { faces: 0, fps: 0, lastFpsAt: 0, frames: 0, handDone: 0, handFired: 0 }
};

export { S3, CAM0 };
