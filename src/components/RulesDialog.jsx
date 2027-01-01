import GameDialog from './GameDialog.jsx';

export default function RulesDialog({ dialogRef }) {
  return (
    <GameDialog dialogRef={dialogRef} title="Cómo se juega">
      <div className="rules-content">
        <p>Construid una línea temporal de canciones. Gana el primer equipo que consiga las cartas del objetivo (normalmente 10).</p>
        <section>
          <h3>1 · Preparar la partida</h3>
          <p>Elegid un mazo, los equipos, sus colores y niveles. Cada equipo recibe una carta inicial. En Original con quesitos se juega primero la carta 0: escuchadla sin conocer el título ni el artista y reveladla cuando tengáis una respuesta. La carta se queda en la línea tanto si acertáis como si no; acertar ambos datos da un quesito extra. Después comienza el equipo con la carta más antigua.</p>
        </section>
        <section>
          <h3>2 · Escuchar y colocar</h3>
          <p>El micrófono abre el karaoke a ciegas. El QR pequeño con nota musical permite cantar desde otro móvil. Usa las flechas para cambiar de frase o pulsa ▶ al iniciar el audio si hay letra con tiempos. La canción se consulta en LRCLIB usando título y artista. Algunas letras pueden faltar o dar pistas.</p>
          <p>En cada turno, abrid la canción en YouTube Music o escanead el QR con otro dispositivo. Que el equipo que adivina no vea los datos de reproducción. Tocad el hueco correspondiente en vuestra línea: antes, entre o después de las cartas conocidas. No hace falta saber el año exacto en Original. Las canciones del mismo año pueden ir en cualquiera de los huecos válidos.</p>
        </section>
        <section>
          <h3>3 · Reto y revelación</h3>
          <p>Antes de revelar, otro equipo puede gastar un quesito para elegir un hueco distinto en la línea del equipo en turno. Cada equipo puede retar una vez y cada hueco admite un reto. Si el equipo en turno acierta según su nivel, conserva la carta; si falla, la consigue el primer equipo que acierte el reto. Si nadie acierta, se descarta. Revelad el año, título y artista, indicad los aciertos y comprobad el resultado. Después pasa el turno.</p>
        </section>
        <section>
          <h3>4 · Quesitos</h3>
          <ul>
            <li>Original: 1 al empezar, +1 si aciertas artista y título en la carta 0 o durante tu turno, incluso si fallas la posición. Máximo 5.</li>
            <li>Durante tu turno: 1 quesito para saltar la canción y escuchar otra. Antes de colocar, cualquier equipo con 3 quesitos puede canjearlos por una carta desde Opciones.</li>
            <li>Fuera de tu turno: 1 quesito para retar. Si falla la reproducción, «Pista no disponible» sustituye la canción sin penalización.</li>
          </ul>
        </section>
        <section>
          <h3>5 · Niveles y modalidades</h3>
          <dl>
            <dt>Original</dt><dd>Basta con acertar la posición cronológica. Los quesitos son opcionales.</dd>
            <dt>Pro</dt><dd>Posición, artista y título correctos. Empieza con 5 quesitos y no gana más.</dd>
            <dt>Experto</dt><dd>También debe acertar el año exacto. Empieza con 3 quesitos y no gana más.</dd>
            <dt>Cooperativo</dt><dd>Un equipo, 5 quesitos compartidos. Cada fallo de posición cuesta un quesito; ganáis si completáis el objetivo antes de agotarlos.</dd>
          </dl>
        </section>
        <section>
          <h3>6 · Corregir partida</h3>
          <p>En Opciones podéis reasignar una carta resuelta o canjeada, dejarla sin adjudicar y ajustar los quesitos por separado. Deshacer último turno devuelve los quesitos y permite repetir la colocación y los retos con la misma canción. El historial de escucha se mantiene.</p>
        </section>
        <section>
          <h3>7 · Entre partidas</h3>
          <p>En Histórico puedes editar resultados anteriores, organizar la revancha y consultar estadísticas. Añade integrantes al configurar los equipos, al terminar o más tarde. Cada integrante del equipo ganador recibe una victoria. El ranking solo cuenta partidas competitivas con ganador.</p>
          <p>En Histórico puedes compartir una partida, varias o todas por QR, enlace o archivo. Incluyen nombres y resultados. Al importar, revisa las partidas y elige si quieres marcar sus canciones como escuchadas.</p>
          <p>Para evitar repeticiones sin enviar nombres ni resultados, elige «Compartir solo canciones» al terminar o «Compartir todas las canciones usadas» en Mis mazos.</p>
          <p>Las canciones utilizadas no vuelven a salir en ningún mazo del dispositivo hasta que reiniciéis el historial global desde Mis mazos. La partida se guarda automáticamente en este dispositivo.</p>
        </section>
      </div>
    </GameDialog>
  );
}
