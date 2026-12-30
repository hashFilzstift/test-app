import SwiftUI
import UIKit
import WebKit

@main
struct SchmalspurtalApp: App {
    var body: some Scene {
        WindowGroup {
            SpielAnsicht()
                .ignoresSafeArea()
                .persistentSystemOverlays(.hidden)
                .statusBarHidden()
        }
    }
}

struct SpielAnsicht: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> SpielController { SpielController() }
    func updateUIViewController(_ controller: SpielController, context: Context) {}
}

/// Zeigt das Spiel und bewahrt den Spielstand als Datei auf.
final class SpielController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private var web: WKWebView!
    private static let ordner = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    private let datei = SpielController.ordner.appendingPathComponent("sachsen.json")
    /// Stand des früheren Spielmodus. Er wird nur auf Vorhandensein geprüft, nie gelesen, geändert oder gelöscht.
    private let alterStand = SpielController.ordner.appendingPathComponent("spielstand.json")

    override func loadView() {
        let einstellungen = WKWebViewConfiguration()
        einstellungen.mediaTypesRequiringUserActionForPlayback = []
        einstellungen.userContentController.add(self, name: "spiel")
        web = WKWebView(frame: .zero, configuration: einstellungen)
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 0.725, green: 0.863, blue: 0.933, alpha: 1)
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        UIApplication.shared.isIdleTimerDisabled = true
        laden()
    }

    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .bottom }

    private func laden() {
        let inhalt = web.configuration.userContentController
        inhalt.removeAllUserScripts()
        if let stand = try? String(contentsOf: datei, encoding: .utf8),
           let sicher = try? JSONEncoder().encode(stand),
           let text = String(data: sicher, encoding: .utf8) {
            inhalt.addUserScript(WKUserScript(
                source: "window.GESPEICHERT = \(text);",
                injectionTime: .atDocumentStart,
                forMainFrameOnly: true
            ))
        }
        if FileManager.default.fileExists(atPath: alterStand.path) {
            inhalt.addUserScript(WKUserScript(source: "window.ALTER_STAND = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        guard let ordner = Bundle.main.url(forResource: "Web", withExtension: nil) else { return }
        web.loadFileURL(ordner.appendingPathComponent("index.html"), allowingReadAccessTo: ordner)
    }

    // iOS kann die Seite bei wenig Speicher beenden; dann geht es beim letzten Stand weiter.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { laden() }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let meldung = message.body as? [String: Any], let typ = meldung["typ"] as? String else { return }
        switch typ {
        case "sichern":
            if let daten = meldung["daten"] as? String {
                try? daten.write(to: datei, atomically: true, encoding: .utf8)
            }
        case "tippen":
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
        case "erfolg":
            UINotificationFeedbackGenerator().notificationOccurred(.success)
        default:
            break
        }
    }
}
