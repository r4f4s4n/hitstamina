# Estilos de Hitstamina: guía de mantenimiento

Los estilos se agrupan en `src/styles/`. El punto de montaje importa `src/styles/index.js`, único índice explícito: el orden es parte del comportamiento. Esta aplicación evolucionó
por varias identidades visuales; algunas declaraciones de las primeras capas
siguen proporcionando geometría o valores de respaldo. No invertir capas ni
introducir `@layer` sin comprobar la cascada completa.

## Orden de las hojas

| Orden | Archivo | Responsabilidad actual |
|---|---|---|
| 1 | `base.css` | Reset, tipografía, elementos comunes, variables base |
| 2 | `shared-layout.css` | Cabecera, paneles, catálogo, diálogos y estados PWA |
| 3 | `timeline-base.css` | Estructura de equipos, controles, cartas y línea temporal |
| 4 | `timeline/*.css` | Geometría de pantallas y fases, en el orden detallado abajo |
| 5 | `festival.css` | Identidad, entradas y detalles gráficos |
| 6 | `stages.css` | Variantes de mazos y estampados de época |
| 7 | `actions.css` | Jerarquía de controles e interacción |
| 8 | `night.css` | Paleta vigente Escenario nocturno, superficies, contraste y focos |

### Módulos de geometría de partida

El antiguo `timeline-theme.css` se dividió manteniendo exactamente el orden
histórico de sus bloques:

1. `timeline/theme-fallback.css`: base compartida y valores visuales de respaldo.
2. `timeline/team-identity.css`: paleta de equipos, editor, colores heredados.
3. `timeline/game-compact.css`: composición del juego y tamaños compactos.
4. `timeline/wizard.css`: portada y configuración de equipos, excepciones de altura.
5. `timeline/deck-builder.css`: formulario de creación/importación.
6. `timeline/warmup.css`: carta inicial y su revelación.
7. `timeline/game-viewport.css`: ajustes finales de altura visible, scroll interno y encabezado.
8. `timeline/song-card.css`: cara de la carta conocida, jerarquía tipográfica y espaciado.

`game-compact.css` precede a `game-viewport.css` porque la segunda establece
ajustes de altura posteriores; no es una invitación a añadir una capa más.
Para reducir reglas redundantes, analizar las condiciones media y la
especificidad antes de mover declaraciones entre módulos.

La última hoja define el acabado visual aprobado. El atributo `data-stage`
distingue festival, Legacy, Hits, Generación 66 y mazos propios; las variables
`--stage-*` representan el escenario y las variables `--player-*` la identidad
del equipo. No utilizar el color de un mazo como sustituto del color de equipo.

## Adaptación a smartphone

- La aplicación obtiene `--game-viewport-height` con `useVisibleViewportHeight`.
  La altura adaptable debe respetar las barras del sistema y la orientación.
- Usar las secciones flex/grid con mínimos de contenido controlados; cuando haga
  falta, dar scroll interno a listas, diálogos y línea temporal. No esconder
  botones con `overflow: hidden` para resolver un desbordamiento.
- Probar tamaños pequeños y nombres largos, texto ampliado y todos los turnos.
  Mantener los objetivos táctiles y un foco de teclado visible.
- Separar decoración/paleta de geometría siempre que se pueda demostrar que
  cambia únicamente la ubicación del código. No añadir una capa nueva para
  tapar una declaración anterior si se puede comprender y modificar la original.

## Cambios sin alterar la interfaz

1. Crear un build de referencia (rama publicada `gh-pages`).
2. Mantener el orden de reglas, selectores, condiciones y valores; especial
   atención a propiedades personalizadas CSS, cuyos espacios también se
   conservan por el minificador.
3. Ejecutar `npm run check`, `scripts/smoke-browser.py` y la comparación
   `scripts/compare-visual.py` descrita en el README. Las pantallas incluyen
   mazos, equipos, carta 0, todas las fases, catálogo, editor y previsualización
   de backup.
4. Si el build coincide byte a byte, no hace falta volver a publicar. Si cambia,
   comprobar además `scripts/check-pwa-upgrade.py` y esperar la CI antes de publicar.

### Retirar reglas anteriores

Antes de eliminar estilos, comprobar todos los lugares que construyen clases
dinámicamente (fases, escenarios, mazos). Un selector con una clase retirada
como requisito positivo ya no se aplica; en una lista de selectores, conservar
los demás. Dentro de `:is()`, `:not()` o `:has()`, una rama que parezca
innecesaria aún puede determinar la especificidad del selector. No eliminarla
sin comprobar también esa especificidad. Para declaraciones idénticas,
comparar selector, cadena de condiciones, propiedad, valor y prioridad;
conservar la última en la cascada.

## Marca Hitstamina

La silueta H integra el altavoz, luces RGB y el estornudo. Las letras son
contornos vectoriales de la propuesta aprobada, sin depender de fuentes
externas. El mismo símbolo se compone en el wordmark y los iconos.

```sh
node scripts/build-brand-vectors.mjs
python scripts/render-brand-icons.py
```

El icono adaptable conserva el símbolo dentro del área circular segura de
Android; el icono normal aprovecha más superficie de la cuadrícula. La
cabecera limita alto y ancho del wordmark, preservando los controles táctiles
y la altura útil del juego.
