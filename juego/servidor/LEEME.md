# Servidor del modo cooperativo

Un Worker de Cloudflare con un Durable Object por sala. Solo reenvía mensajes entre el
anfitrión (que corre la partida) y los invitados. Entra en el plan gratis.

El juego lo busca en `https://reinos-coop.raintrackcr.workers.dev`.
Para probar con otro servidor: `index.html?srv=https://otro-servidor`.

## Subirlo (una sola vez)

Opción A, desde el panel de Cloudflare:
1. Workers y Pages → Crear → Importar un repositorio → elegir `Allan101010/RAINROAD`.
2. Nombre del proyecto: `reinos-coop` (tiene que ser exactamente ese).
3. Directorio raíz (Root directory / Path): `juego/servidor`.
4. Comando de despliegue: `npx wrangler deploy` (viene por defecto). Guardar y desplegar.

Opción B, desde una computadora con Node:
    cd juego/servidor
    npx wrangler login
    npx wrangler deploy

Para comprobarlo: abrir https://reinos-coop.raintrackcr.workers.dev → debe decir `ok`.
