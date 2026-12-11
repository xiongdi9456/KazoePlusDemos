# KazoePlus iOS SDK 接入说明

给原生 iOS 游戏用，**Objective-C（`.h` / `.m`）工程和 Swift 工程都能直接用**，下面每段代码都同时给了两种写法。SDK 本身就是用 Objective-C 写成的，没有任何第三方依赖（只用系统自带的 SQLite、zlib），真机的静态库约 200 KB。

用 Unity 的游戏不用看这份，看 [Unity SDK 接入说明](unity-sdk.md)：Unity 插件里已经带了这个 SDK。

> **⚠️ 必须接入：归因渠道（[§7](#7-必须接入归因渠道)）。** 除了初始化和 `login`，每个游戏都必须在拿到归因结果时记一条 `attribution` 事件，并把 `media_source`、`campaign` 设成公共属性；自然量也要记。不接的话，后台按归因渠道看新增、留存、付费的报表全是空的。

**目录**

1. [接入前准备](#1-接入前准备)
2. [五分钟跑通](#2-五分钟跑通)
3. [引入 SDK](#3-引入-sdk)
4. [初始化](#4-初始化)
5. [基本概念](#5-基本概念)
6. [接口说明](#6-接口说明)
7. [**必须接入：归因渠道**](#7-必须接入归因渠道)
8. [属性值的类型和限制](#8-属性值的类型和限制)
9. [常见埋点场景](#9-常见埋点场景)
10. [自动采集的事件](#10-自动采集的事件)
11. [预置属性](#11-预置属性)
12. [授权（欧盟玩家等）](#12-授权欧盟玩家等)
13. [调试和联调](#13-调试和联调)
14. [SDK 替你处理的事](#14-sdk-替你处理的事)
15. [上线前检查](#15-上线前检查)
16. [排查：数据没到](#16-排查数据没到)
17. [常见问题](#17-常见问题)

## 1. 接入前准备

**向我们要三样东西**（每个项目一套，我们从后台「项目设置 → 前后端接入信息 → 客户端接入信息」复制给你）：

| 东西 | 例子 | 说明 |
|---|---|---|
| 接收地址 `serverUrl` | `https://collect.example.com` | 只写到域名，SDK 自己拼 `/v1/track` |
| 项目标识 `appId` | `my_game_cn` | 区分项目 |
| 接入码 `clientKey` | 一串随机字符 | 会跟着 App 发出去，不是密码，只用来认出项目；但只给你们用，不要公开贴出来 |

**兼容性**：

- **系统**：iOS 15 及以上，和 Firebase 一样（现在的 Xcode 最低也只能设 iOS 15）。
- **Xcode**：能把部署版本设成 iOS 15 的 Xcode（13 及以上）。SDK 是用 Xcode 27 构建的，我们只在 Xcode 27 上验证过；更老的 Xcode 链接时遇到问题请联系我们。
- **架构**：真机 arm64；模拟器 arm64（Apple 芯片的 Mac）和 x86_64（Intel 的 Mac）。

**你拿到的文件**：发布包 `kazoeplus-sdk-<版本>.zip` 解压后的 `ios/KazoePlus.xcframework`。

**接入的步骤**：引入 SDK（§3）→ 在 App 启动时初始化（§4）→ 玩家登录时调用 `login`（§6）→ **拿到归因结果时记归因渠道（§7，必须接入）** → 在游戏里埋自己的事件（§6、§9）→ 打开调试模式逐个验证事件（§13）→ 关掉调试模式上线（§15）。

## 2. 五分钟跑通

先用最少的代码确认能连上、数据能被接收，再慢慢埋点。

1. 按 §3 把 `KazoePlus.xcframework` 加进工程。
2. 在 `AppDelegate` 里初始化，**先打开调试模式和日志**：

   Objective-C（`AppDelegate.m`）：

   ```objc
   #import <KazoePlus/KazoePlus.h>

   - (BOOL)application:(UIApplication *)application
       didFinishLaunchingWithOptions:(NSDictionary *)launchOptions {
       KPConfig *config = [[KPConfig alloc] initWithAppId:@"your_app_id"
                                                clientKey:@"your_client_key"
                                                serverUrl:@"https://collect.example.com"];
       config.debug = YES;        // 联调用：每条立即发送、服务端当场校验，数据不入库
       config.enableLog = YES;    // 打印 SDK 的日志
       [KazoePlus initWithConfig:config];
       [KazoePlus track:@"hello_kazoeplus" properties:@{@"from": @"quick_start"}];
       return YES;
   }
   ```

   Swift（`AppDelegate.swift`）：

   ```swift
   import KazoePlus

   func application(_ application: UIApplication,
                    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
       let config = KPConfig(appId: "your_app_id", clientKey: "your_client_key",
                             serverUrl: "https://collect.example.com")
       config.debug = true        // 联调用：每条立即发送、服务端当场校验，数据不入库
       config.enableLog = true    // 打印 SDK 的日志
       KazoePlus.initialize(config: config)
       KazoePlus.track("hello_kazoeplus", properties: ["from": "quick_start"])
       return true
   }
   ```

3. 运行，在 Xcode 的控制台里看到下面这几行就说明通了（`kp_app_install`、`kp_app_start` 是 SDK 自动采集的）：

   ```
   [KazoePlus] 调试：kp_app_install → ok
   [KazoePlus] 调试：kp_app_start → ok
   [KazoePlus] 调试：hello_kazoeplus → ok
   ```

   没看到的话，看 [§16 排查](#16-排查数据没到)。

4. 跑通后删掉 `hello_kazoeplus` 这一行，按 §6、§9 埋正式的事件，**归因渠道（§7）必须接入**。**上线前把 `debug` 改回 `NO` / `false`**（调试模式的数据不入库）。

## 3. 引入 SDK

1. 把 `KazoePlus.xcframework` 拖进 Xcode 工程（勾上 Copy items if needed），勾上游戏的 target。
2. 在 target 的 General → Frameworks, Libraries, and Embedded Content 里，把它设成 **Embed & Sign**。代码是静态链接进 App 的；选 Embed 是为了让 Xcode 把 SDK 的隐私清单带进 App 包，Xcode 放进去的只是一个空壳，不会在启动时加载，也不影响启动速度。
3. 工程开着 bitcode（Xcode 13 的老工程默认开）时要关掉：Build Settings → Enable Bitcode 设成 No。SDK 里没有 bitcode，Xcode 14 起已经不用 bitcode 了。

用到的系统库（UIKit、Security、Network、CoreTelephony、libsqlite3、libz）都会自动链接，不用手工加。只有一个例外：如果你的工程关掉了 clang 模块（Build Settings → Enable Modules (C and Objective-C) 设成 No），就要在 Build Phases → Link Binary With Libraries 里手工加上这几个库。

在代码里引用：

```objc
#import <KazoePlus/KazoePlus.h>   // Objective-C
```

```swift
import KazoePlus                   // Swift（不需要桥接头文件）
```

Objective-C 工程只要在用到的 `.m` 里 `#import` 就行，不用改 Build Settings。要在很多文件里用，可以放进工程的 `.pch` 预编译头。`.mm`（Objective-C++）文件里同样这么引用。

**权限和隐私**：不需要申请任何权限，也不需要在 Info.plist 里加说明。SDK 不读 IDFA、IDFV，所以不需要 App Tracking Transparency 授权。SDK 带了隐私清单（`PrivacyInfo.xcprivacy`），声明了 SDK 收集的设备 ID 和埋点事件（用于分析、不用于追踪），以及用到 `NSUserDefaults` 的原因；提交 App Store 时会自动合并进你的 App 的隐私报告（Product → Archive 之后，在 Organizer 里右键归档 → Generate Privacy Report 可以看到）。

**升级 SDK**：删掉工程里旧的 `KazoePlus.xcframework`，换成新的，Embed & Sign 的设置不变。缓存在手机上、还没发出去的数据升级后照常发。

## 4. 初始化

在 `application:didFinishLaunchingWithOptions:` 里**尽早调用一次**，其他方法都要在它之后调用。

```objc
// Objective-C
KPConfig *config = [[KPConfig alloc] initWithAppId:@"your_app_id"
                                         clientKey:@"your_client_key"
                                         serverUrl:@"https://collect.example.com"];
config.debug = NO;                  // 调试模式，见 §13。上线前必须是 NO
config.enableLog = NO;              // 打印 SDK 的日志
config.requireConsent = NO;         // 需要玩家同意之后才采集，见 §12
config.autoTrack = KPAutoTrackAll;  // 自动采集，见 §10
config.flushInterval = 15;          // 每隔多少秒发送一次
config.flushBulkSize = 30;          // 攒够多少条就发送
config.distinctId = nil;            // 游戏自己内部的设备 ID；没有就不设，见 §5
[KazoePlus initWithConfig:config];
```

```swift
// Swift
let config = KPConfig(appId: "your_app_id", clientKey: "your_client_key",
                      serverUrl: "https://collect.example.com")
config.debug = false
config.enableLog = false
config.requireConsent = false
config.autoTrack = .all              // 或者 [.install, .start]
config.flushInterval = 15
config.flushBulkSize = 30
config.distinctId = nil              // 游戏自己内部的设备 ID；没有就不设，见 §5
KazoePlus.initialize(config: config)
```

### 配置项

| 配置项 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `appId` | `NSString` | 必填 | 项目标识 |
| `clientKey` | `NSString` | 必填 | 接入码 |
| `serverUrl` | `NSString` | 必填 | 接收地址，只写到域名（不带 `/v1/track`）。要用 https（iOS 的 ATS 默认禁止 http） |
| `debug` | `BOOL` | `NO` | 调试模式：每条事件立即单独发送，服务端当场校验并返回结果，**数据不入库**。见 §13 |
| `enableLog` | `BOOL` | `NO` | 打印 SDK 的日志：Xcode 控制台里能看到；"控制台"App 里用子系统 `com.kazoeplus.sdk` 或搜索 `KazoePlus` 筛选 |
| `requireConsent` | `BOOL` | `NO` | 打开后，调用 `optInTracking` 之前什么都不采集、不上报。见 §12 |
| `autoTrack` | `KPAutoTrackOptions` | `KPAutoTrackAll` | 自动采集哪些事件：`KPAutoTrackInstall`、`KPAutoTrackStart`、`KPAutoTrackEnd` 可以任意组合，`KPAutoTrackNone`（Swift 里是 `[]`）全关。见 §10 |
| `flushInterval` | `NSTimeInterval`（秒） | `15` | 定时发送的间隔。不是正数时用默认值；小于 1 秒按 1 秒算 |
| `flushBulkSize` | `NSInteger` | `30` | 缓存里攒够这么多条就立即发送。小于 1 时用默认值 |
| `distinctId` | `NSString` | 不填 | 设备 ID。做法 A（游戏有自己内部的设备 ID）时填上，从第一条事件起就用它，并保存下来；不填（`nil` 或空字符串）用 SDK 生成的。见 §5「设备 ID 要和游戏服务器用同一套」 |

`#app_version` 不用配置，SDK 从 App 的 `CFBundleShortVersionString` 取。

### 规则

- **只认第一次**：再次调用 `initWithConfig:` 会被忽略（打开日志时提示一次），以第一次为准。
- **`init` 之前的调用被忽略**：在 `init` 之前（或者 `init` 因为 `appId`、`clientKey`、`serverUrl` 有空的而没成功时）调用其他方法，什么都不做，并且**不管开没开日志**都会提示一次：`还没有 init（或者 init 没成功），xxx 被忽略。请先调用 initWithConfig:`。
- **任意线程都能调用**：所有方法都可以在任意线程调用。SDK 在调用的线程上只做参数检查、记下时间，网络和磁盘操作都在 SDK 自己的后台队列里做，不卡主线程。
- **不会抛异常、不会让 App 崩溃**：参数不对时只在打开日志时提示，这次调用被忽略。
- **`init` 之后紧接着调用的 `setDistinctId`、`login`、`setSuperProperties` 对启动事件也生效**：启动时的 `kp_app_install`、`kp_app_start` 推迟到这段代码（主线程的这一轮）之后才记（在那之前有 `track`、`flush` 时提前记，保证它们排在最前面），时间仍然是 `init` 的时间。所以如果启动时就知道角色 ID、渠道这些，**紧跟在 `init` 后面、第一次 `track` 之前设置**，启动事件也会带上。

## 5. 基本概念

**事件**：玩家做了一件事，比如登录、升级、充值。每个事件有一个**事件名**（比如 `level_up`）和一组**属性**（比如 `level: 3`）。一次 `track` 上报一条事件。

**属性**：描述这次事件的键值对。属性分三种，**同名时后者覆盖前者**：

1. **预置属性**：SDK 自动采集的设备、系统信息，都以 `#` 开头，比如 `#os_version`、`#device_model`。见 §11。
2. **公共属性**：用 `setSuperProperties` 设置，之后每条事件都自动带上，比如区服、渠道。会保存在手机上，下次启动还在。
3. **事件属性**：`track` 时传的属性，只对这一条事件有效。

**设备 ID（`#distinct_id`）**：标识一台设备。默认由 SDK 第一次启动时生成一个随机 ID，存在 Keychain 里，**卸载重装后不变**；用备份恢复到另一台手机时会生成新的 ID（并报一次 `kp_app_install`），不会两台手机共用一个。游戏有自己内部的设备 ID 时（做法 A），在初始化配置里用 `distinctId` 传进来，SDK 就用它（并保存）。每条事件都带。

**设备 ID 要和游戏服务器用同一套（重要）**：游戏服务器也会往 KazoePlus 上报事件，每条都带 `#distinct_id`。客户端和服务器报的设备 ID **必须是同一个值**，否则同一台设备在后台会被当成两台，按设备算的新增、留存、付费都对不上。两种做法选一种，**整个项目统一，不能混用**：

- **做法 A**：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK。
- **做法 B**：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器。

具体怎么做：

| 做法 | 适合 | 客户端怎么做 | 游戏服务器怎么做 |
|---|---|---|---|
| **做法 A** | 游戏有自己内部的设备 ID（游戏自己生成，或者接入的其他 SDK 生成），游戏服务器也在用它 | 初始化时把它填进配置项 `distinctId`，从第一条事件（包括启动事件）起就用它 | 照常用这个设备 ID |
| **做法 B** | 游戏自己没有设备 ID | 配置项 `distinctId` 不填；初始化之后用 `distinctId`（Swift 里是 `KazoePlus.distinctId()`） 读出来，发给游戏服务器（比如放在登录请求里） | 用客户端发来的这个 ID 填 `#distinct_id` |

做法 A 的设备 ID 要在初始化之前拿到。只能在初始化之后才拿到时，拿到后马上调用 `setDistinctId`；在那之前的事件（包括启动事件）用的是 SDK 生成的 ID，和服务器对不上。所以尽量在初始化之前拿到。

**角色 ID（`#account_id`）**：标识一个玩家角色。玩家登录（选好角色）后调用 `login` 设上，之后每条事件都带，**会保存下来**，下次启动自动带上，直到调用 `logout`。没登录时事件里没有这个字段。

按设备统计（新增设备、设备留存）用 `#distinct_id`，按角色统计（付费、角色留存）用 `#account_id`。

**一条事件最终发出去的样子**（你不需要自己拼，这里只是帮助理解）：

```json
{
  "#type": "track",
  "#event_name": "level_up",
  "#time": "2026-12-01 10:15:30.123",
  "#uuid": "0b2c1e7a-9d1f-4c55-8a1e-2f7a3c5d6e8f",
  "#distinct_id": "5B1F0C9E-3A4D-4E8B-9C1A-2D7E6F8A9B0C",
  "#account_id": "R-1001",
  "properties": {
    "#lib": "iOS", "#lib_version": "1.0.0", "#os": "iOS", "#os_version": "18.2",
    "#device_model": "iPhone16,2", "#zone_offset": 8,
    "server_id": 12,
    "level": 3
  }
}
```

（`properties` 里实际还有其他预置属性，这里省略了。）`#time` 是事件发生时的设备本地时间（已经按服务器时间校准过），`#zone_offset` 是设备时区（相对 UTC 的小时数），`#uuid` 是这条事件的唯一标识（重发时不变，服务端按它去重）。

## 6. 接口说明

都是 `KazoePlus` 的类方法。

### track：上报一条事件

```objc
+ (void)track:(NSString *)eventName properties:(nullable NSDictionary<NSString *, id> *)properties;
+ (void)track:(NSString *)eventName;

// 调用
[KazoePlus track:@"level_up" properties:@{@"level": @3, @"stage": @"1-4"}];
[KazoePlus track:@"open_shop"];
```

```swift
KazoePlus.track("level_up", properties: ["level": 3, "stage": "1-4"])
KazoePlus.track("open_shop")
```

- `eventName`：事件名，不能为空。建议用小写字母、数字、下划线，字母开头，最长 50 个字符（见 §8 的命名规则）。
- `properties`：事件属性，可以不传（`nil`）。值的类型见 §8。
- 调用时 SDK 就把属性复制一份，之后你再改自己的字典不影响这条事件。
- 事件先存进本地缓存，按 `flushInterval` / `flushBulkSize` 批量发送，不是每条都立即发（调试模式除外）。
- 事件名为空、属性里有不能转成 JSON 的值、整条超过 64 KiB 时，这条事件被丢弃（打开日志时有提示）。

### login / logout：角色登录、登出

```objc
+ (void)login:(NSString *)accountId;
+ (void)logout;

// 调用
[KazoePlus login:@"R-1001"];
[KazoePlus logout];
```

```swift
KazoePlus.login("R-1001")
KazoePlus.logout()
```

- `login`：玩家登录、**选好角色之后**调用，参数是角色 ID（不能为空）。之后每条事件都带 `#account_id`。会保存下来，下次启动自动带上，**不用每次启动都调用**（调用也没关系）。
- 切换角色：直接用新的角色 ID 再调用一次 `login`，不需要先 `logout`。
- `logout`：玩家登出（回到登录界面、切换账号）时调用，之后的事件不再带 `#account_id`。
- 角色 ID 用你们游戏里唯一标识一个角色的 ID。如果同一个账号在不同区服有不同角色，用角色 ID（或者"区服 ID + 角色 ID"拼起来）而不是账号 ID。

### setDistinctId / distinctId：设备 ID

```objc
+ (void)setDistinctId:(NSString *)distinctId;
+ (NSString *)distinctId;

// 调用
[KazoePlus setDistinctId:@"your-device-id"];
NSString *deviceId = [KazoePlus distinctId];
```

```swift
KazoePlus.setDistinctId("your-device-id")
let id = KazoePlus.distinctId()
```

- `distinctId`：读当前的设备 ID（配置项 `distinctId` 传进来的、`setDistinctId` 设的，或者 SDK 生成的）。用 §5 的做法 B 时，用它读出来发给游戏服务器。还没 `init` 时返回空字符串。
- `setDistinctId`：初始化之后换设备 ID。游戏自己内部的设备 ID 在初始化之前就能拿到时，用配置项 `distinctId`，不用调用它；只有初始化之后才拿到时才用它，拿到后马上调用。参数不能为空，设置后会保存下来，之后每条事件都用它。
- 设备 ID 一定要和游戏服务器用同一套，见 §5「设备 ID 要和游戏服务器用同一套」。

### setSuperProperties / unsetSuperProperty / clearSuperProperties：公共属性

```objc
+ (void)setSuperProperties:(NSDictionary<NSString *, id> *)properties;
+ (void)unsetSuperProperty:(NSString *)name;
+ (void)clearSuperProperties;

// 调用
[KazoePlus setSuperProperties:@{@"server_id": @12, @"channel": @"appstore"}];
[KazoePlus unsetSuperProperty:@"server_id"];
[KazoePlus clearSuperProperties];
```

```swift
KazoePlus.setSuperProperties(["server_id": 12, "channel": "appstore"])
KazoePlus.unsetSuperProperty("server_id")
KazoePlus.clearSuperProperties()
```

- `setSuperProperties`：**合并**到已有的公共属性里（同名的覆盖，其他的保留），不是整个替换。之后每条事件都带上。会保存下来，下次启动还在。
- `unsetSuperProperty`：删掉一个公共属性。
- `clearSuperProperties`：删掉全部公共属性。
- 属性里有不能转成 JSON 的值时，这次调用整个作废，原来的公共属性不变。
- 适合放公共属性的：区服、渠道、玩家的 VIP 等级、AB 实验分组这类"一段时间内不变、每条事件都想带"的信息。变了就再调用一次覆盖。
- **归因渠道 `media_source`、`campaign` 也是公共属性，必须接入**，但不在启动时设：要等归因 SDK 回调给出结果后再用 `setSuperProperties` 设，并记一条 `attribution` 事件（自然量也记，`media_source` 写 `organic`），写法见 [§7](#7-必须接入归因渠道)。拿不到归因时什么都别设，不要先填 `""`、`unknown` 这类占位值。

### flush：立即发送

```objc
+ (void)flush;

// 调用
[KazoePlus flush];
```

```swift
KazoePlus.flush()
```

把缓存里的事件立即发出去。一般不用调用：SDK 会定时发、攒够条数发、退到后台时发。只在你明确知道接下来 App 可能被杀掉（比如玩家点了游戏内的"退出游戏"按钮）时调用一下。

### enableTracking：暂停、恢复采集

```objc
+ (void)enableTracking:(BOOL)enabled;

// 调用
[KazoePlus enableTracking:NO];    // 暂停
[KazoePlus enableTracking:YES];   // 恢复
```

```swift
KazoePlus.enableTracking(false)   // 暂停
KazoePlus.enableTracking(true)    // 恢复
```

暂停期间的 `track` 直接丢弃（不缓存）；已经缓存的照常发送。**不保存**：App 重启后恢复成采集状态。要永久停止某个玩家的采集，用 `optOutTracking`（§12）。

### optOutTracking / optInTracking：玩家拒绝、同意采集

```objc
+ (void)optOutTracking;
+ (void)optInTracking;

// 调用
[KazoePlus optOutTracking];
[KazoePlus optInTracking];
```

```swift
KazoePlus.optOutTracking()
KazoePlus.optInTracking()
```

见 §12。

### sdkVersion：SDK 版本

```objc
+ (NSString *)sdkVersion;   // 比如 @"1.0.0"

// 调用
NSString *version = [KazoePlus sdkVersion];
```

```swift
let version = KazoePlus.sdkVersion()
```

## 7. 必须接入：归因渠道

> **每个游戏都必须接入这一章，不是可选的。** 拿到归因结果时，要把归因渠道写进公共属性 `media_source`（必填）、`campaign`，并记一条 `attribution` 事件；**自然量也要记**（`media_source` 写 `organic`）。
>
> 不接的话，后台按"归因渠道"（买量来源）看新增、留存、付费的报表全是空的，没法评估买量效果。上线前检查（§15）里有这一项。

为了在后台按"归因渠道"（买量来源）看新增、留存、付费，游戏要把归因结果写进公共属性。名字是固定的约定：

| 名字 | 种类 | 说明 |
|---|---|---|
| `media_source` | 公共属性，字符串，必填 | 归因平台给的渠道原值，**写入前统一转成小写**，其余不改写。自然量写 `organic`；平台不给具体来源时写平台给的原值（同样转小写）；拿不到归因就不设 |
| `campaign` | 公共属性，字符串，可选 | 广告系列原值，**写入前同样转成小写** |
| `attribution` | 事件 | 拿到归因结果时记一条，带上面两个属性。**自然量也记**（`media_source = organic`） |

什么时候写：

- 只在拿到归因结果的那一次写，通常是安装后第一次启动。
- 公共属性会保存，之后的事件都带上，下次启动不用再设。
- 归因 SDK 每次启动都回调的，用它给的"是否首次启动"判断，只写第一次。
- 自然量也要写（`media_source` 写 `organic`，并记 `attribution`）。拿不到归因结果时什么都不做，见下面的「拿不到归因时」。

示例（回调里调一次）：

```objc
// 方法名、参数换成你的归因 SDK 回调给的
- (void)onAttributionWithMediaSource:(NSString *)mediaSource
                            campaign:(NSString *)campaign
                       isFirstLaunch:(BOOL)isFirstLaunch {
    if (!isFirstLaunch) return;                          // 只写第一次
    if (mediaSource.length == 0) return;                 // 拿不到归因就不设
    NSMutableDictionary *props = [NSMutableDictionary dictionary];
    props[@"media_source"] = mediaSource.lowercaseString;   // 自然量传 @"organic"
    if (campaign.length > 0) props[@"campaign"] = campaign.lowercaseString;
    [KazoePlus setSuperProperties:props];
    [KazoePlus track:@"attribution" properties:props];
}
```

```swift
func onAttributionResult(_ result: AttributionResult) {   // 回调名、参数类型换成你的归因 SDK 的
    guard result.isFirstLaunch else { return }            // 只写第一次
    guard let source = result.mediaSource, !source.isEmpty else { return }   // 拿不到归因就不设
    var props: [String: Any] = ["media_source": source.lowercased()]   // 自然量传 "organic"
    if let campaign = result.campaign { props["campaign"] = campaign.lowercased() }
    KazoePlus.setSuperProperties(props)
    KazoePlus.track("attribution", properties: props)
}
```

`mediaSource`、`campaign`、`isFirstLaunch`（Swift 里是 `result.mediaSource` 等）是占位名，从你接的归因 SDK 里取（比如 AppsFlyer 的转化数据回调、Singular 的设备归因回调）。我们的文档不写各家归因 SDK 的具体代码。

卸载重装：重装后第一次启动会再拿到归因结果，用同样的代码再写一次就行，游戏不用另外处理。

拿不到归因时：

- **什么都不做**：不设 `media_source`、`campaign`，也不记 `attribution`。PC 版客户端一定拿不到归因（PC 上的归因 SDK 只上报、不给客户端返回结果），网页版没带来源参数时也拿不到，都按这条处理。
- **不要传空字符串 `""`、`unknown`、`none` 这类占位值。** 后台取"归因渠道"时只跳过没带这个属性的事件，占位值会被当成一个真实的渠道记下来。默认的"归因渠道"维度取玩家第一次的值，占位值如果是这个玩家最早的一条，之后手机上真正拿到的渠道就取不到了。
- 自然量是归因平台明确给出的结果，要写 `organic`，和"拿不到归因"是两回事。
- 拿不到归因的玩家不影响其他分析：不按归因渠道分组或筛选的报表，结果和没接归因一样。按归因渠道分组时，他们照常计入总数，单独落在"(空)"这一组；按"渠道 = xxx"筛选时不会出现。
- 按角色看时，同一个角色在手机上拿到过归因，在网页、PC 上的行为也算到那个渠道；按设备看时，网页、PC 的设备落在"(空)"。

在后台怎么看：

- 每个游戏默认有一个用户维度"归因渠道"，在分组和筛选里选它。
- 按角色看时，登录前的事件落在"(空)"（那时还没有角色 ID）；要看这些事件，用设备。
- 按归因渠道看收入，用角色。
- 看渠道占比时，"(空)"里多是网页、PC 上拿不到归因的玩家。不想让它干扰，再加一个筛选：`#lib`（SDK 类型）是 `iOS` 或 `Android`，只看手机端。Unity 游戏在手机上的 `#lib` 也是 `iOS` / `Android`。
- 角色登录后，客户端还没有退后台或重新启动之前，这个角色按角色看会落在"(空)"；新角色当天的付款也可能短暂落在"(空)"。

`media_source`、`campaign`、`attribution` 是固定约定。改了属性名 `media_source`，默认的"归因渠道"维度按角色、按设备都取不到值；改了 `attribution` 的事件名，或者关掉自动采集的启动、退后台事件，按角色就对不上。

## 8. 属性值的类型和限制

### 值的类型

| 你传的值 | 上报成 | 例子 |
|---|---|---|
| `NSString` / `String` | 字符串 | `@"1-4"` |
| `NSNumber`（整数、浮点）/ `Int`、`Double` | 数字 | `@3`、`@(9.99)` |
| `NSNumber`（布尔）/ `Bool` | 布尔 | `@YES`、`true` |
| `NSNull` | `null` | `[NSNull null]` |
| `NSDate` / `Date` | 字符串，格式 `YYYY-MM-DD HH:MM:SS.mmm`（设备本地时间） | `2026-12-01 10:15:30.123` |
| `NSArray` / `Array` | 数组，元素也按这张表转换 | `@[@"sword", @"shield"]` |
| `NSDictionary` / `Dictionary`（键是字符串） | 对象，可以嵌套 | `@{@"id": @1001, @"count": @2}` |

**不支持的值**：其他类型的对象（比如自定义类、`NSData`）、`NaN`、无穷大、循环引用、嵌套超过 32 层。属性里有这些值时，**这条事件整条丢弃**（打开日志时提示是哪个属性）。

**Objective-C 要注意的两点**：

- 数字、布尔要装箱：变量写成 `@(level)`、`@(price)`、`@(isFirst)`，字面量写成 `@3`、`@9.99`、`@YES`。`BOOL` 变量用 `@(flag)` 装箱后上报成布尔。
- 字典字面量 `@{...}` 里任何一个值是 `nil` 都会**直接闪退**（这是 Objective-C 本身的行为，不是 SDK 的）。可能为空的值先判断，或者写成 `@{@"order_id": orderId ?: [NSNull null]}`（上报成 `null`），或者用 `NSMutableDictionary` 只在不为空时放进去。

### 名字的规则

- **事件名、属性名**：字母开头，只含字母、数字、下划线，最长 50 个字符。建议全用小写加下划线，比如 `level_up`、`item_id`。
- 正式模式下 SDK 不检查名字，照样上报；但服务端入库时**事件名和顶层属性名统一转成小写**，属性名里的点号换成下划线。所以 `LevelUp` 和 `levelup` 会被当成同一个事件，别靠大小写区分。调试模式会检查名字，不合规的打提示（§13）。
- **不要用 `#` 开头的属性名**：那是预置属性的前缀。你传的同名属性会覆盖 SDK 采集的预置属性。
- **不要用 `kp_` 开头的事件名**：那是自动采集事件的前缀。

### 大小

- 一条事件（连同所有属性）序列化后最多 **64 KiB**，超过的在本地丢弃。
- 属性的个数没有硬性限制，但建议一条事件几十个以内。长文本（聊天内容、完整的日志）不要放进属性。

## 9. 常见埋点场景

下面是常见的写法，事件名、属性名按你们自己的埋点方案来。**归因渠道不在这里，见 [§7](#7-必须接入归因渠道)，每个游戏都必须接入。**

**启动时设置公共属性**：

```objc
[KazoePlus initWithConfig:config];
// 紧跟在 init 后面：启动事件也会带上
[KazoePlus setSuperProperties:@{@"channel": @"appstore"}];
// 归因渠道 media_source / campaign 不在这里设：等归因 SDK 回调，见 §7（必须接入）
```

```swift
KazoePlus.initialize(config: config)
// 紧跟在 init 后面：启动事件也会带上
KazoePlus.setSuperProperties(["channel": "appstore"])
// 归因渠道 media_source / campaign 不在这里设：等归因 SDK 回调，见 §7（必须接入）
```

**玩家登录、选服、选角色**：

```objc
- (void)onRoleSelectedWithServerId:(NSInteger)serverId roleId:(NSString *)roleId roleLevel:(NSInteger)roleLevel {
    [KazoePlus login:roleId];                                      // 之后每条事件都带 #account_id
    [KazoePlus setSuperProperties:@{@"server_id": @(serverId)}];   // 之后每条事件都带区服
    [KazoePlus track:@"role_login" properties:@{@"role_level": @(roleLevel)}];
}
```

```swift
func onRoleSelected(serverId: Int, roleId: String, roleLevel: Int) {
    KazoePlus.login(roleId)                                   // 之后每条事件都带 #account_id
    KazoePlus.setSuperProperties(["server_id": serverId])     // 之后每条事件都带区服
    KazoePlus.track("role_login", properties: ["role_level": roleLevel])
}
```

**切换角色、退出登录**：

```objc
- (void)onSwitchRole:(NSString *)newRoleId {
    [KazoePlus login:newRoleId];          // 直接用新角色 ID 再 login
}

- (void)onLogout {
    [KazoePlus track:@"role_logout"];     // 先记事件（这条还带着角色 ID）
    [KazoePlus logout];
    [KazoePlus unsetSuperProperty:@"server_id"];
}
```

```swift
func onSwitchRole(newRoleId: String) {
    KazoePlus.login(newRoleId)          // 直接用新角色 ID 再 login
}

func onLogout() {
    KazoePlus.track("role_logout")      // 先记事件（这条还带着角色 ID）
    KazoePlus.logout()
    KazoePlus.unsetSuperProperty("server_id")
}
```

**充值**：

```objc
[KazoePlus track:@"pay_success" properties:@{
    @"order_id": @"20261201-000123",
    @"product_id": @"gem_pack_6",
    @"amount": @6.0,
    @"currency": @"CNY",
    @"pay_channel": @"appstore",
}];
```

```swift
KazoePlus.track("pay_success", properties: [
    "order_id": "20261201-000123",
    "product_id": "gem_pack_6",
    "amount": 6.0,
    "currency": "CNY",
    "pay_channel": "appstore",
])
```

**关卡**：

```objc
[KazoePlus track:@"stage_end" properties:@{
    @"stage_id": @"1-4",
    @"result": @"win",          // win / lose / quit
    @"duration_sec": @95,
    @"stars": @3,
    @"used_items": @[@"potion", @"bomb"],
}];
```

```swift
KazoePlus.track("stage_end", properties: [
    "stage_id": "1-4",
    "result": "win",          // win / lose / quit
    "duration_sec": 95,
    "stars": 3,
    "used_items": ["potion", "bomb"],
])
```

**新手引导**：

```objc
[KazoePlus track:@"guide_step" properties:@{@"step": @5, @"step_name": @"first_summon"}];
```

```swift
KazoePlus.track("guide_step", properties: ["step": 5, "step_name": "first_summon"])
```

**游戏内主动退出**：

```objc
[KazoePlus track:@"game_quit"];
[KazoePlus flush];   // 尽量在 App 被杀掉前发出去
```

```swift
KazoePlus.track("game_quit")
KazoePlus.flush()   // 尽量在 App 被杀掉前发出去
```

## 10. 自动采集的事件

SDK 自动上报下面三个事件，不用你写代码。可以用配置项 `autoTrack` 分别关掉。

| 事件 | 什么时候 | 带的属性 |
|---|---|---|
| `kp_app_install` | 这台设备第一次启动（设备 ID 刚生成时）。卸载重装不会再报（设备 ID 存在 Keychain 里没变） | — |
| `kp_app_start` | 冷启动、从后台回到前台 | `#resume_from_background`：`false` 是冷启动，`true` 是从后台回来 |
| `kp_app_end` | 退到后台（按 Home、切到别的 App、锁屏） | `#duration`：这次在前台待了多少秒（可以有小数） |

细节：

- 下拉控制中心、来电这类短暂失去焦点不算退到后台。
- 被系统在后台拉起的启动（后台刷新、静默推送等）不报 `kp_app_start`，等第一次真的回到前台时再报。
- 用 UIScene 的 App 在 `didFinishLaunching` 里初始化时，界面还没进入前台，冷启动的 `kp_app_start` 要等界面出现时才报，所以会排在初始化之后马上 `track` 的事件后面。
- 自动采集的事件名都以 `kp_` 开头，和数数的 `ta_app_install`、`ta_app_start`、`ta_app_end` 一一对应。

## 11. 预置属性

每条事件都自动带下面这些属性，不用你传：

| 属性 | 类型 | 说明 | 例子 |
|---|---|---|---|
| `#lib` | 字符串 | SDK 类型 | `iOS` |
| `#lib_version` | 字符串 | SDK 版本 | `1.0.0` |
| `#os` | 字符串 | 操作系统 | `iOS` |
| `#os_version` | 字符串 | 系统版本 | `18.2` |
| `#device_model` | 字符串 | 机型代号（不是营销名） | `iPhone16,2` |
| `#manufacturer` | 字符串 | 厂商 | `Apple` |
| `#app_version` | 字符串 | App 版本（`CFBundleShortVersionString`） | `2.3.0` |
| `#bundle_id` | 字符串 | App 的 Bundle ID | `com.example.mygame` |
| `#network_type` | 字符串 | 网络类型：`WIFI`、`2G`、`3G`、`4G`、`5G`、`NONE`、`UNKNOWN` | `WIFI` |
| `#screen_width`、`#screen_height` | 数字 | 屏幕分辨率（像素） | `1179`、`2556` |
| `#system_language` | 字符串 | 系统首选语言 | `zh-Hans-CN` |
| `#zone_offset` | 数字 | 设备时区相对 UTC 的小时数，可以是小数 | `8` |

另外 `kp_app_start` 带 `#resume_from_background`，`kp_app_end` 带 `#duration`（§10）。

不采集运营商、位置、IDFA、IDFV。预置属性的名字和数数一样，同时接数数时可以直接对照。

## 12. 授权（欧盟玩家等）

SDK 不会替你弹授权框，要不要征求同意、怎么征求，是你们的合规流程。SDK 提供三个开关：

- **`requireConsent = YES`**：在调用 `optInTracking` 之前，什么都不采集、不上报，连自动采集也不做（`kp_app_install` 在同意之后的下一次启动时报）。对需要先征求同意的玩家（比如欧盟玩家）打开它。
- **`optInTracking`**：玩家同意时调用。同意会保存下来，下次启动不用再问。
- **`optOutTracking`**：玩家拒绝（或者在设置里撤回同意）时调用。会清空本地还没发出去的数据、删掉保存的角色 ID，之后什么都不采集、不上报，**下次启动也是**；设备 ID 保留，玩家以后改为同意（再调用 `optInTracking`）时还是同一台设备。

典型流程：

```objc
KPConfig *config = [[KPConfig alloc] initWithAppId:@"..." clientKey:@"..." serverUrl:@"..."];
config.requireConsent = needsConsent;   // 你们自己判断这个玩家要不要先征求同意
[KazoePlus initWithConfig:config];

// 你们自己的隐私弹窗
[self showPrivacyDialogOnAgree:^{
    [KazoePlus optInTracking];
} onDecline:^{
    [KazoePlus optOutTracking];
}];
```

```swift
let config = KPConfig(appId: "...", clientKey: "...", serverUrl: "...")
config.requireConsent = needsConsent   // 你们自己判断这个玩家要不要先征求同意
KazoePlus.initialize(config: config)

// 你们自己的隐私弹窗
showPrivacyDialog(onAgree: {
    KazoePlus.optInTracking()
}, onDecline: {
    KazoePlus.optOutTracking()
})
```

已经同意或拒绝过的玩家，SDK 记得他的选择，不用每次启动都调用；每次启动都调用同样的选择也没关系。

## 13. 调试和联调

**调试模式**（`debug = YES`）是联调用的：

- 每条事件**立即单独发送**，服务端当场校验并把结果返回给 SDK，**数据不入库**，不会污染正式数据。
- SDK 在本地检查事件名和属性名（§8 的规则），不合规的打提示，事件照样发送。
- 调试模式下的事件只放在内存里，不写进本地缓存；之前缓存的正式数据也不会在调试模式下发出去，关掉调试之后照常发。
- 每个项目每分钟最多 60 次请求，只在联调时用。

**步骤**：

1. 初始化时打开 `debug = YES` 和 `enableLog = YES`。
2. 运行 App，把每个自定义事件都触发一遍。
3. 在 Xcode 的控制台（或者 Mac 上的"控制台"App，连上手机，搜索 `KazoePlus`）里看结果：

   ```
   [KazoePlus] 调试：level_up → ok
   [KazoePlus] 调试（名字不合规）：事件名 Level-Up：要以字母开头，只含字母、数字、下划线，最长 50 个字符
   [KazoePlus] 调试（有问题）：boss_kill → future_time 2026-12-03 10:00:00.000
   ```

4. 每条都是 `ok` 就说明格式没问题。最后把 `debug` 改回 `NO`。

**服务端的结果**：

| 结果 | 含义 | 怎么办 |
|---|---|---|
| `ok` | 校验通过 | — |
| `future_time` | 事件时间比服务器时间晚一天以上 | 设备时钟快了很多。SDK 拿到服务器时间后会自动校准，一般只在第一次启动时出现 |
| `bad_time` | 事件时间格式不对或早于 2000 年 | 设备时钟严重不准 |
| `too_large` | 这一条超过 64 KiB | 减少属性、去掉长文本 |
| `missing_field`、`not_object` | 缺字段、格式不对 | 用 SDK 不会出现；出现了请联系我们 |

其他日志的含义见 §16。

## 14. SDK 替你处理的事

- **缓存和批量发送**：事件先存进 App 自己目录下的 SQLite，每 `flushInterval` 秒、攒够 `flushBulkSize` 条、退到后台时批量发送（每批最多 100 条，gzip 压缩）。
- **重试**：网络错误、服务端临时出错时保留数据、退避重试（15 秒起，每次翻倍，最长 10 分钟），网络恢复、回到前台时立即再试。服务端确认收到才从缓存里删。
- **接入码不对（401）、被限流（429）**：按服务端的要求等一段时间再发（最长 1 小时），App 重启后照样等，不会每次启动都先撞一次。
- **缓存上限**：最多缓存 1 万条、7 天，超出时丢最旧的。
- **磁盘满、数据库打不开**：这一条先放在内存里，不报错；下次发送前再试着写回数据库（一直写不进去时，没发出去的数据在 App 被杀掉后就没了）。
- **手机重启后还没解锁就被唤醒**（静默推送、iOS 的预热启动）：这时读不到保存的设备 ID、授权状态等，SDK 等到第一次解锁之后再开始工作，期间的调用照常排队，不丢、也不会把拒绝过采集的玩家当成新玩家。
- **退到后台**：立即发一次，并向系统申请一段后台时间把这一批发完。没发完的下次启动接着发。
- **请求卡住**：一次请求超过 30 秒就取消，按网络错误退避重试。
- **时钟不准**：按服务器时间校准 `#time`。
- **去重**：每条事件有唯一的 `#uuid`，重试时不变，服务端按它去重，不会重复入库。
- **服务端要求暂停**：极少数情况下（比如客户端出了严重问题）我们会让 SDK 暂停采集一段时间，SDK 自动遵守，到期后恢复，不用你处理。

## 15. 上线前检查

- [ ] `debug` 是 `NO`。
- [ ] `serverUrl`、`appId`、`clientKey` 是正式环境的值（不是测试项目的）。
- [ ] `initWithConfig:` 在 `didFinishLaunchingWithOptions` 里调用，控制台里没有"还没有 init"的提示。
- [ ] 设备 ID 和游戏服务器是同一套（§5）：用做法 A 的，初始化时传入了游戏自己内部的设备 ID；用做法 B 的，把 KazoePlus SDK 生成的设备 ID 读出来发给了游戏服务器。用调试模式核对一次，客户端和服务器报的 `#distinct_id` 是同一个值。
- [ ] **归因渠道已接入（§7）**：拿到归因结果时把 `media_source`（转小写，自然量写 `organic`）、`campaign` 设成了公共属性，并记了 `attribution` 事件；用调试模式确认 `attribution` 的结果是 `ok`；拿不到归因时什么都没写（没有传 `""`、`unknown` 这类占位值）。
- [ ] 玩家登录（选好角色）后调用了 `login`，登出时调用了 `logout`，切换角色时用新的角色 ID 调用了 `login`。
- [ ] 区服、渠道这类信息设成了公共属性，切换时更新了。
- [ ] 需要征求同意的地区打开了 `requireConsent`，并且在玩家同意时调用了 `optInTracking`、拒绝时调用了 `optOutTracking`。
- [ ] 用调试模式把每个自定义事件都发一遍，结果都是 `ok`，事件名、属性名、属性类型和埋点方案一致。
- [ ] 在真机上跑一遍：启动、退到后台、回到前台，确认收到了 `kp_app_start`、`kp_app_end`。
- [ ] Archive 之后生成隐私报告，里面有 KazoePlus 的条目。

## 16. 排查：数据没到

先打开 `enableLog = YES`（最好同时打开 `debug = YES`），看控制台里的 `[KazoePlus]` 日志：

| 看到的日志（或现象） | 原因 | 怎么办 |
|---|---|---|
| `还没有 init（或者 init 没成功），xxx 被忽略` | 在 `init` 之前调用了其他方法，或者 `init` 的三个必填项有空的 | 把 `initWithConfig:` 挪到最前面；检查 `appId`、`clientKey`、`serverUrl` |
| `接入码不对（401），1 小时后再试` | `appId` 或 `clientKey` 不对 | 核对后改正。正式模式下 SDK 会记住这 1 小时的等待（重启也照样等）：改正之后卸载重装 App 就能马上发。调试模式下不记这个等待，所以联调时先开调试模式 |
| `被限流（429），N 秒后再试` | 发得太快 | 正常使用碰不到；检查是不是在循环里调用 `track`。数据不会丢，等完照常发 |
| `上报失败（网络错误），稍后重试`、`上报失败（5xx），稍后重试` | 网络不通、服务端临时出问题、`serverUrl` 写错 | 检查 `serverUrl`：用浏览器打开 `<serverUrl>/v1/track`，看到 404 说明域名是通的（这个地址只收 POST）。数据在缓存里，网络好了自动补发 |
| `上报被拒（400），这批已丢弃` | 请求格式不对 | 用 SDK 不会出现；出现了请把日志发给我们 |
| 什么日志都没有，也没数据 | 打开了 `requireConsent` 但没调用 `optInTracking`；之前调用过 `optOutTracking`（会一直记住）；调用了 `enableTracking(NO)` | 检查授权流程；`optOutTracking` 过的设备要调用 `optInTracking` 才恢复 |
| 调试模式里是 `ok`，正式模式下后台查不到 | 数据还在缓存里没到发送时机；或者看的是别的项目 | 等 15 秒或调用 `flush`；核对后台的项目和 `appId` 一致 |
| 事件时间不对 | 设备时钟不准 | SDK 收到服务器应答后会自动校准，之后的事件就对了 |

用 `http://` 的 `serverUrl` 会被 iOS 的 ATS 拦下，一直发不出去：一定要用 https。

## 17. 常见问题

**数据在哪里看？** 在 KazoePlus 后台查。客户端上报的数据和游戏服务器日志的数据在同一张事件表里，客户端上报的 `source` 列是 `client`。

**同一个玩家在多台设备上？** 设备 ID 各不相同，角色 ID 相同。按角色统计用 `#account_id`，按设备统计用 `#distinct_id`。

**`kp_app_install` 会重复报吗？** 同一台设备只报一次。卸载重装不会再报（设备 ID 存在 Keychain 里）；恢复到另一台手机算新设备。

**会影响游戏性能吗？** 调用线程上只做参数检查和复制属性，网络和磁盘操作都在后台队列里，不卡主线程。

**能在 App 扩展（Widget、通知扩展）里用吗？** 没有验证过，建议只在主 App 里用。

**同时接数数做对比？** 两个 SDK 各自初始化，你自己 track 的事件两边同名，预置属性（`#` 开头）两边也一样；自动采集的事件名不同（数数是 `ta_` 开头，KazoePlus 是 `kp_` 开头，比如 `ta_app_start` 对应 `kp_app_start`），对比时按名字对应一下。为了按设备、按角色也能对上，把数数 SDK 的设备 ID 用 `setDistinctId` 传给 KazoePlus（紧跟在 `init` 后面），玩家登录时两边都调用 `login`。数数的用户属性（`user_set` 等）在 KazoePlus 里没有对应，对比时排除。

**Unity、Cocos 游戏？** Unity 游戏用 [Unity 插件](unity-sdk.md)（里面已经带了这个 SDK，不要再单独引入）。Cocos 等其他引擎目前没有插件，要在 iOS 原生层（`AppDelegate`）里初始化，引擎侧通过各自的原生调用机制转过来。

**不想用 SDK？** 直接调用上报接口，见 [接口说明](api.md)。
