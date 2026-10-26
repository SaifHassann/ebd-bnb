import { PageContainer, PageHeader, Section, Stack } from '../../components/layout/Layout.jsx';
import { ArrowDown, Sun } from 'lucide-react';
import { ListingBrowser } from '../../components/listings/ListingBrowser.jsx';
export function HomePage() {
  return (
    <PageContainer>
      <Stack space="page">
        <Section className="hero" as="section">
          <div className="hero-copy">
            <PageHeader
              eyebrow={
                <>
                  <Sun size={17} aria-hidden="true" /> SPACE TO SLOW DOWN
                </>
              }
              subtitle={
                <>
                  A change of scenery. A different pace.
                  <br />
                  Find your own way to feel at home.
                </>
              }
            >
              A little closer to
              <br />
              <em>somewhere new.</em>
            </PageHeader>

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
        </Section>
        <Section className="stays-section" id="stays" aria-label="Places to stay" as="section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">ROOM FOR POSSIBILITY</p>
              <h2>Your next change of scenery</h2>
            </div>
          </div>
          <ListingBrowser />
        </Section>
      </Stack>
    </PageContainer>
  );
}
