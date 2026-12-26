/* 生成 index.html：复用原单文件的 head 骨架与 body 结构，改为外链样式 + ES Module 入口 */
import fs from 'node:fs';

const src = fs.readFileSync('../NB虚拟实验室.html', 'utf8').split(/\r?\n/);
const head = src.slice(0, 6).join('\n');          // <!doctype ... <style>
const body = src.slice(407, 555).join('\n');      // </style> 之后 ~ </script> 之前

const css = [
  'styles/base.css',
  'styles/chem.css',
  'styles/panels.css',
  'styles/phy.css',
  'styles/chem-fx.css'
].map(f => `  <link rel="stylesheet" href="${f}">`).join('\n');

const html = `${head.replace(/<style>\s*$/, '')}
${css}
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%232f6fed'/%3E%3Ctext x='16' y='22' font-size='15' font-weight='700' fill='%23fff' text-anchor='middle' font-family='Arial'%3ENB%3C/text%3E%3C/svg%3E">
</head>
${body}
<script type="module" src="src/main.js"></script>
</body>
</html>
`;

fs.writeFileSync('index.html', html);
console.log('index.html 行数=' + html.split('\n').length);
