# Arquitectura · Hitstamina 3

Hitstamina (antes HitsterBrainz) es una PWA estática de React/Vite. El cambio de marca conserva los identificadores internos de persistencia y caché y el formato de copia. Tras renombrar el repositorio, la ruta de Pages cambia de `/hitsterfy/` a `/hitstamina/`; la PWA tiene un ámbito relativo a esa ruta y necesita instalarse desde la URL nueva. La persistencia local sigue asociada al mismo origen y conserva su clave. El navegador ejecuta toda la lógica
del juego y guarda los datos localmente; no hay servidor, cuenta ni base de datos
remota. El audio sigue en el servicio externo y los enlaces son metadatos,
nunca archivos musicales gestionados por Hitstamina.

## Punto de entrada y pantallas

```text
src/main.jsx
  App.jsx
    components/TimelineApp.jsx  ← navegación, sesión, estado de pantalla
      TimelineHome.jsx         ← selección del mazo y reanudar
      TimelineSetup.jsx        ← equipos, colores, niveles, objetivo
      TimelineGame.jsx         ← coordina fases y resultado
        game/Playback.jsx       ← enlaces externos, QR y portapapeles
        game/Scoreboard.jsx     ← equipo activo, marcador y color
        game/SongTimeline.jsx   ← cartas y selección de huecos
        game/WarmupRound.jsx    ← carta 0, revelación y confirmación
        game/ChallengePanel.jsx ← elección de desafío
        game/Knowledge.jsx      ← aciertos de identidad y año
        game/GameToolbar.jsx    ← acciones de fichas, opciones y diálogos
        game/timelineLabels.js  ← etiquetas accesibles de huecos
        game/roundOptions.js    ← selectores de presentación puros
      TimelineLibrary.jsx      ← gestionar mazos, enlaces, historial y copias
        DeckCreation.jsx       ← importar mazo / prompt de IA
        library/CatalogBrowser.jsx ← consulta, edición de enlace y paginación
        library/LibraryBackup.jsx  ← exportar, previsualizar y restaurar copias
        library/useCatalogFilters.js / catalogFilters.js ← estado local y selección pura
      RulesDialog.jsx          ← ayuda
      GameDialog.jsx / ConfirmDialog.jsx
      PwaStatus.jsx            ← offline y actualización
```

La interfaz actual no depende de la interfaz de preguntas 2.0. El código de
esa interfaz permanece disponible en la rama `v2`; sus módulos de datos y
pruebas compatibles se conservan en la rama principal para no romper migraciones.

## Separación de responsabilidades

| Capa | Archivos de referencia | Responsabilidad |
|---|---|---|
| Dominio | `timeline.js` | Reglas de partida puras: posición de carta, fichas, turno, final |
| Estado | `v3state.js` | Componer instantáneas válidas, exportar e importar copias, migrar 2.0 |
| Entrada de datos | `trackImport.js`, `stateShape.js` | Interpretar JSON/CSV/MusicBrainz y validar metadatos de pistas |
| Recuperación | `matchRecovery.js` | Validar una partida guardada y reconciliar cartas utilizadas |
| Edición de mazos | `libraryActions.js`, `searchText.js` | Acciones puras de edición y normalización de búsqueda |
| Persistencia | `v3storage.js` | Guardar y recuperar sesión, proteger de escrituras de otra ventana |
| React | `useV3State.js` | Adaptar persistencia al estado reactivo |
| Shell web | `hooks/useAppShell.js`, `browser.js` | Viewport, instalación PWA, foco al navegar |
| Catálogo y enlaces | `data/`, `youtube.js` | Metadatos de canciones, comprobar enlaces externos |
| Identidad | `teamNames.js`, `playerColors.js`, `festival.js` | Nombres, paleta, estética por mazo y época |
| PWA | `pwa.js`, `scripts/build-sw.mjs`, `scripts/sw-runtime.js` | Instalar, caché offline y actualización |

Los componentes bajo `components/game/` separan presentación y efectos locales de los cambios en el dominio: la reproducción externa recibe `onUse` para guardar antes de salir; la línea temporal recibe `onPlace` sin resolver reglas; el marcador lee los datos de partida. Sus clases CSS se mantienen. La carta 0 se renderiza en `WarmupRound`; el panel de desafíos y el de aciertos usan selectores puros en `roundOptions.js` para mostrar opciones, mientras `timeline.js` sigue validando y ejecutando cada acción. Los componentes de fase conservan el estado local de sus formularios, sin incorporarlo al estado persistente.

En la biblioteca, los filtros tienen su propio hook y sobreviven al plegar el catálogo; el cambio explícito de mazo los reinicia. `catalogPage` deriva la página visible de los datos sin mutarlos y `LibraryBackup` conserva la copia candidata hasta confirmar el guardado. La biblioteca coordina confirmaciones, acciones y mensajes, no la interpretación de la copia. `libraryActions.js` ejecuta cambios inmutables de mazos propios; conserva sin alterar el contrato de persistencia. El predicado `matchReferencesTrack` centraliza las referencias de una partida (canción actual, pila y cartas reservadas de cada equipo, incluida la carta 0). Tanto la confirmación de la UI como la acción de dominio consultan ese criterio al quitar canciones o cambiar un año; si la partida se ve afectada, la acción exige consentimiento explícito.

Al importar un fichero de canciones, `trackImport.js` normaliza cada fila y
devuelve una previsualización con errores por fila. La aceptación explícita
crea el mazo mediante la acción de estado. Al recuperar una sesión de
localStorage o una copia, `v3state.js` restaura primero el catálogo y su
historial; luego `matchRecovery.js` valida referencias, fases, equipos,
fichas y orden de cartas. Devuelve la partida y los identificadores usados
sin modificar el histórico recibido. La normalización compone el estado final
solo si la partida es válida. La restauración explícita de una copia verifica
además que no se hayan perdido datos; una copia incompatible no se aplica.

Flujo de una jugada: **evento de UI → acción del dominio → nueva instantánea
de estado → persistencia síncrona → React muestra el resultado**. Por ejemplo,
tocar un hueco elige una posición; la regla es independiente de React y decide
más adelante si la posición cronológica es válida. Guardar antes de abrir un
enlace evita que Android suspenda la PWA antes de conservar el turno.

## Pantalla pequeña primero

Las hojas CSS viven en `src/styles/` y el índice `src/styles/index.js` explicita la cascada. Los módulos de geometría de partida están en `styles/timeline/`. Consulta la [guía de estilos](styles.md) para entender las capas y cómo modificarlas con seguridad. El punto de montaje importa los estilos desde fundamentos hasta el acabado
Escenario nocturno en un orden deliberado. Las capas actuales conservan reglas
anteriores que se están consolidando de forma incremental, con regresión visual.
La altura visible se adapta al viewport con `visualViewport` (y el viewport de
layout donde corresponde). `visibleViewportHeight` es una función pura y no altera la geometría durante el zoom. `useVisibleViewportHeight` adapta ese valor a la variable CSS y retira sus listeners al desmontarse. `useInstallPrompt` encapsula el diálogo de instalación y `useScreenFocus` mueve el foco solo al cambiar de pantalla. Las vistas principales no necesitan desplazamiento
vertical de página. Las listas extensas, los diálogos y el eje cronológico
tienen su propio desplazamiento, conservando las acciones esenciales a la vista.

No usar tamaños rígidos como solución general: las pruebas cubren nombres
largos, cuatro tamaños de pantalla y texto ampliado, además de todas las fases.

## Verificación

- `python -u scripts/qa.py`: ejecutor común de QA local y CI. Con `--baseline` añade comparación visual y actualización PWA cuando procede.
- `npm test`: reglas y datos, incluyendo compatibilidad con el formato antiguo.
- `npm run build`: bundle y service worker reproducibles.
- Dependencias de QA versionadas: Playwright/Pillow en `requirements-qa.txt`, axe-core/jsQR en el lockfile npm (solo desarrollo).
- `scripts/smoke-browser.py`: interacción, persistencia, QR, flujo offline,
  accesibilidad y geometría (sin descargar música).
- `scripts/compare-visual.py`: comparar dos builds con capturas deterministas.
- `scripts/compare-state.mjs`: comparación diferencial de reglas, estados y copias con una referencia de fuente v3 de confianza.
- `scripts/check-pwa-upgrade.py`: actualiza dos builds en el mismo origen y verifica identidad PWA, historial y partida sin cambios.
- `master` es la rama principal y fuente activa (incluye la evolución de `v3`); `gh-pages` contiene solo la versión estática.

La documentación de las decisiones y comprobaciones de cada ronda está en
[refactor-2026-12-31.md](refactor-2026-12-31.md).
