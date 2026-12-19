# Cordón Cero · Los cuatro golpes

**Ronda 8 · 19 de diciembre de 2026** · [Jugar](../Cordon-Cero-Jugar.html) · [Manual](../mvp-prototipo/README-MVP.md) · [Registro](../REGISTRO_MEJORAS_Y_FEEDBACK.md)

**Sin intervención, el pelotón perdió las 180 partidas de control.** Esto incluye 60 pruebas con una escuadra nueva y 120 con los mismos expedientes que iban ganando las misiones. Al limitar el mando a los objetivos se ganaron dos partidas en esas mismas 180 condiciones. Con órdenes y suministros se ganaron 43 de las 60 partidas independientes. En total se simularon **708 partidas**. El mando de prueba completó las doce campañas con progreso y otras doce con el límite de una decisión cada cinco segundos de combate.

Estos resultados corresponden a partidas simuladas. En el primer ensayo el programa revisa el estado cada segundo y puede encadenar varias órdenes en una revisión. Una persona necesita localizar el problema, mover la cámara y elegir con el ratón. Las cifras sirven para comparar estrategias y detectar bloqueos. La dificultad percibida requiere partidas con jugadores.

![Vista del monumento a Colón, el teleférico y el ferri durante la llegada a Port Vell](puerto-ronda8.jpg)

## Partidas desde cero

Cada casilla usa los mismos seis valores iniciales, 12345, 21111, 43211, 10234, 85432 y 33333. Son 180 partidas en Táctico. La prueba fija la secuencia pseudoaleatoria y la semilla del escenario. Las decisiones cambian la secuencia de sucesos a partir de la primera intervención. En Avenida Larga la semilla también determina los obstáculos físicos.

| Capítulo | Sin intervenir | Solo objetivo | Mando y suministros |
|---|---:|---:|---:|
| 01 · Plaza de Cibeles | 0/6 | 0/6 | 6/6 |
| 02 · Avenida Larga | 0/6 | 0/6 | 6/6 |
| 03 · Hospital Central | 0/6 | 0/6 | 6/6 |
| 04 · Andén fantasma | 0/6 | 0/6 | 6/6 |
| 05 · Zona industrial | 0/6 | 0/6 | 3/6 |
| 06 · Puerto | 0/6 | 0/6 | 2/6 |
| 07 · Ventanas encendidas | 0/6 | 0/6 | 6/6 |
| 08 · Silencio de radio | 0/6 | 0/6 | 1/6 |
| 09 · Pista nueve | 0/6 | 0/6 | 4/6 |
| 10 · Cordón Cero | 0/6 | 0/6 | 3/6 |

- **Sin intervenir** deja la partida en manos de la IA. El refugio, los cuadros, el triaje y otros puntos de trabajo requieren una orden explícita. Para separar el efecto de esa regla se hizo la segunda comparación.
- **Solo objetivo** asigna escoltas, envía patrullas, marca al jefe y manda reparar el generador. Los soldados siguen combatiendo y gestionando sus granadas. Esta política no gasta suministros.
- **Mando y suministros** añade convoyes, torretas, minas, reclutas, blindado, dron, bengala, munición, prioridad de tiro y ataques sobre grupos densos si los aliados están lejos. Respeta las fases, los límites y los costes de cada acción. En esta tabla cada capítulo empieza sin veteranos ni armamento desbloqueado.

## Campañas con progreso real

Se parte de un expediente vacío. El programa de [equilibrio](../mvp-prototipo/scripts/test-balance.mjs) usa las estrellas disponibles para elegir equipo, asigna especialidades, responde al socorro y simula cada paso de 50 ms. Guarda y vuelve a leer el expediente entre capítulos. Si pierde, comprueba que la derrota no modifica el expediente y empieza de nuevo con otra semilla. A partir del segundo intento prioriza un Humvee en el acceso izquierdo. En el tercero cambia armas si ya se ha ganado el lanzagranadas. Antes de cada capítulo se ensayan dos controles con la misma semilla y copias de los mismos veteranos. Una copia queda a su aire. La otra recibe únicamente órdenes de objetivo.

Las primeras tres semillas sirvieron durante el ajuste. Las tres últimas se incorporaron para el ensayo ampliado. Son doce recorridos de diez capítulos. Durante el ajuste detectamos que un soldado que iba por munición podía encender un cuadro. Ahora hace falta asignar la tarea. En el hospital y el metro aumentan los ataques laterales anunciados y se mantiene la opción de soldar las rejillas.

| Dificultad | Semilla | Victorias / intentos | Estrellas | Evacuados | Sin intervenir | Solo objetivo |
|---|---:|---:|---:|---:|---:|---:|
| Táctico | 12345 | 10/11 | 28/30 | 384 | 0/10 | 0/10 |
| Táctico | 21111 | 10/10 | 26/30 | 420 | 0/10 | 1/10 |
| Táctico | 43211 | 10/10 | 28/30 | 419 | 0/10 | 0/10 |
| Táctico | 72391 | 10/10 | 26/30 | 415 | 0/10 | 1/10 |
| Táctico | 19473 | 10/10 | 28/30 | 363 | 0/10 | 0/10 |
| Táctico | 98123 | 10/10 | 28/30 | 405 | 0/10 | 0/10 |
| Asedio | 12345 | 10/12 | 28/30 | 380 | 0/10 | 0/10 |
| Asedio | 21111 | 10/13 | 26/30 | 424 | 0/10 | 0/10 |
| Asedio | 43211 | 10/13 | 28/30 | 405 | 0/10 | 0/10 |
| Asedio | 72391 | 10/12 | 28/30 | 404 | 0/10 | 0/10 |
| Asedio | 19473 | 10/11 | 28/30 | 358 | 0/10 | 0/10 |
| Asedio | 98123 | 10/14 | 28/30 | 341 | 0/10 | 0/10 |

Las dos victorias con órdenes de objetivo y sin gasto de suministros fueron el hospital de la semilla 21111 y la zona industrial de la 72391, en Táctico. Hubo 61 intentos activos en Táctico y 75 en Asedio, más 240 controles. Sumados a las partidas independientes, son **556 partidas de equilibrio**. El capítulo 8 fue el más duro para un pelotón nuevo. Conviene aprovechar la armería y los ascensos antes de visitar la base.

```powershell
npm run test:story:balance -- tactico ambos 12345 21111 43211 10234 85432 33333
npm run test:story:balance -- tactico objetivos 12345 21111 43211 10234 85432 33333
npm run test:story:balance -- tactico comparar 12345 21111 43211 72391 19473 98123
npm run test:story:balance -- asedio comparar 12345 21111 43211 72391 19473 98123
```

## ¿Cuánto tiempo hay para dar órdenes?

Se repitieron los doce recorridos con otra restricción. Durante los asaltos, **una sola decisión cada cinco segundos**, incluido cambiar la prioridad de fuego, enviar una escolta, llamar al convoy o responder a un aviso. El programa solo elige blancos visibles para el ataque aéreo. Se mantienen los preparativos de cada oleada, que el jugador puede hacer en pausa. Una decisión puede ser una orden a varios soldados y requerir más de un clic. Se usaron las mismas seis semillas y un expediente nuevo en cada campaña.

| Dificultad | Intentos para superar 60 misiones | Campañas completadas | Intentos en cada semilla, en orden |
|---|---:|---:|---|
| Táctico | 61 | 6/6 | 11 · 10 · 10 · 10 · 10 · 10 |
| Asedio | 91 | 6/6 | 16 · 14 · 16 · 13 · 17 · 15 |

En Táctico solo hubo que repetir Avenida Larga. En Asedio, 8 derrotas se produjeron en la base militar, 6 en el viaducto y 5 en el aeropuerto. Los otros tropiezos fueron en la avenida (4), la refinería (4), el puerto (3) y el barrio (1). Conviene mantener una escuadra de reserva y usar la pausa cuando se abren varios frentes. Estas 152 partidas elevan el total a **708 partidas simuladas de equilibrio**. El recorrido de navegador que sigue se contabiliza aparte.

```powershell
npm run test:story:balance -- tactico intervalos 12345 21111 43211 72391 19473 98123
npm run test:story:balance -- asedio intervalos 12345 21111 43211 72391 19473 98123
```

## De la portada a la segunda misión

El [recorrido de Cibeles](../mvp-prototipo/scripts/test-story-play.mjs) abre el HTML autónomo en Chrome a 1600 × 900 con el navegador sin conexión. Lee las posiciones y el estado de las herramientas. Todas las acciones pasan por el teclado, el ratón o los botones de la versión publicada. Se permite la pausa táctica durante la preparación y se usa la velocidad 3× en combate. El programa comprueba que la página carece del objeto de instrumentación de pruebas.

En la primera ejecución del HTML se abrieron las compuertas del refugio durante la primera oleada. Se salvaron **32 de 34 civiles**, sobrevivieron **21 de 24 soldados** y el paso sur conservó el **100 %** de su integridad. Hubo 3248 bajas enemigas y ningún reintento. Tras el epílogo, la prueba saltó a la quinta oleada en el informe y buscó el último instante con el teclado. Verificó las tres estrellas, el desbloqueo de Avenida Larga y la persistencia del expediente al recargar la página. El resultado exacto puede variar con el tiempo de respuesta del navegador.

![Informe de Cibeles con la quinta oleada seleccionada en la repetición](informe-ronda8.jpg)

```powershell
npm run verify:mission -- --portable
```

## Entregas y traslado

Se reconstruyeron y verificaron las dos ediciones. El [archivo autónomo](../Cordon-Cero-Jugar.html) ocupa 23 166 989 bytes y se abrió desde disco con el navegador sin red. Se cargaron los 65 módulos, los 14 modelos, la tipografía, las 58 muestras de efectos, el mapa, el cómic y la locución inicial. El visor consumió munición al tomar el arma y se comprobó el reintento de la segunda partida rápida. No hubo solicitudes HTTP ni errores de WebGL.

El [ZIP](../Cordon-Cero-Sector04.zip) ocupa 17 845 225 bytes. Se comprobó el contenido de cada archivo al crearlo y después se extrajo a una carpeta de prueba. Se abrió mediante su propio servidor local. Se probaron las escalas internas 0,85, 0,7 y 1, los 23 tipos de enemigo, la carga de escenas, el audio y el inicio de campaña. Cada distribución incluye 14 ilustraciones de historia y 54 locuciones.

En una segunda partida completa en el HTML definitivo, el mando de prueba logró tres estrellas, 30 evacuados y 3293 bajas enemigas sin reintentar. Descargó el expediente desde el cuartel. El servidor del ZIP abrió un perfil vacío con nueve capítulos bloqueados. Se importó esa copia, se recargó el juego y se verificó la igualdad de todos los campos del expediente. Avenida Larga aparecía seleccionada y quedaban ocho capítulos bloqueados.

```powershell
npm run build
npm run build:zip
npm run verify:portable
npm run verify:zip -- -Traslado
```

## Recorrido de campaña con los controles publicados

Se abrió el archivo autónomo desde disco, con Chrome sin conexión y un perfil vacío en Táctico. El [controlador](../mvp-prototipo/scripts/test-story-play.mjs) consulta las posiciones y estadísticas de la partida. Los cambios de armamento, los ascensos, las selecciones, los envíos a un objetivo y las acciones de combate se hacen con el teclado y el ratón del juego. En preparación se usa la pausa y se adelanta el asalto con el botón de oleada. Durante el combate se juega a 3×. En este recorrido se saltan las introducciones y se comprueba la llegada a cada epílogo. La prueba de escenas cubre por separado la reproducción de las voces.

En la [quinta oleada del metro](metro-ronda8.jpg) se cortó la corriente con los dos cuadros ya activados. El objetivo volvió a pedir una reparación. La patrulla consiguió restablecer la red y sacar el tren. Al llegar al barrio, el expediente sumaba 17 estrellas, 215 civiles a salvo y las dos postales. El equipo había perdido dos soldados en el hospital, por lo que recibió plata a pesar de cubrir los dos puestos de triaje y abatir al Celador.

La prueba completó las **50 oleadas** sin reintentos y sumó **28 de 30 estrellas**. Evacuó a 354 personas, atendió 20 avisos y abatió a 37 369 infectados. Tras la victoria en el viaducto se abrió la escena secreta y, al recargar el archivo, las diez misiones seguían accesibles. Se comprobó el último recuento en la repetición de cada informe. No se registraron errores de JavaScript ni de WebGL.

| Misión | Objetivo | Estrellas | Evacuados | Avisos resueltos | Soldados vivos | Bajas enemigas | Reintentos |
|---|---|---:|---:|---:|---:|---:|---:|
| Plaza de Cibeles | Refugio | 3 | 65 | 2 | 22 | 3253 | 0 |
| Avenida Larga | Blindado | 3 | 30 | 2 | 21 | 5132 | 0 |
| Hospital Central | Triajes y Celador | 2 | 32 | 2 | 22 | 3649 | 0 |
| Andén fantasma | Cuadros y corriente | 3 | 29 | 2 | 22 | 3540 | 0 |
| Zona industrial | Válvulas | 3 | 29 | 2 | 22 | 3247 | 0 |
| Puerto | Embarcaderos y Estibador | 3 | 30 | 2 | 22 | 3369 | 0 |
| Ventanas encendidas | Portales | 2 | 56 | 2 | 21 | 3435 | 0 |
| Silencio de radio | Grabación y antena | 3 | 28 | 2 | 22 | 3721 | 0 |
| Pista nueve | Balizas | 3 | 28 | 2 | 22 | 3946 | 0 |
| Cordón Cero | Coronel y convoy | 3 | 27 | 2 | 21 | 4077 | 0 |

[Informe del viaducto](campana-ronda8.jpg)

```powershell
npm run verify:mission -- --portable --campana
```

El directorio local `mvp-prototipo/verify/recorrido-html/` recoge una captura de preparación, una de la quinta oleada, un informe y una copia del expediente por misión. Para ensayar la continuación de una de esas copias parciales en el cuartel, añade `--desde ruta/al/expediente.json`. La prueba guarda los nuevos informes en `recorrido-html-continuacion/` y conserva los del primer recorrido.

Se repitió el viaducto en un perfil vacío con la copia del aeropuerto. El cuartel recuperó las nueve medallas y las dos postales. La escuadra salvó a 27 personas y abatió a 4004 enemigos. El expediente pasó de 327 a 354 civiles y de 33 292 a 37 296 bajas enemigas. Se comprobó que la escena extra se abrió con el primer subtítulo y la viñeta visibles.

```powershell
npm run verify:mission -- --portable --campana --desde cordon-cero-ciudad-zombie/mvp-prototipo/verify/recorrido-html/aeropuerto-expediente.json
```

## Qué se comprobó en el juego

El recorrido completo de `npm run verify` terminó correctamente, con **68 de 68 pruebas de simulación** superadas y las comprobaciones en Chrome que se detallan a continuación.

- **Reglas.** Las pruebas de [Historia](../mvp-prototipo/scripts/test-story.mjs) cubren los diez objetivos y sus finales, aperturas por calle, preparación y reintento, retirada y reserva, escuadras, armas, vehículos, defensas, energía, sucesos, mutantes, jefes, expedientes y Supervivencia. Se ensayan 50 recorridos del blindado y 100 de la ambulancia en la avenida. Una barrera cerrada impide que se contabilice la llegada.
- **Escenas.** El recorrido [en Chrome](../mvp-prototipo/scripts/test-story-browser.mjs) pulsa los controles de los diez capítulos, comprueba el avance de las 54 locuciones y los subtítulos, pausa y salta viñetas, entra en Cibeles y Port Vell, recoge las dos postales y revisa el progreso tras recargar. Comprueba los doce paisajes sonoros, los cierres 3D y el regreso al informe. En la pista mantiene desplegados blindado, convoy, dron, centinela, minas, caja, bengala y hospital. Para aislar los finales, esta prueba adelanta el reloj y da por cumplidos los objetivos. Las partidas de equilibrio recorren las oleadas completas.
- **Mando.** Se verifica que el radar no revele enemigos ocultos, que las alertas agrupen incidentes próximos y que **8** salte de una brecha junto al paso sur al segundo peligro con la misma patrulla y la bengala seleccionada. El recorrido también cubre el paso al casco, la puntería, la vuelta al mapa, una avería de red y la orden de concentración sobre el Celador.
- **Progreso.** Se comprueba el bloqueo por orden, la separación de campaña normal y extrema, la recepción de estrellas y los récords de Supervivencia. El navegador guarda el expediente por perfil y origen. Las derrotas no consolidan bajas. Un reintento de oleada se conserva solo en la partida abierta.
- **Copias de seguridad.** En un perfil de prueba se descarga el expediente de diez capítulos desde el cuartel. Cancelar un reinicio lo deja intacto. Tras confirmar otro reinicio se carga la descarga, se verifica que todos los datos coinciden y se descarta la misma copia al intentar abrirla en Extrema.
- **Partidas rápidas.** Se conservan Encrucijada y Avenida Larga con sus cinco oleadas y extracción en helicóptero. Las tres semillas de cada partida rápida llegan a la segunda oleada en Táctico y terminan en derrota sin intervención. No se detectaron errores de navegación ni bloqueos en esos recorridos.

[Plano de campaña](mapa-ronda8.jpg) · [Viñeta con voz](historia-ronda8.jpg) · [Apoyos](apoyos-ronda8.jpg) · [Radar y avisos](alertas-ronda8.jpg) · [Cibeles](cibeles-ronda8.jpg) · [Restaurar una copia](expediente-ronda8.jpg)

## Rendimiento del combate

Se midieron intervalos de `requestAnimationFrame` con Chrome 159.0.8154.109 sin ventana, WebGL 2 sobre ANGLE D3D11 y una NVIDIA GeForce RTX 4070 SUPER. Escala de dispositivo 1, velocidad 1× y HUD visible. El búfer interno mantuvo la resolución indicada durante toda la medición. Son resultados de este equipo y de escenas controladas.

En cada vista se hicieron 75 fotogramas de calentamiento con dron y napalm, se repuso la escena y se midieron 1200 intervalos. La oleada de carga incluye los 23 tipos, dos torretas desplegadas, un dron y un ataque aéreo. En Cibeles y el viaducto también hay Humvee, ambulancia, artillado, foco y alambre. Los refuerzos reponen la horda hasta 220 individuos. La columna de vivos recoge el mínimo, la media y el máximo **antes de reponer**. Los impactos de área explican los mínimos breves. En todas las vistas se mantuvieron al menos 180 enemigos vivos durante más del 99,8 % de los fotogramas.

| Lugar | Resolución | Vivos | FPS | p95 (ms) | Peor (ms) | Más de 33,33 ms |
|---|---|---|---:|---:|---:|---:|
| Encrucijada | 1366 × 768 | 156 / 220,60 / 224 | 238,46 | 5,9 | 8,7 | 0 |
| Encrucijada | 1920 × 1080 | 160 / 220,95 / 227 | 237,46 | 5,8 | 9,4 | 0 |
| Cibeles | 1366 × 768 | 156 / 221,67 / 230 | 233,25 | 5,7 | 64,7 | 2 |
| Cibeles | 1920 × 1080 | 155 / 221,10 / 228 | 235,26 | 5,9 | 19,2 | 0 |
| Viaducto | 1366 × 768 | 114 / 220,55 / 227 | 235,68 | 5,8 | 41,1 | 1 |
| Viaducto | 1920 × 1080 | 115 / 220,39 / 225 | 233,63 | 5,8 | 17,6 | 0 |

En la primera serie hubo tres tirones aislados en 7200 intervalos. Dos en Cibeles a los 2,35 y 2,95 segundos de simulación y uno en el viaducto a los 3,50 segundos. Tras incorporar la escena secreta y las copias del expediente se repitió la prueba completa.

| Lugar | Resolución | Vivos | FPS | p95 (ms) | Peor (ms) | Más de 33,33 ms |
|---|---|---|---:|---:|---:|---:|
| Encrucijada | 1366 × 768 | 158 / 220,39 / 224 | 233,33 | 6,3 | 11,9 | 0 |
| Encrucijada | 1920 × 1080 | 157 / 220,32 / 224 | 234,30 | 6,3 | 11,6 | 0 |
| Cibeles | 1366 × 768 | 126 / 220,27 / 225 | 224,14 | 6,6 | 23,3 | 0 |
| Cibeles | 1920 × 1080 | 157 / 221,77 / 228 | 228,36 | 6,1 | 9,8 | 0 |
| Viaducto | 1366 × 768 | 119 / 220,21 / 225 | 208,16 | 7,2 | 64,7 | 1 |
| Viaducto | 1920 × 1080 | 112 / 220,18 / 225 | 211,60 | 7,0 | 13,3 | 0 |

El único fotograma por encima de 33,33 ms en esta segunda serie apareció a los 3,35 segundos del viaducto. El calentamiento excluye el coste de la carga inicial. No hubo errores de WebGL, pérdidas de contexto ni advertencias de consola en las doce mediciones. Todas confirmaron la pausa, la reanudación y la limpieza de enemigos, apoyos y efectos al reintentar.

```powershell
npm run verify:combat -- combate 1200
npm run verify:combat -- carga-cibeles 1200 1 cibeles
npm run verify:combat -- carga-viaducto 1200 1 cordon
```

## Horda al límite de 650

![Prueba de carga de Cibeles con 650 infectados, tres jefes y varios apoyos](horda-ronda8.jpg)

Esta captura corresponde al ensayo de carga. En la primera oleada jugable de Cibeles solo se abre Recoletos y no aparece ningún jefe. En la prueba se fuerzan 650 infectados, con los tres jefes a la vez. La cámara se aleja para abarcar las entradas. Cada fila tiene 1200 intervalos tras el calentamiento, con la misma GPU, la misma versión de Chrome y las resoluciones internas indicadas.

El primer intento de llevar el ensayo de 220 a 650 reponía a todos los caídos en la misma zona de fuego. Provocó explosiones en cadena sobre los recién llegados y solo mantuvo 560 o más vivos en el 93,25 % de los intervalos de Cibeles. Se descartó por incumplir el 95 % exigido. En la versión final del ensayo de 650, los refuerzos entran por los accesos del mapa de frente y de flanco. Se conserva el umbral del 95 %, una media de al menos 600 vivos y otra de al menos 560 instancias dibujadas.

| Lugar | Resolución | Vivos mín. / media / máx. | Dibujados de media | Con 560 o más | FPS | p95 (ms) | Peor (ms) |
|---|---|---|---:|---:|---:|---:|---:|
| Cibeles | 1366 × 768 | 546 / 649,29 / 650 | 643,91 | 99,92 % | 197,80 | 8,7 | 19,0 |
| Cibeles | 1920 × 1080 | 545 / 649,39 / 650 | 644,64 | 99,92 % | 179,89 | 9,4 | 33,4 |
| Viaducto | 1366 × 768 | 565 / 649,53 / 650 | 644,39 | 100 % | 209,80 | 8,0 | 19,5 |
| Viaducto | 1920 × 1080 | 564 / 649,51 / 650 | 643,58 | 100 % | 198,54 | 8,9 | 17,8 |

Las cuatro mediciones pasaron los controles de población, imágenes válidas, pausa y reintento. Un intervalo superó los 33,33 ms. No hubo errores de WebGL ni pérdida de contexto. El número de instancias visibles puede ser inferior al de vivos por el encuadre y los acechadores ocultos.

```powershell
npm run verify:combat -- tope-cibeles 1200 1 cibeles 650
npm run verify:combat -- tope-viaducto 1200 1 cordon 650
```

<details>
<summary>Solución de los dos recuerdos</summary>

En selección, pulsa cuatro veces en la fuente de Cibeles. En el puerto, repite la señal en el monumento a Colón. La grulla amarilla indica dónde buscar. La postal detiene el reloj. Las dos se pueden leer después desde el cuartel del mismo expediente. Cuando tengas las dos postales y hayas ganado la décima misión, busca **La última postal** en el cuartel. Si ya llevas ambas al cruzar el viaducto, la escena se reproduce después del epílogo. También puedes abrirla desde el informe de la última misión.

![Primera viñeta de la escena secreta al continuar la campaña en el segundo perfil](postal-ronda8.jpg)

</details>
