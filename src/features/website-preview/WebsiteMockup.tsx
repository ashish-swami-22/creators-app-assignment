import { useState } from 'react';
import { ChevronDown, Image as ImageIcon, Pin } from 'lucide-react';
import cover from '../../assets/images/reference-cover.png';
import type { CreatorProfile } from '../profile/profileStore';

export function WebsiteMockup({ profile }: { profile: CreatorProfile }) {
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const name = `${profile.firstName} ${profile.lastName}`.trim();
  const initials =
    `${profile.firstName.charAt(0)}${profile.lastName.charAt(0)}`.toUpperCase();
  return (
    <div className="website-mockup" aria-label="Website preview">
      <style>{`
        .website-mockup { container-type: inline-size; width: 100%; min-width: 0; overflow: hidden; border: 1px solid var(--app-border); border-radius: 10px; background: var(--app-surface); color: var(--app-foreground); font-size: clamp(7px, .65vw, 9px); line-height: 1.35; box-shadow: 0 4px 24px #0000000a; }
        .website-mockup * { box-sizing: border-box; }
        .website-mockup button { font: inherit; color: inherit; cursor: default; }
        .wm-browser { display: flex; align-items: center; gap: 1.2em; height: 3.5em; padding: 0 2em; background: var(--app-surface-secondary); }
        .wm-dots { display: flex; gap: .55em; }
        .wm-dots i { width: .9em; height: .9em; border-radius: 50%; background: #d2d1ce; }
        .wm-address { padding: .4em 1.2em; border-radius: 2em; background: #fff; color: #777780; font-size: 1.25em; }
        .wm-nav { display: flex; align-items: center; gap: 2.1em; height: 4.5em; padding: 0 2.6em; border-bottom: 1px solid #e9e9e9; font-weight: 600; }
        .wm-nav button, .wm-text-button { padding: 0; border: 0; background: none; }
        .wm-nav .wm-active { align-self: stretch; border-bottom: 1px solid currentColor; }
        .wm-nav-spacer { flex: 1; }
        .website-mockup .wm-button { border: 0; border-radius: .5em; padding: .9em 1.4em; background: var(--website-accent, #5528ff); color: white !important; font-weight: 600 !important; }
        .wm-content { display: grid; grid-template-columns: 1.28fr 1.83fr 1fr; gap: 1.5em; padding: 3.3em 5.2em; align-items: start; }
        .wm-profile, .wm-highlights, .wm-plan { overflow: hidden; border-radius: 1.15em; background: var(--app-surface-secondary); }
        .wm-cover { width: 100%; aspect-ratio: 350 / 315; overflow: hidden; border-radius: 1.15em; }
        .wm-cover img { display: block; width: 100%; height: auto; }
        .wm-profile-body { position: relative; padding: 0 1.4em 1.3em; text-align: center; }
        .wm-avatar { display: block; position: relative; width: 7em; height: 7em; margin: -3.5em auto .5em; border: 2px solid var(--website-accent, #5528ff); border-radius: 50%; }
        .wm-avatar-fallback { display: flex; align-items: center; justify-content: center; background: var(--app-surface); color: var(--app-foreground); font-size: 2em; font-weight: 600; }
        .wm-profile h2 { display: flex; align-items: center; justify-content: center; gap: .3em; margin: 0; font-size: 1.45em; }
        .wm-profile h2 svg { width: .8em; height: .8em; }
        .wm-bio { margin: 1.2em 0; color: #696970; font-size: .95em; }
        .wm-more { color: var(--website-accent, #5528ff); font-weight: 600; white-space: nowrap; }
        .wm-profile-actions { display: flex; gap: .7em; }
        .wm-profile-actions button { flex: 1; white-space: nowrap; }
        .wm-secondary { display: flex; align-items: center; justify-content: center; gap: .4em; border: 1px solid #e6e5e2; border-radius: .5em; padding: .8em; background: #fff; font-weight: 600 !important; }
        .wm-secondary svg { width: 1em; height: 1em; }
        .wm-highlights { margin-top: 1.6em; padding: 1em; }
        .wm-highlights h3, .wm-subscriptions h3 { margin: 0 0 1em; font-size: 1.15em; }
        .wm-highlight-list { display: flex; gap: .7em; overflow: hidden; }
        .wm-highlight { min-width: 3.5em; text-align: center; font-size: .7em; }
        .wm-highlight span { display: block; aspect-ratio: 1; margin-bottom: .5em; border-radius: 50%; background: #e4e3e0; }
        .wm-filters { display: flex; gap: .6em; white-space: nowrap; }
        .wm-filters button { padding: .7em 1.1em; border: 1px solid #e8e8e8; border-radius: 2em; background: white; font-weight: 600; }
        .wm-filters .wm-selected { border-color: #303039; background: #303039; color: #fff; }
        .wm-recent { margin: 1em 0; font-weight: 600; }
        .wm-meta { display: flex; align-items: center; gap: .35em; margin: 1.5em 0 .9em; color: #85858a; font-size: .85em; }
        .wm-meta svg { width: 1.1em; height: 1.1em; }
        .wm-grid { display: grid; grid-template-columns: 2.8fr 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 2px; aspect-ratio: 460 / 285; overflow: hidden; border-radius: 1.1em; background: #fff; }
        .wm-placeholder { display: flex; align-items: center; justify-content: center; background: #cfcecb; color: #515158; }
        .wm-placeholder svg { width: 1.3em; height: 1.3em; }
        .wm-grid .wm-placeholder:first-child { grid-row: span 2; }
        .wm-grid .wm-placeholder:last-child { background: #545454; color: #fff; font-size: 1.7em; font-weight: 700; }
        .wm-caption { margin: .9em 0 1.5em; font-weight: 600; }
        .wm-post { border-top: 1px solid #eeeeec; }
        .wm-post p { margin: .7em 0; font-weight: 600; }
        .wm-post .wm-text-button { font-weight: 700; }
        .wm-post-grid { display: grid; grid-template-columns: 3fr 2fr; grid-template-rows: 1fr 1fr; gap: 2px; aspect-ratio: 460 / 285; overflow: hidden; margin-top: 1em; border-radius: 1.1em; }
        .wm-post-grid .wm-placeholder:first-child { grid-row: span 2; }
        .wm-event { position: relative; display: flex; min-height: 18.5em; flex-direction: column; align-items: flex-start; overflow: hidden; border-radius: 1.5em; padding: 1.4em; background: var(--website-accent, #5528ff); color: var(--app-primary-foreground); }
        .wm-event-label { position: relative; z-index: 1; border-radius: .5em; padding: .45em .7em; background: #ffffff24; font-size: .7em; font-weight: 700; }
        .wm-event-label:before { margin-right: .5em; color: #ff765e; content: '●'; }
        .wm-event h3 { position: relative; z-index: 1; margin: auto 0 1em; font-size: 1.35em; }
        .wm-event button { position: relative; z-index: 1; border: 0; border-radius: .5em; padding: .7em 1.2em; background: var(--app-surface); color: var(--app-foreground); font-weight: 600; }
        .wm-carousel { margin: .5em 0 1.5em; color: #d6d5d3; text-align: center; letter-spacing: .3em; }
        .wm-carousel b { color: #303039; }
        .wm-subscription-heading { display: flex; align-items: baseline; justify-content: space-between; }
        .wm-subscription-heading span { font-size: .8em; font-weight: 600; }
        .wm-plan { margin-bottom: .9em; padding: 1.4em; }
        .wm-plan h4 { margin: 0 0 .2em; font-size: 1em; }
        .wm-price { font-size: 1.45em; font-weight: 700; }
        .wm-price small { color: #77777d; font-size: .55em; font-weight: 400; }
        .wm-plan p { margin: .8em 0; color: #77777d; font-size: .85em; }
        .wm-plan button { width: 100%; }
        @container (max-width: 480px) { .wm-content { grid-template-columns: 1fr 1.5fr; padding: 2em; gap: 1em; } .wm-sidebar { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 1em; } .wm-carousel { display: none; } .wm-nav { padding: 0 1.5em; gap: 1.3em; } }
      `}</style>
      <div className="wm-browser">
        <div className="wm-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div className="wm-address">creators.app/{profile.username}</div>
      </div>
      <nav className="wm-nav" aria-label="Preview navigation">
        <button type="button" disabled className="wm-active">
          Home
        </button>
        <button type="button" disabled>
          Exclusive
        </button>
        <span className="wm-nav-spacer" />
        <button type="button" disabled>
          Log In
        </button>
        <button type="button" disabled className="wm-button">
          Join
        </button>
      </nav>
      <div className="wm-content">
        <div>
          <section className="wm-profile" aria-label="Creator profile">
            <div className="wm-cover">
              <img src={cover} alt="" />
            </div>
            <div className="wm-profile-body">
              {profile.photoUrl && failedPhotoUrl !== profile.photoUrl ? (
                <img
                  className="wm-avatar"
                  src={profile.photoUrl}
                  alt={name}
                  onError={() => setFailedPhotoUrl(profile.photoUrl)}
                />
              ) : (
                <div
                  className="wm-avatar wm-avatar-fallback"
                  role="img"
                  aria-label={`${name} profile photo unavailable`}
                >
                  {initials || <ImageIcon aria-hidden="true" />}
                </div>
              )}
              <h2>{name}</h2>
              <p className="wm-bio">
                Sample bio: Yoga teacher &amp; wellness coach · slow living
                advocate. Sharing what’s helping me build a life that feels
                good, one mindful step at a time{' '}
                <span className="wm-more">see more</span>
              </p>
              <div className="wm-profile-actions">
                <button type="button" disabled className="wm-button">
                  Send Enquiry
                </button>
                <button type="button" disabled className="wm-secondary">
                  Connect <ChevronDown />
                </button>
              </div>
            </div>
          </section>
          <section className="wm-highlights">
            <h3>Highlights</h3>
            <div className="wm-highlight-list">
              {['Yoga', 'Recipes', 'Studio', 'Q&A', 'Travel'].map((label) => (
                <div className="wm-highlight" key={label}>
                  <span />
                  {label}
                </div>
              ))}
            </div>
          </section>
        </div>
        <section aria-label="Creator feed">
          <div className="wm-filters">
            <button type="button" disabled className="wm-selected">
              All
            </button>
            <button type="button" disabled>
              Members Only
            </button>
            <button type="button" disabled>
              Public
            </button>
          </div>
          <div className="wm-recent">Recent</div>
          <div className="wm-meta">
            <Pin /> Pinned&nbsp; 1h ago
          </div>
          <div className="wm-grid" aria-label="Post images unavailable">
            <div className="wm-placeholder">
              <ImageIcon />
            </div>
            <div className="wm-placeholder">
              <ImageIcon />
            </div>
            <div className="wm-placeholder">
              <ImageIcon />
            </div>
            <div className="wm-placeholder">
              <ImageIcon />
            </div>
            <div className="wm-placeholder">+3</div>
          </div>
          <p className="wm-caption">
            Sunday market haul + what’s in my studio bag this week
          </p>
          <div className="wm-post">
            <div className="wm-meta">2h ago</div>
            <p>
              Three things I wish someone told me before my first year of
              teaching yoga: your body will not look like your students’ bodies,
              rest is a practice not a reward, and the...
            </p>
            <button type="button" disabled className="wm-text-button">
              see more
            </button>
            <div className="wm-meta">5h ago</div>
            <div className="wm-post-grid" aria-label="Post images unavailable">
              <div className="wm-placeholder">
                <ImageIcon />
              </div>
              <div className="wm-placeholder">
                <ImageIcon />
              </div>
              <div className="wm-placeholder">
                <ImageIcon />
              </div>
            </div>
            <p className="wm-caption">Studio shoot</p>
          </div>
        </section>
        <aside className="wm-sidebar">
          <div>
            <section className="wm-event">
              <span className="wm-event-label">UPCOMING EVENT</span>
              <h3>Live Q&amp;A: Building a Slow Morning Routine</h3>
              <button type="button" disabled>
                Set Reminder
              </button>
            </section>
            <div className="wm-carousel" aria-hidden="true">
              <b>●</b>●●
            </div>
          </div>
          <section className="wm-subscriptions">
            <div className="wm-subscription-heading">
              <h3>Subscriptions</h3>
              <span>View all ›</span>
            </div>
            <div className="wm-plan">
              <h4>Community</h4>
              <div className="wm-price">
                ₹199 <small>/mo</small>
              </div>
              <p>Community posts &amp; Lives</p>
              <button type="button" disabled className="wm-button">
                Subscribe
              </button>
            </div>
            <div className="wm-plan">
              <h4>Inner Circle</h4>
              <div className="wm-price">
                ₹599 <small>/mo</small>
              </div>
              <p>Everything + 1:1 access</p>
              <button type="button" disabled className="wm-button">
                Subscribe
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
