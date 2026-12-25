# RainTrack CR

Aplicación meteorológica para Costa Rica: mapa de lluvia medida, pronóstico por hora, rutas con clima en el recorrido, estaciones del IMN y estado de cámaras públicas.

## Módulos

- **Lluvia medida:** lluvia animada solo alrededor de estaciones (132 del IMN y 4 de la UCR) que midieron lluvia en los últimos 60 minutos; no interpola entre estaciones. Desde 8 mm en una hora se dibuja como tormenta (relámpagos decorativos).
- **Mapa:** fondo oscuro/claro, temperaturas con la más alta y la más baja, volcanes e íconos con foto (Wikimedia Commons). La clasificación de volcanes es general: consultar OVSICORI.
- **Cámaras públicas:** se muestra si están en línea y si la imagen es reciente y legible. No detectan lluvia.
- **Cámara de la casa** (tablet con Termux, `tools/home-cameras/`): estimación experimental por las gotas que salpican. Con luces parpadeando de noche no opina.
- **Rayos** del satélite GOES-19, **temblores** desde M3.0, **aviones** en vivo y **rutas** con la lluvia del camino. El punto exacto de la casa y del trabajo se guarda solo en el teléfono.

## Cómo funciona

- Sitio estático en Cloudflare Pages (https://rainroad.pages.dev), se publica solo con cada cambio en `main`. La copia de github.io quedó congelada.
- La **tablet** de la casa ejecuta `tools/home-cameras/camaras_casa.py`, que publica todo en un Worker de Cloudflare (`tools/aircraft-worker/worker.js`): `scripts/monitor_cameras.py` cada 10 min (cámaras y estaciones), `scripts/quakes.py` (OVSICORI-UNA, USGS y EMSC, últimas 8 h) y `scripts/glm_lightning.py` cada ~30 s.
- Con la app abierta, la tablet relee las estaciones del Valle Central cada 3 min.
- Las listas de cámaras y estaciones están en `config/camera-sources.json`.
- Los temblores informan después del sismo; no son alerta temprana.

## Uso y limitaciones

Los pronósticos y las imágenes son estimaciones y la cobertura depende de cada proveedor. RainTrack CR es una herramienta informativa: no sustituye los avisos del IMN, la CNE, OVSICORI, RSN ni las autoridades, y no debe usarse como único medio para decisiones de emergencia.

## Desarrollo

Pruebas locales:

```
pip install -r requirements-camera-monitor.txt
python -m pytest -q tests
for f in tests/*.test.js; do node $f; done
```

## Instalar en el teléfono y avisos de lluvia

- **Instalar:** abre la página en Chrome (Android) y elige «Añadir a pantalla de inicio». La app se actualiza sola cada vez que se publica un cambio.
- **Avisos:** instala la app gratuita **ntfy** y suscríbete a los canales de `config/notify-zones.json` (uno por zona). El monitor envía un aviso cuando una estación del IMN de esa zona pasa a medir lluvia, y no repite mientras siga lloviendo. El nombre del canal actúa como contraseña: no lo compartas.
