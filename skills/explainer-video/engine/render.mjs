/* node render.mjs <videoDir> <chapter> lint | sheet [step] [from] [to] | frame t.. | final [workers] */
import p from 'puppeteer-core'; import {spawn, execFileSync} from 'child_process'; import fs from 'fs'; import path from 'path';
const [,, dir, ch, mode, ...a] = process.argv, KIT = path.dirname(new URL(import.meta.url).pathname), V = path.resolve(dir), B = path.join(V, 'build'), FPS = 30;
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => fs.existsSync(f)); if (!CHROME) throw Error('Chrome not found: set CHROME');
fs.mkdirSync(B, {recursive: true}); const TL = JSON.parse(fs.readFileSync(path.join(B, ch + '.json')));
const js = f => `<script src="file://${f}"></script>`, html = path.join(B, ch + '.html');
fs.writeFileSync(html, `<!DOCTYPE html><meta charset=utf8><base href="file://${KIT}/"><link rel=stylesheet href="style.css"><body><div id=bg></div><div id=stage></div>${js(KIT + '/node_modules/gsap/dist/gsap.min.js')}${js(KIT + '/node_modules/gsap/dist/MotionPathPlugin.min.js')}<script>window.TL=${JSON.stringify(TL)}</script>${fs.existsSync(path.join(V, 'map.js')) ? js(path.join(V, 'map.js')) : ''}${js(KIT + '/engine.js')}<script>window.READY=Promise.all(['16px Inter','16px Mono','16px Head'].map(f=>document.fonts.load(f)))</script><script>READY.then(()=>{const s=document.createElement('script');s.src='file://${V}/${ch}.js';s.onload=()=>{autocam();seek(0);window.OK=1};document.body.appendChild(s)})</script>`);
async function open() {
  const b = await p.launch({executablePath: CHROME, args: ['--allow-file-access-from-files', '--hide-scrollbars', '--force-color-profile=srgb']}), g = await b.newPage(); let bad = false;
  g.on('pageerror', e => { console.error('PAGE', e.message, (e.stack || '').split('\n')[1]); bad = true; }); g.on('console', m => m.type() === 'error' && console.error('CONSOLE', m.text()));
  await g.setViewport({width: 1920, height: 1080}); await g.goto('file://' + html);
  try { await g.waitForFunction('window.OK', {timeout: 90000}); } catch { bad = true; } if (bad) { await b.close(); process.exit(1); }
  return [b, g, await g.createCDPSession()];
}
const N = Math.round(TL.dur * FPS), go = async (g, from, to) => { for (let t = from; t < to; t += .25) await g.evaluate(x => seek(x), t); };
const shot = async (c, o) => Buffer.from((await c.send('Page.captureScreenshot', o)).data, 'base64');
if (mode === 'lint') { const [b, g] = await open(), seen = {}; for (let t = 0; t < TL.dur; t += .5) for (const m of await g.evaluate(x => { seek(x); return lint(); }, t)) (seen[m] ??= []).push(t); for (const [m, v] of Object.entries(seen)) if (v.length > 1) console.log(`${ch} ${v[0]}-${v.at(-1)}s ${m}`); console.log(ch, 'lint done'); await b.close(); }
if (mode === 'frame') { const [b, g, c] = await open(); let l = 0; for (const t of a.map(Number)) { await go(g, l, t); await g.evaluate(x => seek(x), t); l = t; fs.writeFileSync(path.join(B, `${ch}-${t}.png`), await shot(c, {format: 'png'})); } await b.close(); }
if (mode === 'sheet') { const st = +(a[0] || 3), f = +(a[1] || 0), e = Math.min(+(a[2] || 1e9), TL.dur), [b, g, c] = await open(), F = path.join(B, 'sheet-' + ch); fs.rmSync(F, {recursive: true, force: true}); fs.mkdirSync(F); await go(g, 0, f); let i = 0; for (let t = f; t < e; t += st) { await go(g, Math.max(f, t - st), t); await g.evaluate(x => seek(x), t); fs.writeFileSync(path.join(F, String(i++).padStart(4, '0') + '.jpg'), await shot(c, {format: 'jpeg', quality: 85})); } await b.close();
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', F + '/%04d.jpg', '-vf', 'scale=640:-1,tile=4x6:padding=6', path.join(B, `sheet-${ch}-%d.jpg`)]); console.log(ch, i, 'frames,', Math.ceil(i / 24), 'sheets'); }
if (mode === 'final') {
  const W = +(a[0] || 10), t0 = Date.now(), parts = [];
  await Promise.all([...Array(W).keys()].map(async w => {
    const f0 = Math.floor(N * w / W), f1 = Math.floor(N * (w + 1) / W), out = path.join(B, `${ch}-p${w}.mp4`); parts[w] = out; const [b, g, c] = await open(); if (w === 0) fs.writeFileSync(path.join(B, ch + '.sfx.json'), JSON.stringify(await g.evaluate(() => SFX)));
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '' + FPS, '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-threads', '2', '-crf', '17', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-vf', 'scale=out_range=tv', out], {stdio: ['pipe', 'inherit', 'inherit']}); await go(g, 0, f0 / FPS);
    for (let i = f0; i < f1; i++) { await g.evaluate(x => seek(x), i / FPS); if (!ff.stdin.write(await shot(c, {format: 'jpeg', quality: 95}))) await new Promise(r => ff.stdin.once('drain', r)); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close();
  }));
  fs.writeFileSync(path.join(B, ch + '.parts'), parts.map(x => `file '${x}'`).join('\n')); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(B, ch + '.parts'), '-c', 'copy', path.join(B, ch + '.video.mp4')]); parts.forEach(x => fs.unlinkSync(x)); console.log(ch, N, 'frames in', ((Date.now() - t0) / 1000).toFixed(0), 's');
}
