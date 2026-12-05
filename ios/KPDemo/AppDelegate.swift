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
        KazoePlus.initialize(config: config)

        // 2. 紧跟在 init 后面、第一次 track 之前设置公共属性：启动事件也会带上
        KazoePlus.setSuperProperties(["channel": "appstore"])

        window = UIWindow(frame: UIScreen.main.bounds)
        window?.rootViewController = UINavigationController(rootViewController: ViewController())
        window?.makeKeyAndVisible()
        return true
    }
}
