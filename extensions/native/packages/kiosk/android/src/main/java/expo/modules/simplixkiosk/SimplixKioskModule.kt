package expo.modules.simplixkiosk

import android.app.ActivityManager
import android.content.Context
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Raised when the platform refuses a Lock Task transition — the activity is not
 * resumed, or the device policy forbids pinning. The JS side treats pinning as
 * best-effort, so this surfaces as a rejected promise rather than a crash.
 */
internal class LockTaskUnavailableException(cause: Throwable) :
  CodedException("Unable to change Android Lock Task Mode: ${cause.message}", cause)

/**
 * Android screen pinning (Lock Task Mode) for kiosk deployments.
 *
 * Backs the `SimplixKiosk` optional native module consumed by
 * `@simplix-react-native-ext/kiosk`'s `lock-task.ts`. The JS contract is
 * exactly three members — `isInLockTaskMode`, `startLockTask`, `stopLockTask`.
 *
 * Under MDM / dedicated-device provisioning the pin is silent; on an
 * unprovisioned device Android shows its one-time screen-pinning confirmation.
 */
class SimplixKioskModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("SimplixKiosk")

    Function("isInLockTaskMode") {
      val manager = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
      manager != null && manager.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
    }

    // Both transitions are window operations — they must run on the UI thread,
    // and the promise must not resolve before the platform has acted on them.
    AsyncFunction<Unit>("startLockTask") {
      val activity = appContext.throwingActivity
      try {
        activity.startLockTask()
      } catch (cause: IllegalStateException) {
        throw LockTaskUnavailableException(cause)
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction<Unit>("stopLockTask") {
      val activity = appContext.throwingActivity
      try {
        activity.stopLockTask()
      } catch (cause: IllegalStateException) {
        throw LockTaskUnavailableException(cause)
      }
    }.runOnQueue(Queues.MAIN)
  }
}
