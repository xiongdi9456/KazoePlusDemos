import Foundation

/// 改成我们给你的三样东西。debug 打开时数据不入库（联调用），上线前改成 false。
enum DemoConfig {
    static let appId = "your_app_id"
    static let clientKey = "your_client_key"
    static let serverUrl = "https://collect.example.com"
    static let debug = true
    static let enableLog = true
}
