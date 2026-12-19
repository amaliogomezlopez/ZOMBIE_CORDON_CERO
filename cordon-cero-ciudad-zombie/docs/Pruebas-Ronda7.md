# Cordón Cero · Dificultad y mando en la ronda 7

**19 de diciembre de 2026** · [Jugar](../Cordon-Cero-Jugar.html) · [Manual de campo](../mvp-prototipo/README-MVP.md) · [Cambios](../REGISTRO_MEJORAS_Y_FEEDBACK.md)

**Las pruebas iniciales confirmaron que Avenida Larga se podía ganar sin intervenir.** Antes de los cambios, las tres campañas de referencia de ese mapa acabaron en victoria con el puente al 100 %. En Encrucijada, con las mismas semillas, el pelotón perdió las tres. Por eso la dificultad se ajustó por separado para cada zona.

## Qué diferencia marcan las decisiones

Victorias al terminar las cinco oleadas. Cada casilla representa seis campañas en el mismo sector con las semillas 12345, 21111, 43211, 10234, 85432 y 33333. Se ejecutaron 84 campañas en total para esta tabla.

| Sector y dificultad | Sin órdenes | Solo en preparación | Preparación y asalto |
|---|---:|---:|---:|
| Encrucijada · Clásico | 0/6 | Sin medir | Sin medir |
| Avenida Larga · Clásico | 6/6 | Sin medir | Sin medir |
| Encrucijada · Táctico | 0/6 | 6/6 | 6/6 |
| Avenida Larga · Táctico | 0/6 | 5/6 | 5/6 |
| Encrucijada · Asedio | 0/6 | 2/6 | 5/6 |
| Avenida Larga · Asedio | 0/6 | 4/6 | 5/6 |

En **Táctico**, el pelotón abandonado a su suerte siempre superó la primera oleada en esta muestra. Las seis partidas de Encrucijada acabaron en la segunda. En Avenida Larga se perdieron dos en la segunda y cuatro en la tercera, una de ellas antes de empezar el nuevo asalto. Los infectados que quedan en la calle siguen atacando durante la preparación. El contador separa ahora los que están presentes de los previstos.

Una buena preparación bastó para conseguir 11 victorias en Táctico. En **Asedio**, intervenir también durante el asalto elevó el resultado de 6 a 10 victorias en las mismas 12 combinaciones de mapa y semilla. El desenlace lo determinan los combates, la integridad del puente y la supervivencia del pelotón.

### Comprobación con seis semillas nuevas

Se repitieron los dos modos nuevos con 14891, 36917, 51073, 79861, 90797 y 64993, sin volver a ajustar los perfiles. Son 72 campañas adicionales. Cada casilla de la siguiente tabla agrupa los dos mapas.

| Dificultad y muestra | Sin órdenes | Solo en preparación | Preparación y asalto |
|---|---:|---:|---:|
| Táctico · segundo grupo | 0/12 | 12/12 | 12/12 |
| Asedio · segundo grupo | 0/12 | 7/12 | 7/12 |
| **Táctico · ambos grupos** | **0/24** | **23/24** | **23/24** |
| **Asedio · ambos grupos** | **0/24** | **13/24** | **17/24** |

En las 48 campañas sin órdenes de ambos grupos, Táctico terminó 17 veces en la segunda oleada y siete en la tercera. En Asedio, dos derrotas llegaron ya en la primera oleada y las otras 22 en la segunda.

En Asedio, la ventaja de intervenir durante el asalto varía con la partida. En el segundo grupo hubo un triunfo adicional en Encrucijada y uno menos en Avenida Larga. En las doce semillas de Avenida Larga, ambas tácticas dieron ocho victorias. En Encrucijada la diferencia acumulada fue de cinco a nueve.

### Cómo se midió

[El simulador de equilibrio](../mvp-prototipo/scripts/test-balance.mjs) usa los pasos de 0,05 s del juego, el presupuesto habitual y las restricciones de cada herramienta. En cada mapa se repite la semilla con estas pautas.

- **Sin órdenes.** Solo actúan las unidades autónomas y los refuerzos normales.
- **Solo en preparación.** El guion pide el convoy, coloca torretas en posiciones predefinidas, mina las rejillas cuando queda presupuesto y recluta fusileros. Deja cada asalto al pelotón.
- **Preparación y asalto.** Además, el guion revisa el combate cada segundo. Prioriza el puente si hay corredores de incursión y a los enemigos a distancia en los demás casos. Puede pedir convoy, dron, tanque y munición, desviar una incursión con una bengala y lanzar napalm si detecta un grupo numeroso separado de aliados y civiles.

Las decisiones programadas pueden encadenar varias compras en un instante y conocen las posiciones exactas. Los resultados permiten comparar pautas de juego. Para estimar la dificultad que percibirá una persona harían falta partidas con jugadores. La semilla visible en Avenida Larga identifica su trazado. El ensayo controla además la secuencia aleatoria del combate.

```powershell
npm run test:balance -- clasico auto 12345 21111 43211 10234 85432 33333
npm run test:balance -- tactico todos 12345 21111 43211 10234 85432 33333
npm run test:balance -- asedio todos 12345 21111 43211 10234 85432 33333
npm run test:balance -- tactico todos 14891 36917 51073 79861 90797 64993
npm run test:balance -- asedio todos 14891 36917 51073 79861 90797 64993
npm run test:campaign -- 12345 21111 43211 10234 85432 33333
```

El último comando añade comprobaciones de movimiento, recursos, placajes y coordenadas a las partidas sin órdenes en Táctico. En los doce recorridos no se detectaron atascos persistentes, recursos inválidos ni errores de simulación.

## Qué se puede anticipar

![Aviso de incursión, rejilla señalada y ayuda de las minas en la preparación de Encrucijada](mando-ronda7.jpg)

Cada celda incluye los infectados de la cola general y los grupos adicionales que se pueden evitar sellando el metro. Los aulladores, las infecciones de civiles, las ratitas y las salidas normales por rejillas abiertas pueden sumar más. La cifra es la previsión de la oleada completa. Sigue habiendo un límite de 650 enemigos simultáneos.

| Sector y dificultad | 1 | 2 | 3 | 4 | 5 |
|---|---:|---:|---:|---:|---:|
| Encrucijada · Clásico | 187 | 280 | 380 | 490 | 610 |
| Encrucijada · Táctico | 191 + 6 | 284 + 16 | 386 + 20 | 499 + 36 | 622 + 42 |
| Encrucijada · Asedio | 212 + 10 | 317 + 24 | 430 + 28 | 557 + 48 | 692 + 54 |
| Avenida Larga · Clásico | 252 | 379 | 514 | 662 | 822 |
| Avenida Larga · Táctico | 300 + 16 | 452 + 36 | 612 + 40 | 792 + 66 | 987 + 72 |
| Avenida Larga · Asedio | 322 + 22 | 483 + 48 | 656 + 52 | 851 + 84 | 1060 + 90 |

La [configuración de dificultad](../mvp-prototipo/src/sim/difficulty.js) define la composición, velocidad, resistencia, alcance y frecuencia de fuego. En Táctico y Asedio hay una primera salida a los 7 s, una segunda a los 19 s desde la segunda oleada y otra a los 32 s en las dos últimas. La radio desplegada indica rejillas, tiempos y tamaños. El aviso centra la cámara en la amenaza. Los impactos de ácido se señalan en verde y los de escombros en rojo. En una calle despejada de Encrucijada, un escupidor a 23 m y un lanzador a 29 m alcanzan a disparar desde su posición inicial en Asedio. En los otros dos modos necesitan acercarse.

## Comprobaciones de los controles

![Selector de dificultad y opciones del tablero durante una pausa](ajustes-ronda7.jpg)

- `npm test` pasó los 36 casos. Los nuevos comprueban los perfiles, la distancia y la cadencia reales de los proyectiles, el punto de control, la cancelación de la incursión, el coste y duración de la bengala, la prioridad de tiro y el rodeo de un vehículo en diagonal.
- La prueba de mando comprueba la pausa previa y la vuelta a 2×, el cierre sin guardar, el cambio de dificultad, la recuperación de las preferencias, la selección de una unidad y la pausa con Espacio, la prioridad, la bengala y la limpieza de los indicadores tras reintentar.
- Para comprobar los dos anillos de impacto por separado se insertan dos proyectiles de prueba y se verifica el número de marcas antes y después de reiniciar. El combate real se mide aparte.
- Se revisaron las barras de 12 soldados en seis anchos de 900 a 1920 píxeles. El caso de 22 añade un apagón, cifras de cuatro dígitos y nueve anchos de 390 a 1920 píxeles. En pantallas estrechas la lista de retratos admite desplazamiento. Las comprobaciones de tamaño se ejecutan en Chrome de escritorio. Los controles se han diseñado para teclado y ratón.
- La prueba de avisos coloca dos embestidores, un coloso y un lanzador. Comprueba que se identifique el blanco real, que solo se marque la embestida inminente y que el aviso de placaje quede separado del diálogo. Con **Tab** aparecen los dos embestidores.
- Se probó la primera persona desde el teclado y los retratos. Se comprobó el control manual, la vuelta a la IA al cambiar de soldado, la altura al caer, el reintento y el cambio de sector. También se decodificaron las 58 muestras y se comprobó el límite de 26 voces.

## Carga de combate y entregas

Para reproducir la batería completa ejecuta `npm run verify` desde la raíz. La medición final se puede repetir por separado con `npm run verify:combat -- combate 1200`. Se usó Node.js 24.14.1, Chrome 159 sin ventana, WebGL 2 y ANGLE sobre Direct3D 11 en una NVIDIA GeForce RTX 4070 SUPER.

![Avisos de impacto, heridos y blanco compartido durante la prueba de carga](combate-ronda7.jpg)

La escena de prueba empieza con 220 infectados de once tipos, el pelotón, tres centinelas, la interfaz y el sonido activos. Incluye el primer despliegue del dron y los impactos de napalm. Se calientan 75 fotogramas y se miden 1200 a velocidad 1× por resolución. La población se registra antes de reponer bajas.

| Resolución | FPS medios | Mediana | p95 | Peor fotograma | Más de 33,33 ms | Vivos mín. / media / máx. | Fotogramas con ≥180 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1366 × 768 | 192,01 | 4,5 ms | 7,8 ms | 90 ms | 4 | 136 / 219,65 / 223 | 99,58 % |
| 1920 × 1080 | 191,57 | 4,6 ms | 8,1 ms | 171,4 ms | 1 | 138 / 221,73 / 233 | 99,67 % |

Hubo cinco fotogramas de más de 33,33 ms entre los 2400 medidos. Los más lentos duraron 90 ms en 1366 × 768 y 171,4 ms en 1920 × 1080. El dron entró en el fotograma 8 y el napalm en el 36. Los picos llegaron más tarde, entre los fotogramas 129 y 493, con 41 programas WebGL cargados. El ensayo no identifica una causa única.

La escena mantuvo las siete luces puntuales. Las dos mediciones terminaron con cero errores WebGL y conservaron el contexto. Se comprobaron pausa, reanudación y reintento. La comprobación de reanudación espera un avance del reloj del mundo a velocidad 1×, con un límite de un segundo. En una pantalla de 240 Hz, contar doce fotogramas podía agotar la espera antes de que transcurriera un paso de simulación.

También se jugó una primera oleada desde el HTML autónomo sin red, en Avenida Larga, Asedio y trazado 73775. Se adelantó el asalto tras plantar minas, pedir un convoy y priorizar el puente. Se lanzó una bengala y se dejó actuar al pelotón a 1×. Llegaron 11 soldados a la preparación del segundo nivel, con el puente al 100 % y tres infectados en la calle. Desde la bengala hasta la transición se observaron 9581 fotogramas a 1366 × 768, hasta 79 enemigos vivos, cuatro proyectiles de ácido y una roca en vuelo como máximos de cada tipo. Se registraron 234,4 FPS medios, un p95 de 5,3 ms y un máximo de 83,3 ms, sin errores WebGL. Es una partida puntual que incluye tiempos de simulación y renderizado del navegador.

Estas medidas corresponden a este equipo y a las cargas descritas. El límite de 650 enemigos simultáneos se comprueba por separado en simulación. El rendimiento con 650 en pantalla y en otros equipos queda sin medir.

- `npm run build` y `npm run verify:portable` generan y abren el HTML mediante `file:` con la red desactivada. Se validaron la fuente, los 14 modelos, las 58 muestras, el disparo manual, el cambio de sector a Asedio, la prioridad de puente, una bengala y el reintento con la misma semilla.
- `npm run build:zip` y `npm run verify:zip` generan, extraen y prueban la carpeta con su propio servidor local. Se verificaron los once tipos de infectado, diez reintentos, las escalas de resolución del 85 %, 70 % y 100 % y la estabilidad de geometrías y texturas entre las muestras de control.
