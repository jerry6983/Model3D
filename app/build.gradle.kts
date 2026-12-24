plugins { id("com.android.application") }

android {
    namespace = "com.jerrychi.model3d"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.jerrychi.model3d"
        minSdk = 29
        targetSdk = 35
        versionCode = (System.getenv("BUILD_NO")?.toInt() ?: 0) + 100 // 比手動編的第 1–99 版大，才能直接覆蓋
        versionName = "1.$versionCode"
    }
    signingConfigs {
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
