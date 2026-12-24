#!/bin/bash
# 不用 Android SDK 的備用編譯法（Ubuntu 套件 aapt、dalvik-exchange、zipalign、apksigner）
set -e; VC=${1:-1}; J=/usr/lib/android-sdk/platforms/android-23/android.jar; O=build-local; rm -rf $O; mkdir -p $O/gen $O/cls
sed -e 's/|density|/|/' -e 's|<application |<uses-sdk android:minSdkVersion="29" android:targetSdkVersion="35" /><application |' -e "s|<manifest |<manifest package=\"com.jerrychi.model3d\" android:versionCode=\"$VC\" android:versionName=\"1.$VC\" |" app/src/main/AndroidManifest.xml > $O/AndroidManifest.xml
aapt package -f -m -J $O/gen -M $O/AndroidManifest.xml -S app/src/main/res -A app/src/main/assets -I $J -0 arsc -F $O/a.apk
javac -nowarn -source 8 -target 8 -bootclasspath $J -classpath $J -d $O/cls $O/gen/com/jerrychi/model3d/R.java app/src/main/java/com/jerrychi/model3d/*.java
dalvik-exchange --dex --min-sdk-version=26 --output=$O/classes.dex $O/cls
(cd $O && aapt add a.apk classes.dex >/dev/null); zipalign -f 4 $O/a.apk $O/b.apk
apksigner sign --ks app/debug.keystore --ks-pass pass:android --key-pass pass:android --min-sdk-version 29 --v2-signing-enabled true --out $O/app.apk $O/b.apk; apksigner verify --min-sdk-version 29 -v $O/app.apk | head -5; ls -la $O/app.apk
