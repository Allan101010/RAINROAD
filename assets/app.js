"use strict";

// ------------------------------------------------------------
// CONFIGURACIÓN GENERAL
// La última ubicación GPS se conserva localmente durante 30 minutos.
// ------------------------------------------------------------
const SOURCE_STORAGE_KEY = "raintrackcr_radar_source_v3"; // v3: la capa propia (RainTrack) es la principal por defecto
const LIBREWXR_COLOR_STORAGE_KEY = "raintrackcr_librewxr_color_v1";
const LOCATION_CACHE_KEY = "raintrackcr_current_location_v1";
const LOCATION_CACHE_TTL_MS = 30 * 60 * 1000;
const LOCATION_CACHE_MAX_STALE_MS = 24 * 60 * 60 * 1000;
const MAP_STYLES = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark"
};
const BASEMAP_STORAGE_KEY = "raintrackcr_basemap_v1";
let basemapMode = (() => { try { return localStorage.getItem(BASEMAP_STORAGE_KEY) === "light" ? "light" : "dark"; } catch (e) { return "dark"; } })();
const MAP_STYLE = MAP_STYLES[basemapMode];
let lastRouteDraw = null;

// El mapa se limita a Costa Rica: permite acercar y alejar, pero no
// navegar libremente por el resto del mundo.
const CR_BOUNDARY_URL = "https://geojson-maps.kyd.au/countries/10m/CRI.geojson";
const CR_MAINLAND_BOUNDS = [[-85.98, 7.95], [-82.52, 11.25]];
const CR_NAVIGATION_BOUNDS = [[-86.25, 7.65], [-82.25, 11.55]];
const CR_MASK_COLOR = "#dce4e7";
const OPEN_METEO_FORECAST = "https://api.open-meteo.com/v1/forecast";
const OPEN_METEO_GEOCODING = "https://geocoding-api.open-meteo.com/v1/search";

// Ruta habitual: coordenadas de casa proporcionadas por el usuario.
// El destino laboral se configura una sola vez y se guarda localmente.
const ROUTE_HOME = {
  name: "Casa · Santa Rosa de Poás",
  lat: 10.102970,
  lon: -84.264296,
  detail: "Punto de origen guardado"
};
const ROUTE_WORK_STORAGE_KEY = "raintrackcr_saved_work_v1";
const OSRM_ROUTE_URL = "https://router.project-osrm.org/route/v1/driving";
const ROUTE_WEATHER_SAMPLES_MAX = 8;
// Evidencia medida alrededor de cada punto de la ruta (misma que usa el resto de la app).
const ROUTE_STATION_RADIUS_KM = 12;   // estaciones del IMN
const ROUTE_LIGHTNING_RADIUS_KM = 15; // rayos GLM
const ROUTE_LIGHTNING_MINUTES = 15;
// Niveles de un punto: 0 sin datos · 1 despejado · 2 posible · 3 lluvia · 4 tormenta
const ROUTE_LEVELS = [
  { key: "unknown",  color: "#94a3b8", label: "Sin datos" },
  { key: "clear",    color: "#22c55e", label: "Despejado" },
  { key: "possible", color: "#f59e0b", label: "Posible lluvia" },
  { key: "rain",     color: "#ef4444", label: "Lluvia" },
  { key: "storm",    color: "#a855f7", label: "Tormenta" }
];

const RADAR_SOURCES = {
  librewxr: {
    type: "radar",
    label: "LibreWXR",
    metadataUrl: "https://api.librewxr.net/public/weather-maps.json",
    fallbackHost: "https://api.librewxr.net",
    maxZoom: 12,
    color: 10,
    smooth: 0,
    snow: 0
  }
};
const LIBREWXR_PALETTES = [1, 4, 8, 10, 14];

// Imágenes oficiales publicadas por el portal satelital del IMN.
// Se muestran como una vista flotante dentro del mismo mapa, no como
// una capa geográfica: no se dispone aquí de límites geográficos/teselas
// verificadas para alinearlas con calles y coordenadas.
const IMN_PRODUCTS = {
  irvis: {
    label: "Visible más infrarrojo",
    url: "https://imagenes.imn.ac.cr/img/IRVISCR.png",
    source: "https://www.imn.ac.cr/en/web/imn/imagenes-satelitalesl2"
  },
  lightning: {
    label: "Tormentas eléctricas",
    url: "https://imagenes.imn.ac.cr/img/VISRAYCR.png",
    source: "https://www.imn.ac.cr/en/web/imn/imagenes-satelitalesl2"
  },
  convection: {
    label: "Convección profunda",
    url: "https://imagenes.imn.ac.cr/img/DPCCR.png",
    source: "https://www.imn.ac.cr/en/web/imn/imagenes-satelitalesl2"
  },
  radargif: {
    label: "Radar animado IMN",
    url: "https://www.imn.ac.cr/imagenes-sat/radar1m-animada.gif",
    source: "https://www.imn.ac.cr/en/radar"
  }
};

// Cámaras públicas de Costa Rica. Los puntos son coordenadas de referencia
// del sitio o volcán, no necesariamente la posición exacta de cada lente.
// Los ocho feeds OVSICORI se agrupan en los volcanes ya presentes en el mapa.
const PUBLIC_CAMERAS = [
  { slug: "playa-flamingo", name: "Playa Flamingo", zone: "Guanacaste", lat: 10.4340, lon: -85.7860, url: "https://webcamscostarica.com/playa-flamingo/", detail: "Bahía y atardecer · 2 cámaras" },
  { slug: "playa-hermosa-guanacaste", name: "Playa Hermosa de Guanacaste", zone: "Guanacaste", lat: 10.5750, lon: -85.6770, url: "https://webcamscostarica.com/playa-hermosa-guanacaste/", detail: "Bahía de Papagayo · 1 cámara" },
  { slug: "playas-del-coco", name: "Playas del Coco", zone: "Guanacaste", lat: 10.5530, lon: -85.6940, url: "https://webcamscostarica.com/playas-del-coco/", detail: "Bahía de Playas del Coco · 1 cámara" },
  { slug: "tamarindo", name: "Tamarindo", zone: "Guanacaste", lat: 10.3000, lon: -85.8410, url: "https://webcamscostarica.com/tamarindo/", detail: "Playa y surf · 4 cámaras" },
  { slug: "volcan-rincon-de-la-vieja", name: "Volcán Rincón de la Vieja", zone: "Guanacaste", lat: 10.8300, lon: -85.3240, url: "https://webcamscostarica.com/volcan-rincon-de-la-vieja/", detail: "Imágenes del volcán · 3 cámaras" },
  { slug: "jaco", name: "Jacó", zone: "Pacífico Central", lat: 9.6140, lon: -84.6290, url: "https://webcamscostarica.com/jaco/", detail: "Playa y bahía · 3 cámaras" },
  { slug: "manuel-antonio", name: "Manuel Antonio", zone: "Pacífico Central", lat: 9.3920, lon: -84.1400, url: "https://webcamscostarica.com/manuel-antonio/", detail: "Playa Espadilla · 1 cámara" },
  { slug: "playa-herradura", name: "Playa Herradura", zone: "Pacífico Central", lat: 9.6600, lon: -84.6350, url: "https://webcamscostarica.com/playa-herradura/", detail: "Bahía de Herradura · 1 cámara" },
  { slug: "quepos", name: "Quepos", zone: "Pacífico Central", lat: 9.4050, lon: -84.1570, url: "https://webcamscostarica.com/quepos/", detail: "Bahía de Quepos · 1 cámara" },
  { slug: "punta-islita", name: "Lapas rojas de Punta Islita", zone: "Península de Nicoya", lat: 9.8530, lon: -85.3980, url: "https://webcamscostarica.com/punta-islita/", detail: "Cámaras exteriores de fauna · encuadre evaluado por IA" },
  { slug: "nosara", name: "Nosara", zone: "Península de Nicoya", lat: 9.9400, lon: -85.6650, url: "https://webcamscostarica.com/nosara/", detail: "Costa y surf · 1 cámara" },
  { slug: "reserva-karen-mogensen", name: "Reserva Karen Mogensen", zone: "Península de Nicoya", lat: 9.8690, lon: -85.0580, url: "https://webcamscostarica.com/reserva-karen-mogensen/", detail: "Bosque de la reserva · 1 cámara" },
  { slug: "santa-teresa", name: "Santa Teresa", zone: "Península de Nicoya", lat: 9.6460, lon: -85.1690, url: "https://webcamscostarica.com/santa-teresa/", detail: "Playa y surf · puede estar fuera de emisión" },
  { slug: "cartago", name: "Cartago", zone: "Valle Central", lat: 9.8640, lon: -83.9190, url: "https://webcamscostarica.com/cartago/", detail: "Panorámica de Cartago e Irazú · 1 cámara" },
  { slug: "cerros-de-escazu", name: "Cerros de Escazú", zone: "Valle Central", lat: 9.9040, lon: -84.1580, url: "https://webcamscostarica.com/cerros-de-escazu/", detail: "Cerro Bebedero · 1 cámara" },
  { slug: "san-jose", name: "San José", zone: "Valle Central", lat: 9.9330, lon: -84.0800, url: "https://webcamscostarica.com/san-jose/", detail: "Panorámica 4K · 1 cámara" },
  { slug: "toucan-rescue-ranch", name: "Toucan Rescue Ranch", zone: "Valle Central", lat: 10.0350, lon: -84.1000, url: "https://webcamscostarica.com/toucan-rescue-ranch/", detail: "Cámaras exteriores de fauna · encuadre evaluado por IA" },
  { slug: "volcan-irazu", name: "Volcán Irazú", zone: "Valle Central", lat: 9.9790, lon: -83.8520, url: "https://webcamscostarica.com/volcan-irazu/", detail: "Imagen del cráter · 1 cámara" },
  { slug: "volcan-poas", name: "Volcán Poás", zone: "Valle Central", lat: 10.1980, lon: -84.2310, url: "https://webcamscostarica.com/volcan-poas/", detail: "Cráter del Poás · imágenes del OVSICORI" },
  { slug: "sarapiqui", name: "Lapas verdes de Sarapiquí", zone: "Zona Norte", lat: 10.4560, lon: -84.0190, url: "https://webcamscostarica.com/sarapiqui/", detail: "Cámaras de fauna y dosel · encuadre evaluado por IA" },
  { slug: "puerto-moin", name: "Puerto de Moín", zone: "Caribe", lat: 10.0035, lon: -83.1560, url: "https://www.apmterminals.com/en/moin/e-services/truck-turn-times", detail: "APM Terminals · entrada de camiones · imagen cada pocos minutos" },
  { slug: "volcan-arenal", name: "Volcán Arenal", zone: "Zona Norte", lat: 10.4637, lon: -84.7032, url: "https://www.arenalobservatorylodge.com/es/camara-en-vivo/", detail: "Arenal Observatory Lodge · video en vivo en la fuente" },
  { slug: "volcan-turrialba", name: "Volcán Turrialba", zone: "Valle Central", lat: 10.0250, lon: -83.7670, url: "https://www.ovsicori.una.ac.cr/index.php/vulcanologia/camara-volcanes-2/camara-v-turrialba", detail: "OVSICORI-UNA · cámara del cráter" },
  { slug: "skyline-moravia-panorama-sj", name: "SkylineWebcams · Panorama de San José", zone: "Valle Central", lat: 9.9345, lon: -84.075, url: "https://www.skylinewebcams.com/es/webcam/costa-rica/san-jose-province/moravia/panorama-san-jose.html", detail: "Vista de San José desde Moravia · 1 cámara" },
  { slug: "skyline-moravia-irazu", name: "SkylineWebcams · Volcán Irazú", zone: "Valle Central", lat: 9.973, lon: -83.86, url: "https://www.skylinewebcams.com/es/webcam/costa-rica/san-jose-province/moravia/irazu.html", detail: "Vista del Irazú desde Moravia · 1 cámara" },
  { slug: "skyline-moravia-san-vicente", name: "SkylineWebcams · San Vicente de Moravia", zone: "Valle Central", lat: 9.96164, lon: -84.0488, url: "https://www.skylinewebcams.com/es/webcam/costa-rica/san-jose-province/moravia/san-vicente.html", detail: "San Vicente de Moravia · 1 cámara" },
  { slug: "skyline-moravia-braulio-carrillo", name: "SkylineWebcams · Braulio Carrillo", zone: "Valle Central", lat: 10.08, lon: -84.0, url: "https://www.skylinewebcams.com/es/webcam/costa-rica/san-jose-province/moravia/heredia-braulio-carrillo.html", detail: "Vista de Braulio Carrillo desde Moravia · 1 cámara" },
  { slug: "skyline-cerro-bebedero", name: "SkylineWebcams · Cerro Bebedero", zone: "Valle Central", lat: 9.907972, lon: -84.162667, url: "https://www.skylinewebcams.com/es/webcam/costa-rica/san-jose-province/moravia/panorama-san-jose-costa-rica.html", detail: "Panorama de San José · coordenada de referencia" },
  { slug: "skyline-bahia-salinas", name: "SkylineWebcams · Bahía Salinas", zone: "Guanacaste", lat: 11.0300, lon: -85.7172, url: "https://www.skylinewebcams.com/es/webcam/costa-rica/guanacaste/la-cruz/bahia-salinas.html", detail: "Playa Nandel · Nandel Beach Resort" },
  { slug: "skyline-cobano", name: "SkylineWebcams · Aeropuerto de Cóbano", zone: "Península de Nicoya", lat: 9.69328, lon: -85.09104, url: "https://www.skylinewebcams.com/es/webcam/costa-rica/puntarenas/puntarenas/cobano.html", detail: "Pistas del Aeropuerto de Cóbano" },
  { slug: "skyline-esterillos", name: "SkylineWebcams · Esterillos Este", zone: "Pacífico Central", lat: 9.52478, lon: -84.45324, url: "https://www.skylinewebcams.com/es/webcam/costa-rica/puntarenas/puntarenas/costa-rica-puntarenas.html", detail: "Playa Esterillos Este · Alma del Pacífico" },
  { slug: "skyline-san-isidro", name: "SkylineWebcams · San Isidro", zone: "Zona Sur", lat: 9.3706, lon: -83.7046, url: "https://www.skylinewebcams.com/es/webcam/costa-rica/san-jose-province/perez-zeledon/san-isidro.html", detail: "Valle de San Isidro de El General" }
];

const PUBLIC_STATIONS = [
  { id: "imn-aranjuez", name: "Estación IMN · Aranjuez", zone: "Valle Central", lat: 9.937944, lon: -84.069722, url: "https://www.imn.ac.cr/especial/estacion.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/imn.html", coordinateNote: "Coordenadas de referencia del producto público del IMN." },
  { id: "imn-volcan-turrialba", name: "Estación IMN · Volcán Turrialba", zone: "Valle Central", lat: 10.019167, lon: -83.756389, url: "https://www.imn.ac.cr/especial/estacionVturri.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/vturri.html", coordinateNote: "Coordenada de referencia del volcán; no necesariamente la posición exacta del sensor." },
  { id: "imn-quepos", name: "Estación IMN · Quepos", zone: "Pacífico Central", lat: 9.4310, lon: -84.1610, url: "https://www.imn.ac.cr/especial/redquepos.png", tableUrl: "https://www.imn.ac.cr/especial/tablas/quepos.html", coordinateNote: "Ubicación de referencia de Quepos; no representa necesariamente el sensor exacto." },
  { id: "imn-la-ligia", name: "Estación IMN · La Ligia (Parrita)", zone: "Pacífico Central", lat: 9.5200, lon: -84.3250, url: "https://www.imn.ac.cr/especial/estacionligia.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/laligia.html", coordinateNote: "Ubicación de referencia de Parrita/La Ligia; no representa necesariamente el sensor exacto." },
  { id: "imn-horquetas", name: "Estación IMN · Horquetas", zone: "Zona Norte", lat: 10.3270, lon: -83.9370, url: "https://www.imn.ac.cr/especial/tablas/horquetas.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/horquetas.html", coordinateNote: "Ubicación de referencia de Horquetas, Sarapiquí; no representa necesariamente el sensor exacto." },
  { id: "imn-universidad-para-la-paz", name: "Estación IMN · Universidad para la Paz", zone: "Valle Central", lat: 9.9160, lon: -84.2420, url: "https://www.imn.ac.cr/especial/tablas/upaz.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/upaz.html", coordinateNote: "Ubicación de referencia de Universidad para la Paz, Mora; no representa necesariamente el sensor exacto." },
  { id: "imn-santa-clara", name: "Estación IMN · ITCR Santa Clara", zone: "Zona Norte", lat: 10.3650, lon: -84.5120, url: "https://www.imn.ac.cr/especial/tablas/staclara.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/staclara.html", coordinateNote: "Ubicación de referencia de Santa Clara de San Carlos; no representa necesariamente el sensor exacto." },
  { id: "imn-montana-sagrada", name: "Estación IMN · Montaña Sagrada", zone: "Zona Norte", lat: 10.3810, lon: -84.3450, url: "https://www.imn.ac.cr/especial/tablas/msagrada.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/msagrada.html", coordinateNote: "Ubicación de referencia de Aguas Zarcas; no representa necesariamente el sensor exacto." },
  { id: "imn-sitio-mata", name: "Estación IMN · Sitio Mata", zone: "Caribe Sur", lat: 9.9900, lon: -83.6390, url: "https://www.imn.ac.cr/especial/tablas/sitiomata.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/sitiomata.html", coordinateNote: "Ubicación de referencia de Sitio Mata, Turrialba; no representa necesariamente el sensor exacto." },
  { id: "imn-la-pastora", name: "Estación IMN · Escuela La Pastora", zone: "Caribe Sur", lat: 9.9400, lon: -83.7800, url: "https://www.imn.ac.cr/especial/tablas/lapastora.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/lapastora.html", coordinateNote: "Ubicación de referencia de La Pastora, Turrialba; no representa necesariamente el sensor exacto." },
  { id: "imn-fabio-baudrit", name: "Estación IMN · Fabio Baudrit (La Garita)", zone: "Valle Central", lat: 10.005, lon: -84.265, url: "https://www.imn.ac.cr/especial/estacionFABIO.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/fabio.html", coordinateNote: "Ubicación aproximada por localidad (La Garita de Alajuela); no es la posición exacta del sensor." },
  { id: "imn-laguna-fraijanes", name: "Estación IMN · Laguna Fraijanes", zone: "Valle Central", lat: 10.12504, lon: -84.19079, url: "https://www.imn.ac.cr/especial/estacionFraijanes.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/fraijanes.html", coordinateNote: "Ubicación aproximada por localidad (Fraijanes, Alajuela); no es la posición exacta del sensor." },
  { id: "imn-recope-la-garita", name: "Estación IMN · RECOPE La Garita", zone: "Valle Central", lat: 9.995, lon: -84.285, url: "https://www.imn.ac.cr/especial/estacionGarita.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/lagarita.html", coordinateNote: "Ubicación aproximada por localidad (La Garita, Alajuela); no es la posición exacta del sensor." },
  { id: "imn-cigefi", name: "Estación IMN · CIGEFI (San Pedro)", zone: "Valle Central", lat: 9.937, lon: -84.052, url: "https://www.imn.ac.cr/especial/estacionCigefi.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/cigefi.html", coordinateNote: "Ubicación aproximada por localidad (San Pedro de Montes de Oca); no es la posición exacta del sensor." },
  { id: "imn-jaboncillal", name: "Estación IMN · Jaboncillal (Goicoechea)", zone: "Valle Central", lat: 9.989, lon: -84.028, url: "https://www.imn.ac.cr/especial/estacionJaboncillal.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/jaboncillal.html", coordinateNote: "Ubicación aproximada por localidad (Goicoechea, San José); no es la posición exacta del sensor." },
  { id: "imn-finca-los-macaya", name: "Estación IMN · Finca Los Macaya (Goicoechea)", zone: "Valle Central", lat: 9.98, lon: -84.015, url: "https://www.imn.ac.cr/especial/estacionMacaya.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/macaya.html", coordinateNote: "Ubicación aproximada por localidad (Goicoechea, San José); no es la posición exacta del sensor." },
  { id: "imn-belen", name: "Estación IMN · Belén", zone: "Valle Central", lat: 9.977, lon: -84.186, url: "https://www.imn.ac.cr/especial/estacionBelen.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/belen.html", coordinateNote: "Ubicación aproximada por localidad (Belén, Heredia); no es la posición exacta del sensor." },
  { id: "imn-ciudad-judicial", name: "Estación IMN · Ciudad Judicial (San Joaquín)", zone: "Valle Central", lat: 9.996, lon: -84.155, url: "https://www.imn.ac.cr/especial/estacionJudicial.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/ciudadjudicial.html", coordinateNote: "Ubicación aproximada por localidad (San Joaquín de Flores, Heredia); no es la posición exacta del sensor." },
  { id: "imn-santa-barbara", name: "Estación IMN · Santa Bárbara de Heredia", zone: "Valle Central", lat: 10.039, lon: -84.15, url: "https://www.imn.ac.cr/especial/estacionSTB.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/stabarbara.html", coordinateNote: "Ubicación aproximada por localidad (Santa Bárbara, Heredia); no es la posición exacta del sensor." },
  { id: "imn-santa-lucia", name: "Estación IMN · Santa Lucía de Barva", zone: "Valle Central", lat: 10.028, lon: -84.125, url: "https://www.imn.ac.cr/especial/estacionsantalucia.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/stalucia.html", coordinateNote: "Ubicación aproximada por localidad (Santa Lucía, Barva, Heredia); no es la posición exacta del sensor." },
  { id: "imn-volcan-poas", name: "Estación IMN · Laguna del Volcán Poás", zone: "Valle Central", lat: 10.198, lon: -84.231, url: "https://www.imn.ac.cr/especial/estacionPoas.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/vpoas.html", coordinateNote: "Ubicación aproximada por localidad (laguna del volcán Poás (cumbre, ~2.700 m)); no es la posición exacta del sensor." },
  { id: "imn-aeropuerto-sjo-07", name: "Estación IMN · Aeropuerto Juan Santamaría 07", zone: "Valle Central", lat: 9.9939, lon: -84.2088, url: "https://www.imn.ac.cr/especial/tablas/aijs07.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/aijs07.html", coordinateNote: "Coordenada de referencia del aeropuerto; no representa necesariamente el sensor exacto." },
  { id: "imn-aeropuerto-liberia-07", name: "Estación IMN · Aeropuerto Daniel Oduber 07", zone: "Pacífico Norte", lat: 10.5933, lon: -85.5444, url: "https://www.imn.ac.cr/especial/tablas/lib07.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/lib07.html", coordinateNote: "Coordenada de referencia del aeropuerto; no representa necesariamente el sensor exacto." },
  { id: "imn-sixaola", name: "Estación IMN · Sixaola", zone: "Caribe Sur", lat: 9.5300, lon: -82.6200, url: "https://www.imn.ac.cr/especial/tablas/sixaola.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/sixaola.html", coordinateNote: "Ubicación de referencia de Sixaola, Talamanca; no representa necesariamente el sensor exacto." },
  { id: "imn-guayabob", name: "Estación IMN · ASADA Guayabo (Bagaces)", zone: "Pacífico Norte", lat: 10.7079, lon: -85.2255, url: "https://www.imn.ac.cr/especial/estacionGuayabo.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/guayabob.html", coordinateNote: "Ubicación aproximada por localidad (ASADA Guayabo (Bagaces)); no es la posición exacta del sensor." },
  { id: "imn-aranjuez-pitahaya", name: "Estación IMN · Aranjuez, Pitahaya (Puntarenas)", zone: "Pacífico Norte", lat: 9.9889, lon: -84.8259, url: "https://www.imn.ac.cr/especial/estacionAranjuez.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/aranjuez.html", coordinateNote: "Ubicación aproximada por cantón (Aranjuez, Pitahaya (Puntarenas)); el sensor puede estar a varios kilómetros." },
  { id: "imn-sardinal", name: "Estación IMN · ASADA Artola (Sardinal, Carrillo)", zone: "Pacífico Norte", lat: 10.5106, lon: -85.6814, url: "https://www.imn.ac.cr/especial/estacionSardinal.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/sardinal.html", coordinateNote: "Ubicación aproximada por localidad (ASADA Artola (Sardinal, Carrillo)); no es la posición exacta del sensor." },
  { id: "imn-pilangosta", name: "Estación IMN · ASADA Pilangosta (Hojancha)", zone: "Pacífico Norte", lat: 10.0276, lon: -85.4016, url: "https://www.imn.ac.cr/especial/estacionPilangosta.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/pilangosta.html", coordinateNote: "Ubicación aproximada por localidad (ASADA Pilangosta (Hojancha)); no es la posición exacta del sensor." },
  { id: "imn-stamarta", name: "Estación IMN · ASADA Santa Marta (Hojancha)", zone: "Pacífico Norte", lat: 10.045, lon: -85.37, url: "https://www.imn.ac.cr/especial/estacionStaMarta.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/stamarta.html", coordinateNote: "Ubicación aproximada por cantón (ASADA Santa Marta (Hojancha)); el sensor puede estar a varios kilómetros." },
  { id: "imn-garza", name: "Estación IMN · Barco Quebrado, Garza (Nosara)", zone: "Pacífico Norte", lat: 9.9022, lon: -85.5893, url: "https://www.imn.ac.cr/especial/estacionGarza.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/garza.html", coordinateNote: "Ubicación aproximada por localidad (Barco Quebrado, Garza (Nosara)); no es la posición exacta del sensor." },
  { id: "imn-huacalito", name: "Estación IMN · Cerro Huacalito (Carrillo)", zone: "Pacífico Norte", lat: 10.4333, lon: -85.6167, url: "https://www.imn.ac.cr/especial/estacionHuacalito.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/huacalito.html", coordinateNote: "Ubicación aproximada por cantón (Cerro Huacalito (Carrillo)); el sensor puede estar a varios kilómetros." },
  { id: "imn-copalchi", name: "Estación IMN · Copalchí (Peñas Blancas)", zone: "Pacífico Norte", lat: 10.116, lon: -84.669, url: "https://www.imn.ac.cr/especial/estacionCopalchi.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/copalchi.html", coordinateNote: "Ubicación aproximada por cantón (Copalchí (Peñas Blancas)); el sensor puede estar a varios kilómetros." },
  { id: "imn-bijagua", name: "Estación IMN · Coopeguanacaste, Bijagua (Upala)", zone: "Pacífico Norte", lat: 10.7167, lon: -85.0333, url: "https://www.imn.ac.cr/especial/estacionBijagua.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/bijagua.html", coordinateNote: "Ubicación aproximada por localidad (Coopeguanacaste, Bijagua (Upala)); no es la posición exacta del sensor." },
  { id: "imn-puravida", name: "Estación IMN · Dulce Nombre (Nicoya)", zone: "Pacífico Norte", lat: 10.15, lon: -85.45, url: "https://www.imn.ac.cr/especial/estacionPuraVida.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/puravida.html", coordinateNote: "Ubicación aproximada por cantón (Dulce Nombre (Nicoya)); el sensor puede estar a varios kilómetros." },
  { id: "imn-paloverde", name: "Estación IMN · El Corral, Palo Verde", zone: "Pacífico Norte", lat: 10.35, lon: -85.34, url: "https://www.imn.ac.cr/especial/estacionpaloverde.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/paloverde.html", coordinateNote: "Ubicación aproximada por localidad (El Corral, Palo Verde); no es la posición exacta del sensor." },
  { id: "imn-laceiba", name: "Estación IMN · Finca La Ceiba (Nicoya)", zone: "Pacífico Norte", lat: 10.16, lon: -85.47, url: "https://www.imn.ac.cr/especial/estacionLaCeiba.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/laceiba.html", coordinateNote: "Ubicación aproximada por cantón (Finca La Ceiba (Nicoya)); el sensor puede estar a varios kilómetros." },
  { id: "imn-mojica", name: "Estación IMN · Hacienda Mojica (Bagaces)", zone: "Pacífico Norte", lat: 10.4054, lon: -85.196, url: "https://www.imn.ac.cr/especial/estacionMojica.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/mojica.html", coordinateNote: "Ubicación aproximada por localidad (Hacienda Mojica (Bagaces)); no es la posición exacta del sensor." },
  { id: "imn-taboga", name: "Estación IMN · Hacienda Taboga (Cañas)", zone: "Pacífico Norte", lat: 10.3504, lon: -85.178, url: "https://www.imn.ac.cr/especial/estacionTaboga.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/taboga.html", coordinateNote: "Ubicación aproximada por localidad (Hacienda Taboga (Cañas)); no es la posición exacta del sensor." },
  { id: "imn-lacruz", name: "Estación IMN · La Cruz (Guanacaste)", zone: "Pacífico Norte", lat: 11.0738, lon: -85.6327, url: "https://www.imn.ac.cr/especial/estacionLaCruz.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/lacruz.html", coordinateNote: "Ubicación aproximada por localidad (La Cruz (Guanacaste)); no es la posición exacta del sensor." },
  { id: "imn-mangarica", name: "Estación IMN · Mangarica (Liberia)", zone: "Pacífico Norte", lat: 10.6352, lon: -85.4378, url: "https://www.imn.ac.cr/especial/estacionMangarica.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/mangarica.html", coordinateNote: "Ubicación aproximada por cantón (Mangarica (Liberia)); el sensor puede estar a varios kilómetros." },
  { id: "imn-maritza", name: "Estación IMN · Maritza, Volcán Orosi", zone: "Pacífico Norte", lat: 10.97, lon: -85.5, url: "https://www.imn.ac.cr/especial/estacionMaritza.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/maritza.html", coordinateNote: "Ubicación aproximada por localidad (Maritza, Volcán Orosi); no es la posición exacta del sensor." },
  { id: "imn-guinea", name: "Estación IMN · Miel, La Guinea (Carrillo)", zone: "Pacífico Norte", lat: 10.4, lon: -85.55, url: "https://www.imn.ac.cr/especial/estacionlaGuinea.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/guinea.html", coordinateNote: "Ubicación aproximada por cantón (Miel, La Guinea (Carrillo)); el sensor puede estar a varios kilómetros." },
  { id: "imn-oroceiba", name: "Estación IMN · Oroceiba (Orotina)", zone: "Pacífico Norte", lat: 9.9119, lon: -84.5234, url: "https://www.imn.ac.cr/especial/estacionOroceiba.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/oroceiba.html", coordinateNote: "Ubicación aproximada por cantón (Oroceiba (Orotina)); el sensor puede estar a varios kilómetros." },
  { id: "imn-nicoya", name: "Estación IMN · Nicoya", zone: "Pacífico Norte", lat: 10.1504, lon: -85.4509, url: "https://www.imn.ac.cr/especial/estacionNicoya.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/nicoya.html", coordinateNote: "Ubicación aproximada por localidad (Nicoya); no es la posición exacta del sensor." },
  { id: "imn-montezuma", name: "Estación IMN · Palo Alto, Montezuma (Cañas)", zone: "Pacífico Norte", lat: 10.4, lon: -85.12, url: "https://www.imn.ac.cr/especial/estacionMontezuma.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/montezuma.html", coordinateNote: "Ubicación aproximada por cantón (Palo Alto, Montezuma (Cañas)); el sensor puede estar a varios kilómetros." },
  { id: "imn-paquera", name: "Estación IMN · Paquera", zone: "Pacífico Norte", lat: 9.8201, lon: -84.9351, url: "https://www.imn.ac.cr/especial/estacionPaquera.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/paquera.html", coordinateNote: "Ubicación aproximada por localidad (Paquera); no es la posición exacta del sensor." },
  { id: "imn-negritos", name: "Estación IMN · Puesto Negritos, P.N. Palo Verde", zone: "Pacífico Norte", lat: 10.33, lon: -85.37, url: "https://www.imn.ac.cr/especial/estacionNegritos.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/negritos.html", coordinateNote: "Ubicación aproximada por localidad (Puesto Negritos, P.N. Palo Verde); no es la posición exacta del sensor." },
  { id: "imn-puntarenas", name: "Estación IMN · Puntarenas", zone: "Pacífico Norte", lat: 9.9769, lon: -84.8379, url: "https://www.imn.ac.cr/especial/estacionPuntarenas.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/puntarenas.html", coordinateNote: "Ubicación aproximada por localidad (Puntarenas); no es la posición exacta del sensor." },
  { id: "imn-cipanci", name: "Estación IMN · Refugio Cipanci (Cañas)", zone: "Pacífico Norte", lat: 10.4311, lon: -85.0982, url: "https://www.imn.ac.cr/especial/estacionCipanci.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/cipanci.html", coordinateNote: "Ubicación aproximada por cantón (Refugio Cipanci (Cañas)); el sensor puede estar a varios kilómetros." },
  { id: "imn-pinilla", name: "Estación IMN · San José, Pinilla (Santa Cruz)", zone: "Pacífico Norte", lat: 10.27, lon: -85.74, url: "https://www.imn.ac.cr/especial/estacionPinilla.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/pinilla.html", coordinateNote: "Ubicación aproximada por localidad (San José, Pinilla (Santa Cruz)); no es la posición exacta del sensor." },
  { id: "imn-sanmateo", name: "Estación IMN · San Mateo", zone: "Pacífico Norte", lat: 9.9363, lon: -84.522, url: "https://www.imn.ac.cr/especial/estacionSanMateo.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/sanmateo.html", coordinateNote: "Ubicación aproximada por localidad (San Mateo); no es la posición exacta del sensor." },
  { id: "imn-stacecilia", name: "Estación IMN · Santa Cecilia (La Cruz)", zone: "Pacífico Norte", lat: 11.0629, lon: -85.4139, url: "https://www.imn.ac.cr/especial/estacionStacecilia.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/stacecilia.html", coordinateNote: "Ubicación aproximada por localidad (Santa Cecilia (La Cruz)); no es la posición exacta del sensor." },
  { id: "imn-staelena", name: "Estación IMN · Santa Elena (La Cruz)", zone: "Pacífico Norte", lat: 11.0, lon: -85.58, url: "https://www.imn.ac.cr/especial/estacionStaElena.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/staelena.html", coordinateNote: "Ubicación aproximada por cantón (Santa Elena (La Cruz)); el sensor puede estar a varios kilómetros." },
  { id: "imn-nandayure", name: "Estación IMN · Santa Rita (Nandayure)", zone: "Pacífico Norte", lat: 10.0, lon: -85.25, url: "https://www.imn.ac.cr/especial/estacionNandayure.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/nandayure.html", coordinateNote: "Ubicación aproximada por cantón (Santa Rita (Nandayure)); el sensor puede estar a varios kilómetros." },
  { id: "imn-santarosa", name: "Estación IMN · Santa Rosa (P.N. Santa Rosa)", zone: "Pacífico Norte", lat: 10.84, lon: -85.619, url: "https://www.imn.ac.cr/especial/estacionstarosa.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/santarosa.html", coordinateNote: "Ubicación aproximada por localidad (Santa Rosa (P.N. Santa Rosa)); no es la posición exacta del sensor." },
  { id: "imn-sitiolacruz", name: "Estación IMN · Sitio La Cruz (Bagaces)", zone: "Pacífico Norte", lat: 10.5254, lon: -85.2554, url: "https://www.imn.ac.cr/especial/estacionSitioLaCruz.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/sitiolacruz.html", coordinateNote: "Ubicación aproximada por cantón (Sitio La Cruz (Bagaces)); el sensor puede estar a varios kilómetros." },
  { id: "imn-invenio", name: "Estación IMN · Universidad INVENIO (Cañas)", zone: "Pacífico Norte", lat: 10.4, lon: -85.09, url: "https://www.imn.ac.cr/especial/estacionInvenio.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/invenio.html", coordinateNote: "Ubicación aproximada por cantón (Universidad INVENIO (Cañas)); el sensor puede estar a varios kilómetros." },
  { id: "imn-stacruz", name: "Estación IMN · UCR Santa Cruz", zone: "Pacífico Norte", lat: 10.2605, lon: -85.5851, url: "https://www.imn.ac.cr/especial/estacionStacruz.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/stacruz.html", coordinateNote: "Ubicación aproximada por localidad (UCR Santa Cruz); no es la posición exacta del sensor." },
  { id: "imn-arunachala", name: "Estación IMN · Arunachala (Pérez Zeledón)", zone: "Pacífico Central", lat: 9.37, lon: -83.7, url: "https://www.imn.ac.cr/especial/estacionArunachala.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/arunachala.html", coordinateNote: "Ubicación aproximada por cantón (Arunachala (Pérez Zeledón)); el sensor puede estar a varios kilómetros." },
  { id: "imn-sgabriel", name: "Estación IMN · ASADA San Gabriel (Desamparados)", zone: "Pacífico Central", lat: 9.87, lon: -84.08, url: "https://www.imn.ac.cr/especial/estacionSangabriel.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/sgabriel.html", coordinateNote: "Ubicación aproximada por localidad (ASADA San Gabriel (Desamparados)); no es la posición exacta del sensor." },
  { id: "imn-tarrazu", name: "Estación IMN · El Rodeo (Tarrazú)", zone: "Pacífico Central", lat: 9.66, lon: -84.03, url: "https://www.imn.ac.cr/especial/estacionTarrazu.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/tarrazu.html", coordinateNote: "Ubicación aproximada por cantón (El Rodeo (Tarrazú)); el sensor puede estar a varios kilómetros." },
  { id: "imn-damas", name: "Estación IMN · Finca Damas (Quepos)", zone: "Pacífico Central", lat: 9.4924, lon: -84.2117, url: "https://www.imn.ac.cr/especial/estacionDamas.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/damas.html", coordinateNote: "Ubicación aproximada por localidad (Finca Damas (Quepos)); no es la posición exacta del sensor." },
  { id: "imn-lalucha", name: "Estación IMN · La Lucha (León Cortés)", zone: "Pacífico Central", lat: 9.69, lon: -84.04, url: "https://www.imn.ac.cr/especial/estacionLucha.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/lalucha.html", coordinateNote: "Ubicación aproximada por cantón (La Lucha (León Cortés)); el sensor puede estar a varios kilómetros." },
  { id: "imn-herradura", name: "Estación IMN · Muelle Herradura (Garabito)", zone: "Pacífico Central", lat: 9.66, lon: -84.64, url: "https://www.imn.ac.cr/especial/estacionHerradura.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/herradura.html", coordinateNote: "Ubicación aproximada por localidad (Muelle Herradura (Garabito)); no es la posición exacta del sensor." },
  { id: "imn-altamira", name: "Estación IMN · Altamira (Buenos Aires)", zone: "Pacífico Sur", lat: 9.173, lon: -83.3328, url: "https://www.imn.ac.cr/especial/estacionAltamira.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/altamira.html", coordinateNote: "Ubicación aproximada por cantón (Altamira (Buenos Aires)); el sensor puede estar a varios kilómetros." },
  { id: "imn-giro", name: "Estación IMN · Cafetalera El Giro (San Vito)", zone: "Pacífico Sur", lat: 8.83, lon: -82.99, url: "https://www.imn.ac.cr/especial/estacionGiro.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/giro.html", coordinateNote: "Ubicación aproximada por cantón (Cafetalera El Giro (San Vito)); el sensor puede estar a varios kilómetros." },
  { id: "imn-sanvito", name: "Estación IMN · Cafetalera El Indio (San Vito)", zone: "Pacífico Sur", lat: 8.8208, lon: -82.9709, url: "https://www.imn.ac.cr/especial/estacionSanVito.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/sanvito.html", coordinateNote: "Ubicación aproximada por localidad (Cafetalera El Indio (San Vito)); no es la posición exacta del sensor." },
  { id: "imn-chirripo", name: "Estación IMN · Cerro Chirripó", zone: "Pacífico Sur", lat: 9.4844, lon: -83.489, url: "https://www.imn.ac.cr/especial/estacionChirripo.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/chirripo.html", coordinateNote: "Ubicación aproximada por localidad (Cerro Chirripó); no es la posición exacta del sensor." },
  { id: "imn-coto49", name: "Estación IMN · Coto 49 (Corredores)", zone: "Pacífico Sur", lat: 8.61, lon: -82.96, url: "https://www.imn.ac.cr/especial/estacionCoto49.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/coto49.html", coordinateNote: "Ubicación aproximada por localidad (Coto 49 (Corredores)); no es la posición exacta del sensor." },
  { id: "imn-jimenez", name: "Estación IMN · Finca El Patio, Puerto Jiménez", zone: "Pacífico Sur", lat: 8.5333, lon: -83.3, url: "https://www.imn.ac.cr/especial/estacionJimenez.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/jimenez.html", coordinateNote: "Ubicación aproximada por localidad (Finca El Patio, Puerto Jiménez); no es la posición exacta del sensor." },
  { id: "imn-neotropica", name: "Estación IMN · Fundación Neotrópica (Osa)", zone: "Pacífico Sur", lat: 8.9667, lon: -83.4833, url: "https://www.imn.ac.cr/especial/estacionNeotropica.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/neotropica.html", coordinateNote: "Ubicación aproximada por cantón (Fundación Neotrópica (Osa)); el sensor puede estar a varios kilómetros." },
  { id: "imn-lasbrisas", name: "Estación IMN · Las Brisas, Sabalito (Coto Brus)", zone: "Pacífico Sur", lat: 8.9, lon: -82.82, url: "https://www.imn.ac.cr/especial/estacionLasBrisas.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/lasbrisas.html", coordinateNote: "Ubicación aproximada por localidad (Las Brisas, Sabalito (Coto Brus)); no es la posición exacta del sensor." },
  { id: "imn-laurel", name: "Estación IMN · Laurel (Corredores)", zone: "Pacífico Sur", lat: 8.43, lon: -82.94, url: "https://www.imn.ac.cr/especial/estacionLaurel.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/laurel.html", coordinateNote: "Ubicación aproximada por cantón (Laurel (Corredores)); el sensor puede estar a varios kilómetros." },
  { id: "imn-montecarlo", name: "Estación IMN · Montecarlo (Pérez Zeledón)", zone: "Pacífico Sur", lat: 9.4, lon: -83.65, url: "https://www.imn.ac.cr/especial/estacionMontecarlo.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/montecarlo.html", coordinateNote: "Ubicación aproximada por cantón (Montecarlo (Pérez Zeledón)); el sensor puede estar a varios kilómetros." },
  { id: "imn-museo", name: "Estación IMN · Museo Finca 6 (Osa)", zone: "Pacífico Sur", lat: 8.9514, lon: -83.4747, url: "https://www.imn.ac.cr/especial/estacionMuseo.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/museo.html", coordinateNote: "Ubicación aproximada por localidad (Museo Finca 6 (Osa)); no es la posición exacta del sensor." },
  { id: "imn-pindeco", name: "Estación IMN · PINDECO (Buenos Aires)", zone: "Pacífico Sur", lat: 9.17, lon: -83.33, url: "https://www.imn.ac.cr/especial/estacionPindeco.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/pindeco.html", coordinateNote: "Ubicación aproximada por localidad (PINDECO (Buenos Aires)); no es la posición exacta del sensor." },
  { id: "imn-greggund", name: "Estación IMN · Reserva Biológica Greg Gund (Golfito)", zone: "Pacífico Sur", lat: 8.7, lon: -83.2, url: "https://www.imn.ac.cr/especial/estacionGreggund.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/greggund.html", coordinateNote: "Ubicación aproximada por cantón (Reserva Biológica Greg Gund (Golfito)); el sensor puede estar a varios kilómetros." },
  { id: "imn-rioclaro", name: "Estación IMN · Río Claro (Golfito)", zone: "Pacífico Sur", lat: 8.69, lon: -83.07, url: "https://www.imn.ac.cr/especial/estacionRioclaro.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/rioclaro.html", coordinateNote: "Ubicación aproximada por localidad (Río Claro (Golfito)); no es la posición exacta del sensor." },
  { id: "imn-aeropzn", name: "Estación IMN · Aeródromo Zona Norte (San Carlos)", zone: "Zona Norte", lat: 10.3231, lon: -84.4272, url: "https://www.imn.ac.cr/especial/estacionAeropzn.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/aeropzn.html", coordinateNote: "Ubicación aproximada por cantón (Aeródromo Zona Norte (San Carlos)); el sensor puede estar a varios kilómetros." },
  { id: "imn-fortuna", name: "Estación IMN · ADIFORT, La Fortuna (San Carlos)", zone: "Zona Norte", lat: 10.4679, lon: -84.6427, url: "https://www.imn.ac.cr/especial/estacionfortuna.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/fortuna.html", coordinateNote: "Ubicación aproximada por localidad (ADIFORT, La Fortuna (San Carlos)); no es la posición exacta del sensor." },
  { id: "imn-guatuso", name: "Estación IMN · ASADA San Rafael de Guatuso", zone: "Zona Norte", lat: 10.6667, lon: -84.8167, url: "https://www.imn.ac.cr/especial/estacionGuatuso.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/guatuso.html", coordinateNote: "Ubicación aproximada por localidad (ASADA San Rafael de Guatuso); no es la posición exacta del sensor." },
  { id: "imn-balsa", name: "Estación IMN · Balsa (San Ramón)", zone: "Zona Norte", lat: 10.1728, lon: -84.5017, url: "https://www.imn.ac.cr/especial/estacionBalsa.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/balsa.html", coordinateNote: "Ubicación aproximada por localidad (Balsa (San Ramón)); no es la posición exacta del sensor." },
  { id: "imn-betania", name: "Estación IMN · Betania, Cutris (San Carlos)", zone: "Zona Norte", lat: 10.48, lon: -84.33, url: "https://www.imn.ac.cr/especial/estacionBetania.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/betania.html", coordinateNote: "Ubicación aproximada por cantón (Betania, Cutris (San Carlos)); el sensor puede estar a varios kilómetros." },
  { id: "imn-pvsarapiqui", name: "Estación IMN · Comando Puerto Viejo (Sarapiquí)", zone: "Zona Norte", lat: 10.456, lon: -84.007, url: "https://www.imn.ac.cr/especial/estacionSarapiqui.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/pvsarapiqui.html", coordinateNote: "Ubicación aproximada por localidad (Comando Puerto Viejo (Sarapiquí)); no es la posición exacta del sensor." },
  { id: "imn-hidroelectrica", name: "Estación IMN · Hidroeléctrica El General (Sarapiquí)", zone: "Zona Norte", lat: 10.4833, lon: -84.0167, url: "https://www.imn.ac.cr/especial/estacionHidroelectrica.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/hidroelectrica.html", coordinateNote: "Ubicación aproximada por cantón (Hidroeléctrica El General (Sarapiquí)); el sensor puede estar a varios kilómetros." },
  { id: "imn-tirimbina", name: "Estación IMN · El Bosque, Río Tirimbina (Sarapiquí)", zone: "Zona Norte", lat: 10.416, lon: -84.12, url: "https://www.imn.ac.cr/especial/estacionTirimbina.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/tirimbina.html", coordinateNote: "Ubicación aproximada por localidad (El Bosque, Río Tirimbina (Sarapiquí)); no es la posición exacta del sensor." },
  { id: "imn-brasilia", name: "Estación IMN · Finca Brasilia (Upala)", zone: "Zona Norte", lat: 10.85, lon: -85.0, url: "https://www.imn.ac.cr/especial/estacionBrasilia.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/brasilia.html", coordinateNote: "Ubicación aproximada por cantón (Finca Brasilia (Upala)); el sensor puede estar a varios kilómetros." },
  { id: "imn-pozoazul", name: "Estación IMN · Hotel Pozo Azul (Sarapiquí)", zone: "Zona Norte", lat: 10.37, lon: -84.17, url: "https://www.imn.ac.cr/especial/estacionPozoazul.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/pozoazul.html", coordinateNote: "Ubicación aproximada por cantón (Hotel Pozo Azul (Sarapiquí)); el sensor puede estar a varios kilómetros." },
  { id: "imn-vblanca", name: "Estación IMN · Hotel Villa Blanca (San Ramón)", zone: "Zona Norte", lat: 10.215, lon: -84.517, url: "https://www.imn.ac.cr/especial/estacionVblanca.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/vblanca.html", coordinateNote: "Ubicación aproximada por localidad (Hotel Villa Blanca (San Ramón)); no es la posición exacta del sensor." },
  { id: "imn-larebusca", name: "Estación IMN · La Rebusca (Sarapiquí)", zone: "Zona Norte", lat: 10.4953, lon: -84.0027, url: "https://www.imn.ac.cr/especial/estacionRebusca.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/larebusca.html", coordinateNote: "Ubicación aproximada por cantón (La Rebusca (Sarapiquí)); el sensor puede estar a varios kilómetros." },
  { id: "imn-lasdelicias", name: "Estación IMN · Las Delicias (San Carlos)", zone: "Zona Norte", lat: 10.3, lon: -84.45, url: "https://www.imn.ac.cr/especial/estacionDelicias.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/lasdelicias.html", coordinateNote: "Ubicación aproximada por cantón (Las Delicias (San Carlos)); el sensor puede estar a varios kilómetros." },
  { id: "imn-loschiles", name: "Estación IMN · Los Chiles", zone: "Zona Norte", lat: 11.0325, lon: -84.7154, url: "https://www.imn.ac.cr/especial/estacionChiles.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/loschiles.html", coordinateNote: "Ubicación aproximada por localidad (Los Chiles); no es la posición exacta del sensor." },
  { id: "imn-sanvicente", name: "Estación IMN · San Vicente, Ciudad Quesada", zone: "Zona Norte", lat: 10.33, lon: -84.42, url: "https://www.imn.ac.cr/especial/estacionSanVicente.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/sanvicente.html", coordinateNote: "Ubicación aproximada por localidad (San Vicente, Ciudad Quesada); no es la posición exacta del sensor." },
  { id: "imn-sangerardo", name: "Estación IMN · San Gerardo (Sarapiquí)", zone: "Zona Norte", lat: 10.4163, lon: -84.1613, url: "https://www.imn.ac.cr/especial/estacionSanGerardo.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/sangerardo.html", coordinateNote: "Ubicación aproximada por localidad (San Gerardo (Sarapiquí)); no es la posición exacta del sensor." },
  { id: "imn-upala", name: "Estación IMN · Upala", zone: "Zona Norte", lat: 10.8991, lon: -85.0137, url: "https://www.imn.ac.cr/especial/estacionupala.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/upala.html", coordinateNote: "Ubicación aproximada por localidad (Upala); no es la posición exacta del sensor." },
  { id: "imn-tenorio", name: "Estación IMN · Volcán Tenorio", zone: "Zona Norte", lat: 10.67, lon: -85.02, url: "https://www.imn.ac.cr/especial/estacionTenorio.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/tenorio.html", coordinateNote: "Ubicación aproximada por localidad (Volcán Tenorio); no es la posición exacta del sensor." },
  { id: "imn-aitbp09", name: "Estación IMN · Aeropuerto Tobías Bolaños (Pavas)", zone: "Valle Central", lat: 9.9571, lon: -84.1398, url: "https://www.imn.ac.cr/especial/estacionAitbp09.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/aitbp09.html", coordinateNote: "Ubicación aproximada por localidad (Aeropuerto Tobías Bolaños (Pavas)); no es la posición exacta del sensor." },
  { id: "imn-alfredovolio", name: "Estación IMN · Alfredo Volio Mata (Cartago)", zone: "Valle Central", lat: 9.8637, lon: -83.9195, url: "https://www.imn.ac.cr/especial/estacionAlfredoVolio.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/alfredovolio.html", coordinateNote: "Ubicación aproximada por localidad (Alfredo Volio Mata (Cartago)); no es la posición exacta del sensor." },
  { id: "imn-barrancas", name: "Estación IMN · Barrancas (El Guarco)", zone: "Valle Central", lat: 9.8332, lon: -83.9668, url: "https://www.imn.ac.cr/especial/estacionBarrancas.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/barrancas.html", coordinateNote: "Ubicación aproximada por localidad (Barrancas (El Guarco)); no es la posición exacta del sensor." },
  { id: "imn-burio", name: "Estación IMN · Cerro Burío (Aserrí)", zone: "Valle Central", lat: 9.8614, lon: -84.0927, url: "https://www.imn.ac.cr/especial/estacionBurio.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/burio.html", coordinateNote: "Ubicación aproximada por localidad (Cerro Burío (Aserrí)); no es la posición exacta del sensor." },
  { id: "imn-chitaria", name: "Estación IMN · Cerro Chitaria (Santa Ana)", zone: "Valle Central", lat: 9.9326, lon: -84.1826, url: "https://www.imn.ac.cr/especial/estacionchitaria.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/chitaria.html", coordinateNote: "Ubicación aproximada por localidad (Cerro Chitaria (Santa Ana)); no es la posición exacta del sensor." },
  { id: "imn-juco", name: "Estación IMN · Cerro Jucó (Paraíso)", zone: "Valle Central", lat: 9.8386, lon: -83.8665, url: "https://www.imn.ac.cr/especial/estacionJuco.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/juco.html", coordinateNote: "Ubicación aproximada por cantón (Cerro Jucó (Paraíso)); el sensor puede estar a varios kilómetros." },
  { id: "imn-ciudadninos", name: "Estación IMN · Ciudad de los Niños (Cartago)", zone: "Valle Central", lat: 9.88, lon: -83.93, url: "https://www.imn.ac.cr/especial/estacionCiudadninos.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/ciudadninos.html", coordinateNote: "Ubicación aproximada por cantón (Ciudad de los Niños (Cartago)); el sensor puede estar a varios kilómetros." },
  { id: "imn-munistaana1", name: "Estación IMN · CRRV, Plantel Municipal (Santa Ana)", zone: "Valle Central", lat: 9.9436, lon: -84.1706, url: "https://www.imn.ac.cr/especial/estacionMuniStaAna.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/munistaana1.html", coordinateNote: "Ubicación aproximada por cantón (CRRV, Plantel Municipal (Santa Ana)); el sensor puede estar a varios kilómetros." },
  { id: "imn-munistaana2", name: "Estación IMN · Residencial Bosques (Santa Ana)", zone: "Valle Central", lat: 9.938, lon: -84.175, url: "https://www.imn.ac.cr/especial/estacionMuniStaAnaBosques.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/munistaana2.html", coordinateNote: "Ubicación aproximada por cantón (Residencial Bosques (Santa Ana)); el sensor puede estar a varios kilómetros." },
  { id: "imn-munistaana4", name: "Estación IMN · Residencial Paraíso, Piedades (Santa Ana)", zone: "Valle Central", lat: 9.915, lon: -84.2, url: "https://www.imn.ac.cr/especial/estacionMuniStaAnaParaiso.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/munistaana4.html", coordinateNote: "Ubicación aproximada por localidad (Residencial Paraíso, Piedades (Santa Ana)); no es la posición exacta del sensor." },
  { id: "imn-dnombre", name: "Estación IMN · Dulce Nombre (Cartago)", zone: "Valle Central", lat: 9.878, lon: -83.965, url: "https://www.imn.ac.cr/especial/estacionLindaVistadn.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/dnombre.html", coordinateNote: "Ubicación aproximada por localidad (Dulce Nombre (Cartago)); no es la posición exacta del sensor." },
  { id: "imn-loslotes", name: "Estación IMN · Finca Los Lotes (La Unión)", zone: "Valle Central", lat: 9.9, lon: -83.983, url: "https://www.imn.ac.cr/especial/estacionLoslotes.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/loslotes.html", coordinateNote: "Ubicación aproximada por cantón (Finca Los Lotes (La Unión)); el sensor puede estar a varios kilómetros." },
  { id: "imn-iztaru", name: "Estación IMN · Iztarú (La Unión)", zone: "Valle Central", lat: 9.95, lon: -83.94, url: "https://www.imn.ac.cr/especial/estacionIztaru.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/iztaru.html", coordinateNote: "Ubicación aproximada por cantón (Iztarú (La Unión)); el sensor puede estar a varios kilómetros." },
  { id: "imn-llanogrande", name: "Estación IMN · Llano Grande (Cartago)", zone: "Valle Central", lat: 9.9393, lon: -83.9088, url: "https://www.imn.ac.cr/especial/estacionLlanogrande.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/llanogrande.html", coordinateNote: "Ubicación aproximada por localidad (Llano Grande (Cartago)); no es la posición exacta del sensor." },
  { id: "imn-patio", name: "Estación IMN · Patio de Agua (Coronado)", zone: "Valle Central", lat: 9.9788, lon: -83.995, url: "https://www.imn.ac.cr/especial/estacionPatio.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/patio.html", coordinateNote: "Ubicación aproximada por cantón (Patio de Agua (Coronado)); el sensor puede estar a varios kilómetros." },
  { id: "imn-pacayas", name: "Estación IMN · Pacayas (Alvarado)", zone: "Valle Central", lat: 9.942, lon: -83.818, url: "https://www.imn.ac.cr/especial/estacionPacayas.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/pacayas.html", coordinateNote: "Ubicación aproximada por localidad (Pacayas (Alvarado)); no es la posición exacta del sensor." },
  { id: "imn-ochomogo", name: "Estación IMN · RECOPE Ochomogo (Cartago)", zone: "Valle Central", lat: 9.8887, lon: -83.9387, url: "https://www.imn.ac.cr/especial/estacionOchomogo.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/ochomogo.html", coordinateNote: "Ubicación aproximada por localidad (RECOPE Ochomogo (Cartago)); no es la posición exacta del sensor." },
  { id: "imn-potrerocerrado", name: "Estación IMN · Sartalillo, Potrero Cerrado (Oreamuno)", zone: "Valle Central", lat: 9.96, lon: -83.89, url: "https://www.imn.ac.cr/especial/estacionPotrero.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/potrerocerrado.html", coordinateNote: "Ubicación aproximada por localidad (Sartalillo, Potrero Cerrado (Oreamuno)); no es la posición exacta del sensor." },
  { id: "imn-utn", name: "Estación IMN · UTN, Balsa de Atenas", zone: "Valle Central", lat: 9.9749, lon: -84.3789, url: "https://www.imn.ac.cr/especial/estacionUTN.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/utn.html", coordinateNote: "Ubicación aproximada por localidad (UTN, Balsa de Atenas); no es la posición exacta del sensor." },
  { id: "imn-virazu", name: "Estación IMN · Volcán Irazú", zone: "Valle Central", lat: 9.9793, lon: -83.852, url: "https://www.imn.ac.cr/especial/estacionVirazu.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/virazu.html", coordinateNote: "Ubicación aproximada por localidad (Volcán Irazú); no es la posición exacta del sensor." },
  { id: "imn-cantagallo", name: "Estación IMN · Cantagallo (Pococí)", zone: "Caribe Norte", lat: 10.2297, lon: -83.7703, url: "https://www.imn.ac.cr/especial/estacionCantagallo.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/cantagallo.html", coordinateNote: "Ubicación aproximada por cantón (Cantagallo (Pococí)); el sensor puede estar a varios kilómetros." },
  { id: "imn-roxana", name: "Estación IMN · Caramba Farms, Roxana (Pococí)", zone: "Caribe Norte", lat: 10.23, lon: -83.7, url: "https://www.imn.ac.cr/especial/estacionRoxana.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/roxana.html", coordinateNote: "Ubicación aproximada por localidad (Caramba Farms, Roxana (Pococí)); no es la posición exacta del sensor." },
  { id: "imn-earth", name: "Estación IMN · EARTH (Guácimo)", zone: "Caribe Norte", lat: 10.2129, lon: -83.6879, url: "https://www.imn.ac.cr/especial/estacionearth.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/earth.html", coordinateNote: "Ubicación aproximada por localidad (EARTH (Guácimo)); no es la posición exacta del sensor." },
  { id: "imn-frutadepan", name: "Estación IMN · Fruta de Pan (Pococí)", zone: "Caribe Norte", lat: 10.25, lon: -83.65, url: "https://www.imn.ac.cr/especial/estacionFrutadePan.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/frutadepan.html", coordinateNote: "Ubicación aproximada por cantón (Fruta de Pan (Pococí)); el sensor puede estar a varios kilómetros." },
  { id: "imn-guapiles", name: "Estación IMN · Pococí, Guápiles", zone: "Caribe Norte", lat: 10.2167, lon: -83.7833, url: "https://www.imn.ac.cr/especial/estacionGuapiles.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/guapiles.html", coordinateNote: "Ubicación aproximada por localidad (Pococí, Guápiles); no es la posición exacta del sensor." },
  { id: "imn-rainforest", name: "Estación IMN · Rain Forest, Braulio Carrillo", zone: "Caribe Norte", lat: 10.17, lon: -83.94, url: "https://www.imn.ac.cr/especial/estacionRainforest.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/rainforest.html", coordinateNote: "Ubicación aproximada por localidad (Rain Forest, Braulio Carrillo); no es la posición exacta del sensor." },
  { id: "imn-aeroplimon", name: "Estación IMN · Aeropuerto de Limón", zone: "Caribe Sur", lat: 9.9575, lon: -83.0219, url: "https://www.imn.ac.cr/especial/estacionlimon.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/aeroplimon.html", coordinateNote: "Ubicación aproximada por localidad (Aeropuerto de Limón); no es la posición exacta del sensor." },
  { id: "imn-catie", name: "Estación IMN · CATIE (Turrialba)", zone: "Caribe Sur", lat: 9.892, lon: -83.654, url: "https://www.imn.ac.cr/especial/estacionCatie.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/catie.html", coordinateNote: "Ubicación aproximada por localidad (CATIE (Turrialba)); no es la posición exacta del sensor." },
  { id: "imn-turrialba", name: "Estación IMN · Turrialba Centro", zone: "Caribe Sur", lat: 9.904, lon: -83.683, url: "https://www.imn.ac.cr/especial/estacionturri.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/turrialba.html", coordinateNote: "Ubicación aproximada por localidad (Turrialba Centro); no es la posición exacta del sensor." },
  { id: "imn-gavilancanta", name: "Estación IMN · Gavilán Canta, Bratsi (Talamanca)", zone: "Caribe Sur", lat: 9.5894, lon: -82.9823, url: "https://www.imn.ac.cr/especial/estacionGavilanCanta.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/gavilancanta.html", coordinateNote: "Ubicación aproximada por localidad (Gavilán Canta, Bratsi (Talamanca)); no es la posición exacta del sensor." },
  { id: "imn-hitoy", name: "Estación IMN · Hitoy Cerere", zone: "Caribe Sur", lat: 9.67, lon: -83.02, url: "https://www.imn.ac.cr/especial/estacionHitoy.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/hitoy.html", coordinateNote: "Ubicación aproximada por localidad (Hitoy Cerere); no es la posición exacta del sensor." },
  { id: "imn-manzanillo", name: "Estación IMN · Manzanillo (Talamanca)", zone: "Caribe Sur", lat: 9.6323, lon: -82.6574, url: "https://www.imn.ac.cr/especial/estacionManzanillo.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/manzanillo.html", coordinateNote: "Ubicación aproximada por localidad (Manzanillo (Talamanca)); no es la posición exacta del sensor." },
  { id: "imn-marialuisa", name: "Estación IMN · María Luisa, Río Banano", zone: "Caribe Sur", lat: 9.9003, lon: -83.091, url: "https://www.imn.ac.cr/especial/estacionMariaLuisa.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/marialuisa.html", coordinateNote: "Ubicación aproximada por localidad (María Luisa, Río Banano); no es la posición exacta del sensor." },
  { id: "imn-juanvinas", name: "Estación IMN · Maravilla, Juan Viñas", zone: "Caribe Sur", lat: 9.894, lon: -83.7454, url: "https://www.imn.ac.cr/especial/estacionJuanVinas.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/juanvinas.html", coordinateNote: "Ubicación aproximada por localidad (Maravilla, Juan Viñas); no es la posición exacta del sensor." },
  { id: "imn-guayabo", name: "Estación IMN · Monumento Nacional Guayabo", zone: "Caribe Sur", lat: 9.9733, lon: -83.6928, url: "https://www.imn.ac.cr/especial/estacionMGuayabo.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/guayabo.html", coordinateNote: "Ubicación aproximada por localidad (Monumento Nacional Guayabo); no es la posición exacta del sensor." },
  { id: "imn-ptovargas", name: "Estación IMN · Puerto Vargas (Cahuita)", zone: "Caribe Sur", lat: 9.737, lon: -82.813, url: "https://www.imn.ac.cr/especial/estacionPtovargas.html", tableUrl: "https://www.imn.ac.cr/especial/tablas/ptovargas.html", coordinateNote: "Ubicación aproximada por localidad (Puerto Vargas (Cahuita)); no es la posición exacta del sensor." },
  { id: "ucr-sanramon", name: "Estación UCR · Sede Occidente (San Ramón)", zone: "Valle Central Oeste", lat: 10.0877, lon: -84.4730, url: "https://tooji.cigefi.ucr.ac.cr/estaciones/SanRamon/Current_Vantage_Pro_Plus.htm", tableUrl: "https://tooji.cigefi.ucr.ac.cr/estaciones/SanRamon/Current_Vantage_Pro_Plus.htm", coordinateNote: "Ubicación aproximada de la localidad; no es la posición exacta del sensor." },
  { id: "ucr-piro", name: "Estación UCR · Piro (Osa)", zone: "Pacífico Sur", lat: 8.4200, lon: -83.3200, url: "https://tooji.cigefi.ucr.ac.cr/estaciones/Piro/Current_Vantage_Pro_Plus.htm", tableUrl: "https://tooji.cigefi.ucr.ac.cr/estaciones/Piro/Current_Vantage_Pro_Plus.htm", coordinateNote: "Ubicación aproximada de la localidad; no es la posición exacta del sensor." },
  { id: "ucr-siquirres", name: "Estación UCR · Siquirres", zone: "Caribe", lat: 10.0975, lon: -83.5075, url: "https://tooji.cigefi.ucr.ac.cr/estaciones/Siquirres/Current_Vantage_Pro_Plus.htm", tableUrl: "https://tooji.cigefi.ucr.ac.cr/estaciones/Siquirres/Current_Vantage_Pro_Plus.htm", coordinateNote: "Ubicación aproximada de la localidad; no es la posición exacta del sensor." },
  { id: "ucr-sanluis", name: "Estación UCR · Reserva Biológica San Luis (Monteverde)", zone: "Pacífico Norte", lat: 10.2830, lon: -84.7870, url: "https://tooji.cigefi.ucr.ac.cr/estaciones/SanLuis/", tableUrl: "https://tooji.cigefi.ucr.ac.cr/estaciones/SanLuis/", coordinateNote: "Ubicación aproximada de la localidad; no es la posición exacta del sensor." },
];

let homeLocation = null;
let locationRequestInProgress = false;
let destinationLocation = null;
let homeWeatherData = null;
let destinationWeatherData = null;

let map = null;
let mapReady = false;
let homeMarker = null;
let destinationMarker = null;

let radarMetadata = null;
let radarFrames = [];
const savedRadarSource = localStorage.getItem(SOURCE_STORAGE_KEY);
let radarSourceKey = "librewxr";
// "raintrack" = capa propia de lluvia medida por las estaciones del IMN (ver ratelayer.js).
let ownRainSelected = true;
const savedLibrewxrColor = Number(localStorage.getItem(LIBREWXR_COLOR_STORAGE_KEY));
let librewxrColorScheme = LIBREWXR_PALETTES.includes(savedLibrewxrColor) ? savedLibrewxrColor : 10;
let radarFrameIndex = 0;
let radarPlayTimer = null;
let weatherRefreshTimer = null;
let imnRefreshTimer = null;
let cameraMarkers = [];
let activeMapDetailMarker = null;
let skylinePreviewRefreshTimer = null;
let cameraMonitorData = null;
let cameraMonitorTimer = null;
const dismissedCameraAlertIds = new Set();

let routeMode = "saved";
let routeWorkLocation = null;
let routeTemporaryDestination = null;
let routePickMode = null;
let routeStartMarker = null;
let routeEndMarker = null;
let routeIsVisible = false;
let routeDirection = new Date().getHours() < 12 ? "outbound" : "return"; // por la mañana va, por la tarde vuelve
let routeDepartMin = 0;
let routeWorkEditing = false;

try {
  const savedWork = JSON.parse(localStorage.getItem(ROUTE_WORK_STORAGE_KEY) || "null");
  if (savedWork && Number.isFinite(Number(savedWork.lat)) && Number.isFinite(Number(savedWork.lon))) {
    routeWorkLocation = {
      name: String(savedWork.name || "Trabajo"),
      lat: Number(savedWork.lat),
      lon: Number(savedWork.lon),
      detail: String(savedWork.detail || "Destino laboral guardado")
    };
  }
} catch (error) {
  console.warn("No se pudo leer el destino laboral guardado:", error);
}

const $ = (id) => document.getElementById(id);

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

// Solo permite enlaces http(s); cualquier otro esquema (p. ej. javascript:) se descarta.
function safeHttpUrl(value, fallback = "") {
  try {
    const url = new URL(String(value ?? ""), window.location.href);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : fallback;
  } catch (error) {
    return fallback;
  }
}

function setSystemStatus(message, kind = "ok") {
  const el = $("systemStatus");
  el.innerHTML = '<span class="status-dot"></span><span class="status-text">' + escapeHtml(message) + "</span>";
  el.title = message;
  el.setAttribute("aria-label", message);
  el.style.color = kind === "error" ? "#fca5a5" : kind === "loading" ? "#7dd3fc" : "#4ade80";
  el.style.background = kind === "error" ? "rgba(127,29,29,.35)" : kind === "loading" ? "rgba(7,89,133,.35)" : "rgba(22,60,54,.8)";
}

async function fetchJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("Respuesta HTTP " + response.status);
  return await response.json();
}

function formatLocalHour(isoString) {
  if (!isoString) return "--";
  const match = String(isoString).match(/T(\d{2}):(\d{2})/);
  if (!match) return String(isoString);
  const date = new Date(Date.UTC(2000, 0, 1, Number(match[1]), Number(match[2])));
  return new Intl.DateTimeFormat("es-CR", {
    hour: "numeric", minute: "2-digit", timeZone: "UTC"
  }).format(date);
}

function formatClockFromTimestamp(seconds) {
  return new Date(seconds * 1000).toLocaleTimeString("es-CR", {
    hour: "numeric", minute: "2-digit", timeZone: "America/Costa_Rica"
  });
}

function formatMillimeters(value) {
  const n = Number(value);
  return (Number.isFinite(n) ? n : 0).toFixed(1);
}

function formatDayLength(seconds) {
  const totalMinutes = Math.round(Number(seconds || 0) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours + " h " + String(minutes).padStart(2, "0") + " min";
}

function weatherInfo(code, isDay = true) {
  const c = Number(code);
  if (!isDay) {
    // De noche no se muestra sol: se usa la luna.
    if (c === 0) return { icon: "🌙", text: "Despejado" };
    if (c === 1) return { icon: "🌙", text: "Mayormente despejado" };
    if (c === 2) return { icon: "☁️", text: "Parcialmente nublado" };
  }
  if (c === 0) return { icon: "☀️", text: "Despejado" };
  if (c === 1) return { icon: "🌤️", text: "Mayormente despejado" };
  if (c === 2) return { icon: "⛅", text: "Parcialmente nublado" };
  if (c === 3) return { icon: "☁️", text: "Nublado" };
  if (c === 45 || c === 48) return { icon: "🌫️", text: "Neblina" };
  if ([51, 53, 55, 56, 57].includes(c)) return { icon: "🌦️", text: "Llovizna" };
  if ([61, 63, 65, 66, 67].includes(c)) return { icon: "🌧️", text: "Lluvia" };
  if ([71, 73, 75, 77].includes(c)) return { icon: "🌨️", text: "Nieve" };
  if ([80, 81, 82].includes(c)) return { icon: "🌦️", text: "Chubascos" };
  if ([85, 86].includes(c)) return { icon: "🌨️", text: "Chubascos de nieve" };
  if ([95, 96, 99].includes(c)) return { icon: "⛈️", text: "Tormenta eléctrica" };
  return { icon: "🌤️", text: "Condiciones variables" };
}

// ------------------------------------------------------------
// ENFOQUE EXCLUSIVO EN COSTA RICA
// ------------------------------------------------------------
function signedRingArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[i + 1];
    area += (x1 * y2) - (x2 * y1);
  }
  return area / 2;
}

function orientGeoJsonRing(ring, counterClockwise) {
  const copy = ring.map(point => [Number(point[0]), Number(point[1])]);
  if (copy.length && (
    copy[0][0] !== copy[copy.length - 1][0] ||
    copy[0][1] !== copy[copy.length - 1][1]
  )) {
    copy.push([...copy[0]]);
  }
  const isCounterClockwise = signedRingArea(copy) > 0;
  if (isCounterClockwise !== counterClockwise) copy.reverse();
  return copy;
}

async function addCostaRicaFocusMask() {
  // Se utiliza el polígono de Costa Rica para ocultar visualmente el
  // resto del mapa. Si el servicio de límites no responde, los límites
  // de navegación siguen activos como protección alternativa.
  const boundary = await fetchJson(CR_BOUNDARY_URL);
  const feature = boundary.type === "FeatureCollection"
    ? boundary.features.find(item =>
        item.properties && (
          item.properties.adm0_a3 === "CRI" ||
          item.properties.sov_a3 === "CRI" ||
          item.properties.name === "Costa Rica"
        )
      )
    : boundary.type === "Feature" ? boundary : null;

  if (!feature || !feature.geometry) {
    throw new Error("El servicio no devolvió el límite de Costa Rica.");
  }

  const geometry = feature.geometry;
  const polygons = geometry.type === "Polygon"
    ? [geometry.coordinates]
    : geometry.type === "MultiPolygon"
      ? geometry.coordinates
      : [];

  const countryOuterRings = polygons
    .map(polygon => polygon && polygon[0])
    .filter(ring => Array.isArray(ring) && ring.length >= 4)
    .map(ring => orientGeoJsonRing(ring, false));

  if (!countryOuterRings.length) {
    throw new Error("No se pudo interpretar el polígono de Costa Rica.");
  }

  // El anillo exterior cubre el mundo y los anillos interiores dejan
  // visible únicamente el territorio costarricense.
  const worldRing = orientGeoJsonRing([
    [-180, -85.051129],
    [180, -85.051129],
    [180, 85.051129],
    [-180, 85.051129],
    [-180, -85.051129]
  ], true);

  const maskFeature = {
    type: "Feature",
    properties: { name: "Fuera de Costa Rica" },
    geometry: {
      type: "Polygon",
      coordinates: [worldRing, ...countryOuterRings]
    }
  };

  map.addSource("raintrack-cr-mask-source", {
    type: "geojson",
    data: maskFeature
  });

  // Se agrega al final del estilo para cubrir carreteras y etiquetas
  // de países vecinos. El hueco del polígono deja ver Costa Rica.
  map.addLayer({
    id: "raintrack-cr-outside-mask",
    type: "fill",
    source: "raintrack-cr-mask-source",
    paint: {
      "fill-color": basemapMode === "dark" ? "#0b111c" : CR_MASK_COLOR,
      "fill-opacity": 0.985
    }
  });

  map.addSource("raintrack-cr-boundary-source", {
    type: "geojson",
    data: feature
  });

  map.addLayer({
    id: "raintrack-cr-boundary-line",
    type: "line",
    source: "raintrack-cr-boundary-source",
    paint: {
      "line-color": basemapMode === "dark" ? "#38bdf8" : "#0284c7",
      "line-width": 2,
      "line-opacity": 0.9
    }
  });
}

function countryFitPadding() {
  const width = map.getContainer().clientWidth || window.innerWidth;
  // En pantallas anchas se reserva espacio lateral para que el país
  // no quede diminuto dentro de un mapa panorámico.
  const side = width > 1000
    ? Math.round(width * 0.27)
    : Math.round(width * 0.06);

  return {
    top: 22,
    bottom: 22,
    left: side,
    right: side
  };
}

function showCostaRicaOverview(animate = true) {
  if (!map) return;
  map.fitBounds(CR_MAINLAND_BOUNDS, {
    padding: countryFitPadding(),
    duration: animate ? 650 : 0,
    maxZoom: 8.4
  });
}

// ------------------------------------------------------------
// MAPA OPENFREEMAP / MAPLIBRE
// ------------------------------------------------------------
function initMap() {
  if (!window.maplibregl) {
    $("mapStatusChip").textContent = "No se pudo cargar MapLibre. Comprueba tu conexión.";
    return;
  }

  map = new maplibregl.Map({
    container: "map",
    style: MAP_STYLE,
    center: [-84.10, 9.75],
    zoom: 7.2,
    // Sin límites: se puede alejar, acercar y mover el mapa libremente.
    minZoom: 2,
    maxZoom: 22,
    renderWorldCopies: true,
    attributionControl: true,
    // En móviles: permitir mover el mapa arrastrando con un solo dedo.
    // El zoom con pellizco continúa funcionando con dos dedos.
    dragPan: true,
    touchZoomRotate: true,
    cooperativeGestures: false
  });

  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
  map.addControl(new maplibregl.ScaleControl({ unit: "metric", maxWidth: 110 }), "bottom-left");

  map.on("load", async () => {
    mapReady = true;
    $("mapStatusChip").textContent = "Preparando mapa de Costa Rica…";
    updateHomeCameraMarker();

    try {
      await addCostaRicaFocusMask();
      $("mapStatusChip").textContent = "🇨🇷 Costa Rica · Mapa libre";
    } catch (error) {
      console.warn("No se pudo cargar el contorno de Costa Rica; se mantienen los límites de navegación:", error);
      $("mapStatusChip").textContent = "🇨🇷 Costa Rica · Mapa libre";
    }

    showCostaRicaOverview(false);
    updateMapMarkers();

    if (homeLocation) {
      map.flyTo({
        center: [homeLocation.lon, homeLocation.lat],
        zoom: 12,
        speed: 1.1
      });
    }

    loadRadarSource();
  });

  map.on("zoomend", updateZoomHint);
  map.on("error", (event) => {
    console.warn("MapLibre:", event && event.error ? event.error : event);
    if (event && event.sourceId === "raintrack-radar-source") {
      $("radarStatus").textContent = "Error al cargar mosaicos";
      $("radarStatus").className = "error-text";
      $("radarTime").textContent = "Revisa tu conexión o la disponibilidad del proveedor del radar.";
    }
  });

  map.on("click", (event) => {
    if (!routePickMode) return;
    const { lng, lat } = event.lngLat;
    const [west, south] = CR_NAVIGATION_BOUNDS[0];
    const [east, north] = CR_NAVIGATION_BOUNDS[1];
    if (lng < west || lng > east || lat < south || lat > north) {
      const hint = $("routePickHint");
      hint.firstChild.textContent = "Selecciona un punto dentro de Costa Rica. ";
      return;
    }

    const selected = {
      name: routePickMode === "work" ? "Trabajo · punto seleccionado" : "Destino temporal",
      lat,
      lon: lng,
      detail: "Coordenadas seleccionadas directamente en el mapa"
    };

    resetRouteResult();
    if (routePickMode === "work") {
      saveWorkRouteDestination(selected);
      $("routeWorkSearchInput").value = selected.name;
    } else {
      routeTemporaryDestination = selected;
      $("routeTempSearchInput").value = selected.name;
      $("routeTempSearchResults").innerHTML = '<p class="tiny success">✓ Destino marcado en el mapa</p>';
    }

    routePickMode = null;
    map.getCanvas().style.cursor = "";
    $("routePickHint").hidden = true;
  });

  // Si se rota el teléfono o cambia el tamaño de la ventana, se vuelve
  // a encuadrar Costa Rica solo cuando el usuario aún no ha interactuado.
  let userMovedMap = false;
  map.on("dragstart", () => { userMovedMap = true; });
  map.on("zoomstart", () => { userMovedMap = true; });
  window.addEventListener("resize", () => {
    if (mapReady && !userMovedMap) showCostaRicaOverview(false);
  });
}

function makeMarker(color, label) {
  const element = document.createElement("div");
  element.style.width = "15px";
  element.style.height = "15px";
  element.style.borderRadius = "50%";
  element.style.background = color;
  element.style.border = "3px solid white";
  element.style.boxShadow = "0 2px 9px rgba(0,0,0,.35)";
  const marker = new maplibregl.Marker({ element, anchor: "center" });
  marker.setPopup(new maplibregl.Popup({ offset: 12 }).setText(label));
  return marker;
}

function updateMapMarkers() {
  if (!mapReady) return;
  if (homeMarker) { homeMarker.remove(); homeMarker = null; }
  if (destinationMarker) { destinationMarker.remove(); destinationMarker = null; }

  if (homeLocation) {
    homeMarker = makeMarker("#16a34a", "Mi ubicación actual")
      .setLngLat([homeLocation.lon, homeLocation.lat]).addTo(map);
  }
  if (destinationLocation) {
    destinationMarker = makeMarker("#0284c7", destinationLocation.name)
      .setLngLat([destinationLocation.lon, destinationLocation.lat]).addTo(map);
  }
}

function startSkylinePreviewRefresh() {
  if (skylinePreviewRefreshTimer) clearInterval(skylinePreviewRefreshTimer);
  const images = document.querySelectorAll("#mapDetailContent img[data-skyline-preview]");
  images.forEach(img => {
    img.addEventListener("error", () => {
      img.hidden = true;
      const fallback = img.parentElement?.querySelector(".camera-popup-row-preview-offline");
      if (fallback) {
        fallback.hidden = false;
        fallback.textContent = "La previsualización no está disponible ahora. Puedes abrir la cámara original en SkylineWebcams.";
      }
    }, { once: true });
  });
  if (!images.length) return;
  skylinePreviewRefreshTimer = setInterval(() => {
    document.querySelectorAll("#mapDetailContent img[data-skyline-preview]").forEach(img => {
      const base = img.getAttribute("data-skyline-base");
      if (base) {
        img.hidden = false;
        const fallback = img.parentElement?.querySelector(".camera-popup-row-preview-offline");
        if (fallback) fallback.hidden = true;
        img.src = base + (base.includes("?") ? "&" : "?") + "rt=" + Date.now();
      }
    });
  }, 300000);
}

function showMapDetail({ eyebrow, title, subtitle, content, markerElement }) {
  const sheet = $("mapDetailSheet");
  if (skylinePreviewRefreshTimer) {
    clearInterval(skylinePreviewRefreshTimer);
    skylinePreviewRefreshTimer = null;
  }
  if (activeMapDetailMarker) activeMapDetailMarker.classList.remove("is-active");
  activeMapDetailMarker = markerElement || null;
  if (activeMapDetailMarker) activeMapDetailMarker.classList.add("is-active");

  $("mapDetailEyebrow").textContent = eyebrow || "DETALLE DEL MAPA";
  $("mapDetailTitle").textContent = title || "Información del sitio";
  $("mapDetailSubtitle").textContent = subtitle || "";
  $("mapDetailContent").innerHTML = content || "";
  $("mapShell")?.classList.add("has-map-detail");
  sheet.hidden = false;
  sheet.classList.remove("is-open");
  startSkylinePreviewRefresh();
  requestAnimationFrame(() => sheet.classList.add("is-open"));
}

function closeMapDetail() {
  const sheet = $("mapDetailSheet");
  if (!sheet) return;
  if (skylinePreviewRefreshTimer) {
    clearInterval(skylinePreviewRefreshTimer);
    skylinePreviewRefreshTimer = null;
  }
  sheet.classList.remove("is-open");
  sheet.hidden = true;
  $("mapShell")?.classList.remove("has-map-detail");
  if (activeMapDetailMarker) activeMapDetailMarker.classList.remove("is-active");
  activeMapDetailMarker = null;
}

$("mapDetailClose").addEventListener("click", closeMapDetail);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !$("mapDetailSheet").hidden) closeMapDetail();
});

function clearCameraMarkers() {
  closeMapDetail();
  cameraMarkers.forEach(marker => marker.remove());
  cameraMarkers = [];
}

function cameraDisplayName(item) {
  const original = String(item.camera_name || "").trim();
  const groupTitle = new RegExp("\\b(?:las?\\s+)?(?:\\d+\\s+)?c[aá]maras?\\s+de\\b", "i").test(original);
  if (original && !groupTitle) return original;

  let slug = String(item.id || "");
  const sitePrefix = String(item.site_slug || "") + "-";
  if (sitePrefix !== "-" && slug.startsWith(sitePrefix)) slug = slug.slice(sitePrefix.length);
  if (sitePrefix !== "-" && slug.startsWith(sitePrefix)) slug = slug.slice(sitePrefix.length);
  if (!slug || slug === "default") return "Vista general del sitio";

  const aliases = { diria: "Diriá", witchsrock: "Witch's Rock", poas: "Poás", irazu: "Irazú" };
  return slug.split("-").filter(Boolean).map(part => {
    if (aliases[part.toLowerCase()]) return aliases[part.toLowerCase()];
    if (/^\d+$/.test(part)) return part;
    return part.charAt(0).toUpperCase() + part.slice(1);
  }).join(" ");
}


function cameraAvailabilityText(status) {
  return ({
    online: "Imagen reciente",
    delayed: "Imagen demorada",
    stale: "Sin actualización",
    offline: "Sin señal",
    not_available: "Sin imagen",
    unknown: "Antigüedad no verificable"
  })[status] || "Disponibilidad pendiente";
}

function cameraStatusForSite(siteSlug) {
  const rows = cameraMonitorData && Array.isArray(cameraMonitorData.cameras)
    ? cameraMonitorData.cameras.filter(item => item.site_slug === siteSlug)
    : [];
  if (!rows.length) return "pending";

  const skylineRows = rows.filter(item => item.source_type === "skylinewebcams");
  if (skylineRows.length) {
    const available = skylineRows.filter(item => item.availability_status === "online").length;
    if (available === skylineRows.length) return "online";
    if (available > 0) return "mixed";
    if (skylineRows.every(item => ["offline", "not_available"].includes(item.availability_status))) return "offline";
    return "pending";
  }

  if (rows.some(item => item.availability_status === "online" && item.image_quality_status === "usable")) return "online";
  if (rows.some(item => item.availability_status === "delayed")) return "delayed";
  if (rows.some(item => item.availability_status === "stale" || item.status === "stale")) return "stale";
  if (rows.some(item => item.availability_status === "offline" || item.status === "offline")) return "offline";
  if (rows.some(item => item.status === "low_visibility" || item.image_quality_status === "low_visibility")) return "low_visibility";
  return "pending";
}

function cameraAlertKey(item) {
  const kind = item.alert_type === "station" ? "station" : "camera";
  const id = item.station_id || item.id || item.site_slug || item.site_name || item.camera_name || "alert";
  return kind + ":" + id;
}

function stationShortName(item) {
  return String(item.station_name || item.site_name || "Estación IMN").replace(/^Estación IMN\s*·\s*/, "");
}

// Estación más cálida y más fría del momento (solo lecturas recientes y plausibles).
function computeTempExtremes() {
  const rows = cameraMonitorData && Array.isArray(cameraMonitorData.stations) ? cameraMonitorData.stations : [];
  const valid = rows.filter(item => item.availability_status === "online" && item.temperature_c != null
    && Number.isFinite(Number(item.temperature_c)) && Number(item.temperature_c) > -5 && Number(item.temperature_c) < 45);
  if (valid.length < 2) return null;
  const sorted = [...valid].sort((a, b) => Number(a.temperature_c) - Number(b.temperature_c));
  return { low: sorted[0], high: sorted[sorted.length - 1] };
}

function renderCameraAlerts() {
  const stack = $("cameraAlertStack");
  if (!stack) return;
  const generatedAt = cameraMonitorData && cameraMonitorData.generated_at
    ? new Date(cameraMonitorData.generated_at)
    : null;
  const fresh = generatedAt && !Number.isNaN(generatedAt.getTime())
    && (Date.now() - generatedAt.getTime()) <= 80 * 60 * 1000;
  // La lluvia se informa solo con estaciones del IMN (mediciones); las cámaras no generan alertas.
  const active = (fresh && cameraMonitorData && Array.isArray(cameraMonitorData.station_alerts)
    ? cameraMonitorData.station_alerts.filter(item =>
        item.rain_last_hour_mm > 0 &&
        item.availability_status === "online"
      )
    : [])
    .filter(item => !dismissedCameraAlertIds.has(cameraAlertKey(item)));

  const extremes = $("tempToggle").checked ? computeTempExtremes() : null;
  const tempKeys = extremes ? ["temp:high", "temp:low"].filter(k => !dismissedCameraAlertIds.has(k)) : [];

  if (!active.length && !tempKeys.length) {
    stack.hidden = true;
    stack.innerHTML = "";
    return;
  }

  stack.hidden = false;
  const link = item => escapeHtml(safeHttpUrl(item.page_url, "https://www.imn.ac.cr/"));
  const rainChips = active.slice(0, 8).map(item => {
    const mm = Number(item.rain_last_hour_mm).toFixed(1);
    return `<a class="rain-chip" href="${link(item)}" target="_blank" rel="noopener">🌧️ <b>${escapeHtml(stationShortName(item))}</b> ${mm} mm/h</a>`;
  });
  const tempChips = tempKeys.map(key => {
    const item = key === "temp:high" ? extremes.high : extremes.low;
    const icon = key === "temp:high" ? "🔥 Más cálida" : "❄️ Más fría";
    return `<a class="rain-chip temp-chip" href="${link(item)}" target="_blank" rel="noopener">${icon}: <b>${escapeHtml(stationShortName(item))}</b> ${Number(item.temperature_c).toFixed(1)}°C</a>`;
  });
  const chips = tempChips.concat(rainChips).join("");
  const label = active.length && tempKeys.length ? "En vivo" : active.length ? "Lluvia medida" : "Temperatura";
  const keys = active.slice(0, 8).map(cameraAlertKey).concat(tempKeys).join("|");
  const count = active.length + tempKeys.length;
  // El contenido se duplica para que el desplazamiento hacia la derecha sea continuo.
  stack.innerHTML = `<div class="rain-ticker" role="status">
    <span class="rain-ticker-label">${label}</span>
    <div class="rain-ticker-window"><div class="rain-ticker-track" style="animation-duration:${Math.max(18, count * 9)}s"><div class="rain-ticker-set">${chips}</div><div class="rain-ticker-set" aria-hidden="true">${chips}</div></div></div>
    <button class="rain-ticker-close" type="button" data-dismiss-camera-alert="${escapeHtml(keys)}" aria-label="Ocultar avisos" title="Ocultar">×</button>
  </div>`;
}

$("cameraAlertStack").addEventListener("click", event => {
  const closeButton = event.target.closest("[data-dismiss-camera-alert]");
  if (!closeButton) return;
  closeButton.getAttribute("data-dismiss-camera-alert").split("|").forEach(key => dismissedCameraAlertIds.add(key));
  renderCameraAlerts();
});

// ¿Llueve donde está el usuario? Se decide con estaciones medidas cercanas (no con el modelo).
const AMBIENT_RAIN_RADIUS_KM = 15;
// Si la cámara de casa ve lluvia, se da por cierta alrededor de este radio (mapa, resumen de arriba y rutas).
const HOME_RAIN_RADIUS_KM = 10;
const HOME_CAMERA_OFFLINE_MINUTES = 30; // sin lectura de la tablet en este tiempo = sin conexión

function distanceKm(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * rad / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lon2 - lon1) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

// Resumen de arriba: temperatura y si llueve ahora (usa el mismo estado que la animación).
const HERO_RAIN_TEXT = ["", "Llovizna", "Lloviendo", "Lluvia fuerte", "Tormenta"];
function updateWeatherHero(ambient) {
  const current = homeWeatherData && homeWeatherData.data && homeWeatherData.data.current;
  if (!current) return;
  const isDay = current.is_day !== 0;
  let icon, text;
  if (ambient && ambient.kind === "rain" && ambient.intensity > 0) {
    icon = ambient.intensity >= 4 ? "⛈️" : "🌧️";
    text = HERO_RAIN_TEXT[ambient.intensity] || "Lloviendo";
  } else {
    const info = weatherInfo(current.weather_code, isDay);
    const modelRain = Number(current.weather_code) >= 51;
    icon = modelRain ? "☁️" : info.icon;
    text = modelRain ? "Sin lluvia ahora" : info.text;
  }
  $("heroTemp").textContent = Math.round(Number(current.temperature_2m)) + "°";
  $("heroIcon").textContent = icon;
  $("heroText").textContent = text;
  const feel = Number(current.apparent_temperature);
  $("heroFeel").textContent = Number.isFinite(feel) ? "Sensación " + Math.round(feel) + "°" : "";
  $("weatherHero").classList.remove("is-loading");
  $("weatherHero").classList.toggle("is-rain", !!(ambient && ambient.kind === "rain" && ambient.intensity > 0));
}
document.addEventListener("raintrack:ambient", event => updateWeatherHero(event.detail));

// Nombre del lugar donde estás (OpenStreetMap / Nominatim, gratis). Se guarda por zona de ~100 m
// para no consultar de más (la política de Nominatim pide pocas consultas).
const PLACE_CACHE_KEY = "raintrackcr_place_v2";
let heroPlaceRequest = 0;
function placeLabelFromAddress(addr) {
  if (!addr) return "";
  const local = addr.suburb || addr.village || addr.town || addr.city_district || addr.neighbourhood || addr.hamlet || addr.quarter || addr.city || "";
  const canton = String(addr.county || addr.municipality || addr.city || "").replace(/^Cant[oó]n\s+(de\s+)?/i, "");
  const parts = [local, canton && canton !== local ? canton : ""].filter(Boolean);
  return parts.join(", ") || String(addr.state || "").replace(/^Provincia\s+(de\s+)?/i, "");
}
function showHeroPlace(text, road) {
  const el = $("heroPlace");
  el.innerHTML = !text ? "" : "📍 " + (road ? `<b>${escapeHtml(road)}</b><span class="hero-place-sep">·</span>` : "")
    + `<span class="hero-place-area">${escapeHtml(text)}</span>`;
  el.title = [road, text].filter(Boolean).join(" · ");
  el.hidden = !text;
}
async function updateHeroPlace(location) {
  if (!location || !Number.isFinite(location.lat) || !Number.isFinite(location.lon)) return;
  // Zona de ~50 m: suficiente para notar el cambio de calle sin consultar a cada rato.
  const key = (Math.round(location.lat * 2000) / 2000) + "," + (Math.round(location.lon * 2000) / 2000);
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(PLACE_CACHE_KEY) || "{}"); } catch (e) { cache = {}; }
  if (cache.key === key && cache.label) { showHeroPlace(cache.label, cache.road); return; }
  if (cache.label) showHeroPlace(cache.label, cache.road); // mientras tanto, el último lugar conocido
  const ticket = ++heroPlaceRequest;
  try {
    const url = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=es"
      + "&lat=" + location.lat.toFixed(5) + "&lon=" + location.lon.toFixed(5);
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    const label = placeLabelFromAddress(data.address);
    const road = String((data.address && (data.address.road || data.address.pedestrian || data.address.residential)) || "").trim();
    if (ticket !== heroPlaceRequest || !label) return;
    showHeroPlace(label, road);
    try { localStorage.setItem(PLACE_CACHE_KEY, JSON.stringify({ key, label, road })); } catch (e) {}
  } catch (error) {
    console.warn("No se pudo obtener el nombre del lugar:", error);
  }
}

// Estaciones con lectura vigente (archivo del bot reciente y dato de la estación de menos de 1 h).
// Cada una trae su posición y los minutos reales que tiene el dato.
function freshStationRows() {
  const data = cameraMonitorData;
  if (!data || !Array.isArray(data.stations)) return [];
  const generated = data.generated_at ? Date.parse(data.generated_at) : 0;
  if (!generated || Date.now() - generated > 80 * 60 * 1000) return [];
  const sinceFile = Math.max(0, (Date.now() - generated) / 60000);
  const out = [];
  data.stations.forEach(row => {
    if (!row || row.dead || (row.availability_status !== "online" && row.availability_status !== "delayed")) return;
    const def = PUBLIC_STATIONS.find(item => item.id === row.id);
    const lat = Number(def ? def.lat : row.lat);
    const lon = Number(def ? def.lon : row.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const age = (Number(row.image_age_minutes) || 0) + sinceFile;
    if (age > 60) return;
    out.push({ row, lat, lon, age, mm: Number(row.rain_last_hour_mm) || 0 });
  });
  return out;
}

function updateAmbientLocalRain() {
  if (!window.RainTrackAmbient) return;
  // Rayos reales (satélite) a menos de 20 km en los últimos 10 min confirman tormenta en tu zona.
  if (homeLocation && window.RainTrackLightning &&
      window.RainTrackLightning.nearby(homeLocation.lat, homeLocation.lon, 20, 10) >= 2) {
    window.RainTrackAmbient.setLocalRain(true, true);
    return;
  }
  if (homeLocation && homeCameraRaining(HOME_RAIN_RADIUS_KM)) {
    window.RainTrackAmbient.setLocalRain(true, false, 2);
    return;
  }
  if (!homeLocation) {
    window.RainTrackAmbient.setLocalRain(null);
    return;
  }
  // Si estás dentro de una zona de lluvia medida (la misma que se dibuja en el mapa), arriba también llueve.
  const cell = window.RainTrackOwnRain ? window.RainTrackOwnRain.rainAt(homeLocation.lat, homeLocation.lon) : null;
  if (cell) {
    window.RainTrackAmbient.setLocalRain(true, false, cell.mm < 0.5 ? 1 : cell.mm < 4 ? 2 : 3);
    return;
  }
  const nearby = freshStationRows().filter(item =>
    distanceKm(homeLocation.lat, homeLocation.lon, item.lat, item.lon) <= AMBIENT_RAIN_RADIUS_KM);
  window.RainTrackAmbient.setLocalRain(nearby.length === 0 ? null : nearby.some(item => item.mm > 0));
}

// Cámara de casa (experimental): estimación a partir de la imagen, no una medición.
let homeCameraMarker = null;

// El ícono sigue el interruptor "Cámaras"; la animación de lluvia usa la estimación aunque esté apagado.
function homeCameraEnabled() {
  const toggle = $("camerasToggle");
  return !!toggle && toggle.checked;
}

function homeCameraRows() {
  const rows = cameraMonitorData && Array.isArray(cameraMonitorData.home_cameras) ? cameraMonitorData.home_cameras : [];
  const limit = HOME_CAMERA_OFFLINE_MINUTES * 60 * 1000;
  return rows.filter(row => row && Number.isFinite(Number(row.lat)) && Number.isFinite(Number(row.lon)))
    .map(row => {
      // El bot ya la marca sin conexión a los 20 min; este límite cubre el caso de que el bot deje de publicar.
      const stale = row.stale === true || !(Date.now() - Date.parse(row.t) <= limit);
      return stale ? { ...row, stale: true, estimate: "unknown" } : row;
    });
}

// Con varias cámaras de casa se junta una sola opinión: llueve si la mitad o más de las que
// tienen opinión ven señales de lluvia (cada cámara se compara con su propio aspecto normal).
// "rain" = lluvia clara (gotas salpicando en dos lecturas seguidas); "possible_rain" = señales débiles.
function homeRainEstimate(estimate) {
  return estimate === "rain" || estimate === "possible_rain";
}

// Tamaño del círculo según qué tan fuerte salpica la lluvia (máximo HOME_RAIN_RADIUS_KM).
const HOME_RAIN_INTENSITY_KM = { fuerte: 10, moderada: 7, ligera: 4, terminando: 2 };
function homeRowRadiusKm(row) {
  const km = HOME_RAIN_INTENSITY_KM[row && row.intensity] || (row && row.estimate === "rain" ? 10 : 4);
  return Math.min(HOME_RAIN_RADIUS_KM, km);
}
const HOME_RAIN_INTENSITY_TEXT = { fuerte: "LLUVIA FUERTE", moderada: "LLUVIA", ligera: "lluvia ligera", terminando: "lluvia terminando" };

function homeCameraSummary() {
  const rows = homeCameraRows();
  const opinions = rows.filter(row => homeRainEstimate(row.estimate) || row.estimate === "no_rain");
  const rainRows = opinions.filter(row => homeRainEstimate(row.estimate));
  const raining = rainRows.length > 0 && rainRows.length * 2 >= opinions.length;
  const estimate = !opinions.length ? "unknown"
    : !raining ? "no_rain"
    : rainRows.some(row => row.estimate === "rain") ? "rain" : "possible_rain";
  return { rows, estimate };
}

function homeCameraRaining(radiusKm) {
  if (!homeLocation) return false;
  const summary = homeCameraSummary();
  if (!homeRainEstimate(summary.estimate)) return false;
  return summary.rows.some(row => homeRainEstimate(row.estimate) &&
    distanceKm(homeLocation.lat, homeLocation.lon, Number(row.lat), Number(row.lon)) <= Math.min(radiusKm, homeRowRadiusKm(row)));
}

function homeCameraName(id) {
  const name = String(id || "").replace(/^home-/, "").replace(/[-_]+/g, " ").trim();
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : "Cámara";
}

// Por qué la cámara no opina (lo decide el bot al analizar cada lectura; el análisis corre las 24 horas).
const HOME_CAMERA_NO_OPINION = {
  low_quality: "imagen oscura o poco clara",
  lamp_on: "luz encendida",
  light_changing: "la cámara está ajustando el brillo",
  learning: "aprendiendo cómo se ve de noche",
  no_motion_data: "falta actualizar el programa de la tablet"
};

function homeCameraPopupText(summary) {
  const lines = summary.rows.map(row => {
    const minutes = Math.max(0, Math.round((Date.now() - Date.parse(row.t)) / 60000));
    if (row.stale) {
      const lastText = minutes >= 120 ? "hace " + Math.round(minutes / 60) + " h" : "hace " + minutes + " min";
      return "• " + homeCameraName(row.id) + ": SIN CONEXIÓN · última lectura " + lastText;
    }
    const night = row.mode === "ir" ? " · visión nocturna" : "";
    const state = row.intensity && homeRainEstimate(row.estimate) ? HOME_RAIN_INTENSITY_TEXT[row.intensity] + " (gotas salpicando)" + night
      : row.estimate === "rain" ? "LLUVIA (gotas salpicando)" + night
      : row.estimate === "possible_rain" ? "posible lluvia" + night
      : row.estimate === "no_rain" ? "sin señales de lluvia" + night
      : "sin opinión (" + (HOME_CAMERA_NO_OPINION[row.reason] || "poca visibilidad") + ")";
    let last = "";
    if (row.last_rain && row.last_rain.t) {
      const since = Math.max(0, Math.round((Date.now() - Date.parse(row.last_rain.t)) / 60000));
      const rainingNow = homeRainEstimate(row.estimate) || (row.estimate === "possible_rain" && row.intensity);
      if (!rainingNow) last = "\n   última lluvia vista: " + (since < 1 ? "ahora" : since < 120 ? "hace " + since + " min" : since < 2880 ? "hace " + Math.round(since / 60) + " h" : "hace " + Math.round(since / 1440) + " días");
    }
    return "• " + homeCameraName(row.id) + ": " + state + " (hace " + minutes + " min)" + last;
  });
  return "Cámaras de casa (estimación)\n" + lines.join("\n") + "\nSe deduce de la imagen, no es una medición.";
}

function updateHomeCameraMarker() {
  if (homeCameraMarker) { homeCameraMarker.remove(); homeCameraMarker = null; }
  const summary = homeCameraSummary();
  if (!mapReady || !summary.rows.length) return;
  const row = summary.rows[0];
  const rain = homeRainEstimate(summary.estimate);
  const offline = summary.rows.some(item => item.stale);
  // El ícono sigue el interruptor "Cámaras", salvo cuando está sin conexión: ese aviso (rojo) se ve siempre.
  if (!homeCameraEnabled() && !offline) return;
  const element = document.createElement("div");
  element.textContent = summary.rows.length > 1 ? "📷" + summary.rows.length : "📷";
  element.style.cssText = "min-width:30px;height:30px;padding:0 " + (summary.rows.length > 1 ? "6px" : "0") + ";border-radius:15px;display:flex;align-items:center;justify-content:center;" +
    "font-size:" + (summary.rows.length > 1 ? "12px" : "15px") + ";font-weight:800;color:#fff;border:3px solid " + (offline ? "#fecaca" : rain ? "#38bdf8" : "#ffffff") + ";" +
    "background:" + (offline ? "#dc2626" : rain ? "#0369a1" : "#475569") + ";" +
    "box-shadow:0 2px 9px rgba(0,0,0,.4);" + (!offline && summary.estimate === "unknown" ? "opacity:.6;" : "");
  const popup = new maplibregl.Popup({ offset: 16 });
  popup.setDOMContent(Object.assign(document.createElement("div"), { textContent: homeCameraPopupText(summary), style: "white-space:pre-line" }));
  homeCameraMarker = new maplibregl.Marker({ element, anchor: "center" })
    .setLngLat([Number(row.lon), Number(row.lat)])
    .setPopup(popup)
    .addTo(map);
}

document.addEventListener("DOMContentLoaded", () => {
  const toggle = $("camerasToggle");
  if (toggle) toggle.addEventListener("change", updateHomeCameraMarker);
});

document.addEventListener("raintrack:lightning", updateAmbientLocalRain);

async function loadCameraMonitoringData() {
  try {
    cameraMonitorData = await window.RainTrackDatos.newest("camaras", "camera-alerts.json?rt=" + Date.now());
    updateAmbientLocalRain();
    updateHomeCameraMarker();
    renderCameraAlerts();
    if (mapReady && ownRainSelected) showOwnRainSource();
    if (mapReady && ($("camerasToggle").checked || $("stationsToggle").checked || $("tempToggle").checked)) addCameraMarkers();
  } catch (error) {
    console.info("Monitor visual de cámaras pendiente:", error.message);
    renderCameraAlerts();
  }
  // Si lo que llegó es viejo (la red recién volvía y el Worker no respondió), se reintenta pronto.
  const age = cameraMonitorData && cameraMonitorData.generated_at ? (Date.now() - Date.parse(cameraMonitorData.generated_at)) / 60000 : Infinity;
  if (age > 30 && !loadCameraMonitoringData.retrying) {
    loadCameraMonitoringData.retrying = true;
    setTimeout(() => { loadCameraMonitoringData.retrying = false; loadCameraMonitoringData(); }, 15000);
  }
}

function temperatureColor(t) {
  if (t < 16) return "#2563eb";
  if (t < 20) return "#0891b2";
  if (t < 24) return "#16a34a";
  if (t < 28) return "#ca8a04";
  if (t < 32) return "#ea580c";
  return "#dc2626";
}

function addCameraMarkers() {
  if (!mapReady) return;
  clearCameraMarkers();
  const showCameras = $("camerasToggle").checked;
  const tempMode = $("tempToggle").checked;
  const showStations = $("stationsToggle").checked || tempMode;
  const extremesNow = tempMode ? computeTempExtremes() : null;
  if (!showCameras && !showStations) return;

  (showCameras ? PUBLIC_CAMERAS : []).forEach(camera => {
    const status = cameraStatusForSite(camera.slug);
    const allSiteCameras = cameraMonitorData && Array.isArray(cameraMonitorData.cameras)
      ? cameraMonitorData.cameras.filter(item => item.site_slug === camera.slug)
      : [];
    const hasIndividualCameras = allSiteCameras.some(item => !String(item.id || "").endsWith("-default"));
    const siteCameras = hasIndividualCameras
      ? allSiteCameras.filter(item => {
          const isGenericDefault = String(item.id || "").endsWith("-default") &&
            new RegExp("\\b(?:las?\\s+)?(?:\\d+\\s+)?c[aá]maras?\\s+de\\b", "i").test(String(item.camera_name || ""));
          return !isGenericDefault;
        })
      : allSiteCameras;
    const isSkylineSite = camera.slug.startsWith("skyline-");
    const element = document.createElement("button");
    element.type = "button";
    element.className = "camera-marker " + status + (isSkylineSite ? " skyline-marker" : "");
    element.textContent = isSkylineSite && siteCameras.length > 1
      ? String(siteCameras.length)
      : status === "offline" ? "×" : status === "stale" ? "⌛" : status === "low_visibility" ? "?" : "📷";
    element.setAttribute("aria-label", "Abrir cámaras: " + camera.name);

    const recentCount = siteCameras.filter(item => item.availability_status === "online").length;
    const evaluableCount = siteCameras.filter(item =>
      item.availability_status === "online" && item.image_quality_status === "usable"
    ).length;
    const notEvaluableCount = siteCameras.filter(item =>
      item.status === "low_visibility" || item.image_quality_status === "low_visibility"
    ).length;
    const offlineCount = siteCameras.filter(item => ["offline", "not_available"].includes(item.availability_status)).length;
    const delayedCount = siteCameras.filter(item => item.availability_status === "delayed").length;
    const staleCount = siteCameras.filter(item => item.availability_status === "stale").length;
    const skylineCount = siteCameras.filter(item => item.source_type === "skylinewebcams").length;
    const skylineAvailableCount = siteCameras.filter(item =>
      item.source_type === "skylinewebcams" && item.availability_status === "online"
    ).length;
    const externalLinkCount = siteCameras.filter(item => item.source_type === "external_link").length;
    const cameraSummary = externalLinkCount === siteCameras.length && externalLinkCount
      ? [`${externalLinkCount} ${externalLinkCount === 1 ? "cámara" : "cámaras"} de video en vivo`, "estado no verificable desde RainTrack"]
      : skylineCount === siteCameras.length && skylineCount
      ? [
          `${skylineCount} ${skylineCount === 1 ? "cámara SkylineWebcams" : "cámaras SkylineWebcams"}`,
          `${skylineAvailableCount} disponibles`,
          skylineCount - skylineAvailableCount ? `${skylineCount - skylineAvailableCount} sin conexión o sin verificar` : ""
        ].filter(Boolean)
      : siteCameras.length
        ? [
            `${siteCameras.length} ${siteCameras.length === 1 ? "cámara" : "cámaras"}`,
            `${evaluableCount} con imagen reciente`,
            notEvaluableCount ? `${notEvaluableCount} sin imagen legible` : "",
            offlineCount ? `${offlineCount} sin señal` : "",
            delayedCount ? `${delayedCount} demoradas` : "",
            staleCount ? `${staleCount} desactualizadas` : ""
          ].filter(Boolean)
        : ["Sin detalle individual disponible"];

    const cameraRows = siteCameras.slice(0, 10).map(item => {
      const availabilityStatus = item.availability_status || "unknown";
      const availability = cameraAvailabilityText(availabilityStatus);
      const isSkylineCamera = item.source_type === "skylinewebcams";
      const isExternalLink = item.source_type === "external_link";
      const statusLabel = isExternalLink
        ? "Video en vivo en la fuente"
        : isSkylineCamera
        ? availabilityStatus === "online" ? "Imagen externa disponible" : availabilityStatus === "offline" ? "Fuera de línea en Skyline" : "Estado sin verificar"
        : item.status === "low_visibility" || item.image_quality_status === "low_visibility"
          ? "Imagen oscura o sin detalle"
          : availability;
      const icon = isExternalLink
        ? "↗"
        : isSkylineCamera
        ? availabilityStatus === "online" ? "↗" : "×"
        : item.status === "offline" || availabilityStatus === "offline" ? "×" : item.status === "low_visibility" ? "?" : "•";
      const age = item.image_age_minutes != null && Number.isFinite(Number(item.image_age_minutes))
        ? Math.round(Number(item.image_age_minutes)) + " min"
        : "";
      const recovered = item.recovered ? " · Recuperada" : "";
      const stateClass = item.status === "low_visibility"
        ? item.status
        : ["online", "offline", "delayed", "stale"].includes(availabilityStatus) ? availabilityStatus : "unknown";
      const sourceLink = item.page_url
        ? `<a href="${escapeHtml(safeHttpUrl(item.page_url, "#"))}" target="_blank" rel="noopener">${isExternalLink ? "Abrir video en vivo ↗" : isSkylineCamera ? (item.live_video_page ? "Abrir video en vivo ↗" : "Abrir en SkylineWebcams ↗") : item.source_type === "ovsicori" ? "Abrir fuente OVSICORI ↗" : "Abrir cámara ↗"}</a>`
        : "";
      const previewMarkup = isSkylineCamera
        ? availabilityStatus === "online" && item.preview_url
          ? `<div class="camera-popup-row-preview-wrap">
              <img class="camera-popup-row-preview" data-skyline-preview data-skyline-base="${escapeHtml(item.preview_url)}" src="${escapeHtml(item.preview_url)}?rt=${Date.now()}" alt="Previsualización oficial de ${escapeHtml(cameraDisplayName(item))}" loading="lazy">
              <span class="camera-popup-row-preview-offline" hidden>La previsualización no está disponible ahora. Puedes abrir la cámara original en SkylineWebcams.</span>
            </div>`
          : `<div class="camera-popup-row-preview-wrap"><span class="camera-popup-row-preview-offline">${availabilityStatus === "offline" ? "SkylineWebcams indica que esta cámara está fuera de línea. No se muestra una captura anterior." : "No se pudo verificar la cámara; no se muestra una imagen posiblemente desactualizada."}</span></div>`
        : "";
      return `<div class="camera-popup-row">
        <div class="camera-popup-row-main">
          <strong class="camera-popup-row-title">${escapeHtml(cameraDisplayName(item))}</strong>
          <small class="camera-popup-row-detail">${escapeHtml(isExternalLink ? "Sin miniatura ni verificación de estado · ábrela para saber si transmite" : isSkylineCamera ? (item.live_video_page ? "Video en vivo en la fuente · miniatura en RainTrack" : "Vista previa externa · no analizada") : [age, recovered.trim()].filter(Boolean).join(" "))}</small>
        </div>
        <span class="camera-popup-row-state ${stateClass}">${icon} ${escapeHtml(statusLabel)}</span>
        ${previewMarkup}
        ${sourceLink}
      </div>`;
    }).join("");
    const hasOnlyExternalLinks = siteCameras.length > 0 && siteCameras.every(item => item.source_type === "external_link");
    const hasSkylineCameras = siteCameras.some(item => item.source_type === "skylinewebcams");
    const hasLiveSkylineVideo = siteCameras.some(item => item.source_type === "skylinewebcams" && item.live_video_page === true);
    const summary = hasOnlyExternalLinks
      ? "Esta cámara solo ofrece video en vivo en su página original. RainTrack no puede comprobar si está transmitiendo ni mostrar una miniatura; ábrela para verla cuando esté disponible."
      : hasLiveSkylineVideo
      ? "La página original de SkylineWebcams ofrece video en vivo. RainTrack muestra una miniatura y verifica que la ficha esté disponible; todavía no reproduce ni analiza el flujo de video. Abre la cámara original para verla en directo."
      : hasSkylineCameras
        ? "RainTrack muestra una previsualización externa de SkylineWebcams y verifica la disponibilidad de la ficha. La imagen de previsualización no genera alertas de lluvia."
      : status === "low_visibility"
        ? "La imagen está oscura, tiene interferencia o no ofrece detalle suficiente."
        : status === "offline"
          ? "Las cámaras de este sitio no están proporcionando imágenes."
          : status === "stale"
            ? "Las imágenes disponibles no se han actualizado recientemente."
            : status === "delayed"
              ? "Hay imágenes demoradas."
              : "Imagen reciente. RainTrack no analiza la lluvia en las cámaras: consulta el radar y las estaciones del IMN.";
    const popupHtml = `<div class="camera-popup">
      <div class="camera-popup-summary">${cameraSummary.map(value => `<span>${escapeHtml(value)}</span>`).join("")}</div>
      <div class="camera-popup-status">${escapeHtml(summary)}</div>
      ${cameraRows ? `<div class="camera-popup-list">${cameraRows}</div>` : ""}
      <small class="camera-popup-note">Las imágenes son evidencia visual, no una medición de lluvia. Contrasta siempre con radar y estaciones.</small>
      <a class="camera-popup-site-link" href="${escapeHtml(safeHttpUrl(camera.url, "#"))}" target="_blank" rel="noopener">Abrir página del sitio ↗</a>
    </div>`;
    const marker = new maplibregl.Marker({ element, anchor: "center" })
      .setLngLat([camera.lon, camera.lat])
      .addTo(map);
    element.addEventListener("click", () => showMapDetail({
      eyebrow: "CÁMARAS PÚBLICAS",
      title: camera.name,
      subtitle: camera.zone + " · " + camera.detail,
      content: popupHtml,
      markerElement: element
    }));
    cameraMarkers.push(marker);
  });

  const stationRows = cameraMonitorData && Array.isArray(cameraMonitorData.stations)
    ? cameraMonitorData.stations
    : [];
  (showStations ? PUBLIC_STATIONS : []).forEach(station => {
    const rowForDead = stationRows.find(item => item.id === station.id);
    if (rowForDead && rowForDead.dead) return;
    if (station.externalWidget) {
      const element = document.createElement("button");
      element.type = "button";
      element.className = "camera-marker station-marker pending";
      element.textContent = "🌡️";
      element.setAttribute("aria-label", "Abrir panel meteorológico: " + station.name);
      const popupHtml = `<div class="camera-popup">
        <div class="camera-popup-status">Panel público enlazado desde Parapente Pura Vida. Referencia externa. Su última lectura es de noviembre de 2025 (la estación no transmite), por eso no se usa para la lluvia. Si vuelve a transmitir, RainTrack la incluirá solo con datos de menos de 60 min.</div>
        <iframe class="weatherlink-frame" src="${escapeHtml(station.url)}" title="Condiciones actuales NEOJACO WeatherLink" loading="lazy" referrerpolicy="no-referrer"></iframe>
        <div class="camera-popup-links">
          <a class="camera-popup-link" href="${escapeHtml(station.url)}" target="_blank" rel="noopener">Abrir panel WeatherLink ↗</a>
        </div>
      </div>`;
      const marker = new maplibregl.Marker({ element, anchor: "center" })
        .setLngLat([station.lon, station.lat])
        .addTo(map);
      element.addEventListener("click", () => showMapDetail({
        eyebrow: "PANEL METEOROLÓGICO EXTERNO",
        title: station.name,
        subtitle: station.zone + " · Ubicación de referencia de Jacó",
        content: popupHtml,
        markerElement: element
      }));
      cameraMarkers.push(marker);
      return;
    }

    const observation = stationRows.find(item => item.id === station.id);
    const availability = observation ? observation.availability_status : "not_available";
    const rainObserved = !!(observation && observation.rain_observed &&
      availability === "online");
    const tempValue = observation && observation.temperature_c != null ? Number(observation.temperature_c) : NaN;
    const tempUsable = Number.isFinite(tempValue) && (availability === "online" || availability === "delayed");
    // Solo temperatura: se omiten las estaciones sin lectura reciente.
    if (tempMode && !$("stationsToggle").checked && !tempUsable) return;
    const element = document.createElement("button");
    element.type = "button";
    // Sin lectura reciente (viejo, caído o desconocido): una X gris; al volver a tener datos se pinta normal.
    const noData = !["online", "delayed"].includes(availability);
    element.className = "camera-marker station-marker " + (noData ? "nodata" : rainObserved ? "rain" : availability);
    element.textContent = noData ? "✖" : rainObserved ? "🌧️" : "🌡️";
    if (tempMode && tempUsable) {
      element.className = "camera-marker station-marker temp" + (rainObserved ? " rainy" : "");
      element.textContent = Math.round(tempValue) + "°";
      element.style.background = temperatureColor(tempValue);
      if (extremesNow && extremesNow.high.id === station.id) element.classList.add("extreme-hi");
      if (extremesNow && extremesNow.low.id === station.id) element.classList.add("extreme-lo");
    }
    element.setAttribute("aria-label", "Abrir estación meteorológica: " + station.name);

    const rainHour = observation && observation.rain_last_hour_mm != null && Number.isFinite(Number(observation.rain_last_hour_mm))
      ? Number(observation.rain_last_hour_mm).toFixed(1) + (observation.data_source === "ucr_cigefi_vantage" ? " mm/h" : " mm")
      : "Sin lectura";
    const rainDayRaw = observation && fromUcrRow(observation) ? observation.rain_today_mm : (observation && observation.rain_since_7am_mm);
    const rainDay = rainDayRaw != null && Number.isFinite(Number(rainDayRaw))
      ? Number(rainDayRaw).toFixed(1) + " mm"
      : "Sin lectura";
    const temperature = observation && observation.temperature_c != null && Number.isFinite(Number(observation.temperature_c))
      ? Number(observation.temperature_c).toFixed(1) + " °C"
      : "Sin lectura";
    const wind = observation && observation.wind_speed_kmh != null && Number.isFinite(Number(observation.wind_speed_kmh))
      ? Number(observation.wind_speed_kmh).toFixed(1) + " km/h"
      : "Sin lectura";
    const windDirection = observation && observation.wind_direction_deg != null && Number.isFinite(Number(observation.wind_direction_deg))
      ? Number(observation.wind_direction_deg).toFixed(0) + "°"
      : "Sin lectura";
    const windGust = observation && observation.wind_gust_kmh != null && Number.isFinite(Number(observation.wind_gust_kmh))
      ? Number(observation.wind_gust_kmh).toFixed(1) + " km/h"
      : "Sin lectura";
    const dewPoint = observation && observation.dew_point_c != null && Number.isFinite(Number(observation.dew_point_c))
      ? Number(observation.dew_point_c).toFixed(1) + " °C"
      : "Sin lectura";
    const humidity = observation && observation.humidity_percent != null && Number.isFinite(Number(observation.humidity_percent))
      ? Math.round(Number(observation.humidity_percent)) + "%"
      : "Sin lectura";
    const updated = observation && observation.image_timestamp
      ? new Date(observation.image_timestamp).toLocaleString("es-CR")
      : "Hora de observación no identificada";
    const obsAgeMin = observation && observation.image_timestamp
      ? Math.max(0, Math.round((Date.now() - new Date(observation.image_timestamp).getTime()) / 60000))
      : null;
    const updatedAge = obsAgeMin == null ? "" : obsAgeMin < 90 ? ` (hace ${obsAgeMin} min)` : ` (hace ${Math.round(obsAgeMin / 60)} h)`;
    const stationStatus = observation ? cameraAvailabilityText(availability) : "Esperando primera lectura";
    const isUcr = !!(observation && observation.data_source === "ucr_cigefi_vantage");
    const fromUcr = !!(observation && String(observation.data_source || "").startsWith("ucr_"));
    const stationMessage = rainObserved
      ? (isUcr ? "La estación de la UCR registra lluvia en este momento." : "La estación registró precipitación en la última hora.")
      : observation && availability === "stale"
        ? "La tabla del IMN está desactualizada; no se usa para alertas actuales."
        : fromUcr
          ? (isUcr ? "Lectura de la estación de la UCR (CIGEFI), actualizada cada 5 min; la lluvia es la intensidad actual." : "Registro por minuto de la estación de la UCR (CIGEFI); la lluvia es la suma de la última hora.")
        : observation && observation.data_source === "imn_html_table"
          ? "Lectura instrumental obtenida directamente de la tabla HTML oficial del IMN."
          : "Lectura del IMN pendiente de verificación.";
    const popupHtml = `<div class="camera-popup">
      <div class="camera-popup-status">${escapeHtml(stationMessage)}</div>
      <div class="station-metrics">
        <div class="station-metric"><span>${isUcr ? "Lluvia · intensidad ahora" : "Lluvia · última hora"}</span><strong>${escapeHtml(rainHour)}</strong></div>
        <div class="station-metric"><span>${fromUcr ? "Acumulada hoy" : "Acumulada desde 7 a. m."}</span><strong>${escapeHtml(rainDay)}</strong></div>
        <div class="station-metric"><span>Temperatura</span><strong>${escapeHtml(temperature)}</strong></div>
        <div class="station-metric"><span>Humedad</span><strong>${escapeHtml(humidity)}</strong></div>
        <div class="station-metric"><span>Viento</span><strong>${escapeHtml(wind)}</strong></div>
        <div class="station-metric"><span>Ráfaga máxima</span><strong>${escapeHtml(windGust)}</strong></div>
        <div class="station-metric"><span>Dirección del viento</span><strong>${escapeHtml(windDirection)}</strong></div>
        <div class="station-metric"><span>Punto de rocío</span><strong>${escapeHtml(dewPoint)}</strong></div>
      </div>
      <small class="camera-popup-meta">Estado: ${escapeHtml(stationStatus)} · Observación: ${escapeHtml(updated + updatedAge)} · ${fromUcr ? "Datos de la UCR (CIGEFI)" : "Datos preliminares del IMN"}</small>
      <div class="camera-popup-links">
        <a class="camera-popup-link" href="${escapeHtml(station.tableUrl || station.url)}" target="_blank" rel="noopener">Consultar datos oficiales ↗</a>
        ${station.url && station.url !== station.tableUrl ? '<a class="camera-popup-link" href="' + escapeHtml(station.url) + '" target="_blank" rel="noopener">Ver panel gráfico ↗</a>' : ""}
      </div>
    </div>`;
    const marker = new maplibregl.Marker({ element, anchor: "center" })
      .setLngLat([station.lon, station.lat])
      .addTo(map);
    element.addEventListener("click", () => showMapDetail({
      eyebrow: "ESTACIÓN METEOROLÓGICA",
      title: station.name,
      subtitle: station.zone + " · Fuente oficial IMN" + (station.coordinateNote ? " · " + station.coordinateNote : ""),
      content: popupHtml,
      markerElement: element
    }));
    cameraMarkers.push(marker);
  });
}

function refreshImnImage() {
  const productKey = $('imnProduct').value;
  const product = IMN_PRODUCTS[productKey];
  if (!product) return;

  const image = $('imnMapImage');
  const status = $('imnMapStatus');
  $('imnCardTitle').textContent = "IMN · " + product.label;
  $('imnSourceLink').href = safeHttpUrl(product.source, "#");
  image.hidden = true;
  status.textContent = "Solicitando imagen al IMN…";
  status.className = "imn-card-status loading";

  image.onload = () => {
    image.hidden = false;
    const consulted = new Date().toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit" });
    status.textContent = "Imagen recibida · Consultada a las " + consulted + ". Revisa la fecha/hora impresa dentro del producto para conocer su observación.";
    status.className = "imn-card-status success";
  };
  image.onerror = () => {
    image.hidden = true;
    status.textContent = "No se pudo cargar esta imagen desde el IMN. Usa el enlace oficial para comprobar su disponibilidad.";
    status.className = "imn-card-status error-text";
  };

  const separator = product.url.includes("?") ? "&" : "?";
  image.src = product.url + separator + "raintrack=" + Date.now();
}

function setImnVisibility(visible) {
  $('imnMapCard').hidden = !visible;
  if (visible) refreshImnImage();
}

function updateZoomHint() {
  if (!map || !mapReady) return;
  const config = RADAR_SOURCES[radarSourceKey];
  const zoom = map.getZoom();
  if (zoom > config.maxZoom + 0.2) {
    $("mapStatusChip").textContent = "Zoom " + zoom.toFixed(1) + " · La fuente " + config.label + " no aporta más detalle nativo al acercar.";
  }
}

function syncBasemapButton() {
  const b = $("basemapQuick");
  if (!b) return;
  b.textContent = basemapMode === "dark" ? "🌙" : "☀️";
  b.title = basemapMode === "dark" ? "Fondo oscuro · toca para fondo claro" : "Fondo claro · toca para fondo oscuro";
}

function fromUcrRow(row) {
  return !!(row && String(row.data_source || "").startsWith("ucr_"));
}

function applyBasemap(mode) {
  basemapMode = mode === "light" ? "light" : "dark";
  syncBasemapButton();
  try { localStorage.setItem(BASEMAP_STORAGE_KEY, basemapMode); } catch (e) {}
  $("mapShell").classList.toggle("map-dark", basemapMode === "dark");
  if (!map || !mapReady) return;
  map.setStyle(MAP_STYLES[basemapMode], { diff: false });
  map.once("style.load", async () => {
    try { await addCostaRicaFocusMask(); } catch (error) { console.warn("Contorno de Costa Rica no disponible:", error); }
    if (lastRouteDraw) { try { drawRouteOnMap(lastRouteDraw.route, lastRouteDraw.origin, lastRouteDraw.destination, lastRouteDraw.levels || undefined); } catch (e) {} }
    if (!ownRainSelected && radarFrames.length) showRadarFrame(radarFrameIndex);
  });
}

function removeRadarLayer() {
  if (!mapReady) return;
  if (map.getLayer("raintrack-radar-layer")) map.removeLayer("raintrack-radar-layer");
  if (map.getSource("raintrack-radar-source")) map.removeSource("raintrack-radar-source");
}

function radarTileUrl(frame, metadata, config) {
  const host = String(metadata.host || config.fallbackHost).replace(/\/$/, "");
  const path = String(frame.path || "");
  return host + path + "/256/{z}/{x}/{y}/" + librewxrColorScheme + "/" + config.smooth + "_" + config.snow + ".png";
}

function showOwnRainSource() {
  stopRadarAnimation();
  removeRadarLayer();
  radarFrames = [];
  $("frameSlider").disabled = true;
  $("playRadar").disabled = true;
  $("librewxrStyleControl").hidden = true;
  $("radarLegend").hidden = true;
  const gen = cameraMonitorData && cameraMonitorData.generated_at ? new Date(cameraMonitorData.generated_at) : null;
  const when = gen && !Number.isNaN(gen.getTime())
    ? gen.toLocaleTimeString("es-CR", { hour: "numeric", minute: "2-digit" }) : "esperando datos";
  $("radarStatus").textContent = "🌧️ Lluvia medida · IMN";
  $("radarStatus").className = "radar-title";
  const genAge = gen && !Number.isNaN(gen.getTime()) ? Math.max(0, Math.round((Date.now() - gen.getTime()) / 60000)) : null;
  $("radarTime").textContent = "Estaciones del IMN · lectura de las " + when + (genAge == null ? "" : " (hace " + genAge + " min)");
  $("frameLabel").textContent = "--";
  $("mapToolbar").classList.add("own-rain-mode");
  if (window.RainTrackOwnRain) { window.RainTrackOwnRain.rebuild(); window.RainTrackOwnRain.sync(); }
  const storms = window.RainTrackOwnRain ? window.RainTrackOwnRain.stormCount() : 0;
  const cellsNow = window.RainTrackOwnRain ? window.RainTrackOwnRain.cellCount() : 0;
  const stats = $("ownRainStats");
  stats.hidden = false;
  stats.innerHTML =
    `<span class="orc ${cellsNow ? "on" : ""}"><b>${cellsNow}</b> ${cellsNow === 1 ? "estación con lluvia" : "estaciones con lluvia"}</span>` +
    `<span class="orc ${storms ? "storm" : ""}"><b>${storms}</b> ${storms === 1 ? "tormenta" : "tormentas"}</span>` +
    (window.RainTrackOwnRain && window.RainTrackOwnRain.homeRain() ? `<span class="orc on">📷 Lluvia en casa (estimada)</span>` : "") +
    `<span class="orc hint">Estaciones midiendo · 📷 casa estimada</span>`;
  $("mapStatusChip").textContent = storms
    ? "⛈️ " + storms + (storms === 1 ? " zona con tormenta" : " zonas con tormenta") + " · lluvia intensa medida"
    : cellsNow ? "🌧️ Lluvia medida en " + cellsNow + (cellsNow === 1 ? " estación" : " estaciones") : "☀️ Sin lluvia medida ahora · estaciones IMN";
  const stale = genAge != null && genAge > 30;
  $("radarTime").classList.toggle("warn", stale);
  if (stale && !cellsNow && !storms) {
    $("mapStatusChip").textContent = "⏳ Datos de hace " + (genAge >= 90 ? Math.round(genAge / 60) + " h" : genAge + " min") + " · pueden estar desactualizados";
  }
}

async function loadRadarSource() {
  if (!mapReady) return;
  stopRadarAnimation();

  if ($("radarSource").value === "raintrack") {
    localStorage.setItem(SOURCE_STORAGE_KEY, "raintrack");
    ownRainSelected = true;
    showOwnRainSource();
    return;
  }
  ownRainSelected = false;
  $("mapToolbar").classList.remove("own-rain-mode");
  $("ownRainStats").hidden = true;
  if (window.RainTrackOwnRain) window.RainTrackOwnRain.sync();

  const selectedSource = $("radarSource").value;
  radarSourceKey = RADAR_SOURCES[selectedSource] ? selectedSource : "librewxr";
  $("radarSource").value = radarSourceKey;
  localStorage.setItem(SOURCE_STORAGE_KEY, radarSourceKey);

  const config = RADAR_SOURCES[radarSourceKey];
  $("librewxrStyleControl").hidden = radarSourceKey !== "librewxr";
  $("librewxrColorScheme").value = String(librewxrColorScheme);
  $("radarStatus").textContent = "Consultando " + config.label + "…";
  $("radarStatus").className = "loading";
  $("radarTime").textContent = "Obteniendo imágenes recientes";
  $("mapStatusChip").textContent = "Consultando fuente meteorológica…";
  removeRadarLayer();

  try {
    $("radarLegend").hidden = false;

    const metadata = await fetchJson(config.metadataUrl);
    const past = Array.isArray(metadata.radar?.past) ? metadata.radar.past : [];
    // RainViewer mantiene únicamente imágenes observadas; LibreWXR también puede aportar nowcast.
    const future = radarSourceKey === "librewxr" && Array.isArray(metadata.radar?.nowcast)
      ? metadata.radar.nowcast : [];

    if (!past.length) throw new Error("La fuente no devolvió imágenes disponibles.");

    radarMetadata = metadata;
    radarFrames = [
      ...past.map(frame => ({ ...frame, frameType: "observed" })),
      ...future.map(frame => ({ ...frame, frameType: "forecast" }))
    ];

    radarFrameIndex = past.length - 1;
    $("frameSlider").disabled = radarFrames.length <= 1;
    $("frameSlider").min = "0";
    $("frameSlider").max = String(Math.max(0, radarFrames.length - 1));
    $("frameSlider").value = String(radarFrameIndex);
    $("playRadar").disabled = radarFrames.length <= 1;
    showRadarFrame(radarFrameIndex);

    const lastObserved = past[past.length - 1];
    $("radarStatus").textContent = "Catálogo de imágenes recibido · " + config.label;
    $("radarStatus").className = "muted";
    $("radarTime").textContent = "Último mosaico publicado: " + formatClockFromTimestamp(lastObserved.time);

    $("mapStatusChip").textContent = "LibreWXR · precipitación global estimada por satélite";
    $("radarSourceNote").innerHTML =
      'En Costa Rica, LibreWXR utiliza principalmente NOAA RRQPE, una <strong>estimación satelital infrarroja de precipitación</strong>, no una medición directa de radar terrestre. Tiene una cadencia aproximada de 10 minutos y una latencia mediana cercana a 17 minutos; puede subestimar lluvias cálidas o estratiformes. Su cobertura geográfica es más amplia, pero debe contrastarse con estaciones y avisos oficiales. Fuente: <a href="https://librewxr.net/" target="_blank" rel="noopener">LibreWXR</a>.';

    updateZoomHint();
  } catch (error) {
    console.error("Error al cargar fuente de precipitación:", error);
    removeRadarLayer();
    $("radarStatus").textContent = "Fuente no disponible";
    $("radarStatus").className = "error-text";
    $("radarTime").textContent = error && error.message
      ? error.message
      : "No se pudo obtener una imagen reciente.";
    $("mapStatusChip").textContent = "El mapa base sigue funcionando; la capa de precipitación no está disponible.";
    $("radarSourceNote").textContent = error && error.message
      ? error.message + " Revisa la clave, los permisos, el límite de solicitudes o la disponibilidad del proveedor."
      : "La fuente no respondió o no tiene mosaicos disponibles. La capa base del mapa sigue funcionando.";
    $("frameLabel").textContent = "--";
    $("frameSlider").disabled = true;
    $("playRadar").disabled = true;
  }
}

function showRadarFrame(index) {
  if (!mapReady || !radarMetadata || !radarFrames.length) return;
  const safeIndex = Math.max(0, Math.min(Number(index), radarFrames.length - 1));
  radarFrameIndex = safeIndex;
  const frame = radarFrames[safeIndex];
  const config = RADAR_SOURCES[radarSourceKey];

  removeRadarLayer();

  const tileUrl = radarTileUrl(frame, radarMetadata, config);
  map.addSource("raintrack-radar-source", {
    type: "raster",
    tiles: [tileUrl],
    tileSize: 256,
    minzoom: 0,
    maxzoom: config.maxZoom,
    attribution: ({
      librewxr: "Precipitation data: LibreWXR / NOAA RRQPE"
    })[radarSourceKey] || "Precipitation data"
  });

  const firstSymbol = map.getStyle().layers.find(layer => layer.type === "symbol");
  const layerDefinition = {
    id: "raintrack-radar-layer",
    type: "raster",
    source: "raintrack-radar-source",
    paint: {
      "raster-opacity": 0.76,
      "raster-fade-duration": 0,
      "raster-resampling": "nearest"
    }
  };

  if (firstSymbol) map.addLayer(layerDefinition, firstSymbol.id);
  else map.addLayer(layerDefinition);

  // Si hay una ruta solicitada, mantenerla visible por encima de la capa de radar.
  if (routeIsVisible) {
    if (firstSymbol) {
      if (map.getLayer("raintrack-route-casing")) map.moveLayer("raintrack-route-casing", firstSymbol.id);
      if (map.getLayer("raintrack-route-line")) map.moveLayer("raintrack-route-line", firstSymbol.id);
    } else {
      if (map.getLayer("raintrack-route-casing")) map.moveLayer("raintrack-route-casing");
      if (map.getLayer("raintrack-route-line")) map.moveLayer("raintrack-route-line");
    }
  }

  $("frameSlider").value = String(safeIndex);
  const latestObserved = radarFrames.filter(item => item.frameType === "observed").slice(-1)[0];
  if (frame.frameType === "forecast" && latestObserved) {
    const minutes = Math.max(0, Math.round((frame.time - latestObserved.time) / 60));
    $("frameLabel").textContent = "Proyección +" + minutes + " min";
    $("radarTime").textContent = "Proyección experimental · +" + minutes + " minutos";
  } else if (frame.frameType === "forecast") {
    const firstFrameTime = radarFrames[0] ? radarFrames[0].time : frame.time;
    const hours = Math.max(0, Math.round((frame.time - firstFrameTime) / 3600));
    $("frameLabel").textContent = hours === 0 ? "Pronóstico actual" : "Pronóstico +" + hours + " h";
    $("radarTime").textContent = "Pronóstico · " + formatClockFromTimestamp(frame.time);
  } else {
    $("frameLabel").textContent = formatClockFromTimestamp(frame.time);
    $("radarTime").textContent = "Imagen correspondiente a las " + formatClockFromTimestamp(frame.time);
  }
}

function stopRadarAnimation() {
  if (radarPlayTimer) {
    clearInterval(radarPlayTimer);
    radarPlayTimer = null;
  }
  const button = $("playRadar");
  if (button) button.textContent = "▶ Reproducir";
}

function toggleRadarAnimation() {
  if (radarPlayTimer) {
    stopRadarAnimation();
    return;
  }
  if (radarFrames.length < 2) return;
  $("playRadar").textContent = "Ⅱ Pausar";
  radarPlayTimer = setInterval(() => {
    let next = radarFrameIndex + 1;
    if (next >= radarFrames.length) next = 0;
    showRadarFrame(next);
  }, 750);
}

// ------------------------------------------------------------
// BÚSQUEDA DE LOCALIDADES DE COSTA RICA
// ------------------------------------------------------------
async function searchLocations(query) {
  const url = new URL(OPEN_METEO_GEOCODING);
  url.search = new URLSearchParams({
    name: query,
    count: "10",
    language: "es",
    countryCode: "CR",
    format: "json"
  }).toString();

  const data = await fetchJson(url.toString());
  return (data.results || []).filter(item => item.country_code === "CR");
}

function renderSearchResults(results) {
  const container = $("searchResults");
  container.innerHTML = "";

  if (!results.length) {
    container.innerHTML = '<p class="tiny">No encontré coincidencias. Prueba con el nombre del cantón o de la provincia.</p>';
    return;
  }

  results.forEach(result => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "search-result";

    const primary = document.createElement("span");
    const name = document.createElement("strong");
    name.textContent = result.name || "Localidad";
    const details = document.createElement("small");
    details.textContent = [result.admin2, result.admin1, result.country].filter(Boolean).join(" · ");
    primary.append(name, details);

    const arrow = document.createElement("span");
    arrow.textContent = "Consultar →";
    arrow.className = "accent small";

    button.append(primary, arrow);
    button.addEventListener("click", () => {
      const location = {
        name: result.name || "Destino",
        lat: Number(result.latitude),
        lon: Number(result.longitude),
        detail: [result.admin2, result.admin1, result.country].filter(Boolean).join(", ")
      };
      destinationLocation = location;
      $("conditionsSection").hidden = false;
      $("searchInput").value = location.name;
      container.innerHTML = "";
      loadWeatherForLocation(location, "destination");
      if (mapReady) {
        map.flyTo({ center: [location.lon, location.lat], zoom: 10.5, speed: 1.15 });
        updateMapMarkers();
      }
      $("mapLocationChip").textContent = "📍 " + location.name;
    });

    container.appendChild(button);
  });
}

$("searchForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = $("searchInput").value.trim();
  if (query.length < 2) return;

  $("searchButton").disabled = true;
  $("searchButton").textContent = "Buscando…";
  $("searchResults").innerHTML = '<p class="tiny loading">Buscando localidades de Costa Rica…</p>';

  try {
    const results = await searchLocations(query);
    renderSearchResults(results);
  } catch (error) {
    console.error(error);
    $("searchResults").innerHTML = '<p class="tiny error-text">No se pudo consultar el buscador. Revisa tu conexión e inténtalo de nuevo.</p>';
  } finally {
    $("searchButton").disabled = false;
    $("searchButton").textContent = "Buscar";
  }
});

// ------------------------------------------------------------
// RUTAS METEOROLÓGICAS
// ------------------------------------------------------------
function setRouteMode(mode) {
  if (routeIsVisible) clearRouteLayers();
  routeMode = mode === "temporary" ? "temporary" : "saved";
  $("routeSavedMode").classList.toggle("active", routeMode === "saved");
  $("routeTempMode").classList.toggle("active", routeMode === "temporary");
  $("routeSavedSection").hidden = routeMode !== "saved";
  $("routeTempSection").hidden = routeMode !== "temporary";
  resetRouteResult();
  updateSavedWorkStatus();
}

// Borra el resultado anterior (cambió el sentido, la hora o el destino).
function resetRouteResult() {
  if (routeIsVisible) clearRouteLayers();
  lastRouteDraw = null;
  $("routeResult").hidden = true;
  $("routeResult").innerHTML = "";
  $("routeClearBtn").hidden = true;
}

function syncRouteChips() {
  document.querySelectorAll("#routeDirectionChips .route-chip").forEach(chip =>
    chip.classList.toggle("active", chip.dataset.dir === routeDirection));
  document.querySelectorAll("#routeDepartChips .route-chip").forEach(chip =>
    chip.classList.toggle("active", Number(chip.dataset.min) === routeDepartMin));
}

function updateSavedWorkStatus() {
  const status = $("savedWorkStatus");
  if (!status) return;
  if (routeWorkLocation) {
    status.innerHTML = `<span class="route-place-name">💼 <b>${escapeHtml(routeWorkLocation.name)}</b></span><button class="route-link" type="button" data-act="change-work">${routeWorkEditing ? "Listo" : "Cambiar"}</button>`;
  } else {
    status.innerHTML = '<span class="route-place-name">💼 Indica dónde trabajas</span>';
  }
  $("routeWorkEdit").hidden = !(routeWorkEditing || !routeWorkLocation);
}

function saveWorkRouteDestination(location) {
  routeWorkLocation = {
    name: String(location.name || "Trabajo"),
    lat: Number(location.lat),
    lon: Number(location.lon),
    detail: String(location.detail || "Destino laboral guardado")
  };
  try { localStorage.setItem(ROUTE_WORK_STORAGE_KEY, JSON.stringify(routeWorkLocation)); } catch (e) {}
  resetRouteResult();
  routeWorkEditing = false;
  $("routeWorkSearchResults").innerHTML = "";
  updateSavedWorkStatus();
  $("mapStatusChip").textContent = "Trabajo guardado · " + routeWorkLocation.name;
}

function beginRouteMapPick(mode) {
  routePickMode = mode;
  $("routePickHint").hidden = false;
  $("routePickHint").innerHTML = `Toca el punto en el mapa (acércalo para más precisión).<br><button class="btn ghost small-btn" id="routePickCancel" type="button" style="margin-top:7px">Cancelar</button>`;
  $("routePickCancel").addEventListener("click", cancelRouteMapPick);
  if (mapReady) map.getCanvas().style.cursor = "crosshair";
  $("mapStatusChip").textContent = mode === "work"
    ? "Toca en el mapa dónde trabajas"
    : "Toca en el mapa tu destino";
  $("routePanel").hidden = false;
  $("routeToggle").setAttribute("aria-expanded", "true");
}

function cancelRouteMapPick() {
  routePickMode = null;
  $("routePickHint").hidden = true;
  if (mapReady) map.getCanvas().style.cursor = "";
}

async function searchRoutePlaces(query, resultContainerId, mode) {
  const container = $(resultContainerId);
  if (!query || query.trim().length < 2) {
    container.innerHTML = '<p class="tiny">Escribe al menos dos caracteres.</p>';
    return;
  }
  container.innerHTML = '<p class="tiny loading">Buscando localidades de Costa Rica…</p>';
  try {
    const results = await searchLocations(query.trim());
    container.innerHTML = "";
    if (!results.length) {
      container.innerHTML = '<p class="tiny">No encontré ese lugar. Prueba otro nombre o márcalo en el mapa.</p>';
      return;
    }
    results.forEach(result => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "route-search-result";
      const name = document.createElement("span");
      name.innerHTML = `<strong>${escapeHtml(result.name || "Localidad")}</strong><small>${escapeHtml([result.admin2, result.admin1, result.country].filter(Boolean).join(" · "))}</small>`;
      const choose = document.createElement("span");
      choose.className = "accent";
      choose.textContent = "Elegir →";
      button.append(name, choose);
      button.addEventListener("click", () => {
        const location = {
          name: result.name || "Destino",
          lat: Number(result.latitude),
          lon: Number(result.longitude),
          detail: [result.admin2, result.admin1, result.country].filter(Boolean).join(", ")
        };
        if (mode === "work") {
          saveWorkRouteDestination(location);
          $("routeWorkSearchInput").value = location.name;
        } else {
          routeTemporaryDestination = location;
          resetRouteResult();
          $("routeTempSearchInput").value = location.name;
          container.innerHTML = '<p class="tiny success">✓ Destino: ' + escapeHtml(location.name) + '</p>';
        }
      });
      container.appendChild(button);
    });
  } catch (error) {
    console.error("Error al buscar destino de ruta:", error);
    container.innerHTML = '<p class="tiny error-text">No se pudo consultar el buscador. Inténtalo de nuevo.</p>';
  }
}

function clearRouteLayers() {
  if (!mapReady) return;
  ["raintrack-route-line", "raintrack-route-casing"].forEach(id => {
    if (map.getLayer(id)) map.removeLayer(id);
  });
  if (map.getSource("raintrack-route-source")) map.removeSource("raintrack-route-source");
  if (routeStartMarker) { routeStartMarker.remove(); routeStartMarker = null; }
  if (routeEndMarker) { routeEndMarker.remove(); routeEndMarker = null; }
  routeIsVisible = false;
}

// Quita la ruta del mapa pero deja el panel abierto para probar otra.
function removeRoute() {
  resetRouteResult();
  lastRouteDraw = null;
  if (mapReady) showCostaRicaOverview(true);
  $("mapStatusChip").textContent = "🇨🇷 Costa Rica · Mapa normal";
}

function routeDistanceKm(a, b) {
  const rad = value => value * Math.PI / 180;
  const dLat = rad(b[1] - a[1]);
  const dLon = rad(b[0] - a[0]);
  const lat1 = rad(a[1]);
  const lat2 = rad(b[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function sampleRouteLine(coordinates, distanceKm) {
  const cumulative = [0];
  for (let i = 1; i < coordinates.length; i++) {
    cumulative.push(cumulative[i - 1] + routeDistanceKm(coordinates[i - 1], coordinates[i]));
  }
  const total = cumulative[cumulative.length - 1] || distanceKm;
  const count = Math.min(ROUTE_WEATHER_SAMPLES_MAX, Math.max(3, Math.ceil(total / 12) + 1));
  const samples = [];

  for (let sampleIndex = 0; sampleIndex < count; sampleIndex++) {
    const fraction = count === 1 ? 0 : sampleIndex / (count - 1);
    const target = total * fraction;
    let segment = 1;
    while (segment < cumulative.length - 1 && cumulative[segment] < target) segment++;
    const startDistance = cumulative[segment - 1] || 0;
    const endDistance = cumulative[segment] || startDistance;
    const segmentFraction = endDistance === startDistance ? 0 : (target - startDistance) / (endDistance - startDistance);
    const start = coordinates[segment - 1] || coordinates[0];
    const end = coordinates[segment] || coordinates[coordinates.length - 1];
    samples.push({
      fraction,
      distanceAlongKm: total * fraction,
      coordinate: [
        start[0] + (end[0] - start[0]) * segmentFraction,
        start[1] + (end[1] - start[1]) * segmentFraction
      ]
    });
  }
  return samples;
}

async function getFreshGpsForRoute() {
  if (!navigator.geolocation) throw new Error("Este navegador no permite obtener ubicación GPS.");
  return await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      position => resolve({
        name: "Mi ubicación actual",
        lat: position.coords.latitude,
        lon: position.coords.longitude,
        detail: "GPS leído al solicitar la ruta"
      }),
      error => reject(new Error(error.code === 1
        ? "Permite el acceso al GPS para analizar una ruta desde tu ubicación actual."
        : "No se pudo obtener tu GPS. Comprueba la ubicación del teléfono e inténtalo de nuevo.")),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  });
}

async function getRouteWeather(location) {
  const params = new URLSearchParams({
    latitude: String(location.lat),
    longitude: String(location.lon),
    current: "precipitation,rain,showers,weather_code",
    hourly: "precipitation_probability,precipitation,rain,showers,weather_code",
    forecast_days: "2",
    timezone: "America/Costa_Rica"
  });
  return await fetchJson(OPEN_METEO_FORECAST + "?" + params.toString());
}

function nearestHourlyForecast(data, eta) {
  const times = data.hourly && data.hourly.time ? data.hourly.time : [];
  if (!times.length) return null;
  // Open-Meteo devuelve hora local sin offset. La lluvia y la probabilidad de cada marca cubren la hora
  // ANTERIOR (la marca de las 6:00 es de 5:00 a 6:00), así que para llegar a las 5:25 vale la de las 6:00.
  const stamps = times.map(time => new Date(time + "-06:00").getTime());
  let index = stamps.findIndex(stamp => stamp >= eta.getTime());
  if (index < 0) index = stamps.length - 1;
  // El tipo de tiempo es del instante de la marca: se toma la más cercana, y si alguna de las dos anuncia tormenta, esa.
  const nearest = index > 0 && Math.abs(stamps[index - 1] - eta.getTime()) < Math.abs(stamps[index] - eta.getTime()) ? index - 1 : index;
  const codes = [nearest, index].map(i => Number(data.hourly.weather_code?.[i] ?? 0));
  const stormCode = codes.find(code => [95, 96, 99].includes(code));
  return {
    time: times[index],
    probability: Number(data.hourly.precipitation_probability?.[index] ?? 0),
    precipitation: Number(data.hourly.precipitation?.[index] ?? 0),
    rain: Number(data.hourly.rain?.[index] ?? 0),
    showers: Number(data.hourly.showers?.[index] ?? 0),
    weatherCode: stormCode !== undefined ? stormCode : codes[0]
  };
}

function isRainWeatherCode(code) {
  return [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(Number(code));
}

function getRouteCurrentPrecipitationMm(current) {
  const values = ["precipitation", "rain", "showers"]
    .map(key => current?.[key])
    .filter(value => value !== null && value !== undefined && value !== "")
    .map(Number)
    .filter(value => Number.isFinite(value) && value >= 0);
  return values.length ? Math.max(...values) : null;
}

function getRouteCurrentRainComponentMm(current) {
  const values = ["rain", "showers"]
    .map(key => current?.[key])
    .filter(value => value !== null && value !== undefined && value !== "")
    .map(Number)
    .filter(value => Number.isFinite(value) && value >= 0);
  return values.length ? Math.max(...values) : null;
}

function formatRouteDuration(seconds) {
  const totalMinutes = Math.max(1, Math.round(Number(seconds || 0) / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours ? `${hours} h ${minutes} min` : `${minutes} min`;
}

// Colorea la línea según el nivel de cada punto analizado (verde, ámbar, rojo, morado).
function routeGradientExpression(levels) {
  const n = levels.length;
  if (n < 2) return null;
  const color = i => ROUTE_LEVELS[levels[i]].color;
  const stops = [0, color(0)];
  for (let i = 0; i < n - 1; i++) {
    const mid = (i + 0.5) / (n - 1);
    stops.push(mid - 0.0005, color(i), mid + 0.0005, color(i + 1));
  }
  stops.push(1, color(n - 1));
  return ["interpolate", ["linear"], ["line-progress"], ...stops];
}

function drawRouteOnMap(route, origin, destination, levels) {
  const keep = lastRouteDraw && lastRouteDraw.route === route ? lastRouteDraw.levels : null;
  const useLevels = levels || keep || null;
  lastRouteDraw = { route, origin, destination, levels: useLevels };
  clearRouteLayers();
  const feature = { type: "Feature", properties: {}, geometry: route.geometry };
  map.addSource("raintrack-route-source", { type: "geojson", data: feature, lineMetrics: true });
  const firstSymbol = map.getStyle().layers.find(layer => layer.type === "symbol");
  const gradient = useLevels ? routeGradientExpression(useLevels) : null;
  const casing = {
    id: "raintrack-route-casing",
    type: "line",
    source: "raintrack-route-source",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#0b1220", "line-width": 9, "line-opacity": 0.85 }
  };
  const line = {
    id: "raintrack-route-line",
    type: "line",
    source: "raintrack-route-source",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: gradient
      ? { "line-gradient": gradient, "line-width": 5.5, "line-opacity": 1 }
      : { "line-color": "#38bdf8", "line-width": 5.5, "line-opacity": 0.98 }
  };
  if (firstSymbol) {
    map.addLayer(casing, firstSymbol.id);
    map.addLayer(line, firstSymbol.id);
  } else {
    map.addLayer(casing);
    map.addLayer(line);
  }

  const startElement = document.createElement("div");
  startElement.className = "route-map-marker start";
  startElement.textContent = "A";
  routeStartMarker = new maplibregl.Marker({ element: startElement })
    .setLngLat([origin.lon, origin.lat])
    .setPopup(new maplibregl.Popup({ offset: 12 }).setText("Salida: " + origin.name))
    .addTo(map);

  const endElement = document.createElement("div");
  endElement.className = "route-map-marker end";
  endElement.textContent = "B";
  routeEndMarker = new maplibregl.Marker({ element: endElement })
    .setLngLat([destination.lon, destination.lat])
    .setPopup(new maplibregl.Popup({ offset: 12 }).setText("Llegada: " + destination.name))
    .addTo(map);

  if (!levels) {
    const bounds = new maplibregl.LngLatBounds();
    route.geometry.coordinates.forEach(coordinate => bounds.extend(coordinate));
    map.fitBounds(bounds, { padding: { top: 70, bottom: 75, left: 45, right: 45 }, duration: 800, maxZoom: 11.5 });
  }
  routeIsVisible = true;
}

// ¿Qué dicen las estaciones del IMN cerca de este punto? (mediciones, no modelo)
function routeStationEvidence(lat, lon) {
  const out = { covered: false, rainy: null, dry: null };
  freshStationRows().forEach(item => {
    const km = distanceKm(lat, lon, item.lat, item.lon);
    if (km > ROUTE_STATION_RADIUS_KM) return;
    out.covered = true;
    const entry = { name: stationShortName(item.row), mm: item.mm, km };
    if (item.mm > 0) { if (!out.rainy || item.mm > out.rainy.mm) out.rainy = entry; }
    else if (!out.dry || km < out.dry.km) out.dry = entry;
  });
  return out;
}

// ¿La cámara de casa ve lluvia y este punto de la ruta está dentro de su zona?
function routeHomeCameraRain(lat, lon) {
  const summary = homeCameraSummary();
  if (!homeRainEstimate(summary.estimate)) return false;
  return summary.rows.some(row => homeRainEstimate(row.estimate) &&
    distanceKm(lat, lon, Number(row.lat), Number(row.lon)) <= homeRowRadiusKm(row));
}

function routeClock(date) {
  return date.toLocaleTimeString("es-CR", { hour: "numeric", minute: "2-digit" });
}

// Decide el nivel de un punto combinando, en este orden de confianza:
// rayos reales > estaciones del IMN y cámara de casa > pronóstico a la hora de llegada > modelo actual.
// Lo medido "ahora" solo pesa si llegas pronto; si llegas más tarde decide el pronóstico.
function assessRoutePoint(ev) {
  const near = ev.minutesAway <= 25;
  const soon = ev.minutesAway <= 75;
  const st = ev.station || { covered: false, rainy: null, dry: null };
  if (!ev.model && !ev.forecast && !st.covered && !(ev.bolts > 0) && !ev.homeCam) return { level: 0, reason: "Sin datos de este tramo" };
  // Lo medido ahora no dice nada de una llegada lejana: sin pronóstico para esa hora no se afirma "despejado".
  if (!ev.forecast && !soon) return { level: 0, reason: "Sin pronóstico para esa hora" };
  let level = 1;
  let reason = st.covered && st.dry ? "Sin lluvia (" + st.dry.name + ")" : "Sin lluvia prevista";
  const bump = (newLevel, text) => { if (newLevel > level) { level = newLevel; reason = text; } };

  if (ev.bolts >= 2) {
    if (near) bump(4, "⚡ Rayos cerca ahora (" + ev.bolts + " en 15 min)");
    else if (soon) bump(2, "⚡ Hay rayos cerca ahora");
  }
  if (st.rainy) {
    const amount = st.rainy.mm.toFixed(1).replace(".", ",") + " mm en la última hora";
    const where = st.rainy.name + " · a " + Math.max(1, Math.round(st.rainy.km)) + " km";
    if (near) bump(st.rainy.mm >= 8 ? 4 : 3, "🌧 " + amount + " · " + where);
    else if (soon) bump(2, "🌧 Llueve ahora cerca (" + where + ")");
  }
  if (ev.homeCam) {
    if (near) bump(3, "📷 La cámara de casa ve lluvia");
    else if (soon) bump(2, "📷 La cámara de casa ve lluvia ahora");
  }
  if (ev.model && ev.model.rain && near && !st.covered) {
    bump(3, "Lluvia según el modelo (sin estaciones cerca)");
  } else if (ev.model && ev.model.weak && !st.covered && near) {
    bump(2, "Señal débil del modelo");
  }
  if (ev.forecast) {
    const f = ev.forecast;
    const when = routeClock(ev.eta);
    if (f.probability >= 50 || f.precipitation >= 0.1) {
      const strong = f.probability >= 70 && f.precipitation >= 1;
      const storm = [95, 96, 99].includes(f.weatherCode);
      bump(strong || storm ? 3 : 2, (storm ? "⛈ Tormenta posible " : "🌦 ") + Math.round(f.probability) + " % de lluvia hacia las " + when);
    }
  }
  return { level, reason };
}

function routeVerdict(results) {
  const known = results.filter(item => item.level > 0);
  if (!known.length) return { level: 0, title: "Sin datos para decidir", icon: "❔" };
  const worst = Math.max(...known.map(item => item.level));
  const worstPoint = known.find(item => item.level === worst);
  const km = Math.round(worstPoint.distanceAlongKm);
  const at = " · km " + km + " · " + routeClock(worstPoint.eta);
  if (worst === 4) return { level: 4, icon: "⛈️", title: "Tormenta en la ruta", where: at };
  if (worst === 3) return { level: 3, icon: "🌧️", title: "Lluvia en la ruta", where: at };
  if (worst === 2) return { level: 2, icon: "🌦️", title: "Posible lluvia", where: at };
  return { level: 1, icon: "☀️", title: "Ruta despejada", where: "" };
}

function renderRouteAnalysis(route, results, origin, destination, directionLabel, departure) {
  const verdict = routeVerdict(results);
  const meta = ROUTE_LEVELS[verdict.level];
  const arrival = new Date(departure.getTime() + route.duration * 1000);
  const missing = results.filter(item => item.level === 0).length;

  const strip = results.map((item, index) => {
    const info = ROUTE_LEVELS[item.level];
    const pos = index === 0 ? "A" : index === results.length - 1 ? "B" : "";
    return `<span class="route-seg ${info.key}" title="Km ${Math.round(item.distanceAlongKm)} · ${escapeHtml(info.label)}">${pos}</span>`;
  }).join("");

  // Hasta 3 avisos, los más graves primero.
  const issues = results.filter(item => item.level >= 2)
    .sort((x, y) => y.level - x.level || x.distanceAlongKm - y.distanceAlongKm).slice(0, 3)
    .sort((x, y) => x.distanceAlongKm - y.distanceAlongKm)
    .map(item => `<li><b>Km ${Math.round(item.distanceAlongKm)}</b> · ${routeClock(item.eta)}<span>${escapeHtml(item.reason)}</span></li>`).join("");

  const detail = results.map((item, index) => {
    const info = ROUTE_LEVELS[item.level];
    const name = index === 0 ? "Salida" : index === results.length - 1 ? "Llegada" : "Km " + Math.round(item.distanceAlongKm);
    return `<div class="route-row"><i class="route-dot ${info.key}"></i><div><b>${name}</b> · ${routeClock(item.eta)}<small>${escapeHtml(item.reason)}</small></div><em class="route-pill ${info.key}">${info.label}</em></div>`;
  }).join("");

  const delayed = departure.getTime() - Date.now() > 60000;
  $("routeResult").innerHTML = `
    <div class="route-verdict ${meta.key}">
      <span class="route-verdict-icon">${verdict.icon}</span>
      <div><strong>${verdict.title}</strong><small>${escapeHtml(origin.name)} → ${escapeHtml(destination.name)}${escapeHtml(verdict.where || "")}</small></div>
    </div>
    <div class="route-facts">
      <div><b>${(route.distance / 1000).toFixed(0)} km</b><span>distancia</span></div>
      <div><b>${formatRouteDuration(route.duration)}</b><span>${delayed ? "sales " + routeClock(departure) : "de camino"}</span></div>
      <div><b>${routeClock(arrival)}</b><span>llegas</span></div>
    </div>
    <div class="route-strip" aria-hidden="true">${strip}</div>
    ${issues ? `<ul class="route-issues">${issues}</ul>` : ""}
    ${missing ? `<p class="route-note">Sin datos en ${missing} de ${results.length} puntos: no se puede descartar lluvia ahí.</p>` : ""}
    <details class="route-details"><summary>Ver cada tramo</summary>${detail}</details>
    <p class="route-note">Rayos GLM y estaciones del IMN (medido) · Open-Meteo (pronóstico). Estimación sin tráfico.</p>
  `;
  $("routeResult").hidden = false;
  $("routeClearBtn").hidden = false;
}

async function analyzeRoute() {
  if (!mapReady) {
    $("routeResult").hidden = false;
    $("routeResult").textContent = "El mapa todavía se está cargando. Inténtalo en unos segundos.";
    return;
  }

  const button = $("routeAnalyzeBtn");
  button.disabled = true;
  button.textContent = "Analizando…";
  $("routeClearBtn").hidden = true;
  $("routeResult").hidden = false;
  $("routeResult").innerHTML = '<p class="tiny loading">Calculando la ruta y revisando la lluvia en el camino…</p>';

  try {
    let origin;
    let destination;
    let directionLabel;

    if (routeMode === "saved") {
      if (!routeWorkLocation) {
        throw new Error("Primero indica dónde trabajas: búscalo o márcalo en el mapa.");
      }
      if (routeDirection === "outbound") {
        origin = ROUTE_HOME;
        destination = routeWorkLocation;
        directionLabel = "Ida";
      } else {
        origin = routeWorkLocation;
        destination = ROUTE_HOME;
        directionLabel = "Regreso";
      }
    } else {
      destination = routeTemporaryDestination;
      if (!destination) {
        throw new Error("Elige primero el destino: búscalo o márcalo en el mapa.");
      }
      origin = await getFreshGpsForRoute();
      origin = { ...origin, name: "Mi ubicación" };
      directionLabel = "Ruta";
    }

    const [west, south] = CR_NAVIGATION_BOUNDS[0];
    const [east, north] = CR_NAVIGATION_BOUNDS[1];
    [origin, destination].forEach(point => {
      if (point.lon < west || point.lon > east || point.lat < south || point.lat > north) {
        throw new Error("Uno de los puntos está fuera de Costa Rica.");
      }
    });

    const routeUrl = `${OSRM_ROUTE_URL}/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=full&geometries=geojson&steps=false&alternatives=false`;
    const routeResponse = await fetchJson(routeUrl);
    if (routeResponse.code !== "Ok" || !routeResponse.routes || !routeResponse.routes.length) {
      throw new Error("No se encontró una ruta por carretera entre esos puntos.");
    }
    const route = routeResponse.routes[0];
    if (!route.geometry || !Array.isArray(route.geometry.coordinates) || route.geometry.coordinates.length < 2) {
      throw new Error("El servicio de rutas no devolvió una geometría válida.");
    }

    drawRouteOnMap(route, origin, destination);
    $("mapLocationChip").textContent = "🧭 " + directionLabel;

    // Datos frescos de estaciones y rayos antes de decidir.
    try { if (typeof loadCameraMonitoringData === "function") await loadCameraMonitoringData(); } catch (e) {}
    try { if (window.RainTrackLightning) await window.RainTrackLightning.refresh(); } catch (e) {}

    const samples = sampleRouteLine(route.geometry.coordinates, route.distance / 1000);
    const departure = new Date(Date.now() + routeDepartMin * 60000);
    const results = await Promise.all(samples.map(async (sample, index) => {
      const eta = new Date(departure.getTime() + route.duration * sample.fraction * 1000);
      const lat = sample.coordinate[1];
      const lon = sample.coordinate[0];
      const base = { eta, distanceAlongKm: sample.distanceAlongKm, lat, lon };
      let data = null;
      try { data = await getRouteWeather({ lat, lon }); } catch (error) { console.warn("Sin pronóstico en el punto", index, error); }
      let model = null;
      let forecast = null;
      if (data) {
        const mm = getRouteCurrentPrecipitationMm(data.current);
        const component = getRouteCurrentRainComponentMm(data.current);
        const codeRain = isRainWeatherCode(Number(data.current?.weather_code));
        const rain = mm !== null && mm >= 0.2 && ((component !== null && component >= 0.1) || codeRain);
        model = { rain, weak: !rain && ((mm !== null && mm >= 0.05) || codeRain) };
        forecast = nearestHourlyForecast(data, eta);
      }
      const ev = {
        minutesAway: Math.max(0, (eta.getTime() - Date.now()) / 60000),
        bolts: window.RainTrackLightning
          ? window.RainTrackLightning.nearby(lat, lon, ROUTE_LIGHTNING_RADIUS_KM, ROUTE_LIGHTNING_MINUTES) : 0,
        station: routeStationEvidence(lat, lon),
        homeCam: routeHomeCameraRain(lat, lon),
        model, forecast, eta
      };
      return { ...base, ...assessRoutePoint(ev) };
    }));

    const levels = results.map(item => item.level);
    drawRouteOnMap(route, origin, destination, levels);
    renderRouteAnalysis(route, results, origin, destination, directionLabel, departure);
    $("mapStatusChip").textContent = routeVerdict(results).title + " · " + (route.distance / 1000).toFixed(0) + " km";
  } catch (error) {
    console.error("Error al analizar ruta:", error);
    $("routeResult").innerHTML = `<p class="tiny error-text">${escapeHtml(error.message || "No se pudo analizar el recorrido.")}</p>`;
    $("routeResult").hidden = false;
  } finally {
    button.disabled = false;
    button.textContent = "🌧️ Analizar ruta";
  }
}

function closeRoutePanelOnly() {
  $("routePanel").hidden = true;
  $("routeToggle").setAttribute("aria-expanded", "false");
  $("routeToggle").textContent = "🧭 Rutas";
  cancelRouteMapPick();
}

// ------------------------------------------------------------
// PRONÓSTICO OPEN-METEO
// ------------------------------------------------------------
async function getWeatherData(location) {
  const params = new URLSearchParams({
    latitude: String(location.lat),
    longitude: String(location.lon),
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "precipitation",
      "rain",
      "showers",
      "weather_code",
      "is_day",
      "wind_speed_10m"
    ].join(","),
    hourly: [
      "temperature_2m",
      "relative_humidity_2m",
      "precipitation_probability",
      "precipitation",
      "rain",
      "showers",
      "weather_code",
      "is_day",
      "wind_speed_10m"
    ].join(","),
    daily: [
      "sunrise",
      "sunset",
      "daylight_duration",
      "precipitation_probability_max",
      "precipitation_sum",
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min"
    ].join(","),
    forecast_days: "2",
    timezone: "auto"
  });

  const data = await fetchJson(OPEN_METEO_FORECAST + "?" + params.toString());
  if (!data.current || !data.hourly || !data.daily) {
    throw new Error("La respuesta meteorológica está incompleta.");
  }
  return data;
}

function formatCurrentPrecipitationPeriod(intervalSeconds) {
  const seconds = Number(intervalSeconds);
  if (!Number.isFinite(seconds) || seconds <= 0) return "el intervalo reciente";
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes === 60) return "la última hora";
  if (minutes > 60 && minutes % 60 === 0) return `las últimas ${minutes / 60} horas`;
  return `los últimos ${minutes} min`;
}

function renderWeatherCard(containerId, location, data, isHome) {
  const container = $(containerId);
  const current = data.current;
  const info = weatherInfo(current.weather_code, current.is_day !== 0);
  const updated = formatLocalHour(current.time);
  const rainNow = Number(current.precipitation || 0);
  const rainPeriod = formatCurrentPrecipitationPeriod(current.interval);
  const details = location.detail || (isHome ? "Ubicación GPS actual" : "Costa Rica");

  container.innerHTML = `
    <div class="weather-card-head">
      <div>
        <div class="place-name">${escapeHtml(isHome ? "Mi ubicación actual" : location.name)}</div>
        <div class="place-subtitle">${escapeHtml(details)}</div>
      </div>
      <span class="tiny">Actualizado ${escapeHtml(updated)}</span>
    </div>
    <div class="current-main">
      <div class="weather-emoji">${info.icon}</div><div>
        <div class="current-temp">${Math.round(Number(current.temperature_2m))}°</div>
        <div class="current-desc">${escapeHtml(info.text)} · estimación del modelo</div>
        <div class="tiny">Sensación térmica ${Math.round(Number(current.apparent_temperature))} °C</div>
      </div>
    </div>
    <div class="metrics">
      <div class="metric"><strong>${formatMillimeters(rainNow)} mm</strong><span>Precipitación · ${escapeHtml(rainPeriod)}</span></div>
      <div class="metric"><strong>${Math.round(Number(current.relative_humidity_2m))}%</strong><span>Humedad</span></div>
      <div class="metric"><strong>${Math.round(Number(current.wind_speed_10m))} km/h</strong><span>Viento</span></div>
    </div>
    <div class="card-footer">
      <span class="tiny">${rainNow >= 0.1
        ? `El modelo estima ${formatMillimeters(rainNow)} mm durante ${rainPeriod}; no es una medición en tu ubicación exacta.`
        : `El modelo no estima precipitación medible durante ${rainPeriod}.`}</span>
      ${isHome ? "" : '<button class="btn secondary small-btn" id="returnHomeButton" type="button">Volver a mi zona</button>'}
    </div>
  `;

  if (!isHome) {
    const button = $("returnHomeButton");
    if (button) button.addEventListener("click", returnToHome);
  }
}

function getNext24Hours(data) {
  const hourly = data.hourly;
  const currentTime = data.current.time;
  let start = hourly.time.findIndex(time => time >= currentTime);
  if (start < 0) start = 0;

  const result = [];
  for (let i = start; i < Math.min(start + 24, hourly.time.length); i++) {
    result.push({
      time: hourly.time[i],
      probability: Number(hourly.precipitation_probability?.[i] ?? 0),
      precipitation: Number(hourly.precipitation?.[i] ?? 0),
      temperature: Number(hourly.temperature_2m?.[i] ?? 0),
      weatherCode: Number(hourly.weather_code?.[i] ?? 0),
      isDay: hourly.is_day?.[i] !== 0,
      wind: Number(hourly.wind_speed_10m?.[i] ?? 0)
    });
  }
  return result;
}

function buildRainWindows(hours) {
  const windows = [];
  let active = [];

  function closeWindow() {
    if (!active.length) return;
    windows.push(active);
    active = [];
  }

  hours.forEach(hour => {
    const signal = hour.probability >= 30 || hour.precipitation >= 0.1;
    if (signal) active.push(hour);
    else closeWindow();
  });
  closeWindow();
  return windows;
}

function renderForecast(location, data) {
  const hours = getNext24Hours(data);
  $("forecastTitle").textContent = "⏱️ Pronóstico · " + location.name;
  const summary = $("rainSummary");
  const windows = buildRainWindows(hours);

  if (!hours.length) {
    summary.innerHTML = '<div class="summary-title">Pronóstico no disponible</div><p class="summary-line muted">La fuente no devolvió horas de pronóstico.</p>';
    $("hourlyGrid").innerHTML = "";
    return;
  }

  if (!windows.length) {
    const maxProb = Math.max(...hours.map(hour => hour.probability));
    summary.innerHTML = `
      <div class="summary-title">Lluvia prevista en ${escapeHtml(location.name)}</div>
      <p class="summary-line">🌤️ No se observa una señal importante de precipitación en las próximas 24 horas.</p>
      <p class="tiny">La probabilidad máxima indicada por el modelo es ${maxProb}% . Esto no garantiza que no pueda presentarse lluvia localizada.</p>
    `;
  } else {
    const windowMarkup = windows.map(windowHours => {
      const first = windowHours[0];
      const last = windowHours[windowHours.length - 1];
      const maxProb = Math.max(...windowHours.map(hour => hour.probability));
      const totalMm = windowHours.reduce((sum, hour) => sum + hour.precipitation, 0);
      const timeRange = windowHours.length === 1
        ? formatLocalHour(first.time)
        : formatLocalHour(first.time) + " – " + formatLocalHour(last.time);
      return `<div class="rain-window"><strong>${escapeHtml(timeRange)}</strong><span>${maxProb}% de probabilidad máxima · ${formatMillimeters(totalMm)} mm estimados en el intervalo</span></div>`;
    }).join("");

    summary.innerHTML = `
      <div class="summary-title">Lluvia prevista en ${escapeHtml(location.name)}</div>
      <p class="summary-line">🌧️ Se estima posibilidad de precipitación en estos horarios:</p>
      ${windowMarkup}
    `;
  }

  $("hourlyGrid").innerHTML = hours.map(hour => {
    const info = weatherInfo(hour.weatherCode, hour.isDay !== false);
    return `
      <article class="hour-card">
        <div class="hour-time">${escapeHtml(formatLocalHour(hour.time))}</div>
        <div class="hour-icon">${info.icon}</div>
        <div class="hour-prob">${Math.round(hour.probability)}%</div>
        <div class="hour-detail">Prob. de precipitación<br>${formatMillimeters(hour.precipitation)} mm</div>
        <div class="hour-temp">${Math.round(hour.temperature)} °C</div>
      </article>
    `;
  }).join("");
}

// Franja de amanecer y atardecer entre el resumen y el mapa. El punto marca dónde va el sol hoy
// y se mueve con el reloj (no espera a la siguiente consulta del clima).
let sunBarInfo = null;
function paintSunBar() {
  if (!sunBarInfo) return;
  const { rise, set, offset, fallbackNow } = sunBarInfo;
  let now = fallbackNow;
  if (Number.isFinite(offset)) {
    const local = new Date(Date.now() + offset * 1000); // hora del lugar, leída como UTC
    now = local.getUTCHours() * 60 + local.getUTCMinutes();
  }
  const progress = now == null ? 0 : Math.min(1, Math.max(0, (now - rise) / (set - rise)));
  const isDay = now != null && now >= rise && now <= set;
  $("sunFill").style.width = (progress * 100) + "%";
  $("sunDot").style.left = (progress * 100) + "%";
  $("sunBar").classList.toggle("is-night", !isDay);
}
function updateSunBar(sunrise, sunset, daylight, nowIso, utcOffsetSeconds) {
  const bar = $("sunBar");
  const toMinutes = iso => { const m = String(iso || "").match(/T(\d{2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const rise = toMinutes(sunrise), set = toMinutes(sunset);
  if (rise == null || set == null || set <= rise) { sunBarInfo = null; bar.hidden = true; return; }
  sunBarInfo = { rise, set, offset: typeof utcOffsetSeconds === "number" ? utcOffsetSeconds : NaN, fallbackNow: toMinutes(nowIso) };
  $("sunRise").textContent = formatLocalHour(sunrise);
  $("sunSet").textContent = formatLocalHour(sunset);
  $("sunLength").textContent = daylight ? formatDayLength(daylight) + " de luz" : "";
  paintSunBar();
  bar.hidden = false;
}
setInterval(paintSunBar, 60 * 1000);

function renderSolarCard(containerId, location, data, isHome) {
  const container = $(containerId);
  const daily = data.daily;
  const sunrise = daily.sunrise?.[0];
  const sunset = daily.sunset?.[0];
  const daylight = daily.daylight_duration?.[0];

  if (!sunrise || !sunset) {
    container.innerHTML = `<div class="solar-place">${escapeHtml(location.name)}</div><p class="subtitle">No se pudieron obtener los horarios solares.</p>`;
    return;
  }

  if (isHome) updateSunBar(sunrise, sunset, daylight, data.current && data.current.time, data.utc_offset_seconds);

  container.innerHTML = `
    <div class="solar-place">${escapeHtml(isHome ? "Mi ubicación actual" : location.name)}</div>
    <p class="tiny">Horarios calculados para hoy en la zona horaria de la localidad.</p>
    <div class="solar-times">
      <div class="solar-time">
        <div class="symbol">🌄</div>
        <strong>${escapeHtml(formatLocalHour(sunrise))}</strong>
        <span>Amanecer</span>
      </div>
      <div class="solar-time">
        <div class="symbol">🌇</div>
        <strong>${escapeHtml(formatLocalHour(sunset))}</strong>
        <span>Atardecer</span>
      </div>
    </div>
    <div class="day-length">☀️ Duración del día: <strong>${escapeHtml(formatDayLength(daylight))}</strong></div>
  `;
}

async function loadWeatherForLocation(location, type) {
  const isHome = type === "home";
  const cardId = isHome ? "homeWeatherCard" : "destinationWeatherCard";
  const solarId = isHome ? "homeSolarCard" : "destinationSolarCard";
  if (!isHome) {
    $(cardId).hidden = false;
    $(solarId).hidden = false;
  }

  $(cardId).innerHTML = `<div class="place-name">${escapeHtml(isHome ? "Mi ubicación actual" : location.name)}</div><p class="subtitle loading">Consultando condiciones meteorológicas…</p>`;
  $(solarId).innerHTML = `<div class="solar-place">${escapeHtml(isHome ? "Mi ubicación actual" : location.name)}</div><p class="subtitle loading">Calculando amanecer y atardecer…</p>`;

  try {
    const data = await getWeatherData(location);
    if (isHome) {
      homeWeatherData = { location, data };
    } else {
      destinationWeatherData = { location, data };
    }

    renderWeatherCard(cardId, location, data, isHome);
    renderSolarCard(solarId, location, data, isHome);
    if (isHome && window.RainTrackAmbient) {
      window.RainTrackAmbient.setWeather(data.current);
      updateAmbientLocalRain();
    }

    if (isHome && !destinationLocation) renderForecast(location, data);
    if (!isHome) renderForecast(location, data);

    if (isHome) updateHeroPlace(location);
    if (isHome) updateWeatherHero(window.RainTrackAmbient && window.RainTrackAmbient.current ? window.RainTrackAmbient.current() : null);
    setSystemStatus("Datos meteorológicos actualizados", "ok");
  } catch (error) {
    console.error("Error meteorológico:", error);
    $(cardId).innerHTML = `<div class="place-name">${escapeHtml(isHome ? "Mi ubicación actual" : location.name)}</div><p class="subtitle error-text">No se pudieron consultar los datos meteorológicos. Inténtalo de nuevo.</p>`;
    $(solarId).innerHTML = `<div class="solar-place">${escapeHtml(isHome ? "Mi ubicación actual" : location.name)}</div><p class="subtitle error-text">No se pudieron calcular los horarios solares.</p>`;
    setSystemStatus("Error al consultar el pronóstico", "error");
  }
}

function returnToHome() {
  destinationLocation = null;
  $("conditionsSection").hidden = true;
  destinationWeatherData = null;
  $("destinationWeatherCard").innerHTML = '<div class="place-name">Destino seleccionado</div><p class="subtitle">Busca una localidad para consultar si se estima lluvia en ese lugar.</p>';
  $("destinationSolarCard").innerHTML = '<div class="solar-place">Destino seleccionado</div><p class="subtitle">Busca una localidad para conocer su amanecer y atardecer.</p>';
  $("destinationWeatherCard").hidden = true;
  $("destinationSolarCard").hidden = true;

  if (homeLocation) {
    $("mapLocationChip").textContent = "📍 Mi ubicación actual";
    if (mapReady) {
      const [west, south] = CR_NAVIGATION_BOUNDS[0];
      const [east, north] = CR_NAVIGATION_BOUNDS[1];
      const gpsInsideCostaRica = homeLocation.lon >= west && homeLocation.lon <= east &&
        homeLocation.lat >= south && homeLocation.lat <= north;
      if (gpsInsideCostaRica) {
        map.flyTo({ center: [homeLocation.lon, homeLocation.lat], zoom: 12, speed: 1.1 });
      } else {
        showCostaRicaOverview(true);
      }
    }
    updateMapMarkers();
    if (homeWeatherData) renderForecast(homeWeatherData.location, homeWeatherData.data);
    else loadWeatherForLocation(homeLocation, "home");
  } else {
    requestCurrentLocation();
  }
}

// ------------------------------------------------------------
// UBICACIÓN GPS ACTUAL Y CACHÉ LOCAL
// Se reutiliza la última lectura durante 30 minutos.
// El botón "Actualizar mi ubicación" siempre solicita una lectura GPS nueva.
// ------------------------------------------------------------
let automaticLocationRefreshAttempted = false;

function formatLocationAge(savedAt) {
  const minutes = Math.max(0, Math.floor((Date.now() - savedAt) / 60000));
  if (minutes < 1) return "hace unos segundos";
  if (minutes === 1) return "hace 1 minuto";
  if (minutes < 60) return `hace ${minutes} minutos`;
  const hours = Math.floor(minutes / 60);
  return hours === 1 ? "hace 1 hora" : `hace ${hours} horas`;
}

function readSavedCurrentLocation() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOCATION_CACHE_KEY) || "null");
    if (!saved || !Number.isFinite(saved.lat) || !Number.isFinite(saved.lon) ||
        !Number.isFinite(saved.savedAt) ||
        saved.lat < -90 || saved.lat > 90 || saved.lon < -180 || saved.lon > 180) {
      return null;
    }
    if (Date.now() - saved.savedAt > LOCATION_CACHE_MAX_STALE_MS) {
      localStorage.removeItem(LOCATION_CACHE_KEY);
      return null;
    }
    return saved;
  } catch (error) {
    console.warn("No se pudo leer la ubicación guardada:", error);
    return null;
  }
}

function saveCurrentLocation(latitude, longitude, accuracy) {
  try {
    localStorage.setItem(LOCATION_CACHE_KEY, JSON.stringify({
      lat: latitude,
      lon: longitude,
      accuracy: accuracy || 0,
      savedAt: Date.now()
    }));
  } catch (error) {
    console.warn("No se pudo guardar la ubicación localmente:", error);
  }
}

function focusMapOnCurrentLocation() {
  if (!homeLocation || !mapReady) return;
  const [west, south] = CR_NAVIGATION_BOUNDS[0];
  const [east, north] = CR_NAVIGATION_BOUNDS[1];
  const insideCostaRica = homeLocation.lon >= west && homeLocation.lon <= east &&
    homeLocation.lat >= south && homeLocation.lat <= north;

  if (insideCostaRica) {
    const accuracy = Number(homeLocation.accuracy || 0);
    map.flyTo({
      center: [homeLocation.lon, homeLocation.lat],
      zoom: accuracy > 700 ? 10.5 : 12,
      speed: 1.1
    });
    $("mapLocationChip").textContent = "📍 Mi ubicación actual";
  } else {
    showCostaRicaOverview(true);
    $("mapLocationChip").textContent = "🇨🇷 Mapa enfocado en Costa Rica";
  }
  updateMapMarkers();
}

function restoreSavedCurrentLocation() {
  const saved = readSavedCurrentLocation();
  if (!saved) return null;

  const age = Date.now() - saved.savedAt;
  const fresh = age < LOCATION_CACHE_TTL_MS;
  homeLocation = {
    name: "Mi ubicación actual",
    lat: saved.lat,
    lon: saved.lon,
    accuracy: saved.accuracy || 0,
    detail: saved.accuracy
      ? `Ubicación guardada · precisión aproximada ±${Math.round(saved.accuracy)} m`
      : "Ubicación guardada en este dispositivo"
  };
  homeWeatherData = null;

  $("homeLocationDescription").textContent = fresh
    ? `Usando ubicación guardada ${formatLocationAge(saved.savedAt)}. Se actualizará automáticamente después de 30 minutos.`
    : `Última ubicación guardada ${formatLocationAge(saved.savedAt)}. Actualizando GPS…`;
  $("homeSetupNotice").hidden = true;
  $("mapLocationChip").textContent = fresh
    ? "📍 Mi ubicación · guardada"
    : "📍 Actualizando ubicación…";

  focusMapOnCurrentLocation();
  loadWeatherForLocation(homeLocation, "home");
  setSystemStatus(fresh ? "Usando ubicación guardada" : "Actualizando ubicación…", fresh ? "ok" : "loading");
  return { fresh, savedAt: saved.savedAt };
}

function showLocationError(error, keepExistingLocation = false) {
  console.warn("No se pudo obtener la ubicación GPS:", error);
  locationRequestInProgress = false;

  if (keepExistingLocation && homeLocation) {
    const saved = readSavedCurrentLocation();
    const ageText = saved ? formatLocationAge(saved.savedAt) : "anterior";
    $("homeLocationDescription").textContent =
      `No se pudo actualizar el GPS. Seguimos usando la última ubicación guardada (${ageText}).`;
    $("locationNoticeTitle").textContent = "No se pudo actualizar la ubicación";
    $("locationNoticeMessage").textContent =
      "RainTrack seguirá usando la última ubicación disponible. Puedes volver a intentarlo con «Actualizar mi ubicación».";
    $("homeSetupNotice").hidden = false;
    $("retryLocation").hidden = false;
    setSystemStatus("Usando ubicación guardada", "error");
    return;
  }

  homeLocation = null;
  homeWeatherData = null;
  updateMapMarkers();
  $("homeLocationDescription").textContent = "No se pudo detectar tu ubicación actual.";
  $("heroTemp").textContent = "--°";
  $("heroIcon").textContent = "📍";
  $("heroText").textContent = "Sin ubicación";
  $("heroFeel").textContent = "Activa el GPS";
  $("weatherHero").classList.remove("is-loading");
  $("homeWeatherCard").innerHTML = '<div class="place-name">Mi ubicación actual</div><p class="subtitle error-text">No se pudo obtener la ubicación GPS. Inténtalo nuevamente.</p>';
  $("homeSolarCard").innerHTML = '<div class="solar-place">Mi ubicación actual</div><p class="subtitle error-text">Se necesita la ubicación GPS para calcular el amanecer y el atardecer.</p>';
  $("mapLocationChip").textContent = "🇨🇷 Costa Rica · Ubicación pendiente";
  $("forecastTitle").textContent = "⏱️ Pronóstico por hora";
  $("rainSummary").innerHTML = '<div class="summary-title">Resumen de lluvia</div><p class="summary-line muted">Permite el acceso al GPS o busca un destino para consultar el pronóstico.</p>';
  $("hourlyGrid").innerHTML = "";

  let message = "No se pudo obtener tu ubicación. Comprueba que el GPS esté activado e inténtalo de nuevo.";
  if (error && error.code === 1) {
    message = "El permiso de ubicación está bloqueado. En Chrome, abre la configuración del sitio, permite Ubicación para RainTrack CR y vuelve a intentarlo.";
  } else if (error && error.code === 2) {
    message = "El teléfono no pudo determinar tu ubicación. Activa la ubicación del dispositivo y comprueba que tengas señal.";
  } else if (error && error.code === 3) {
    message = "La solicitud GPS tardó demasiado. Comprueba la señal y toca «Intentar nuevamente».";
  }

  $("locationNoticeTitle").textContent = "No se pudo detectar tu ubicación";
  $("locationNoticeMessage").textContent = message;
  $("homeSetupNotice").hidden = false;
  $("retryLocation").hidden = false;
  setSystemStatus("Ubicación pendiente", "error");
}

function requestCurrentLocation(preserveDestination = false, automatic = false) {
  if (locationRequestInProgress) return;
  locationRequestInProgress = true;
  const hadExistingLocation = !!homeLocation;

  if (!navigator.geolocation) {
    showLocationError({ code: 0, message: "Geolocalización no disponible" }, hadExistingLocation);
    $("locationNoticeMessage").textContent = "Este navegador no permite obtener GPS. Puedes buscar una localidad manualmente.";
    return;
  }

  $("homeSetupNotice").hidden = false;
  $("locationNoticeTitle").textContent = automatic
    ? "Actualizando tu ubicación automáticamente…"
    : "Detectando tu ubicación actual…";
  $("locationNoticeMessage").textContent = automatic
    ? "La ubicación guardada cumplió 30 minutos. RainTrack está solicitando una lectura GPS nueva."
    : "Solicitando una lectura GPS nueva. Esta acción reemplazará la ubicación guardada.";
  $("retryLocation").hidden = true;
  $("homeLocationDescription").textContent = "Solicitando ubicación GPS actual…";
  $("mapLocationChip").textContent = "📍 Detectando ubicación actual…";
  setSystemStatus("Solicitando ubicación GPS…", "loading");

  navigator.geolocation.getCurrentPosition(
    position => {
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;
      const accuracy = Math.round(position.coords.accuracy || 0);

      saveCurrentLocation(latitude, longitude, accuracy);
      automaticLocationRefreshAttempted = false;
      homeLocation = {
        name: "Mi ubicación actual",
        lat: latitude,
        lon: longitude,
        accuracy,
        detail: accuracy
          ? `GPS actualizado · precisión aproximada ±${accuracy} m`
          : "Ubicación GPS actualizada"
      };
      locationRequestInProgress = false;
      homeWeatherData = null;

      if (!preserveDestination) {
        destinationLocation = null;
        $("conditionsSection").hidden = true;
        destinationWeatherData = null;
        $("destinationWeatherCard").innerHTML = '<div class="place-name">Destino seleccionado</div><p class="subtitle">Busca una localidad para consultar si se estima lluvia en ese lugar.</p>';
        $("destinationSolarCard").innerHTML = '<div class="solar-place">Destino seleccionado</div><p class="subtitle">Busca una localidad para conocer su amanecer y atardecer.</p>';
  $("destinationWeatherCard").hidden = true;
  $("destinationSolarCard").hidden = true;
      }

      $("homeLocationDescription").textContent = accuracy
        ? `Ubicación actualizada · precisión aproximada ±${accuracy} m. Se guardará durante 30 minutos en este dispositivo.`
        : "Ubicación actualizada y guardada durante 30 minutos en este dispositivo.";
      $("locationNoticeTitle").textContent = "Ubicación actualizada correctamente";
      $("locationNoticeMessage").textContent = "El mapa y los datos meteorológicos se están actualizando para el lugar donde estás.";
      $("homeSetupNotice").hidden = true;
      $("mapLocationChip").textContent = "📍 Mi ubicación actual";

      focusMapOnCurrentLocation();
      loadWeatherForLocation(homeLocation, "home");
      setSystemStatus("Ubicación actualizada", "ok");
    },
    error => showLocationError(error, hadExistingLocation),
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
  );
}

function refreshLocationIfExpired() {
  if (locationRequestInProgress || automaticLocationRefreshAttempted) return;
  const saved = readSavedCurrentLocation();
  if (saved && Date.now() - saved.savedAt >= LOCATION_CACHE_TTL_MS) {
    automaticLocationRefreshAttempted = true;
    requestCurrentLocation(true, true);
  }
}

$("retryLocation").addEventListener("click", () => requestCurrentLocation(true, false));
$("refreshCurrentLocation").addEventListener("click", () => requestCurrentLocation(true, false));
$("goHomeMap").addEventListener("click", returnToHome);

// Al volver a la pestaña solo se comprueba si vencieron los 30 minutos.
// No se consulta el GPS en cada cambio de pestaña.
let lastHiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { lastHiddenAt = Date.now(); return; }
  refreshLocationIfExpired();
  // Al volver a la app después de un rato, refrescar datos sin esperar al siguiente intervalo.
  const awayMinutes = lastHiddenAt ? (Date.now() - lastHiddenAt) / 60000 : 0;
  // El mapa puede quedar en negro al volver (el sistema le quita la memoria gráfica): se redibuja o se recarga.
  if (map) {
    try {
      const gl = map.painter && map.painter.context && map.painter.context.gl;
      if (gl && gl.isContextLost && gl.isContextLost()) { location.reload(); return; }
      map.resize();
      map.triggerRepaint();
      if (window.RainTrackOwnRain) setTimeout(() => window.RainTrackOwnRain.sync(), 300);
    } catch (error) { location.reload(); return; }
  }
  const dataAge = cameraMonitorData && cameraMonitorData.generated_at ? (Date.now() - Date.parse(cameraMonitorData.generated_at)) / 60000 : Infinity;
  if (awayMinutes >= 2 || dataAge > 15) loadCameraMonitoringData();
  if (awayMinutes >= 15) refreshWeatherData();
});
setInterval(refreshLocationIfExpired, 60 * 1000);

// ------------------------------------------------------------
// CAPAS INTEGRADAS EN EL MISMO MAPA
// ------------------------------------------------------------
function closeLayersPanel() {
  $('layersPanel').hidden = true;
  $('layersToggle').setAttribute('aria-expanded', 'false');
  $('layersToggle').textContent = '☷ Capas del mapa ▼';
}

$('layersToggle').addEventListener('click', () => {
  const panel = $('layersPanel');
  panel.hidden = !panel.hidden;
  $('layersToggle').setAttribute('aria-expanded', String(!panel.hidden));
  $('layersToggle').textContent = panel.hidden ? '☷ Capas del mapa ▼' : '☷ Capas del mapa ▲';
});
$('layersClose').addEventListener('click', closeLayersPanel);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (!$('layersPanel').hidden) closeLayersPanel();
    else if (document.body.classList.contains('map-focus')) setMapFocusMode(false);
  }
});

$('imnMapToggle').addEventListener('change', event => {
  setImnVisibility(event.target.checked);
});
$('imnProduct').addEventListener('change', () => {
  if ($('imnMapToggle').checked) refreshImnImage();
});
$('imnRefresh').addEventListener('click', () => {
  if (!$('imnMapToggle').checked) $('imnMapToggle').checked = true;
  setImnVisibility(true);
});
$('imnCardClose').addEventListener('click', () => {
  $('imnMapToggle').checked = false;
  setImnVisibility(false);
});
$('camerasToggle').addEventListener('change', addCameraMarkers);
$('stationsToggle').addEventListener('change', addCameraMarkers);
$('tempToggle').addEventListener('change', () => {
  dismissedCameraAlertIds.delete("temp:high");
  dismissedCameraAlertIds.delete("temp:low");
  renderCameraAlerts();
  addCameraMarkers();
});

// ------------------------------------------------------------
// EVENTOS DEL PLANIFICADOR DE RUTAS
// ------------------------------------------------------------
updateSavedWorkStatus();

$("routeToggle").addEventListener("click", () => {
  const panel = $("routePanel");
  panel.hidden = !panel.hidden;
  $("routeToggle").setAttribute("aria-expanded", String(!panel.hidden));
  $("routeToggle").textContent = panel.hidden ? "🧭 Rutas" : "🧭 Rutas ▲";
  if (!panel.hidden) updateSavedWorkStatus();
});

$("routePanelClose").addEventListener("click", closeRoutePanelOnly);
$("routeSavedMode").addEventListener("click", () => setRouteMode("saved"));
$("routeTempMode").addEventListener("click", () => setRouteMode("temporary"));

$("routeWorkSearchBtn").addEventListener("click", () => {
  searchRoutePlaces($("routeWorkSearchInput").value, "routeWorkSearchResults", "work");
});
$("routeWorkSearchInput").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    searchRoutePlaces($("routeWorkSearchInput").value, "routeWorkSearchResults", "work");
  }
});

$("routeTempSearchBtn").addEventListener("click", () => {
  searchRoutePlaces($("routeTempSearchInput").value, "routeTempSearchResults", "temporary");
});
$("routeTempSearchInput").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    searchRoutePlaces($("routeTempSearchInput").value, "routeTempSearchResults", "temporary");
  }
});

$("routePickWorkBtn").addEventListener("click", () => beginRouteMapPick("work"));
$("routePickTempBtn").addEventListener("click", () => beginRouteMapPick("temporary"));
$("routePickCancel").addEventListener("click", cancelRouteMapPick);
$("routeAnalyzeBtn").addEventListener("click", analyzeRoute);
$("routeClearBtn").addEventListener("click", removeRoute);

$("routeDirectionChips").addEventListener("click", event => {
  const chip = event.target.closest(".route-chip");
  if (!chip) return;
  routeDirection = chip.dataset.dir === "return" ? "return" : "outbound";
  syncRouteChips();
  resetRouteResult();
});
$("routeDepartChips").addEventListener("click", event => {
  const chip = event.target.closest(".route-chip");
  if (!chip) return;
  routeDepartMin = Number(chip.dataset.min) || 0;
  syncRouteChips();
  resetRouteResult();
});
$("savedWorkStatus").addEventListener("click", event => {
  if (!event.target.closest("[data-act='change-work']")) return;
  routeWorkEditing = !routeWorkEditing;
  updateSavedWorkStatus();
});
syncRouteChips();

// ------------------------------------------------------------
// CONTROLES DESPLEGABLES Y ACTUALIZACIÓN AUTOMÁTICA
// ------------------------------------------------------------
// Secciones plegables: empiezan ocultas y se recuerda la última elección en este dispositivo.
function setupCollapsible(buttonId, panelId, storageKey) {
  const button = $(buttonId);
  const panel = $(panelId);
  const apply = open => {
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (!button.classList.contains("fold-btn")) button.textContent = open ? "Ocultar ▲" : "Mostrar ▼";
    button.closest(".fold-head")?.classList.toggle("is-open", open);
  };
  let saved = false;
  try { saved = localStorage.getItem(storageKey) === "open"; } catch (error) { /* sin almacenamiento */ }
  apply(saved);
  // Toda la franja del título es tocable, no solo el botón.
  const head = button.closest(".fold-head");
  if (head) head.addEventListener("click", event => { if (!event.target.closest("button, a")) button.click(); });
  button.addEventListener("click", () => {
    const open = panel.hidden;
    apply(open);
    try { localStorage.setItem(storageKey, open ? "open" : "closed"); } catch (error) { /* sin almacenamiento */ }
  });
}
setupCollapsible("searchToggle", "searchPanel", "raintrackcr_section_search_v1");
setupCollapsible("conditionsToggle", "conditionsPanel", "raintrackcr_section_conditions_v1");
setupCollapsible("forecastToggle", "forecastPanel", "raintrackcr_section_forecast_v1");
setupCollapsible("solarToggle", "solarPanel", "raintrackcr_section_solar_v1");
setupCollapsible("quakeSectionToggle", "quakePanel", "raintrackcr_section_quakes_v1");

$("radarSource").value = "raintrack";
$("librewxrColorScheme").value = String(librewxrColorScheme);
$("radarSource").addEventListener("change", loadRadarSource);
$("mapShell").classList.toggle("map-dark", basemapMode === "dark");
syncBasemapButton();
$("basemapQuick").addEventListener("click", () => applyBasemap(basemapMode === "dark" ? "light" : "dark"));
$("librewxrColorScheme").addEventListener("change", event => {
  const nextColor = Number(event.target.value);
  librewxrColorScheme = LIBREWXR_PALETTES.includes(nextColor) ? nextColor : 10;
  localStorage.setItem(LIBREWXR_COLOR_STORAGE_KEY, String(librewxrColorScheme));
  loadRadarSource();
});
$("radarSourceRefresh").addEventListener("click", loadRadarSource);
$("frameSlider").addEventListener("input", event => showRadarFrame(Number(event.target.value)));
$("playRadar").addEventListener("click", toggleRadarAnimation);

function setMapFocusMode(enabled) {
  document.body.classList.toggle("map-focus", enabled);
  document.documentElement.style.overflow = enabled ? "hidden" : "";
  $("mapExpandToggle").setAttribute("aria-pressed", String(enabled));
  $("mapExpandToggle").textContent = enabled ? "↙ Salir del mapa" : "⛶ Ampliar mapa";
  $("mapExpandToggle").setAttribute("aria-label", enabled ? "Salir de la pantalla completa del mapa" : "Ampliar mapa a pantalla completa");
  if (enabled) closeLayersPanel();
  requestAnimationFrame(() => {
    if (map) map.resize();
    requestAnimationFrame(() => { if (map) map.resize(); });
  });
}

$("mapExpandToggle").addEventListener("click", () => {
  setMapFocusMode(!document.body.classList.contains("map-focus"));
});
window.addEventListener("resize", () => {
  if (map && document.body.classList.contains("map-focus")) map.resize();
});

function refreshWeatherData() {
  if (homeLocation) loadWeatherForLocation(homeLocation, "home");
  if (destinationLocation) loadWeatherForLocation(destinationLocation, "destination");
}

function startAutomaticUpdates() {
  if (weatherRefreshTimer) clearInterval(weatherRefreshTimer);
  weatherRefreshTimer = setInterval(refreshWeatherData, 15 * 60 * 1000);
  loadCameraMonitoringData();
  if (cameraMonitorTimer) clearInterval(cameraMonitorTimer);
  cameraMonitorTimer = setInterval(loadCameraMonitoringData, 2 * 60 * 1000);
  // Solo LibreWXR se actualiza automáticamente; los proveedores con KEY
  // quedan bajo actualización manual para no consumir cuota por mosaicos.
  if (imnRefreshTimer) clearInterval(imnRefreshTimer);
  imnRefreshTimer = setInterval(() => {
    if ($('imnMapToggle') && $('imnMapToggle').checked) refreshImnImage();
  }, 10 * 60 * 1000);
}

// ------------------------------------------------------------
// INICIO
// ------------------------------------------------------------
if ($("radarSource")) $("radarSource").value = ownRainSelected ? "raintrack" : radarSourceKey;
initMap();
const restoredLocation = restoreSavedCurrentLocation();
if (!restoredLocation) {
  automaticLocationRefreshAttempted = true;
  requestCurrentLocation();
} else if (!restoredLocation.fresh) {
  automaticLocationRefreshAttempted = true;
  requestCurrentLocation(true, true);
}
startAutomaticUpdates();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(error => console.warn("Service worker no disponible:", error));
  });
}
