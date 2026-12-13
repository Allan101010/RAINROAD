#!/usr/bin/env bash
# Genera el proyecto Android (Capacitor) a partir del juego web y compila el APK de prueba
# y el AAB para Google Play. Uso: drift/android/build.sh [carpeta de trabajo]
# Requiere Node 20+, Java 21 y el SDK de Android (en GitHub Actions ya vienen instalados).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
GAME="$(cd "$HERE/.." && pwd)"
WORK="${1:-${TMPDIR:-/tmp}/drift-android}"
VERSION_NAME="$(node -p "require('$GAME/package.json').version")"
VERSION_CODE="${VERSION_CODE:-1}"

rm -rf "$WORK"; mkdir -p "$WORK/www"
cp -r "$GAME/index.html" "$GAME/css" "$GAME/js" "$GAME/icons" "$GAME/manifest.webmanifest" "$WORK/www/"
cp "$HERE/capacitor.config.json" "$WORK/"
cd "$WORK"
npm init -y >/dev/null
npm install --no-audit --no-fund @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7
npx cap add android
npx cap sync android

APP="$WORK/android/app"
# horizontal, sin barra de título y con el ícono del juego
sed -i 's#<activity#<activity android:screenOrientation="sensorLandscape" android:keepScreenOn="true"#' "$APP/src/main/AndroidManifest.xml"
cp "$HERE/MainActivity.java" "$APP/src/main/java/com/driftlegends/mobile/MainActivity.java"
rm -rf "$APP/src/main/res/mipmap-anydpi-v26"
for d in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  dir="$APP/src/main/res/mipmap-${d%%:*}"; mkdir -p "$dir"
  if command -v convert >/dev/null; then
    convert "$GAME/icons/icon-512.png" -resize "${d##*:}x${d##*:}" "$dir/ic_launcher.png"
  else
    cp "$GAME/icons/icon-192.png" "$dir/ic_launcher.png"
  fi
  cp "$dir/ic_launcher.png" "$dir/ic_launcher_round.png"
  rm -f "$dir/ic_launcher_foreground.png"
done
# versión
sed -i "s/versionCode [0-9]*/versionCode $VERSION_CODE/; s/versionName \"[^\"]*\"/versionName \"$VERSION_NAME\"/" "$APP/build.gradle"

cd "$WORK/android"
chmod +x gradlew
./gradlew --no-daemon assembleDebug bundleRelease
mkdir -p "$WORK/out"
cp app/build/outputs/apk/debug/app-debug.apk "$WORK/out/drift-legends-$VERSION_NAME-debug.apk"
cp app/build/outputs/bundle/release/app-release.aab "$WORK/out/drift-legends-$VERSION_NAME-unsigned.aab"
ls -la "$WORK/out"
