package com.compassconnections.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Log;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.annotation.RequiresApi;
import androidx.core.content.ContextCompat;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.splashscreen.SplashScreenViewProvider;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginHandle;
import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.UpdateAvailability;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

import ee.forgr.capacitor.social.login.GoogleProvider;
import ee.forgr.capacitor.social.login.ModifiedMainActivityForSocialLoginPlugin;
import ee.forgr.capacitor.social.login.SocialLoginPlugin;

/**
 * Deliberately thin. Three things that used to live here are now handled on the JS side, where they
 * also work on iOS and — unlike native code running inside {@code onCreate} — can be sure the WebView
 * has actually loaded:
 *
 * <ul>
 *   <li><b>Deep links</b> — {@code App.getLaunchUrl()} / the {@code appUrlOpen} listener in
 *       {@code web/pages/_app.tsx}. Capacitor stashes the launch intent's Uri itself.</li>
 *   <li><b>Notification taps</b> — {@code pushNotificationActionPerformed} in
 *       {@code web/lib/service/native-push.ts}. Capacitor retains the event until a listener
 *       consumes it, so a cold-start tap is not lost.</li>
 *   <li><b>POST_NOTIFICATIONS</b> — {@code PushNotifications.requestPermissions()}, which asks at
 *       login rather than at first launch.</li>
 * </ul>
 *
 * What is left is what Capacitor has no plugin for: the Downloads-folder writer, the in-app
 * update prompt and the launch screen's handover to the web page (see {@link #holdLaunchScreen}).
 */
public class MainActivity extends BridgeActivity implements ModifiedMainActivityForSocialLoginPlugin {

    public class WebAppInterface {
        private final Context context;

        public WebAppInterface(Context context) {
            this.context = context;
        }

        /**
         * Whether this build draws message notifications itself ({@link CompassMessagingService}).
         * {@code web/lib/service/native-push.ts} sends it with the push token, and the server then
         * sends message pushes to this device as data-only FCM messages. Asked of the native side
         * rather than assumed by the web bundle, since a dev build can load a newer web bundle than
         * its native code. See docs/push-notifications.md.
         */
        @JavascriptInterface
        public boolean rendersMessageNotifications() {
            return true;
        }

        /**
         * Removes the conversation shortcuts and cached sender photos of message notifications, at
         * sign-out ({@code web/lib/service/message-notifications.ts}). See
         * {@link MessageNotifications#clearConversations}.
         */
        @JavascriptInterface
        public void clearConversations() {
            MessageNotifications.clearConversations(context);
        }

        /**
         * The package name of the app that installed Compass: {@code com.android.vending} for Play,
         * something else for an APK installed from GitHub, IzzyOnDroid or Obtainium, and an empty
         * string when Android recorded none (an {@code adb install}) or could not say. The update
         * buttons ({@code web/hooks/use-app-update.ts}) send everything but Play to the APK download
         * rather than to a Play listing the member chose not to use. Builds without this method,
         * and an empty answer, keep sending Android to Play. See docs/apk-distribution.md.
         */
        // getInstallerPackageName is deprecated from API 30, which is why it is used only below it.
        @SuppressWarnings("deprecation")
        @JavascriptInterface
        public String installerPackage() {
            try {
                String installer;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    installer = context.getPackageManager()
                            .getInstallSourceInfo(context.getPackageName())
                            .getInstallingPackageName();
                } else {
                    installer = context.getPackageManager()
                            .getInstallerPackageName(context.getPackageName());
                }
                return installer == null ? "" : installer;
            } catch (Exception e) {
                Log.w("CompassApp", "Could not read the installer package", e);
                return "";
            }
        }

        /**
         * By how many dp the centre of the screen, where the launch screen draws the mark, is below
         * the centre of the WebView. The web page's opening screen moves its mark by that much
         * ({@code web/lib/native-splash.ts}). Zero where the WebView covers the whole screen.
         */
        @JavascriptInterface
        public float splashOffsetY() {
            return splashOffsetYDp;
        }

        /** The web page has drawn its copy of the launch screen: the system's one can go. */
        @JavascriptInterface
        public void splashPainted() {
            runOnUiThread(MainActivity.this::releaseLaunchScreen);
        }

        /** The web page's opening screen has opened and gone: back to the page's own colour. */
        @JavascriptInterface
        public void splashOpened() {
            runOnUiThread(MainActivity.this::endLaunchBackground);
        }

        @JavascriptInterface
        public void downloadFile(String filename, String content) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    // Android 10+ (API 29+) - Use MediaStore
                    downloadFileModern(filename, content);
                } else {
                    // Android 9 and below - Use legacy method
                    downloadFileLegacy(filename, content);
                }

                // Show success message
                runOnUiThread(() ->
                        Toast.makeText(MainActivity.this, "File downloaded: " + filename, Toast.LENGTH_SHORT).show()
                );

            } catch (IOException e) {
                Log.e("CompassApp", "Failed to download file", e);
                runOnUiThread(() ->
                        Toast.makeText(MainActivity.this, "Download failed: " + e.getMessage(), Toast.LENGTH_SHORT).show()
                );
            }
        }

        // For Android 10+ (Scoped Storage)
        @RequiresApi(api = Build.VERSION_CODES.Q)
        private void downloadFileModern(String filename, String content) throws IOException {
            ContentResolver resolver = getContentResolver();
            ContentValues contentValues = new ContentValues();
            contentValues.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
            contentValues.put(MediaStore.MediaColumns.MIME_TYPE, getMimeType(filename));
            contentValues.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);

            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, contentValues);
            if (uri != null) {
                try (OutputStream outputStream = resolver.openOutputStream(uri)) {
                    if (outputStream != null) {
                        outputStream.write(content.getBytes(StandardCharsets.UTF_8));
                    }
                }
            }
        }

        // For Android 9 and below
        private void downloadFileLegacy(String filename, String content) throws IOException {
            File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!downloadsDir.exists()) {
                downloadsDir.mkdirs();
            }

            File file = getUniqueFile(downloadsDir, filename);
            try (FileOutputStream fos = new FileOutputStream(file)) {
                fos.write(content.getBytes(StandardCharsets.UTF_8));
            }

            MediaScannerConnection.scanFile(context, new String[]{file.getAbsolutePath()}, null, null);
        }

        private File getUniqueFile(File directory, String filename) {
            File file = new File(directory, filename);
            if (!file.exists()) {
                return file;
            }

            // Add number suffix if file exists
            String name = filename.substring(0, filename.lastIndexOf("."));
            String extension = filename.substring(filename.lastIndexOf("."));

            int counter = 1;
            while (file.exists()) {
                file = new File(directory, name + "(" + counter + ")" + extension);
                counter++;
            }
            return file;
        }

        // Helper method to determine MIME type
        private String getMimeType(String filename) {
            String extension = filename.substring(filename.lastIndexOf(".") + 1).toLowerCase();
            return switch (extension) {
                case "txt" -> "text/plain";
                case "pdf" -> "application/pdf";
                case "json" -> "application/json";
                case "csv" -> "text/csv";
                case "html" -> "text/html";
                case "jpg", "jpeg" -> "image/jpeg";
                case "png" -> "image/png";
                default -> "application/octet-stream";
            };
        }

    }


    @Override
    public void onCreate(Bundle savedInstanceState) {
        Log.i("CompassApp", "onCreate called");
        // Before super.onCreate: it reads the launch theme and then sets the app's own.
        SplashScreen splashScreen = SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);

        WebView webView = this.bridge.getWebView();

        // A WebView is white until its page first paints, which in dark mode was a white flash
        // between the splash screen and the app. Follows the system's theme, as the splash does.
        // Since the launch screen is navy with the mark, that colour comes only once the web page's
        // opening screen has gone (endLaunchBackground). Until then the WebView is transparent over
        // a window that shows the launch screen.
        // webView.setBackgroundColor(ContextCompat.getColor(this, R.color.page_background));
        holdLaunchScreen(splashScreen, webView);

       if (BuildConfig.ENABLE_WEBVIEW_DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true);
       }
        // Set a recognizable User-Agent (always reliable)
        WebSettings settings = webView.getSettings();
        settings.setUserAgentString(settings.getUserAgentString() + " CompassAppWebView");

        webView.addJavascriptInterface(new WebAppInterface(this), "AndroidBridge");

        // Initialize the Bridge with Push Notifications plugin
//       this.init(savedInstanceState, new ArrayList<Class<? extends Plugin>>() {{
//           add(com.getcapacitor.plugin.PushNotifications.class);
//       }});

        appUpdateManager = AppUpdateManagerFactory.create(this);
        checkForUpdates();
    }

    // The launch screen is kept at most this long for the web page to draw its own copy.
    private static final long LAUNCH_PAINT_LIMIT_MS = 3000;
    // And the window stays in the launch screen's picture at most this long. The web page opens its
    // screen 8 s after it started at the latest (MAX_SPLASH_MS in web/lib/native-splash.ts), and
    // the opening lasts up to two seconds.
    private static final long LAUNCH_BACKGROUND_LIMIT_MS = 12000;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private volatile boolean launchScreenReleased = false;
    private boolean launchBackgroundUp = false;
    // Read by the web page from its own thread (WebAppInterface.splashOffsetY).
    private volatile float splashOffsetYDp = 0;

    /**
     * The handover from the launch screen to the web page, with nothing seen to change.
     *
     * <p>The launch screen (navy, the mark at the centre: {@code AppTheme.NoActionBarLaunch}) is
     * what Android shows while the app starts. By itself it leaves at the app's first frame, which
     * was an empty WebView, then the page's loading mark. The page now opens with a copy of the
     * launch screen ({@code web/lib/native-splash.ts}), so:
     *
     * <ul>
     *   <li>the launch screen stays until the page says its copy is drawn
     *       ({@code AndroidBridge.splashPainted()}), or {@link #LAUNCH_PAINT_LIMIT_MS};</li>
     *   <li>it leaves at once, with no animation of its own: what is under it is the same picture;
     *       </li>
     *   <li>the window's background is that picture too and the WebView is transparent, so whatever
     *       frame falls between the two is still navy with the mark. Both go back to the page's
     *       colour when the page says its screen has opened ({@code splashOpened()}), or after
     *       {@link #LAUNCH_BACKGROUND_LIMIT_MS}: a page that never says so cannot leave the launch
     *       screen behind every later page load.</li>
     * </ul>
     */
    private void holdLaunchScreen(SplashScreen splashScreen, WebView webView) {
        splashScreen.setKeepOnScreenCondition(() -> !launchScreenReleased);
        splashScreen.setOnExitAnimationListener(SplashScreenViewProvider::remove);

        getWindow().setBackgroundDrawableResource(R.drawable.splash_window);
        webView.setBackgroundColor(Color.TRANSPARENT);
        launchBackgroundUp = true;

        settleStatusBarLayout();

        // Where the WebView is not the whole window, its centre is not where the mark is.
        webView.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> updateSplashOffset(v));

        mainHandler.postDelayed(this::releaseLaunchScreen, LAUNCH_PAINT_LIMIT_MS);
        mainHandler.postDelayed(this::endLaunchBackground, LAUNCH_BACKGROUND_LIMIT_MS);
    }

    /**
     * Puts the window in the layout the web page asks for at its start, before anything is drawn.
     *
     * <p>{@code web/pages/_app.tsx} calls {@code StatusBar.setOverlaysWebView({overlay: false})} as
     * soon as its script runs: the WebView below the status bar, not under it. That used to happen
     * behind the page's loading mark. It now happens behind the page's copy of the launch screen,
     * where a WebView that moves makes the mark jump (seen once in four starts on Android 16: the
     * mark 20dp lower under a black band for a moment). Done here, the page's call changes nothing.
     * These are the same flags as the plugin's, and the launch screen's navy for the status bar.
     */
    @SuppressWarnings("deprecation")
    private void settleStatusBarLayout() {
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(decor.getSystemUiVisibility()
                & ~View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                & ~View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        getWindow().setStatusBarColor(ContextCompat.getColor(this, R.color.splash_background));
    }

    private void updateSplashOffset(View webView) {
        View decor = getWindow().getDecorView();
        if (decor.getHeight() == 0 || webView.getHeight() == 0) return;
        int[] webViewAt = new int[2];
        int[] decorAt = new int[2];
        webView.getLocationInWindow(webViewAt);
        decor.getLocationInWindow(decorAt);
        float screenCentre = decorAt[1] + decor.getHeight() / 2f;
        float webViewCentre = webViewAt[1] + webView.getHeight() / 2f;
        splashOffsetYDp = (screenCentre - webViewCentre) / getResources().getDisplayMetrics().density;
    }

    private void releaseLaunchScreen() {
        if (launchScreenReleased) return;
        launchScreenReleased = true;
        Log.i("CompassApp", "launch screen released");
        // The condition is read before a frame is drawn, so ask for one.
        getWindow().getDecorView().invalidate();
    }

    private void endLaunchBackground() {
        releaseLaunchScreen();
        if (!launchBackgroundUp) return;
        launchBackgroundUp = false;
        Log.i("CompassApp", "launch background ended");
        int page = ContextCompat.getColor(this, R.color.page_background);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().setBackgroundColor(page);
        }
        getWindow().setBackgroundDrawable(new ColorDrawable(page));
    }

    @Override
    public void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    @Override
    public void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode >= GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MIN && requestCode < GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MAX) {
            PluginHandle pluginHandle = getBridge().getPlugin("SocialLogin");
            if (pluginHandle == null) {
                Log.i("CompassApp", "SocialLogin login handle is null");
                return;
            }
            Plugin plugin = pluginHandle.getInstance();
            if (!(plugin instanceof SocialLoginPlugin)) {
                Log.i("CompassApp", "SocialLogin plugin instance is not SocialLoginPlugin");
                return;
            }
            Log.i("CompassApp", "handleGoogleLoginIntent");
            ((SocialLoginPlugin) plugin).handleGoogleLoginIntent(requestCode, data);
        }
    }

    // This function will never be called, leave it empty
    @Override
    public void IHaveModifiedTheMainActivityForTheUseWithSocialLoginPlugin() {
    }

    private static final int UPDATE_REQUEST_CODE = 500;
    private AppUpdateManager appUpdateManager;
    private static final String TAG = "MainActivity";

    private void checkForUpdates() {
        appUpdateManager.getAppUpdateInfo()
                .addOnSuccessListener(appUpdateInfo -> {
                    if (appUpdateInfo.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE) {
                        if (appUpdateInfo.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) {
                            startImmediateUpdate(appUpdateInfo);
                        } else if (appUpdateInfo.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)) {
                            startFlexibleUpdate(appUpdateInfo);
                        }
                    }
                })
                .addOnFailureListener(exception -> {
                    // Handle error - log it
                    Log.e(TAG, "Failed to check For Updates", exception);
                });
    }

    private void startImmediateUpdate(AppUpdateInfo appUpdateInfo) {
        AppUpdateOptions options = AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build();

        appUpdateManager.startUpdateFlow(appUpdateInfo, this, options)
                .addOnSuccessListener(result -> {
                    Log.i(TAG, "Immediate update started successfully");
                })
                .addOnFailureListener(exception -> {
                    Log.e(TAG, "Failed to start immediate update", exception);
                });
    }

    private void startFlexibleUpdate(AppUpdateInfo appUpdateInfo) {
        AppUpdateOptions options = AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build();

        appUpdateManager.startUpdateFlow(appUpdateInfo, this, options)
                .addOnSuccessListener(result -> {
                    Log.i(TAG, "Flexible update started successfully");
                })
                .addOnFailureListener(exception -> {
                    Log.e(TAG, "Failed to start flexible update", exception);
                });
    }


    @Override
    public void onResume() {
        super.onResume();

        // Check if an immediate update was interrupted
        appUpdateManager.getAppUpdateInfo().addOnSuccessListener(appUpdateInfo -> {
            if (appUpdateInfo.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) {
                startImmediateUpdate(appUpdateInfo);
            }
        });
    }
}

