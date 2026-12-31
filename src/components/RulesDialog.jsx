import GameDialog from './GameDialog.jsx';

export default function RulesDialog({ dialogRef }) {
  return (
    <GameDialog dialogRef={dialogRef} title="Cómo se juega">
      <div className="rules-content">
        <p>Construid una línea temporal de canciones. Gana el primer equipo que consiga las cartas del objetivo (normalmente 10).</p>
        <section>
          <h3>1 · Preparar la partida</h3>
          <p>Elegid un mazo, los equipos, sus colores y niveles. Cada equipo recibe una carta inicial. En Original con fichas se juega primero la carta 0: escuchadla sin conocer el título ni el artista y reveladla cuando tengáis una respuesta. La carta se queda en la línea tanto si acertáis como si no; acertar ambos datos da una ficha extra. Después comienza el equipo con la carta más antigua.</p>
        </section>
        <section>
          <h3>2 · Escuchar y colocar</h3>
          <p>En cada turno, abrid la canción en YouTube Music o escanead el QR con otro dispositivo. Que el equipo que adivina no vea los datos de reproducción. Tocad el hueco correspondiente en vuestra línea: antes, entre o después de las cartas conocidas. No hace falta saber el año exacto en Original. Las canciones del mismo año pueden ir en cualquiera de los huecos válidos.</p>
        </section>
        <section>
          <h3>3 · Desafiar y revelar</h3>
          <p>Antes de revelar, otro equipo puede gastar una ficha para elegir un hueco distinto en la línea del equipo en turno. Cada equipo puede desafiar una vez y cada hueco admite un desafío. Si el equipo en turno acierta según su nivel, conserva la carta; si falla, la consigue el primer desafío válido. Si nadie acierta, se descarta. Revelad el año, título y artista, indicad los aciertos y comprobad el resultado. Después pasa el turno.</p>
        </section>
        <section>
          <h3>4 · Fichas</h3>
          <ul>
            <li>Original: 1 al empezar, +1 si aciertas artista y título en la carta 0 o durante tu turno, incluso si fallas la posición. Máximo 5.</li>
            <li>Durante tu turno: 1 ficha para saltar la canción y escuchar otra. Antes de colocar, cualquier equipo con 3 fichas puede canjearlas por una carta desde Opciones.</li>
            <li>Fuera de tu turno: 1 ficha para desafiar. Si falla la reproducción, «Pista no disponible» sustituye la canción sin penalización.</li>
          </ul>
        </section>
        <section>
          <h3>5 · Niveles y modalidades</h3>
          <dl>
            <dt>Original</dt><dd>Basta con acertar la posición cronológica. Las fichas son opcionales.</dd>
            <dt>Pro</dt><dd>Posición, artista y título correctos. Empieza con 5 fichas y no gana más.</dd>
            <dt>Experto</dt><dd>También debe acertar el año exacto. Empieza con 3 fichas y no gana más.</dd>
            <dt>Cooperativo</dt><dd>Un equipo, 5 fichas compartidas. Cada fallo de posición cuesta una ficha; ganáis si completáis el objetivo antes de agotarlas.</dd>
          </dl>
        </section>
        <section>
          <h3>6 · Entre partidas</h3>
          <p>Las canciones utilizadas no vuelven a salir en ningún mazo del dispositivo hasta que reiniciéis el historial global desde Mis mazos. La partida se guarda automáticamente en este dispositivo.</p>
        </section>
      </div>
    </GameDialog>
  );
}
