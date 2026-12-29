package app.rooted.planner

import android.os.Build
import android.os.Bundle
import android.webkit.WebSettings
import android.webkit.WebView
import android.window.SplashScreenView
import androidx.activity.enableEdgeToEdge
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import kotlin.concurrent.thread

class MainActivity : TauriActivity() {
  private var page: WebView? = null
  private var drawn = false
  private var icon: SplashScreenView? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    thread { WebSettings.getDefaultUserAgent(applicationContext) } // loads the browser engine beside the app's own start, not after it
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    keepIcon()
  }

  override fun onWebViewCreate(webView: WebView) {
    page = webView
    fullSpeed()
  }

  /** Checked each time, as the setting or the screen can change. */
  override fun onResume() {
    super.onResume()
    front = this
    fullSpeed()
    colourBars()
  }

  override fun onDestroy() {
    if (front === this) front = null
    super.onDestroy()
  }

  /** The app's icon stays on top while the page draws itself underneath, in place of an empty screen. Never for more than 4 seconds, in case the page has bad news. */
  private fun keepIcon() {
    if (Build.VERSION.SDK_INT < 31) return
    splashScreen.setOnExitAnimationListener { icon = it; if (drawn) opened() }
    window.decorView.postDelayed(::opened, 4000)
  }

  private fun opened() {
    drawn = true
    if (Build.VERSION.SDK_INT < 31) return
    val leaving = icon ?: return
    icon = null
    leaving.animate().alpha(0f).setDuration(220).withEndAction { leaving.remove() }
  }

  private fun colourBars() {
    val dark = darkBars ?: return
    WindowCompat.getInsetsController(window, window.decorView).apply {
      isAppearanceLightStatusBars = !dark
      isAppearanceLightNavigationBars = !dark
    }
  }

  /** Android can open the app's window twice, as after an update, so the page's choice goes to the one in front. Main thread only. */
  companion object {
    private var front: MainActivity? = null
    private var darkBars: Boolean? = null

    fun bars(dark: Boolean) {
      darkBars = dark
      front?.colourBars()
      // The page asks for its colours when it is ready, and this answers once it can be drawn.
      front?.run { page?.postVisualStateCallback(0, object : WebView.VisualStateCallback() { override fun onComplete(id: Long) { opened() } }) }
    }
  }

  /** Asks for the fastest the screen can do: 120, else 90, else 60. The window picks the screen's mode; since Android 15 the page must ask too, or it is drawn at 60 on a 120 screen. */
  private fun fullSpeed() {
    val screen = ContextCompat.getDisplayOrDefault(this)
    val now = screen.mode
    val best = screen.supportedModes.filter { it.physicalWidth == now.physicalWidth && it.physicalHeight == now.physicalHeight }.maxBy { it.refreshRate }
    window.attributes = window.attributes.apply { preferredDisplayModeId = best.modeId }
    if (Build.VERSION.SDK_INT >= 35) {
      window.setFrameRatePowerSavingsBalanced(false)
      page?.requestedFrameRate = best.refreshRate
    }
  }
}
