# Cordón Cero · Manual de campo

![Un tanque apoya al pelotón en Encrucijada](assets/art/partida.jpg)

**Mantén el puente en pie y conserva al menos un soldado con vida hasta el final de la quinta oleada.** Cada civil que logra cruzar aporta 40 suministros. Puedes pausar y dar órdenes en cualquier momento.

## Abrir la partida

- **Archivo único.** Si tienes `Cordon-Cero-Jugar.html`, ábrelo directamente con Chrome o Edge actualizado. Todo está incluido. Puedes llevarlo a otro equipo sin conexión.
- **Carpeta o ZIP.** Extrae todo el contenido. En Windows abre [INICIAR-MVP.bat](INICIAR-MVP.bat) y deja abierta su consola. El iniciador usa Node.js o Python 3.
- **Desde una terminal.** Abre esta carpeta, ejecuta `node scripts/serve.mjs 8765` y entra en [el juego local](http://127.0.0.1:8765/). Si el puerto está ocupado, cambia el número en el comando y en la dirección. El iniciador de Windows con Node busca un puerto disponible.
- El navegador necesita WebGL 2 y aceleración gráfica. La edición de carpeta carga `index.html` mediante el servidor local para poder importar los módulos. El botón **Desplegar** activa el audio.

## Elige la dificultad

**Táctico** es el modo inicial. En **Clásico** juegas las oleadas originales. En **Asedio** hay más enemigos y ganan velocidad, resistencia y alcance. Avenida Larga recibe más presión que Encrucijada porque sus defensas concentran el fuego en una calle.

La rueda de ajustes de arriba a la derecha pausa la acción. En preparación, el cambio de dificultad conserva tus compras. En combate, el botón **Reiniciar oleada** vuelve al punto de control con la nueva dificultad. Cambiar de sector requiere pulsar **Iniciar nueva partida**. Esc cierra los ajustes sin guardar. El navegador recuerda la dificultad y las opciones de interfaz cuando permite el almacenamiento local.

## Leer el tablero

- Arriba se ven la oleada, la fase y el tiempo. De izquierda a derecha, los iconos indican horda, puente, suministros, civiles y red eléctrica. La calavera cuenta vivos y pendientes, incluidas las incursiones previstas. Si quedan infectados en la calle durante la preparación, se muestran por separado. Por ejemplo, **39+652** indica 39 atacantes activos y 652 por llegar.
- Pulsa la radio de la izquierda para consultar hora, nivel de armas, bajas enemigas y horarios de incursión. Los tiempos se cuentan desde el inicio del asalto. El aviso de la derecha centra la cámara en la boca amenazada o en el corredor más adelantado.
- Cada retrato tiene dos barras. La verde indica salud y la amarilla, munición. El punto amarillo indica una granada disponible. Pasa el ratón para ver las cifras, el pulso y la tarea. Los caídos aparecen en rojo.
- Abajo a la derecha se ven el atajo y el coste. Pasa el ratón sobre una habilidad para consultar su efecto o el motivo del bloqueo. En ajustes puedes ver los nombres en lugar de los atajos, desplegar la radio y mostrar etiquetas. **Tab** recupera las etiquetas en la vista táctica. Un rombo marca a los colosos y una exclamación avisa de una embestida. **Foco** señala el blanco compartido por la escuadra.

## Primeros 18 segundos

Pulsa **Espacio** para estudiar el sector. El puente está al sur. Conserva espacio para peatones y blindados. Coloca los sacos en ángulo, deja un hueco y cubre el paso con dos campos de tiro cruzados. Llama al convoy pronto para que lleguen las cajas antes de que se vacíen las centinelas.

En **M1, Encrucijada**, vigila los dos flancos del cruce. Sella las bocas de metro para cortar los refuerzos. En **M2, Avenida Larga**, aprovecha los muros con troneras y repliega la escuadra de A a B y después a C. El número de cinco cifras identifica el trazado. Volver a elegir M2 genera otra distribución. **Cambiar de mapa inicia una partida nueva.**

En **Táctico** y **Asedio**, el anillo naranja señala la próxima salida del metro. Puedes plantar minas antes del asalto o reservar dinero para el combate. Al abrirse la rejilla, ordénale al ingeniero que la suelde con **R**. Si termina antes de la cuenta atrás, cancela la incursión por esa salida. Los corredores rojizos tienen un 75 % más de salud que los corredores normales y se dirigen al puente. Cambia la prioridad con **I** o usa una bengala con **X** para atraerlos a un campo de tiro. El anillo verde marca dónde caerá el ácido y el rojo señala el impacto de los escombros.

Al empezar el asalto, los zombis trepan por coches y autobuses. Un coche puede protegerte durante unos segundos, pero también puede volcar o arder. Dispara a las piernas para frenarlos. Reserva el napalm para una concentración alejada de los civiles y cubre a quien tenga que ir a rescatar a un compañero.

## Mando, cámara y tiempo

| Tecla o gesto | Acción |
|---|---|
| Clic en el terreno o en la tarjeta de una unidad | Seleccionar. Con Mayús añades o quitas unidades. Con C seleccionas a todos los vivos |
| Clic derecho breve | Mover la selección o dar una orden contextual de rescate, recarga o reparación. Sobre un barril, lo detona |
| I | Alternar prioridad de tiro de la escuadra entre libre, puente y distancia. Puente prioriza incursiones y enemigos en los últimos 12 m. Distancia favorece escupidores, lanzadores y aulladores. La escuadra sigue moviéndose sola |
| Z / H | Devolver autonomía o mantener posición |
| Esc | Cancelar la herramienta y volver a mando |
| WASD o flechas · arrastre central | Desplazar la cámara |
| Q / E o arrastre derecho | Girar. El arrastre vertical inclina la vista |
| Rueda · RePág / AvPág | Zoom y altura. **Suelo** acerca la cámara a la calle |
| Tab | Ver ruido, cobertura y sectores de tiro |
| Espacio · 1 / 2 / 3 / 4 | Pausa y velocidades 0,25× / 1× / 2× / 3× |
| Doble flecha junto al reloj | Empezar el asalto de inmediato. El tiempo de preparación restante da una bonificación |
| Altavoz | Activar, silenciar o ajustar el volumen. El navegador recuerda el nivel |

### Primera persona

Pulsa el **ojo**, haz doble clic en una tarjeta o usa **V**. En observación ves la dirección de disparo, los movimientos y el bocadillo del soldado. Al agacharse, caer o ser arrastrado cambia la altura de la vista. Si muere, se pasa a otra unidad viva.

- **Q / E** o las flechas del visor cambian de soldado.
- **F** cede o recupera el control del arma. Al apuntar, usa el arrastre o WASD, **L** para fijar el ratón y el clic izquierdo para disparar. La unidad sigue moviéndose por su cuenta y usa su munición real.
- Un soldado aturdido, herido en el suelo, inmovilizado u ocupado con una tarea no puede disparar. Cambiar de unidad restablece la observación.
- **V** vuelve a la vista táctica. **Esc** libera primero el ratón si está fijado.

## Herramientas y suministros

| Tecla | Herramienta | Coste | Uso |
|---|---|---:|---|
| B | Sacos | 10 por tramo | Arrastra una línea en la calle. Deja pasos de salida |
| R | Soldar | 0 | Indica una rejilla, el generador o una barricada |
| Mayús + S | Convoy | 0 | Espera de 28 s. Si llega descarga tres cajas y 55 suministros |
| Y | Munición | 45 | Deja una caja y rellena cargadores, una granada disponible y hasta 260 balas por centinela en 7,8 m |
| J / K | Fusilero / francotirador | 55 / 85 | Selecciona dónde desplegar. Hasta 22 soldados vivos |
| U | Centauro-1 | 120 | Despliega un tanque o repara y rearma el activo. El primero entra automáticamente al comenzar la primera oleada si aún no hay uno |
| N | Hormigón | 35 por tramo | Solo en preparación. Arrastra para delimitar el muro |
| T | Centinela | 60 | Solo en preparación. Hasta cuatro activas, con 500 balas cada una |
| M | Mina | 25 | Solo en preparación. Protege una entrada o un cuello de botella |
| P | Hospital | 80 | Solo en preparación. Hasta dos puestos de curación y reanimación |
| O | Dron Avispa | 70 | Durante asalto o extracción. Hasta tres drones autónomos |
| X | Bengala | 10 | En combate, marca un señuelo que ilumina y atrae a los infectados en 16 m durante 10 s. Solo puede haber uno. Los que ya están cuerpo a cuerpo pueden seguir atacando |
| G | Napalm | 95 | Durante asalto o extracción. Marca la zona de impacto |

Los avisos de la barra indican cuándo falta dinero, hay un límite o la herramienta pertenece a otra fase. Los soldados lanzan granadas por iniciativa propia. El oficial y comunicaciones pueden pedir apoyo aéreo por radio si detectan un grupo y la zona está despejada de aliados.

## Cuando se rompe la línea

- **Civiles.** Rodean obstáculos a paso constante. Si todas las salidas están cerradas esperan una apertura. Los que reciben una mordedura se convierten en corredores.
- **Heridos.** Abate primero al atacante que está encima. Una vez libre, el caído puede ser arrastrado y reanimado. Un compañero atrapado con una granada puede cubrir la retirada al morir rodeado. Acudir en su ayuda a tiempo evita esa explosión.
- **Defensas.** Una centinela vacía acepta cajas. Si la destruye un hazmat o un embestidor, quedan piezas y debes buscar otro emplazamiento. El tanque busca la vanguardia por pasos de su tamaño. Si sellas toda la avenida con obstáculos rígidos se detendrá.
- **Extracción.** Tras cuatro oleadas, resiste 80 segundos. El informe muestra el resultado, las condecoraciones y una repetición resumida. Reintentar devuelve al inicio de la oleada, con el trazado y las bajas anteriores. Recargar la página inicia otra partida.

## Recursos

El proyecto usa JavaScript, Three.js y Web Audio con todos los recursos locales. Consulta [modelos, ilustración y tipografía](CREDITS-MODELOS-3D.md) y [sonidos](assets/audio/LICENCIAS-AUDIO.txt). El código editable está en `src/`, los recursos en `assets/` y las bibliotecas en `vendor/`.
