package com.freekiosk

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.view.View
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

internal fun drawBudgetArc(fraction: Float, draw: (start: Float, sweep: Float) -> Unit) {
    if (fraction.isFinite() && fraction > 0f) draw(-90f, fraction.coerceAtMost(1f) * 360f)
}

class HoerweltArcPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = emptyList()
    override fun createViewManagers(context: ReactApplicationContext) = listOf(HoerweltArcManager())
}

class HoerweltArcManager : SimpleViewManager<HoerweltArcView>() {
    override fun getName() = "HoerweltArc"
    override fun createViewInstance(context: ThemedReactContext) = HoerweltArcView(context)

    @ReactProp(name = "fraction")
    fun setFraction(view: HoerweltArcView, fraction: Float) { view.fraction = fraction; view.invalidate() }

    @ReactProp(name = "ink", customType = "Color")
    fun setInk(view: HoerweltArcView, ink: Int) { view.ink = ink; view.invalidate() }
}

class HoerweltArcView(context: ThemedReactContext) : View(context) {
    internal var fraction = 0f
    internal var ink = 0
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.BUTT
        strokeWidth = 5f * resources.displayMetrics.density
    }
    private val circle = RectF()

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        val radius = (minOf(w, h) - paint.strokeWidth).coerceAtLeast(0f) / 2f
        circle.set(w / 2f - radius, h / 2f - radius, w / 2f + radius, h / 2f + radius)
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        paint.color = ink
        drawBudgetArc(fraction) { start, sweep -> canvas.drawArc(circle, start, sweep, false, paint) }
    }
}
