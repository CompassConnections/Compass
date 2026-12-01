package com.compassconnections.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Shader;
import android.util.Log;

import androidx.annotation.Nullable;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/**
 * The sender's photo on a message notification, the way messaging apps show it.
 *
 * <p>The server sends the photo's URL with the push ({@code data.avatar}, see {@code buildPushMessage}
 * in {@code backend/shared/src/mobile.ts}). Photos are uploaded at up to 1920 px, so each is decoded
 * down to {@link #SIZE_PX}, cropped square and kept in the cache directory by URL: a conversation costs
 * one download, not one per message. A photo that changes gets a new URL, so the cache never goes stale;
 * files unused for {@link #MAX_AGE_MS} are deleted.
 *
 * <p>Best-effort throughout: on a slow network, a missing photo or any error it returns null, and the
 * notification is posted without a photo rather than late.
 */
final class Avatars {

    static final int SIZE_PX = 256;

    private static final String TAG = "CompassApp";
    private static final String DIR = "notification-avatars";
    /** The service has about 10 s to handle a push; the message must not wait on the photo longer. */
    private static final int TIMEOUT_MS = 3000;
    private static final int MAX_BYTES = 10 * 1024 * 1024;
    private static final long MAX_AGE_MS = 30L * 24 * 60 * 60 * 1000;

    private Avatars() {}

    /** The photo at {@code url} as a {@link #SIZE_PX} square, from the cache or the network. */
    @Nullable
    static Bitmap load(Context context, @Nullable String url) {
        if (url == null || !url.startsWith("https://")) return null;
        try {
            File dir = new File(context.getCacheDir(), DIR);
            File file = new File(dir, sha256(url) + ".png");
            if (file.exists()) {
                Bitmap cached = BitmapFactory.decodeFile(file.getPath());
                if (cached != null) {
                    //noinspection ResultOfMethodCallIgnored
                    file.setLastModified(System.currentTimeMillis());
                    return cached;
                }
            }
            byte[] bytes = download(url);
            if (bytes == null) return null;
            Bitmap square = decodeSquare(bytes);
            if (square == null) return null;
            save(dir, file, square);
            return square;
        } catch (IOException | RuntimeException | OutOfMemoryError e) {
            Log.w(TAG, "Could not load the sender's photo", e);
            return null;
        }
    }

    /**
     * The photo laid out as the foreground of an adaptive icon, for the notification's sender and the
     * conversation's shortcut. Android shows only the middle two thirds of an adaptive icon, in the
     * shape the phone uses for icons (a circle, or Samsung's rounded square, as WhatsApp's photos
     * show), so the photo goes there whole. The edges, hidden by most shapes, are the photo again
     * stretched, so a shape reaching a little further shows no gap.
     */
    static Bitmap adaptive(Bitmap square) {
        int size = square.getWidth() * 3 / 2;
        int inset = (size - square.getWidth()) / 2;
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG);
        canvas.drawBitmap(square, null, new Rect(0, 0, size, size), paint);
        canvas.drawBitmap(square, inset, inset, paint);
        return out;
    }

    /** The photo cut to a circle, for the large icon of Android 10 and below. */
    static Bitmap circle(Bitmap square) {
        int size = square.getWidth();
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        paint.setShader(new BitmapShader(square, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        canvas.drawCircle(size / 2f, size / 2f, size / 2f, paint);
        return out;
    }

    /** Deletes every cached photo, at sign-out. */
    static void clear(Context context) {
        File[] files = new File(context.getCacheDir(), DIR).listFiles();
        if (files == null) return;
        for (File f : files) {
            //noinspection ResultOfMethodCallIgnored
            f.delete();
        }
    }

    @Nullable
    private static byte[] download(String url) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(TIMEOUT_MS);
        connection.setReadTimeout(TIMEOUT_MS);
        try {
            if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) return null;
            try (InputStream in = connection.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buffer = new byte[16 * 1024];
                int total = 0;
                int n;
                while ((n = in.read(buffer)) != -1) {
                    total += n;
                    if (total > MAX_BYTES) return null;
                    out.write(buffer, 0, n);
                }
                return out.toByteArray();
            }
        } finally {
            connection.disconnect();
        }
    }

    /** Decodes at the smallest power-of-two scale still at least {@link #SIZE_PX}, then crops the middle square. */
    @Nullable
    private static Bitmap decodeSquare(byte[] bytes) {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
        int shortSide = Math.min(bounds.outWidth, bounds.outHeight);
        if (shortSide <= 0) return null;

        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inSampleSize = 1;
        while (shortSide / (options.inSampleSize * 2) >= SIZE_PX) options.inSampleSize *= 2;
        Bitmap decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        if (decoded == null) return null;

        int side = Math.min(decoded.getWidth(), decoded.getHeight());
        int left = (decoded.getWidth() - side) / 2;
        int top = (decoded.getHeight() - side) / 2;
        Bitmap out = Bitmap.createBitmap(SIZE_PX, SIZE_PX, Bitmap.Config.ARGB_8888);
        new Canvas(out).drawBitmap(
                decoded,
                new Rect(left, top, left + side, top + side),
                new Rect(0, 0, SIZE_PX, SIZE_PX),
                new Paint(Paint.FILTER_BITMAP_FLAG));
        decoded.recycle();
        return out;
    }

    private static void save(File dir, File file, Bitmap bitmap) throws IOException {
        if (!dir.isDirectory() && !dir.mkdirs()) return;
        try (OutputStream out = new FileOutputStream(file)) {
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out);
        }
        File[] files = dir.listFiles();
        if (files == null) return;
        long cutoff = System.currentTimeMillis() - MAX_AGE_MS;
        for (File f : files) {
            if (f.lastModified() < cutoff) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
            }
        }
    }

    private static String sha256(String text) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : hash) hex.append(String.format("%02x", b));
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            return Integer.toHexString(text.hashCode());
        }
    }
}
