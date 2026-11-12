import Foundation
import UIKit
import UserNotifications
import Capacitor
#if canImport(AlarmKit)
import AlarmKit
import SwiftUI
import ActivityKit
#endif

/// Hosts the Capacitor bridge and registers Flowist's local iOS plugins.
@objc(FlowistBridgeViewController)
class FlowistBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(FlowistAlarmKitPlugin())
        bridge?.registerPluginInstance(LauncherIconPlugin())
    }
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct FlowistAlarmMetadata: AlarmMetadata {}
#endif

/// iOS 26+ real alarms via Apple's AlarmKit (rings on the lock screen and
/// through Silent mode). On iOS 15-25 the same schedule/cancel calls fall back
/// to time-sensitive local notifications carrying Flowist's bundled alarm
/// sound, so task reminders still ring like an alarm on older iPhones.
@objc(FlowistAlarmKitPlugin)
public class FlowistAlarmKitPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FlowistAlarmKitPlugin"
    public let jsName = "FlowistAlarmKit"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isSupported", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAuthorization", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "schedule", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
    ]

    private let storeKey = "flowist.alarmkit.ids"
    private let alarmCategory = "FLOWIST_TASK_ALARM"
    private let alarmSound = "flowist_alarm.caf"
    private let actionStop = "FLOWIST_ALARM_STOP"
    private let actionComplete = "FLOWIST_ALARM_COMPLETE"

    private func idFor(_ key: String) -> UUID? {
        let map = UserDefaults.standard.dictionary(forKey: storeKey) as? [String: String] ?? [:]
        return map[key].flatMap(UUID.init(uuidString:))
    }

    private func setId(_ id: UUID?, for key: String) {
        var map = UserDefaults.standard.dictionary(forKey: storeKey) as? [String: String] ?? [:]
        map[key] = id?.uuidString
        UserDefaults.standard.set(map, forKey: storeKey)
    }

    /// Stable request identifier for the iOS 15-25 notification fallback.
    private func legacyId(_ key: String) -> String { "flowist-alarmkit-\(key)" }

    private func registerAlarmCategory() {
        let stop = UNNotificationAction(identifier: actionStop, title: "Stop", options: [.destructive])
        let complete = UNNotificationAction(identifier: actionComplete, title: "Complete Task", options: [])
        let category = UNNotificationCategory(
            identifier: alarmCategory,
            actions: [stop, complete],
            intentIdentifiers: [],
            options: []
        )
        UNUserNotificationCenter.current().setNotificationCategories([category])
    }

    @objc func isSupported(_ call: CAPPluginCall) {
        if #available(iOS 26.0, *) { call.resolve(["supported": true]) }
        else { call.resolve(["supported": false]) }
    }

    @objc func requestAuthorization(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            Task {
                do {
                    let state = try await AlarmManager.shared.requestAuthorization()
                    call.resolve(["authorized": state == .authorized])
                } catch { call.resolve(["authorized": false]) }
            }
            return
        }
        #endif
        // iOS 15-25: notifications with time-sensitive delivery.
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .timeSensitive]) { granted, _ in
            call.resolve(["authorized": granted])
        }
    }

    @objc func schedule(_ call: CAPPluginCall) {
        guard let key = call.getString("key"), let title = call.getString("title"),
              let when = call.getDouble("when") else { call.reject("key, title, when required"); return }
        let requestedSound = call.getString("sound") ?? "flowist_alarm"
        let soundName = requestedSound.range(of: "^priority_(high|medium|low)_[1-5]$", options: .regularExpression) != nil
            ? "\(requestedSound).caf" : alarmSound
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            Task {
                do {
                    let manager = AlarmManager.shared
                    if manager.authorizationState == .notDetermined {
                        _ = try await manager.requestAuthorization()
                    }
                    guard manager.authorizationState == .authorized else { call.resolve(["scheduled": false]); return }
                    if let old = self.idFor(key) { try? manager.cancel(id: old) }
                    let date = Date(timeIntervalSince1970: when / 1000)
                    guard date > Date() else { call.resolve(["scheduled": false]); return }
                    let alert = AlarmPresentation.Alert(
                        title: LocalizedStringResource(stringLiteral: title),
                        stopButton: AlarmButton(text: "Stop", textColor: .white, systemImageName: "stop.fill"),
                        secondaryButton: AlarmButton(text: "Open", textColor: .white, systemImageName: "arrow.up.forward.app"),
                        secondaryButtonBehavior: .custom
                    )
                    let attributes = AlarmAttributes<FlowistAlarmMetadata>(
                        presentation: AlarmPresentation(alert: alert),
                        tintColor: Color(red: 0.2, green: 0.45, blue: 0.95)
                    )
                    let id = UUID()
                    let config = AlarmManager.AlarmConfiguration<FlowistAlarmMetadata>(
                        schedule: .fixed(date),
                        attributes: attributes,
                        sound: .named(soundName)
                    )
                    _ = try await manager.schedule(id: id, configuration: config)
                    self.setId(id, for: key)
                    call.resolve(["scheduled": true])
                } catch {
                    call.resolve(["scheduled": false, "error": error.localizedDescription])
                }
            }
            return
        }
        #endif
        // iOS 15-25 fallback: time-sensitive notification with the bundled
        // alarm tone, mirroring the task reminder payload Capacitor
        // notifications carry so tap handling keeps working.
        let taskId = key.hasPrefix("task-") ? String(key.dropFirst(5)) : key
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = "Task Reminder"
        content.sound = UNNotificationSound(named: UNNotificationSoundName(soundName))
        if #available(iOS 15.0, *) { content.interruptionLevel = .timeSensitive }
        content.categoryIdentifier = alarmCategory
        let extras: [String: Any] = [
            "type": "task",
            "taskId": taskId,
            "isUrgent": "false",
            "nativeAlarm": "true",
            "priority": call.getString("priority") ?? "None",
            "scheduledAt": ISO8601DateFormatter().string(from: Date(timeIntervalSince1970: when / 1000)),
        ]
        content.userInfo = extras
        content.userInfo["extra"] = extras

        let interval = max(1, when / 1000 - Date().timeIntervalSince1970)
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
        let request = UNNotificationRequest(identifier: legacyId(key), content: content, trigger: trigger)

        registerAlarmCategory()
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [legacyId(key)])
        center.removeDeliveredNotifications(withIdentifiers: [legacyId(key)])
        center.add(request) { error in
            DispatchQueue.main.async {
                if let error = error {
                    call.resolve(["scheduled": false, "error": error.localizedDescription])
                } else {
                    call.resolve(["scheduled": true])
                }
            }
        }
    }

    @objc func cancel(_ call: CAPPluginCall) {
        guard let key = call.getString("key") else { call.resolve(); return }
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *), let id = idFor(key) {
            try? AlarmManager.shared.cancel(id: id)
        }
        #endif
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [legacyId(key)])
        center.removeDeliveredNotifications(withIdentifiers: [legacyId(key)])
        setId(nil, for: key)
        call.resolve()
    }
}
