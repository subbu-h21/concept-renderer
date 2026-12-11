import type { ReactNode } from 'react';
import { useLibrary } from './catalogue';

// The frame around both pages: the same header and footer everywhere except the lesson editor and the
// presenter, which use the whole screen.

type Page = 'home' | 'library';

export function Site({ page, children }: { page: Page; children: ReactNode }) {
  return (
    <div className="site">
      <Header page={page} />
      <main className="site-main">{children}</main>
      <Footer />
    </div>
  );
}

function Header({ page }: { page: Page }) {
  return (
    <header className="site-head">
      <div className="site-in">
        <a className="brand" href="#/">
          <span className="brand-mark" />
          Concept Renderer
        </a>
        <nav className="site-nav" aria-label="Main">
          <a href="#/" aria-current={page === 'home' ? 'page' : undefined}>
            Home
          </a>
          <a href="#/library" aria-current={page === 'library' ? 'page' : undefined}>
            Library
          </a>
        </nav>
      </div>
    </header>
  );
}

const KEYS: [string[], string][] = [
  [['←', '→'], 'Back and forward'],
  [['Space'], 'Play or pause'],
  [['V'], 'Voice on or off'],
  [['P'], 'Pen'],
  [['F'], 'Full screen'],
  [['Esc'], 'Leave'],
];

function Footer() {
  const { subjects } = useLibrary();
  return (
    <footer className="site-foot">
      <div className="site-in foot-grid">
        <div>
          <a className="brand" href="#/">
            <span className="brand-mark" />
            Concept Renderer
          </a>
          <p>Interactive scenes you control while you teach.</p>
        </div>
        <div>
          <h2>Library</h2>
          <ul>
            {subjects.map((s) => (
              <li key={s.id}>
                <a href={`#/library/${s.topics[0].id}`}>{s.name}</a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Keys while presenting</h2>
          <ul className="foot-keys">
            {KEYS.map(([keys, what]) => (
              <li key={what}>
                <span>
                  {keys.map((k) => (
                    <kbd key={k}>{k}</kbd>
                  ))}
                </span>
                {what}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Real scans and models</h2>
          <p>
            Human cell from{' '}
            <a href="https://openorganelle.janelia.org" target="_blank" rel="noreferrer">
              OpenOrganelle
            </a>
            , HHMI Janelia, and neuron from{' '}
            <a href="https://neuromorpho.org" target="_blank" rel="noreferrer">
              NeuroMorpho.Org
            </a>{' '}
            (both CC BY 4.0, simplified). Bacterial motor from the Protein Data Bank, heart from NIH 3D, car by Kenney and pedestrian by Quaternius (CC0).
          </p>
        </div>
      </div>
    </footer>
  );
}
