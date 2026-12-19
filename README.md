# Probador de skins PMD · PMD Skin Tester

Una página web para probar **skins en formato PMD** ([SpriteCollab](https://github.com/PMDCollab/SpriteCollab)) **en movimiento** antes de darlas por terminadas: andar, atacar, disparar, cargar y recibir golpes, en las 8 direcciones.

Funciona entera **en tu navegador**: no hay servidor, no se instala nada y tus archivos no salen de tu ordenador.

![Captura del probador](docs/captura.png)

![GIF exportado con el propio probador: las 8 direcciones andando](docs/demo.gif)

*English below.*

## Qué hace

- **Importa ZIP o carpetas**, con botón o arrastrándolos encima del mapa. Se pueden importar varias skins a la vez.
- **Completa lo que falta**: si el ZIP no trae `AnimData.xml`, te pregunta el número de Pokédex y lo descarga de SpriteCollab. También abre un ZIP dentro de otro.
- **Las guarda en el navegador** (IndexedDB): siguen ahí al volver. Se quitan una a una o se vacía la lista. Si vuelves a importar una skin con el mismo nombre, se sustituye (útil después de retocarla).
- **Distingue normal y shiny** (`DEX/` y `DEX/0000/0001/`) y las formas (`DEX/0001/`).
- **Comprueba la skin**: avisa si falta `AnimData.xml`, si una hoja no mide lo que dice, si faltan animaciones o direcciones (filas vacías), o si no hay `-Offsets` o `-Shadow`.
- **Controles de animación**: pausa, fotograma a fotograma, velocidad ×0,25 a ×2 y bucle de una animación concreta.
- **Anclas**: muestra los puntos de `-Offsets` (cabeza, centro y manos) para colocar accesorios, y la sombra real de `-Shadow`.
- **Comparar**: otra skin al lado, con la misma animación, dirección y fotograma (por ejemplo, normal y shiny a la vez).
- **Fondos**: hierba, arena, cueva oscura, nieve y gris liso, para ver si la skin se lee bien en cualquier mapa.
- **Tamaño regulable** de cada skin. Si la escala no es entera, los píxeles se siguen viendo todos.
- **Exportar GIF**: la dirección actual o las 8 juntas, con fondo transparente o el del mapa, a escala ×1 a ×4, con las duraciones de `AnimData.xml`.
- **Muñecos de práctica** y un muñeco que dispara, para probar el cuerpo a cuerpo, el disparo y recibir golpes.
- **Móvil**: joystick y botones en pantalla.
- **Español e inglés.**
- **Probar sin tener skins**: escribe un número de la Pokédex nacional y descarga ese sprite directamente del repositorio de SpriteCollab.

## Cómo se usa

Abre la página publicada (GitHub Pages) o descarga el repositorio y abre `index.html` con Chrome, Edge o Firefox.

| Tecla | Acción |
|---|---|
| WASD / flechas | moverse |
| J · K · L · H | cuerpo a cuerpo · a distancia · cargar · recibir golpe |
| Tab | cambiar de skin |
| V | ver las 8 direcciones |
| N | ver las anclas |
| Espacio | pausa |
| , . | fotograma anterior / siguiente |
| - + | velocidad |

### Estructura de una skin

```
0054/                 ← importa esta carpeta (o un ZIP que la contenga)
  AnimData.xml        obligatorio
  Idle-Anim.png       obligatorio (o Walk-Anim.png)
  Walk-Anim.png  Attack-Anim.png  Shoot-Anim.png  Charge-Anim.png  Hurt-Anim.png
  *-Offsets.png  *-Shadow.png     opcionales (anclas y sombra)
  SkinData.xml        opcional: <PixelScale>2</PixelScale> para hojas a doble resolución
  0000/0001/          la shiny (opcional), con la misma estructura
```

- Columnas = fotogramas, filas = las 8 direcciones (0 abajo, 1 abajo-derecha, 2 derecha… 7 abajo-izquierda).
- Si añadiste margen alrededor del fotograma para gorros u objetos grandes (8 px a cada lado y 16 arriba), se detecta solo.

## Cómo está hecho

HTML, CSS y JavaScript **sin librerías ni compilación**:

- `js/zip.js` — lector de ZIP propio con `DecompressionStream` del navegador.
- `js/gif.js` — codificador de GIF animado propio (paleta, transparencia y LZW).
- `js/almacen.js` — almacenamiento local en IndexedDB.
- `js/skins.js` — lectura de `AnimData.xml`, geometría de las hojas, anclas y comprobador.
- `js/app.js` — el mapa en `<canvas>`, controles de teclado y táctiles, comparación y exportación.
- `js/idiomas.js` — textos en español e inglés.

## Créditos y licencia

- Código: [licencia MIT](LICENSE) © 2026 SrYena.
- El formato PMD, su estructura de carpetas y los sprites de las imágenes de este README son de la comunidad de [PMDCollab / SpriteCollab](https://github.com/PMDCollab/SpriteCollab), con licencia [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Este repositorio **no incluye sprites**: cada persona carga los suyos.
- Proyecto de fans sin ánimo de lucro, no afiliado a ninguna compañía de videojuegos.

---

## English

A web page to test **PMD-format skins** ([SpriteCollab](https://github.com/PMDCollab/SpriteCollab)) **in motion**: walk, melee, ranged, charge and hurt, in all 8 directions. It runs entirely **in your browser**: no server, nothing to install, your files never leave your computer.

**Features:** import ZIP files or folders (button or drag and drop) · a missing `AnimData.xml` is downloaded from SpriteCollab (it asks for the Pokédex number) · skins are saved in the browser (IndexedDB) and can be removed one by one or all at once · normal/shiny and forms detection · skin checker (missing `AnimData.xml`, wrong sheet sizes, missing animations or empty directions, missing `-Offsets`/`-Shadow`) · pause, frame by frame, speed, loop a single animation · show `-Offsets` anchors and the real `-Shadow` · side-by-side comparison · grass, sand, dark cave, snow and plain backgrounds · adjustable size · **GIF export** (current or all 8 directions, transparent or map background, ×1–×4) · practice dummies and a shooting dummy · touch joystick on mobile · Spanish and English · try any SpriteCollab sprite by its National Pokédex number.

**Usage:** open the published page (GitHub Pages) or download the repository and open `index.html`. Keys are listed in the table above.

**Built with** plain HTML, CSS and JavaScript, no libraries or build step: custom ZIP reader, custom animated-GIF encoder, IndexedDB storage and `<canvas>` rendering.

**Credits:** code under the [MIT license](LICENSE) © 2026 SrYena. The PMD format and the sprites shown in this README belong to the [PMDCollab / SpriteCollab](https://github.com/PMDCollab/SpriteCollab) community ([CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)). No sprites are included in this repository. Non-profit fan project, not affiliated with any video game company.
