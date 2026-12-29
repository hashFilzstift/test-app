# Test-App

Kleine iPhone-App (SwiftUI, ab iOS 17). Sie zeigt, wann die Sideload-Signatur abläuft,
erinnert auf Wunsch einen Tag vorher und testet Speichern, Vibration und Mitteilungen.

GitHub Actions baut bei jedem Push auf `main` eine unsignierte IPA und legt sie unter
**Releases** ab. Die neueste liegt immer unter `releases/latest/download/TestApp.ipa`.
