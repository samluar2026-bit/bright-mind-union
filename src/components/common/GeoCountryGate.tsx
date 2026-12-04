import { useEffect, useState } from "react";
import { Cat } from "lucide-react";

type CountryLookup = { countryCode?: string | null };

export function GeoCountryGate() {
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let revealTimer: ReturnType<typeof setTimeout> | undefined;

    if (!("geolocation" in navigator)) return;

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const params = new URLSearchParams({
            latitude: String(coords.latitude),
            longitude: String(coords.longitude),
            localityLanguage: "es",
          });
          const response = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?${params.toString()}`,
            { headers: { Accept: "application/json" }, cache: "no-store" },
          );
          if (!response.ok) return;
          const place = (await response.json()) as CountryLookup;
          if (cancelled || !place.countryCode) return;

          if (place.countryCode.toUpperCase() !== "PE") {
            revealTimer = setTimeout(() => {
              if (!cancelled) setBlocked(true);
            }, 1000);
          }
        } catch {
          // If country lookup is unavailable, do not block legitimate visitors.
        }
      },
      () => {
        // A denied or unavailable location is not treated as a foreign country.
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 },
    );

    return () => {
      cancelled = true;
      if (revealTimer) clearTimeout(revealTimer);
    };
  }, []);

  if (!blocked) return null;

  return (
    <div
      className="country-lock-screen fixed inset-0 z-[9999] flex min-h-dvh items-center justify-center overflow-hidden bg-[#070A12] px-6 text-center text-white"
      role="alert"
      aria-live="assertive"
    >
      <div className="country-lock-card w-full max-w-md">
        <div className="country-lock-cat relative mx-auto mb-8 grid h-28 w-28 place-items-center rounded-[2rem] border border-white/10 bg-white/[0.06] shadow-[0_0_70px_rgba(59,130,246,0.16)]">
          <Cat className="h-16 w-16 text-slate-100" strokeWidth={1.7} />
          <span className="absolute right-5 top-5 text-2xl" aria-hidden="true">💧</span>
          <span className="absolute bottom-3 left-7 text-xl" aria-hidden="true">💧</span>
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-blue-300">POWERFUL AI</p>
        <h1 className="mt-4 text-2xl font-bold leading-tight sm:text-3xl">
          Uy, lo sentimos
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-base leading-relaxed text-slate-300">
          Este sitio web no está disponible en tu país.
        </p>
        <div className="mt-8 inline-flex rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 font-mono text-xs tracking-wide text-slate-400">
          power-detected-408
        </div>
      </div>
    </div>
  );
}
