# KazoePlus iOS Demo

原生 iOS 游戏接入 KazoePlus iOS SDK 的示例（Swift、UIKit）。接入说明见 [docs/ios-sdk.md](../docs/ios-sdk.md)。

## 支持的平台

| 项 | 说明 |
|---|---|
| 系统 | iOS 15 及以上，iPhone、iPad 都行 |
| 架构 | 真机 arm64；模拟器 arm64（Apple 芯片的 Mac）、x86_64（Intel 的 Mac） |
| 开发环境 | Xcode（工程用 Xcode 27 建，SDK 也是 Xcode 27 构建、验证的） |
| 实际验证过 | iPhone 模拟器运行；真机包能编过（真机运行要你们自己的签名） |

## 运行

1. 改 `KPDemo/DemoConfig.swift`：填上我们给你的 `appId`、`clientKey`、`serverUrl`。
2. 用 Xcode 打开 `KPDemo.xcodeproj`。真机运行要在 target 的 Signing & Capabilities 里选你们的 Team（模拟器不用）。
3. 运行，点按钮，在 Xcode 控制台里看到 `[KazoePlus] 调试：xxx → ok` 就说明数据格式没问题。

`DemoConfig` 里默认开着调试模式（数据不入库），正式接入时改成 `false`。

## 要看的地方

| 位置 | 说明 |
|---|---|
| `KazoePlus.xcframework` | SDK（发布包 `ios/` 下的同名文件） |
| target → General → Frameworks, Libraries, and Embedded Content | `KazoePlus.xcframework` 设成 Embed & Sign（为了把隐私清单带进 App 包） |
| `KPDemo/AppDelegate.swift` | 在 `didFinishLaunching` 里初始化、设公共属性 |
| `KPDemo/ViewController.swift` | 登录/切换角色/登出、几类典型事件、授权、flush |
