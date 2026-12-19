# Cordón Cero · Verificación de la ronda 6

**19 de diciembre de 2026** · [Juego](../Cordon-Cero-Jugar.html) · [Registro de cambios](../REGISTRO_MEJORAS_Y_FEEDBACK.md) · [Cómo reproducir las pruebas](../../README.md#desarrollo-y-comprobaciones)

Revisión local con Node.js 24.14.1, Chrome sin ventana, WebGL 2 y ANGLE sobre Direct3D 11. Las pruebas de navegador usan una NVIDIA GeForce RTX 4070 SUPER. Las de simulación se ejecutan sin GPU. Las referencias a las rondas 0–5 describen lo que se ha comprobado de cada etapa en el código actual.

## Qué se comprobó

| Ronda | Casos cubiertos | Verificación reproducible |
|---|---|---|
| 0 · Distribución | Carga autónoma sin red, créditos, fuente, audio, GLB, ZIP extraído, inicio, pausa, disparo y reintento | `npm run verify:portable` y `npm run verify:zip` |
| 1 · Pelotón y rendimiento | Decisiones, coberturas, órdenes manuales, avisos por prioridad, radio, selección de blancos, siete luces puntuales, nivel de detalle y precarga | `npm test`, `npm run test:campaign`, `npm run verify:scene` y `npm run verify:combat -- combate 1200` |
| 2 · Mutantes y vehículos | Fusión interrumpida y completa, asalto y caída de torres, vuelco y fuego, convoy, blindado, refuerzos, cinco niveles de armamento, sangre, dron y proyectiles | `test-feedback.mjs`, `test-armor.mjs` y `verify:fpv` |
| 3 · Sectores y civiles | Cambio M1 → M2 → M1, infección de civiles, rutas con nuevas defensas, ratitas, límites de unidades, granadas de grupo, minas, hospital, dron y hormigón | `test-navigation.mjs`, `test-feedback.mjs`, `verify:browser` y `verify:ui` |
| 4 · Radio, bajas y ciudad | Protección VIP, llamada autónoma y tres impactos, tiro por zonas y ralentización, retirada por salud, arrastre, reanimación, devoración, cristales, farolas, estéreo y volumen al recargar la página | `test-feedback.mjs`, `verify:audio`, `verify:browser` y `verify:fpv` |
| 5 · Fases y dificultad | Bloqueos de teclado y botones, presupuesto, caja de munición, atención de un aliado y una torreta, placaje, veto de disparos, 104 semillas, transiciones A/B/C, oleadas y límite de 650 | `npm test`, `npm run test:campaign` y `npm run verify:browser` |
| 6 · Revisión actual | Cruces entre soldados, velocidad con equipo, salida por el puente, trepa en vehículos, restos de torreta, avance del tanque, diálogos, última defensa, sincronía del casco, apuntado manual y audio de especialistas | `npm run verify` y pruebas de ambas ediciones |

Las pruebas de simulación están en [scripts](../mvp-prototipo/scripts/). `npm test` agrupa **27 casos funcionales** y dos archivos de escenarios de navegación y blindados. El total que comunica Node es **29/29**. El recorrido abreviado de niveles fuerza el final de cada asalto para probar las transiciones. Las campañas de la siguiente tabla transcurren sin adelantar el reloj ni modificar el terreno.

## Seis campañas sin órdenes del jugador

| Semilla del ensayo | M1 tras la primera oleada | Resultado M1 | Resultado M2 | Civiles salvados en M2 |
|---|---|---|---|---|
| 12345 | 9 de 12 | Pelotón perdido en la segunda | Victoria con 15 vivos | 29 de 59 |
| 21111 | 11 de 12 | Pelotón perdido en la segunda | Victoria con 17 vivos | 32 de 64 |
| 43211 | 10 de 12 | Pelotón perdido en la segunda | Victoria con 18 vivos | 37 de 60 |

**En estas seis partidas no se detectaron bloqueos persistentes de civiles, aliados o infectados ni estados numéricos inválidos.** Se vigilan desplazamientos netos para distinguir una orden de marcha que no progresa de una pausa de fuego, un combate cuerpo a cuerpo o una espera de turno en una torre. El número de vivos incluye refuerzos y heridos. La victoria se decide por tiempo, puente y supervivencia del pelotón. Un superviviente puede estar terminando un rescate fuera del helipuerto.

La diferencia de dificultad es relevante. Encrucijada expone los flancos desde el principio. En Avenida Larga los defensores concentran el fuego, empiezan con más barreras y disponen de un artillero pesado. Se mantuvieron esas diferencias entre mapas. Tres semillas por sector son una comprobación de regresiones, no una estimación de la probabilidad de ganar.

Para reproducir el lote usa `npm run test:campaign`. Para repetir solo una semilla usa `npm run test:campaign -- 12345`. El informe local se guarda en `mvp-prototipo/verify/campaign/`. El número que aparece en M2 fija el trazado. El guion de prueba fija también los sorteos de combate.

## Casos que revelaron errores

- **Movimiento.** 842 recorridos de evacuación en calle libre, con obstáculos y con cambios de geometría, a 1,55 m/s. Se probó un encierro en U y la reapertura del puente tras un cierre total. En 168 marchas del pelotón se verificó la llegada al objetivo. Se añadió un encuentro frontal junto a un autobús a 20, 30 y 60 pasos por segundo. Un soldado sin munición en la zona de extracción ya no vuelve al depósito.
- **Trepa.** Diez cruces completos de taxi y autobús con caminante, corredor, ratita, bruto y Coloso. Se verifica la altura durante el cruce y el aterrizaje. Un Coloso que rozaba un sedán necesitaba más margen para girar. El desvío usa ahora el radio físico de cada tipo. En Chrome, sobre el primer autobús de la semilla 23456, se midieron 3,03 m y se comprobó la vuelta al suelo.
- **Blindados.** 103 recorridos del tanque. En 99 llegó al extremo por sí solo. En cuatro, un bloqueo rígido exigió reabrir el paso. La prueba incluye ocho aperturas de sacos. Se probaron por separado atropello, fuego independiente del cañón y de la ametralladora, daño al tanque, redespliegue, convoy bloqueado y cuatro entradas simultáneas. Una centinela no se rompe al otro lado de un muro. Tras un impacto directo sus restos no admiten una caja ni otra torreta encima.
- **Heridos y diálogo.** Una réplica se cancela si quien inició la conversación cae o cambia de tarea. Se comprobó que la alerta desaparece al rescatar a un compañero y que la última granada solo se gasta una vez. Se exige una mordedura mortal, una granada disponible, al menos tres enemigos en 4,2 m y ausencia de otros soldados o civiles en 5,2 m.
- **Interacción.** Se probaron 19 combinaciones de fase, presupuesto y atajo. Una entrega cancelada suelta la caja y la reserva. Soldar una rejilla ya cerrada deja de puntuar. La mira respeta la altura del tirador y del blanco, los estados de manos ocupadas y la pausa. El modo de observación deja a la IA disparar y moverse. El cambio de unidad sale de la puntería manual.

![Infectados alcanzando el techo del primer autobús de Avenida Larga](trepa-autobus.jpg)

La captura usa el mapa y la física del juego. En este ensayo se detiene el fuego de los defensores para observar la subida sin que abatan al grupo antes de alcanzar el techo.

## Prueba de carga

`npm run verify:combat -- combate 1200` mide dos ventanas con densidad de píxel 1. Cada una tiene 75 fotogramas de calentamiento y 1.200 medidos, 220 infectados al inicio, 11 tipos, HUD y sonido activos, centinelas, dron y napalm. Se mide la población antes de reemplazar las bajas. No se hacen capturas durante el intervalo medido.

| Resolución | FPS medios | Mediana | p95 | Peor fotograma | Más de 33,33 ms | Vivos mín. / media / máx. | Fotogramas con ≥180 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1366 × 768 | 219,89 | 4,1 ms | 6,6 ms | 125 ms | 3 | 131 / 221,25 / 232 | 99,83 % |
| 1920 × 1080 | 228,68 | 4,1 ms | 6,3 ms | 125,3 ms | 1 | 132 / 220,07 / 225 | 99,83 % |

Las bajas simultáneas por explosiones producen mínimos breves. El informe conserva el mínimo y comprueba una media de al menos 200 vivos y al menos 180 en el 95 % de los fotogramas. La prueba también exige disparos, efectos, pausa, reanudación, reintento y un contexto WebGL válido.

La precarga incluye partículas, proyectiles y restos de centinela. Las dos resoluciones comenzaron y terminaron el intervalo medido con 41 programas WebGL y ninguna pérdida de contexto. Durante las pruebas de esta revisión se observaron fotogramas lentos aislados incluso tras la precarga. En una medición de diagnóstico, 123 ms de un pico de 129 ms transcurrieron antes de la siguiente llamada de `requestAnimationFrame`. La prueba no permite atribuir ese retraso a una causa única. **Los FPS de esta máquina no garantizan la misma fluidez en equipos integrados, móviles ni otros navegadores.** El ensayo de 650 comprueba el límite lógico. El ensayo de rendimiento usa una horda sostenida de unas 220 unidades.

## Interfaz, sonido y entregas

- Sin recortes detectados en el HUD a 900, 1024, 1160, 1280, 1366 y 1920 píxeles de ancho. Se comprobaron los nombres de sector, los retratos, la guía, el cambio de mapa sin duplicar el lienzo, la primera persona desde las tarjetas y el informe final.
- Se decodificaron 58 muestras y se comprobó el tope de 26 voces de efectos. Se probaron los ambientes de motor, rotor, lluvia y fuego, panorama estéreo, volumen al 45 % después de recargar, y las seis combinaciones de IA y disparo manual de HVY, EXO y PYRO.
- El HTML se abrió desde `file:` con el navegador sin red, 14 modelos, 58 muestras, fuente operativa y cero errores WebGL. Se comprobó que observar no consume una bala por clic y que apuntar y disparar sí la consume, de 160 a 159 con trazadora.
- El ZIP se extrajo y probó desde su propio servidor, sin instrumentación. Se verificaron los once tipos, diez reintentos, resolución al 100 %, 85 % y 70 %, sin pérdida de contexto ni crecimiento de geometrías o texturas entre las muestras de control.
- Se cambió de M1 a M2 con la red desactivada en el HTML autónomo. La semilla 80833 cargó los 14 modelos, desplegó la vanguardia de 57 infectados y se conservó al reintentar. No hubo errores de WebGL.
- La revisión visual cubre las escenas y capturas indicadas. Los elementos decorativos del distrito, los posibles trazados y las combinaciones de órdenes exceden el conjunto de pruebas. Los resultados se ciñen a los casos descritos.
