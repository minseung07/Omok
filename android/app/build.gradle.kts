import java.util.Properties

plugins { id("com.android.application") }

// The release key stays out of the repository. Without keystore.properties a release build is left unsigned.
val keys = rootProject.file("keystore.properties").takeIf { it.exists() }?.let { f -> Properties().apply { f.inputStream().use(::load) } }

android {
    namespace = "io.github.minseung07.omok"
    compileSdk = 37
    defaultConfig {
        applicationId = "io.github.minseung07.omok"
        minSdk = 26
        targetSdk = 36
        versionCode = 3
        versionName = "1.2"
    }
    signingConfigs {
        if (keys != null) create("release") {
            storeFile = rootProject.file(keys.getProperty("storeFile"))
            storePassword = keys.getProperty("storePassword")
            keyAlias = keys.getProperty("keyAlias")
            keyPassword = keys.getProperty("keyPassword")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("release")
        }
    }
    buildFeatures { buildConfig = true }
}

// The app shows the same page as the website, so its files are taken from the repository root at build time.
abstract class CopyWeb : DefaultTask() {
    @get:InputFiles abstract val web: ConfigurableFileCollection
    @get:OutputDirectory abstract val out: DirectoryProperty
    @get:Inject abstract val fs: FileSystemOperations
    @TaskAction fun run() { fs.sync { from(web); into(out) } }
}
val copyWeb = tasks.register<CopyWeb>("copyWeb") {
    web.from(listOf("index.html", "rules.js", "worker.js", "rapfi.js", "rapfi.wasm", "LICENSE").map { rootProject.file("../$it") })
}
androidComponents { onVariants { it.sources.assets?.addGeneratedSourceDirectory(copyWeb, CopyWeb::out) } }

dependencies {
    implementation("androidx.activity:activity:1.13.1")
    implementation("androidx.webkit:webkit:1.18.0")
}
