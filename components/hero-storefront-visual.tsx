export function HeroStorefrontVisual() {
  return (
    <div className="hero-store-background" aria-hidden="true">
      <video autoPlay muted loop playsInline preload="metadata" poster="/hero-campaign.webp">
        <source src="/hero-campaign.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
