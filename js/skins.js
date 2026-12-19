/* skins.js — lee las carpetas de skins (estructura de SpriteCollab) y comprueba que estén bien. */
'use strict';

const ANIMS = ['Walk', 'Idle', 'Attack', 'Hurt', 'Shoot', 'Charge'];
const RELEVANTE = /(^|\/)(AnimData|SkinData)\.xml$|-(Anim|Offsets|Shadow)\.png$/i;

/* Reparte una lista de archivos [{ ruta, archivo }] en skins (una por carpeta con AnimData.xml). */
function agruparSkins(lista, origen = '') {
  const carpetas = new Map();
  for (const { ruta, archivo } of lista) {
    if (!RELEVANTE.test(ruta)) continue;
    const partes = ruta.split('/'), base = partes.pop().trim(), dir = partes.join('/');
    if (!carpetas.has(dir)) carpetas.set(dir, {});
    carpetas.get(dir)[base.toLowerCase()] = archivo;
  }
  return [...carpetas]
    .filter(([, a]) => a['animdata.xml'])
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dir, archivos]) => ({ ...nombrar(dir, origen), archivos }));
}

/* Nombre legible a partir de la ruta: DEX/ normal, DEX/0000/0001/ shiny, DEX/0001/ forma 1. */
function nombrar(dir, origen) {
  const partes = dir.split('/').filter(Boolean);
  let i = partes.length;
  while (i > 0 && /^\d{4}$/.test(partes[i - 1])) i--;
  const numeros = partes.slice(i), antes = partes.slice(0, i);
  let previo = antes[antes.length - 1];
  if (previo && /^sprites?$/i.test(previo)) previo = '';
  if (!previo && origen) previo = origen;
  let base, shiny = false, forma = '';
  if (numeros.length) {
    base = previo ? `${previo} · ${numeros[0]}` : numeros[0];
    if (numeros[1] && numeros[1] !== '0000') forma = String(+numeros[1]);
    shiny = numeros[2] === '0001';
  } else {
    const ultima = partes[partes.length - 1] || origen || 'Skin';
    if (/^(normal|shiny)$/i.test(ultima) && (partes.length > 1 || origen)) {
      base = partes[partes.length - 2] || origen; shiny = /shiny/i.test(ultima);
    } else { base = ultima; shiny = /shiny/i.test(ultima); }
  }
  const grupo = base.replace(/[\s_-]*\(?shiny\)?$/i, '') + (forma ? `#${forma}` : '');
  return { base: base.replace(/[\s_-]*\(?shiny\)?$/i, '') || base, forma, shiny, grupo };
}

function nombreSkin(r) {
  return r.base + (r.forma ? ` (${t('forma', { n: r.forma })})` : '') + (r.shiny ? ` (${t('shiny')})` : '');
}

/* Columnas y filas de una hoja: con margen alrededor del fotograma (W = fotograma + 16) o sin él. */
function geometria(ancho, alto, d) {
  const n = d.dur.length;
  if (!ancho || !alto || !n || !d.w || !d.h) return null;
  let cols = n, W = ancho / n;
  const margenNormal = Number.isInteger(W) && (W === d.w || W === d.w + 16);
  if (!margenNormal && ancho % d.w === 0) { cols = ancho / d.w; W = d.w; }
  else if (!Number.isInteger(W)) return null;
  const filas = alto % 8 === 0 && alto / 8 >= d.h ? 8 : (alto % d.h === 0 ? alto / d.h : 1);
  const H = alto / filas;
  return { W, H, mx: (W - d.w) / 2, my: H - d.h, filas, cols };
}

function pixeles(im) {
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  return g.getImageData(0, 0, im.width, im.height).data;
}

/* Anclas de -Offsets: negro cabeza, verde centro, rojo y azul manos. Coordenadas dentro de la casilla de la hoja -Anim. */
function leerAnclas(im, geoA, d) {
  const geo = geometria(im.width, im.height, d);
  if (!geo) return null;
  const px = pixeles(im), anclas = [];
  const dx = (geoA.W - geo.W) / 2, dy = geoA.H - geo.H;
  for (let dir = 0; dir < geo.filas; dir++) {
    anclas.push([]);
    for (let paso = 0; paso < geo.cols; paso++) {
      const a = {};
      for (let y = 0; y < geo.H; y++) for (let x = 0; x < geo.W; x++) {
        const i = ((dir * geo.H + y) * im.width + paso * geo.W + x) * 4;
        if (!px[i + 3]) continue;
        const r = px[i], g = px[i + 1], b = px[i + 2];
        const tipo = r < 60 && g < 60 && b < 60 ? 'cabeza' : r > 190 && g < 80 && b < 80 ? 'rojo'
          : g > 190 && r < 80 && b < 80 ? 'centro' : b > 190 && r < 80 && g < 80 ? 'azul' : null;
        if (tipo && !a[tipo]) a[tipo] = [x + dx, y + dy];
      }
      anclas[dir].push(a);
    }
  }
  return anclas;
}

/* Lee una skin guardada y devuelve lo necesario para dibujarla, más el informe del comprobador. */
async function construirSkin(reg) {
  const A = reg.archivos, errores = [], avisos = [];
  const doc = new DOMParser().parseFromString(await A['animdata.xml'].text(), 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error(t('e.animdata'));
  const nodos = {};
  doc.querySelectorAll('Anims > Anim').forEach(n => {
    const nom = n.querySelector('Name');
    if (nom) nodos[nom.textContent.trim().toLowerCase()] = n;
  });
  const anims = {}, sinOffsets = [], sinShadow = [];
  for (const n of ANIMS) {
    let nodo = nodos[n.toLowerCase()], fuente = n;
    if (!nodo) { if (A[n.toLowerCase() + '-anim.png']) errores.push(['p.sinNodo', { anim: n }]); continue; }
    const copia = nodo.querySelector('CopyOf');
    if (copia) {
      fuente = copia.textContent.trim(); nodo = nodos[fuente.toLowerCase()];
      if (!nodo) { errores.push(['p.copiaRota', { anim: n, fuente }]); continue; }
    }
    const pref = [n.toLowerCase(), fuente.toLowerCase()];
    const busca = suf => A[pref[0] + suf] || A[pref[1] + suf];
    const archivo = busca('-anim.png');
    if (!archivo) continue;
    const num = s => +(nodo.querySelector(s)?.textContent ?? 0);
    const d = { w: num('FrameWidth'), h: num('FrameHeight'),
                dur: [...nodo.querySelectorAll('Durations > Duration')].map(x => Math.max(1, +x.textContent || 1)) };
    let im;
    try { im = await createImageBitmap(archivo); }
    catch { errores.push(['p.png', { anim: n, archivo: `${fuente}-Anim.png` }]); continue; }
    const geo = geometria(im.width, im.height, d);
    if (!geo) {
      errores.push(['p.medidas', { anim: n, w: im.width, h: im.height, n: d.dur.length, fw: d.w, fh: d.h }]);
      continue;
    }
    if (geo.cols !== d.dur.length) {
      const m = Math.min(geo.cols, d.dur.length);
      avisos.push(['p.columnas', { anim: n, cols: geo.cols, n: d.dur.length, m }]);
      d.dur = d.dur.slice(0, m);
    }
    if (geo.filas !== 8) avisos.push(['p.filas', { anim: n, filas: geo.filas }]);
    // Direcciones vacías (fila entera transparente).
    const px = pixeles(im), vacias = [];
    for (let f = 0; f < geo.filas; f++) {
      let hay = false;
      for (let y = f * geo.H; y < (f + 1) * geo.H && !hay; y++)
        for (let x = 0; x < im.width; x++) if (px[(y * im.width + x) * 4 + 3]) { hay = true; break; }
      if (!hay) vacias.push(f);
    }
    if (vacias.length) errores.push(['p.dirVacia', { anim: n, dirs: vacias }]);
    const anim = { ...d, ...geo, im };
    const ofs = busca('-offsets.png');
    if (ofs) {
      try {
        const io = await createImageBitmap(ofs);
        anim.anclas = leerAnclas(io, geo, d);
        if (!anim.anclas) avisos.push(['p.offsetsMedidas', { anim: n, w: io.width, h: io.height }]);
      } catch { /* sin anclas */ }
    } else sinOffsets.push(n);
    const sh = busca('-shadow.png');
    if (sh) {
      try {
        const is = await createImageBitmap(sh), gs = geometria(is.width, is.height, d);
        if (gs) anim.sombra = { im: is, ...gs };
      } catch { /* sin sombra */ }
    } else sinShadow.push(n);
    anims[n] = anim;
  }
  if (!anims.Idle && !anims.Walk) throw new Error(t('e.sinBase') + (errores.length ? ' ' + errores.map(([k, v]) => t(k, v)).join(' ') : ''));
  anims.Idle = anims.Idle || anims.Walk;
  anims.Walk = anims.Walk || anims.Idle;
  const faltan = ANIMS.filter(n => !anims[n]);
  faltan.forEach(n => { anims[n] = anims.Idle; });
  if (faltan.length) avisos.push(['p.faltan', { lista: faltan.join(', ') }]);
  const presentes = ANIMS.filter(n => !faltan.includes(n));
  const so = sinOffsets.filter(n => presentes.includes(n)), ss = sinShadow.filter(n => presentes.includes(n));
  if (so.length) avisos.push(['p.sinOffsets', { lista: so.join(', ') }]);
  if (ss.length) avisos.push(['p.sinShadow', { lista: ss.join(', ') }]);
  let escala = 1;
  if (A['skindata.xml']) {
    const sd = new DOMParser().parseFromString(await A['skindata.xml'].text(), 'text/xml');
    const px = parseFloat(sd.querySelector('PixelScale')?.textContent);
    const v = px > 0 ? 1 / px : parseFloat(sd.querySelector('Scale')?.textContent);
    if (sd.querySelector('parsererror') || !(v > 0 && v <= 4)) avisos.push(['p.skindata']);
    else escala = v;
  }
  return { id: reg.id, nombre: nombreSkin(reg), grupo: reg.grupo, shiny: reg.shiny, anims, escala, informe: { errores, avisos } };
}
