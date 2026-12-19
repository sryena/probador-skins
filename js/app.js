/* app.js — el mapa de prueba, la interfaz y la exportación a GIF. */
'use strict';

const $ = id => document.getElementById(id);
const lienzo = $('c'), g = lienzo.getContext('2d');
const AN = 480, AL = 300;                 // tamaño lógico del mapa
const BASE = 2;                           // un píxel del sprite = 2 píxeles lógicos con tamaño ×1
const teclas = new Set();
const DIRS = { '0,1': 0, '1,1': 1, '1,0': 2, '1,-1': 3, '0,-1': 4, '-1,-1': 5, '-1,0': 6, '-1,1': 7 };
const VEC = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
const UNA_VEZ = new Set(['Attack', 'Shoot', 'Charge', 'Hurt']);

let registros = [], skins = [], actual = 0, comparar = -1;
let pausa = false, vel = 1, acum = 0, animForzada = '';
const ver = { anclas: false, sombra: true, ocho: false, enemigo: false, fondo: localStorage.getItem('probador.fondo') || 'hierba' };
const J = { x: 170, y: 170, dir: 0, anim: 'Idle', paso: 0, tick: 0, bufo: 0 };
const munecos = [{ x: 320, y: 120, golpe: 0 }, { x: 350, y: 215, golpe: 0 }];
const enemigo = { x: 420, y: 165, espera: 90 };
let balas = [], balasEnemigo = [], textos = [], analogico = null;

/* ---------- utilidades ---------- */
function mensaje(texto, error = false) { const m = $('mensajes'); m.textContent = texto; m.classList.toggle('error', error); }
const regDe = s => registros.find(r => r.id === s.id);
const tamanoDe = s => (regDe(s)?.tamano || 1);
const zoomDe = s => BASE * s.escala * tamanoDe(s);
function nuevoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

/* ---------- fondos ---------- */
const lienzoFondo = document.createElement('canvas');
lienzoFondo.width = AN; lienzoFondo.height = AL;
function pintarFondo() {
  const f = lienzoFondo.getContext('2d');
  let semilla = 7;
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  const P = {
    hierba: { base: ['#3f5e47', '#456650'], motas: ['#557a5c', '#34503c'], borde: '#2b3f33' },
    arena: { base: ['#d9c08a', '#d2b880'], motas: ['#e8d3a0', '#bfa36c'], borde: '#a58a58' },
    cueva: { base: ['#24222a', '#28262f'], motas: ['#34313c', '#1a191f'], borde: '#121116' },
    nieve: { base: ['#e8eef4', '#dfe7ef'], motas: ['#ffffff', '#c6d3e0'], borde: '#a9bccd' },
    liso: { base: ['#6b6f75', '#6b6f75'], motas: [], borde: '#55595f' },
  }[ver.fondo] || {};
  for (let y = 0; y < AL; y += 20) for (let x = 0; x < AN; x += 20) {
    f.fillStyle = P.base[((x + y) / 20) % 2]; f.fillRect(x, y, 20, 20);
  }
  for (let i = 0; i < (P.motas.length ? 260 : 0); i++) {
    f.fillStyle = P.motas[i % P.motas.length];
    f.fillRect(Math.floor(azar() * AN), Math.floor(azar() * AL), 2, 2);
  }
  if (ver.fondo === 'cueva') {          // charcos de luz para ver contornos oscuros
    const r = f.createRadialGradient(AN / 2, AL / 2, 20, AN / 2, AL / 2, 260);
    r.addColorStop(0, 'rgba(255,240,200,.10)'); r.addColorStop(1, 'rgba(0,0,0,.35)');
    f.fillStyle = r; f.fillRect(0, 0, AN, AL);
  }
  f.fillStyle = P.borde;
  f.fillRect(0, 0, AN, 8); f.fillRect(0, AL - 8, AN, 8); f.fillRect(0, 0, 8, AL); f.fillRect(AN - 8, 0, 8, AL);
}

/* ---------- lienzo a la resolución real de la pantalla ---------- */
function ajustar() {
  const dpr = devicePixelRatio || 1;
  const w = Math.round(lienzo.clientWidth * dpr) || AN, h = Math.round(lienzo.clientHeight * dpr) || AL;
  if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
}
addEventListener('resize', ajustar);
const sx = () => lienzo.width / AN, sy = () => lienzo.height / AL;

/* Dibuja una casilla de una hoja en píxeles de pantalla. Si la escala no es entera, se amplía ×4 sin suavizar y
   luego se ajusta con suavizado: así ningún píxel del sprite desaparece ni sale más gordo que los demás. */
const nitido = document.createElement('canvas'), gn = nitido.getContext('2d');
function casilla(ctx, im, W, H, col, fila, X, Y, dp) {
  const entero = Math.abs(dp - Math.round(dp)) < 0.02 || dp >= 6;
  if (entero) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im, col * W, fila * H, W, H, Math.round(X), Math.round(Y), Math.round(W * dp), Math.round(H * dp));
    return;
  }
  if (nitido.width !== W * 4 || nitido.height !== H * 4) { nitido.width = W * 4; nitido.height = H * 4; }
  gn.imageSmoothingEnabled = false; gn.clearRect(0, 0, nitido.width, nitido.height);
  gn.drawImage(im, col * W, fila * H, W, H, 0, 0, W * 4, H * 4);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(nitido, Math.round(X), Math.round(Y), W * dp, H * dp);
}

/* Sombra de la hoja -Shadow en negro translúcido (se prepara una vez). */
function sombraNegra(sombra) {
  if (sombra.negra) return sombra.negra;
  const c = document.createElement('canvas'); c.width = sombra.im.width; c.height = sombra.im.height;
  const x = c.getContext('2d'); x.drawImage(sombra.im, 0, 0);
  // La hoja trae 3 tamaños: blanco (pequeña), verde (mediana) y rojo (grande). Se usa la mediana.
  const d = x.getImageData(0, 0, c.width, c.height), v = d.data;
  for (let i = 0; i < v.length; i += 4) {
    const rojo = v[i] > 150 && v[i + 1] < 100 && v[i + 2] < 100;
    if (!v[i + 3] || rojo) { v[i + 3] = 0; continue; }
    v[i] = v[i + 1] = v[i + 2] = 0; v[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  return (sombra.negra = c);
}

/* Dibuja la skin centrada en (x, y) lógicos, con su sombra y, si se pide, sus anclas. */
function dibujarSkin(s, nombre, paso, dir, x, y, z, ctx = g, escX = sx(), escY = sy()) {
  const a = s.anims[nombre];
  if (!a) return;
  const fila = dir < a.filas ? dir : 0, col = Math.min(paso, a.dur.length - 1);
  const dp = z * escY, cx = a.W / 2, cy = a.my + a.h / 2;
  const X = x * escX - cx * dp, Y = y * escY - cy * dp;
  if (ver.sombra && a.sombra) {
    const sh = a.sombra, fs = fila < sh.filas ? fila : 0;
    ctx.save(); ctx.globalAlpha = 0.38;
    casilla(ctx, sombraNegra(sh), sh.W, sh.H, Math.min(col, sh.cols - 1), fs, X + (a.W - sh.W) / 2 * dp, Y + (a.H - sh.H) * dp, dp);
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.ellipse(x * escX, (y + 2 * z) * escY, Math.max(4, a.w * 0.28) * dp, Math.max(2, a.w * 0.1) * dp, 0, 0, 7); ctx.fill();
  }
  casilla(ctx, a.im, a.W, a.H, col, fila, X, Y, dp);
  if (ver.anclas && a.anclas && ctx === g) {
    const p = a.anclas[fila < a.anclas.length ? fila : 0]?.[Math.min(col, a.anclas[0].length - 1)] || {};
    const colores = { cabeza: '#111', centro: '#2ee86a', rojo: '#ff4040', azul: '#4a7dff' };
    for (const [k, [px, py]] of Object.entries(p)) {
      const ax = X + (px + 0.5) * dp, ay = Y + (py + 0.5) * dp, r = Math.max(3, dp * 1.2);
      ctx.fillStyle = '#fff'; ctx.fillRect(ax - r - 1, ay - 1.5, 2 * r + 2, 3); ctx.fillRect(ax - 1.5, ay - r - 1, 3, 2 * r + 2);
      ctx.fillStyle = colores[k]; ctx.fillRect(ax - r, ay - 0.5, 2 * r, 1); ctx.fillRect(ax - 0.5, ay - r, 1, 2 * r);
    }
  }
}

/* ---------- juego ---------- */
function poner(anim) { J.anim = anim; J.paso = 0; J.tick = 0; J.golpeo = false; }
const libre = () => !UNA_VEZ.has(J.anim);
function danar(m, n) { m.golpe = 14; textos.push({ x: m.x, y: m.y - 30, t: String(J.bufo > 0 ? n * 2 : n), v: 40, c: '#fff' }); }
function accion(a) {
  if (!skins.length || animForzada) return;
  if (a === 'Hurt') { poner('Hurt'); return; }
  if (!libre()) return;
  poner(a);
  const [vx, vy] = VEC[J.dir], l = Math.hypot(vx, vy);
  if (a === 'Shoot') J.bala = { vx: vx / l * 3, vy: vy / l * 3 };
  if (a === 'Charge') J.bufo = 360;
}
function direccionPedida() {
  let dx = (teclas.has('d') || teclas.has('arrowright') ? 1 : 0) - (teclas.has('a') || teclas.has('arrowleft') ? 1 : 0);
  let dy = (teclas.has('s') || teclas.has('arrowdown') ? 1 : 0) - (teclas.has('w') || teclas.has('arrowup') ? 1 : 0);
  if (!dx && !dy && analogico && Math.hypot(analogico.x, analogico.y) > 0.3) {
    const oct = Math.round(Math.atan2(analogico.y, analogico.x) / (Math.PI / 4));
    dx = Math.round(Math.cos(oct * Math.PI / 4)); dy = Math.round(Math.sin(oct * Math.PI / 4));
  }
  return [dx, dy];
}
function actualizar() {
  if (!skins.length) return;
  const s = skins[actual], [dx, dy] = direccionPedida();
  if (animForzada) {
    if (dx || dy) J.dir = DIRS[dx + ',' + dy];
    if (J.anim !== animForzada) poner(animForzada);
  } else if (libre()) {
    if (dx || dy) {
      J.dir = DIRS[dx + ',' + dy];
      const v = (J.bufo > 0 ? 1.7 : 1.15) / Math.hypot(dx, dy);
      J.x = Math.max(16, Math.min(AN - 16, J.x + dx * v));
      J.y = Math.max(28, Math.min(AL - 12, J.y + dy * v));
      if (J.anim !== 'Walk') poner('Walk');
    } else if (J.anim !== 'Idle') poner('Idle');
  }
  const animada = J.anim, largo = s.anims[animada].dur.length, antes = J.paso;
  avanzar(1);
  const llego = n => (J.anim === animada ? J.paso >= Math.min(n, largo - 1) : antes >= 0);
  if (animada === 'Attack' && !J.golpeo && llego(Math.floor(largo / 2))) {
    J.golpeo = true;
    const [vx, vy] = VEC[J.dir], alcance = 10 + s.anims.Attack.w * zoomDe(s) * 0.3;
    for (const m of munecos) if (Math.hypot(J.x + vx * alcance - m.x, J.y + vy * alcance - m.y) < 34) danar(m, 12);
  }
  if (animada === 'Shoot' && J.bala && llego(Math.floor(largo / 2))) {
    const a = s.anims.Shoot, p = a.anclas?.[J.dir < a.anclas.length ? J.dir : 0]?.[Math.min(J.paso, a.anclas[0].length - 1)];
    const mano = p && (p.azul || p.rojo), z = zoomDe(s);
    const origen = mano ? [J.x + (mano[0] - a.W / 2) * z, J.y + (mano[1] - a.my - a.h / 2) * z] : [J.x, J.y - 4];
    balas.push({ x: origen[0], y: origen[1], ...J.bala, vida: 110 }); J.bala = null;
  }
  if (J.bufo > 0) J.bufo--;
  balas = balas.filter(b => {
    b.x += b.vx; b.y += b.vy; b.vida--;
    for (const m of munecos) if (Math.hypot(b.x - m.x, b.y - (m.y - 12)) < 14) { danar(m, 7); return false; }
    return b.vida > 0;
  });
  if (ver.enemigo && !animForzada) {
    if (--enemigo.espera <= 0) {
      enemigo.espera = 120;
      const ang = Math.atan2(J.y - 6 - (enemigo.y - 14), J.x - enemigo.x);
      balasEnemigo.push({ x: enemigo.x, y: enemigo.y - 14, vx: Math.cos(ang) * 1.6, vy: Math.sin(ang) * 1.6, vida: 240 });
    }
    balasEnemigo = balasEnemigo.filter(b => {
      b.x += b.vx; b.y += b.vy; b.vida--;
      if (Math.hypot(b.x - J.x, b.y - (J.y - 6)) < 12) {
        poner('Hurt'); textos.push({ x: J.x, y: J.y - 34, t: '-9', v: 40, c: '#ff8a7a' }); return false;
      }
      return b.vida > 0;
    });
  } else balasEnemigo = [];
  munecos.forEach(m => { if (m.golpe > 0) m.golpe--; });
  textos = textos.filter(x => { x.y -= 0.4; return --x.v > 0; });
}
function avanzar(n) {
  const a = skins[actual].anims[J.anim];
  J.tick += n;
  while (J.tick >= a.dur[J.paso]) {
    J.tick -= a.dur[J.paso]; J.paso++;
    if (J.paso >= a.dur.length) {
      if (UNA_VEZ.has(J.anim) && !animForzada) { poner('Idle'); return; }
      J.paso = 0;
    }
  }
}

function muneco(m) {
  const r = m.golpe > 0 ? (m.golpe % 4 < 2 ? 1 : -1) : 0, x = Math.round(m.x + r), y = Math.round(m.y);
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - 10, y - 2, 20, 4);
  g.fillStyle = '#4a3324'; g.fillRect(x - 2, y - 26, 4, 25); g.fillRect(x - 12, y - 20, 24, 3);
  g.fillStyle = m.golpe > 0 ? '#e8d8b8' : '#b48c58'; g.fillRect(x - 7, y - 34, 14, 12);
  g.fillStyle = '#4a3324'; g.fillRect(x - 3, y - 30, 2, 2); g.fillRect(x + 2, y - 30, 2, 2);
}
function torreta() {
  const x = Math.round(enemigo.x), y = Math.round(enemigo.y);
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - 11, y - 2, 22, 4);
  g.fillStyle = '#5a5f68'; g.fillRect(x - 9, y - 12, 18, 11);
  g.fillStyle = '#7d8591'; g.fillRect(x - 6, y - 22, 12, 10);
  g.fillStyle = enemigo.espera < 25 && enemigo.espera % 6 < 3 ? '#ffd24a' : '#c0392b'; g.fillRect(x - 2, y - 19, 4, 4);
}

function pintar() {
  g.setTransform(sx(), 0, 0, sy(), 0, 0);
  g.imageSmoothingEnabled = false;
  g.drawImage(lienzoFondo, 0, 0);
  if (!skins.length) {
    munecos.forEach(muneco);
    g.fillStyle = 'rgba(25,28,32,.85)'; g.fillRect(100, 116, 280, 62);
    g.fillStyle = '#e8e6df'; g.font = '11px monospace'; g.textAlign = 'center';
    g.fillText(t('vacio1'), AN / 2, 142); g.fillText(t('vacio2'), AN / 2, 159);
    return;
  }
  const s = skins[actual];
  if (ver.ocho) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    const orden = [5, 4, 3, 6, -1, 2, 7, 0, 1], a = s.anims[J.anim];
    const z = Math.min(zoomDe(s), 70 / Math.max(a.h, a.w * 0.8));    // que quepan las 9 casillas
    orden.forEach((d, i) => {
      if (d >= 0) dibujarSkin(s, J.anim, J.paso, d, 100 + (i % 3) * 140, 52 + Math.floor(i / 3) * 96, z);
    });
    g.setTransform(sx(), 0, 0, sy(), 0, 0);
    g.font = '7px monospace'; g.textAlign = 'center';
    orden.forEach((d, i) => {
      if (d < 0) return;
      const x = 100 + (i % 3) * 140, y = 98 + Math.floor(i / 3) * 96, txt = `${d} · ${t('dir.' + d)}`;
      g.fillStyle = 'rgba(25,28,32,.7)'; g.fillRect(x - g.measureText(txt).width / 2 - 3, y - 7, g.measureText(txt).width + 6, 10);
      g.fillStyle = '#e8e6df'; g.fillText(txt, x, y);
    });
    return;
  }
  const cosas = munecos.map(m => ({ y: m.y, f: () => muneco(m) }));
  if (ver.enemigo) cosas.push({ y: enemigo.y, f: torreta });
  const z = zoomDe(s);
  cosas.push({ y: J.y, f: () => {
    if (J.bufo > 0) {
      g.strokeStyle = J.bufo % 20 < 10 ? '#f0d878' : '#d8a848'; g.lineWidth = 1;
      g.beginPath(); g.ellipse(J.x, J.y + 3, s.anims.Idle.w * z * 0.42 + 3, s.anims.Idle.w * z * 0.16 + 1, 0, 0, 7); g.stroke();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    dibujarSkin(s, J.anim, J.paso, J.dir, J.x, J.y, z);
    if (comparar >= 0 && skins[comparar]) {
      const o = skins[comparar], ao = o.anims[J.anim], zo = zoomDe(o);
      const sep = (s.anims[J.anim].w * z + ao.w * zo) / 2 + 10;
      const paso = Math.floor(J.paso * ao.dur.length / s.anims[J.anim].dur.length);
      dibujarSkin(o, J.anim, paso, J.dir, J.x + sep, J.y, zo);
    }
    g.setTransform(sx(), 0, 0, sy(), 0, 0);
  } });
  cosas.sort((a, b) => a.y - b.y).forEach(c => c.f());
  g.fillStyle = '#f0d878'; balas.forEach(b => g.fillRect(Math.round(b.x) - 2, Math.round(b.y) - 2, 4, 4));
  g.fillStyle = '#ff5a4a'; balasEnemigo.forEach(b => g.fillRect(Math.round(b.x) - 2, Math.round(b.y) - 2, 4, 4));
  g.font = '10px monospace'; g.textAlign = 'center';
  textos.forEach(x => { g.fillStyle = x.c; g.fillText(x.t, x.x, x.y); });
}

function bucle(ahora) {
  if (!bucle.u) bucle.u = ahora;
  acum = Math.min(acum + (ahora - bucle.u) * vel, 120); bucle.u = ahora;
  if (!pausa) while (acum >= 1000 / 60) { actualizar(); acum -= 1000 / 60; } else acum = 0;
  pintar();
  estado();
  requestAnimationFrame(bucle);
}
function estado() {
  const e = $('estado');
  if (!skins.length) { e.textContent = t('ninguna'); return; }
  const s = skins[actual];
  e.textContent = t('estado', { nombre: s.nombre, anim: J.anim, paso: J.paso + 1, total: s.anims[J.anim].dur.length,
    dir: `${J.dir} (${t('dir.' + J.dir)})`, vel: String(vel).replace('.', ',') }) +
    (pausa ? t('estadoPausa') : '') + (J.bufo > 0 ? t('estadoBufo') : '');
}

/* ---------- lista de skins ---------- */
function listar() {
  const opciones = skins.map((s, i) => new Option(s.nombre, i));
  $('selSkin').replaceChildren(...opciones);
  $('selSkin').disabled = !skins.length;
  $('selComparar').replaceChildren(new Option(t('compararNada'), -1), ...skins.map((s, i) => new Option(s.nombre, i)));
  $('selComparar').value = comparar;
  if (skins.length) $('selSkin').value = actual;
  informe();
}
function cambiar(i) {
  if (!skins.length) { informe(); return; }
  actual = (i + skins.length) % skins.length;
  if (comparar === actual) comparar = -1;
  $('selSkin').value = actual; $('selComparar').value = comparar;
  localStorage.setItem('probador.skin', skins[actual].id);
  const tam = tamanoDe(skins[actual]);
  $('rngTamano').value = tam; $('valTamano').textContent = '×' + tam.toFixed(2).replace('.', ',');
  poner(animForzada || 'Idle');
  informe();
}
function informe() {
  const caja = $('informe'), lista = $('listaInforme');
  if (!skins.length) { caja.hidden = true; return; }
  const { errores, avisos } = skins[actual].informe;
  const txt = ([k, v = {}]) => t(k, v.dirs ? { ...v, dir: v.dirs.map(d => t('dir.' + d)).join(', ') } : v);
  const items = [...errores.map(p => ['error', txt(p)]), ...avisos.map(p => ['aviso', txt(p)])];
  if (!items.length) items.push(['ok', t('informeOk')]);
  lista.replaceChildren(...items.map(([c, x]) => { const li = document.createElement('li'); li.className = c; li.textContent = x; return li; }));
  caja.hidden = false;
}

let almacenRoto = false;
async function guardar(reg) {
  if (almacenRoto) return;
  try { await Almacen.guardar(reg); } catch { almacenRoto = true; mensaje(t('e.almacen'), true); }
}

/* Importa una lista [{ ruta, archivo }]: los ZIP se abren, y cada carpeta con AnimData.xml es una skin.
   Si ya hay una skin con el mismo nombre, se sustituye (así se vuelve a importar tras retocarla). */
/* Tipo de archivo por su contenido: en el móvil el ZIP puede llegar sin extensión o con otro nombre. */
async function tipoArchivo(archivo) {
  const b = new Uint8Array(await archivo.slice(0, 6).arrayBuffer());
  const s = String.fromCharCode(...b);
  if (/^PK(\x03\x04|\x05\x06)/.test(s)) return 'zip';
  if (s.startsWith('Rar!') || s.startsWith('7z\xBC\xAF')) return 'otro';
  return '';
}

/* Si hay hojas -Anim.png sin AnimData.xml, lo trae de SpriteCollab: el número sale de las carpetas o del nombre, o se pregunta. */
const RAIZ_SC = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/';
async function completarXml(lista, origen, est) {
  const dirs = new Map();
  for (const { ruta } of lista) {
    const i = ruta.lastIndexOf('/'), dir = i < 0 ? '' : ruta.slice(0, i), base = ruta.slice(i + 1);
    const d = dirs.get(dir) || { hojas: 0, xml: false }; dirs.set(dir, d);
    if (/-Anim\.png$/i.test(base)) d.hojas++;
    if (/^AnimData\.xml$/i.test(base)) d.xml = true;
  }
  for (const [dir, d] of dirs) {
    if (!d.hojas || d.xml) continue;
    const partes = dir.split('/').filter(Boolean), nums = [];
    while (partes.length && /^\d{4}$/.test(partes[partes.length - 1])) nums.unshift(partes.pop());
    if (!nums.length) {
      const enNombre = `${dir} ${origen}`.match(/(?:^|\D)(\d{4})(?!\d)/);
      if (enNombre) est.num = est.num || enNombre[1];
      if (est.num === undefined) {
        const r = parseInt(prompt(t('pideNumero', { nombre: origen || partes[partes.length - 1] || 'skin' })) || '', 10);
        est.num = r > 0 ? String(r).padStart(4, '0') : '';
      }
      if (!est.num) continue;
      nums.push(est.num); if (/shiny/i.test(dir)) nums.push('0000', '0001');
    }
    for (const sub of new Set([nums.join('/'), nums[0]])) {
      const r = await fetch(`${RAIZ_SC}${sub}/AnimData.xml`).catch(() => null);
      if (!r || !r.ok) continue;
      lista.push({ ruta: (dir ? dir + '/' : '') + 'AnimData.xml', archivo: new Blob([await r.text()], { type: 'text/xml' }) });
      est.usados.add(nums[0]); break;
    }
  }
  return lista;
}

/* Lee un ZIP y, si dentro hay otros ZIP, también esos (hasta 2 niveles). Devuelve las skins y apunta lo que ha visto. */
async function skinsDeZip(archivo, origen, visto, est, nivel = 0) {
  const dentro = await Zip.leer(archivo, r => { visto.push(r); return RELEVANTE.test(r) || (nivel < 2 && /\.zip$/i.test(r)); });
  const res = agruparSkins(await completarXml(dentro.filter(x => !/\.zip$/i.test(x.ruta)), origen, est), origen);
  for (const z of dentro.filter(x => /\.zip$/i.test(x.ruta)))
    res.push(...await skinsDeZip(z.archivo, z.ruta.split('/').pop().replace(/\.zip$/i, ''), visto, est, nivel + 1));
  return res;
}

/* Explica por qué no hay ninguna skin en lo que se ha elegido. */
function porQueNada(visto) {
  const nombres = visto.map(r => r.split('/').pop()), hojas = nombres.filter(n => /-Anim\.png$/i.test(n)).length;
  const xml = nombres.some(n => /^AnimData\.xml$/i.test(n));
  if (!nombres.length) return t('e.nada');
  if (hojas && !xml) return t('e.faltaXml', { n: hojas });
  const lista = nombres.slice(0, 4).join(', ') + (nombres.length > 4 ? '…' : '');
  return t('e.noSkins') + ' ' + t('e.encontrado', { n: nombres.length, lista });
}

async function importar(lista, sinCarpeta = false) {
  mensaje(t('cargando'));
  const errores = [], nuevos = [], visto = [], zips = [], sueltos = [], est = { num: undefined, usados: new Set() };
  for (const x of lista) {
    const tipo = RELEVANTE.test(x.ruta) ? '' : await tipoArchivo(x.archivo).catch(() => '');
    if (tipo === 'otro') errores.push(t('e.noEsZip', { archivo: x.ruta.split('/').pop() }));
    else (tipo === 'zip' || /\.zip$/i.test(x.ruta) ? zips : sueltos).push(x);
  }
  for (const z of zips) {
    const origen = z.ruta.split('/').pop().replace(/\.zip$/i, '');
    est.num = undefined;                     // cada ZIP puede ser de un Pokémon distinto
    try { nuevos.push(...await skinsDeZip(z.archivo, origen, visto, est)); }
    catch (e) {
      const k = e.message === 'zip-cifrado' ? 'e.zipCifrado' : e.message === 'zip-metodo' ? 'e.zipMetodo' : 'e.zip';
      errores.push(t(k, { archivo: z.ruta.split('/').pop() }));
    }
  }
  est.num = undefined;
  nuevos.push(...agruparSkins(await completarXml(sueltos, '', est)));
  if (!nuevos.length) {
    if (sinCarpeta) errores.push(t('e.sinCarpeta'));
    else if (!errores.length) errores.push(porQueNada([...visto, ...sueltos.map(x => x.ruta)]));
    mensaje(errores.join('\n'), true); return;
  }
  let primera = -1, n = 0;
  for (const r of nuevos) {
    const previo = registros.findIndex(x => x.base === r.base && x.forma === r.forma && x.shiny === r.shiny);
    const reg = { ...r, id: previo >= 0 ? registros[previo].id : nuevoId(), tamano: previo >= 0 ? registros[previo].tamano : 1,
                  orden: previo >= 0 ? registros[previo].orden : Date.now() + n };
    try {
      const skin = await construirSkin(reg);
      if (previo >= 0) {
        registros[previo] = reg;
        const i = skins.findIndex(s => s.id === reg.id); skins[i] = skin; if (primera < 0) primera = i;
      } else {
        registros.push(reg); skins.push(skin); if (primera < 0) primera = skins.length - 1;
      }
      n++;
      await guardar(reg);
    } catch (e) { errores.push(`${nombreSkin(reg)} · ${e.message}`); }
  }
  listar();
  if (primera >= 0) cambiar(primera);
  if (n && est.usados.size) errores.push(t('xmlPrestado', { num: [...est.usados].join(', ') }));
  mensaje([t('importadas', { n }), ...errores].join('\n'), errores.length > 0 && n === 0);
}

/* Carpetas arrastradas: se recorren con la API de entradas del navegador. */
function leerEntrada(entrada, ruta = '') {
  return new Promise(fin => {
    if (entrada.isFile) { entrada.file(archivo => fin([{ archivo, ruta: ruta + entrada.name }]), () => fin([])); return; }
    const lector = entrada.createReader(), todas = [];
    const tanda = () => lector.readEntries(async r => {
      if (!r.length) { fin((await Promise.all(todas.map(e => leerEntrada(e, ruta + entrada.name + '/')))).flat()); return; }
      todas.push(...r); tanda();
    }, () => fin([]));
    tanda();
  });
}

/* Ejemplo: descarga un sprite de SpriteCollab (normal y shiny) directamente de su repositorio. */
async function cargarEjemplo() {
  const num = String(parseInt($('numEjemplo').value, 10) || 25).padStart(4, '0').slice(-4);
  const raiz = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/';
  mensaje(t('cargando'));
  const lista = [];
  const bajar = async (carpeta) => {
    const r = await fetch(raiz + carpeta + 'AnimData.xml');
    if (!r.ok) return false;
    const xml = await r.text();
    lista.push({ ruta: carpeta + 'AnimData.xml', archivo: new Blob([xml], { type: 'text/xml' }) });
    const nombres = new Set(ANIMS);
    for (const m of xml.matchAll(/<CopyOf>\s*(\w+)\s*<\/CopyOf>/g)) nombres.add(m[1]);
    await Promise.all([...nombres].flatMap(n => ['Anim', 'Offsets', 'Shadow'].map(async tipo => {
      const f = await fetch(`${raiz}${carpeta}${n}-${tipo}.png`).catch(() => null);
      if (f && f.ok) lista.push({ ruta: `${carpeta}${n}-${tipo}.png`, archivo: await f.blob() });
    })));
    return true;
  };
  try {
    if (!(await bajar(num + '/'))) throw new Error();
    await bajar(num + '/0000/0001/');
    await importar(lista.map(x => ({ ...x, ruta: 'SpriteCollab/' + x.ruta })));
  } catch { mensaje(t('e.ejemplo', { num }), true); }
}

/* ---------- GIF ---------- */
function exportarGif() {
  if (!skins.length) return;
  const s = skins[actual], nombre = J.anim, a = s.anims[nombre];
  const esc = +$('gifEscala').value, ocho = $('gifDir').value === 'ocho', conFondo = $('gifFondo').value === 'si';
  const dirs = ocho ? [0, 1, 2, 3, 4, 5, 6, 7] : [J.dir];
  const cols = ocho ? 4 : 1, filas = ocho ? 2 : 1;
  const W = a.W * esc, H = a.H * esc;
  const c = document.createElement('canvas'); c.width = W * cols; c.height = H * filas;
  const x = c.getContext('2d', { willReadFrequently: true });
  const fotogramas = [];
  let acumulado = 0, previo = 0;
  for (let paso = 0; paso < a.dur.length; paso++) {
    x.clearRect(0, 0, c.width, c.height);
    if (conFondo) { x.imageSmoothingEnabled = false; x.fillStyle = x.createPattern(lienzoFondo, 'repeat'); x.fillRect(0, 0, c.width, c.height); }
    dirs.forEach((d, i) => {
      const ox = (i % cols) * W, oy = Math.floor(i / cols) * H;
      const cx = (ox + W / 2) / esc, cy = oy / esc + a.my + a.h / 2;
      dibujarSkin(s, nombre, paso, d, cx, cy, 1, x, esc, esc);
    });
    acumulado += a.dur[paso] * 100 / 60;        // las duraciones de AnimData son fotogramas a 60 por segundo
    const cs = Math.round(acumulado) - previo; previo += cs;
    fotogramas.push({ datos: x.getImageData(0, 0, c.width, c.height), retraso: cs });
  }
  const blob = Gif.crear(fotogramas, c.width, c.height);
  const enlace = document.createElement('a');
  const archivo = `${s.nombre}-${nombre}${ocho ? '-8dir' : '-dir' + J.dir}.gif`.replace(/[^\w.()\-· ]+/g, '_');
  enlace.href = URL.createObjectURL(blob); enlace.download = archivo;
  document.body.append(enlace); enlace.click(); enlace.remove();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 5000);
  mensaje(t('gifHecho', { nombre: archivo }));
}

/* ---------- controles ---------- */
function ponerPausa(v) { pausa = v; $('btnPausa').textContent = pausa ? '▶' : '⏸'; $('btnPausa').dataset.tAria = pausa ? 'seguir' : 'pausa'; aplicarIdioma(); }
function paso(n) {
  if (!skins.length) return;
  ponerPausa(true);
  const l = skins[actual].anims[J.anim].dur.length;
  J.paso = (J.paso + n + l) % l; J.tick = 0;
}
function ponerVel(v) { vel = v; $('selVel').value = String(v); }
function rellenarAnims() {
  const sel = $('selAnim'), v = sel.value;
  sel.replaceChildren(new Option(t('animLibre'), ''), ...ANIMS.map(n => new Option(n, n)));
  sel.value = v || '';
}

$('entradaZip').onchange = async e => { await importar([...e.target.files].map(archivo => ({ archivo, ruta: archivo.name }))); e.target.value = ''; };
$('entradaCarpeta').onchange = async e => {
  const elegidos = [...e.target.files];
  if (!elegidos.length) return;
  // Muchos navegadores de móvil no dejan elegir carpetas: entregan archivos sueltos, sin ruta.
  const sinCarpeta = !elegidos.some(a => a.webkitRelativePath);
  await importar(elegidos.map(archivo => ({ archivo, ruta: archivo.webkitRelativePath || archivo.name })), sinCarpeta); e.target.value = '';
};
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('soltando'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('soltando'); });
addEventListener('drop', async e => {
  e.preventDefault(); document.body.classList.remove('soltando');
  const items = [...e.dataTransfer.items];
  const entradas = items.map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  const lista = entradas.length ? (await Promise.all(entradas.map(x => leerEntrada(x)))).flat()
    : [...e.dataTransfer.files].map(archivo => ({ archivo, ruta: archivo.name }));
  await importar(lista);
});
$('btnEjemplo').onclick = cargarEjemplo;
$('numEjemplo').onkeydown = e => { if (e.key === 'Enter') cargarEjemplo(); };
$('selSkin').onchange = e => { cambiar(+e.target.value); e.target.blur(); };
$('selComparar').onchange = e => { comparar = +e.target.value; if (comparar === actual) comparar = -1; e.target.blur(); };
$('btnPar').onclick = () => {
  if (!skins.length) return;
  const s = skins[actual], par = skins.findIndex(o => o !== s && o.grupo === s.grupo && o.shiny !== s.shiny);
  if (par >= 0) { comparar = par; $('selComparar').value = par; }
};
$('rngTamano').oninput = e => {
  if (!skins.length) return;
  const reg = regDe(skins[actual]), v = +e.target.value;
  reg.tamano = v; $('valTamano').textContent = '×' + v.toFixed(2).replace('.', ',');
  clearTimeout(guardar.espera); guardar.espera = setTimeout(() => guardar(reg), 400);
};
$('btnQuitar').onclick = async () => {
  if (!skins.length) return;
  const s = skins[actual];
  try { await Almacen.quitar(s.id); } catch { /* sin almacén */ }
  registros = registros.filter(r => r.id !== s.id); skins.splice(actual, 1);
  comparar = -1; listar(); cambiar(Math.min(actual, skins.length - 1));
};
$('btnVaciar').onclick = async () => {
  if (!skins.length || !confirm(t('confirmarVaciar'))) return;
  try { await Almacen.vaciar(); } catch { /* sin almacén */ }
  registros = []; skins = []; comparar = -1; actual = 0; listar(); poner('Idle');
};
$('selFondo').value = ver.fondo;
$('selFondo').onchange = e => { ver.fondo = e.target.value; localStorage.setItem('probador.fondo', ver.fondo); pintarFondo(); e.target.blur(); };
$('chkAnclas').onchange = e => { ver.anclas = e.target.checked; };
$('chkSombra').onchange = e => { ver.sombra = e.target.checked; };
$('chkOcho').onchange = e => { ver.ocho = e.target.checked; };
$('chkEnemigo').onchange = e => { ver.enemigo = e.target.checked; enemigo.espera = 60; };
$('selAnim').onchange = e => { animForzada = e.target.value; poner(animForzada || 'Idle'); e.target.blur(); };
$('selVel').onchange = e => { vel = +e.target.value; e.target.blur(); };
$('btnPausa').onclick = () => ponerPausa(!pausa);
$('btnAnterior').onclick = () => paso(-1);
$('btnSiguiente').onclick = () => paso(1);
$('btnGif').onclick = exportarGif;
$('btnCreditos').onclick = () => $('dlgCreditos').showModal();
$('btnIdioma').onclick = () => {
  idioma = idioma === 'es' ? 'en' : 'es'; localStorage.setItem('probador.idioma', idioma);
  aplicarIdioma(); rellenarAnims();
  skins.forEach(s => { s.nombre = nombreSkin(regDe(s)); });
  listar();
};

const VELS = [0.25, 0.5, 1, 2];
addEventListener('keydown', e => {
  if (e.target.matches('input[type=text]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if ([' ', 'tab', 'enter'].includes(k) && e.target.matches('button, select, input, a, summary')) return;
  if ([' ', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (e.repeat && 'jklh'.includes(k)) return;
  teclas.add(k);
  if (k === 'j') accion('Attack'); if (k === 'k') accion('Shoot'); if (k === 'l') accion('Charge'); if (k === 'h') accion('Hurt');
  if (k === 'tab') cambiar(actual + (e.shiftKey ? -1 : 1));
  if (k === 'v') { ver.ocho = !ver.ocho; $('chkOcho').checked = ver.ocho; }
  if (k === 'n') { ver.anclas = !ver.anclas; $('chkAnclas').checked = ver.anclas; }
  if (k === ' ') ponerPausa(!pausa);
  if (k === '.') paso(1); if (k === ',') paso(-1);
  if (k === '-') ponerVel(VELS[Math.max(0, VELS.indexOf(vel) - 1)]);
  if (k === '+') ponerVel(VELS[Math.min(VELS.length - 1, VELS.indexOf(vel) + 1)]);
});
addEventListener('keyup', e => teclas.delete(e.key.toLowerCase()));
addEventListener('blur', () => teclas.clear());

/* Controles táctiles: joystick a la izquierda y botones de acción a la derecha. */
if (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('tactil')) {
  $('tactil').hidden = false;
  const joy = $('joystick'), mando = $('mando');
  const mover = e => {
    const r = joy.getBoundingClientRect(), rx = r.width / 2;
    let x = (e.clientX - r.left - rx) / rx, y = (e.clientY - r.top - rx) / rx;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    analogico = { x, y }; mando.style.transform = `translate(${x * rx * 0.6}px, ${y * rx * 0.6}px)`;
  };
  joy.addEventListener('pointerdown', e => { joy.setPointerCapture(e.pointerId); mover(e); });
  joy.addEventListener('pointermove', e => { if (joy.hasPointerCapture(e.pointerId)) mover(e); });
  const soltar = () => { analogico = null; mando.style.transform = ''; };
  joy.addEventListener('pointerup', soltar); joy.addEventListener('pointercancel', soltar);
  document.querySelectorAll('[data-accion]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); accion(b.dataset.accion); }));
}

/* ---------- arranque ---------- */
(async () => {
  aplicarIdioma(); rellenarAnims(); pintarFondo(); ajustar(); ponerPausa(false);
  try {
    registros = await Almacen.todas();
    const fallos = [];
    for (const r of registros) {
      try { skins.push(await construirSkin(r)); } catch (e) { fallos.push(`${nombreSkin(r)} · ${e.message}`); }
    }
    registros = registros.filter(r => skins.some(s => s.id === r.id));
    if (fallos.length) mensaje(fallos.join('\n'), true);
  } catch { almacenRoto = true; mensaje(t('e.almacen'), true); }
  listar();
  const ultima = skins.findIndex(s => s.id === localStorage.getItem('probador.skin'));
  cambiar(ultima >= 0 ? ultima : 0);
  requestAnimationFrame(bucle);
})();
