// Categorical series colours for the analytics charts, scoped to this feature.
// Order is fixed: Store, Shopper, Courier, Ride. Dark / light steps were checked with
// the dataviz validator (CVD and contrast) against each theme's card surface.
export function SeriesVars() {
  return (
    <style>{`
      .ana-vars { --ana-store:#EE335F; --ana-shopper:#3B82F6; --ana-courier:#059669; --ana-ride:#B7791F; }
      [data-theme="dark"] .ana-vars { --ana-store:#EE335F; --ana-shopper:#3B82F6; --ana-courier:#059669; --ana-ride:#B7791F; }
      [data-theme="light"] .ana-vars { --ana-store:#EE335F; --ana-shopper:#2563EB; --ana-courier:#059669; --ana-ride:#B45309; }
    `}</style>
  );
}

export const SERVICE_COLORS: Record<string, string> = {
  merchant: "var(--ana-store)",
  shopper: "var(--ana-shopper)",
  courier: "var(--ana-courier)",
  ride: "var(--ana-ride)",
};
