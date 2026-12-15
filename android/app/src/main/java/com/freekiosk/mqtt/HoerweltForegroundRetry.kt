package com.freekiosk.mqtt

/** Confirms brief Android window handoffs without treating an old package as current evidence. */
internal class HoerweltForegroundRetry {
    private var firstUncertainAt: Long? = null

    fun blockReason(reason: String?, now: Long): String? {
        if (reason != "foreground_unconfirmed" && reason != "multiple_windows") {
            firstUncertainAt = null
            return reason
        }
        val since = firstUncertainAt ?: now.also { firstUncertainAt = it }
        return reason.takeIf { now - since >= 750L }
    }
}
