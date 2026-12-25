package io.github.minseung07.omok

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader

/** Shows the web page from the app's own files, and gives it the few phone features a page cannot reach. */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private var shared: String? = null   // text received before the page was ready

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true)
        if (savedInstanceState == null) shared = sharedText(intent)

        web = WebView(this)
        web.setBackgroundColor(getColor(R.color.bg))
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.textZoom = web.settings.textZoom.coerceAtMost(130)   // the screen does not scroll, so very large text would push buttons out
        web.addJavascriptInterface(Bridge(), "OmokApp")
        web.webViewClient = Client()

        val root = FrameLayout(this)
        root.setBackgroundColor(getColor(R.color.bg))
        root.addView(web)
        setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val i = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(i.left, i.top, i.right, i.bottom)
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this) {
            web.evaluateJavascript("window.omokBack ? omokBack() : false") { if (it != "true") moveTaskToBack(true) }
        }

        val version = WebView.getCurrentWebViewPackage()?.versionName?.substringBefore('.')?.toIntOrNull()
        if (version != null && version < OLDEST_WEBVIEW) askForUpdate()
        web.loadUrl("https://$HOST/index.html")
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        shared = sharedText(intent) ?: return
        web.evaluateJavascript("if (window.omokOpen) omokOpen(OmokApp.takeShared())", null)
    }

    override fun onDestroy() {
        (web.parent as? ViewGroup)?.removeView(web)
        web.destroy()
        super.onDestroy()
    }

    private fun sharedText(i: Intent) = if (i.action == Intent.ACTION_SEND) i.getStringExtra(Intent.EXTRA_TEXT)?.take(20_000) else null

    private fun open(i: Intent) = try { startActivity(i) } catch (_: ActivityNotFoundException) { }

    private fun askForUpdate() {
        AlertDialog.Builder(this).setMessage(R.string.old_webview)
            .setPositiveButton(R.string.update) { _, _ -> open(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.webview"))) }
            .setNegativeButton(R.string.later, null).show()
    }

    private inner class Client : WebViewClient() {
        private val files = WebViewAssetLoader.Builder().setDomain(HOST)
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this@MainActivity)).build()

        // anything that is not one of the app's own files, such as the website's font, gets an empty answer
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
            if (request.url.scheme == "blob" || request.url.scheme == "data") null
            else files.shouldInterceptRequest(request.url) ?: WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), "".byteInputStream())

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.host == HOST) return false
            if (request.url.scheme == "https") open(Intent(Intent.ACTION_VIEW, request.url))
            return true
        }

        // the engine needs a lot of memory; if the system takes it back, start over from the saved game
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            recreate()
            return true
        }
    }

    /** Called from index.html as window.OmokApp, on a background thread. */
    private inner class Bridge {
        @JavascriptInterface fun buzz(strong: Boolean) = runOnUiThread {
            web.performHapticFeedback(when {
                !strong -> HapticFeedbackConstants.CLOCK_TICK
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.R -> HapticFeedbackConstants.CONFIRM
                else -> HapticFeedbackConstants.VIRTUAL_KEY
            })
        }

        @JavascriptInterface fun awake(on: Boolean) = runOnUiThread {
            if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }

        @JavascriptInterface fun copy(text: String) = clipboard().setPrimaryClip(ClipData.newPlainText("omok", text))

        @JavascriptInterface fun paste(): String = clipboard().primaryClip?.getItemAt(0)?.coerceToText(this@MainActivity)?.toString().orEmpty()

        @JavascriptInterface fun share(text: String) = runOnUiThread {
            open(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))
        }

        @JavascriptInterface fun takeShared(): String = shared.orEmpty().also { shared = null }

        private fun clipboard() = getSystemService(ClipboardManager::class.java)
    }

    private companion object {
        const val HOST = WebViewAssetLoader.DEFAULT_DOMAIN
        const val OLDEST_WEBVIEW = 123   // the page's colours use CSS light-dark()
    }
}
