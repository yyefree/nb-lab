/* fix598b.mjs — 审查后的两处小修 */
import fs from 'fs';
const jobs = [
  // ① 两挡加热的高温挡电阻显示改用钳制后的真实值（输入 0 或负数时不再显示 0.0 Ω）
  ['src/phy/gear.js', [
    ['只剩 ${gearR1(GEAR.g.r1)} Ω', '只剩 ${gearR1(g.hi.R)} Ω'],
  ]],
  // ② 灯丝温升循环：物理视图不在前台时只重解电路、不做整幅重绘（省 CPU，数值不变）
  ['src/phy/ui.js', [
    ["if (P.parts.some(p => p.type === 'bulbt' && !p.props.burned)) { P.res = solveCircuit(); renderPhy(); }",
     "if (P.parts.some(p => p.type === 'bulbt' && !p.props.burned)) {\n      P.res = solveCircuit();\n      const vp = document.getElementById('view-phy');\n      if (!document.hidden && vp && vp.classList.contains('active')) renderPhy();\n    }"],
  ]],
];
for (const [f, pairs] of jobs) {
  let t = fs.readFileSync(f, 'utf8');
  for (const [a, b] of pairs) {
    if (!t.includes(a)) { console.log('MISS', f, JSON.stringify(a.slice(0, 50))); continue; }
    t = t.split(a).join(b);
  }
  fs.writeFileSync(f, t);
  console.log('patched', f);
}
