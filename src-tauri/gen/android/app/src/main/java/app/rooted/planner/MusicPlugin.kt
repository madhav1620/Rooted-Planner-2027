package app.rooted.planner

import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.graphics.Bitmap
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.util.Base64
import androidx.core.app.NotificationManagerCompat
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.ByteArrayOutputStream

/** Empty on purpose. Android only tells an app what is playing if it has one of these, and Rooted never reads a notification. */
class MusicListener : NotificationListenerService()

@InvokeArg
class NowArgs {
    var have: String = ""
}

@InvokeArg
class PressArgs {
    var what: String = ""
}

@TauriPlugin
class MusicPlugin(private val activity: Activity) : Plugin(activity) {
    private val listener = ComponentName(activity, MusicListener::class.java)
    private val spotify = "com.spotify.music"

    private fun allowed() = activity.packageName in NotificationManagerCompat.getEnabledListenerPackages(activity)

    /** Something playing beats something paused, and Spotify beats the rest. A journal entry is not music. */
    private fun player(): MediaController? {
        val all = activity.getSystemService(MediaSessionManager::class.java).getActiveSessions(listener)
        return all.filter { it.packageName != activity.packageName && it.metadata != null && (playing(it) || it.playbackState?.state == PlaybackState.STATE_PAUSED) }
            .maxByOrNull { (if (playing(it)) 2 else 0) + (if (it.packageName == spotify) 1 else 0) }
    }

    private fun playing(c: MediaController) = c.playbackState?.state in listOf(PlaybackState.STATE_PLAYING, PlaybackState.STATE_BUFFERING)

    @Command
    fun now(invoke: Invoke) {
        val out = JSObject().apply { put("allowed", allowed()) }
        val c = if (allowed()) player() else null
        val m = c?.metadata
        val title = m?.getString(MediaMetadata.METADATA_KEY_TITLE)
        if (m == null || title.isNullOrEmpty()) return invoke.resolve(out)
        val artist = m.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: ""
        val state = c.playbackState
        val since = if (state != null && playing(c)) ((SystemClock.elapsedRealtime() - state.lastPositionUpdateTime) * state.playbackSpeed).toLong() else 0
        out.put("track", JSObject().apply {
            put("title", title)
            put("artist", artist)
            put("app", appName(c.packageName))
            put("playing", playing(c))
            put("at", ((state?.position ?: 0) + since).coerceAtLeast(0) / 1000.0)
            put("length", m.getLong(MediaMetadata.METADATA_KEY_DURATION).coerceAtLeast(0) / 1000.0)
            if (invoke.parseArgs(NowArgs::class.java).have != "$title\n$artist") {
                (m.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART) ?: m.getBitmap(MediaMetadata.METADATA_KEY_ART))?.let { put("art", picture(it)) }
            }
        })
        invoke.resolve(out)
    }

    private fun appName(id: String) = activity.packageManager.run {
        runCatching { getApplicationLabel(getApplicationInfo(id, 0)).toString() }.getOrDefault("Music")
    }

    private fun picture(art: Bitmap): String {
        val k = 300f / maxOf(art.width, art.height, 300)
        val small = Bitmap.createScaledBitmap(art, (art.width * k).toInt().coerceAtLeast(1), (art.height * k).toInt().coerceAtLeast(1), true)
        val bytes = ByteArrayOutputStream().also { small.compress(Bitmap.CompressFormat.JPEG, 86, it) }.toByteArray()
        return "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
    }

    @Command
    fun press(invoke: Invoke) {
        val what = invoke.parseArgs(PressArgs::class.java).what
        if (what == "allow") {
            val one = Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, listener.flattenToString())
            activity.startActivity(if (Build.VERSION.SDK_INT >= 30) one else Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
            return invoke.resolve()
        }
        val c = if (allowed()) player() else null
        if (what == "open") {
            val app = activity.packageManager.run { c?.let { getLaunchIntentForPackage(it.packageName) } ?: getLaunchIntentForPackage(spotify) }
                ?: return invoke.reject("Spotify is not on this phone yet.")
            activity.startActivity(app)
            return invoke.resolve()
        }
        c?.transportControls?.run {
            when (what) {
                "toggle" -> if (playing(c)) pause() else play()
                "next" -> skipToNext()
                "back" -> skipToPrevious()
            }
        }
        invoke.resolve()
    }
}
