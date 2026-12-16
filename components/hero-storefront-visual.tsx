export function HeroStorefrontVisual() {
  return (
    <div className="hero-store-background" aria-hidden="true">
      <video autoPlay muted loop playsInline preload="auto" poster="/hero-campaign.webp" width="1280" height="720">
        <source src="/hero-campaign.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
