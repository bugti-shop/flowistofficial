package nota.npd.com;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import java.io.File;
import java.io.FileOutputStream;

/** Private, bounded alarm artwork, available even when the WebView is closed. */
final class FlowistAlarmImage {
    private static File file(Context context, String key) {
        File directory = new File(context.getFilesDir(), "alarm-images");
        directory.mkdirs();
        return new File(directory, android.net.Uri.encode(key) + ".jpg");
    }
    static void save(Context context, String key, String source) {
        if (key == null) return;
        File target = file(context, key);
        if (source == null || source.isEmpty()) { target.delete(); return; }
        try {
            if (!source.startsWith("data:image/")) return;
            int comma = source.indexOf(',');
            if (comma < 0) return;
            byte[] bytes = android.util.Base64.decode(source.substring(comma + 1), android.util.Base64.DEFAULT);
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inSampleSize = 1;
            while (Math.max(bounds.outWidth, bounds.outHeight) / options.inSampleSize > 1600) options.inSampleSize *= 2;
            Bitmap bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
            if (bitmap == null) return;
            try (FileOutputStream output = new FileOutputStream(target)) { bitmap.compress(Bitmap.CompressFormat.JPEG, 95, output); }
            bitmap.recycle();
        } catch (Exception ignored) { target.delete(); }
    }
    static Bitmap load(Context context, String key) {
        if (key == null) return null;
        File source = file(context, key);
        if (!source.exists() && key.endsWith("-snooze")) source = file(context, key.substring(0, key.length() - 7));
        return BitmapFactory.decodeFile(source.getAbsolutePath());
    }
}
