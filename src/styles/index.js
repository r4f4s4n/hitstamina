// The cascade order is intentional (see docs/styles.md).
import './base.css';
import './shared-layout.css';
import './timeline-base.css';

// Contiguous sections of the timeline layout: do not reorder the overrides.
import './timeline/theme-fallback.css';
import './timeline/team-identity.css';
import './timeline/game-compact.css';
import './timeline/wizard.css';
import './timeline/deck-builder.css';
import './timeline/warmup.css';
import './timeline/game-viewport.css';
import './timeline/song-card.css';

// Decoration and the currently approved palette.
import './festival.css';
import './stages.css';
import './actions.css';
import './night.css';
import './karaoke.css';
import './library.css';
