package com.freekiosk

import com.freekiosk.mqtt.hearingTimeText
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class HoerweltArcTest {
    @Test fun drawingUsesClockwiseSweepFromTwelveWithoutZeroEndpoint() {
        for (percent in listOf(0f, 1f, 1.25f, 12.5f, 25f, 49f, 50f, 51f, 75f, 99f, 100f)) {
            var command: Pair<Float, Float>? = null
            drawBudgetArc(percent / 100f) { start, sweep -> command = start to sweep }
            if (percent == 0f) assertNull(command) else {
                assertEquals(-90f, command!!.first, 0.001f)
                assertEquals(percent * 3.6f, command!!.second, 0.001f)
            }
        }
        drawBudgetArc(Float.NaN) { _, _ -> error("Unbekannter Anteil darf keinen Bogen zeichnen") }
        drawBudgetArc(-1f) { _, _ -> error("Negativer Anteil darf keinen Bogen zeichnen") }
        drawBudgetArc(2f) { _, sweep -> assertEquals(360f, sweep, 0f) }
    }

    @Test fun warningsUseSecondsInsteadOfRoundingToTheNextMinute() {
        assertEquals("0:00", hearingTimeText(0))
        assertEquals("2 Min. 3 Sek.", hearingTimeText(123))
        assertEquals("1 Std. 15 Min.", hearingTimeText(4500))
        assertEquals("2 Minuten und 3 Sekunden", hearingTimeText(123, speech = true))
    }
}
