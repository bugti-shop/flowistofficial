package nota.npd.com;

import android.content.Context;
import android.graphics.*;

/** One normalized square renderer: artwork stays original, chrome follows accent. */
final class WidgetAddArtwork {
    static Bitmap render(Context context, String kind) {
        final int size = 512;
        int accent = WidgetBridgePlugin.accentColor(context);
        Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        Path clip = new Path();
        clip.addRoundRect(new RectF(0, 0, size, size), 58, 58, Path.Direction.CW);
        canvas.clipPath(clip);
        paint.setColor(accent);
        canvas.drawRect(0, 0, size, size, paint);
        paint.setColor(Color.WHITE); paint.setAlpha(22);
        Path curve = new Path();
        curve.moveTo(512, 12); curve.cubicTo(295, 100, 435, 350, 155, 512);
        curve.lineTo(512, 512); curve.close(); canvas.drawPath(curve, paint);
        paint.setAlpha(255);
        paint.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        paint.setTextSize(62);
        canvas.drawText("Add", 44, 110, paint);
        String noun = "add_notes".equals(kind) ? "Notes" : "add_habits".equals(kind) ? "Habits" : "Tasks";
        canvas.drawText(noun, 44, 178, paint);
        canvas.drawCircle(77, 435, 32, paint);
        paint.setColor(accent); paint.setStrokeWidth(6); paint.setStrokeCap(Paint.Cap.ROUND);
        canvas.drawLine(63, 435, 91, 435, paint);
        canvas.drawLine(77, 421, 77, 449, paint);
        int resource = "add_notes".equals(kind) ? R.drawable.widget_add_notes_art
                : "add_habits".equals(kind) ? R.drawable.widget_add_habits_art : R.drawable.widget_add_tasks_art;
        Bitmap art = BitmapFactory.decodeResource(context.getResources(), resource);
        if (art != null) {
            canvas.drawBitmap(art, null, new RectF(200, 230, 492, 490), paint);
            art.recycle();
        }
        return bitmap;
    }
}