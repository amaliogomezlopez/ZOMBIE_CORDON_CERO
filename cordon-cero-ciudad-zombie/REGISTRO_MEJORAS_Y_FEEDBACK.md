# Registro completo de feedback y mejoras — Cordón Cero

Documento histórico con **todo el feedback recibido del usuario de principio a fin**, las mejoras implementadas en cada ronda, los commits publicados en GitHub (`https://github.com/amaliogomezlopez/ZOMBIE_CORDON_CERO.git`, rama `main`), el estado técnico actual y los resultados reales de verificación.

> Archivo jugable autónomo (sin servidor ni conexión): [`Cordon-Cero-Jugar.html`](./Cordon-Cero-Jugar.html)

---

[Guía de trabajo](../AGENTS.md) · [Versión actual y verificaciones](docs/Pruebas-Ronda8.md)

## Ronda 9 · Segunda vuelta: Pinturas negras

**Encargo:** una estética más oscura y aterradora, con diseños sorprendentes y personalidad propia.

- **La brasa.** Bajo las costillas de la mayoría de infectados arde una luz del color de sus ojos. De noche la horda se lee por sus luces.
- **Infectados.** Caminantes con corona de espino, vendas, velo o melena. Verdugo de saco cosido, toro con banderillas, plañidera, médico de la peste, sepulturero con farol, ahogado, trepador con patas óseas y desollado. El Celador lleva la cabeza enjaulada, el Coronel una corona de bayonetas y el Estibador un gancho de grúa.
- **Pelotón y defensas.** Uniformes gastados, farol de pecho, respiradores, parche y media calavera pintada. Velas y calaveras en las barricadas, manos ensangrentadas en el hormigón.
- **Ciudad.** Luna de sangre, amaneceres sucios, niebla a ras de suelo calculada en `inkPass.js`, zarzas con brasas, cuervos y altares en `omens.js`. No afectan a rutas ni a colisiones.
- **Rendimiento.** Cibeles con 650 infectados en una RTX 4070 SUPER: 196 FPS y p95 de 9,3 ms a 1366×768, 193 FPS y p95 de 9,4 ms a 1920×1080, sin fotogramas de más de 33 ms y con unos 982.000 triángulos. Entre mediciones hay variación. Falta probarlo en gráficas integradas.

## Ronda 9 · Rediseño visual

**Encargo:** mejorar las visuales de zombis, personajes, barricadas y escena, con un antes y un después.

- **Infectados.** Cabezas y manos exageradas, joroba, mandíbula abierta, ojos encendidos y ropa rota. Cada tipo tiene paleta propia. Los caminantes combinan cuatro vestuarios con seis colores de prenda y cuatro de pantalón.
- **Pelotón.** Diez especialistas con cara o máscara, tocado, mochila y color de oficio reconocibles desde arriba. Los retratos se han regenerado.
- **Barricadas.** Sacos con estacas y tablón, hormigón con erizos y búnker con red de camuflaje. Al bajar del 45 % de vida cambian a una geometría rota con brechas, armaduras y escombros.
- **Imagen.** Resplandor, sombra de contacto, contorno exterior de personajes, sombras frías, luces cálidas y menos niebla. Las auras de gas son más finas.
- **Rendimiento.** En Cibeles con 650 infectados, a 1920×1080 en una RTX 4070 SUPER, 163 → 159 FPS y p95 11,0 → 10,5 ms. A 1366×768, 193 → 154 FPS y p95 9,3 → 11,0 ms. La escena pasa de unos 570.000 a 904.000 triángulos. Falta medirlo en gráficas integradas.

[Comparador interactivo](Cordon-Cero-Antes-Despues.html) · [Imagen resumen](docs/antes-despues-ronda9.jpg). Se regeneran con `scripts/showcase.mjs` y `scripts/antes-despues.mjs`.

## Resumen de hitos y commits en `main`

| Ronda | Commit | Enfoque principal |
| :--- | :--- | :--- |
| 0 | `cc005ae` | Limpieza del repositorio (eliminación de proyectos de vídeo) y subida inicial de *Cordón Cero · Sector 04* |
| 1 | `ba8bcf9` | IA autónoma de soldados en 3 capas, diálogos contextuales (`BARKS`) y optimizaciones de FPS (H/M/L) |
| 2 | `5fc24e9` | Mayor dificultad/complejidad, torres derribables/escalables, coches volcables/incendiables, tanque IA `CENTAURO-1`, convoy armado, fusión de zombis en Coloso, roles `HVY`/`PYRO`/`EXO`, armas `NV.1–NV.5` y sangre |
| 3 | `5fb0e38` | Dos mapas jugables (`M1`/`M2`), civiles realistas orientados hacia adelante, ratitas zombi (`rat`) al morir zombis grandes, obstáculos físicos reales, retirada de `Bengala`/`Granada` manual, granadas autónomas por soldado y barra estratégica `6×2` (`Muro H.`, `Minas`, `Dron`, `Hospital`) |
| 4 | `82882fc` | Oficiales VIP/radio aérea autónoma, actividad continua de toda la escuadra, repliegue por vida baja, precisión individual y balística por zonas (`cabeza`/`torso`/`piernas`), arrastre vs devoración de caídos, ciudad apocalíptica, farolas derribables y control desplegable de volumen |
| 5 | `5ed1965` | Disponibilidad dinámica de habilidades por fase/créditos/tope/espera, munición real con abastecedores y habilidad `Munición (Y·45)`, placaje/salto zombi con animaciones de forcejeo y devoración, caídos sin disparar con muerte permanente, generación procedural por semilla para el Mapa 2 (`bus` atravesado y muros `bunker` con tronera) y gran aumento de dificultad desde Nivel 1 |

---

## Ronda 8 · Los cuatro golpes

La campaña parte de la versión de mando táctico guardada en `9635b57`. Los cambios de esta ronda se prepararon en la rama local `codex/campana-cordon-cero`.

- **Historia y destinos.** Diez capítulos en tres actos, nueve mapas nuevos y una misión de escolta en Avenida Larga. La historia empieza en Cibeles a las 06:42 y termina al día siguiente en el viaducto. Cada capítulo abre con cuatro viñetas y cierra con su propia escena 3D y un epílogo. La voz en castellano, la música, los subtítulos y los controles de reproducción funcionan sin conexión.
- **Mando simultáneo.** Alfa, Bravo y Charlie aceptan órdenes de formación, escolta, reserva, repliegue y fuego. El plano deja saltar de una calle a otra. La primera misión presenta un acceso y acaba con tres. El último capítulo combina cinco, incluida la retaguardia. El pelotón conserva la autonomía, la observación desde el casco y la puntería opcional.
- **Decisiones con consecuencias.** El jugador reparte cinco unidades de potencia y puede desplazar siete apoyos móviles, colocar seis defensas y dirigir al Centauro. Las llamadas opcionales compiten con la defensa del paso sur. Hay derrumbes, cortes de corriente, tormentas, explosiones y cambios de frente.
- **Armería y veteranos.** Ocho configuraciones de arma, dos especialidades por rol inicial, ascensos, heridas y reservistas. La campaña extrema guarda sus bajas definitivas por separado. El cuartel permite descargar, restaurar y reiniciar cada expediente por separado. La partida libre ofrece los diez destinos y Supervivencia registra las oleadas completas.
- **La horda.** Nueve mutantes y tres jefes elevan el catálogo a 23 enemigos. Hay señales de ataque, escudos, gas, túneles, manadas y zonas de impacto. La guía incluye sus retratos. El fondo de las herramientas distingue disponibilidad, selección, actividad y bloqueo.
- **Parte de misión.** Las órdenes de trabajo requieren una patrulla asignada. La ficha desplegable sigue los objetivos de plata y oro. El informe deja volver a cada oleada sobre el plano del sector y ofrece una pista tras perder. Las bajas siguen contando aunque su tarjeta pase a un refuerzo.
- **Dos recuerdos.** Una grulla de papel une la fuente y el palacio de Madrid con el monumento a Colón del Port Vell de Barcelona. Las postales se conservan en el cuartel. Al volver del viaducto con las dos se revela *La última postal*, un epílogo adicional con cuatro viñetas, golpes en el cristal y las voces de Inés y su madre. El trazado y las distancias se adaptan al combate.

El [informe de pruebas](docs/Pruebas-Ronda8.md) separa las simulaciones de equilibrio, la verificación de interfaz, las mediciones de combate y las pruebas de las dos entregas.

## Ronda 7 · Dificultad, decisiones de mando e interfaz

El objetivo era que el pelotón siguiera moviéndose y combatiendo solo, pero necesitara apoyo para ganar, y reducir el texto permanente del tablero.

- Tres dificultades con perfiles por sector. La comparación inicial mostró que las defensas de Avenida Larga ganaban las tres campañas de referencia sin órdenes.
- Incursiones previstas por el metro, prioridad de tiro y bengala de atracción. Señales de impacto para el ácido y los escombros. Corregido el cambio de dirección repetitivo junto a vehículos en diagonal.
- Ajustes en la portada y en combate, con pausa y confirmación de los cambios que reinician una oleada o una partida. Retratos, barras, radio plegable e iconos con ayuda contextual.
- [Comparativa y pruebas reproducibles](docs/Pruebas-Ronda7.md).

## Ronda 6 — Navegación, combate, cámara y regresiones

La revisión actual parte de `5ed1965`. El [informe de pruebas](docs/Pruebas-Ronda6.md) relaciona cada ronda con los escenarios que se han vuelto a ejecutar, incluidos los resultados de las seis campañas, los tiempos de fotograma y los límites de la comprobación.

- Los civiles caminan a 1,55 m/s por una ruta libre hasta el puente. Recalculan al levantar o romper defensas. La escolta cambia cuando el protector cae o se queda sin balas.
- La marcha con equipo va de 1,45 a 1,85 m/s. Un infectado sano gana terreno incluso frente al médico que corre al replegarse. La trepa tiene subida, recorrido por el techo y caída al otro lado. El Coloso tiene en cuenta su anchura al esquivar un vehículo.
- Centauro-1 avanza, arrolla y dispara con dos armas. Los infectados lo atacan. Una centinela alcanzada directamente por un hazmat o un embestidor se convierte en restos persistentes que no admiten reparaciones, munición ni reconstrucción encima.
- Ahora hay respuestas entre soldados cercanos y avisos específicos de escolta, trabajo, abastecimiento, heridas y rescate. Los caídos siguen sin disparar ni lanzar granadas ordinarias. La excepción de última defensa consume una granada al morir por mordeduras si hay al menos tres enemigos próximos y ningún aliado o civil en peligro. Un rescate a tiempo cancela el aviso.
- El visor observa al soldado que actúa en la vista táctica. `V` o la tarjeta entran en observación, `Q/E` cambian de unidad y `F` pasa a puntería manual. Se ven la acción, el arma, los mensajes, el placaje y el rescate. Los diez roles y los once infectados disponen de retratos propios.
- Se corrigieron reservas de cajas pendientes, duplicación de sellados y de ataques aéreos, fusión tras abatir a sus integrantes, objetivos opuestos de extracción, coordenadas de vehículos, semilla de reintento y órdenes de teclado que eludían bloqueos de la barra. La guía y los avisos muestran el sector correcto.
- El HTML y el [ZIP con ambos sectores](Cordon-Cero-Sector04.zip) se generan desde las mismas fuentes. Las cifras de las rondas anteriores se conservan como referencia histórica. La barra, el sonido y los paquetes vuelven a probarse por separado.

---

## Ronda 0 — Organización del repositorio (`cc005ae`)

### Feedback recibido
- Subir la carpeta del juego de zombis a `https://github.com/amaliogomezlopez/ZOMBIE_CORDON_CERO.git`.
- Eliminar las dos carpetas de vídeos anteriores (anime de fútbol y stickman) para dejar el repositorio dedicado exclusivamente a *Cordón Cero*.
- Confirmar si se necesita servidor local o basta abrir [`Cordon-Cero-Jugar.html`](./Cordon-Cero-Jugar.html).

### Implementación
- Eliminadas las carpetas de vídeos y actualizados `README.md` y `package.json`.
- Verificado que el HTML portátil funciona directamente bajo protocolo `file://` sin arrancar servidor.

---

## Ronda 1 — IA autónoma, diálogos y optimización FPS (`ba8bcf9`)

### Feedback recibido
- Hacer que los soldados se muevan libremente con un algoritmo propio: cada uno en una dirección, cubriendo posiciones, rescatando civiles y decidiendo a quién disparar según lo que ocurre cerca.
- Añadir cuadros de diálogo contextuales según las circunstancias de cada soldado.
- Buscar e implementar optimizaciones para que vaya fluido en navegador (FPS altos).
- Trabajar en paralelo con subagentes y hacer verificación crítica final buscando fallos y mejoras.

### Implementación
- **IA autónoma en 3 capas (`src/sim/soldierBrain.js`):**
  - Personalidad/sector individual, grafo de navegación con Dijkstra y caché TTL (`navWpCache`), reservas tácticas compartidas (`bb.claims`) y `emergencyCooldown`.
  - Selección de objetivos, cobertura, flanqueo, patrulla, rescate de civiles, soldadura y reparación.
- **Diálogos contextuales (`BARKS` en `src/config.js`):** bocadillos diegéticos y alertas de radio VHF según situación (contacto, rescate, apagón, recarga, herido, foco en jefe, etc.).
- **Optimizaciones de FPS (H1–H5, M1–M4, L1–L4):**
  - `PointLight` reducidos de `17 → 7` (manteniendo el presupuesto fijo en toda la partida).
  - Pools instanciados (`vaporMesh`, `explosionRingMesh`, `explosionCoreMesh`, `acidOrbMesh`, `acidHaloMesh`, `screamMesh`) precompilados bajo la pantalla de título mediante `prewarmEffects()`.
  - `addUpdateRange` en `horde.js`, `MAX_NEAR = 24`, mallas `infectedModels.js` aligeradas (`−39 %` a `−55 %` tris), materiales compartidos en `squad.js` y `fortifications.js`.
  - HUD optimizado con `translate3d`, `scaleX` y buffers circulares para ECG; eliminados `drop-shadow` y `inset box-shadow` pesados; desconexión limpia de nodos en `zoomAudio.js`.

---

## Ronda 2 — Complejidad, mutantes, vehículos y evolución (`5fc24e9`)

### Feedback recibido
- El juego resultaba demasiado fácil.
- Que los zombis intenten derribar las torretas del francotirador, trepar y comérselo.
- Que se muevan más soldados y se agachen o se tiren al suelo.
- Muchos más zombis que destrocen cosas a su paso: volcar y quemar coches, subirse por encima, romper estructuras.
- Vehículos aliados con acción: camión de convoy con ametralladora en el techo y tanque autónomo con IA cubriendo a los soldados.
- Más civiles y efectos de sangre.
- Al terminar cada nivel: refuerzos, nuevas armas y nuevas tropas diferentes.
- Nuevos zombis mutantes: lanzadores, embestidores que rompen barricadas, y fusión de varios zombis en un monstruo más grande con fuego concentrado de la escuadra (`focusTargetId`).

### Implementación
- **Nuevos mutantes y fusión (10 tipos):** añadidos `charger` (embestidor), `hurler` (lanzador de rocas) y `amalgam` (Coloso creado al fusionarse varios zombis con vórtice visual).
- **Torres de francotirador derribables y escalables:** `sniperPosts` con HP, vibración, derrumbe y zombis que trepan a atacar al francotirador.
- **Vehículos destructibles y apoyo blindado:**
  - Coches individuales que reciben daño, vuelcan (`flipped`) y arden (`burning`) con explosión y fuego.
  - Convoy de suministros con torreta en el techo (`buildGunTruckTurret`).
  - Tanque aliado autónomo **`CENTAURO-1`** (`U · 120` sum.) con cañón HE de 120 mm y ametralladora coaxial.
- **Soldados y progresión:**
  - Posturas reales `stand` / `crouch` / `prone` (de pie, agachado, cuerpo a tierra).
  - Nuevos roles `HVY` (artillero pesado), `PYRO` (lanzallamas) y `EXO` (railgun antimaterial), mejoras de armas `NV.1–NV.5` y refuerzos al superar cada nivel (`LEVEL_REINFORCEMENTS`).
- **Sangre y respuesta visual:** atlas de salpicaduras carmesí (`4×5` en `burst.js`), `MAX_BLOOD_DECALS = 180` e interpolación vertical (`y`) en `motion.js`.
- **Pulidos de QA:** ajuste de breakpoint responsivo (`1290px → 1380px`) para evitar recortes a `1366px`.

---

## Ronda 3 — Dos mapas, civiles realistas, ratitas y barra `6×2` (`5fb0e38`)

### Feedback recibido
- Más civiles que huyan y se salven; si un zombi atrapa a un civil, que se convierta en zombi.
- Corregir el bug de los civiles caminando de lado (deben caminar mirando hacia adelante).
- Dos mapas jugables con selector para depurar y probar ambos:
  - **Mapa 1:** encrucijada de dos calles.
  - **Mapa 2:** calle recta larga con varias zonas donde los soldados se van retirando ante un ataque frontal abrumador.
- Zombis grandes más duros y con más vida; al morir, que salgan muchas ratitas zombi pequeñas que salten, suban por cosas y muerdan a todos.
- Barricadas y muros como obstáculos físicos reales (no atravesables por camiones, coches, zombis ni civiles; romper, volcar, rodear o saltar).
- Quitar **`Bengala`** del menú inferior; quitar **`Granada`** manual del menú inferior y darle **1 granada autónoma a cada soldado** para lanzarla a cúmulos de zombis.
- Nuevas habilidades estratégicas abajo: muros, minas, drones que disparen y un minihospital para curar soldados caídos.

### Implementación
- **Dos mapas con selector (`M1` / `M2` y pantalla inicial):**
  - `encrucijada` (`84×84`, defensa 360°) y `corredor` (`68×112`, cañón recto con **3 líneas defensivas `ZONA A → B → C`**, arcos luminosos, rótulos en el asfalto, multiplicador de horda `1.35×` y repliegue automático escalonado).
  - Cambio limpio entre mapas sin recargar página ni perder contexto WebGL (`dispose()` + `switchMapTo`).
- **Civiles realistas y fix de orientación:**
  - Corregido el eje frontal de `Civilian.glb` (`+Z → +X` en `modelLibrary.js`) y aplicada la rotación `-pose.angle` en `cityScene.js` (error `< 0.05 rad`).
  - Civiles huyendo en sprint de zombis, saltando sacos y convirtiéndose en `runner` si son alcanzados.
- **Zombis grandes más resistentes + enjambre `rat` (11.º arquetipo):**
  - Mayor vida en `brute`, `charger` y `amalgam`; al morir liberan 4–14 **`rat` (`Ratita`)** con modelo 3D animado de galope/salto que salta sacos y muros de hormigón.
- **Obstáculos físicos reales (`resolveBarricadePush`):**
  - Barricadas, muros de hormigón, coches y camiones actúan como barreras físicas sólidas (convoy/tanque se detienen o rodean; zombis golpean o saltan según tipo).
- **Granadas autónomas y nueva barra `6×2`:**
  - Eliminadas `Bengala` y `Granada` manual; cada soldado de suelo lleva `1` granada autónoma con indicador visual en su tarjeta y chequeo de fuego amigo.
  - Nuevas herramientas con atajos sin conflicto `WASD`: **`Muro H.` (`N · 35`)**, **`Minas` (`M · 25`)**, **`Dron` `AVISPA` (`O · 70`)** y **`Hospital` (`P · 80`)**.
  - Corregido solape de `U · 120` sobre el icono del botón **Tanque** (`.tool-btn.tank-btn`) y eliminadas referencias antiguas a `X granada` / bengalas en radio.

---

## Ronda 4 — Oficiales VIP/radio, balística por zonas, caos y volumen (`82882fc`)

### Feedback recibido
- Que el soldado de mayor rango / comunicaciones pueda pedir un ataque aéreo por radio/teléfono.
- Que el resto de soldados proteja a un soldado importante (VIP) según rango/comunicaciones.
- Que todos los soldados estén siempre moviéndose, hablando y haciendo algo útil (sin soldados parados).
- Que los soldados con vida baja (`< 30–50 %`) se replieguen hacia atrás buscando un médico o punto de curación.
- Soldados con distinta precisión; **tiros en la cabeza** hacen más daño y matan antes, mientras tiros al **torso/piernas** ralentizan sin matar de golpe para aumentar la tensión y avance zombi.
- Al tumbar un soldado: breves segundos donde un médico/aliado puede **arrastrarlo hacia atrás** si no hay zombis cerca; si llegan zombis, **se lo comen allí mismo y muere/desaparece**. Más facilidad para que caigan soldados.
- Edificios y mobiliario más caóticos/apocalípticos (ventanas rotas, farolas caídas encima de tejados, zombis tirando farolas y rompiendo cristales), manteniendo optimización FPS.
- Botón desplegable junto al botón de silencio (`SFX`) para regular el volumen del juego, manteniendo también el botón de mute.

### Implementación
- **Rangos, VIP y ataque aéreo autónomo por radio:**
  - `SGT` (`Oficial`, rango 5) y `TAC` (`Comms`, rango 4) llevan insignia dorada **VIP**. Aliados cercanos cubren/escoltan al VIP (`Proteg. VIP` / `Escolta`) y lanzan alerta `vipAlert` si sufre daño grave o cae.
  - El oficial de comunicaciones pide **ataque aéreo por radio** ante cúmulos seguros (`Radio` / `COMMS · APOYO`), marcando **`ATAQUE · Xs`** en el suelo durante `2.3 s` antes de caer 3 impactos escalonados de napalm (`cooldown 28 s`).
- **Actividad continua y retirada por vida baja:**
  - Eliminados estados quietos prolongados: todos los soldados de suelo rotan coberturas, patrullas, flanqueos y escoltas; los francotiradores barren y rastrean objetivos continuamente (`Rastreo` / `Blanco`).
  - Por debajo de **50 % HP** se repliegan hacia `Hospital` / médico / puesto médico (`Herido`); bajo **30 % HP** esprintan defensivamente.
- **Precisión individual y balística por zonas:**
  - `accuracy` individual (`0.52–0.95`, mostrada en el tooltip con `Élite` / `Vet.` / `Tirador` / `Novato` y contador de tiros en la cabeza).
  - `head`: `2.6×` (`3.0×` `SNP`/`EXO`), destello dorado y muerte rápida; `torso`: `0.85×`; `legs`: `0.52×` y **ralentización visible (`slowMult = 0.50` durante `3.2 s`)**.
- **Arrastre vs devoración zombi:**
  - Si hay zombis cerca del caído, incrementan `devourProgress` hasta matarlo (`KIA`, `¡DEVORADO!`, estallido de sangre y desaparición del cuerpo).
  - Si está despejado, médico o aliado lo **arrastra hacia atrás** (`Arrastra` / `Rescate`) rumbo al hospital o zona segura antes de reanimarlo al 50 % HP.
- **Ciudad apocalíptica y farolas derribables:**
  - Fachadas con **~34–38 % ventanas rotas** (sin luz emisiva), **tablas de madera en X**, hollín, grietas, óxido y pintadas (`SOS`, `HUIR`, biohazard) en `textures.js`.
  - Contenedores volcados, quioscos rotos, marquesinas vencidas, antenas dobladas, escombros y farolas caídas en tejados/marquesinas empaquetados en los mismos 2 draw calls en `district.js` (`0` `PointLight` extra).
  - Farolas de calle **articuladas y destruibles** (`lampStates` en `world.js` + `cityScene.js`): los zombis las derriban con chispas y apagado de foco/halo; además rompen cristales (`windowBreak`).
- **Control desplegable de volumen:**
  - Botón `#btn-volume` junto a `SFX` con slider `0–100 %`, presets (`25 %`, `50 %`, `100 %`), botón **`MUTE`** y persistencia en `localStorage` (`cordon_cero_volume`).

---

## Ronda 5 — Fases de habilidades, munición real, placaje, Mapa 2 procedural y dificultad extrema

### Feedback recibido
- En el menú inferior derecho, iluminar solo las habilidades disponibles según la **fase de la ronda** (preparación vs asalto) y los **créditos/suministros**, topes y esperas.
- Que las **torretas** y los **soldados** puedan quedarse realmente sin munición (pudiendo morir los soldados por ello); asignar aliados de retaguardia a **reponer munición** tanto a torretas como a compañeros del frente.
- Añadir una habilidad de suministros para reponer **munición y granadas**.
- Que ciertos zombis cercanos puedan **saltar, placar y tumbar** a un soldado para empezar a morderle con animaciones de película.
- Los soldados caídos **no pueden seguir disparando**: ventana breve de rescate y, si no los salvan, se los comen y mueren/desaparecen permanentemente.
- **Generación aleatoria por semilla en el Mapa 2 (`corredor`)**: cada partida con un layout distinto estilo *Call of Duty* (autobuses atravesados, muros con ventanas/troneras, murallas, torres variables y coberturas escalonadas) para ir replegándose y defendiendo zonas.
- **Muchísimos más zombis y mucha más dificultad desde el Nivel 1** (que se pierda fácilmente si no se juega bien y no se usan las habilidades).

### Implementación
- **Disponibilidad dinámica en `#tool-dock` (`TOOL_PHASE` en `config.js` + `hud.js` + `main.js`):**
  - Solo en **`PREP`**: `Muro H. (N)`, `Torreta (T)`, `Minas (M)`, `Hospital (P)` (se atenúan con etiqueta `PREP` durante el asalto).
  - Solo en **`ASALTO`**: `Dron (O)`, `Napalm (G)` (se atenúan con etiqueta `ASALTO` en preparación).
  - En cualquier momento (sujeto a créditos, tope `MÁX` o espera `Xs`): `Mando`, `Barricada`, `Soldar`, `Convoy`, **`Munición` (`Y · 45`)**, `Franco`, `Refuerzo` y `Tanque (U · 120)`.
- **Munición real, abastecedores y habilidad `Munición (Y · 45)`:**
  - Eliminada la recarga mágica de suelo: un soldado a `0` balas muestra **`¡SIN MUNICIÓN!`**, no puede disparar y retrocede buscando cajas/FOB/portador.
  - Soldados sanos de retaguardia (`ING`, `FUS`, `MED` libre) llevan cajas a **torretas vacías/bajas** y a **soldados del frente con poca munición** (`resupplyAlly` / `Abastece`).
  - Nueva habilidad **`Munición` (`Y · 45`)** (`dropAmmoSupply`): suelta caja y recarga de inmediato cargadores + `+1` granada a soldados y `+260` balas a torretas en radio de `7.8 m`.
- **Placaje aéreo y devoración cinematográfica (`pounce` + `pinningSoldierId`):**
  - `runner`, `crawler`, `charger` y ocasionalmente `walker` saltan en arco parabólico (`z.pouncing`), **placan y derriban** al soldado (`¡PLACADO!`, `pinnedBy`) y se quedan mordiéndolo con oscilaciones de mordisco y chorros de sangre.
  - Animación de salto horizontal y devoración encorvada en `horde.js` + animación de forcejeo con brazos/piernas tumbado en `squad.js`.
  - Los aliados priorizan disparar al zombi que placa a un compañero para liberarlo antes de que sea devorado.
- **Caídos estrictamente mudos y muerte permanente:**
  - Auditados `ai.js`, `soldierBrain.js` y `fireFpvShot`: los soldados `downed` / `pinnedBy` **nunca disparan, recargan, lanzan granadas ni piden ataques**.
  - Ventana corta (`bleedTimer = 13 s` sin atacar, mucho menos si lo muerden/placan) y muerte permanente (`alive = false`, desaparición del cuerpo).
- **Mapa 2 procedural por semilla (`generateCorridorLayout(seed)` en `src/maps.js`):**
  - Cada partida o pulsación de **`M2`** genera una nueva semilla de 5 cifras (`#21111`, `#43333`, etc.), probada en **104 semillas sin solapamientos**.
  - Incluye **2–3 autobuses urbanos destrozados atravesados (`bus`, `"LÍNEA 07"`)**, **muros búnker con tronera/ventana real de tiro (`bunker`)**, muros de hormigón, sacos, **2–3 torres de francotirador**, rejillas de metro, barriles, fuegos y cobertura/flancos dinámicos.
  - Corregido en `vehicles.js` (`dressVehicles`) un fallo donde la textura del letrero del autobús se tomaba como atlas de los vehículos en el Mapa 2.
- **Escalado extremo de dificultad desde Nivel 1:**
  - `MAX_ZOMBIES = 650`.
  - Mayor vida en todos los zombis (`walker: 122`, `runner: 78`, `brute: 920`, `crawler: 96`, `charger: 510`, `hurler: 215`, `amalgam: 2200`, `rat: 30`).
  - Oleadas casi duplicadas: Nivel 1 **`187` zombis en Mapa 1 / `252` en Mapa 2** (vanguardia inmediata `[42, 60, 80, 105, 135]`, preparación `16–18 s`), hasta `610` base en Nivel 5 (`~824` escalado en Mapa 2).

---

## Verificación histórica hasta la ronda 5

- **Sintaxis y audio:** `node --check` sin errores en todos los módulos y `verify-audio.mjs` correcto (`58` muestras, `26` voces).
- **Interfaz responsiva (`interface.mjs`):** `0` problemas y `0` recortes en `1920`, `1366`, `1280`, `1160`, `1024` y `900 px`.
- **Rendimiento (`verify.mjs` / `combat.mjs`):** ~`239 FPS` (`p95 ~4.8 ms`, `7 PointLight`, `~369k tris` en horda) en `verify.mjs` y `212–239 FPS` en `combat.mjs` (nota: el umbral antiguo `range.alive.min >= 180` de `combat.mjs` marca `false` cuando las explosiones/napalm bajan momentáneamente la horda viva a `~139–143` antes de reponer hasta `~222`).
- **QA visual de mapas y mecánicas:** verificados en Chrome Mapa 1, Mapa 2 con múltiples semillas distintas, autobuses y búnkeres, placaje/forcejeo, `¡SIN MUNICIÓN!`, bloqueo por fase `PREP`/`ASALTO`, volumen desplegable a `45 %` en `1366px` y `900px`, fachadas apocalípticas, farolas derribables, ratitas zombi, hospital, dron `AVISPA`, minas y muros de hormigón.
- **Paquete offline:** `Cordon-Cero-Jugar.html` recompilado y verificado bajo `file:` sin conexión (`audio: 58`, `models: 14`, `gl: 0`, `faults: []`).

---

## Notas al cerrar la ronda 5

- La ronda 5 solo regeneró el HTML. La ronda 6 vuelve a generar y comprobar las dos ediciones.
- Si quieres ajustar el equilibrio tras jugar el Nivel 1 (más/menos suministros iniciales, tiempo de preparación o tasa de placaje/munición), todo está centralizado en `src/config.js` y `src/maps.js`.
- La selección manual de semilla sigue disponible en la API de pruebas. La ronda 6 registra el mínimo de población y la proporción de fotogramas con la carga prevista.
