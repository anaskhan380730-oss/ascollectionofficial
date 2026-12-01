export function HeroStorefrontVisual() {
  return (
    <div className="hero-store-visual">
      <div className="hero-store-main-photo">
        <video autoPlay muted loop playsInline preload="auto" poster="/hero-campaign.webp" aria-label="Model wearing embroidered black trousers">
          <source src="/hero-campaign.mp4" type="video/mp4" />
        </video>
        <span className="hero-store-badge">THE TROUSER EDIT</span>
      </div>
    </div>
  );
}
