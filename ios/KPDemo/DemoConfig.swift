import Foundation

/// 改成我们给你的三样东西。debug 打开时数据不入库（联调用），上线前改成 false。
enum DemoConfig {
    static let appId = "your_app_id"
    static let clientKey = "your_client_key"
    static let serverUrl = "https://collect.example.com"
    static let debug = true
    static let enableLog = true
    /// 设备 ID 要和游戏服务器用同一套（docs/ios-sdk.md §5）。
    /// 做法 A：游戏自己有设备 ID（游戏服务器也用它）→ 填上，初始化时传给 SDK；
    /// 做法 B：游戏没有 → 不填，用 SDK 生成的，读出来发给游戏服务器（KazoePlus.distinctId()）。
    static let gameDeviceId: String? = nil
}
