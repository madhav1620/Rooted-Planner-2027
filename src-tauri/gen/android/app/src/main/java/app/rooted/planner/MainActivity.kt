package app.rooted.planner

import android.os.Build
import android.os.Bundle
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat

class MainActivity : TauriActivity() {
  private var page: WebView? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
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
