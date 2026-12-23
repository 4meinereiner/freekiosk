package com.freekiosk.mqtt

/** Confirms brief Android window handoffs without treating an old package as current evidence. */
internal class HoerweltForegroundRetry {
    private var firstUncertainAt: Long? = null

    private var target: String? = null
    private var startedAt = 0L

    fun beginLaunch(pkg: String, now: Long) {
        // Repeated launch requests cannot keep extending an unresolved transition.
        if (firstUncertainAt != null) return
        target = pkg
        startedAt = now
    }

    fun resetLaunch() { target = null }

    fun pendingLaunch(now: Long): String? {
        if (now - startedAt !in 0L until 4_000L) resetLaunch()
        return target
    }

    fun blockReason(reason: String?, now: Long): String? {
        val launching = pendingLaunch(now) != null
        if (reason != null && reason != "foreground_unconfirmed") resetLaunch()
        if (reason != "foreground_unconfirmed" && reason != "multiple_windows") {
            firstUncertainAt = null
            return reason
        }
        val since = firstUncertainAt ?: now.also { firstUncertainAt = it }
        if (launching && reason == "foreground_unconfirmed") return null
        return reason.takeIf { now - since >= 750L }
    }
}
