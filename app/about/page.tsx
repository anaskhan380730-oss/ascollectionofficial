import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About AS Collection',
  description: 'Discover AS Collection, established in 2021, its seasonal fabrics, standard colours, and Pakistani clothing range.',
  alternates: { canonical: '/about' },
};

const collections = ['Trousers', 'Farshi Shalwar', 'Flappers', 'Palazzo', 'Kurtis'];

export default function AboutPage() {
  return <main className="page-wrap about-page">
    <header className="about-heading">
      <span className="eyebrow">AS COLLECTION · EST. 2021</span>
      <h1>About AS Collection</h1>
      <p>AS Collection began in 2021. We offer Pakistani clothing in seasonal fabrics and a focused range of everyday and occasion styles.</p>
    </header>

    <section className="about-section" aria-labelledby="about-fabrics">
      <div className="about-section-heading">
        <span className="eyebrow">MADE FOR THE SEASON</span>
        <h2 id="about-fabrics">Our fabrics</h2>
      </div>
      <div className="about-card-grid">
        <article className="about-card"><span className="eyebrow">SUMMER</span><h3>Adamjee soft cotton</h3><p>Soft cotton selected for our summer pieces.</p></article>
        <article className="about-card"><span className="eyebrow">WINTER</span><h3>Percale cotton</h3><p>Percale cotton used for our winter pieces.</p></article>
      </div>
    </section>

    <section className="about-section" aria-labelledby="about-range">
      <div className="about-section-heading"><span className="eyebrow">THE COLLECTION</span><h2 id="about-range">Styles we offer</h2></div>
      <ul className="about-style-list">{collections.map(item => <li key={item}>{item}</li>)}</ul>
    </section>

    <section className="about-colour-note"><span className="eyebrow">COLOUR OPTIONS</span><p>Our collection is available in four standard colours.</p></section>
  </main>;
}
