plugins {
    id("com.android.application")
    id("kotlin-android")
    id("dev.flutter.flutter-gradle-plugin")
    id("com.google.gms.google-services")
}

android {
    namespace = "in.cricketmitra.app"
    compileSdk = 35
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        applicationId = "in.cricketmitra.app"
        minSdk = 24
        targetSdk = 35
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a")
        }
    }

    val keystorePath = System.getenv("ANDROID_KEYSTORE_PATH")?.trim().orEmpty()
    val keystorePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD").orEmpty()
    val keyAliasEnv = System.getenv("ANDROID_KEY_ALIAS").orEmpty()
    val keyPasswordEnv = System.getenv("ANDROID_KEY_PASSWORD").orEmpty()
    val keystoreFile = if (keystorePath.isNotEmpty()) file(keystorePath) else null
    val hasReleaseSigning = keystoreFile != null &&
        keystoreFile.exists() &&
        keystorePassword.isNotBlank() &&
        keyAliasEnv.isNotBlank() &&
        keyPasswordEnv.isNotBlank()

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = keystoreFile
                storePassword = keystorePassword
                keyAlias = keyAliasEnv
                keyPassword = keyPasswordEnv
            }
        }
    }

    buildTypes {
        release {
            // Never fall back to debug signing for a release build.
            signingConfig = if (hasReleaseSigning) signingConfigs.getByName("release") else null
            // Disable R8 shrinking to avoid startup crashes from missing plugin/reflection keep rules.
            isMinifyEnabled = false
            isShrinkResources = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
}

gradle.taskGraph.whenReady {
    val buildingRelease = allTasks.any { it.name.contains("Release") }
    if (buildingRelease) {
        val path = System.getenv("ANDROID_KEYSTORE_PATH")?.trim().orEmpty()
        val pw = System.getenv("ANDROID_KEYSTORE_PASSWORD").orEmpty()
        val alias = System.getenv("ANDROID_KEY_ALIAS").orEmpty()
        val keyPw = System.getenv("ANDROID_KEY_PASSWORD").orEmpty()
        val keyFile = if (path.isNotEmpty()) file(path) else null
        if (keyFile == null || !keyFile.exists() || pw.isBlank() || alias.isBlank() || keyPw.isBlank()) {
            throw GradleException(
                "Release signing is not configured. Provide ANDROID_KEYSTORE_PATH (outside the repository), " +
                    "ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS and ANDROID_KEY_PASSWORD."
            )
        }
    }
}

flutter {
    source = "../.."
}

dependencies {
    implementation("com.github.pedroSG94.RootEncoder:library:2.5.4")
}
