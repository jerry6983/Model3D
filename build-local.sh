#!/bin/bash
# 不用 Android SDK 的備用編譯法（Ubuntu 套件 aapt、dalvik-exchange、zipalign、apksigner）。
# 產出「測試版」：套件名稱加 .test，可以和商店版並存；全部功能解鎖，沒有 Google Play 付款。
set -e; VC=${1:-1}; J=/usr/lib/android-sdk/platforms/android-23/android.jar; O=build-local; P=tw/xiaobenzhang/model3d; rm -rf $O; mkdir -p $O/gen $O/cls
sed -e 's/|density|/|/' -e 's/ android:enableOnBackInvokedCallback="false"//' -e 's/${appLabel}/3D 模型測試版/' -e 's|<application |<uses-sdk android:minSdkVersion="29" android:targetSdkVersion="35" /><application |' -e "s|<manifest |<manifest package=\"tw.xiaobenzhang.model3d\" android:versionCode=\"$VC\" android:versionName=\"1.0.$VC-測試\" |" app/src/main/AndroidManifest.xml > $O/AndroidManifest.xml
aapt package -f -m -J $O/gen -M $O/AndroidManifest.xml -S app/src/main/res -A app/src/main/assets -I $J -0 arsc --rename-manifest-package tw.xiaobenzhang.model3d.test -F $O/a.apk
javac -nowarn -source 8 -target 8 -bootclasspath $J -classpath $J -d $O/cls $O/gen/$P/R.java local/Shop.java app/src/main/java/$P/MainActivity.java
dalvik-exchange --dex --min-sdk-version=26 --output=$O/classes.dex $O/cls
(cd $O && aapt add a.apk classes.dex >/dev/null); zipalign -f 4 $O/a.apk $O/b.apk
apksigner sign --ks app/debug.keystore --ks-pass pass:android --key-pass pass:android --min-sdk-version 29 --out $O/app.apk $O/b.apk; apksigner verify --min-sdk-version 29 $O/app.apk && ls -la $O/app.apk
