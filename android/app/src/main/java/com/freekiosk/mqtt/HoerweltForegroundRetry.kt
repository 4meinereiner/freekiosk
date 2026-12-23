package com.freekiosk.mqtt

/** Confirms brief Android window handoffs without treating an old package as current evidence. */
internal class HoerweltForegroundRetry {
    private var firstUncertainAt: Long? = null

    private var deadline = Long.MAX_VALUE

    fun uncertainMillis(now: Long): Long =
        firstUncertainAt?.let { (now - it).coerceAtLeast(0L) } ?: 0L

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
            deadline = Long.MAX_VALUE
            return reason
        }
        val since = firstUncertainAt ?: now.also { firstUncertainAt = it }
        // A change in the type of uncertainty must never postpone an existing deadline.
        if (reason == "multiple_windows") {
            deadline = minOf(deadline, since + 1_500L)
        } else if (deadline == Long.MAX_VALUE) {
            deadline = if (launching) maxOf(startedAt + 4_000L, since + 750L) else since + 3_000L
        }
        return reason.takeIf { now >= deadline }
    }
}
