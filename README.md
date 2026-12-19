# Cordón Cero

![El blindado Centauro y el pelotón contienen la horda en el paso de peatones de Encrucijada](cordon-cero-ciudad-zombie/mvp-prototipo/assets/art/partida.jpg)

**Defensa urbana en tiempo real para navegador.** Doce soldados, una calle que se viene abajo y un puente por el que aún pasan civiles. Aguanta cinco oleadas hasta la llegada de Águila-1. Puedes dirigir el pelotón desde arriba, bajar a la calle o mirar por los ojos de cualquiera de sus integrantes.

[Edición autónoma](cordon-cero-ciudad-zombie/Cordon-Cero-Jugar.html) · [Descarga en ZIP](cordon-cero-ciudad-zombie/Cordon-Cero-Sector04.zip) · [Manual y teclas](cordon-cero-ciudad-zombie/mvp-prototipo/README-MVP.md) · [Pruebas](cordon-cero-ciudad-zombie/docs/Pruebas-Ronda7.md) · [Historial](cordon-cero-ciudad-zombie/REGISTRO_MEJORAS_Y_FEEDBACK.md)

## Jugar en un minuto

1. Descarga **Cordon-Cero-Jugar.html** y ábrelo con Chrome o Edge actualizado, con WebGL 2 y aceleración gráfica. El archivo incluye modelos, sonido, texturas, tipografía y código. Funciona sin conexión.
2. Elige sector y dificultad y pulsa **Desplegar**. El sonido se activa con la primera interacción. Para empezar con calma, pulsa **Espacio**.
3. Deja un pasillo al sur. Coloca una torreta con **T**, llama al convoy con **Mayús + S** y arrastra **B** para levantar una línea de sacos. Pulsa la doble flecha junto al reloj si prefieres cobrar un extra por los segundos de preparación que te quedan.
4. Si pierdes el puente o a todo el pelotón, el informe final permite revisar la acción y reintentar la oleada.

Si usas el ZIP, extrae la carpeta completa y abre [INICIAR-MVP.bat](cordon-cero-ciudad-zombie/mvp-prototipo/INICIAR-MVP.bat) en Windows. El iniciador utiliza Node.js o Python 3. Para trabajar desde el repositorio, ejecuta `npm start` en la raíz y abre [127.0.0.1:8765](http://127.0.0.1:8765/). El servidor solo escucha en tu equipo y sirve todos los recursos desde disco.

## Dificultad y estrategia

El juego empieza en **Táctico**. Elige **Clásico** para conservar la composición original o **Asedio** para enfrentarte a la mayor presión. La rueda de ajustes permite cambiar la dificultad y elegir cuánta información ver. Cambiar de dificultad durante el asalto requiere reiniciar esa oleada.

En Táctico y Asedio, pulsa el aviso de metro para localizar la entrada. Puedes minarla durante la preparación, sellarla al abrirse o atraer a los corredores con una bengala. Con **I** eliges a qué enemigos dar prioridad sin dejar de delegar el movimiento y el combate en los soldados.

[Ver la pantalla de mando](cordon-cero-ciudad-zombie/docs/mando-ronda7.jpg) · [Ajustes](cordon-cero-ciudad-zombie/docs/ajustes-ronda7.jpg) · [Comparativa de 156 campañas](cordon-cero-ciudad-zombie/docs/Pruebas-Ronda7.md)

## Dos sectores, dos formas de defender

| Sector | Terreno y táctica | Horda base en Clásico |
|---|---|---|
| **M1 · Encrucijada** | Sector 04. Un cruce expuesto al norte y a ambos flancos. Vigila las dos bocas de metro, las azoteas y el generador. | 187 · 280 · 380 · 490 · 610 |
| **M2 · Avenida Larga** | Sector 07. Una nueva semilla coloca autobuses, coches, búnkeres con troneras y torres. Cede terreno entre las líneas A, B y C. El reintento conserva la distribución. | 252 · 379 · 514 · 662 · 822 |

El metro abierto, los aulladores, los civiles infectados y las ratitas pueden sumar enemigos. Hay un máximo de **650 infectados simultáneos**. Cada oleada arranca con 16–18 segundos de preparación. La última exige aguantar 80 segundos de extracción. El objetivo es que sobrevivan el puente y al menos un soldado. Los civiles evacuados aportan 40 suministros cada uno.

### Lo que pasa en la calle

- **Escolta y retirada.** Los civiles caminan a 1,55 m/s, buscan paso alrededor de vehículos, barricadas y muros y cambian de ruta al modificarse la calle. Una escolta con munición cubre a los que están a su alcance. Si cierras por completo la salida, esperan a que se abra un paso.
- **Pelotón autónomo.** Los soldados reparten objetivos, defienden al oficial y al operador de radio, se cubren, recargan centinelas, reparan, escoltan, retroceden heridos y arrastran caídos. Un médico libre también lleva cajas. Las armas mejoran de nivel 1 a 5 y llegan refuerzos con artillería pesada, lanzallamas y fusil electromagnético.
- **Once amenazas.** Caminantes, corredores, brutos, hazmat, escupidores, rastreros, aulladores, embestidores, lanzadores, colosos y ratitas. Los infectados sanos son más rápidos que la tropa cargada. Trepan por coches y autobuses, saltan sacos y asaltan torres. Algunos placan y muerden. Los grandes vuelcan vehículos y una fusión puede crear un Coloso.
- **Balística y bajas.** Cada soldado tiene precisión propia. Los impactos en la cabeza multiplican el daño y los de las piernas ralentizan. Una unidad inmovilizada deja de disparar. Si la rescatan puede volver al combate. Un soldado que ya va a morir por mordeduras puede gastar su última granada si tiene una, está rodeado y no pone en peligro a compañeros ni civiles.
- **Centauro-1 y defensas.** El tanque entra en la primera oleada, busca una ruta hasta la vanguardia, arrolla infectados y dispara el cañón y la ametralladora por separado. La horda puede destruirlo. Un hazmat o un embestidor que impacta en una centinela la revienta. Los restos quedan en el suelo y bloquean la reconstrucción en ese punto.
- **La ciudad responde.** El ruido de los disparos atrae a la horda. Hay apagones, farolas abatibles, cristales, incendios, coches volcados, torres que se derrumban y explosiones en cadena. Los avisos de radio, los diálogos con réplicas y el informe final permiten seguir lo que le pasó a cada unidad.

## Ver la acción desde el casco

![El sargento Navarro dispara junto a una centinela y avisa por el bocadillo de primera persona](cordon-cero-ciudad-zombie/docs/primera-persona.jpg)

Elige una tarjeta y pulsa **V**, haz doble clic en ella o usa el icono del ojo. La cámara sigue la posición, la postura, el arma, la dirección de tiro y las acciones del soldado real. Si lo placan verás al atacante. Si lo rescatan te incorporarás con él. Al morir, la cámara busca otro superviviente.

| Control | Función |
|---|---|
| Clic · Mayús + clic · C | Seleccionar, añadir o reunir la selección completa |
| I · X | Alternar prioridad de tiro y colocar una bengala durante el asalto |
| Clic derecho · Z · H | Orden contextual, autonomía o mantener posición |
| WASD · rueda · arrastre derecho o central | Desplazar, acercar, girar o mover la cámara |
| Espacio · 1 / 2 / 3 / 4 · Tab | Pausa, velocidades 0,25× / 1× / 2× / 3× y visión táctica |
| V · Q / E | Entrar y salir del casco o recorrer la escuadra |
| F · L · clic izquierdo | Tomar la puntería, fijar el ratón y disparar. El movimiento sigue a cargo de la IA. Cambiar de soldado devuelve el control del arma a la IA |

La [guía de partida](cordon-cero-ciudad-zombie/mvp-prototipo/README-MVP.md) recoge todas las herramientas, su fase, coste, límites y atajos.

## Tecnología y estructura

El juego está escrito en **JavaScript con módulos ES**, Three.js r187 y WebGL 2. HTML y CSS dibujan la interfaz. La escena usa geometría 3D propia y modelos GLB locales, texturas procedurales sobre Canvas, sombreado de cómic y un pase de contornos por profundidad. La ilustración de portada se hizo con ImageGen. Los retratos y las capturas salen del motor del juego. La imagen superior usa un encuentro preparado para mostrar la horda y el tanque juntos.

El audio emplea Web Audio, 58 muestras y mezclas específicas para armas, vehículos y explosiones. La posición del oyente, la distancia y el modo de cámara afectan a la mezcla. El volumen se conserva en el navegador.

La simulación avanza a **20 pasos por segundo**. El renderizado interpola la pose entre pasos, agrupa la geometría estática y dibuja la horda por instancias y nivel de detalle. En equipos que acumulan fotogramas lentos se ajusta la resolución 3D. La interfaz mantiene su resolución.

El código editable está en [mvp-prototipo](cordon-cero-ciudad-zombie/mvp-prototipo/).

| Carpeta o archivo | Responsabilidad |
|---|---|
| [index.html](cordon-cero-ciudad-zombie/mvp-prototipo/index.html) y [styles.css](cordon-cero-ciudad-zombie/mvp-prototipo/styles.css) | Menú, guía, tablero, visor e informe |
| [src/main.js](cordon-cero-ciudad-zombie/mvp-prototipo/src/main.js) | Entrada, cámara, paso fijo y distribución de eventos de sonido y efectos |
| [src/config.js](cordon-cero-ciudad-zombie/mvp-prototipo/src/config.js) y [src/maps.js](cordon-cero-ciudad-zombie/mvp-prototipo/src/maps.js) | Equilibrio, costes, ritmos, oleadas, roles, frases y mapas |
| [src/sim](cordon-cero-ciudad-zombie/mvp-prototipo/src/sim/) | Perfiles e incursiones en `difficulty.js`, estado y puntos de control en `world.js`, combate en `ai.js`, decisiones en `soldierBrain.js` y módulos de navegación, civiles, trepa, blindados, diálogo, herramientas y primera persona |
| [src/view](cordon-cero-ciudad-zombie/mvp-prototipo/src/view/) | Escena, modelos, poses, cámaras, niebla, contornos, efectos y HUD |
| [src/audio](cordon-cero-ciudad-zombie/mvp-prototipo/src/audio/) | Mezcla espacial, ambientes, prioridades y armas especiales |
| [assets](cordon-cero-ciudad-zombie/mvp-prototipo/assets/) y [vendor](cordon-cero-ciudad-zombie/mvp-prototipo/vendor/) | Arte, muestras, fuentes, modelos y Three.js local |
| [scripts](cordon-cero-ciudad-zombie/mvp-prototipo/scripts/) | Servidor, pruebas, mediciones, retratos y distribución |
| [docs](cordon-cero-ciudad-zombie/docs/) | Diseño original, decisiones históricas y resultados de pruebas |

## Desarrollo y comprobaciones

Para jugar con el servidor local basta Node.js. Para la batería de pruebas usamos Node.js 24 y Chrome. Ejecuta `npm ci` desde la raíz para instalar las dependencias de desarrollo. Define `CHROME_PATH` si Chrome no está en la ruta habitual de Windows.

| Comando desde la raíz | Para qué sirve |
|---|---|
| `npm test` | Escenarios de simulación, navegación, blindados y regresiones del registro. No abre Chrome |
| `npm run test:campaign` | Seis partidas sin intervención en Táctico, con semillas reproducibles |
| `npm run test:balance -- tactico ambos` | Compara las partidas sin intervención con una estrategia reproducible. Admite también `clasico` y `asedio`. Con `todos` en lugar de `ambos` añade una estrategia que solo da órdenes en preparación |
| `npm run verify:strategy` | Ajustes, dificultad, prioridad, bengala, reintento, impactos y pelotón de 22 soldados |
| `npm run verify:browser -- --preview` | Cambios de mapa, recursos, volumen, teclado y capturas de la partida |
| `npm run verify:ui` · `npm run verify:fpv -- --shots` | Seis anchos de pantalla y sincronización de primera persona |
| `npm run verify:audio` · `npm run verify:scene` | Mezcla y decodificación, luces, cámaras y horda de 320 |
| `npm run verify:combat -- combate 1200` | Combate sostenido a dos resoluciones, tiempos de fotograma y población real |
| `npm run verify` | Simulación, campañas y comprobaciones del navegador en serie |
| `npm run build` · `npm run verify:portable` | Generar el HTML y probarlo sin red desde `file:` |
| `npm run build:zip` · `npm run verify:zip` | Crear, extraer y probar la edición de carpeta en Windows con PowerShell 7 (`pwsh`) |

Las mediciones y capturas temporales se guardan en `mvp-prototipo/verify/`, fuera de Git. El vídeo y el comparador son material histórico. Las distribuciones actuales son el HTML jugable y el ZIP, que conserva su nombre original y contiene ambos mapas.

[Guía para agentes](AGENTS.md) · [Pruebas y límites de la revisión](cordon-cero-ciudad-zombie/docs/Pruebas-Ronda7.md) · [Modelos y arte](cordon-cero-ciudad-zombie/mvp-prototipo/CREDITS-MODELOS-3D.md) · [Audio](cordon-cero-ciudad-zombie/mvp-prototipo/assets/audio/LICENCIAS-AUDIO.txt)
