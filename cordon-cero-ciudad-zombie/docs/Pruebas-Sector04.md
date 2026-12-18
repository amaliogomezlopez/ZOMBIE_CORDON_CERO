# Cordón Cero · Pruebas del Sector 04

Se usó Google Chrome 159 sin ventana, WebGL 2 sobre ANGLE y una NVIDIA GeForce RTX 4070 SUPER. Las mediciones se hicieron en este equipo y dependen de la resolución, la GPU, el navegador y las aplicaciones en segundo plano.

## Comparación con el prototipo anterior

Con la simulación pausada, la misma cámara táctica a 1366 × 768 y 320 infectados repartidos en la avenida, se midió el trabajo de renderizado de un fotograma tras el calentamiento. Se ocultó la interfaz para aislar el dibujo 3D. Las llamadas incluyen el acabado de cómic en la versión nueva.

| Métrica de Three.js | Anterior | Cartoon táctico | Reducción |
|---|---:|---:|---:|
| Llamadas de dibujo | 5.093 | 309 | 93,9 % |
| Triángulos | 1.903.426 | 511.018 | 73,2 % |
| Texturas registradas | 586 | 54 | 90,8 % |

El número de texturas incluye lo visto por las cámaras anteriores en el recorrido. La memoria en bytes de cada textura depende de su resolución. En el [comparador interactivo](../Cordon-Cero-Comparador.html) puedes arrastrar la línea sobre diez escenas y escuchar nueve pistas. [Registro anterior](../mvp-prototipo/verify/antes/results.json) y [registro final](../mvp-prototipo/verify/final/results.json).

## Combate en movimiento

El [ensayo de combate](../mvp-prototipo/scripts/combat.mjs) usa siete clases de infectados, tres torretas, bengala, napalm, escuadra, sonido e interfaz. Repone infectados para mantener la carga. Después de 75 fotogramas de calentamiento se midieron 1.200 intervalos de animación por resolución, unos cinco segundos de juego a velocidad normal.

| Resolución nativa | Infectados vivos | FPS medios | P95 | Peor intervalo | Intervalos de más de 33,3 ms |
|---|---:|---:|---:|---:|---:|
| 1366 × 768 | 214–233 | 238,66 | 5,2 ms | 9,7 ms | 0 |
| 1920 × 1080 | 214–228 | 240,13 | 5,0 ms | 7,1 ms | 0 |

P95 indica que el 95 % de los intervalos entre fotogramas quedó en ese tiempo o por debajo. Las cifras reflejan las llamadas de animación del navegador tras la carga. La primera compilación de sombreadores y la decodificación de audio pueden ocasionar esperas iniciales. No se ha medido la latencia de entrada ni el rendimiento de otras GPU. [Datos completos](../mvp-prototipo/verify/verificacion-final/results.json) y [captura a 1080p](../mvp-prototipo/verify/verificacion-final/combate-1920.jpg).

## Prueba con la CPU limitada

En una segunda prueba se aplicó una ralentización de CPU de factor 4 desde Chrome. La tarjeta gráfica y el resto del equipo siguieron siendo los mismos. Se observaron 480 intervalos por resolución una vez iniciado el combate. La resolución interna se adaptó automáticamente a la carga. La interfaz mantuvo la resolución de la ventana.

| Ventana | Resolución interna | FPS medios | P95 | Peor intervalo | Intervalos de más de 33,3 ms |
|---|---|---:|---:|---:|---:|
| 1366 × 768 | De 1161 × 652 a 956 × 537 | 62,33 | 22,2 ms | 34,2 ms | 2 |
| 1920 × 1080 | 1632 × 918 | 68,39 | 19,7 ms | 33,5 ms | 1 |

La variación entre pruebas depende de cómo se reparte la carga entre la CPU y la GPU, de los fotogramas iniciales y del ajuste automático. Este escenario comprueba el comportamiento bajo carga en el mismo ordenador. El rendimiento en una gráfica integrada requeriría probar ese equipo. [Mediciones con la CPU limitada](../mvp-prototipo/verify/cpu-reducida/results.json).

## Verificaciones funcionales

- Se abrió [la edición de un solo archivo](../Cordon-Cero-Jugar.html) con la red desactivada en Chrome. Los modelos y el sonido estuvieron listos a los 4,68 segundos. Se inició una oleada, se entró y salió de primera persona, se disparó y se comprobó la pausa y el reintento. [Registro sin conexión](../mvp-prototipo/verify/portable.json).
- Se cargaron los 14 GLB y se decodificaron las 58 pistas de audio. Los MP3 ocupan 1,02 MB en disco y unos 12,31 MiB al precargarse a 44,1 kHz. Se probaron panorámica estéreo, prioridad de disparos, límite de voces, ambientes de motor, rotor, lluvia y fuego, silencio y pausa.
- La [prueba de interfaz](../mvp-prototipo/verify/interfaz/results.json) pasó a anchos de 900, 1024, 1160, 1280, 1366 y 1920 píxeles. Incluye la guía, el mapa táctico, la mira, la primera persona, el convoy, la oleada, la derrota y el reintento.
- Tras extraer el ZIP, se sirvió su contenido en otro puerto sin instrumentar el juego. La prueba no detectó solicitudes externas ni errores de WebGL. Del tercer al décimo reintento se mantuvieron 184 geometrías, 57 texturas y 37 programas. Se forzaron las escalas internas de 85 %, 70 % y 100 % para verificar la recuperación de la imagen.
- El [vídeo de demostración](../Cordon-Cero-Combate.mp4) está grabado directamente del lienzo WebGL y la salida estéreo de Web Audio. La secuencia de cámara y los encuentros están preparados para enseñar distintas distancias, armas y efectos. La partida normal sigue su propia progresión de cinco oleadas.

Los pasos para repetir las pruebas están en el [README del proyecto](../mvp-prototipo/README-MVP.md).
