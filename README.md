# Cordón Cero

![La horda rodea la fuente de Cibeles frente a la línea de barricadas](cordon-cero-ciudad-zombie/docs/cibeles-ronda9.jpg)

**Defensa urbana en tiempo real para navegador.** A las 06:42 cuatro vecinos siguen atrapados junto a la fuente de Cibeles. Tienes doce soldados y el norte acaba de quedarse en silencio. Divide el pelotón, protege a quienes cruzan y averigua quién dio la orden de abandonar la ciudad. Puedes dirigir desde arriba, bajar a la calle o disparar desde el casco de cualquier unidad.

[Edición autónoma](cordon-cero-ciudad-zombie/Cordon-Cero-Jugar.html) · [Descarga en ZIP](cordon-cero-ciudad-zombie/Cordon-Cero-Sector04.zip) · [Manual y teclas](cordon-cero-ciudad-zombie/mvp-prototipo/README-MVP.md) · [Pruebas](cordon-cero-ciudad-zombie/docs/Pruebas-Ronda8.md) · [Antes y después](cordon-cero-ciudad-zombie/Cordon-Cero-Antes-Despues.html) · [Historial](cordon-cero-ciudad-zombie/REGISTRO_MEJORAS_Y_FEEDBACK.md)

## Jugar en un minuto

1. Descarga **Cordon-Cero-Jugar.html** y ábrelo con Chrome o Edge actualizado, con WebGL 2 y aceleración gráfica. El archivo incluye modelos, sonido, texturas, tipografía y código. Funciona sin conexión.
2. En **Historia**, pulsa **Iniciar misión**. Puedes pausar las viñetas con **Espacio**, recorrerlas con las flechas o saltarlas. El reloj de preparación empieza al tomar el mando.
3. Pulsa **5** y después **Refugio**. Alfa irá a abrir la puerta. Selecciona Bravo con **6**, pulsa **L** y arrastra una línea que cubra el paso desde Recoletos. En combate, **Espacio** pausa mientras das órdenes.
4. Mantén despejada la salida al sur. Coloca una torreta con **T** y llama al convoy con **Mayús + S**. Desde la tercera oleada vigila el minimapa. Pulsa el nombre de una calle para acudir a ese frente.

Si usas el ZIP, extrae la carpeta completa y abre [INICIAR-MVP.bat](cordon-cero-ciudad-zombie/mvp-prototipo/INICIAR-MVP.bat) en Windows. El iniciador utiliza Node.js o Python 3. Para trabajar desde el repositorio, ejecuta `npm start` en la raíz y abre [127.0.0.1:8765](http://127.0.0.1:8765/). El servidor solo escucha en tu equipo y sirve todos los recursos desde disco.

## Una ciudad, diez misiones

![Plano de campaña y ficha del primer capítulo](cordon-cero-ciudad-zombie/docs/mapa-ronda8.jpg)

- **Historia** recorre tres actos con diez misiones de cinco oleadas. Cada victoria abre el siguiente capítulo. Hay 40 viñetas, 50 intervenciones de radio subtituladas y diez desenlaces en el escenario. El segundo capítulo usa la avenida procedural. Los otros nueve estrenan trazados.
- **Cuartel** permite distribuir las escuadras, elegir entre ocho configuraciones de arma y especializar a cada veterano. Las estrellas abren la armería. La campaña extrema guarda sus bajas permanentes en otro expediente.
- **Todos los mapas** permite ensayar cualquier misión sin desbloquear capítulos. **Supervivencia** encadena oleadas hasta la derrota y registra la mejor marca por mapa y dificultad. Las dos partidas rápidas de portada conservan la extracción original.
- **Dos recuerdos** esperan al pie de monumentos de Madrid y Barcelona. Busca una grulla amarilla y escucha la señal de los vecinos. El álbum completo y la victoria en el viaducto abren una escena secreta con cuatro viñetas y cuatro locuciones más.

El navegador guarda expedientes y récords localmente. Usa **Cuartel → Expediente → Descargar copia** antes de mover el HTML, cambiar de navegador o pasar al ZIP. En el destino elige el mismo modo de campaña y pulsa **Cargar copia**. Una oleada en curso solo se conserva en memoria.

## Dificultad y estrategia

El juego empieza en **Táctico**. En **Clásico** desaparecen las incursiones programadas. **Asedio** aumenta la densidad, la resistencia, la velocidad y la presión a distancia. La rueda de ajustes permite cambiar la dificultad y elegir cuánta información ver. Cambiar de dificultad durante el asalto requiere reiniciar esa oleada.

En Táctico y Asedio, pulsa el aviso de metro para localizar la entrada. Puedes minarla durante la preparación, sellarla al abrirse o atraer a los corredores con una bengala. Con **I** eliges a qué enemigos dar prioridad sin dejar de delegar el movimiento y el combate en los soldados.

Las herramientas disponibles tienen fondo claro. El gris indica bloqueo, el ámbar señala la selección y el verde indica actividad. Desde **Apoyo** puedes enviar vehículos, colocar defensas y dirigir al tanque. Vigila los cinco puntos de potencia de la red y responde a las llamadas de socorro si puedes separar una patrulla.

Pulsa el resumen de la misión para ver cuánto falta para la plata y el oro. Después del combate, salta a una oleada en el plano del informe y arrastra el cursor para ver por dónde se abrió paso la horda.

[Ver una viñeta](cordon-cero-ciudad-zombie/docs/historia-ronda8.jpg) · [Apoyos y herramientas](cordon-cero-ciudad-zombie/docs/apoyos-ronda8.jpg) · [Pruebas de equilibrio](cordon-cero-ciudad-zombie/docs/Pruebas-Ronda8.md)

## Partidas rápidas de portada

| Sector | Terreno y táctica | Horda base en Clásico |
|---|---|---|
| **M1 · Encrucijada** | Sector 04. Un cruce expuesto al norte y a ambos flancos. Vigila las dos bocas de metro, las azoteas y el generador. | 187 · 280 · 380 · 490 · 610 |
| **M2 · Avenida Larga** | Sector 07. Una nueva semilla coloca autobuses, coches, búnkeres con troneras y torres. Cede terreno entre las líneas A, B y C. El reintento conserva la distribución. | 252 · 379 · 514 · 662 · 822 |

El metro abierto, los aulladores, los civiles infectados y las ratitas pueden sumar enemigos. Hay un máximo de **650 infectados simultáneos**. Cada oleada arranca con 16–18 segundos de preparación. La última exige aguantar 80 segundos de extracción. El objetivo es que sobrevivan el puente y al menos un soldado. Los civiles evacuados aportan 40 suministros cada uno.

### Lo que pasa en la calle

- **Escolta y retirada.** Los civiles caminan a 1,55 m/s, buscan paso alrededor de vehículos, barricadas y muros y cambian de ruta al modificarse la calle. Una escolta con munición cubre a los que están a su alcance. Si cierras por completo la salida, esperan a que se abra un paso.
- **Pelotón autónomo.** Los soldados reparten objetivos, defienden al oficial y al operador de radio, se cubren, recargan centinelas, reparan, escoltan, retroceden heridos y arrastran caídos. Un médico libre también lleva cajas. Las armas mejoran de nivel 1 a 5 y llegan refuerzos con artillería pesada, lanzallamas y fusil electromagnético.
- **23 amenazas.** A los once infectados de las partidas rápidas se suman nueve mutantes y tres jefes en las misiones. El blindado aguanta fuego frontal, los sabuesos desbordan los flancos, los excavadores abren túneles y el Coronel lanza coches. La guía incluye el retrato y la respuesta táctica de cada tipo.
- **Balística y bajas.** Cada soldado tiene precisión propia. Los impactos en la cabeza multiplican el daño y los de las piernas ralentizan. Una unidad inmovilizada deja de disparar. Si la rescatan puede volver al combate. Un soldado que ya va a morir por mordeduras puede gastar su última granada si tiene una, está rodeado y no pone en peligro a compañeros ni civiles.
- **Centauro-1 y defensas.** El tanque entra en la primera oleada, busca una ruta hasta la vanguardia, arrolla infectados y dispara el cañón y la ametralladora por separado. La horda puede destruirlo. Un hazmat o un embestidor que impacta en una centinela la revienta. Los restos quedan en el suelo y bloquean la reconstrucción en ese punto.
- **La ciudad responde.** El ruido de los disparos atrae a la horda. Hay apagones, farolas abatibles, cristales, incendios, coches volcados, torres que se derrumban y explosiones en cadena. Los avisos de radio, los diálogos con réplicas y el informe final permiten seguir lo que le pasó a cada unidad.

## Ver la acción desde el casco

![Un fusilero apunta a la horda desde detrás de los sacos](cordon-cero-ciudad-zombie/docs/primera-persona-ronda9.jpg)

Elige una tarjeta y pulsa **V**, haz doble clic en ella o usa el icono del ojo. La cámara sigue la posición, la postura, el arma, la dirección de tiro y las acciones del soldado real. Si lo placan verás al atacante. Si lo rescatan te incorporarás con él. Al morir, la cámara busca otro superviviente.

| Control | Función |
|---|---|
| Clic · Mayús + clic · C | Seleccionar, añadir o reunir la selección completa |
| 5 / 6 / 7 · Mayús + número | Seleccionar Alfa, Bravo o Charlie y reasignar soldados |
| 8 | Saltar a la amenaza prioritaria y recorrer las demás sin soltar la herramienta |
| L en vista táctica | Arrastrar una línea de defensa con la selección |
| I · X | Alternar prioridad de tiro y colocar una bengala durante el asalto |
| Clic derecho · Z · H | Orden contextual, autonomía o mantener posición |
| WASD · rueda · arrastre derecho o central | Desplazar, acercar, girar o mover la cámara |
| Espacio · 1 / 2 / 3 / 4 · Tab | Pausa, velocidades 0,25× / 1× / 2× / 3× y visión táctica |
| V · Q / E | Entrar y salir del casco o recorrer la escuadra |
| F · L · clic izquierdo | Tomar la puntería, fijar el ratón y disparar. El movimiento sigue a cargo de la IA. Cambiar de soldado devuelve el control del arma a la IA |

La [guía de partida](cordon-cero-ciudad-zombie/mvp-prototipo/README-MVP.md) recoge todas las herramientas, su fase, coste, límites y atajos.

## Tecnología y estructura

El juego está escrito en **JavaScript con módulos ES**, Three.js r187 y WebGL 2. HTML y CSS dibujan la interfaz. La escena usa geometría 3D propia y modelos GLB locales, texturas procedurales sobre Canvas, sombreado de cómic y un pase de contornos por profundidad. La ilustración de portada se hizo con ImageGen. Los retratos y las capturas salen del motor del juego. La imagen superior muestra la plaza del primer capítulo.

El audio emplea Web Audio, 58 muestras y mezclas específicas para armas, vehículos y explosiones. La posición del oyente, la distancia y el modo de cámara afectan a la mezcla. La [historia](cordon-cero-ciudad-zombie/mvp-prototipo/assets/historia/CREDITOS.txt) incluye ilustraciones de ImageGen, una banda musical sintetizada y locuciones sintéticas en castellano almacenadas en el juego.

La simulación avanza a **20 pasos por segundo**. El renderizado interpola la pose entre pasos, agrupa la geometría estática y dibuja la horda por instancias y nivel de detalle. En equipos que acumulan fotogramas lentos se ajusta la resolución 3D. La interfaz mantiene su resolución.

El código editable está en [mvp-prototipo](cordon-cero-ciudad-zombie/mvp-prototipo/).

| Carpeta o archivo | Responsabilidad |
|---|---|
| [index.html](cordon-cero-ciudad-zombie/mvp-prototipo/index.html) y [styles.css](cordon-cero-ciudad-zombie/mvp-prototipo/styles.css) | Menú, guía, tablero, visor e informe |
| [src/main.js](cordon-cero-ciudad-zombie/mvp-prototipo/src/main.js) | Entrada, cámara, paso fijo y distribución de eventos de sonido y efectos |
| [src/config.js](cordon-cero-ciudad-zombie/mvp-prototipo/src/config.js) y [src/maps.js](cordon-cero-ciudad-zombie/mvp-prototipo/src/maps.js) | Equilibrio, costes, ritmos, oleadas, roles, frases y mapas |
| [operations.js](cordon-cero-ciudad-zombie/mvp-prototipo/src/operations.js), [districts.js](cordon-cero-ciudad-zombie/mvp-prototipo/src/districts.js) y [career.js](cordon-cero-ciudad-zombie/mvp-prototipo/src/career.js) | Guion, capítulos, trazados, especialidades, equipo y expedientes |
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
| `npm run test:story` · `npm run verify:story` | Reglas de las misiones y recorrido de la campaña en Chrome |
| `npm run verify:mission` · `npm run verify:mission -- --portable` | Juega las cinco oleadas de Cibeles con ratón y teclado. Verifica el desbloqueo al recargar la web o el HTML sin conexión |
| `npm run verify:mission -- --portable --campana` | Recorre los diez capítulos del HTML sin conexión con teclado y ratón. Incluye la armería, las postales y el epílogo del álbum. Guarda informes y copias por capítulo en `verify/recorrido-html/` |
| `npm run test:story:balance -- tactico ambos` | Compara al pelotón solo con el mando activo. Usa `objetivos` para limitar las órdenes a la misión y `progreso` para probar campañas encadenadas |
| `npm run test:story:balance -- asedio comparar` | Campañas con progreso y equipo. Repite el primer intento de cada destino con los mismos veteranos y solo órdenes de misión. Admite también `tactico` |
| `npm run test:story:balance -- tactico intervalos` | Limita el mando a una orden cada cinco segundos de combate y deja libre la preparación. Admite también `asedio` |
| `npm run test:balance -- tactico ambos` | Compara las partidas sin intervención con una estrategia reproducible. Admite también `clasico` y `asedio`. Con `todos` en lugar de `ambos` añade una estrategia que solo da órdenes en preparación |
| `npm run verify:strategy` | Ajustes, dificultad, prioridad, bengala, reintento, impactos y pelotón de 22 soldados |
| `npm run verify:browser -- --preview` | Cambios de mapa, recursos, volumen, teclado y capturas de la partida |
| `npm run verify:ui` · `npm run verify:fpv -- --shots` | Seis anchos de pantalla y sincronización de primera persona |
| `npm run verify:audio` · `npm run verify:scene` | Mezcla y decodificación, luces, cámaras y horda de 320 |
| `npm run verify:combat -- combate 1200` | Combate sostenido a dos resoluciones, tiempos de fotograma y población real |
| `npm run verify:combat -- carga-cibeles 1200 1 cibeles` | Carga con vehículos y defensas de campaña. El cuarto argumento también admite `cordon`. Añade `650` como quinto argumento para probar el máximo de infectados simultáneos |
| `npm run verify` | Simulación, campañas y comprobaciones del navegador en serie |
| `npm run build` · `npm run verify:portable` | Generar el HTML y probarlo sin red desde `file:` |
| `npm run build:zip` · `npm run verify:zip` | Crear, extraer y probar la edición de carpeta en Windows con PowerShell 7 (`pwsh`) |
| `npm run verify:zip -- -Traslado` | Juega Cibeles en el HTML sin conexión y lleva el expediente al ZIP extraído. Requiere ambas entregas generadas |

Las mediciones y capturas temporales se guardan en `mvp-prototipo/verify/`, fuera de Git. El vídeo y el comparador son material histórico. Las distribuciones actuales son el HTML jugable y el ZIP, que conserva su nombre original e incluye la campaña completa.

[Guía para agentes](AGENTS.md) · [Pruebas y límites de la revisión](cordon-cero-ciudad-zombie/docs/Pruebas-Ronda8.md) · [Modelos y arte](cordon-cero-ciudad-zombie/mvp-prototipo/CREDITS-MODELOS-3D.md) · [Audio](cordon-cero-ciudad-zombie/mvp-prototipo/assets/audio/LICENCIAS-AUDIO.txt)
