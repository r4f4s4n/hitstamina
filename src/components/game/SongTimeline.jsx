import { namesOf } from '../../matchArchive.js';
import { activePlayer, byId } from '../../timeline.js';
import { playerTheme } from '../../playerColors.js';
import { teamLabel } from '../../teamNames.js';
import { festivalEra } from '../../festival.js';
import { gapLabel } from './timelineLabels.js';

export function KnownCard({ track, opening = false }) {
  return (
    <article className="time-card song-card" data-era={festivalEra(track.year)} tabIndex={0}>
      <strong>{track.year}</strong>
      {opening ? <h2 className="opening-card-title" id="screen-heading" tabIndex={-1}>{track.title}</h2> : <span>{track.title}</span>}
      <small>{track.artist}</small>
    </article>
  );
}
export function SongTimeline({ deck, player, match, onPlace, blocked }) {
  const cards = player.cards;
  const placing = match.phase === 'place';
  return (
    <div className="timeline-scroll" aria-label={`Línea temporal de ${teamLabel(player.name)}`}>
      <div className="timeline-row">
        {Array.from({ length: cards.length + 1 }, (_, i) => (
          <div className="timeline-segment" key={i}>
            <div className="timeline-gap">
              {placing ? (
                <button
                  type="button"
                  className="slot-button"
                  disabled={blocked}
                  aria-label={gapLabel(deck, cards, i)}
                  onClick={() => onPlace(i)}
                >
                  <b>+</b>
                  <small>{i === 0 ? 'Antes' : i === cards.length ? 'Después' : 'Aquí'}</small>
                </button>
              ) : match.slot === i && ['challenge', 'reveal'].includes(match.phase) ? (
                <span className="chosen-slot" title={gapLabel(deck, cards, i)}>
                  ?
                </span>
              ) : (
                <span className="gap-dot" />
              )}
              {['challenge', 'reveal'].includes(match.phase) &&
                match.challenges
                  .filter((c) => c.slot === i)
                  .map((c) => (
                    <small className="challenge-marker" key={c.playerId} style={playerTheme(match.players.find((p) => p.id === c.playerId)?.color)}>
                      {teamLabel(match.players.find((p) => p.id === c.playerId)?.name)}
                    </small>
                  ))}
            </div>
            {i < cards.length && <KnownCard track={byId(deck, cards[i])} />}
          </div>
        ))}
      </div>
    </div>
  );
}
export function OtherTimelines({ match, deck }) {
  return (
    <div className="other-timelines">
      {match.players
        .filter((p) => p.id !== activePlayer(match).id)
        .map((p) => (
          <details key={p.id} style={playerTheme(p.color, match.players.indexOf(p))}>
            <summary>
              {teamLabel(p.name)} · {p.cards.length} cartas
            </summary>
            {namesOf(p).length > 0 && <p className="roster-note">{namesOf(p).join(', ')}</p>}
            <div className="known-row">
              {p.cards.map((id) => (
                <KnownCard key={id} track={byId(deck, id)} />
              ))}
            </div>
          </details>
        ))}
    </div>
  );
}
