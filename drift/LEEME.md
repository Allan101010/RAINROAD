# Drift Legends – Mobile

Juego 3D de drift y carreras para Android. Está hecho con tecnología web (Three.js, sin paso de
compilación) y se empaqueta como app de Android con Capacitor.

## Jugar y probar

- **En el navegador:** sirve la carpeta `drift/` con cualquier servidor estático y abre `index.html`
  (por ejemplo `npx serve drift`). Teclado: WASD o flechas, Espacio freno de mano, E/Q cambios,
  C cámara, R reubicar, L luces, Esc pausa. También funciona con control.
- **En Android:** cada cambio en `drift/` ejecuta el flujo *Drift Legends - pruebas y APK* de GitHub
  Actions; el APK instalable y el AAB (sin firmar) quedan en los artefactos del flujo.
- **Pruebas:** `cd drift && npm test` (física, pistas, colisiones, IA, puntuación, economía y textos).

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `js/physics/` | Física del auto: llantas con círculo de fricción, transferencia de peso, motor, turbo, caja, diferencial, aerodinámica. |
| `js/data/` | Autos (marcas ficticias), piezas y mejoras, pistas, tienda. |
| `js/game/` | Trazado de pistas y colisiones, mundo 3D, clima y hora, efectos, cámara, IA, puntuación, sesión de juego, modelos de autos. |
| `js/ui/` | Menús, HUD, controles táctiles (flechas, volante, giroscopio; configurables), íconos. |
| `js/core/` | Guardado con copia de seguridad, economía, misiones, logros, textos traducibles. |
| `js/audio/` | Sonido procedural: motor por auto, turbo, llantas, choques, lluvia, música. |
| `js/lang/` | Textos (español). Para traducir, copia `es.js` con las mismas claves. |
| `android/` | Configuración y script del empaquetado Android. |

## Etapas

1. ✅ Proyecto, menú, entorno 3D y auto manejable.
2. ✅ Física de drift, puntuación y monedas.
3. ✅ Garaje, concesionario, personalización y mejoras.
4. ✅ 9 pistas, clima (lluvia, niebla, asfalto mojado) y ciclo día/noche.
5. ✅ Progresión, misiones, logros, modos de juego, campeonato, eventos.
6. ⏳ Multijugador en línea real (servidor con salas, amigos, emparejamiento, clasificación mundial y guardado en la nube). La pantalla En línea lo indica; no se simulan jugadores.
7. ⏳ Optimización en teléfonos reales y publicación (firma del AAB para Google Play).

Todas las marcas, modelos y logotipos del juego son ficticios.
