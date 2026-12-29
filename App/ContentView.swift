import SwiftUI
import UIKit

struct ContentView: View {
    @AppStorage("zaehler") private var zaehler = 0
    @AppStorage("erinnerung") private var erinnerung = false
    @State private var hinweis: String?

    var body: some View {
        NavigationStack {
            List {
                Section {
                    VStack(spacing: 12) {
                        Image(systemName: "checkmark.seal.fill")
                            .font(.system(size: 56))
                            .foregroundStyle(.green)
                        Text("Deine App läuft!")
                            .font(.title2.bold())
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                }

                Section("Gültigkeit") {
                    if let ablauf = Signatur.ablauf {
                        LabeledContent("Läuft ab") {
                            Text(ablauf, format: .dateTime.day().month().hour().minute())
                        }
                        LabeledContent("Noch") {
                            Text(ablauf, style: .relative)
                        }
                        Toggle("Einen Tag vorher erinnern", isOn: $erinnerung)
                    } else {
                        Text("Kein Ablaufdatum gefunden.")
                            .foregroundStyle(.secondary)
                    }
                }

                Section {
                    Button {
                        zaehler += 1
                        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                    } label: {
                        LabeledContent("Tippen", value: "\(zaehler)")
                    }
                    Button("Zurücksetzen", role: .destructive) { zaehler = 0 }
                        .disabled(zaehler == 0)
                } header: {
                    Text("Speichern und Vibration")
                } footer: {
                    Text("Die Zahl bleibt erhalten, wenn du die App schließt.")
                }

                Section("Mitteilungen") {
                    Button("Mitteilung in 5 Sekunden") {
                        Task {
                            let klappt = await Mitteilungen.testen()
                            hinweis = klappt
                                ? "Kommt in 5 Sekunden."
                                : "Nicht erlaubt. Schalte Mitteilungen in den iOS-Einstellungen ein."
                        }
                    }
                    if let hinweis {
                        Text(hinweis)
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                }

                Section("Gerät") {
                    LabeledContent("Modell", value: Geraet.modell)
                    LabeledContent("iOS", value: UIDevice.current.systemVersion)
                }
            }
            .navigationTitle("Test-App")
            .task { await erinnerungAnpassen() }
            .onChange(of: erinnerung) {
                Task { await erinnerungAnpassen() }
            }
        }
    }

    /// Läuft auch bei jedem Start, damit das Datum nach dem Erneuern stimmt.
    private func erinnerungAnpassen() async {
        guard erinnerung, let ablauf = Signatur.ablauf else {
            Mitteilungen.ablaufLoeschen()
            return
        }
        if await Mitteilungen.ablaufPlanen(ablauf) == false {
            erinnerung = false
            hinweis = "Erinnerung nicht möglich. Schalte Mitteilungen in den iOS-Einstellungen ein."
        }
    }
}
