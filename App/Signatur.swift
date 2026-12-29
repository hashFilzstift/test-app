import Foundation
import UIKit

/// Liest aus der eingebetteten Signatur, wann die App abläuft.
enum Signatur {
    static let ablauf: Date? = {
        guard
            let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
            let daten = try? Data(contentsOf: url),
            let anfang = daten.range(of: Data("<?xml".utf8)),
            let ende = daten.range(of: Data("</plist>".utf8), in: anfang.lowerBound..<daten.endIndex)
        else { return nil }

        let xml = daten.subdata(in: anfang.lowerBound..<ende.upperBound)
        let plist = try? PropertyListSerialization.propertyList(from: xml, format: nil)
        return (plist as? [String: Any])?["ExpirationDate"] as? Date
    }()
}

enum Geraet {
    /// Modellkennung, zum Beispiel "iPhone17,2".
    static var modell: String {
        var info = utsname()
        uname(&info)
        return withUnsafePointer(to: &info.machine) { zeiger in
            zeiger.withMemoryRebound(to: CChar.self, capacity: Int(_SYS_NAMELEN)) {
                String(cString: $0)
            }
        }
    }
}
