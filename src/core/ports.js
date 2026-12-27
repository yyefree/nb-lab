/* core/ports.js — 界面端口表（依赖倒置，v5.94）
   背景：chem/engine.js 需要「写日志 / 重绘画布 / 刷新属性卡 / 更新状态栏」，
   而这些实现在 chem/view.js 里；同时 view.js 又要用 engine 的几十个业务函数，
   于是 engine ↔ view 成了循环依赖（audit613 一直在报）。library.js 与 view.js
   之间同样有一对反向调用（renderChem ↔ refreshPickUI）。

   做法：engine 与 library 不再 import 上层，只调用这里登记的端口；
   view.js 在自己的模块体末尾把真实实现注册进来（bindPorts）。
   打单文件时端口是一个共享对象，注册顺序不影响：端口只在运行期（用户操作）被调用，
   那时所有模块都已求值完毕。
*/
const PORT = {
  logIt: () => { },
  renderChem: () => { },
  renderInspector: () => { },
  setStatus: () => { },
  refreshPickUI: () => { }
};

function bindPorts(patch) {
  if (!patch) return PORT;
  for (const k of Object.keys(PORT)) {
    if (typeof patch[k] === 'function') PORT[k] = patch[k];
  }
  return PORT;
}

export { PORT, bindPorts };
