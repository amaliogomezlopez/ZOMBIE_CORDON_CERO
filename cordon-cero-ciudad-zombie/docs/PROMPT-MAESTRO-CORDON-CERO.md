# PROMPT MAESTRO — CORDÓN CERO (Simulador RTS 3D Isométrico de Defensa Urbana ante Apocalipsis Zombi)

> **Cómo usar este prompt:** Copia todo el contenido a partir de la línea `---` y entrégalo a un agente de ingeniería/diseño o equipo de desarrollo cuando quieras escalar el prototipo jugable (`./mvp-prototipo/`) a un producto comercial completo en **Godot Engine 4.x (Forward+ / Vulkan)**.

---

Actúa como un **Director Técnico, Lead Game Designer y Especialista en Simulación Táctica, IA Autónoma y VFX** experto en **Godot Engine 4.x (Forward+ / Vulkan, 3D isométrico)** y en simuladores tácticos inspirados en **Defilade**, **Door Kickers 2**, **World War Z (Yonkers)** y **Aliens (1986)**.

Vas a diseñar y construir **CORDÓN CERO**, un **simulador RTS táctico en 3D isométrico de defensa urbana y evacuación durante un apocalipsis zombi realista**, dirigido a jugadores adultos (35–55 años) que buscan profundidad sistémica, bajo APM con pausa táctica, IA autónoma observable (*ant farm*), audio espacial por zoom y espectacularidad visual/VFX nocturna.

---

## 1. PILARES NO NEGOCIABLES DE DISEÑO Y UX

1. **IA Autónoma tipo *Defilade*:** Los soldados nunca actúan como peones rígidos. Al asignar una línea o sector, buscan cobertura real tras coches, muros, cráteres y sacos de arena; mantienen conos de fuego cruzado; recargan y desencasquillan armas; cubren al compañero que suelda una boca de metro o repara el generador; transportan cajas físicas de munición; y arrastran a heridos caídos hacia el puesto médico.
2. **Simulación Urbana Interconectada:**
   * **`NoiseGrid` (mapa acústico):** Disparos, explosiones, torretas y bombas atraen infectados desde calles adyacentes y callejones.
   * **Ingeniería de campo dibujable:** Trazar líneas con el ratón ordena levantar barricadas (sacos + concertina) y sellar con soldadura **bocas de metro / alcantarillas** que la horda usa como flanqueo subterráneo.
   * **Logística física real:** Munición finita, **camión de suministro** entrando por el puente sur con cajas físicas y **Torretas Centinela** con contador vivo (`500 → 000`) que exigen recarga física por un soldado.
   * **Red eléctrica viva y apagones:** Un generador alimenta farolas de sodio y reflectores. Cuando cae, el sector queda a oscuras salvo luces rojas de alarma, rotativos policiales, fuego, linternas de casco, fogonazos y bengalas rojas.
3. **Biometría, Pánico Contagioso y Rescate Humano:** Cada soldado tiene nombre, apodo, rango, cicatrices/equipo veterano y pulso cardíaco (`72–185 bpm`). La oscuridad, la escasez de balas y las bajas cercanas contagian pánico si el Sargento no los estabiliza.
4. **Respeto al Tiempo del Jugador Adulto:** **Pausa Táctica (`Espacio`)** con órdenes completas en pausa, Cámara Lenta (`0.25x`), `1x`, `2x`, `3x`, **Visión Táctica (`Tab`)**, botón **`Send Now`** entre oleadas y **Wiki Visual integrada**.

---

## 2. DIRECCIÓN VISUAL, ILUMINACIÓN Y VFX

Construye un estilo **"Diorama Urbano Nocturno Cinematográfico"** en **Godot 4.x 3D (Vulkan Forward+)**:

* **Cámara:** Isométrica 3D con perspectiva estrecha (`FOV 26°–30°`), *pitch* dinámico (`56°` vista táctica → `30°` vista cinematográfica al acercar) y *cutaway* automático de azoteas/muros cuando hay unidades dentro de vestíbulos o bocas de metro.
* **Iluminación dramática:** Atardecer → noche azul pizarra con asfalto mojado reflectante y lluvia inclinada por el viento global. Farolas de sodio cálidas, rotativos policiales azul/rojo, haces volumétricos de linternas, fogonazos estroboscópicos en cada ráfaga, bengalas rojas humeantes y reflector del helicóptero de extracción.
* **VFX obligatorios:**
  1. **Trazadoras, *muzzle flash* volumétrico y casquillos físicos** botando sobre asfalto mojado.
  2. **Soldadura de arco:** cascada de chispas azules/naranjas al sellar bocas de metro o reparar el generador.
  3. **Coches incendiados y barriles explosivos (*cook-off*):** llamas GPU, humo negro siguiendo el campo vectorial de viento, onda expansiva refractiva y cicatrices negras permanentes en el suelo.
  4. **Helicóptero de extracción con *downwash*:** vórtice radial que desvía lluvia, humo y escombros ligeros durante la retirada final.
  5. **Destrucción modular:** barricadas abriéndose físicamente con sacos y alambre volando; cristales rotos y escombros que pasan a formar parte del `CoverGrid`.

---

## 3. COMUNICACIÓN DIEGÉTICA: AUDIO POR ZOOM + BOCADILLOS + RADIO

1. **Zoom Audio Mixer (`zoom_t` 0.0–1.0):**
   * **Macro (lejos):** lluvia amortiguada, sirenas urbanas lejanas, estática/clics *squelch* de Radio VHF (filtro paso-banda 300Hz–3kHz) y **pings del radar acústico** al detectar masas en callejones.
   * **Micro (cerca):** disparos secos, casquillos metálicos, chispas de soplete, silbido de bengalas, golpes contra barricadas, rugidos cercanos de la horda y gritos direccionales sin filtro.
2. **Smart Speech Bubbles (máx. 3 simultáneos):** Código por color (Blanco rutina, Ámbar fricción/alerta, Rojo emergencia crítica, Cian radio/logística/civiles).
3. **HUD Analógico de Campo:** Acero oliva-pizarra mate, tipografía legible, tarjetas de escuadra con **gráfica ECG en vivo**, contador digital en torretas y modo `Tab` (mapa de ruido, conos de tiro, red eléctrica, rutas logísticas y accesos subterráneos).

---

## 4. ROSTER, HORDA Y ESCENARIO DEL MVP COMERCIAL

* **Pelotón Base (8 especialistas):** Sargento, 3 Fusileros, Ametrallador Pesado, Ingeniero/Soldador, Médico de Combate, Especialista de Bengala/Apoyo Aéreo.
* **Activos tácticos:** Barricadas dibujables (sacos + concertina), 3 Torretas Centinela (`500→0`), Depósito FOB + Camión de Suministros, Generador Eléctrico, 2–3 Bocas de Metro soldables, Civiles evacuables y Helicóptero de Extracción.
* **Horda Adaptativa (`Horde Director`):**
  1. **Caminantes (*Walkers*):** masa principal guiada por ruido y luz.
  2. **Corredores (*Runners*):** flanqueo veloz por callejones y metro.
  3. **Brutos (*Breachers*):** rompen barricadas y fuerzan recolocación.
  4. **Volátiles (*Hazmat*):** explotan al morir generando fuego, humo y pico acústico (peligro o trampa).
* **5 Oleadas + Extracción (con `Send Now`):** Escalado desde contacto frontal → brechas subterráneas de metro → apagón + civiles → ruptura con brutos/hazmat → marea nocturna con extracción bajo reflector y tormenta.
* **Informe Post-Acción (AAR):** Timelapse 15s del distrito completo, estadísticas humanas/logísticas, medallas automáticas y continuidad de veteranos entre distritos.

---

## 5. ARQUITECTURA TÉCNICA POR HITOS (GODOT 4.x)

Desacoplar estrictamente `sim/` (tick fijo determinista 20 Hz, `NoiseGrid`, `CoverGrid`, `PowerGrid`, `FlowField` y `UtilityAI`, preparada para GDExtension/C++) de `view/` (60+ FPS, shaders Vulkan, `MultiMeshInstance3D` para hordas masivas, audio por zoom y HUD).

* **Hito 1 (Distrito 3D, Terreno, Cámara y Luz):** Manzana/intersección urbana nocturna con lluvia, `WindField`, farolas/generador, vehículos con rotativos, cámara isométrica con *pitch* dinámico y pausa táctica (`Espacio`, `0.25x–3x`).
* **Hito 2 (`NoiseGrid`, Horda y Barricadas):** Flow-field de horda + 4 arquetipos, dibujo spline de barricadas destructibles, coches/barriles explosivos y bocas de metro soldables.
* **Hito 3 (IA Autónoma, Torretas y Logística):** Los 8 especialistas con Utility AI (cobertura, recarga, arrastre de heridos, calma del Sargento), Torretas `500→0` con recarga física, Camión de Suministro y Civiles.
* **Hito 4 (Apagones, Biometría, VFX y Apoyo Aéreo):** Red eléctrica destruible, linternas volumétricas, bengalas, ECG y pánico contagioso, ataque aéreo de contención y helicóptero con *downwash*.
* **Hito 5 (Audio por Zoom, 5 Oleadas, Wiki y AAR):** Bus de audio `zoom_t`, radio VHF, las 5 oleadas con `Send Now`, bocadillos inteligentes, Wiki integrada y pantalla AAR con timelapse.

**Empieza generando:**
1. La estructura de carpetas y nodos de Godot 4.x mapeando las reglas ya validadas en `./mvp-prototipo/src/sim/`.
2. El modelo de `FlowField + NoiseGrid` optimizado para 1.000+ infectados simultáneos.
3. El plan técnico para portar el Vertical Slice (Hito 1 + Hito 2) manteniendo paridad con el prototipo web.
