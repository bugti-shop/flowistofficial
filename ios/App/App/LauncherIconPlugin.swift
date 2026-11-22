import Foundation
import UIKit
import Capacitor
import UserNotifications

@objc(LauncherIconPlugin)
public class LauncherIconPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LauncherIconPlugin"
    public let jsName = "FlowistLauncherIcon"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setThemeIcon", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setBadge", returnType: CAPPluginReturnPromise)
    ]
    private var changing = false

    @objc func setBadge(_ call: CAPPluginCall) {
        let count = max(0, call.getInt("count") ?? 0)
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, error in
            if let error = error { call.reject("Badge permission failed", nil, error); return }
            guard granted else { call.resolve(); return }
            DispatchQueue.main.async { UIApplication.shared.applicationIconBadgeNumber = count; call.resolve() }
        }
    }

    @objc func setThemeIcon(_ call: CAPPluginCall) {
        guard let theme = call.getString("theme") else { call.reject("Unknown theme"); return }
        DispatchQueue.main.async {
            let app = UIApplication.shared
            guard app.applicationState == .active, app.supportsAlternateIcons else {
                call.reject("Home-screen icon changes require the app to be open"); return
            }
            let name: String? = theme == "crimson" ? nil : "Flowist_" + theme.replacingOccurrences(of: "-", with: "_")
            let icons = Bundle.main.infoDictionary?["CFBundleIcons"] as? [String: Any]
            let alternates = icons?["CFBundleAlternateIcons"] as? [String: Any] ?? [:]
            if let name = name, alternates[name] == nil { call.reject("Theme icon is not bundled"); return }
            guard app.alternateIconName != name else { call.resolve(); return }
            guard !self.changing else { call.reject("An icon change is already in progress"); return }
            self.changing = true
            // Apple's public API: never hide or bypass the system confirmation.
            app.setAlternateIconName(name) { error in
                DispatchQueue.main.async {
                    self.changing = false
                    if let error = error { call.reject("The phone could not change the icon", nil, error) }
                    else { call.resolve() }
                }
            }
        }
    }
}