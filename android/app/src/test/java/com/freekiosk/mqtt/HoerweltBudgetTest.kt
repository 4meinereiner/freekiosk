package com.freekiosk.mqtt

import android.content.SharedPreferences
import java.lang.reflect.Proxy
import java.time.Instant
import java.util.Calendar
import java.util.TimeZone
import org.junit.Assert.*
import org.junit.Test

class HoerweltBudgetTest {
    private val today = "2026-12-09"
    private val app = "de.ph1b.audiobook"
    private val prefs = memoryPrefs()
    private val rules = HoerweltRules(prefs)

    private fun change(scope: String?, action: String, value: String, date: String = today, source: String = "local") =
        assertNull(rules.change(scope, action, value, date, source, null))

    private fun add(scope: String?, amount: Long, date: String = today) {
        prefs.edit().also { rules.addUsage(it, scope, mapOf(date to amount)) }.commit()
    }

    @Test fun bonusesRemainSeparateAndBeginFromCurrentUseAfterOverrun() {
        rules.migrate(setOf(app))
        change(null, "limit_minutes", "1")
        change(app, "limit_minutes", "1")
        add(null, 80_000L)
        add(app, 95_000L)
        change(null, "bonus_add", "2")
        assertEquals(listOf("app_daily_limit"), rules.decision(app, today).reasons)
        change(app, "bonus_add", "1")
        assertEquals(60L, rules.decision(app, today).remaining)
        add(app, 10_000L)
        assertEquals(50L, rules.decision(app, today).remaining)
        change(app, "bonus_minutes", "2", source = "ha")
        add(app, 10_000L)
        change(app, "bonus_minutes", "2", source = "ha")
        assertEquals(110L, rules.decision(app, today).remaining)
        assertEquals(60L, rules.decision(app, "2026-12-10").remaining)
    }

    @Test fun categoryChangeRetainsLegacyConsumptionAndGlobalBudgetsStayIndependent() {
        prefs.edit().putString("day:$app", today).putLong("used:$app", 55_000L).commit()
        rules.migrate(setOf(app))
        assertEquals(TimeCategory.HEARING, rules.category(app))
        change(SCREEN_SCOPE, "limit_minutes", "1")
        change(null, "limit_minutes", "1")
        change(app, "limit_minutes", "2")
        add(null, 60_000L)
        assertTrue(rules.decision(app, today).blocked)
        change(app, "category", "screen")
        add(SCREEN_SCOPE, 10_000L)
        add(app, 10_000L)
        assertEquals(65_000L, rules.used(app, today))
        assertEquals(55_000L, rules.listened(app, today))
        assertEquals(50L, rules.decision(app, today).remaining)
        change(app, "category", "exempt")
        assertEquals(55L, HoerweltRules(prefs).decision(app, today).remaining)
        assertEquals(TimeCategory.SCREEN, rules.category("org.example.newapp"))
    }

    @Test fun manualAndWeeklyRulesRemainWithLimitsDisabled() {
        rules.migrate(setOf(app))
        change(null, "limit_minutes", "1")
        add(null, 90_000L)
        change(null, "limits_enabled", "OFF")
        assertNull(rules.decision(app, today).remaining)
        change(app, "schedule", "3@07:00-20:00")
        val cal = Calendar.getInstance(TimeZone.getTimeZone("Europe/Berlin")).apply {
            clear()
            set(2026, Calendar.DECEMBER, 9, 20, 0)
        }
        assertEquals(listOf("app_schedule"), rules.decision(app, today, cal).reasons)
        cal.set(Calendar.HOUR_OF_DAY, 19)
        assertEquals(3600L, rules.decision(app, today, cal).remaining)
        change(app, "blocked", "ON")
        assertEquals(listOf("app_manual"), rules.decision(app, today, cal).reasons)
    }

    @Test fun confirmedIntervalsSplitAtLocalMidnightAndRejectTimeCorrections() {
        val berlin = TimeZone.getTimeZone("Europe/Berlin")
        fun clock(elapsed: Long, iso: String, zone: TimeZone = berlin) =
            HoerweltBudget.Clock(elapsed, Instant.parse(iso).toEpochMilli(), zone)
        val before = clock(1_000, "2026-12-09T22:59:58Z")
        val after = clock(6_000, "2026-12-09T23:00:03Z")
        assertEquals(mapOf(today to 2000L, "2026-12-10" to 3000L), HoerweltBudget.credits(before, after, false))
        assertTrue(HoerweltBudget.credits(before, after.copy(elapsed = 0), true).isEmpty())
        assertTrue(HoerweltBudget.credits(before, after.copy(zone = TimeZone.getTimeZone("UTC")), true).isEmpty())
        assertTrue(HoerweltBudget.credits(before, after.copy(wall = after.wall + 3_600_000), true).isEmpty())
        assertEquals("2026-12-10", HoerweltBudget.accountingDay(today, "2026-12-10"))
        for (start in listOf("2026-03-29T00:59:58Z", "2026-10-25T00:59:58Z")) {
            val a = clock(0, start)
            val b = a.copy(elapsed = 5000, wall = a.wall + 5000)
            assertEquals(5000L, HoerweltBudget.credits(a, b, false).values.single())
        }
        val gap = before.copy(elapsed = 31_000, wall = before.wall + 30_000)
        assertTrue(HoerweltBudget.credits(before, gap, false).isEmpty())
        assertEquals(30_000L, HoerweltBudget.credits(before, gap, true).values.sum())
    }

    @Test fun previousDayCreditAndTodaysCreditArePersistedWithoutDoubleBooking() {
        add(app, 35_000L)
        val tomorrow = "2026-12-10"
        prefs.edit().also { rules.addUsage(it, app, mapOf(today to 2000L, tomorrow to 3000L)) }.commit()
        assertEquals(37_000L, prefs.getLong("closed_used:app_used:$app", -1L))
        assertEquals(3000L, HoerweltRules(prefs).used(app, tomorrow))
        assertEquals(0L, HoerweltRules(prefs).used(app, today))
    }

    @Test fun onlyConfirmedChildForegroundAndCommonMediaSessionsAreCredited() {
        assertTrue(HoerweltBudget.countsForeground(true, false, true, true, true))
        assertFalse(HoerweltBudget.countsForeground(true, true, true, true, true))
        assertFalse(HoerweltBudget.countsForeground(false, false, true, true, true))
        assertFalse(HoerweltBudget.countsForeground(true, false, false, true, true))
        assertFalse(HoerweltBudget.countsForeground(true, false, true, false, true))
        assertNull(HoerweltBudget.matchingPlayback(mapOf("voice" to 100L), mapOf("pocket" to 100L), 200))
        assertEquals(false, HoerweltBudget.matchingPlayback(mapOf("voice" to 100L), mapOf("voice" to 210L), 200))
        assertEquals(true, HoerweltBudget.matchingPlayback(
            mapOf("voice" to 100L, "pocket" to 200L), mapOf("voice" to 100L, "pocket" to 300L), 200))
    }

    @Test fun subtractionIsDayScopedAndDoesNotChangeUsageOrBase() {
        rules.migrate(setOf(app))
        change(null, "limit_minutes", "30")
        change(app, "limit_minutes", "20")
        add(null, 600_000L)
        add(app, 300_000L)
        change(null, "bonus_subtract", "5", source = "ha_h1")
        assertEquals(900L, rules.dailyRemaining(null, today))
        change(app, "bonus_subtract", "99")
        assertEquals(0L, rules.dailyRemaining(app, today))
        assertEquals(300_000L, rules.used(app, today))
        assertEquals(20, rules.base(app))
        assertEquals(900_000L, rules.deduction(app, today))
        change(app, "bonus_add", "5")
        assertEquals(300L, rules.decision(app, today).remaining)
        assertEquals(1200L, rules.dailyRemaining(app, "2026-12-10"))
        assertEquals(0L, rules.deduction(app, "2026-12-10"))
        assertEquals("unlimited_scope", rules.change(SCREEN_SCOPE, "bonus_subtract", "5", today, "ha_h1", null))
        assertEquals("revision_conflict", rules.change(app, "bonus_subtract", "5", today, "ha_h1", 0))
        assertEquals("checked_request_required", rules.change(app, "bonus_subtract", "5", today, "ha", null))
    }

    @Test fun fullLockIncludesExemptAppsAndDoesNotClearOtherRules() {
        rules.migrate(setOf(app))
        change(app, "category", "exempt")
        change(null, "limits_enabled", "OFF")
        assertFalse(rules.decision(app, today).blocked)
        change(null, "device_lock", "ON", source = "ha_h1")
        assertEquals(listOf("device_lock"), rules.decision(app, today).reasons)
        assertEquals(listOf("device_lock"), HoerweltRules(prefs).decision(app, "2026-12-10").reasons)
        assertTrue(rules.needsObservation(app, today))
        change(app, "blocked", "ON")
        change(null, "device_lock", "OFF")
        assertEquals(listOf("app_manual"), rules.decision(app, today).reasons)
        assertFalse(rules.limitsEnabled())
        assertEquals("invalid_value", rules.change(app, "device_lock", "ON", today, "ha_h1", null))
        assertEquals("invalid_value", rules.change(null, "device_lock", "ON", today, "ha", null))
    }

    private fun memoryPrefs(): SharedPreferences {
        val saved = mutableMapOf<String, Any>()
        return Proxy.newProxyInstance(javaClass.classLoader, arrayOf(SharedPreferences::class.java)) { _, method, args ->
            when (method.name) {
                "contains" -> saved.containsKey(args[0])
                "getString", "getInt", "getLong", "getBoolean" -> saved[args[0]] ?: args[1]
                "edit" -> {
                    val update = mutableMapOf<String, Any?>()
                    Proxy.newProxyInstance(javaClass.classLoader, arrayOf(SharedPreferences.Editor::class.java)) { editor, call, values ->
                        when (call.name) {
                            "putString", "putInt", "putLong", "putBoolean" -> editor.also { update[values[0] as String] = values[1] }
                            "remove" -> editor.also { update[values[0] as String] = null }
                            "commit", "apply" -> {
                                for ((key, value) in update) if (value == null) saved.remove(key) else saved[key] = value
                                if (call.name == "commit") true else null
                            }
                            else -> error(call.name)
                        }
                    }
                }
                else -> error(method.name)
            }
        } as SharedPreferences
    }

    @Test fun continuousPlaybackAcrossTwoMidnightsIsSplitByLocalDay() {
        val zone = TimeZone.getTimeZone("Europe/Berlin")
        val wall = Instant.parse("2026-03-28T22:59:58Z").toEpochMilli()
        val end = Instant.parse("2026-03-29T22:00:03Z").toEpochMilli()
        val before = HoerweltBudget.Clock(0, wall, zone)
        val after = HoerweltBudget.Clock(end - wall, end, zone)
        assertEquals(
            mapOf("2026-03-28" to 2000L, "2026-03-29" to 23 * 3_600_000L, "2026-03-30" to 3000L),
            HoerweltBudget.credits(before, after, true)
        )
        assertTrue(HoerweltBudget.credits(before, after, false).isEmpty())
    }
}
