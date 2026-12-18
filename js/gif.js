/* gif.js — crea GIF animados (GIF89a) sin librerías: paleta global, transparencia y compresión LZW. */
'use strict';

const Gif = {
  /**
   * fotogramas: [{ datos: ImageData, retraso: centésimas de segundo }] del mismo ancho y alto.
   * Los píxeles con alfa < 128 quedan transparentes. Devuelve un Blob image/gif.
   */
  crear(fotogramas, ancho, alto) {
    // 1) Paleta común. Si hay más de 255 colores, se reducen los bits por canal hasta que quepan;
    //    si ni así, paleta fija 3-3-2 (256 colores), que siempre cabe.
    let paleta, clave, mapa;
    const probar = fnClave => {
      const m = new Map(), p = [[0, 0, 0]];   // el índice 0 es el transparente
      for (const f of fotogramas) {
        const d = f.datos.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 128) continue;
          const k = fnClave(d[i], d[i + 1], d[i + 2]);
          if (m.has(k)) continue;
          if (p.length >= 256) return null;
          m.set(k, p.length); p.push([(k >> 16) & 255, (k >> 8) & 255, k & 255]);
        }
      }
      return [p, m];
    };
    for (let bits = 8; bits >= 4 && !paleta; bits--) {
      const mk = (0xff >> (8 - bits)) << (8 - bits);
      const fn = (r, g, b) => ((r & mk) << 16) | ((g & mk) << 8) | (b & mk);
      const r = probar(fn);
      if (r) { [paleta, mapa] = r; clave = (r2, g2, b2) => mapa.get(fn(r2, g2, b2)); }
    }
    if (!paleta) {
      paleta = [[0, 0, 0]];
      for (let i = 0; i < 255; i++) paleta.push([((i >> 5) & 7) * 255 / 7 | 0, ((i >> 2) & 7) * 255 / 7 | 0, (i & 3) * 85]);
      clave = (r, g, b) => 1 + Math.min(254, ((r >> 5) << 5) | ((g >> 5) << 2) | (b >> 6));
    }
    let tamTabla = 1; while ((1 << tamTabla) < paleta.length) tamTabla++;
    tamTabla = Math.max(tamTabla, 2);

    const out = [];
    const b = v => out.push(v & 255);
    const w16 = v => { b(v); b(v >> 8); };
    const texto = s => { for (const c of s) b(c.charCodeAt(0)); };

    texto('GIF89a'); w16(ancho); w16(alto);
    b(0x80 | ((tamTabla - 1) << 4) | (tamTabla - 1)); b(0); b(0);
    for (let i = 0; i < (1 << tamTabla); i++) { const c = paleta[i] || [0, 0, 0]; b(c[0]); b(c[1]); b(c[2]); }
    // Repetir siempre (extensión NETSCAPE).
    b(0x21); b(0xff); b(11); texto('NETSCAPE2.0'); b(3); b(1); w16(0); b(0);

    for (const f of fotogramas) {
      const d = f.datos.data, indices = new Uint8Array(ancho * alto);
      for (let i = 0, j = 0; i < d.length; i += 4, j++) {
        indices[j] = d[i + 3] < 128 ? 0 : clave(d[i], d[i + 1], d[i + 2]);
      }
      // Control gráfico: borrar al fondo (2), con transparencia en el índice 0.
      b(0x21); b(0xf9); b(4); b((2 << 2) | 1); w16(Math.max(2, Math.round(f.retraso))); b(0); b(0);
      b(0x2c); w16(0); w16(0); w16(ancho); w16(alto); b(0);
      b(tamTabla);
      const lzw = this._lzw(indices, tamTabla);
      for (let i = 0; i < lzw.length; i += 255) {
        const trozo = lzw.subarray(i, i + 255);
        b(trozo.length); for (const v of trozo) out.push(v);
      }
      b(0);
    }
    b(0x3b);
    return new Blob([new Uint8Array(out)], { type: 'image/gif' });
  },

  _lzw(indices, minimo) {
    const borrar = 1 << minimo, fin = borrar + 1;
    let tam = minimo + 1, siguiente = fin + 1, tabla = new Map();
    const out = []; let acum = 0, nbits = 0;
    const emitir = c => {
      acum |= c << nbits; nbits += tam;
      while (nbits >= 8) { out.push(acum & 255); acum >>>= 8; nbits -= 8; }
    };
    emitir(borrar);
    let prefijo = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i], clave = (prefijo << 8) | k;
      const hay = tabla.get(clave);
      if (hay !== undefined) { prefijo = hay; continue; }
      emitir(prefijo);
      if (siguiente === 4096) {
        emitir(borrar); tabla = new Map(); tam = minimo + 1; siguiente = fin + 1;
      } else {
        if (siguiente >= (1 << tam)) tam++;
        tabla.set(clave, siguiente++);
      }
      prefijo = k;
    }
    emitir(prefijo); emitir(fin);
    if (nbits > 0) out.push(acum & 255);
    return new Uint8Array(out);
  },
};
