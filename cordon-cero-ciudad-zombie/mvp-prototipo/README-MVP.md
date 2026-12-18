# Cordón Cero · Sector 04

Defiende el puente durante cinco oleadas y cubre la evacuación hasta que llegue Águila-1. El escenario es tridimensional y tiene contornos de cómic. Puedes dar órdenes desde arriba, recorrer la calle con la cámara libre y disparar desde la perspectiva de cada soldado.

## Arranque local

Si tienes **Cordon-Cero-Jugar.html**, basta con abrirlo en un navegador moderno con WebGL 2 y aceleración gráfica. Esta edición incluye todos los recursos necesarios para jugar sin conexión. Puedes moverla sola a otra carpeta. La portada aparece mientras se prepara el distrito. El botón **Desplegar** activa el sonido.

El proyecto editable y el ZIP cuentan también con un servidor local.

En Windows, extrae el ZIP completo si usas la edición portátil y haz doble clic en **INICIAR-MVP.bat**. Mantén abierta la consola mientras juegas. Usa Node.js o, si no está disponible, Python 3.

También puedes abrir una terminal en esta carpeta y ejecutar `node scripts/serve.mjs 8765`. Abre [el juego local](http://127.0.0.1:8765/). Para elegir otro puerto, sustituye 8765 en el comando y en la dirección. El iniciador de Windows con Node busca un puerto libre automáticamente si el habitual está ocupado.

El navegador necesita WebGL 2 y aceleración gráfica. El servidor solo escucha en tu equipo. Todos los sonidos, tipos de letra, modelos y módulos se cargan localmente, sin CDN ni instalación de paquetes para jugar. Abre el enlace HTTP para que funcionen los módulos ES. **Desplegar** activa el audio.

## Controles

| Acción | Control |
|---|---|
| Desplazar, girar e inclinar la cámara | WASD, arrastre central, Q/E o arrastre derecho |
| Zoom y altura | Rueda, RePág y AvPág |
| Seleccionar una unidad, varias o el pelotón | Clic en el mapa o en una tarjeta, Mayús + clic, C |
| Dar una orden contextual | Botón derecho en el suelo, una torreta, un herido, el generador o el metro |
| Pausa táctica y velocidades | Espacio para pausar y reanudar, 1–4 para 0,25×, 1×, 2× y 3× |
| Mostrar el ruido y los sectores de tiro | Tab |
| Levantar una barricada | B y arrastrar |
| Desplegar una torreta o lanzar una bengala | T o F y clic |
| Soldar o reparar | R y clic |
| Pedir munición | Mayús + S |
| Reclutar un fusilero o un francotirador | J o K y clic |
| Granada y napalm | X o G y clic |
| Autonomía y mantener posición | Z y H |
| Entrar o salir de primera persona | V, el ojo de una tarjeta o doble clic |
| Disparar, bloquear el ratón, cambiar de soldado | Clic izquierdo, L, Q/E |
| Consultar los retratos y las tácticas | Guía |

La escuadra inicial tiene diez especialistas en la calle y dos francotiradores en altura. Al ocultar la pestaña se activa la pausa. Vuelve con Espacio. Al perder puedes reintentar la oleada o comenzar otra partida.

## Diseño y rendimiento

- Siete tipos de infectados comparten poses horneadas y dos niveles de detalle. La GPU anima cada instancia. La vista interpola los pasos entre los cálculos de la simulación a 20 Hz.
- El distrito combina texturas procedurales, geometría agrupada, señales iluminadas, reflejos, sombras estáticas y sombras de contacto. Las luces de disparos y explosiones se reutilizan.
- El posprocesado usa el búfer de profundidad para dibujar contornos. El renderizado interno tiene un presupuesto aproximado de 2,35 millones de píxeles. En equipos que acumulan fotogramas lentos, desactiva el multisampling y reduce progresivamente la escala hasta el 70 % del presupuesto. La interfaz mantiene la resolución de la ventana.
- Los destellos, llamas, humo, chispas y salpicaduras comparten una hoja de 16 dibujos. La mezcla de 58 muestras tiene un límite de 26 voces de efectos simultáneas más los ambientes continuos. El sonido de lanzallamas acompaña al napalm. El arsenal conserva las acciones del juego original.
- Los créditos están en [modelos y arte](CREDITS-MODELOS-3D.md) y [sonidos](assets/audio/LICENCIAS-AUDIO.txt).

## Comprobaciones del proyecto

Los guiones de prueba usan `puppeteer-core` desde la carpeta superior del proyecto y Google Chrome. Puedes definir `CHROME_PATH` si usas otra ruta. Los resultados se guardan en `verify/`. La compilación portátil solo necesita el servidor.

| Comando | Comprobación |
|---|---|
| `node scripts/verify.mjs sector04` | Capturas de cámaras, modelos, carga y escena fija con 320 infectados |
| `node scripts/combat.mjs verificacion-final 1200` | Combate con 220 infectados iniciales, refuerzos, HUD y audio a dos resoluciones |
| `node scripts/combat.mjs cpu-reducida 480 4` | Mismo combate con ralentización de CPU de factor 4 en Chrome |
| `node scripts/startup.mjs` | Tiempos de respuesta al desplegar y primeros 220 fotogramas |
| `node scripts/interface.mjs` | Seis tamaños de ventana, guía, controles, visor, informe y reintento |
| `node scripts/verify-audio.mjs` | Decodificación, panorámica, prioridad de voces, ambientes y pausa |
| `node scripts/portraits.mjs` | Regenera los 14 retratos de los modelos |
| `node scripts/reel.mjs` | Graba una secuencia preparada de 19 segundos con la mezcla del juego |
| `node scripts/portable.mjs` | Genera el HTML autónomo con los módulos, gráficos, sonido y licencias |
| `node scripts/check-portable.mjs` | Comprueba la partida sin servidor y con la conexión desactivada |
| `node scripts/compare.mjs` | Genera el comparador a partir de las capturas del proyecto y la muestra estéreo |
| `node scripts/check-comparison.mjs` | Comprueba las 20 imágenes y 9 clips del comparador |
| `node scripts/check-package.mjs ruta` | Prueba el ZIP ya extraído, diez reintentos y el cambio de resolución |
