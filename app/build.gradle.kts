import java.util.Properties

plugins { id("com.android.application") }

// 上架用的簽署金鑰設定（keystore.properties 放在專案根目錄，不要上傳到 GitHub）
val keystoreProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
val noPaywall = project.hasProperty("noPaywall")

android {
    namespace = "tw.xiaobenzhang.model3d"
    compileSdk = 36
    defaultConfig {
        applicationId = "tw.xiaobenzhang.model3d"
        minSdk = 29
        targetSdk = 36
        versionCode = 100 + 2 * (System.getenv("BUILD_NO")?.toInt() ?: 0) + if (noPaywall) 0 else 1 // 每次雲端編譯自動變大；正式版比同一次的測試版大 1
        versionName = "1.0.0" + if (noPaywall) "-測試" else ""
        manifestPlaceholders["appLabel"] = "@string/app_name"
        // -PtestApp=true：套件名稱不同的測試版，可以和商店版裝在同一支手機
        if (project.hasProperty("testApp")) { applicationIdSuffix = ".test"; manifestPlaceholders["appLabel"] = "3D 模型測試版" }
        // -PnoPaywall=true：全部解鎖（封閉測試、自己測試用）
        buildConfigField("boolean", "PAYWALL", if (noPaywall) "false" else "true")
    }
    signingConfigs {
        getByName("debug") { storeFile = file("debug.keystore"); storePassword = "android"; keyAlias = "androiddebugkey"; keyPassword = "android" }
        create("release") {
            if (keystoreProps.isNotEmpty()) {
                storeFile = rootProject.file(keystoreProps.getProperty("storeFile")); storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias"); keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }
    buildTypes { release { signingConfig = signingConfigs.getByName(if (keystoreProps.isNotEmpty()) "release" else "debug") } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    buildFeatures { buildConfig = true }
    lint { checkReleaseBuilds = false }
}

dependencies { implementation("com.android.billingclient:billing:8.0.0") }
