# Cordón Cero · Guía de trabajo

Este repositorio contiene un juego de defensa urbana para navegador. El jugador protege el puente y evacua civiles durante cinco oleadas. El pelotón se mueve y combate solo, acepta órdenes tácticas y se puede observar o dirigir al disparar en primera persona. El objetivo del proyecto es mantener el combate inteligible y fluido con cientos de enemigos y una estética original de **terror de tinta** inspirada en las Pinturas negras, con siluetas claras, carne pálida sobre ropa oscura, brasas del color de cada infectado y contornos finos. La interfaz, diálogos y documentación se escriben en español.

## Dónde empezar

- La carpeta editable es [cordon-cero-ciudad-zombie/mvp-prototipo](cordon-cero-ciudad-zombie/mvp-prototipo/). Las rutas de código que siguen parten de ella. Los comandos `npm` de esta guía se lanzan desde la raíz del repositorio.
- Consulta el [manual actual](cordon-cero-ciudad-zombie/mvp-prototipo/README-MVP.md), los [casos de prueba](cordon-cero-ciudad-zombie/docs/Pruebas-Ronda6.md) y el [registro por rondas](cordon-cero-ciudad-zombie/REGISTRO_MEJORAS_Y_FEEDBACK.md). Los documentos de diseño y el vídeo reflejan fases anteriores. Para saber cómo se comporta hoy una mecánica, mira su módulo y su prueba.
- `npm start` sirve el juego en [127.0.0.1:8765](http://127.0.0.1:8765/). No hace falta instalar paquetes para jugar. Para probar con Chrome usamos Node.js 24, `npm ci` y `puppeteer-core`. Configura `CHROME_PATH` cuando el ejecutable no esté en la ruta habitual de Windows.
- El HTML autónomo y el ZIP son productos generados. Modifica los módulos fuente y reconstruye ambas entregas si cambia el juego. El ZIP conserva el nombre `Cordon-Cero-Sector04.zip` aunque incluya M1 y M2. El comparador y el MP4 son históricos.

## Recorrido del código

| Entrada | Qué resuelve |
|---|---|
| `index.html`, `styles.css`, `src/main.js` | Controles, mapa, selección, visor, reloj, interpolación y salida de eventos a imagen y sonido |
| `src/config.js` | `MARCH`, `SOLDIER_TEMPLATES`, `ZOMBIE_TYPES`, `WAVES`, `BARKS`, costes y fases. M1 usa `SQUAD_ROSTER` |
| `src/maps.js` | M1 `encrucijada`, M2 `corredor` y `generateCorridorLayout(seed)`. Cada mapa tiene sus límites, puente, posiciones de apoyo y plantel |
| `src/sim/world.js` | `createInitialWorld`, estado, entidades, suministros, impactos, refuerzos, oleadas, puntos de control, medallas |
| `src/sim/ai.js` | `stepSimulation` coordina las actualizaciones. El tiempo y el daño se calculan aquí y en `world.js` |
| `src/sim/soldierBrain.js` | Información compartida, reservas de objetivos y cajas, evaluación de órdenes, postura, cobertura, navegación y selección de blancos |
| `src/sim/navigation.js`, `civilians.js`, `vehicleClimb.js`, `armor.js` | Huellas orientadas, rutas según tamaño y tipo, evacuación, trepa y maniobras de tanque y convoy |
| `src/sim/dialogue.js`, `fpv.js`, `tools.js` | Prioridades y turnos de diálogo, disponibilidad de manos y altura del ojo, bloqueo de herramientas común a teclado y HUD |
| `src/view/` | `cityScene.js` coordina Three.js, `motion.js` interpola, `fpvCamera.js` y `viewmodel.js` resuelven casco y arma, `hud.js` muestra el estado, `horde.js` agrupa instancias, `inkPass.js` dibuja contornos y gestiona resolución |
| `src/audio/` | `zoomAudio.js` mezcla efectos y sitúa al oyente. `specialists.js` crea variantes HVY, EXO y PYRO a partir de las muestras locales. `ambience.js` gestiona el ambiente |
| `assets/`, `vendor/` | Audio, portadas, retratos, Bangers, Three.js r187 y GLB. Los créditos acompañan la distribución |

## Reglas que conviene conservar

1. **Un solo mundo.** La simulación se ejecuta a 20 Hz. `requestAnimationFrame` interpola el estado y consume `pendingEvents`. Evita disparos, daño, temporizadores o decisiones de IA desde el render. No dupliques el estado del juego en el DOM.
2. **Dos modos de casco.** `V`, el ojo de una tarjeta y `Q/E` observan al soldado real. Solo `F` toma la puntería. Cambiar de unidad suelta esa puntería. Respeta las manos ocupadas, los placajes, los rescates y el paso al siguiente superviviente. Un muerto no habla ni dispara.
3. **Movimiento en metros.** El suelo es XZ. Y representa la altura y +Z lleva al puente. Usa las dimensiones y la rotación físicas de cada vehículo. Invalida rutas tras cambios de obstáculos. Una ruta imposible no cuenta como llegada ni autoriza a entregar una caja. Las velocidades de reclutas y refuerzos también salen de `MARCH`.
4. **Persistencia por oleada.** Un reintento restaura el punto de control de ese nivel, incluida la semilla. Una centinela destruida se retira de `turrets` y deja un registro en `turretWrecks`. Libera las reservas de cajas y torretas al cancelar órdenes. No alteres el historial del punto de control al actualizar la partida.
5. **Diálogos.** Usa `pushBubble` y frases de `BARKS`. Mantén en el mismo orden las preguntas y respuestas de preparación. Una respuesta debe seguir siendo pertinente cuando toca emitirla. La última granada se resuelve únicamente al morir por mordeduras, con aliados y civiles fuera del radio.
6. **Presupuesto gráfico y sonoro.** Usa instancias, geometría combinada, texturas compartidas y niveles de detalle. La escena usa siete luces puntuales. Revisa la primera aparición de efectos y los reintentos además de la media de FPS. Hay 58 muestras y un límite de 26 voces de efectos. Conserva el juego sin dependencias de red. El alfa del color identifica la capa en `inkPass.js`: .05 piezas encendidas, .25 infectados, .5 unidades y vecinos, .75 atrezo de combate y 1 ciudad. Mantén esos valores al crear materiales.
7. **Paquete sin conexión.** `scripts/portable.mjs` recorre imports relativos estáticos `from './modulo.js'` sin ciclos. Al añadir medios revisa el catálogo de `modelLibrary.js`, la lista de recursos en el empaquetador, las comprobaciones de recuento y las licencias. Para refrescar los retratos ejecuta `node scripts/portraits.mjs` dentro de la carpeta editable.

## Verificar un cambio

- `npm test` comprueba simulación, navegación y blindados. `npm run test:campaign` reproduce tres semillas en ambos mapas. Para aislar un caso usa, por ejemplo, `npm run test:campaign -- 21111`. Las semillas de campaña reproducen también la secuencia aleatoria del test. El número de M2 que ve el jugador fija el trazado.
- `npm run verify` ejecuta en serie las pruebas anteriores y las de Chrome. Los comandos separados están en el [README](README.md). Inspecciona `verify/` para ver capturas, estado por oleada y JSON. Solo las imágenes elegidas para documentación se copian al árbol versionado.
- Para reproducir un mapa desde la consola del navegador, usa `window.__CORDON_CERO__.setMap('corredor', 23456)`. Esta llamada inicia una nueva partida del sector. `getWorld()` y `getScene()` permiten inspeccionar el estado actual. `window.qa` solo existe en el servidor instrumentado que crean las pruebas.
- Para medir, cierra las demás pruebas gráficas y ejecuta `npm run verify:combat -- combate 1200`. Registra GPU, resolución, p95, peor fotograma, población antes de reponer y errores WebGL. Evita extrapolar los resultados a otros equipos.
- Para entregar, ejecuta `npm run build` y `npm run verify:portable`. En Windows con PowerShell 7 ejecuta además `npm run build:zip` y `npm run verify:zip`. Revisa `git status --short` y `git diff --check`. Actualiza la documentación si cambian las reglas, los atajos o el alcance de las pruebas.
