import { ArrowDown, Sun } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
export function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <Sun size={17} aria-hidden="true" /> SPACE TO SLOW DOWN
          </p>
          <h1>
            A little closer to
            <br />
            <em>somewhere new.</em>
          </h1>
          <p className="hero-description">
            A change of scenery. A different pace.
            <br />
            Find your own way to feel at home.
          </p>
          <a className="hero-link" href="#stays">
            Make room for a new perspective <ArrowDown size={17} aria-hidden="true" />
          </a>
        </div>
        <div className="arch-scene" aria-hidden="true">
          <div className="arch-sun" />
          <div className="arch-frame">
            <div className="arch-water" />
            <div className="arch-horizon" />
          </div>
          <div className="arch-caption">TAKE A BREATH. STAY A WHILE.</div>
        </div>
      </section>
      <section className="stays-section" id="stays" aria-label="Places to stay">
        <div className="section-heading">
          <div>
            <p className="eyebrow">ROOM FOR POSSIBILITY</p>
            <h2>Your next change of scenery</h2>
          </div>
          <span className="section-flourish" aria-hidden="true">
            ↗
          </span>
        </div>
        <EmptyState title="No stays to show">
          There are no published stays to explore right now.
        </EmptyState>
      </section>
    </>
  );
}
