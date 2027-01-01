// Instalar el juego como aplicación. Dentro de otra página (en un marco) no hace nada.
const $ = i => document.getElementById(i), N = navigator, suelta = matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement || matchMedia('(display-mode: standalone)').matches || N.standalone === true;
const sirve = window.top === window && 'serviceWorker' in N && window.isSecureContext, ios = /iPhone|iPad|iPod/.test(N.userAgent) || N.platform === 'MacIntel' && N.maxTouchPoints > 1;
let pide = null; const di = t => { $('iEs').textContent = t; };
if (sirve) {
  N.serviceWorker.register('sw.js').catch(() => {});
  N.serviceWorker.addEventListener('message', ({ data: d }) => { if (d?.T) di(d.n >= d.T ? 'Listo: ya se puede jugar sin internet.' : d.n + d.mal >= d.T ? 'Faltó guardar una parte. Se completa la próxima vez que lo abra con internet.' : `Guardando para jugar sin internet: ${Math.round(d.n / d.T * 100)} %`); });
}
const guarda = () => { if (sirve) N.serviceWorker.ready.then(r => r.active.postMessage('guarda')); };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); pide = e; });
addEventListener('appinstalled', () => { pide = null; $('bIn').hidden = true; $('iP').textContent = 'Ya quedó instalado. Búsquelo entre sus aplicaciones como «Mirador».'; $('instala').hidden = false; di('Guardando para jugar sin internet…'); guarda(); });
if (suelta) setTimeout(guarda, 15000); // ya instalado: completa lo que falte, sin estorbar el arranque
$('bIn').hidden = !sirve || suelta;
$('bIn').onclick = async () => {
  if (pide) { const p = pide; pide = null; p.prompt(); await p.userChoice.catch(() => {}); return; }
  $('iP').textContent = ios ? 'En iPhone: ábralo en Safari, toque el botón de compartir (el cuadrito con la flecha hacia arriba) y escoja «Agregar a inicio».' : 'Ábralo en Chrome, toque el menú de los tres puntos, arriba a la derecha, y escoja «Instalar aplicación» o «Agregar a la pantalla principal».';
  di(''); $('instala').hidden = false;
};
$('iCe').onclick = () => { $('instala').hidden = true; };
