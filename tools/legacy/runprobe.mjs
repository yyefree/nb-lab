/* runprobe — 批量跑探针：node tools/runprobe.mjs 48 49 50 ... */
import { execFileSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
const nums = process.argv.slice(2);
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const budgets = { 48: 90000, 49: 60000, 50: 90000, 51: 90000, 52: 60000, 53: 90000, 54: 90000, 55: 90000, 57: 90000, 58: 180000, 59: 90000, 7: 420000, 95: 180000, 96: 300000, 97: 300000, 98: 300000, 99: 360000, 100: 420000, 101: 480000, 102: 540000, 103: 240000, 105: 240000, 107: 300000, 109: 300000, 111: 180000, 113: 240000, 114: 240000, 117: 240000, 118: 180000, 119: 240000, 122: 300000, 124: 420000, 125: 240000, 126: 480000, 127: 480000, 130: 480000, 132: 540000, 133: 600000, 134: 600000 };
for (const n of nums) {
  execFileSync('node', n === '7' ? ['tools/mkprobe7.mjs', 'dist/物化实验室.html'] : ['tools/mkprobe' + n + '.mjs'], { stdio: 'pipe' });
  const file = n === '7' ? '_probe7.html' : 'probe' + n + '.html';
  const url = 'http://localhost:5199/' + (n === '7' ? '_probe7.html' : 'probe' + n + '.html');
  const out = path.join(process.cwd(), '_rp' + n + '.txt');
  const ud = '--user-data-dir=' + path.join(process.env.TEMP, 'g' + Math.random().toString(36).slice(2));
  const args = ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--hide-scrollbars', ud,
    '--window-size=1500,940', '--virtual-time-budget=' + (budgets[n] || 120000), '--dump-dom', url];
  await new Promise(res => spawn(chrome, args, { stdio: ['ignore', fs.openSync(out, 'w'), 'ignore'] }).on('exit', res));
  const t = fs.readFileSync(out, 'utf8');
  const i = t.lastIndexOf('<pre id="T"');
  let s = i >= 0 ? t.slice(i) : '';
  const a = s.indexOf('>') + 1, b = s.indexOf('</pre>');
  s = i >= 0 ? s.slice(a, b) : '(no T) ' + t.length;
  console.log('=== probe' + n + ' ===\n' + s.slice(-1500) + '\n');
}



