# KazoePlus Unity Demo

Unity 游戏接入 KazoePlus Unity 插件的示例（工程 `KPUnityDemo/`）。接入说明见 [docs/unity-sdk.md](../docs/unity-sdk.md)，插件包里也带着（`Documentation~/unity-sdk.md`）。

## 支持的平台

| 项 | 说明 |
|---|---|
| Unity 版本 | 2021.3 及以上（工程用 2021.3.45f2 建；用更新的 Unity 打开时会提示升级工程，照常升级即可） |
| 能打包的平台 | iOS（15 及以上）、Android（5.0 及以上）、Windows、macOS、Linux 独立包；Unity 编辑器里 Play 也会上报 |
| 不支持 | WebGL（网页游戏用 JS SDK，见 `../js/`） |
| 脚本后端 | Mono、IL2CPP 都行，代码裁剪开到 High 也不用配置 |
| 实际验证过 | 这个工程：Unity 2021.3 编辑器里 Play。插件本身：Unity 2021.3、Unity 6 上的编辑器、macOS、iOS 模拟器、Android 模拟器 |

## 运行

1. 用 Unity Hub 打开 `KPUnityDemo` 目录。
2. 改 `Assets/KazoePlusDemo/DemoConfig.cs`：填上我们给你的 `AppId`、`ClientKey`、`ServerUrl`。
3. 打开 `Assets/Scenes/Demo.unity`，点 Play，点画面上的按钮，在 Console 里看到 `[KazoePlus] 调试：xxx → ok` 就说明数据格式没问题。
4. 打手机包：File → Build Settings 里先切到 iOS / Android（Switch Platform）再 Build。手机上的日志在 Xcode 控制台 / Logcat（标签 `KazoePlus`）里看。

`DemoConfig` 里默认开着调试模式（数据不入库），正式接入时改成 `false`。

**设备 ID**：客户端和游戏服务器上报的设备 ID（`#distinct_id`）必须是同一套。两种做法选一种：**做法 A**：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK，填进 `DemoConfig` 的 `GameDeviceId`；**做法 B**：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器（`KazoePlus.GetDistinctId()`），这里不填，demo 启动时会把它打印出来。详见接入文档 §5「设备 ID 要和游戏服务器用同一套」。

## 要看的地方

| 位置 | 说明 |
|---|---|
| `KazoePlusBoot.cs` 的 `OnAttributionResult` | **归因渠道（iOS、Android 包必须接入，unity-sdk.md §7）**：设公共属性 `media_source` / `campaign`、记 `attribution`；在你们的归因 SDK 回调里调一次（demo 用两个按钮模拟回调）。PC 包不接入，demo 里用 `#if UNITY_IOS \|\| UNITY_ANDROID` 包着；编辑器切到 iOS 或 Android 平台能看到按钮 |
| `LocalPackages/com.kazoeplus.sdk-1.0.0.tgz` | 插件（发布包 `unity/` 下的同名文件） |
| `Packages/manifest.json` | `"com.kazoeplus.sdk": "file:../LocalPackages/com.kazoeplus.sdk-1.0.0.tgz"` |
| `Assets/KazoePlusDemo/KazoePlusBoot.cs` | 在第一个场景的 `Awake` 里初始化、初始化归因 SDK 的位置 |
| `Assets/KazoePlusDemo/KazoePlusDemo.cs` | 登录/切换角色/登出、几类典型事件、授权、Flush（IMGUI 画的按钮） |
| `Assets/Scenes/Demo.unity` | 一个 GameObject，挂着上面两个脚本 |
