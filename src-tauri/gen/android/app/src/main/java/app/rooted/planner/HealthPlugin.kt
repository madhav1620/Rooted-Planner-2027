package app.rooted.planner

import android.app.Activity
import android.app.AlertDialog
import android.os.Build
import android.os.Bundle
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.BloodGlucoseRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.PermissionState
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.Period
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlin.reflect.KClass
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

@InvokeArg
class ReadArgs {
    var days: Int = 14
    var ask: Boolean = false
}

@InvokeArg
class BarsArgs {
    var dark: Boolean = false
}

/** Reads what a watch app has shared with Health Connect, never writes. Also asks to reach the laptop. */
@TauriPlugin(permissions = [Permission(strings = ["android.permission.ACCESS_LOCAL_NETWORK"], alias = "lan")])
class HealthPlugin(private val activity: Activity) : Plugin(activity) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val zone get() = ZoneId.systemDefault()
    private val kinds = listOf(
        StepsRecord::class, SleepSessionRecord::class, HeartRateRecord::class, RestingHeartRateRecord::class,
        BloodGlucoseRecord::class, WeightRecord::class, ExerciseSessionRecord::class,
    )

    private fun permission(kind: KClass<out Record>) = HealthPermission.getReadPermission(kind)

    /** Android 17 and newer hide the home network from an app until the person allows it. */
    @Command
    fun lan(invoke: Invoke) {
        if (Build.VERSION.SDK_INT < 37 || getPermissionState("lan") == PermissionState.GRANTED) invoke.resolve()
        else requestPermissionForAlias("lan", invoke, "lanAsked")
    }

    @PermissionCallback
    private fun lanAsked(invoke: Invoke) {
        if (getPermissionState("lan") == PermissionState.GRANTED) invoke.resolve()
        else invoke.reject("Rooted needs the Nearby devices permission to reach your laptop. Allow it in Android settings, then try again.")
    }

    @Command
    fun bars(invoke: Invoke) {
        val dark = invoke.parseArgs(BarsArgs::class.java).dark
        activity.runOnUiThread {
            MainActivity.bars(dark)
            invoke.resolve()
        }
    }

    @Command
    fun read(invoke: Invoke) {
        if (HealthConnectClient.getSdkStatus(activity) != HealthConnectClient.SDK_AVAILABLE) {
            invoke.reject("Health Connect is missing or needs an update. Get it from the Play Store, then try again.")
            return
        }
        launch(invoke) {
            val granted = HealthConnectClient.getOrCreate(activity).permissionController.getGrantedPermissions()
            val wanted = kinds.map { permission(it) }.toSet()
            if (invoke.parseArgs(ReadArgs::class.java).ask && !granted.containsAll(wanted)) {
                val intent = PermissionController.createRequestPermissionResultContract().createIntent(activity, wanted)
                startActivityForResult(invoke, intent, "asked")
            } else {
                finish(invoke)
            }
        }
    }

    @ActivityCallback
    private fun asked(invoke: Invoke, @Suppress("UNUSED_PARAMETER") result: ActivityResult) = launch(invoke) { finish(invoke) }

    private fun launch(invoke: Invoke, work: suspend () -> Unit) {
        scope.launch {
            try {
                work()
            } catch (e: Exception) {
                invoke.reject(e.message ?: "Health Connect could not be read")
            }
        }
    }

    private suspend fun finish(invoke: Invoke) {
        val client = HealthConnectClient.getOrCreate(activity)
        val granted = client.permissionController.getGrantedPermissions()
        fun may(kind: KClass<out Record>) = permission(kind) in granted
        if (kinds.none { may(it) }) {
            invoke.reject("Rooted has no permission to read your watch data yet.")
            return
        }
        val first = LocalDate.now().minusDays(invoke.parseArgs(ReadArgs::class.java).days.toLong() - 1)
        val end = LocalDate.now().plusDays(1)
        val span = TimeRangeFilter.between(first.atStartOfDay(zone).toInstant(), Instant.now())
        val days = sortedMapOf<LocalDate, JSObject>()
        fun on(date: LocalDate) = days.getOrPut(date) { JSObject().apply { put("date", date.toString()) } }

        val metrics = buildSet {
            if (may(StepsRecord::class)) add(StepsRecord.COUNT_TOTAL)
            if (may(HeartRateRecord::class)) addAll(listOf(HeartRateRecord.BPM_AVG, HeartRateRecord.BPM_MIN, HeartRateRecord.BPM_MAX))
            if (may(RestingHeartRateRecord::class)) add(RestingHeartRateRecord.BPM_AVG)
        }
        if (metrics.isNotEmpty()) {
            val request = AggregateGroupByPeriodRequest(
                metrics, TimeRangeFilter.between(first.atStartOfDay(), end.atStartOfDay()), Period.ofDays(1),
            )
            for (group in client.aggregateGroupByPeriod(request)) {
                val row = group.result
                val date = group.startTime.toLocalDate()
                row[StepsRecord.COUNT_TOTAL]?.let { on(date).put("steps", it) }
                row[HeartRateRecord.BPM_AVG]?.let { on(date).put("hr", it) }
                row[HeartRateRecord.BPM_MIN]?.let { on(date).put("hrMin", it) }
                row[HeartRateRecord.BPM_MAX]?.let { on(date).put("hrMax", it) }
                row[RestingHeartRateRecord.BPM_AVG]?.let { on(date).put("hrRest", it) }
            }
        }
        if (may(SleepSessionRecord::class)) {
            // The longest sleep that ended on a date is that date's night. Two apps may report the same night.
            client.readRecords(ReadRecordsRequest(SleepSessionRecord::class, span)).records
                .groupBy { it.endTime.atZone(zone).toLocalDate() }
                .forEach { (date, nights) ->
                    val night = nights.maxBy { Duration.between(it.startTime, it.endTime) }
                    fun spent(vararg stages: Int) = night.stages.filter { it.stage in stages }.sumOf { Duration.between(it.startTime, it.endTime).toMinutes() }
                    val awake = spent(SleepSessionRecord.STAGE_TYPE_AWAKE, SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED)
                    val deep = spent(SleepSessionRecord.STAGE_TYPE_DEEP)
                    val rem = spent(SleepSessionRecord.STAGE_TYPE_REM)
                    val clock = DateTimeFormatter.ofPattern("HH:mm").withZone(zone)
                    on(date).put("sleepMin", Duration.between(night.startTime, night.endTime).toMinutes() - awake)
                    on(date).put("bed", clock.format(night.startTime))
                    on(date).put("wake", clock.format(night.endTime))
                    if (deep + rem > 0) { // simple trackers only know asleep and awake
                        on(date).put("deepMin", deep)
                        on(date).put("remMin", rem)
                        on(date).put("lightMin", spent(SleepSessionRecord.STAGE_TYPE_LIGHT))
                        on(date).put("awakeMin", awake)
                    }
                }
        }
        if (may(BloodGlucoseRecord::class)) {
            client.readRecords(ReadRecordsRequest(BloodGlucoseRecord::class, span)).records
                .groupBy { it.time.atZone(zone).toLocalDate() }
                .forEach { (date, all) -> on(date).put("glucose", Math.round(all.map { it.level.inMilligramsPerDeciliter }.average())) }
        }

        val weights = JSArray()
        if (may(WeightRecord::class)) {
            client.readRecords(ReadRecordsRequest(WeightRecord::class, span)).records
                .associateBy { it.time.atZone(zone).toLocalDate() }
                .forEach { (date, w) -> weights.put(JSObject().apply { put("date", date.toString()); put("weight", Math.round(w.weight.inKilograms * 10) / 10.0) }) }
        }
        val workouts = JSArray()
        if (may(ExerciseSessionRecord::class)) {
            for (x in client.readRecords(ReadRecordsRequest(ExerciseSessionRecord::class, span)).records) {
                workouts.put(JSObject().apply {
                    put("id", x.metadata.id)
                    put("date", x.startTime.atZone(zone).toLocalDate().toString())
                    put("minutes", Duration.between(x.startTime, x.endTime).toMinutes())
                    put("type", x.title ?: names[x.exerciseType] ?: "Workout")
                })
            }
        }
        invoke.resolve(JSObject().apply {
            put("days", JSArray().also { a -> days.values.forEach { a.put(it) } })
            put("weights", weights)
            put("workouts", workouts)
        })
    }

    private val names = mapOf(
        ExerciseSessionRecord.EXERCISE_TYPE_WALKING to "Walk",
        ExerciseSessionRecord.EXERCISE_TYPE_RUNNING to "Run",
        ExerciseSessionRecord.EXERCISE_TYPE_BIKING to "Cycling",
        ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING to "Gym",
        ExerciseSessionRecord.EXERCISE_TYPE_YOGA to "Yoga",
        ExerciseSessionRecord.EXERCISE_TYPE_BADMINTON to "Badminton",
        ExerciseSessionRecord.EXERCISE_TYPE_CRICKET to "Cricket",
    )
}

/** Android opens this when someone asks why Rooted wants health data. */
class HealthPrivacyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        AlertDialog.Builder(this)
            .setTitle("How Rooted uses health data")
            .setMessage(
                "Rooted reads steps, sleep, heart rate, blood sugar, weight and workouts to show them in your planner. " +
                    "It never changes them. They stay on this phone and on the laptop you pair, unless you ask an assistant about them.",
            )
            .setPositiveButton("OK") { _, _ -> finish() }
            .setOnCancelListener { finish() }
            .show()
    }
}
