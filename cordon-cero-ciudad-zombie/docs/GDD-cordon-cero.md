# GDD — CORDÓN CERO: Simulador Táctico RTS de Defensa Urbana ante Apocalipsis Zombi

> **Pitch en una frase:** El ADN de *Defilade* (IA autónoma observable, bocadillos inteligentes, audio espacial por zoom, logística física e ingeniería de campo) llevado al asedio urbano más realista y tenso: **sostener una intersección crítica de la ciudad durante una noche entera de brote zombi** mientras proteges civiles, racionas cada bala, sueldas bocas de metro y mantienes el puente de evacuación abierto hasta la extracción aérea.

---

## 1. Visión, Fantasía y Diferenciación

* **Target:** Jugador adulto (35–55 años) que disfruta *Defilade*, *Door Kickers 2*, *World War Z (capítulo de Yonkers)*, *28 Días Después*, *They Are Billions* y *Aliens (1986)*. Quiere realismo militar seco y creíble: nada de zombis cómicos ni armas de neón.
* **Fantasía central:** Eres el **Comandante del Cordón Sur (Sector 04)**. No matas zombis clicando rápido como en un arcade: **montas un perímetro inteligente con sacos de arena, torretas centinela, luces, bocas de metro selladas y una cadena de suministro real**, das 3 órdenes frías por radio y miras cómo tu pelotón de 8 especialistas resiste una marea viva bajo la lluvia.
* **Por qué destaca visual y emocionalmente:** El contraste entre la **penumbra azul lluvia de la ciudad**, las **farolas cálidas de sodio**, los **rotativos policiales rojo/azul**, el **fogonazo estroboscópico de los rifles y torretas**, las **chispas azules de soldadura en las bocas de metro** y las **bengalas rojas iluminando la horda** produce tensión pura en cada fotograma.

---

## 2. Los 6 Sistemas Firma de Simulación

### 1. Mapa de Ruido Urbano (`NoiseGrid`) y Horda Inteligente
* Cada disparo, explosión de coche, barriles de combustible, torreta disparando o bomba de napalm **inyecta energía acústica en el `NoiseGrid`**.
* Los zombis no hacen solo un "caminar en línea recta": siguen un campo de atracción combinado (**ruido reciente + línea de visión + bengalas señuelo + civiles/soldados cercanos**).
* *Decisión táctica:* Una **bengala roja** ilumina el cruce a oscuras **y** desvía parte de la horda unos segundos; una **torreta `500`** aguanta una calle entera pero su ruido despierta callejones adyacentes.

### 2. Ingeniería de Campo: Barricadas Dibujables y Bocas de Metro Soldables
* **Barricadas (sacos de arena + concertina):** El jugador arrastra una línea sobre la avenida y el equipo levanta un parapeto que da cobertura real a los soldados y frena físicamente a la horda (los zombis la golpean y desgastan hasta abrir brechas).
* **Bocas de Metro / Alcantarillas (el anti-cheese tipo *Defilade*):** Si bloqueas demasiado bien la avenida norte, a partir de la oleada 2 los infectados irrumpen por **2 rejillas de metro situadas detrás de tus líneas**. Solo el **Ingeniero con soplete** puede soldarlas (lanzando cascadas de chispas) mientras sus compañeros lo cubren.

### 3. Logística Física: Munición Finita, Torretas `500→0` y Camión de Suministro
* Cada soldado y cada **Torreta Centinela** consumen munición real. Cuando una torreta baja de `500` a `000` suena un *clic* seco y deja de cubrir la calle.
* El **Camión de Suministro** llega desde el puente sur hasta el **Depósito FOB** descargando cajas físicas de munición y botiquines. Un soldado debe recoger una caja y llevarla hasta la torreta o compañero vacío. Si la horda rodea el camión en plena avenida, pierdes tu pulmón logístico.

### 4. Red Eléctrica Viva, Apagones y Visibilidad Real
* Un **Generador de Subestación** alimenta las farolas y reflectores del perímetro.
* En la oleada 3 (o si los infectados golpean el generador), **cae la corriente eléctrica**: las calles pasan a oscuridad profunda salvo las luces rojas de alarma, los rotativos policiales, los coches en llamas, las **linternas tácticas de los soldados** y las **bengalas rojas**.
* La oscuridad reduce la distancia de puntería y **dispara el estrés biométrico** hasta que el Ingeniero repara el generador.

### 5. IA Autónoma del Pelotón, Biometría ECG y Pánico Contagioso
* **8 Especialistas con nombre, apodo, rango y pulso cardíaco (`72–185 bpm`):**
  1. **Sargento (SG. Navarro "Muro"):** Aura anti-pánico, coordina el fuego, lanza órdenes de calma.
  2. **3 Fusileros (CB. Ruiz, SD. Vega, SD. Prieto):** Mantienen cobertura, flanquean, arrastran heridos y cargan cajas de munición a las torretas.
  3. **Ametrallador Pesado (SD. Korman "Trillo"):** Fuego de supresión masivo con trazadoras; consume mucha munición y genera mucho ruido.
  4. **Ingeniero / Soldador (CB. Torres "Chispa"):** Levanta barricadas el doble de rápido, suelda bocas de metro y repara el generador eléctrico.
  5. **Médico de Combate (SD. Alba "Pulso"):** Prioriza estabilizar y arrastrar a los heridos caídos al puesto médico del FOB.
  6. **Especialista Táctico (CB. Salas "Faro"):** Mejor puntería nocturna, despliega bengalas y designa blancos para el apoyo aéreo.
* **Rescate real:** Un soldado abatido queda **herido en el suelo** (pide ayuda por bocadillo rojo); sus compañeros intentan cubrirlo y el Médico acude a estabilizarlo antes de que se desangre o sea alcanzado.
* **Pánico contagioso:** Oscuridad + munición <20% + horda a <6 m + compañero caído eleva el estrés. Si entra en pánico, el ritmo cardíaco supera `165 bpm` y su precisión cae hasta que el Sargento está cerca.

### 6. Oleadas de Asedio, Civiles y Clímax de Extracción
* **5 Oleadas + Extracción (con reloj HUD y botón `Send Now`):**
  1. *Contacto en la Avenida:* Exploración y primeros Caminantes desde el norte.
  2. *Infiltración en el Metro:* Corredores rápidos + apertura de rejillas de metro tras la primera línea.
  3. *Apagón del Sector 04:* Sobrecarga del generador + llegada de civiles atrapados + niebla/lluvia más densa.
  4. *Asalto de Ruptura:* Brutos acorazados rompiendo barricadas + Volátiles Hazmat que explotan cerca de coches.
  5. *Marea Nocturna y Extracción:* Horda total mientras desciende el **Helicóptero de Evacuación** en el puente sur con foco barrido y vórtice de lluvia (*downwash*). Debes sostener el perímetro 45 segundos y extraer al pelotón vivo.

---

## 3. Arquetipos de la Horda

| Tipo | Silueta y lectura visual | Comportamiento sistémico | Contramedida ideal |
| :--- | :--- | :--- | :--- |
| **Caminante (*Walker*)** | Ropa civil gris/oscura, andar arrastrado, ojos pálidos tenues en la sombra. | Avanza en masa hacia ruido/luz; desgasta barricadas en grupo. | Fuego cruzado de fusileros + concertina. |
| **Corredor (*Runner*)** | Encorvado, más veloz, destello rojizo sutil en ojos/collar. | Sale de bocas de metro y callejones; flanquea rápido a ingenieros/médicos. | Torretas centinela + cobertura en escuadra. |
| **Bruto (*Breacher*)** | Grande, ancho de hombros, chaleco táctico roto. | Alta vida, embiste y destroza barricadas y coches bloqueando calle. | Ametrallador pesado + apoyo aéreo / barriles. |
| **Volátil (*Hazmat*)** | Traje amarillo/ámbar de contención química brillante. | Lento, pero al morir **explota** en onda expansiva/fuego, daña edificios/sacos y dispara el ruido (`NoiseGrid`). | Abatirlo lejos del perímetro o usarlo como bomba contra la horda. |

---

## 4. Comunicación Diegética: Audio por Zoom, Bocadillos y HUD

* **Zoom Macro (`zoom_t` alto):** Lluvia urbana amortiguada, sirena lejana de ciudad, zumbido de radio VHF con clic *squelch* y **ping de radar acústico** cada vez que una masa zombi entra en el perímetro.
* **Zoom Micro (`zoom_t` bajo):** Estallidos secos de rifle y MG, tintineo metálico de casquillos, crujido eléctrico de la soldadura, rugidos de la horda, silbido ardiente de bengalas, latidos acelerados del ECG y sirena de helicóptero.
* **Smart Speech Bubbles (máx. 3 simultáneos):**
  * **Blanco:** *"Cubriendo flanco"*, *"Rejilla sellada"*, *"Torreta recargada"*.
  * **Ámbar:** *"¡Torreta bajo 100!"*, *"¡Poca munición!"*, *"¡Sin luz en el cruce!"*, *"¡Caja en camino!"*.
  * **Rojo:** *"¡EN EL METRO!"*, *"¡ROMPEN LA BARRICADA!"*, *"¡MÉDICO, CAÍDO!"*, *"¡NO AGUANTO!"*.
  * **Cian (Radio):** *"Convoy entrando por puente sur"*, *"Civiles avistados al oeste"*, *"Águila-1 en aproximación"*.
* **HUD Analógico de Campo:** Paneles de acero oliva-pizarra con lectura de alto contraste en ámbar CRT, verde fósforo radar y rojo de alarma; tarjetas de escuadra con **gráfica ECG en vivo**; **Visión Táctica (`Tab`)** con calor de ruido, radio eléctrico, conos de torreta y ruta del camión; **Wiki visual**; **AAR con timelapse y medallas**.

---

## 5. VFX Estrella del Prototipo y del Juego Final

1. **Iluminación dinámica de fogonazos:** Cada ráfaga de MG o torreta en plena noche enciende literalmente las fachadas húmedas y los rostros de la horda.
2. **Bengalas rojas físicas:** Arrojan chispas, humo denso arrastrado por el viento y un halo rojo que pinta el asfalto mojado.
3. **Soldadura de arco:** Cascada de chispas azules/naranjas y luz parpadeante sobre las bocas de metro.
4. **Coches incendiados y barriles explosivos:** Llamas vivas, humo negro inclinado por el viento, anillo de onda expansiva y micro-sacudida de cámara.
5. **Lluvia nocturna + *downwash* del helicóptero:** El haz de luz cónico del helicóptero barre la avenida mientras sus rotores desvían radialmente la lluvia y el humo.

---

## 6. Recompensa, Rejugabilidad e Informe Post-Acción (AAR)

Al ganar (extracción exitosa) o caer el puente sur, se abre el **AAR de Operación**:
* **Timelapse interactivo en canvas** de 15 segundos mostrando la evolución de cada oleada, dónde resistieron tus barricadas, explosiones, apagones y la retirada final.
* **Métricas clave:** infectados abatidos, civiles evacuados, metros de barricada levantados, cajas de munición repartidas, rejillas soldadas y bajas del pelotón.
* **Condecoraciones automáticas:** *Medalla al Valor* (más rescates/curaciones), *Muralla de Hierro* (más abatidos o supresión), *Obrero del Silencio* (más obras/soldaduras), *Faro Nocturno* (mejor gestión bajo apagón).
