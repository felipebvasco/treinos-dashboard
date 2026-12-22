// Gera docs/guia/Guia-de-setup.pdf a partir do Markdown.
//   CHROME=/caminho/do/chrome node scripts/guide-pdf.js
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const dir = fileURLToPath(new URL('../docs/guia/', import.meta.url));
const css = `@page{size:A4;margin:18mm 16mm}body{font:10.5pt/1.5 system-ui,sans-serif;color:#191919}
h1{font-size:22pt;margin:0 0 8pt}h2{font-size:14pt;margin:20pt 0 6pt;padding-top:8pt;border-top:2px solid #f47230;break-after:avoid}
table{border-collapse:collapse;width:100%;margin:8pt 0}tr,blockquote,img{break-inside:avoid}th,td{border:1px solid #ccc;padding:5pt 7pt;text-align:left;vertical-align:top}
th{background:#f3f3f3}blockquote{margin:8pt 0;padding:6pt 12pt;background:#fdeee6;border-radius:6pt}blockquote p{margin:0}
code{background:#f0f0f0;padding:1pt 3pt;border-radius:3pt}img{max-width:100%;border:1px solid #ddd;border-radius:6pt}li{margin:3pt 0}a{color:#a63f0c}`;
const html = `${dir}guia.tmp.html`;
writeFileSync(html, `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Guia de setup: Treinos Dashboard</title><style>${css}</style>${marked.parse(readFileSync(`${dir}GUIA-DE-SETUP.md`, 'utf8'))}</html>`);
try {
  execFileSync(process.env.CHROME || 'chromium', ['--headless', '--no-pdf-header-footer', `--print-to-pdf=${dir}Guia-de-setup.pdf`, `file://${html}`], { stdio: 'ignore' });
} finally {
  rmSync(html);
}
