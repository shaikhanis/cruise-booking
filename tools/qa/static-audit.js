/**
 * Static architecture audit (dev-only, no browser needed).
 *
 * Usage:  node tools/qa/static-audit.js
 *
 * Checks every HTML page for the project rules:
 *   - stylesheets: vendor libraries + css/common.css + (optional) css/<page>.css only
 *   - scripts:     vendor libraries + js/common.js  + (optional) js/<page>.js only, all `defer`
 *   - every local href/src points to a file that exists
 *   - no inline <script> code, no inline style="" attributes, no native <select>
 * and every file in js/ for:
 *   - no fetch / XMLHttpRequest / $.ajax / axios / WebSocket
 *   - no localStorage / sessionStorage
 *   - exactly one $(document).ready(...) block
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const VENDOR_CSS = ['assets/library/bootstrap/bootstrap.min.css', 'assets/library/owl-carousel/owl.carousel.min.css'];
const VENDOR_JS = ['assets/library/jquery/jquery.js', 'assets/library/bootstrap/bootstrap.bundle.min.js', 'assets/library/owl-carousel/owl.carousel.min.js'];

const problems = [];
const report = [];

function pagesList() {
  const pages = ['index.html', '404.html'];
  fs.readdirSync(path.join(ROOT, 'pages')).filter((name) => name.endsWith('.html')).forEach((name) => pages.push('pages/' + name));
  return pages;
}

// Resolve a reference from a page to a project path (without query/hash)
function resolve(page, ref) {
  const clean = ref.split('#')[0].split('?')[0];
  return path.posix.normalize(path.posix.join(path.posix.dirname(page), clean));
}

pagesList().forEach((page) => {
  const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
  const pageName = page === 'index.html' ? 'index' : path.basename(page, '.html');
  const css = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"/g)].map((m) => resolve(page, m[1]));
  const scripts = [...html.matchAll(/<script([^>]*)><\/script>/g)].map((m) => ({ attrs: m[1], src: resolve(page, (m[1].match(/src="([^"]+)"/) || [])[1] || '') }));

  // Stylesheets
  const siteCss = css.filter((file) => VENDOR_CSS.indexOf(file) === -1);
  if (siteCss[0] !== 'css/common.css' || siteCss.length > 2 || (siteCss[1] && siteCss[1] !== 'css/' + pageName + '.css')) {
    problems.push(page + ': stylesheets ' + siteCss.join(', '));
  }

  // Scripts
  const siteJs = scripts.map((script) => script.src).filter((file) => VENDOR_JS.indexOf(file) === -1);
  if (siteJs[0] !== 'js/common.js' || siteJs.length > 2 || (siteJs[1] && siteJs[1] !== 'js/' + pageName + '.js')) {
    problems.push(page + ': scripts ' + siteJs.join(', '));
  }
  scripts.filter((script) => !/\sdefer\b/.test(script.attrs)).forEach((script) => problems.push(page + ': script without defer ' + script.src));
  if (/<script(?![^>]*\ssrc=)[^>]*>/.test(html)) {
    problems.push(page + ': inline <script> block');
  }
  if (/\sstyle="/.test(html)) {
    problems.push(page + ': inline style attribute');
  }
  // Dropdowns are the site's own component (.tc-select[data-select]), never a native <select>
  if (/<select[\s>]/.test(html)) {
    problems.push(page + ': native <select> (use the .tc-select[data-select] dropdown)');
  }
  // Dates use the custom calendar (.tc-datepicker[data-datepicker]), never the browser's date input
  if (/type="(date|datetime-local|month|week)"/.test(html)) {
    problems.push(page + ': native date input (use the .tc-datepicker[data-datepicker] calendar)');
  }

  // Local links and assets must exist
  const refs = [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1])
    .filter((ref) => !/^(https?:|mailto:|tel:|#|data:|\/\/)/.test(ref));
  refs.forEach((ref) => {
    const target = resolve(page, ref);
    if (!fs.existsSync(path.join(ROOT, target))) {
      problems.push(page + ': missing ' + ref);
    }
  });

  report.push(page.padEnd(34) + ' css: ' + siteCss.join(' + ').padEnd(48) + ' js: ' + siteJs.join(' + '));
});

fs.readdirSync(path.join(ROOT, 'js')).forEach((name) => {
  const code = fs.readFileSync(path.join(ROOT, 'js', name), 'utf8');
  const withoutComments = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  [/\bfetch\s*\(/, /XMLHttpRequest/, /\$\.ajax|\$\.get\(|\$\.post\(|\.load\(/, /\baxios\b/, /new WebSocket/, /localStorage/, /sessionStorage/].forEach((pattern) => {
    if (pattern.test(withoutComments)) {
      problems.push('js/' + name + ': uses ' + pattern);
    }
  });
  const readyBlocks = (withoutComments.match(/\$\(document\)\.ready\(/g) || []).length;
  if (readyBlocks !== 1) {
    problems.push('js/' + name + ': ' + readyBlocks + ' $(document).ready blocks');
  }
});

console.log(report.join('\n'));
console.log(problems.length ? '\nProblems:\n  ' + problems.join('\n  ') : '\nStatic audit passed');
process.exitCode = problems.length ? 1 : 0;
