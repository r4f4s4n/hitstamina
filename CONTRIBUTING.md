# Mantener Hitstamina como aplicación smartphone

Esta guía explica cómo hacer un cambio pequeño y comprobable en la rama principal
`master`, no una segunda arquitectura. El README describe instalación y juego;
[arquitectura](docs/architecture.md) y [estilos](docs/styles.md) explican
las responsabilidades y su orden.

## 1. Preparar un entorno reproducible

- Node.js 22 o superior (CI utiliza 24), Python 3.12 para QA y Git.
- Clona la rama `master` y crea una rama de trabajo a partir de ella. No uses
  `gh-pages` como código fuente ni las ramas históricas para cambios de Hitstamina.
- Ejecuta `npm ci` (usa el lockfile), `npm run dev` y abre la URL que imprime
  Vite. Pon DevTools en modo dispositivo, 390 × 844. Reduce después a
  320 × 640 y prueba también 412 × 846.
- El modo dev sirve para iterar. Para probar de verdad el service worker, el
  manifiesto y la carga sin conexión, usa el build de producción
  (`npm run build`, `npm run preview`) o los scripts QA de abajo.
- No introduzcas credenciales ni datos de tu cuenta de streaming. Los enlaces
  externos son metadatos: el juego no necesita solicitar ni almacenar audio.

## 2. Un cambio de ejemplo: la colocación cronológica

Si se modifica la resolución de un turno, no empieces por el botón.
El flujo real de una colocación permite entender las capas:

| Paso | Archivo | Qué comprobar |
|---|---|---|
| Tocar un hueco | `components/game/SongTimeline.jsx` | Envía una posición, no decide si es correcta |
| Coordinar fase | `components/TimelineGame.jsx` | Delega a `update` y llama la acción de dominio |
| Validar | `timeline.js` | `lockSlot` y `validSlot`: límites e igualdad de año |
| Persistir | `useV3State.js` → `v3storage.js` | Se guarda antes de completar el evento; protege conflictos de ventanas |
| Renderizar | Componentes de cada fase | Solo muestran el estado resultante, con nombre/color del equipo |

El test de una regla vive junto a las otras reglas en `tests/timeline.test.js`,
sin DOM ni red. Cubre los extremos, un hueco interior, años iguales y una
posición inválida. El navegador verifica que tocar el control provoca la
transición real, que los botones caben y que la partida sobrevive a recargar.
Para no repetir lógica de validación entre composición y UI, añade una función
pura con entradas/salida claras; pasa su resultado a la interfaz.

## 3. Un cambio visual: adaptar las cartas y el viewport

- Aprueba primero el objetivo visual: jerarquía, legibilidad, tamaño táctil.
  No cambies a la vez paleta, geometría y reglas del juego.
- Busca la regla existente en `src/styles/index.js` y sigue el orden que
  describe [la guía de estilos](docs/styles.md). Los tokens del escenario
  (`--stage-*`) y los del equipo (`--player-*`) representan cosas distintas.
- Usa flex/grid, `min-height: 0` en los hijos de los contenedores flex cuando
  deban encogerse y desplazamiento interno explícito. `useVisibleViewportHeight`
  mide el área útil sin depender solo de un `100vh` fijo. No sacrifiques
  accesibilidad para ocultar un desbordamiento.
- Los controles de acción deben seguir alcanzables sin scroll de página:
  portada, equipos, carta 0, todas las fases de turno. Una lista extensa,
  la biblioteca, los diálogos y una línea temporal larga pueden desplazarse
  dentro de su región. Conserva foco visible, etiquetas accesibles y objetivos
  táctiles; no dependas exclusivamente del color para indicar el estado.
- Prueba nombres largos, 2 y 10 equipos, cartas con títulos largos, todos
  los colores, texto ampliado y cambios de barras del sistema.

## 4. Puerta de calidad

Después de instalar Playwright/Pillow (ver README), ejecuta:

```sh
python -u scripts/qa.py
```

Con un build anterior de referencia, añade `--baseline ruta-a-la-referencia`.
El ejecutor hace lo siguiente, en orden y deteniéndose en el primer fallo:

| Comprobación | Qué demuestra |
|---|---|
| `npm run check` | Pruebas unitarias y compilación reproducible |
| Chromium + axe y jsQR | Recorrido real, localStorage, QR, navegación, edición, copia, offline y accesibilidad |
| Comparación de capturas con baseline | Equivalencia de 96 pantallas en 6 escenarios, en móvil y escritorio |
| Actualización PWA si cambia el SW | Identidad, partida e historial conservados byte a byte |

El runner reutiliza el intérprete Python que lo ejecuta y las dependencias npm
del proyecto. En CI se ejecuta también la primera parte, sin una referencia visual
externa. El baseline es una carpeta estática, no el código fuente.
Nunca relajes la tolerancia de una prueba o desactives axe para aceptar un fallo:
si falla una comparación, revisa las capturas en `visual-diffs/`; corrige el
cambio o documenta y aprueba una diferencia intencionada.

## 5. Revisión antes de publicar

- [ ] Un solo propósito por commit, código legible y sin dependencias sobrantes.
- [ ] Las reglas y el formato de las copias son compatibles.
- [ ] El historial no se borra al actualizar, al cambiar de mazo o al jugar otra partida.
- [ ] No cambian enlaces de música, identificadores, nombre de mazo ni colores salvo petición expresa.
- [ ] Los botones y los huecos de la línea temporal siguen visibles y usables en móvil.
- [ ] Pruebas locales y CI correctas; si el build cambia, comparar desde el anterior.
- [ ] Actualiza documentación si cambian responsabilidades o contratos.

GitHub Pages publica solo los ficheros estáticos compilados de `gh-pages`.
La rama `master` conserva la fuente; `v3` es la referencia histórica integrada. Cuando un cambio solo afecta documentación
o pruebas y la compilación es idéntica, no hay que volver a desplegar.
Cualquier cambio que llegue a producción debe poder reconstruirse a partir
de su commit y del lockfile. No publiques una compilación parcial ni una
que no haya superado las comprobaciones.

## Límites deliberados

Los usuarios conservan sus datos por dispositivo; no hay sincronización,
cuenta ni base de datos. No se puede controlar qué cliente de reproducción
abre Android ni ocultar la pantalla de un reproductor externo. El enlace/QR
es una frontera explícita. El navegador de QA simula los dispositivos y
comprueba geometría y comportamiento; no sustituye una comprobación en
un teléfono real ni garantiza el audio de servicios externos.

## Regresión diferencial de reglas

Si el cambio pretende conservar las reglas, también puedes comparar el código
de dominio actual con un checkout anterior compatible de confianza:

```sh
node scripts/compare-state.mjs ../hitstamina-source-reference
```

El directorio debe contener `src/` y `package.json` de la referencia. Solo usa
código conocido de tu propio repositorio: Node importará los módulos de esa
versión para ejecutarlos. Se simulan partidas de los tres mazos en cuatro
configuraciones con semillas fijas. Cada acción compara el estado resultante,
la instantánea persistida y su recuperación, y periódicamente restaura copias
entre versiones. No depende del navegador ni de un servicio externo; es una
comprobación adicional para refactorizaciones, no para cambios intencionados de
reglas o catálogo.

## Comprobar un cambio de ruta de GitHub Pages

Cuando se migra una URL de proyecto conservando el origen, el manifiesto y el
service worker tienen un ámbito nuevo. La sesión local debe poder recuperarse
con la misma clave histórica. Para verificar específicamente la migración de
`/hitsterfy/` a `/hitstamina/` con una referencia anterior:

```sh
python scripts/check-pwa-relocation.py ../hitstamina-baseline dist
```

Esta prueba no instala una PWA en Android: comprueba que las partidas y el
historial se conservan al entrar en la nueva ruta desde el mismo perfil.
