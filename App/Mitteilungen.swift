import UIKit
import UserNotifications

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    // Mitteilungen auch zeigen, wenn die App gerade offen ist.
    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .sound])
    }
}

enum Mitteilungen {
    private static let ablaufID = "ablauf"

    static func erlaubnisHolen() async -> Bool {
        let erlaubt = try? await UNUserNotificationCenter.current()
            .requestAuthorization(options: [.alert, .sound])
        return erlaubt ?? false
    }

    static func testen() async -> Bool {
        guard await erlaubnisHolen() else { return false }
        let inhalt = UNMutableNotificationContent()
        inhalt.title = "Test-App"
        inhalt.body = "Mitteilungen funktionieren."
        inhalt.sound = .default
        let ausloeser = UNTimeIntervalNotificationTrigger(timeInterval: 5, repeats: false)
        return await planen(id: "test", inhalt: inhalt, ausloeser: ausloeser)
    }

    /// Erinnert einen Tag vor dem Ablauf, frühestens in einer Minute.
    static func ablaufPlanen(_ ablauf: Date) async -> Bool {
        guard ablauf > Date(), await erlaubnisHolen() else { return false }
        let inhalt = UNMutableNotificationContent()
        inhalt.title = "Apps erneuern"
        inhalt.body = "Deine Sideload-Apps laufen bald ab. In SideInstaller auf „Refresh all“ tippen."
        inhalt.sound = .default
        let abstand = max(60, ablauf.addingTimeInterval(-86_400).timeIntervalSinceNow)
        let ausloeser = UNTimeIntervalNotificationTrigger(timeInterval: abstand, repeats: false)
        return await planen(id: ablaufID, inhalt: inhalt, ausloeser: ausloeser)
    }

    static func ablaufLoeschen() {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [ablaufID])
    }

    private static func planen(
        id: String,
        inhalt: UNNotificationContent,
        ausloeser: UNNotificationTrigger
    ) async -> Bool {
        let anfrage = UNNotificationRequest(identifier: id, content: inhalt, trigger: ausloeser)
        do {
            try await UNUserNotificationCenter.current().add(anfrage)
            return true
        } catch {
            return false
        }
    }
}
