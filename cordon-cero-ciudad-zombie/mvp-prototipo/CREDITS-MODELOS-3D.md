# Créditos y licencias de modelos 3D — CORDÓN CERO

La edición **Cartoon táctico** carga 14 modelos de la biblioteca original. Incluye Civilian, cinco objetos urbanos (AC, FirstAidKit, PropaneTank, Sign_Stop y TrafficLight) y ocho vehículos de Kenney. El archivo comprimido incluye estos 14 modelos. Los demás permanecen como referencias históricas en el proyecto fuente.

La escuadra, las 23 variantes de infectados, la torreta, las armas, el helicóptero, las fortificaciones, las cajas, el puerto y los detalles de la calle se construyen en los módulos de `src/view/`. Los vehículos se han personalizado con cristales, rótulos, accesorios y señales luminosas. El listado histórico de atribuciones se conserva a continuación.

## Campaña y escenarios

La carta de operaciones, diez páginas de cómic, la escena extra del álbum y dos postales se generaron con OpenAI ImageGen para esta campaña. Las voces se sintetizaron localmente en castellano y se procesaron con FFmpeg. Consulta los [créditos de la historia](assets/historia/CREDITOS.txt).

La fuente, el palacio, el monumento a Colón y el puerto son modelos originales construidos con geometría en `src/view/landmarks.js`. Las referencias urbanas son la [guía de Madrid](https://www.esmadrid.com/sites/default/files/guia_madrid.pdf#page=11) y la [guía del Port Vell de Barcelona](https://bid.barcelonaturisme.com/wv3/es/page/379/port-vell.html). Las calles, las distancias y la continuidad entre barrios pertenecen a la ficción. El juego incluye su propia interpretación visual de estos lugares.

El [Ayuntamiento de Madrid](https://www.madrid.es/portales/munimadrid/es/Inicio/Cultura-ocio-y-deporte/Cultura-y-ocio/Direcciones-y-telefonos/Palacio-de-Cibeles/?vgnextchannel=76f3efff228fe410VgnVCM2000000c205a0aRCRD&vgnextfmt=default&vgnextoid=535e5a0f8161c010VgnVCM1000000b205a0aRCRD) describe las torres pentagonales y el cimborrio octogonal. Las torres y cabinas del fondo del puerto toman como referencia la [historia del teleférico](https://www.telefericodebarcelona.com/es/historia-y-datos-tecnicos/) y el [trayecto sobre la dársena](https://www.telefericodebarcelona.com/es/trayecto-teleferico-de-barcelona/).

## Ilustración y rotulación

La portada `assets/art/sector04.webp` se generó con OpenAI ImageGen para este proyecto a partir de la opción B elegida en la comparación de estilos. Los retratos de `assets/art/retratos.webp` se renderizan directamente desde los modelos del juego.

La tipografía [Bangers](https://github.com/googlefonts/bangers) se distribuye con su [licencia OFL](assets/art/Bangers-OFL.txt). Three.js se acompaña de su [aviso MIT](vendor/THREE-LICENSE.txt).

## 1. Zombi animado — CC BY 4.0 (atribución obligatoria)

- **Archivo:** `vendor/models/Zombie.glb`
- **Título original:** *Zombie Walk Test*
- **Autor:** **OSCAR CREATIVO** — <https://sketchfab.com/oscar_creativo>
- **Fuente:** <https://sketchfab.com/3d-models/zombie-walk-test-165fd9342c364216bfdd8c2f1102223c>
- **Licencia:** **Creative Commons Attribution 4.0 International (CC BY 4.0)** — <https://creativecommons.org/licenses/by/4.0/>
- Modelo del prototipo anterior, conservado en el árbol de trabajo. La horda actual utiliza geometría original.

## 2. Soldado Vanguard — MIT License

- **Archivo:** `vendor/models/Soldier.glb`
- **Autor:** Three.js contributors / Mixamo (incluido en los ejemplos oficiales de Three.js)
- **Fuente:** <https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf>
- **Licencia:** **MIT License** — <https://github.com/mrdoob/three.js/blob/dev/LICENSE>
- Modelo del prototipo anterior. La escuadra actual se genera en `squad.js`.

## 3. Personajes, armamento y props urbanos — CC0 1.0 (Dominio Público)

- **Autor:** **Quaternius** — <https://quaternius.com/>
- **Licencia:** **CC0 1.0 Universal (Public Domain Dedication)** — <https://creativecommons.org/publicdomain/zero/1.0/>
- **Archivos incluidos:**
  - Personajes: `Swat.glb`, `SoldierF.glb`, `Hazmat.glb`, `Runner.glb`, `Worker.glb`, `Civilian.glb` (rigs de 49–51 huesos animados proceduralmente en runtime, orientación `+Z` → `+X`, ajuste de rugosidad PBR para reducir brillo plástico).
  - Armamento: `Rifle.glb` (`Shotgun_1`, cañón en `+X`, escala `0.95 m`).
  - Props urbanos y blindado: `Streetlight_Double.glb`, `TrafficLight.glb`, `Sign_Stop.glb`, `PropaneTank.glb`, `FirstAidKit.glb`, `AC.glb`, `Tank.glb`.

## 4. Vehículos urbanos (Car Kit) — CC0 1.0 (Dominio Público)

- **Autor:** **Kenney** — <https://kenney.nl/assets/car-kit>
- **Licencia:** **CC0 1.0 Universal (Public Domain Dedication)** — <https://creativecommons.org/publicdomain/zero/1.0/>
- **Archivos incluidos:**
  - `police.glb`, `taxi.glb`, `suv.glb`, `van.glb`, `sedan.glb`, `truck.glb`, `ambulance.glb`, `delivery.glb`, `firetruck.glb` (orientación frontal corregida de `+Z` a `-Z`, escalados a dimensiones urbanas reales de `4.25 m`–`6.45 m`, ajuste de `roughness: 0.48 / metalness: 0.24` para reflejos de lluvia y farolas).

## 5. Motor 3D y addons — MIT License

- **Librería:** Three.js (`vendor/three.module.js`, `vendor/three.core.js`) y addons (`vendor/addons/GLTFLoader.js`, `SkeletonUtils.js`, `BufferGeometryUtils.js`).
- **Licencia:** **MIT License** — <https://github.com/mrdoob/three.js/blob/dev/LICENSE>

---

*Nota:* si distribuyes una versión modificada de **CORDÓN CERO**, conserva la atribución a **OSCAR CREATIVO (CC BY 4.0)** y el enlace a la licencia anterior.
