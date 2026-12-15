package com.freekiosk

import android.app.ActivityManager
import android.app.KeyguardManager
import android.app.admin.DevicePolicyManager
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.WindowInsets
import androidx.annotation.RequiresApi
import androidx.lifecycle.Lifecycle

/** Owns a single, in-memory request for the platform device credential dialog. */
internal class ManagedPinConfirmation(private val currentActivity: () -> MainActivity?) {
    private val handler = Handler(Looper.getMainLooper())
    private var active: Request? = null

    private class Request(
        val host: MainActivity,
        val recovery: Boolean,
        val complete: (String) -> Unit
    ) {
        val signal = CancellationSignal()
    }

    fun start(recovery: Boolean, complete: (String) -> Unit) {
        if (active != null) {
            Log.w(TAG, "result=busy")
            complete("busy")
            return
        }
        val host = currentActivity()
        val blocked = when {
            !BuildConfig.HOERWELT_MANAGED_BUILD -> "not_managed_build"
            Build.VERSION.SDK_INT < Build.VERSION_CODES.R -> "android_unsupported"
            host == null -> "activity_unavailable"
            else -> policyBlock(host, recovery)
        }
        if (blocked != null || host == null) {
            val reason = blocked ?: "activity_unavailable"
            Log.w(TAG, "preflight result=$reason")
            complete(reason)
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val request = Request(host, recovery, complete)
            active = request
            try {
                host.currentFocus?.takeIf { it.onCheckIsTextEditor() }?.clearFocus()
                host.window.insetsController?.hide(WindowInsets.Type.ime())
                awaitWindow(request, afterConfirmation = false)
            } catch (_: RuntimeException) {
                finish(request, "window_unavailable")
            }
        }
    }

    fun cancel() {
        active?.let { finish(it, "setup_cancelled") }
    }

    private fun policyBlock(host: MainActivity, recovery: Boolean): String? = when {
        host.isFinishing || host.isDestroyed || currentActivity() !== host -> "activity_unavailable"
        host.getSystemService(DevicePolicyManager::class.java)?.isDeviceOwnerApp(host.packageName) != true ->
            "provisioning_required"
        !recovery && host.getSystemService(ActivityManager::class.java)?.lockTaskModeState !=
            ActivityManager.LOCK_TASK_MODE_NONE ->
            "kiosk_active"
        host.getSystemService(KeyguardManager::class.java)?.isDeviceSecure != true ->
            "device_credential_required"
        else -> null
    }

    @RequiresApi(30)
    private fun awaitWindow(request: Request, afterConfirmation: Boolean) {
        val deadline = SystemClock.uptimeMillis() + WINDOW_TIMEOUT_MS
        var readySince: Long? = null
        var waitingLogged = false
        var repeatedHide = false
        val check = object : Runnable {
            override fun run() {
                if (active !== request) return
                val host = request.host
                policyBlock(host, request.recovery)?.let { finish(request, it); return }
                val resumed = host.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)
                val focused = host.hasWindowFocus()
                val insets = host.window.decorView.rootWindowInsets
                val imeHidden = insets?.isVisible(WindowInsets.Type.ime()) == false
                val status = when {
                    !resumed -> "activity_not_resumed"
                    !focused -> "window_not_focused"
                    insets == null -> "window_unavailable"
                    !imeHidden -> "keyboard_visible"
                    else -> null
                }
                val now = SystemClock.uptimeMillis()
                if (status == null) {
                    val since = readySince ?: now.also { readySince = it }
                    if (now - since >= WINDOW_STABLE_MS) {
                        if (afterConfirmation) finish(request, "confirmed") else showPrompt(request)
                        return
                    }
                } else {
                    readySince = null
                    if (!afterConfirmation && status == "keyboard_visible" && !repeatedHide &&
                        now >= deadline - WINDOW_TIMEOUT_MS + 200L) {
                        repeatedHide = true
                        host.window.insetsController?.hide(WindowInsets.Type.ime())
                    }
                    if (!waitingLogged) {
                        Log.i(TAG, "waiting_for_window afterConfirmation=$afterConfirmation reason=$status")
                        waitingLogged = true
                    }
                }
                if (now >= deadline) {
                    finish(request, status ?: "window_unstable")
                } else {
                    handler.postDelayed(this, request, WINDOW_POLL_MS)
                }
            }
        }
        check.run()
    }

    @RequiresApi(30)
    private fun showPrompt(request: Request) {
        val host = request.host
        try {
            val prompt = BiometricPrompt.Builder(host)
                .setTitle(if (request.recovery) "Hörwelt-Eltern-PIN wiederherstellen" else "Hörwelt einrichten")
                .setDescription("Bestätige die Android-Displaysperre als Geräteadministrator.")
                .setAllowedAuthenticators(BiometricManager.Authenticators.DEVICE_CREDENTIAL)
                .build()
            Log.i(TAG, "prompt_requested authenticator=device_credential")
            handler.postDelayed({ finish(request, "confirmation_timeout") }, request, PROMPT_TIMEOUT_MS)
            prompt.authenticate(request.signal, host.mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    if (active !== request) return
                    handler.removeCallbacksAndMessages(request)
                    if (result.authenticationType != BiometricPrompt.AUTHENTICATION_RESULT_TYPE_DEVICE_CREDENTIAL) {
                        finish(request, "unexpected_authentication_type")
                        return
                    }
                    Log.i(TAG, "device_credential_confirmed")
                    awaitWindow(request, afterConfirmation = true)
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    if (active !== request) return
                    Log.w(TAG, "platform_error code=$errorCode")
                    val reason = when (errorCode) {
                        BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED,
                        BiometricPrompt.BIOMETRIC_ERROR_CANCELED -> "confirmation_cancelled"
                        BiometricPrompt.BIOMETRIC_ERROR_NO_DEVICE_CREDENTIAL -> "device_credential_required"
                        BiometricPrompt.BIOMETRIC_ERROR_LOCKOUT,
                        BiometricPrompt.BIOMETRIC_ERROR_LOCKOUT_PERMANENT -> "confirmation_locked_out"
                        BiometricPrompt.BIOMETRIC_ERROR_TIMEOUT -> "confirmation_timeout"
                        else -> "platform_confirmation_failed"
                    }
                    finish(request, reason)
                }
            })
        } catch (_: RuntimeException) {
            finish(request, "prompt_start_failed")
        }
    }

    private fun finish(request: Request, status: String) {
        if (active !== request) return
        active = null
        handler.removeCallbacksAndMessages(request)
        if (status != "confirmed") request.signal.cancel()
        Log.i(TAG, "result=$status")
        request.complete(status)
    }

    private companion object {
        const val TAG = "HoerweltPinSetup"
        const val WINDOW_TIMEOUT_MS = 3_000L
        const val WINDOW_STABLE_MS = 100L
        const val WINDOW_POLL_MS = 50L
        const val PROMPT_TIMEOUT_MS = 120_000L
    }
}
