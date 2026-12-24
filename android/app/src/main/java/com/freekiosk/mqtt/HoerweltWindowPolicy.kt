package com.freekiosk.mqtt

/** Only an active/focused application window or a matching live root is evidence of use.
 * A fully covered, lower-layer window is not a second foreground app. Unknown, separate
 * or conflicting foreground windows remain unconfirmed; never use usage history for billing.
 */
internal object HoerweltWindowPolicy {
    data class Bounds(val left: Int, val top: Int, val right: Int, val bottom: Int) {
        fun covers(other: Bounds): Boolean = right > left && bottom > top &&
            other.right > other.left && other.bottom > other.top &&
            left <= other.left && top <= other.top && right >= other.right && bottom >= other.bottom
    }
    data class Window(val id: Int, val layer: Int, val pkg: String?, val active: Boolean,
                      val focused: Boolean, val bounds: Bounds)
    data class Result(val pkg: String?, val source: String, val reliable: Boolean)

    fun classify(apps: List<Window>, primaryId: Int?): Result {
        val primary = apps.singleOrNull { it.id == primaryId }
            ?: return Result(null, "active_application_unconfirmed", false)
        val pkg = primary.pkg ?: return Result(null, "active_application_unconfirmed", false)
        var covered = false
        for (window in apps) {
            if (window.id == primary.id || window.pkg == pkg) continue
            if (!window.active && !window.focused && window.layer < primary.layer &&
                primary.bounds.covers(window.bounds)) {
                covered = true
                continue
            }
            return Result(null, "multiple_windows", false)
        }
        return Result(pkg, if (covered) "accessibility_window_covered" else "accessibility_window", true)
    }
}
