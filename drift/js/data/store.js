// Estructura de monetización OPCIONAL. Todo lo que se compra con dinero real es cosmético o
// acelera; el juego completo se puede ganar jugando. En esta versión no hay proveedor de pagos
// ni de anuncios conectado: los productos de dinero real aparecen como "no disponibles".
// Para conectarlos: implementar `provider` (p. ej. Google Play Billing vía un plugin de Capacitor)
// y `adsProvider` (anuncios con recompensa voluntarios) y llamar a setProviders().

export const COIN_PACKS = [
  { id: 'coins_s', coins: 25000, price: '0,99 US$' },
  { id: 'coins_m', coins: 80000, price: '2,99 US$' },
  { id: 'coins_l', coins: 200000, price: '6,99 US$' },
];

// Paquetes cosméticos que se compran con monedas del juego (funcionan ya)
export const COSMETIC_PACKS = [
  { id: 'pack_neon', cost: 6000, grants: { underglow: ['#19e3ff', '#ff3cc1', '#7b3cff'] } },
  { id: 'pack_jdm', cost: 9000, grants: { vinyl: ['sakura', 'lightning'], rims: [6] } },
  { id: 'pack_chrome', cost: 12000, grants: { finish: ['chrome', 'pearl'] } },
];

// Pase de temporada: la línea gratuita avanza con la experiencia y se reclama de verdad;
// la línea premium requiere compra (no disponible sin proveedor).
export const SEASON = {
  id: 'S1', name: 'Temporada 1 · Neón', xpPerTier: 1500,
  free: [1500, 2000, 'vinyl:checker', 2500, 3000, 'rims:5', 3500, 4000, 'underglow:#ff7a1a', 6000],
  premium: [5000, 'vinyl:sakura', 6000, 'finish:chrome', 8000, 'vinyl:lightning', 9000, 'rims:6', 10000, 15000],
};

let provider = null, adsProvider = null;
export function setProviders(p, a) { provider = p; adsProvider = a; }
export function paymentsAvailable() { return !!provider; }
export function adsAvailable() { return !!adsProvider; }
export async function buyCoins(pack) { if (!provider) throw new Error('no-provider'); return provider.purchase(pack.id); }
export async function watchRewardedAd() { if (!adsProvider) throw new Error('no-ads'); return adsProvider.show(); }
