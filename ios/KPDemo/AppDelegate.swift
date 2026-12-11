import KazoePlus
import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // 1. 在 didFinishLaunching 里尽早初始化
        let config = KPConfig(appId: DemoConfig.appId, clientKey: DemoConfig.clientKey, serverUrl: DemoConfig.serverUrl)
        config.debug = DemoConfig.debug          // 调试模式：每条立即发送、服务端当场校验，数据不入库
        config.enableLog = DemoConfig.enableLog  // Xcode 控制台里看 [KazoePlus] 日志
        config.requireConsent = false            // 需要先征求同意时改成 true，同意后调用 optInTracking()
        config.distinctId = DemoConfig.gameDeviceId  // 做法 A：游戏自己内部的设备 ID；nil 时用 SDK 生成的（做法 B）
        KazoePlus.initialize(config: config)

        // 2. 归因渠道（必须接入，docs/ios-sdk.md §7）：在这里初始化你们的归因 SDK（AppsFlyer、Adjust、Singular 等），
        //    在它的归因回调里调 AppDelegate.onAttributionResult，设公共属性 media_source / campaign。
        //    demo 没接归因 SDK，用界面上「模拟归因回调」的两个按钮代替回调。

        // 3. 做法 B：把 SDK 的设备 ID 发给游戏服务器（这里只打印出来，实际放进你们的登录请求里）
        print("设备 ID（发给游戏服务器，服务器上报时 #distinct_id 用它）：\(KazoePlus.distinctId())")

        window = UIWindow(frame: UIScreen.main.bounds)
        window?.rootViewController = UINavigationController(rootViewController: ViewController())
        window?.makeKeyAndVisible()
        return true
    }

    /// 归因 SDK 的回调里调一次（docs/ios-sdk.md §7）。参数从你们的归因 SDK 回调里取。
    /// 返回写入的属性，拿不到归因或不是第一次时返回 nil（demo 用来显示）。
    @discardableResult
    static func onAttributionResult(mediaSource: String?, campaign: String?, isFirstLaunch: Bool) -> [String: Any]? {
        guard isFirstLaunch else { return nil }                               // 只写第一次
        guard let source = mediaSource, !source.isEmpty else { return nil }   // 拿不到归因：什么都不做
        // 不要传 ""、"unknown" 这类占位值：后台会把它当成真实渠道记下来，而且取首次值，之后改不回来
        var props: [String: Any] = ["media_source": source.lowercased()]      // 必填，转小写；自然量传 "organic"
        if let campaign = campaign, !campaign.isEmpty { props["campaign"] = campaign.lowercased() }
        KazoePlus.setSuperProperties(props)                // 之后每条事件都带归因渠道，下次启动还在
        KazoePlus.track("attribution", properties: props)  // 记一条 attribution，自然量也记
        return props
    }
}
