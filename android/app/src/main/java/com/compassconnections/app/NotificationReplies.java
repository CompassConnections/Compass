package com.compassconnections.app;

import android.content.Context;
import android.net.Uri;
import android.util.Log;

import androidx.annotation.Nullable;

import com.getcapacitor.CapConfig;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * Sends a reply typed in a message notification to the API ({@code reply-from-notification}), with
 * the reply token the server put in the message's push. The native code has no sign-in of its own
 * (it lives in the WebView), and the token stands in for it. See docs/push-notifications.md,
 * "Replying from the notification".
 */
final class NotificationReplies {

    private static final String TAG = "CompassApp";

    /** The API the bundled web export talks to: it is always built for prod (build_web_view.sh). */
    static final String PROD_API = "https://api.compassmeet.com";
    /** The port of a local API, as in {@code LOCAL_BACKEND_DOMAIN} (common/src/envs/constants.ts). */
    private static final int LOCAL_API_PORT = 8088;

    static final String ENDPOINT = "reply-from-notification";

    /**
     * The whole request, connection and DNS included, must end in time for the receiver's
     * {@code goAsync} budget (about 10 s) with room to update the notification.
     */
    static final long DEADLINE_MS = 7000;

    /** What came of a reply. */
    enum Outcome {
        /** The API stored it. */
        SENT,
        /** The API answered with an error (refused token, closed conversation, block, ...). */
        REFUSED,
        /** No answer: offline, or out of time. It may or may not have reached the API. */
        UNCONFIRMED
    }

    private static final ExecutorService REQUESTS = Executors.newCachedThreadPool();

    private NotificationReplies() {}

    /**
     * The API this build talks to, decided as the web bundle decides it: a build that loads a dev
     * server ({@code server.url} in capacitor.config, set by {@code NEXT_PUBLIC_LOCAL_ANDROID} or
     * {@code NEXT_PUBLIC_WEBVIEW_DEV_PHONE} at sync time) runs the web app locally, which calls the
     * API on the same host at port 8088 over http; every other build carries the export built for
     * prod. Never taken from the push.
     */
    static String apiBase(Context context) {
        String server = null;
        try {
            server = CapConfig.loadDefault(context).getServerUrl();
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not read the Capacitor config", e);
        }
        if (server != null && !server.isEmpty()) {
            String host = Uri.parse(server).getHost();
            if (host != null) return "http://" + host + ":" + LOCAL_API_PORT;
        }
        return PROD_API;
    }

    /** Posts the reply, waiting at most {@link #DEADLINE_MS}. Call off the main thread. */
    static Outcome send(Context context, String token, String text) {
        String url = apiBase(context) + "/" + ENDPOINT;
        Future<Outcome> request = REQUESTS.submit(() -> post(url, token, text));
        try {
            return request.get(DEADLINE_MS, TimeUnit.MILLISECONDS);
        } catch (TimeoutException e) {
            Log.w(TAG, "Notification reply timed out");
            request.cancel(true);
            return Outcome.UNCONFIRMED;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            request.cancel(true);
            return Outcome.UNCONFIRMED;
        } catch (ExecutionException e) {
            Log.w(TAG, "Notification reply failed", e.getCause());
            return Outcome.UNCONFIRMED;
        }
    }

    private static Outcome post(String url, String token, String text) {
        HttpURLConnection connection = null;
        try {
            byte[] body = json(token, text).getBytes(StandardCharsets.UTF_8);
            connection = (HttpURLConnection) new URL(url).openConnection();
            connection.setRequestMethod("POST");
            connection.setConnectTimeout((int) DEADLINE_MS);
            connection.setReadTimeout((int) DEADLINE_MS);
            connection.setDoOutput(true);
            connection.setFixedLengthStreamingMode(body.length);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            connection.setRequestProperty("Accept", "application/json");
            try (OutputStream out = connection.getOutputStream()) {
                out.write(body);
            }
            int status = connection.getResponseCode();
            if (status >= 200 && status < 300) return Outcome.SENT;
            Log.w(TAG, "Notification reply refused: " + status + " " + errorMessage(connection));
            return Outcome.REFUSED;
        } catch (IOException | JSONException e) {
            Log.w(TAG, "Notification reply not delivered", e);
            return Outcome.UNCONFIRMED;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private static String json(String token, String text) throws JSONException {
        JSONObject json = new JSONObject();
        json.put("token", token);
        json.put("text", text);
        return json.toString();
    }

    /** The API's {@code message}, for the log only. */
    @Nullable
    private static String errorMessage(HttpURLConnection connection) {
        try (InputStream in = connection.getErrorStream()) {
            if (in == null) return null;
            byte[] buffer = new byte[2048];
            int n = in.read(buffer);
            if (n <= 0) return null;
            return new JSONObject(new String(buffer, 0, n, StandardCharsets.UTF_8)).optString("message");
        } catch (IOException | JSONException e) {
            return null;
        }
    }
}
