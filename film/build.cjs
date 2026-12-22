// node film/build.cjs <folder>  — a copy of the page plus the film block, with finer grain for video
const fs = require('fs'), path = require('path'), out = process.argv[2], here = path.join(__dirname, '..');
fs.mkdirSync(out, { recursive: true }); for (const f of ['index.html', 'style.css', 'js']) fs.cpSync(path.join(here, f), path.join(out, f), { recursive: true });
const m = path.join(out, 'js/main.js'), p = path.join(out, 'js/post.js'), g = fs.readFileSync(p, 'utf8');
if (g.split('*.022;gl_FragColor').length !== 2) throw new Error('grain setting not found in post.js');
fs.writeFileSync(p, g.replace('*.022;gl_FragColor', '*.009;gl_FragColor'));
fs.writeFileSync(m, fs.readFileSync(m, 'utf8').trimEnd() + '\n\n' + fs.readFileSync(path.join(__dirname, 'film.js'), 'utf8'));
