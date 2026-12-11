# KazoePlus iOS Demo

原生 iOS 游戏接入 KazoePlus iOS SDK 的示例（UIKit），有两个工程，内容一样，按你们游戏的语言看：

| 工程 | 语言 | 源码 | 配置文件 |
|---|---|---|---|
| `KPDemoObjC.xcodeproj` | Objective-C（`.h` / `.m`，`main.m` + `AppDelegate`，老工程的写法） | `KPDemoObjC/` | `KPDemoObjC/DemoConfig.h` |
| `KPDemo.xcodeproj` | Swift | `KPDemo/` | `KPDemo/DemoConfig.swift` |

两个工程共用同一个 `KazoePlus.xcframework`。接入说明见 [docs/ios-sdk.md](../docs/ios-sdk.md)，里面每段代码都同时给了 Objective-C 和 Swift 写法。

## 支持的平台

| 项 | 说明 |
|---|---|
| 系统 | iOS 15 及以上，iPhone、iPad 都行 |
| 架构 | 真机 arm64；模拟器 arm64（Apple 芯片的 Mac）、x86_64（Intel 的 Mac） |
| 开发环境 | Xcode（工程用 Xcode 27 建，SDK 也是 Xcode 27 构建、验证的） |
| 实际验证过 | 两个工程都在 iPhone 模拟器上运行过；真机包都能编过（真机运行要你们自己的签名） |

## 运行

1. 改配置文件（见上表）：填上我们给你的 `appId`、`clientKey`、`serverUrl`；游戏自己有设备 ID、游戏服务器也用它时，把它填进设备 ID 那一项（见下面「设备 ID」）。
2. 用 Xcode 打开 `KPDemoObjC.xcodeproj` 或 `KPDemo.xcodeproj`。真机运行要在 target 的 Signing & Capabilities 里选你们的 Team（模拟器不用）。
3. 运行，点按钮，在 Xcode 控制台里看到 `[KazoePlus] 调试：xxx → ok` 就说明数据格式没问题。

配置文件里默认开着调试模式（数据不入库），正式接入时改成 `NO` / `false`。

## 设备 ID

客户端和游戏服务器上报的设备 ID（`#distinct_id`）必须是同一套（docs/ios-sdk.md §5）：

- **做法 A**：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK：填进配置文件的设备 ID（`KP_DEMO_GAME_DEVICE_ID` / `gameDeviceId`），demo 初始化时通过 `config.distinctId` 传入。
- **做法 B**：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器：配置文件里不填。demo 启动时把 `[KazoePlus distinctId]`（Swift：`KazoePlus.distinctId()`）打印到控制台，实际接入时放进你们发给游戏服务器的请求里。

## 要看的地方

| 位置 | 说明 |
|---|---|
| `KazoePlus.xcframework` | SDK（发布包 `ios/` 下的同名文件） |
| target → General → Frameworks, Libraries, and Embedded Content | `KazoePlus.xcframework` 设成 Embed & Sign（为了把隐私清单带进 App 包） |
| `KPDemoObjC/AppDelegate.m`、`KPDemo/AppDelegate.swift` | 在 `didFinishLaunching` 里初始化（含设备 ID）、初始化归因 SDK 的位置 |
| `KPDemoObjC/ViewController.m`、`KPDemo/ViewController.swift` | 登录/切换角色/登出、几类典型事件、读设备 ID、授权、flush |
| `AppDelegate` 的 `onAttribution...`（同上两个文件） | **归因渠道（必须接入，docs/ios-sdk.md §7）**：设公共属性 `media_source` / `campaign`、记 `attribution`；在你们的归因 SDK 回调里调一次（demo 用两个按钮模拟回调） |
