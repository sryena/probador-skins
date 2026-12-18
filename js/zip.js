/* zip.js — lee archivos ZIP en el navegador, sin librerías.
   Soporta los métodos «stored» (0) y «deflate» (8), que son los que usan Windows, macOS, Linux y 7-Zip por defecto.
   La descompresión la hace el propio navegador (DecompressionStream). */
'use strict';

const Zip = {
  /** Devuelve [{ ruta, archivo }] de los archivos del ZIP cuyo nombre pasa el filtro. */
  async leer(blob, filtro = () => true) {
    const buf = new Uint8Array(await blob.arrayBuffer());
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    // Fin del directorio central: está en los últimos 22 bytes + comentario (máx. 64 KB).
    let fin = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
    }
    if (fin < 0) throw new Error('zip');
    const total = dv.getUint16(fin + 10, true);
    let p = dv.getUint32(fin + 16, true);
    const utf8 = new TextDecoder('utf-8'), salida = [];
    for (let k = 0; k < total; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip');
      const marcas = dv.getUint16(p + 8, true), metodo = dv.getUint16(p + 10, true);
      const comprimido = dv.getUint32(p + 20, true);
      const largoNombre = dv.getUint16(p + 28, true), largoExtra = dv.getUint16(p + 30, true), largoComent = dv.getUint16(p + 32, true);
      const local = dv.getUint32(p + 42, true);
      const ruta = utf8.decode(buf.subarray(p + 46, p + 46 + largoNombre)).replace(/\\/g, '/');
      p += 46 + largoNombre + largoExtra + largoComent;
      if (ruta.endsWith('/') || ruta.startsWith('__MACOSX/') || !filtro(ruta)) continue;
      if (marcas & 1) throw new Error('zip-cifrado');
      const inicio = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
      const datos = buf.subarray(inicio, inicio + comprimido);
      const tipo = /\.png$/i.test(ruta) ? 'image/png' : /\.xml$/i.test(ruta) ? 'text/xml' : '';
      let archivo;
      if (metodo === 0) archivo = new Blob([datos], { type: tipo });
      else if (metodo === 8) {
        const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        archivo = new Blob([await new Response(flujo).arrayBuffer()], { type: tipo });
      } else throw new Error('zip-metodo');
      salida.push({ ruta, archivo });
    }
    return salida;
  },
};
