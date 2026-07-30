import { NeatBackground } from './NeatBackground';
import { FlowButton } from '../ui/FlowButton';
import { useGameProfile } from '../../hooks/useGameProfile';
import { useFrontOffice } from '../../hooks/useFrontOffice';
import { tierForXp } from '../../lib/profile';
import { titleForRating } from '../../lib/frontOffice';
import './hero.css';

export function Hero() {
  const { profile } = useGameProfile();
  const { profile: fo } = useFrontOffice();
  const { tier } = tierForXp(profile.xp);
  const { title } = titleForRating(fo.gmRating);

  return (
    <header className="hero">
      <NeatBackground />
      <div className="hero-fade" aria-hidden="true" />

      <nav className="hero-nav" aria-label="Main navigation">
        <span className="hero-wordmark rise" style={{ animationDelay: '0ms' }}>
          Ground<em>Truth</em>
        </span>
        <div className="hero-nav-links">
          <a className="rise" style={{ animationDelay: '90ms' }} href="#/play">
            StatLine
          </a>
          <a className="rise" style={{ animationDelay: '140ms' }} href="#/front-office">
            Front Office
          </a>
          <a className="rise" style={{ animationDelay: '190ms' }} href="#engine">
            The engine
          </a>
          <a
            className="glass-pill hero-nav-cta rise"
            style={{ animationDelay: '210ms' }}
            href="https://github.com/moppenheim25-dot/groundtruth"
            target="_blank"
            rel="noreferrer"
          >
            GitHub ↗
          </a>
        </div>
      </nav>

      <div className="hero-inner">
        <p className="hero-kicker rise" style={{ animationDelay: '260ms' }}>
          NBA · NFL · MLB — two games, one verified dataset
        </p>

        <h1 className="hero-title rise" style={{ animationDelay: '340ms' }}>
          Know the numbers.
          <br />
          Catch the fakes.
        </h1>

        <p className="hero-sub rise" style={{ animationDelay: '430ms' }}>
          Name the player from a season stat line — then take the other seat and decide which
          numbers in a scouting report you actually believe.
        </p>

        <div className="hero-cta-row rise" style={{ animationDelay: '520ms' }}>
          <FlowButton
            variant="filled"
            text="Play StatLine"
            onClick={() => {
              window.location.hash = '/play';
            }}
          />
          <FlowButton
            text="Enter the Front Office"
            onClick={() => {
              window.location.hash = '/front-office';
            }}
          />
        </div>

        <div className="hero-progress rise" style={{ animationDelay: '620ms' }}>
          <span className="glass-pill hero-chip">
            <span className={profile.currentStreak > 0 ? 'lit' : ''}>🔥</span>{' '}
            {profile.currentStreak} day streak
          </span>
          <span className="glass-pill hero-chip">
            {tier.name} · {profile.xp.toLocaleString()} XP
          </span>
          <span className="glass-pill hero-chip">
            GM {fo.gmRating} · {title.name}
          </span>
        </div>
      </div>

      <a className="hero-scrollcue" href="#modes" aria-label="Scroll to the game modes">
        <span>two ways to play</span>
        <span className="hero-scrollcue-arrow">↓</span>
      </a>
    </header>
  );
}
