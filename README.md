# KazoePlusDemos

KazoePlus 客户端埋点 SDK 各平台的接入示例，给游戏团队接入时参考。每个 demo 都直接用发布包里的 SDK 产物（不含 SDK 源码），和你们实际接入的方式一样。

| 目录 | 给谁参考 | 支持的平台 | SDK 文件 |
|---|---|---|---|
| [`unity/`](unity/) | Unity 游戏 | Unity 2021.3 及以上；iOS 15+、Android 5.0+、Windows、macOS、Linux 独立包、编辑器（不支持 WebGL） | `unity/KPUnityDemo/LocalPackages/com.kazoeplus.sdk-1.0.0.tgz` |
| [`ios/`](ios/) | 原生 iOS 游戏：Objective-C（`.h` / `.m`）工程看 `KPDemoObjC`，Swift 工程看 `KPDemo` | iOS 15 及以上，iPhone、iPad；真机 arm64、模拟器 arm64 / x86_64 | `ios/KazoePlus.xcframework` |
| [`android/`](android/) | 原生 Android 游戏（Java） | Android 5.0（API 21）及以上，全部 CPU 架构 | `android/app/libs/kazoeplus-1.0.0.aar` |
| [`js/`](js/) | 网页游戏 | 近两年的 Chrome、Edge、Firefox、Safari（电脑和手机）；不支持小游戏等非浏览器环境 | `js/kazoeplus.js` |

> **⚠️ 归因渠道：iOS、Android 必须接入**（包括 Unity 打的 iOS、Android 包）。拿到归因结果（归因 SDK 的回调）时记 `attribution` 事件、设 `media_source` / `campaign` 公共属性，自然量也要记；不接的话后台按归因渠道看新增、留存、付费的报表全是空的。见 iOS、Android、Unity 接入文档第 7 章。PC 包不接入；网页游戏不要求（投了广告时的可选写法见 JS 接入文档）。
>
> **拿不到归因时什么都别做**：不设 `media_source`、不记 `attribution`，尤其不要传 `""`、`unknown` 这类占位值，后台会把它当成真实的渠道记下来，而且取的是第一次的值，之后改不回来。

每个 demo 演示的内容一样，和接入文档一一对应：

- 启动时初始化，在启动代码里留出初始化归因 SDK 的位置；
- 设备 ID 和游戏服务器对齐的两种做法（做法 A：传入游戏自己内部的设备 ID；做法 B：读出 KazoePlus SDK 生成的设备 ID 发给游戏服务器）；
- 登录角色（设角色 ID 和区服公共属性）、切换角色、登出；
- **归因渠道**：iOS、Android（以及 Unity 的 iOS、Android 包）用两个按钮模拟归因 SDK 的回调（买量、自然量）；网页 demo 演示可选写法：第一次打开时读链接里的 `utm_source`；
- 充值、关卡、新手引导三类典型事件（含数组、日期类型的属性）；
- 立即发送（flush）；
- 玩家同意 / 拒绝采集。

## 开始之前

每个 demo 都有一个配置文件，填上我们给你的三样东西（每个项目一套）：**接收地址**（`https://collect.<域名>`）、**项目标识 appId**、**接入码 clientKey**。配置文件里默认开着**调试模式**：每条事件立即发送、服务端当场校验，**数据不入库**，在日志里能看到每条的结果（`[KazoePlus] 调试：xxx → ok`）。正式接入时关掉。

| demo | 配置文件 |
|---|---|
| Unity | `unity/KPUnityDemo/Assets/KazoePlusDemo/DemoConfig.cs` |
| iOS（Objective-C） | `ios/KPDemoObjC/DemoConfig.h` |
| iOS（Swift） | `ios/KPDemo/DemoConfig.swift` |
| Android | `android/app/src/main/java/com/kazoeplus/demo/DemoConfig.java` |
| JS | `js/config.js` |

配置文件里还有一项**设备 ID**（默认不填）。客户端和游戏服务器上报的设备 ID（`#distinct_id`）必须是同一套，否则同一台设备会被当成两台：

- **做法 A**：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK：填进配置文件；
- **做法 B**：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器：配置文件里不填，demo 启动时会把它打印到日志里。

详见各接入文档 §5「设备 ID 要和游戏服务器用同一套」。

怎么运行见各目录的 README。

## 接入文档

| 文档 | 给谁看 |
|---|---|
| [Unity SDK 接入说明](docs/unity-sdk.md) | Unity 游戏 |
| [iOS SDK 接入说明](docs/ios-sdk.md) | 原生 iOS 游戏 |
| [Android SDK 接入说明](docs/android-sdk.md) | 原生 Android 游戏 |
| [JS SDK 接入说明](docs/js-sdk.md) | 网页游戏 |
| [上报接口说明](docs/api.md) | 不用 SDK、自己发 HTTP 请求上报 |

这些文档和发布包 `kazoeplus-sdk-<版本>.zip` 里 `docs/` 下的是同一份，对应 SDK 1.0.0。文档里说的"发布包里的某某文件"，在这个仓库里也能直接拿到（见上面第一张表的"SDK 文件"一列）。

## SDK 版本

demo 里的 SDK 是 1.0.0。升级时用新发布包里的文件替换上表"SDK 文件"那一列（文件名带版本号的，同时改引用它的地方：Unity 的 `Packages/manifest.json`、Android 的 `app/build.gradle`）。
