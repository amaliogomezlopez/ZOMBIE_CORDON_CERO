# Cordón Cero · Manual de campo

![Un tanque apoya al pelotón en Encrucijada](assets/art/partida.jpg)

**Mantén abierto el paso sur, conserva al menos un soldado con vida y completa la misión antes de acabar la quinta oleada.** Cada civil que logra cruzar aporta 40 suministros. Puedes pausar y dar órdenes en cualquier momento.

## Abrir la partida

- **Archivo único.** Si tienes `Cordon-Cero-Jugar.html`, ábrelo directamente con Chrome o Edge actualizado. Todo está incluido. Puedes llevarlo a otro equipo sin conexión.
- **Carpeta o ZIP.** Extrae todo el contenido. En Windows abre [INICIAR-MVP.bat](INICIAR-MVP.bat) y deja abierta su consola. El iniciador usa Node.js o Python 3.
- **Desde una terminal.** Abre esta carpeta, ejecuta `node scripts/serve.mjs 8765` y entra en [el juego local](http://127.0.0.1:8765/). Si el puerto está ocupado, cambia el número en el comando y en la dirección. El iniciador de Windows con Node busca un puerto disponible.
- El navegador necesita WebGL 2 y aceleración gráfica. La edición de carpeta carga `index.html` mediante el servidor local para poder importar los módulos. El botón **Desplegar** activa el audio.

## Elige una partida

- **Historia** empieza en la plaza de Cibeles. Cada victoria desbloquea el siguiente capítulo. Puedes volver a un capítulo superado, mejorar su medalla o reproducir el cómic y su epílogo desde la ficha.
- **Partida libre → Todos los mapas** permite ensayar los diez destinos y sus objetivos sin alterar las medallas de campaña. Los accesos rápidos **Encrucijada** y **Avenida Larga** de la portada conservan las cinco oleadas y la extracción en helicóptero.
- **Supervivencia** se juega en cualquiera de los diez destinos. La presión sube después de la quinta oleada. Cada cinco aparece un jefe. El informe compara las oleadas completas con el récord de ese mapa y dificultad.
- **Cuartel** guarda escuadras, armas, especialidades y postales. La campaña normal y la extrema tienen expedientes separados. Pulsa **Campaña normal** en la cabecera para alternar entre expedientes. El navegador recuerda el último que elegiste.

Las viñetas avanzan con voz y subtítulos. Pulsa **Espacio** para parar o continuar, **← / →** para recorrer la página, **Voz** para silenciar el cómic y **Saltar** o **Esc** para pasar al despliegue. Cibeles y el Port Vell tienen un recorrido de cámara de seis segundos al terminar de leer. Respeta la preferencia del sistema de reducir movimiento y se omite si saltas la lectura. Los desenlaces también se pueden omitir con **Esc**.

## Elige la dificultad

**Táctico** es el modo inicial. **Clásico** desactiva las incursiones programadas y conserva los objetivos y mutantes de cada capítulo. En **Asedio** hay más enemigos y ganan velocidad, resistencia y alcance. Avenida Larga recibe más presión que Encrucijada porque sus defensas concentran el fuego en una calle.

La rueda de ajustes de arriba a la derecha pausa la acción. En preparación, el cambio de dificultad conserva tus compras. En combate, el botón **Reiniciar oleada** vuelve al punto de control con la nueva dificultad. Cambiar de sector requiere pulsar **Iniciar nueva partida**. Esc cierra los ajustes sin guardar. El navegador recuerda la dificultad y las opciones de interfaz cuando permite el almacenamiento local.

## Leer el tablero

- Arriba se ven la oleada, la fase y el tiempo. De izquierda a derecha, los iconos indican horda, puente, suministros, civiles y red eléctrica. La calavera cuenta vivos y pendientes, incluidas las incursiones previstas. Si quedan infectados en la calle durante la preparación, se muestran por separado. Por ejemplo, **39+652** indica 39 atacantes activos y 652 por llegar.
- Pulsa la radio de la izquierda para consultar hora, nivel de armas, bajas enemigas y horarios de incursión. Los tiempos se cuentan desde el inicio del asalto. El aviso de la derecha centra la cámara en la boca amenazada o en el corredor más adelantado.
- Cada retrato tiene dos barras. La verde indica salud y la amarilla, munición. El punto amarillo indica una granada disponible. Pasa el ratón para ver las cifras, el pulso y la tarea. Los caídos aparecen en rojo.
- Los refuerzos se incorporan a la escuadra con menos soldados vivos y reciben un apellido libre. Si ocupan la tarjeta de un muerto, la baja sigue contando para el informe, las estrellas y el expediente de campaña.
- Abajo a la derecha se ven el atajo y el coste. Pasa el ratón sobre una habilidad para consultar su efecto o el motivo del bloqueo. En ajustes puedes ver los nombres en lugar de los atajos, desplegar la radio y mostrar etiquetas. **Tab** recupera las etiquetas en la vista táctica. Un rombo marca a los colosos y una exclamación avisa de una embestida. **Foco** señala el blanco compartido por la escuadra.

**El fondo de cada botón resume su estado.** Claro para disponible, ámbar para la herramienta seleccionada y gris para un bloqueo. El candado, el coste o la cuenta atrás explican la espera. El verde indica actividad. Las rayas cuentan las torretas, los drones y los hospitales desplegados. El borde verde indica que el efecto continúa aunque la acción esté bloqueada. En Auto y Fijar, una esquina verde indica que solo parte de la selección sigue esa orden. En Apoyo, la flecha permite cambiar el destino de un vehículo desplegado.

El minimapa muestra en rojo a los infectados visibles, en amarillo el trabajo disponible y en rosa las llamadas de socorro. Pulsa el plano o una calle para trasladar la cámara. En ámbar verás los segundos hasta que se abra un frente. En rojo, el número de contactos visibles a menos de 15 metros de la entrada. Cuando se despeja, vuelve a gris. Pulsa el nombre del patrón para plegar el plano. El botón del jefe centra la vista y concentra el fuego de la selección.

Los rombos indican peligros inmediatos. El botón rojo bajo el nombre del patrón centra la cámara en la alerta prioritaria. Con **8** saltas a esa zona. Pulsa de nuevo antes de dos segundos para ver la siguiente. Conservas la selección y la herramienta. Sin alertas, recorres las calles empezando por la que tiene más contactos.

## Primer despliegue

En **Historia** tienes 25 segundos antes de la primera oleada y 20 entre las siguientes. En Cibeles elige **Alfa** con **5** y pulsa **Refugio**. El equipo se acerca y abre la puerta durante el asalto. Deben trabajar allí unos segundos. Protege a los cuatro vecinos, deja una ruta libre por el sur y cubre Recoletos con **Bravo**. Desde la tercera oleada tendrás que atender más de un acceso.

Los botones amarillos envían a la selección. Sin selección disponible acuden los dos soldados más cercanos, o hasta cuatro en la salida del viaducto. El azul señala que hay un equipo asignado y el verde confirma el éxito. Los grises centran la cámara y explican el requisito pendiente. Pulsa el resumen de misión para consultar las instrucciones y el progreso de las medallas. El oro exige también el objetivo de plata.

Envía expresamente a la patrulla con ese botón o con el clic derecho sobre el destino. Los soldados que pasen por allí de camino a otra tarea no activarán interruptores, abrirán puertas ni pondrán en marcha el blindado. En los muelles cualquier defensor cercano ayuda. El último convoy necesita tres supervivientes de pie en la salida.

Pulsa **Espacio** para estudiar el sector. El puente está al sur. Conserva espacio para peatones y blindados. Coloca los sacos en ángulo, deja un hueco y cubre el paso con dos campos de tiro cruzados. Llama al convoy pronto para que lleguen las cajas antes de que se vacíen las centinelas.

En **M1, Encrucijada**, vigila los dos flancos del cruce. Sella las bocas de metro para cortar los refuerzos. En **M2, Avenida Larga**, aprovecha los muros con troneras y repliega la escuadra de A a B y después a C. El número de cinco cifras identifica el trazado. Volver a elegir M2 genera otra distribución. **Cambiar de mapa inicia una partida nueva.**

En **Táctico** y **Asedio**, el anillo naranja señala la próxima salida del metro. Puedes plantar minas antes del asalto o reservar dinero para el combate. Al abrirse la rejilla, ordénale al ingeniero que la suelde con **R**. Si termina antes de la cuenta atrás, cancela la incursión por esa salida. Los corredores rojizos tienen un 75 % más de salud que los corredores normales y se dirigen al puente. Cambia la prioridad con **I** o usa una bengala con **X** para atraerlos a un campo de tiro. El anillo verde marca dónde caerá el ácido y el rojo señala el impacto de los escombros.

Al empezar el asalto, los zombis trepan por coches y autobuses. Un coche puede protegerte durante unos segundos, pero también puede volcar o arder. Dispara a las piernas para frenarlos. Reserva el napalm para una concentración alejada de los civiles y cubre a quien tenga que ir a rescatar a un compañero.

## Mando, cámara y tiempo

| Tecla o gesto | Acción |
|---|---|
| Clic en el terreno o en la tarjeta de una unidad | Seleccionar. Con Mayús añades o quitas unidades. Con C seleccionas a todos los vivos |
| 5 / 6 / 7 | Elegir Alfa, Bravo o Charlie. Haz doble clic sobre el nombre para encontrar una escuadra |
| 8 | Ir a la alerta prioritaria o recorrer frentes en el minimapa |
| Mayús + 5 / 6 / 7 | Reasignar los soldados seleccionados durante la partida. En el cuartel puedes guardar el reparto inicial |
| L en vista táctica | Arrastrar una línea de defensa. Se distribuyen las unidades de suelo y buscan cobertura |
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

## Las nueve órdenes

**Defender** reparte a la escuadra por una línea. **Resistir** fija la posición y **Repliegue** alterna el movimiento de dos grupos, con tres segundos de separación. **Escoltar** sigue a un civil, a un vehículo o al objetivo de misión. **Reserva** coloca una patrulla atrás que acude a las brechas y regresa al despejarse el paso.

**Concentrar** marca un blanco concreto. **Ahorrar** mejora la precisión a costa de alcance y cadencia. **Supresión** acelera el fuego y frena a los atacantes. Repite una de estas dos políticas para desactivarla. **Autonomía** cancela las órdenes y la política de tiro. Los heridos y quienes se queden sin munición pueden abandonar una línea para recuperarse.

## Herramientas y suministros

| Tecla | Herramienta | Coste | Uso |
|---|---|---:|---|
| B | Sacos | 10 por tramo | Arrastra una línea en la calle. Deja pasos de salida |
| R | Soldar | 0 | Indica una rejilla, el generador o una barricada |
| Mayús + S | Convoy | 0 | Espera de 28 s. Si llega descarga tres cajas y 55 suministros |
| Y | Munición | 45 | Deja una caja y rellena cargadores, una granada disponible y hasta 260 balas por centinela en 7,8 m |
| J / K | Fusilero / francotirador | 55 / 85 | Selecciona dónde desplegar. Hasta 22 soldados vivos |
| U | Centauro-1 | 120 | Despliega un tanque o repara y rearma el activo. Con blindaje y munición al máximo se bloquea el gasto. El primero entra automáticamente al comenzar la primera oleada si aún no hay uno |
| N | Hormigón | 35 por tramo | Solo en preparación. Arrastra para delimitar el muro |
| T | Centinela | 60 | Solo en preparación. Hasta cuatro activas, con 500 balas cada una |
| M | Mina | 25 | Solo en preparación. Protege una entrada o un cuello de botella |
| P | Hospital | 80 | Solo en preparación. Hasta dos puestos de curación y reanimación |
| O | Dron Avispa | 70 | Durante asalto o extracción. Hasta tres drones autónomos |
| X | Bengala | 10 | En combate, marca un señuelo que ilumina y atrae a los infectados en 16 m durante 10 s. Solo puede haber uno. Los que ya están cuerpo a cuerpo pueden seguir atacando |
| G | Napalm | 95 | Durante asalto o extracción. Marca la zona de impacto |

Los avisos de la barra indican cuándo falta dinero, hay un límite o la herramienta pertenece a otra fase. Los soldados lanzan granadas por iniciativa propia. El oficial y comunicaciones pueden pedir apoyo aéreo por radio si detectan un grupo y la zona está despejada de aliados.

## Apoyo de campo

Selecciona el apoyo y pulsa su destino. Los vehículos terrestres necesitan un camino abierto. Puedes cambiar el destino de uno ya desplegado sin volver a pagarlo. Las órdenes **Fijar**, **Patrulla** y **Abrir paso** requieren un Centauro activo.

| Apoyo | Coste base | Uso |
|---|---:|---|
| Humvee | 85 | Cubre el área con una ametralladora móvil |
| Ambulancia | 70 | Cura y estabiliza a la tropa cercana |
| Excavadora | 60 | Aparta vehículos si hay hueco y levanta sacos |
| Bomberos | 55 | Apagan fuegos y empujan a la horda |
| Transporte | 65 | Selecciona hasta cuatro soldados de suelo y señala el destino. El blindado los recoge junto al primero, espera hasta cinco segundos y desembarca al llegar |
| Artillado | 105 | Apoyo aéreo durante 18 segundos de combate al aire libre |
| Cisterna | 60 | Explota si la destruyen o se le acercan tres infectados |
| Alambre / Foco | 20 | Frena a los que cruzan o descubre acechadores en un radio de 13 m |
| Atalaya | 65 | Eleva la posición y el alcance de los soldados cercanos |
| Electrificar | 40 | Frena y daña mientras reciba electricidad |
| Incendiaria | 35 | Trampa que arde al acercarse la horda |
| Barrera móvil | 25 | Cierra un hueco. Repite para trasladarla |

Pulsa el **rayo** junto a Apoyo. Hay cinco unidades de potencia. Cada centinela, foco, hospital y valla eléctrica consume una. El alumbrado general cuesta otra. Se atienden primero torretas, después luces, hospital y vallas. El rojo indica que hay un circuito conectado sin corriente. Desconecta otro para liberarla. Si la red entera cae, repara el generador con **R**.

Los avisos rosas caducan. Pulsa uno para enviar ayuda y mantén la patrulla en la zona. Un autobús libera a 17 vecinos y permite rescatar a un mecánico que abarata los vehículos un 25 %. La escolta sanitaria ofrece curación y 45 suministros. La llamada del ejército envía una patrulla y el helicóptero accidentado deja dos cajas y 90 suministros. Hay también derrumbes, brechas, tormentas, apagones y cambios de frente. Una alerta de peligro permite centrar la cámara antes del impacto.

## Diez destinos

| Capítulo | Objetivo |
|---|---|
| 01 · Plaza de Cibeles | Ordena abrir el refugio y evacúa a cuatro civiles |
| 02 · Avenida Larga | Acompaña al último blindado durante la quinta oleada. Se detiene si pierde la escolta o el paso está bloqueado |
| 03 · Hospital Central | Atiende los dos triajes y vence al Celador. Flanquéalo cuando levante el escudo |
| 04 · Andén fantasma | Activa ambos cuadros y conserva la corriente hasta el final |
| 05 · Zona industrial | Cierra las tres válvulas. Evita las nubes que dejan los hinchados |
| 06 · Puerto | Defiende los dos embarcaderos. Sal del círculo del gancho del Estibador |
| 07 · Ventanas encendidas | Reúne a tres familias. Los focos revelan acechadores bajo la lluvia |
| 08 · Silencio de radio | Recupera la cinta en el archivo y activa la antena |
| 09 · Pista nueve | Enciende las balizas en orden y protege la pista |
| 10 · Cordón Cero | Esquiva los coches que arroja el Coronel, abátelo y reúne a tres soldados en la salida |

La guía táctica del libro incluye los retratos de los 23 tipos de enemigo. Usa perforantes contra blindados, vigila a los trepadores y protege a los aislados de los sabuesos. Interrumpe a un excavador sellando su túnel con **R**. Los pestilentes curan y aceleran a la horda. Los demoledores atacan defensas y los portadores liberan más infectados al caer.

## Expediente y equipo

Ganar otorga bronce y abre el siguiente capítulo. Para la plata completa también la condición secundaria y para el oro cumple las tres. Se conserva tu mejor medalla por capítulo, de una a tres estrellas. Repetir un bronce no acumula estrellas adicionales.

| Estrellas | Armamento disponible |
|---|---|
| 0 | Reglamentario, escopeta de corto alcance, fusil de precisión o silenciador |
| 1 | Perforante. Atraviesa blindajes y puede alcanzar a otro blanco |
| 2 | Incendiaria. Prende al blanco y reduce la munición disponible |
| 4 | Ametralladora pesada. Aumenta munición y cadencia, reduce velocidad de marcha |
| 6 | Lanzagranadas. Explosión de área con poca munición y baja cadencia |

Los rangos se alcanzan a los 50, 150 y 350 puntos de experiencia. Al primer ascenso elige una de las dos especialidades de cada rol en el cuartel. El médico, por ejemplo, puede acelerar reanimaciones o curar en proximidad. La experiencia cuenta también los rescates, las reparaciones y la labor de cada especialista.

En una victoria, un soldado abatido, caído o con menos de un cuarto de salud cede su plaza a un reservista durante la siguiente misión ganada. En **Extrema**, los muertos quedan fuera de forma permanente. Una derrota no consolida bajas ni gasta la reserva. Cada aviso resuelto aporta 30 suministros para la próxima misión al ganar, hasta 90. El descuento del mecánico se conserva en ese expediente.

El navegador guarda el progreso localmente. Mover el HTML o cambiar entre archivo y servidor puede abrir otro expediente. Si falta almacenamiento aparece un aviso y el progreso solo dura en esa página.

Para cambiar de equipo o de versión, ve a **Cuartel → Expediente → Descargar copia**. Recibirás un archivo JSON con el pelotón, el equipo, las medallas, las postales y los récords del modo actual. Elige el mismo modo en el destino y pulsa **Cargar copia**. Revisa cuántas misiones y medallas vas a recuperar y pulsa **Sustituir expediente**. Las partidas en curso quedan fuera de la copia.

**Empezar de cero** requiere otra confirmación. Borra solo el expediente seleccionado, incluidos sus récords y sus postales. Puedes descargar una copia antes de confirmar. La campaña normal y la extrema no intercambian copias.

En dos monumentos hay una grulla amarilla. Recuerda la señal de los vecinos de Cibeles. Cuando tengas las dos postales y hayas cruzado el viaducto, abre el cuartel para ver **La última postal**. Puedes completar la colección en partida libre. Los dos recuerdos y la victoria deben pertenecer al mismo expediente.

## Cuando se rompe la línea

- **Civiles.** Rodean obstáculos a paso constante. Si todas las salidas están cerradas esperan una apertura. Los que reciben una mordedura se convierten en corredores.
- **Heridos.** Abate primero al atacante que está encima. Una vez libre, el caído puede ser arrastrado y reanimado. Un compañero atrapado con una granada puede cubrir la retirada al morir rodeado. Acudir en su ayuda a tiempo evita esa explosión.
- **Defensas.** Una centinela vacía acepta cajas. Si la destruye un hazmat o un embestidor, quedan piezas y debes buscar otro emplazamiento. El tanque busca la vanguardia por pasos de su tamaño. Si sellas toda la avenida con obstáculos rígidos se detendrá.
- **Final.** Las partidas rápidas terminan con 80 segundos de extracción. En los capítulos comprueba el objetivo antes de agotar el reloj. El informe muestra el resultado, las condecoraciones y una repetición resumida. Reintentar devuelve al comienzo de la oleada y conserva el trazado, las bajas anteriores y el estado de misión. En Supervivencia se empieza de nuevo. Recargar la página interrumpe la partida en curso.
- **Repetición.** Pulsa el número de la oleada o arrastra el cursor para comparar el despliegue de las escuadras, las rutas de los atacantes y la salud del paso. El plano toma una muestra cada tres segundos y una al terminar. Un reintento conserva el historial de las oleadas superadas. En partidas largas se guardan las últimas 180 muestras en memoria.

## Recursos

El proyecto usa JavaScript, Three.js y Web Audio con todos los recursos locales. Consulta [modelos, ilustración y tipografía](CREDITS-MODELOS-3D.md), [viñetas y voces](assets/historia/CREDITOS.txt) y [sonidos](assets/audio/LICENCIAS-AUDIO.txt). El código editable está en `src/`, los recursos en `assets/` y las bibliotecas en `vendor/`.
