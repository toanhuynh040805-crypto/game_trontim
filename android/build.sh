#!/usr/bin/env bash
set -eu
D="$PWD/dist/android"
BT="${BT:-$ANDROID_HOME/build-tools/35.0.1}"
JAR="${JAR:-$ANDROID_HOME/platforms/android-35/android.jar}"
node android/bundle.js
if [ -n "${ECJ:-}" ]; then
  java -jar "$ECJ" -1.8 -proc:none -classpath "$JAR" -d "$D/classes" android/Main.java
else
  javac -source 8 -target 8 -classpath "$JAR" -d "$D/classes" android/Main.java
fi
"$BT/d8" --min-api 26 --lib "$JAR" --output "$D" "$D"/classes/vn/kumo/napdi/*.class
"$BT/aapt" package -f -M android/AndroidManifest.xml -S "$D/res" -A "$D/assets" -I "$JAR" -F "$D/raw.apk"
(cd "$D" && "$BT/aapt" add raw.apk classes.dex)
"$BT/zipalign" -f -p 4 "$D/raw.apk" "$D/aligned.apk"
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KS_PASS --out "$D/NapDi.apk" "$D/aligned.apk"
"$BT/apksigner" verify --verbose "$D/NapDi.apk"
