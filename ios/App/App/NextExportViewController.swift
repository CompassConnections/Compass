import Capacitor
import Foundation
import WebKit

/// Resolves a URL path against the files Next.js's static export actually wrote.
///
/// Capacitor's stock `CapacitorRouter` maps **every** extension-less path to `index.html` — correct
/// for a single-page app, wrong for us. `scripts/build_web_view.sh` strips
/// `getStaticProps`/`getStaticPaths` so the export emits one file per route, including literal
/// bracketed files for the dynamic ones: `[username].html`, `blog/[slug].html`, `vote/[id].html`,
/// `alerts/[id].html`, `messages/[channelId].html`. Each reads its own route from `router.query` at
/// runtime.
///
/// Under the stock router a *hard* navigation to `/someone` or `/blog/a-post` was served
/// `index.html`, so the app silently showed the home page instead of the requested one. Client-side
/// `next/link` navigation was unaffected, which is why sidebar links worked and profile and blog
/// links did not — and why it looked like a crash rather than a routing bug.
///
/// Android never had this: `WebViewLocalServer` already resolves extension-less paths against
/// `.html` files itself.
struct NextExportRouter: Router {
    var basePath: String = ""

    func route(for path: String) -> String {
        // Real assets (.js, .css, .png, .json, …) pass straight through.
        guard URL(fileURLWithPath: path).pathExtension.isEmpty else {
            return basePath + path
        }

        let trimmed = path.hasSuffix("/") ? String(path.dropLast()) : path
        guard !trimmed.isEmpty else { return basePath + "/index.html" }

        // /about -> /about.html
        if fileExists(trimmed + ".html") {
            return basePath + trimmed + ".html"
        }
        // /foo -> /foo/index.html
        if fileExists(trimmed + "/index.html") {
            return basePath + trimmed + "/index.html"
        }
        // /someone -> /[username].html ; /blog/a-post -> /blog/[slug].html
        if let bracketed = bracketedSibling(of: trimmed) {
            return basePath + bracketed
        }

        // Genuinely unknown. index.html keeps the app usable rather than showing a blank WebView,
        // and matches what the stock router would have done.
        return basePath + "/index.html"
    }

    private func fileExists(_ relativePath: String) -> Bool {
        FileManager.default.fileExists(atPath: basePath + relativePath)
    }

    /// The dynamic-route template living beside the requested path, e.g. `blog/[slug].html` for
    /// `/blog/a-post`. Next guarantees at most one dynamic segment per directory level, so the first
    /// match is unambiguous; sorting only keeps the choice stable across runs.
    private func bracketedSibling(of path: String) -> String? {
        let directory = (path as NSString).deletingLastPathComponent
        let searchPath = basePath + (directory.isEmpty ? "" : directory)

        guard let entries = try? FileManager.default.contentsOfDirectory(atPath: searchPath) else {
            return nil
        }

        guard let match = entries
            .filter({ $0.hasPrefix("[") && $0.hasSuffix("].html") })
            .sorted()
            .first
        else { return nil }

        return (directory.isEmpty ? "" : directory) + "/" + match
    }
}

/// Installs `NextExportRouter`, and turns on the swipe from the screen's edge to go back. Referenced
/// from `Base.lproj/Main.storyboard`, which otherwise instantiates `CAPBridgeViewController` directly.
class NextExportViewController: CAPBridgeViewController {
    override func router() -> Router {
        return NextExportRouter()
    }

    /// A swipe from the left edge goes back, and from the right edge forward. WKWebView leaves both
    /// off unless asked, and Capacitor has no setting for them.
    ///
    /// From iOS 18 only. The system slides the page itself during the swipe, and the web pages that
    /// animate Back on their own (the inbox and a conversation, a profile closing into its card, the
    /// steps of signup and onboarding) leave theirs out when `popstate` says so
    /// (`hasUAVisualTransition`), which WebKit reports from iOS 18. Before that, the page slid twice.
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        if #available(iOS 18.0, *) {
            webView?.allowsBackForwardNavigationGestures = true
        }
        holdLaunchColour()
    }

    private var launchColourHeld = false

    /// Keeps the web view in the launch screen's navy until the web page's opening screen has gone.
    ///
    /// The launch screen (`LaunchScreen.storyboard`: navy, the mark at the centre) leaves at the
    /// app's first frame, and the page then opens with a copy of it (`web/lib/native-splash.ts`).
    /// Between the two the web view shows its own background, white or black by default: a flash
    /// between two navy screens. So it is navy until the page says its screen has opened (a message
    /// to the `nativeSplash` handler), or after 12 seconds for a page that never says so (the page
    /// opens 8 s after it started at the latest, `MAX_SPLASH_MS` in `web/lib/native-splash.ts`).
    /// Then it goes back to what Capacitor had set, which is what shows behind a page that is
    /// pulled past its end.
    private func holdLaunchColour() {
        guard let webView = webView else { return }
        let navy = UIColor(red: 0, green: 16.0 / 255.0, blue: 38.0 / 255.0, alpha: 1)
        let webColour = webView.backgroundColor
        let scrollColour = webView.scrollView.backgroundColor
        webView.backgroundColor = navy
        webView.scrollView.backgroundColor = navy
        launchColourHeld = true

        let restore: () -> Void = { [weak self, weak webView] in
            guard let self = self, self.launchColourHeld else { return }
            self.launchColourHeld = false
            webView?.backgroundColor = webColour
            webView?.scrollView.backgroundColor = scrollColour
        }
        webView.configuration.userContentController.add(
            LaunchScreenMessageHandler(onOpened: restore),
            name: "nativeSplash"
        )
        DispatchQueue.main.asyncAfter(deadline: .now() + 12, execute: restore)
    }
}

/// Receives the web page's "my opening screen has gone" (`tellNative` in `web/lib/native-splash.ts`).
private final class LaunchScreenMessageHandler: NSObject, WKScriptMessageHandler {
    private let onOpened: () -> Void

    init(onOpened: @escaping () -> Void) {
        self.onOpened = onOpened
    }

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage
    ) {
        onOpened()
    }
}
