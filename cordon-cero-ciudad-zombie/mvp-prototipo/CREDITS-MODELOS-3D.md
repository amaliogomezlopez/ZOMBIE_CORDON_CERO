# Créditos y licencias de modelos 3D — CORDÓN CERO

La edición **Cartoon táctico** carga 14 modelos de la biblioteca original. Usa Civilian, los cinco objetos urbanos AC, FirstAidKit, PropaneTank, Sign_Stop y TrafficLight, y ocho vehículos de Kenney. El archivo comprimido incluye estos 14 modelos. Los demás permanecen como referencias históricas en el proyecto fuente.

La escuadra, las siete variantes de infectados, la torreta, las armas, el helicóptero, las fortificaciones, las cajas, el puerto y los detalles de la calle se construyen en los módulos de `src/view/`. Los vehículos se han personalizado con cristales, rótulos, accesorios y señales luminosas. El listado histórico de atribuciones se conserva a continuación.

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
