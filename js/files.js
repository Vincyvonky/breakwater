// Asset access. A build may carry models and data in assets/data*.json (tools/pack-assets.mjs). Anything not found there loads as its own file.
let P = null;
export async function openFiles(onp) {
  let ix = null; try { const r = await fetch('assets/pack.json'); if (r.ok) ix = await r.json(); } catch { } if (!ix) return false; const total = ix.sizes.reduce((a, b) => a + b, 0); let got = 0; P = new Map();
  await Promise.all(ix.sizes.map(async (sz, i) => {
    const r = await fetch(`assets/data${i}.json`); if (!r.ok) throw new Error('Could not download game data ' + i); let t = ''; if (r.body && window.TextDecoderStream) { const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(), a = []; for (; ;) { const { done, value } = await rd.read(); if (done) break; a.push(value); got += value.length; onp && onp(Math.min(1, got / total)); } t = a.join(''); } else t = await r.text();
    const o = JSON.parse(t); for (const k in o) P.set(k, unb64(o[k]));
  })); return true;
}
function unb64(s) { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; }
// Small maps may be gathered in sheets (tools/sheets.py); cells are cut out as bitmaps on load.
let SH = null; const sheets = [];
export async function openSheets() { try { const r = await fetch('assets/tex/sheets.json'); if (r.ok) SH = await r.json(); } catch { } }
export const inSheet = n => !!(SH && SH[n]);
export async function picture(n) { const e = SH && SH[n], im = async u => { const i = new Image(); i.src = u; await i.decode(); return i; }; if (!e) return im(`assets/tex/${n}.webp`); const s = await (sheets[e[0]] ||= im(`assets/tex/sheet${e[0]}.webp`)); return createImageBitmap(s, e[1], e[2], e[3], e[4], { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
export const url = n => 'assets/' + n;
export const buf = async n => { const b = P && P.get(n); if (b) { P.delete(n); return b.byteLength === b.buffer.byteLength ? b.buffer : b.slice().buffer; } const r = await fetch('assets/' + n); if (!r.ok) throw new Error('Missing ' + n); return r.arrayBuffer(); };
export const json = async n => JSON.parse(new TextDecoder().decode(await buf(n)));
