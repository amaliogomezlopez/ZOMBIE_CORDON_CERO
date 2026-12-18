# Cordón Cero · Sector 04

Simulador táctico 3D de defensa urbana ante apocalipsis zombi desarrollado con Three.js (WebGL 2) y sombreado de cómic.

## Estructura

```text
.
├── cordon-cero-ciudad-zombie/
│   ├── docs/                      # GDD, análisis, prompt maestro y pruebas del Sector 04
│   ├── mvp-prototipo/             # Código fuente editable, assets, scripts QA y Three.js local
│   ├── Cordon-Cero-Jugar.html     # Edición portátil de un solo archivo
│   ├── Cordon-Cero-Comparador.html
│   ├── Cordon-Cero-Combate.mp4
│   └── Cordon-Cero-Sector04.zip
├── package.json                   # Dependencias de QA (puppeteer-core, three) y scripts npm
└── package-lock.json
```

## Arrancar el juego

- **Edición portátil:** abre `cordon-cero-ciudad-zombie/Cordon-Cero-Jugar.html` en un navegador moderno con WebGL 2.
- **Servidor local:** ejecuta `npm start` o abre [INICIAR-MVP.bat](./cordon-cero-ciudad-zombie/mvp-prototipo/INICIAR-MVP.bat) y entra en `http://127.0.0.1:8765/`.

Más detalles en [README-MVP.md](./cordon-cero-ciudad-zombie/mvp-prototipo/README-MVP.md).

## Pruebas automatizadas

```powershell
npm run verify:combat
npm run verify:ui
npm run verify:audio
```
