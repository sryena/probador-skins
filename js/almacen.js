/* almacen.js — guarda las skins importadas en el navegador (IndexedDB), para que sigan ahí al volver.
   Nada sale del ordenador: IndexedDB es un almacén local de cada navegador. */
'use strict';

const Almacen = {
  _db: null,
  abrir() {
    if (this._db) return Promise.resolve(this._db);
    return new Promise((bien, mal) => {
      if (!('indexedDB' in window)) { mal(new Error('sin-indexeddb')); return; }
      const r = indexedDB.open('probador-skins', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('skins', { keyPath: 'id' });
      r.onsuccess = () => { this._db = r.result; bien(this._db); };
      r.onerror = () => mal(r.error);
    });
  },
  async _tx(modo, fn) {
    const db = await this.abrir();
    return new Promise((bien, mal) => {
      const tx = db.transaction('skins', modo), almacen = tx.objectStore('skins');
      const r = fn(almacen);
      tx.oncomplete = () => bien(r && 'result' in r ? r.result : undefined);
      tx.onerror = () => mal(tx.error);
      tx.onabort = () => mal(tx.error);
    });
  },
  async todas() {
    const lista = await this._tx('readonly', a => a.getAll());
    return (lista || []).sort((x, y) => x.orden - y.orden);
  },
  guardar(registro) { return this._tx('readwrite', a => a.put(registro)); },
  quitar(id) { return this._tx('readwrite', a => a.delete(id)); },
  vaciar() { return this._tx('readwrite', a => a.clear()); },
};
