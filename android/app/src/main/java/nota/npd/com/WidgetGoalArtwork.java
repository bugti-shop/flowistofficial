package nota.npd.com;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;

/** Canvas dials keep RemoteViews launcher-compatible and use the supplied semantic colors. */
final class WidgetGoalArtwork {
    static String number(double value) {
        double magnitude = Math.abs(value);
        double divisor = magnitude >= 1000000 ? 1000000 : magnitude >= 1000 ? 1000 : 1;
        String suffix = divisor == 1000000 ? "M" : divisor == 1000 ? "k" : "";
        return java.math.BigDecimal.valueOf(value / divisor).setScale(1, java.math.RoundingMode.HALF_UP).stripTrailingZeros().toPlainString() + suffix;
    }
    static Bitmap dial(Context c, int dp, double current, double target, String unit, int color) {
        float density = c.getResources().getDisplayMetrics().density;
        int size = Math.round(dp * density);
        Bitmap image = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(image);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float stroke = 3 * density, inset = stroke / 2;
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(stroke);
        p.setColor(android.graphics.Color.argb(45, android.graphics.Color.red(color), android.graphics.Color.green(color), android.graphics.Color.blue(color)));
        canvas.drawCircle(size / 2f, size / 2f, (size - stroke) / 2f, p);
        p.setColor(color);
        canvas.drawArc(inset, inset, size - inset, size - inset, -90, (float)Math.min(1, current / Math.max(1, target)) * 360, false, p);
        p.setStyle(Paint.Style.FILL); p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        p.setTextSize((dp >= 60 ? 16 : 13) * density);
        fit(p, number(current) + "/" + number(target), size * .76f);
        float center = size / 2f;
        canvas.drawText(number(current) + "/" + number(target), center,
                center - (p.ascent() + p.descent()) / 2 - (unit.isEmpty() ? 0 : 7 * density), p);
        if (!unit.isEmpty()) {
            p.setTextSize(10 * density); fit(p, unit, size * .73f);
            canvas.drawText(unit, center, center + 14 * density, p);
        }
        return image;
    }
    private static void fit(Paint p, String text, float width) {
        float measured = p.measureText(text);
        if (measured > width) p.setTextSize(p.getTextSize() * width / measured);
    }
}