# KazoePlus Android Demo

原生 Android 游戏接入 KazoePlus Android SDK 的示例（Java）。接入说明见 [docs/android-sdk.md](../docs/android-sdk.md)。

## 支持的平台

| 项 | 说明 |
|---|---|
| 系统 | Android 5.0（API 21）及以上，手机、平板都行 |
| CPU 架构 | 全部（SDK 是纯 Java，没有 so 库） |
| 开发环境 | Android Studio（JDK 17 以上，用它自带的就行）；工程用 AGP 9.5、Gradle 9.9、compileSdk 35 |
| 实际验证过 | API 21 模拟器，release 包（开着 R8） |

## 运行

1. 改 `app/src/main/java/com/kazoeplus/demo/DemoConfig.java`：填上我们给你的 `APP_ID`、`CLIENT_KEY`、`SERVER_URL`。
2. 用 Android Studio 打开这个目录（要 JDK 17 以上，Android Studio 自带的就行），运行 `app`。
   命令行：`./gradlew installDebug`（第一次要在 `local.properties` 里写上 `sdk.dir=<Android SDK 路径>`，Android Studio 打开时会自动生成）。
3. 在 Logcat 里筛选标签 `KazoePlus`，点按钮，看到 `[KazoePlus] 调试：xxx → ok` 就说明数据格式没问题。

`DemoConfig` 里默认开着调试模式（数据不入库），正式接入时改成 `false`。

**设备 ID**：客户端和游戏服务器上报的设备 ID（`#distinct_id`）必须是同一套。两种做法选一种：**做法 A**：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK，填进 `DemoConfig` 的 `GAME_DEVICE_ID`；**做法 B**：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器（`KazoePlus.getDistinctId()`），这里不填，demo 启动时会把它打印出来。详见接入文档 §5「设备 ID 要和游戏服务器用同一套」。

## 要看的地方

| 文件 | 说明 |
|---|---|
| `DemoApp.java` 的 `onAttributionResult` | **归因渠道（必须接入，docs/android-sdk.md §7）**：设公共属性 `media_source` / `campaign`、记 `attribution`；在你们的归因 SDK 回调里调一次（demo 用两个按钮模拟回调） |
| `app/libs/kazoeplus-1.0.0.aar` | SDK（发布包 `android/` 下的同名文件） |
| `app/build.gradle` | `implementation files("libs/kazoeplus-1.0.0.aar")`；release 开着 R8，不用给 SDK 加规则 |
| `DemoApp.java` | 在 `Application.onCreate` 里初始化、初始化归因 SDK 的位置 |
| `MainActivity.java` | 登录/切换角色/登出、几类典型事件、授权、flush |
| `AndroidManifest.xml` | 注册 `DemoApp`；权限由 AAR 自动合并 |
