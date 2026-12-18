# 01 — Análisis de *Defilade* + Herencia de los 3 Conceptos + Plan de MVP (**CORDÓN CERO**)

Este documento sintetiza **toda la carpeta `defilade-game-concepts`** (`00-inspiracion-y-adn`, `01-redline`, `02-rear-echelon` y `03-iron-perimeter`) para responder a una pregunta concreta: **¿cómo se construyó el atractivo de *Defilade* y qué piezas exactas necesitamos para levantar un MVP jugable, funcional y visualmente espectacular de defensa urbana ante un apocalipsis zombi?**

---

## 1. Nota de referencia: *Defilade* (el juego de inspiración)

El juego analizado en la carpeta raíz es **Defilade** (RBGames / Rynard Buhr, Steam App `5246700`, Acceso Anticipado lanzado el **15 de diciembre de 2026**, ~19 USD, **+200.000 wishlists** y **16.195 jugadores simultáneos** en el pico de salida).

### Por qué *Defilade* engancha tanto (los 7 pilares técnicos y de diseño)

| Pilar de *Defilade* | Qué hace exactamente | Por qué funciona en simulación | Cómo lo traducimos a **CORDÓN CERO** (ciudad zombi) |
| :--- | :--- | :--- | :--- |
| **1. Diorama 3D isométrico + bajo APM** | Godot 4.x 3D (Vulkan) con cámara orto/perspectiva estrecha, sombras reales y zoom hasta nivel de persona. | Se lee como un mapa táctico de maqueta pero impacta como cine cuando bajas al nivel de calle. | Diorama 3D de una intersección urbana nocturna bajo lluvia (coches, farolas de sodio, patrullas policiales, edificio comercial, boca de metro y puente sur). |
| **2. IA autónoma individual (*Ant Farm*)** | Cada soldado busca cobertura real (muros, coches, escombros, cráteres), salta obstáculos, cambia postura y hace fuego/movimiento. | El jugador se siente **comandante**, no niñera de clics. Puede soltar el ratón 15 segundos y disfrutar mirando cómo trabajan solos. | Escuadra de **8 especialistas** con nombre y apodo que buscan cobertura en sacos/coches, se cubren mutuamente, recargan, sueldan rejillas, arrastran heridos y calman al novato. |
| **3. Comunicación en 3 capas** | Bocadillos estilo cómic sobre las cabezas + audio espacial dependiente del zoom + voces/radio del Alto Mando. | Convierte el caos en una película legible y emocionante sin abrir tablas de texto. | **Smart Speech Bubbles** (máx. 3 simultáneos, código blanco/ámbar/rojo/cian) + **Mixer de audio por `zoom_t`** (radio VHF/sirenas lejos vs. tiros/casquillos/horda cerca). |
| **4. Drama humano, rescate y veteranía** | Soldados heridos se arrastran y se autovendan; compañeros los sacan con cuerda o ambulancia; suben de rango con cambios visuales. | Salvar a un veterano pesa más emocionalmente que perder 10 "unidades baratas". | Heridos arrastrados al puesto médico por el Médico/compañeros, pulso cardíaco ECG en vivo (`75–185 bpm`) y **pánico contagioso** si cae un camarada a oscuras. |
| **5. Logística física finita** | La munición se agota; camiones de suministro (límite estricto) alimentan FOBs; sin balas hay pánico y rendición. | Crea decisiones reales bajo presión: ¿sostengo el flanco norte o protejo la avenida del camión? | **Camión de suministro** entrando por el puente sur con cajas reales; **torretas centinela (`500 → 000`)** que solo vuelven a disparar si un soldado les lleva una caja física. |
| **6. Terreno destructible e ingeniería** | Trincheras dibujables, alambre de espino, cráteres útiles como cobertura y facciones con túneles subterráneos. | El jugador **esculpe el campo de batalla** y siente que su previsión le salvó la vida. | **Dibujo directo de barricadas** (arrastrar línea de sacos + concertina en la avenida), **rejillas de metro soldables** (equivalente a los túneles *Rebels*) y coches que arden/explotan. |
| **7. Oleadas inteligentes y anti-cheese** | Temporizador visible + botón **`Send Now`**; si bloqueas puentes, la IA envía *Bridge Tanks* para flanquearte. | Mantiene la tensión justa con valles de calma para reorganizar sin volverse repetitivo. | **5 oleadas + extracción en helicóptero**, `Send Now`, **horda atraída por ruido (`NoiseGrid`)**, **rejillas de metro detrás de tu línea** y **Zombis Pesados / Volátiles** que rompen barricadas. |

---

## 2. Qué heredamos de cada subcarpeta de `defilade-game-concepts/`

En lugar de partir de cero, **CORDÓN CERO** combina lo mejor ya investigado en los 4 bloques de la carpeta:

1. **De `00-inspiracion-y-adn/` (Biblia común):**
   * **Arquitectura desacoplada por capas:** simulación determinista a tick fijo (**20 Hz** en `sim/`) separada de la presentación visual (**60+ FPS** en `view/`).
   * **Control total del tiempo (target 35–55 años):** Pausa Táctica (`Espacio`) permitiendo emitir órdenes y dibujar barricadas en pausa + `0.25x` cámara lenta + `1x / 2x / 3x`.
   * **4 bucles de recompensa:** micro-recompensa (bengala iluminando una esquina o torreta parando una carga), operación (**Informe Post-Acción / AAR con timelapse** y medallas), progresión persistente (veteranos) y maestría.
   * **UX diegética:** instrumentos analógicos en lugar de menús de Excel, **Visión Táctica (`Tab`)** y **Wiki visual integrada**.
2. **De `01-redline-bomberos-forestales/`:**
   * **Campo vectorial de viento global** que mueve lluvia, humo de coches ardiendo, humo de bengalas y cenizas en la misma dirección, más vórtice radial (*downwash*) del helicóptero de extracción.
   * **Herramienta de trazo táctico (spline/línea):** arrastrar con el ratón sobre una calle traza automáticamente una línea de barricada (sacos de arena y concertina) que el ingeniero y la escuadra construyen.
   * **Ciclo Atardecer → Noche:** a medida que avanza el asedio cae la oscuridad azul pizarra para que farolas de sodio, fogonazos, fuego, rotativos policiales y bengalas rojas creen contraste cinematográfico.
3. **De `02-rear-echelon-logistica-bajo-fuego/`:**
   * **Arteria logística vulnerable:** el camión de suministros recorre la avenida sur hasta el FOB. Si una horda corta la carretera, tus tropas y torretas se quedan secas.
   * **Rescate / evacuación de civiles:** grupos de supervivientes atrapados cerca de paradas/edificios deben ser escoltados hacia el puente sur.
   * **Explosiones secundarias (*cook-off*) y drones/apoyo:** un bidón o coche bomba de combustible enciende el cruce con onda expansiva y humo negro que desata una reacción en cadena (y genera mucho ruido en el `NoiseGrid`).
4. **De `03-iron-perimeter-colonial-marines/`:**
   * *(El propio GDD de Iron Perimeter ya anticipaba en su línea 79 la variante urbana "Yonkers / Guerra Mundial Z".)*
   * **Red eléctrica viva + apagones:** un generador/transformador alimenta las farolas y reflectores del perímetro; si cae, la ciudad se hunde en penumbra con **alarmas rojas giratorias**, linternas de casco y bengalas.
   * **Torretas centinela con contador real (`500 → 000`)** + recarga física cargando cajas pesadas.
   * **Rejillas de metro / alcantarillas soldables** (flanqueo subterráneo) con lluvia de chispas azules/naranjas.
   * **Sensores de movimiento / ruido (`PING... PING...`)**, biometría ECG (`75–185 bpm`) y pánico contagioso frenable por el Sargento.

---

## 3. Cómo pasar de documentos a un **MVP real** (Estrategia en 2 fases)

Como en este equipo están disponibles **Node.js, Python 3.12, Three.js (`0.187.0`) y Chrome** (pero Godot 4.x no está instalado localmente todavía), la estrategia más inteligente para validar jugabilidad y estética desde el día 1 es:

### Fase A — **Prototipo MVP Jugable en WebGL / Three.js 3D Isométrico** *(incluido en `./mvp-prototipo/`)*
Un vertical slice **100% funcional, offline (Three.js vendored local) y visualmente cinematográfico** que demuestra en el navegador todos los pilares de *Defilade*:
* **Ciudad diorama 3D nocturna con lluvia:** avenida principal con paso de peatones y charcos, 6 manzanas/edificios con ventanas iluminadas y azoteas detalladas, coches abandonados y patrullas policiales con rotativos azul/rojo, parada de autobús, generador eléctrico, **2 bocas de metro con rejillas soldables** y puente de evacuación sur.
* **Arquitectura exacta `sim/` (20 Hz) ↔ `view/` (60 FPS) ↔ `audio/` ↔ `hud/`:** lista para trasladar reglas y fórmulas 1:1 a Godot 4.x cuando el diseño esté afinado.
* **Funcionalidades reales del MVP:**
  * Escuadra de **8 soldados autónomos** (Sargento, 3 Fusileros, Ametrallador Pesado, Ingeniero/Soldador, Médico, Especialista de Bengala) con Utility AI (cobertura, fuego cruzado, recarga, arrastre de heridos, calma de pánico, soldado de rejillas, transporte de cajas).
  * **4 tipos de zombi:** Caminantes (*Walkers*), Corredores (*Runners*), Brutos/Rompelíneas (*Brutes*) y Volátiles Hazmat (*Bloaters* que explotan dejando humo y atrayendo más horda por ruido).
  * **Mapa de Ruido (`NoiseGrid`):** disparar ráfagas pesadas o detonar barriles/apoyo aéreo sube el ruido de la zona y atrae hordas desde los callejones y metros.
  * **Herramientas tácticas:** `Mover/Seleccionar`, `Mantener posición`, `Barricada arrastrable` (sacos + concertina), `Torreta Centinela 500`, `Bengala roja` (ilumina + atrae zombies temporalmente), `Soldar/Reparar` (rejillas de metro, generador y barricadas), `Camión de Suministros` (entrega cajas de munición), `Apoyo Aéreo / Napalm` y `Orden Auto (Z)`.
  * **Red eléctrica con apagones** + **Clímax de 5 oleadas** (`Send Now`) + **Extracción en Helicóptero** con foco de búsqueda y *downwash* de lluvia/humo.
  * **Comunicación 3 capas:** Audio procedural Web Audio con mezclador real por `zoom_t`, Smart Speech Bubbles (máx. 3 simultáneos), ticker de Radio VHF y tarjetas de escuadra con **ECG en vivo**.
  * **Visión Táctica (`Tab`)**, **Wiki Visual**, **Pausa Táctica (`Espacio`) + `0.25x / 1x / 2x / 3x`** y **AAR (Informe Post-Acción) con timelapse canvas y medallas automáticas**.

### Fase B — **Escala a Godot 4.x 3D (Steam / Vertical Slice comercial)**
Cuando las sensaciones tácticas del MVP WebGL estén validadas, se utiliza **[PROMPT-MAESTRO-CORDON-CERO.md](./PROMPT-MAESTRO-CORDON-CERO.md)** para migrar la misma lógica a **Godot 4.x (Forward+ / Vulkan)** añadiendo:
* Destrucción modular real de edificios y cráteres en el *heightmap*.
* Animaciones *mocap* y *ragdolls* físicos con hasta 500+ zombis en *MultiMeshInstance3D* / GDExtension.
* Doblaje humano con modulación dinámica por estrés.
* Campaña persistente por distritos de una ciudad entera con plantilla veterana persistente.

---

## 4. Comparativa rápida de alcance

| Sistema | Prototipo WebGL MVP (`./mvp-prototipo/`) | Versión Completa Godot 4.x |
| :--- | :--- | :--- |
| **Motor y arranque** | Three.js 0.187 offline + `INICIAR-MVP.bat` (0 instalaciones) | Godot 4.x Forward+ Vulkan (C++/GDExtension) |
| **Mapa** | 1 Distrito Cero jugable (`84 × 84 m` urbanos densos) | 6–10 distritos urbanos + campaña regional |
| **Defensores** | 8 soldados autónomos + 3 torretas + camión suministro + heli extracción | Pelotones múltiples + blindado APC + francotiradores en azoteas |
| **Horda** | Hasta ~160–220 zombis simultáneos (4 arquetipos + ruido) | 500–2.000 zombis *swarm* con *flow fields* en GPU/C++ |
| **Visual y VFX** | PBR procedural, sombras dinámicas, fogonazos, fuego, humo, lluvia, bengalas, *downwash*, conos de luz | Niebla volumétrica real, reflejos SSR, *ragdolls*, edificios derrumbándose |
| **Audio por zoom** | Sí (Web Audio procedural: radio VHF, tiros, ECG, tracker, chispas, sirenas) | Sí + actores de voz reales + reverberación urbana dinámica |
| **AAR / Wiki** | Sí (timelapse 2D táctico en canvas + medallas + Wiki modal) | Sí (replay 3D completo + historial persistente de campaña) |

---

## 5. Próximos pasos recomendados para iterar tras probar el MVP

1. **Probar el prototipo** (`./mvp-prototipo/INICIAR-MVP.bat`) y calibrar ritmo de oleadas, densidad de zombis y balance de munición.
2. **Validar la sensación "Defilade":** soltar el ratón durante 20 segundos en plena oleada 2 y comprobar si resulta hipnótico ver a los soldados tomar cobertura, cubrir al soldador, recargar torretas y arrastrar heridos.
3. **Añadir segundo escenario urbano** (estación de tren o hospital) antes de portar la simulación a Godot 4.x.
