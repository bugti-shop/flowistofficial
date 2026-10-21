import UIKit
import Capacitor
import GoogleSignIn
import SendIntent
import UserNotifications

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        guard let controller = (window ?? self.window)?.rootViewController as? CAPBridgeViewController else { return .allButUpsideDown }
        return controller.supportedInterfaceOrientations
    }
    private let shareStore = ShareStore.store
    private let appGroupId = "group.com.flowist.app.shareextension"

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Capacitor's LocalNotifications plugin installs its own
        // UNUserNotificationCenter delegate, so reminders show normally.
        // Register the task-alarm category at launch so Stop/Complete
        // actions exist even before the alarm plugin schedules one.
        let stopAction = UNNotificationAction(identifier: "FLOWIST_ALARM_STOP", title: "Stop", options: [.destructive])
        let completeAction = UNNotificationAction(identifier: "FLOWIST_ALARM_COMPLETE", title: "Complete Task", options: [])
        UNUserNotificationCenter.current().setNotificationCategories([
            UNNotificationCategory(identifier: "FLOWIST_TASK_ALARM", actions: [stopAction, completeAction], intentIdentifiers: [], options: [])
        ])
        return true
    }

    func application(_ app: UIApplication, open url: URL,
                     options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        if GIDSignIn.sharedInstance.handle(url) {
            return true
        }

        if url.scheme == "flowist", url.host == "share" {
            consumePendingShareItems()
            return true
        }

        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    private func consumePendingShareItems() {
        guard let defaults = UserDefaults(suiteName: appGroupId) else { return }
        guard let items = defaults.array(forKey: "sharedItems") as? [[String: String]], !items.isEmpty else { return }

        shareStore.shareItems.removeAll()
        for item in items {
            var shareItem = JSObject()
            shareItem["title"] = item["title"] ?? ""
            shareItem["description"] = item["description"] ?? ""
            shareItem["type"] = item["type"] ?? ""
            shareItem["url"] = item["url"] ?? ""
            shareStore.shareItems.append(shareItem)
        }

        // Clear the App Group payload as soon as it has been moved into the
        // in-memory send-intent store. Otherwise iOS can replay the last clip
        // whenever the app opens again, creating repeated article copies.
        defaults.removeObject(forKey: "sharedItems")
        defaults.synchronize()

        shareStore.processed = false
        NotificationCenter.default.post(name: Notification.Name("triggerSendIntent"), object: nil)
    }

    func application(_ application: UIApplication,
                     continue userActivity: NSUserActivity,
                     restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        return ApplicationDelegateProxy.shared.application(application,
            continue: userActivity, restorationHandler: restorationHandler)
    }
}
