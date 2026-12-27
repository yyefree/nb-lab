import fs from 'node:fs';
const V = 'v20261227-131610';
const SEM = '2026.1227.131610';
const fix = (p, re, to) => {
  let t = fs.readFileSync(p, 'utf8');
  const n = t.replace(re, to);
  if (n === t) console.log('!! 未替换', p); else { fs.writeFileSync(p, n); console.log('ok', p); }
};
fix('index.html', /v20\d{6}-\d{6}/, V);
fix('src/main.js', /version: 'v20\d{6}-\d{6}'/, `version: '${V}'`);
fix('package.json', /"version": "[^"]+"/, `"version": "${SEM}"`);
fix('README.md', /^# 物化实验室 · v20\d{6}-\d{6}/m, `# 物化实验室 · ${V}`);

