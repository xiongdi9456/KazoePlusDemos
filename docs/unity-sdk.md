# KazoePlus Unity SDK 接入说明

给 Unity 游戏用。只写 C#，一套接口在 iOS、Android、PC（Windows、macOS、Linux 独立包）和 Unity 编辑器里都能上报，游戏代码不用区分平台：

| 平台 | 做法 |
|---|---|
| iOS | 转给 [iOS SDK](ios-sdk.md)（插件里带着它的 xcframework），行为和直接接 iOS SDK 一样 |
| Android | 转给 [Android SDK](android-sdk.md)（插件里带着它的 AAR），行为和直接接 Android SDK 一样 |
| PC、编辑器 | C# 实现（插件里是编译好的 `KazoePlus.Core.dll`），缓存、重试、应答处理、授权、调试模式都和原生 SDK 一样；前后台的定义不同，见 §12 |
| WebGL、小游戏 | 不支持（网页游戏用 [JS SDK](js-sdk.md)） |

> **⚠️ 必须接入：归因渠道（[§7](#7-必须接入归因渠道)）。** 除了初始化和 `Login`，**发 iOS、Android 包的游戏**都必须在拿到归因结果（归因 SDK 的回调）时记一条 `attribution` 事件，并把 `media_source`、`campaign` 设成公共属性；自然量也要记。不接的话，后台按归因渠道看新增、留存、付费的报表全是空的。

**目录**

1. [接入前准备](#1-接入前准备)
2. [五分钟跑通](#2-五分钟跑通)
3. [安装插件](#3-安装插件)
4. [初始化](#4-初始化)
5. [基本概念](#5-基本概念)
6. [接口说明](#6-接口说明)
7. [**必须接入：归因渠道**](#7-必须接入归因渠道)
8. [属性值的类型和限制](#8-属性值的类型和限制)
9. [常见埋点场景](#9-常见埋点场景)
10. [自动采集的事件](#10-自动采集的事件)
11. [预置属性](#11-预置属性)
12. [各平台的差异](#12-各平台的差异)
13. [授权（欧盟玩家等）](#13-授权欧盟玩家等)
14. [调试和联调](#14-调试和联调)
15. [SDK 替你处理的事](#15-sdk-替你处理的事)
16. [上线前检查](#16-上线前检查)
17. [排查：数据没到](#17-排查数据没到)
18. [常见问题](#18-常见问题)

## 1. 接入前准备

**向我们要三样东西**（每个项目一套，我们从后台「项目设置 → 前后端接入信息 → 客户端接入信息」复制给你）：

| 东西 | 例子 | 说明 |
|---|---|---|
| 接收地址 `serverUrl` | `https://collect.example.com` | 只写到域名，SDK 自己拼 `/v1/track` |
| 项目标识 `appId` | `my_game_cn` | 区分项目 |
| 接入码 `clientKey` | 一串随机字符 | 会跟着游戏发出去，不是密码，只用来认出项目；但只给你们用，不要公开贴出来 |

**兼容性**：

- **Unity**：2021.3 及以上（2021.3、Unity 6 实际验证过），Mono 和 IL2CPP 都行，Managed Stripping Level 开到 High 也不用额外配置。
- **手机系统**：iOS 15 及以上、Android 5.0（API 21）及以上（实际下限还受你的工程设置限制）。
- **依赖**：没有任何第三方依赖（不用 Newtonsoft.Json、SQLite 插件），不会和你工程里已有的库冲突。

**你拿到的文件**：发布包 `kazoeplus-sdk-<版本>.zip` 解压后的 `unity/com.kazoeplus.sdk-<版本>.tgz`。

**接入的步骤**：安装插件（§3）→ 在第一个场景里初始化（§4）→ 玩家登录时调用 `Login`（§6）→ **拿到归因结果时记归因渠道（§7，iOS、Android 包必须接入）** → 在游戏里埋自己的事件（§6、§9）→ 打开调试模式逐个验证事件（§14）→ 关掉调试模式上线（§16）。

## 2. 五分钟跑通

先用最少的代码确认能连上、数据能被接收，再慢慢埋点。编辑器里点 Play 就能验证，不用打包。

1. 按 §3 安装插件。
2. 在第一个场景里建一个空 GameObject，挂上下面这个脚本，**先打开调试模式和日志**：

   ```csharp
   using System.Collections.Generic;
   using KazoePlusSdk;
   using KazoePlusSdk.Core;
   using UnityEngine;

   public class KazoePlusBoot : MonoBehaviour
   {
       void Awake()
       {
           KazoePlus.Init(new KPConfig("your_app_id", "your_client_key", "https://collect.example.com")
           {
               Debug = true,       // 联调用：每条立即发送、服务端当场校验，数据不入库
               EnableLog = true,   // 打印 SDK 的日志
           });
           KazoePlus.Track("hello_kazoeplus", new Dictionary<string, object> { ["from"] = "quick_start" });
       }
   }
   ```

3. 点 Play，在 Unity 的 Console 里看到下面这几行就说明通了（`kp_app_install`、`kp_app_start` 是 SDK 自动采集的）：

   ```
   [KazoePlus] 调试：kp_app_install → ok
   [KazoePlus] 调试：kp_app_start → ok
   [KazoePlus] 调试：hello_kazoeplus → ok
   ```

   停止 Play 时还会看到 `kp_app_end → ok`。没看到的话，看 [§17 排查](#17-排查数据没到)。

4. 跑通后删掉 `hello_kazoeplus` 这一行，按 §6、§9 埋正式的事件，**iOS、Android 包的归因渠道（§7）必须接入**。**上线前把 `Debug` 改回 `false`**（调试模式的数据不入库）。

## 3. 安装插件

插件是一个 UPM 包（包名 `com.kazoeplus.sdk`）。两种装法，选一种：

- **在 Package Manager 里装**：Window → Package Manager → 左上角 `+` → Add package from tarball…，选 `com.kazoeplus.sdk-<版本>.tgz`。Unity 会在 `Packages/manifest.json` 里记下这个文件的路径，所以 tgz 要放在一个固定的地方；团队里其他人拉下工程时，他们的电脑上也要有这个文件。
- **放进工程里一起提交（推荐团队用）**：把 tgz 放进工程，比如 `<工程>/LocalPackages/com.kazoeplus.sdk-1.0.0.tgz`，在 `Packages/manifest.json` 的 `dependencies` 里加一行（路径相对 `Packages` 目录）：

  ```json
  "com.kazoeplus.sdk": "file:../LocalPackages/com.kazoeplus.sdk-1.0.0.tgz"
  ```

  团队里每个人拉下代码就能用，不用各自去 Package Manager 里加。

**升级插件**：换成新版本的 tgz，改 `manifest.json` 里的文件名（或者在 Package Manager 里移除旧的、再按 tarball 装新的）。缓存在设备上、还没发出去的数据升级后照常发。

包里同时带着这份说明和其他平台的说明（`Documentation~/`，Unity 不会导入这个目录）。

装好后**不用改 Xcode 工程、Gradle 文件**：

- **iOS**：原生 SDK 的 xcframework（静态库）链接进 UnityFramework；用到的系统框架（Security、Network、CoreTelephony、UIKit）在插件里声明好了，`libsqlite3`、`libz` 和隐私清单（`PrivacyInfo.xcprivacy`，放在 `KazoePlus.bundle` 里）由插件在导出 Xcode 工程之后自动加上。不需要申请任何权限，也不需要在 Info.plist 里加说明，不需要 App Tracking Transparency 授权。
  - **构建 iOS 前要先把平台切到 iOS**（File → Build Settings → iOS → Switch Platform）；命令行批处理构建要加 `-buildTarget iOS`。没切的话构建会在开始前失败，并提示这一条（插件的编辑器脚本要按 iOS 平台编译，才能改导出的 Xcode 工程）。
  - 导出的 Xcode 工程的 Xcode 版本要求见 [iOS SDK 接入说明 §1](ios-sdk.md#1-接入前准备)；工程开着 bitcode 时要关掉（Build Settings → Enable Bitcode 设成 No）。
- **Android**：AAR 里带了两条权限声明（`INTERNET`、`ACCESS_NETWORK_STATE`，都是普通权限，不弹窗）和混淆规则，Unity 构建时自动合并，开了 Minify 也不用配置。
  - `serverUrl` 要用 https（Android 9 以后默认禁止明文 http）。接收地址的证书不要用 Let's Encrypt：Android 7.0 及以下的系统不认它现在用的根证书（我们提供的正式接收地址已经满足这两点）。
- **PC**：不用任何配置。

**已经在原生层接了 iOS、Android SDK？** 插件里已经带了它们，不要再单独引入原生 SDK（会有重复的类，构建失败）。改成只用插件，在 C# 里初始化。

## 4. 初始化

在第一个场景里某个脚本的 `Awake` 里**尽早调用一次**，**要在 Unity 主线程上调用**，其他方法都要在它之后调用。

```csharp
using KazoePlusSdk;
using KazoePlusSdk.Core;   // KPConfig、KPAutoTrack 在这里

public class KazoePlusBoot : MonoBehaviour
{
    void Awake()
    {
        KazoePlus.Init(new KPConfig("your_app_id", "your_client_key",
            "https://collect.example.com")      // 接收地址，不带 /v1/track
        {
            Debug = false,                      // 调试模式，见 §14。上线前必须是 false
            EnableLog = false,                  // 打印 SDK 的日志
            RequireConsent = false,             // 需要玩家同意之后才采集，见 §13
            AutoTrack = KPAutoTrack.All,        // 自动采集，见 §10
            FlushIntervalMs = 15000,            // 每隔多少【毫秒】发送一次
            FlushBulkSize = 30,                 // 攒够多少条就发送
            DistinctId = null,                  // 游戏自己内部的设备 ID；没有就不设，见 §5
        });
    }
}
```

### 配置项

| 配置项 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `appId`（构造函数） | `string` | 必填 | 项目标识 |
| `clientKey`（构造函数） | `string` | 必填 | 接入码 |
| `serverUrl`（构造函数） | `string` | 必填 | 接收地址，只写到域名（不带 `/v1/track`）。要用 https |
| `Debug` | `bool` | `false` | 调试模式：每条事件立即单独发送，服务端当场校验并返回结果，**数据不入库**。见 §14 |
| `EnableLog` | `bool` | `false` | 打印 SDK 的日志（在哪里看见 §12） |
| `RequireConsent` | `bool` | `false` | 打开后，调用 `OptInTracking()` 之前什么都不采集、不上报。见 §13 |
| `AutoTrack` | `KPAutoTrack` | `KPAutoTrack.All` | 自动采集哪些事件：`Install`、`Start`、`End` 可以用 `\|` 组合，`None` 全关。见 §10 |
| `FlushIntervalMs` | `long`（**毫秒**） | `15000` | 定时发送的间隔，所有平台都是毫秒。不是正数时用默认值；小于 1 秒按 1 秒算 |
| `FlushBulkSize` | `int` | `30` | 缓存里攒够这么多条就立即发送。小于 1 时用默认值 |
| `DistinctId` | `string` | 不填 | 设备 ID。做法 A（游戏有自己内部的设备 ID）时填上，从第一条事件起就用它，并保存下来；不填（`null` 或空字符串）用 SDK 生成的。见 §5「设备 ID 要和游戏服务器用同一套」 |

`#app_version` 不用配置：iOS、Android 上原生 SDK 从 App 的版本号取，PC 和编辑器上取 Player Settings 里的 Version（`Application.version`），三处是同一个值。

### 规则

- **在主线程上调用 `Init`**：在别的线程上调用会被忽略，并警告 `Init 要在 Unity 主线程上调用，这次 Init 被忽略`。
- **只认第一次**：再次调用 `Init` 会被忽略（打开日志时提示一次），以第一次为准。切场景时重复调用没关系。
- **`Init` 之前的调用被忽略**：在 `Init` 之前（或者 `Init` 因为三个必填项有空的而没成功时）调用其他方法，什么都不做，并且**不管开没开日志**都会在 Unity 的 Console 里警告一次：`还没有 Init（或者 Init 没成功），xxx 被忽略。请先调用 KazoePlus.Init`。
- **除了 `Init`，其他方法任意线程都能调用**。SDK 在调用的线程上只做参数检查、复制属性、记下时间，网络和磁盘操作都在 SDK 自己的后台线程里做，不占 Unity 主线程。
- **不会抛异常、不会让游戏崩溃**：参数不对时只在打开日志时提示，这次调用被忽略。
- **不要在 `[RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]` 阶段调用 `Init`**：编辑器里插件在这个阶段清理上一次 Play 留下的状态，同一阶段的回调谁先谁后不保证。放在 `Awake`、`Start` 或者更晚的 `RuntimeInitializeOnLoadMethod` 阶段（比如 `BeforeSceneLoad`）都可以。
- **Unity 游戏通常在第一个场景里才初始化**，这时游戏已经在前台：iOS、Android SDK 会把这一刻当作冷启动，照常报 `kp_app_start`，不会漏。
- **`Init` 之后紧接着调用的 `SetDistinctId`、`Login`、`SetSuperProperties` 对启动事件也生效**：启动事件推迟记，iOS 上记在这一帧的脚本之后，Android 和 PC 上在 `Init` 之后 1 秒（在那之前有 `Track`、`Flush` 或退到后台时提前）；时间都是 `Init` 的时间，不会排在 `Init` 之后上报的事件后面。所以如果启动时就知道角色 ID、渠道这些，**紧跟在 `Init` 后面、第一次 `Track` 之前设置**，启动事件也会带上。

## 5. 基本概念

**事件**：玩家做了一件事，比如登录、升级、充值。每个事件有一个**事件名**（比如 `level_up`）和一组**属性**（比如 `level: 3`）。一次 `Track` 上报一条事件。

**属性**：描述这次事件的键值对。属性分三种，**同名时后者覆盖前者**：

1. **预置属性**：SDK 自动采集的设备、系统信息，都以 `#` 开头，比如 `#os_version`、`#device_model`。见 §11。
2. **公共属性**：用 `SetSuperProperties` 设置，之后每条事件都自动带上，比如区服、渠道。会保存在设备上，下次启动还在。
3. **事件属性**：`Track` 时传的属性，只对这一条事件有效。

**设备 ID（`#distinct_id`）**：标识一台设备。默认由 SDK 第一次启动时生成一个随机 ID 并保存。保存在哪、什么时候会变：

| 平台 | 保存在 | 什么时候变 |
|---|---|---|
| iOS | Keychain | 卸载重装**不变**；恢复到另一台手机时生成新的 |
| Android | App 的私有存储 | 卸载、清除应用数据后重新生成 |
| PC | `Application.persistentDataPath/KazoePlus/` 下 | 删掉这个目录后重新生成 |
| 编辑器 | `Application.persistentDataPath/KazoePlus-Editor/` 下 | 同上；和本机的独立包不是同一个 ID |

游戏有自己内部的设备 ID 时（做法 A），在初始化配置里用 `DistinctId` 传进来，SDK 就用它（并保存）。每条事件都带。

**设备 ID 要和游戏服务器用同一套（重要）**：游戏服务器也会往 KazoePlus 上报事件，每条都带 `#distinct_id`。客户端和服务器报的设备 ID **必须是同一个值**，否则同一台设备在后台会被当成两台，按设备算的新增、留存、付费都对不上。两种做法选一种，**整个项目统一，不能混用**：

- **做法 A**：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK。
- **做法 B**：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器。

具体怎么做：

| 做法 | 适合 | 客户端怎么做 | 游戏服务器怎么做 |
|---|---|---|---|
| **做法 A** | 游戏有自己内部的设备 ID（游戏自己生成，或者接入的其他 SDK 生成），游戏服务器也在用它 | 初始化时把它填进配置项 `DistinctId`，从第一条事件（包括启动事件）起就用它 | 照常用这个设备 ID |
| **做法 B** | 游戏自己没有设备 ID | 配置项 `DistinctId` 不填；初始化之后用 `GetDistinctId` 读出来，发给游戏服务器（比如放在登录请求里） | 用客户端发来的这个 ID 填 `#distinct_id` |

做法 A 的设备 ID 要在初始化之前拿到。只能在初始化之后才拿到时，拿到后马上调用 `SetDistinctId`；在那之前的事件（包括启动事件）用的是 SDK 生成的 ID，和服务器对不上。所以尽量在初始化之前拿到。

**角色 ID（`#account_id`）**：标识一个玩家角色。玩家登录（选好角色）后调用 `Login` 设上，之后每条事件都带，**会保存下来**，下次启动自动带上，直到调用 `Logout`。没登录时事件里没有这个字段。

按设备统计（新增设备、设备留存）用 `#distinct_id`，按角色统计（付费、角色留存）用 `#account_id`。

**一条事件最终发出去的样子**（你不需要自己拼，这里只是帮助理解）：

```json
{
  "#type": "track",
  "#event_name": "level_up",
  "#time": "2026-12-01 10:15:30.123",
  "#uuid": "0b2c1e7a-9d1f-4c55-8a1e-2f7a3c5d6e8f",
  "#distinct_id": "6f7dfab7-730d-41b9-9f15-0b259dbb7324",
  "#account_id": "R-1001",
  "properties": {
    "#lib": "Android", "#lib_version": "1.0.0", "#os": "Android", "#os_version": "14",
    "#device_model": "Pixel 7", "#zone_offset": 8,
    "server_id": 12,
    "level": 3
  }
}
```

（`properties` 里实际还有其他预置属性，这里省略了。）`#time` 是事件发生时的设备本地时间（已经按服务器时间校准过），`#zone_offset` 是设备时区（相对 UTC 的小时数），`#uuid` 是这条事件的唯一标识（重发时不变，服务端按它去重）。

## 6. 接口说明

都是 `KazoePlusSdk.KazoePlus` 的静态方法。

### Track：上报一条事件

```csharp
public static void Track(string eventName)
public static void Track(string eventName, IDictionary<string, object> properties)
```

```csharp
KazoePlus.Track("level_up", new Dictionary<string, object>
{
    ["level"] = 3,
    ["stage"] = "1-4",
    ["items"] = new List<object> { "sword", "shield" },
    ["finished_at"] = DateTime.Now,
});
KazoePlus.Track("open_shop");
```

- `eventName`：事件名，不能为空。建议用小写字母、数字、下划线，字母开头，最长 50 个字符（见 §8 的命名规则）。
- `properties`：事件属性，可以传 `null`。值的类型见 §8。
- 调用时 SDK 就把属性复制一份，之后你再改自己的字典不影响这条事件。
- 事件先存进本地缓存，按 `FlushIntervalMs` / `FlushBulkSize` 批量发送，不是每条都立即发（调试模式除外）。
- 事件名为空、属性里有不支持的值（§8）、整条超过 64 KiB 时，这条事件被丢弃（打开日志时有提示，会说是哪个属性的问题）。

### Login / Logout：角色登录、登出

```csharp
public static void Login(string accountId)
public static void Logout()
```

- `Login`：玩家登录、**选好角色之后**调用，参数是角色 ID（不能为空）。之后每条事件都带 `#account_id`。会保存下来，下次启动自动带上，**不用每次启动都调用**（调用也没关系）。
- 切换角色：直接用新的角色 ID 再调用一次 `Login`，不需要先 `Logout`。
- `Logout`：玩家登出（回到登录界面、切换账号）时调用，之后的事件不再带 `#account_id`。
- 角色 ID 用你们游戏里唯一标识一个角色的 ID。如果同一个账号在不同区服有不同角色，用角色 ID（或者"区服 ID + 角色 ID"拼起来）而不是账号 ID。

### SetDistinctId / GetDistinctId：设备 ID

```csharp
public static void SetDistinctId(string distinctId)
public static string GetDistinctId()
```

- `GetDistinctId`：读当前的设备 ID（配置项 `DistinctId` 传进来的、`SetDistinctId` 设的，或者 SDK 生成的）。用 §5 的做法 B 时，用它读出来发给游戏服务器。还没 `Init` 时返回空字符串。
- `SetDistinctId`：初始化之后换设备 ID。游戏自己内部的设备 ID 在初始化之前就能拿到时，用配置项 `DistinctId`，不用调用它；只有初始化之后才拿到时才用它，拿到后马上调用。参数不能为空，设置后会保存下来，之后每条事件都用它。
- 设备 ID 一定要和游戏服务器用同一套，见 §5「设备 ID 要和游戏服务器用同一套」。

### SetSuperProperties / UnsetSuperProperty / ClearSuperProperties：公共属性

```csharp
public static void SetSuperProperties(IDictionary<string, object> properties)
public static void UnsetSuperProperty(string name)
public static void ClearSuperProperties()
```

```csharp
KazoePlus.SetSuperProperties(new Dictionary<string, object> { ["server_id"] = 12, ["channel"] = "taptap" });
KazoePlus.UnsetSuperProperty("server_id");
KazoePlus.ClearSuperProperties();
```

- `SetSuperProperties`：**合并**到已有的公共属性里（同名的覆盖，其他的保留），不是整个替换。之后每条事件都带上。会保存下来，下次启动还在。
- `UnsetSuperProperty`：删掉一个公共属性。
- `ClearSuperProperties`：删掉全部公共属性。
- 属性里有不支持的值时，这次调用整个作废，原来的公共属性不变。
- 适合放公共属性的：区服、渠道、玩家的 VIP 等级、AB 实验分组这类"一段时间内不变、每条事件都想带"的信息。变了就再调用一次覆盖。
- **归因渠道 `media_source`、`campaign` 也是公共属性，iOS、Android 包必须接入（PC 包不接入）**，但不在启动时设：要等归因 SDK 回调给出结果后再用 `SetSuperProperties` 设，并记一条 `attribution` 事件（自然量也记，`media_source` 写 `organic`），写法见 [§7](#7-必须接入归因渠道)。拿不到归因时什么都别设，不要先填 `""`、`unknown` 这类占位值。

### Flush：立即发送

```csharp
public static void Flush()
```

把缓存里的事件立即发出去。一般不用调用：SDK 会定时发、攒够条数发、退到后台（手机）或退出（PC）时发。只在你明确知道接下来游戏可能被杀掉时调用一下。

### EnableTracking：暂停、恢复采集

```csharp
public static void EnableTracking(bool enabled)
```

暂停期间的 `Track` 直接丢弃（不缓存）；已经缓存的照常发送。**不保存**：游戏重启后恢复成采集状态。要永久停止某个玩家的采集，用 `OptOutTracking()`（§13）。

### OptOutTracking / OptInTracking：玩家拒绝、同意采集

```csharp
public static void OptOutTracking()
public static void OptInTracking()
```

见 §13。

### Version：SDK 版本

```csharp
KazoePlus.Version   // "1.0.0"
```

## 7. 必须接入：归因渠道

> **发 iOS、Android 包的游戏都必须接入这一章，不是可选的。** **PC 包（Windows、macOS、Linux）不接入**：PC 上的归因 SDK（比如 AppsFlyer 的 Native PC）只负责上报，不像手机那样给客户端回调归因结果，所以客户端拿不到归因，按下面的「拿不到归因时」什么都不做。归因的代码只在 iOS、Android 上调用（用 `#if UNITY_IOS || UNITY_ANDROID` 包起来，或者只在归因 SDK 的回调里调用）。 拿到归因结果时，要把归因渠道写进公共属性 `media_source`（必填）、`campaign`，并记一条 `attribution` 事件；**自然量也要记**（`media_source` 写 `organic`）。
>
> 不接的话，后台按"归因渠道"（买量来源）看新增、留存、付费的报表全是空的，没法评估买量效果。上线前检查（§16）里有这一项。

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

```csharp
void OnAttributionResult(AttributionResult result)   // 回调名、参数类型换成你的归因 SDK 的
{
    if (!result.isFirstLaunch) return;                // 只写第一次
    if (string.IsNullOrEmpty(result.mediaSource)) return;   // 拿不到归因就不设
    var props = new Dictionary<string, object>
    {
        ["media_source"] = result.mediaSource.ToLowerInvariant(),   // 自然量传 "organic"
    };
    if (result.campaign != null) props["campaign"] = result.campaign.ToLowerInvariant();
    KazoePlus.SetSuperProperties(props);
    KazoePlus.Track("attribution", props);
}
```

`result.mediaSource`、`result.campaign`、`result.isFirstLaunch` 是占位名，从你接的归因 SDK 里取（比如 AppsFlyer 的转化数据回调、Singular 的设备归因回调）。我们的文档不写各家归因 SDK 的具体代码。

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
| `string`、`char` | 字符串 | `"1-4"` |
| 整数（`int`、`long`、`short`、`byte`、`uint`、`ulong` 等） | 整数 | `3`、`10000000000L` |
| 浮点数（`float`、`double`、`decimal`） | 数字 | `9.99` |
| `bool` | 布尔 | `true` |
| `null` | `null` | `null` |
| `DateTime` | 字符串，格式 `YYYY-MM-DD HH:MM:SS.mmm`。`Utc` 的会换成设备本地时间 | `2026-12-01 10:15:30.123` |
| `DateTimeOffset` | 字符串，同上格式（按它自己的时区） | — |
| `IList`（数组、`List<T>`） | 数组，元素也按这张表转换 | `new List<object> { 1, "two" }` |
| `IDictionary<string, object>`（键是字符串的字典） | 对象，可以嵌套 | `new Dictionary<string, object> { ["id"] = 1001 }` |

**不支持的值**：其他类型的对象（自定义类、`Vector3`、枚举等）、`NaN`、无穷大、循环引用、嵌套超过 32 层。属性里有这些值时，**这条事件整条丢弃**，打开日志时会说是哪个属性。`Vector3` 这类要自己拆成数字，枚举用 `.ToString()` 或转成 `int`。

### 名字的规则

- **事件名、属性名**：字母开头，只含字母、数字、下划线，最长 50 个字符。建议全用小写加下划线，比如 `level_up`、`item_id`。
- 正式模式下 SDK 不检查名字，照样上报；但服务端入库时**事件名和顶层属性名统一转成小写**，属性名里的点号换成下划线。所以 `LevelUp` 和 `levelup` 会被当成同一个事件，别靠大小写区分。调试模式会检查名字，不合规的打提示（§14）。
- **不要用 `#` 开头的属性名**：那是预置属性的前缀。你传的同名属性会覆盖 SDK 采集的预置属性。
- **不要用 `kp_` 开头的事件名**：那是自动采集事件的前缀。

### 大小

- 一条事件（连同所有属性）序列化后最多 **64 KiB**，超过的在本地丢弃。
- 属性的个数没有硬性限制，但建议一条事件几十个以内。长文本（聊天内容、完整的日志）不要放进属性。

## 9. 常见埋点场景

下面是常见的写法，事件名、属性名按你们自己的埋点方案来。**归因渠道不在这里，见 [§7](#7-必须接入归因渠道)，iOS、Android 包必须接入。**

**启动时设置公共属性**：

```csharp
KazoePlus.Init(config);
// 紧跟在 Init 后面：启动事件也会带上
KazoePlus.SetSuperProperties(new Dictionary<string, object> { ["channel"] = "taptap" });
// 归因渠道 media_source / campaign 不在这里设：等归因 SDK 回调，见 §7（iOS、Android 包必须接入）
```

**玩家登录、选服、选角色**：

```csharp
void OnRoleSelected(int serverId, string roleId, int roleLevel)
{
    KazoePlus.Login(roleId);                                                          // 之后每条事件都带 #account_id
    KazoePlus.SetSuperProperties(new Dictionary<string, object> { ["server_id"] = serverId }); // 之后每条事件都带区服
    KazoePlus.Track("role_login", new Dictionary<string, object> { ["role_level"] = roleLevel });
}
```

**切换角色、退出登录**：

```csharp
void OnSwitchRole(string newRoleId)
{
    KazoePlus.Login(newRoleId);          // 直接用新角色 ID 再 Login
}

void OnLogout()
{
    KazoePlus.Track("role_logout");      // 先记事件（这条还带着角色 ID）
    KazoePlus.Logout();
    KazoePlus.UnsetSuperProperty("server_id");
}
```

**充值**：

```csharp
KazoePlus.Track("pay_success", new Dictionary<string, object>
{
    ["order_id"] = "20261201-000123",
    ["product_id"] = "gem_pack_6",
    ["amount"] = 6.0,
    ["currency"] = "CNY",
    ["pay_channel"] = "appstore",
});
```

**关卡**：

```csharp
KazoePlus.Track("stage_end", new Dictionary<string, object>
{
    ["stage_id"] = "1-4",
    ["result"] = "win",          // win / lose / quit
    ["duration_sec"] = 95,
    ["stars"] = 3,
    ["used_items"] = new List<object> { "potion", "bomb" },
});
```

**新手引导**：

```csharp
KazoePlus.Track("guide_step", new Dictionary<string, object> { ["step"] = 5, ["step_name"] = "first_summon" });
```

**游戏内主动退出（手机）**：

```csharp
KazoePlus.Track("game_quit");
KazoePlus.Flush();   // 尽量在被杀掉前发出去
Application.Quit();
```

PC 上 `Application.Quit()` 会触发 `OnApplicationQuit`，SDK 自己会记 `kp_app_end` 并尽力发送，不用另外 `Flush`。

**在后台线程里上报**（比如网络回调里）：除了 `Init`，其他方法都可以直接在后台线程里调用，不用切回主线程。

## 10. 自动采集的事件

SDK 自动上报下面三个事件，不用你写代码。可以用配置项 `AutoTrack` 分别关掉。

| 事件 | iOS、Android | PC、编辑器 | 带的属性 |
|---|---|---|---|
| `kp_app_install` | 这台设备第一次启动 | 第一次启动 | — |
| `kp_app_start` | 冷启动、从后台回到前台 | 启动（`Init` 时） | `#resume_from_background`：是否从后台回来（PC 上总是 `false`） |
| `kp_app_end` | 退到后台 | 退出游戏（编辑器里是停止 Play） | `#duration`：手机上是这次在前台的秒数，PC 上是从启动到退出的秒数 |

手机上的细节和原生 SDK 一样，见 [iOS §10](ios-sdk.md#10-自动采集的事件)、[Android §10](android-sdk.md#10-自动采集的事件)。PC 上为什么只有退出才算结束，见 §12。

自动采集的事件名都以 `kp_` 开头，和数数的 `ta_app_install`、`ta_app_start`、`ta_app_end` 一一对应。

## 11. 预置属性

每条事件都自动带下面这些属性，不用你传：

| 属性 | 类型 | 说明 | iOS / Android | PC、编辑器 |
|---|---|---|---|---|
| `#lib` | 字符串 | SDK 类型 | `iOS` / `Android` | `Unity` |
| `#lib_version` | 字符串 | SDK 版本 | `1.0.0` | `1.0.0` |
| `#os` | 字符串 | 操作系统 | `iOS` / `Android` | `Windows`、`macOS`、`Linux` |
| `#os_version` | 字符串 | 系统版本 | `18.2` / `14` | `10.0.22631`、`14.5.0` 等 |
| `#device_model` | 字符串 | 机型 | `iPhone16,2` / `Pixel 7` | `SystemInfo.deviceModel` |
| `#manufacturer` | 字符串 | 厂商 | `Apple` / `Google` | 不带 |
| `#app_version` | 字符串 | 游戏版本（Player Settings 的 Version） | `2.3.0` | `2.3.0` |
| `#bundle_id` | 字符串 | 包名（Player Settings 的 Bundle Identifier） | `com.example.mygame` | 同左 |
| `#network_type` | 字符串 | 网络类型：`WIFI`、`2G`～`5G`、`NONE`、`UNKNOWN` | `WIFI` | 不带 |
| `#screen_width`、`#screen_height` | 数字 | 分辨率（像素） | 屏幕分辨率 | 显示器分辨率 |
| `#system_language` | 字符串 | 系统语言 | `zh-Hans-CN` / `zh-CN` | `zh-CN` |
| `#zone_offset` | 数字 | 设备时区相对 UTC 的小时数，可以是小数 | `8` | `8` |

iOS、Android 上的 `#lib` 是 `iOS` / `Android`，和直接接原生 SDK 的游戏一致，查询时不用区分是不是 Unity 游戏。

另外 `kp_app_start` 带 `#resume_from_background`，`kp_app_end` 带 `#duration`（§10）。不采集 IDFA、Android ID、广告 ID、硬件序列号、MAC 地址、运营商和位置。预置属性的名字和数数一样，同时接数数时可以直接对照。

## 12. 各平台的差异

**iOS、Android**：走原生 SDK，前后台、缓存、重试等行为和原生 SDK 的接入说明完全一样。日志（`EnableLog`）也是原生 SDK 打的：

- iOS：Xcode 控制台里看（`os_log`，搜索 `KazoePlus`）。
- Android：Logcat 里筛选标签 `KazoePlus`。
- 插件自己的提示（比如还没 `Init`、属性不支持）在 Unity 的日志里（Android 上是 Logcat 的 `Unity` 标签）。

**PC（Windows、macOS、Linux）**：只有退出游戏算一次结束，**最小化、切到别的窗口都不算退到后台**。PC 玩家经常切窗口，按切窗口算会把一局拆成很多段；而且 Unity 在 PC 上分不清最小化和切窗口。所以 PC 上一次启动只有一对 `kp_app_start` / `kp_app_end`，`#duration` 是整局的时长（含切出去的时间）。**和数数对比 PC 上的时长时注意这个口径**：数数按它自己的前后台定义算，两边会不一样。

- 退出时记 `kp_app_end` 并尽力发送，最多等 2 秒，不卡退出；没发完的留在本地，下次启动接着发。
- 进程被强制结束（任务管理器、崩溃）时没有 `kp_app_end`。
- 缓存和状态在 `Application.persistentDataPath/KazoePlus/` 下（普通文件，不写注册表、不用 PlayerPrefs）。
- 日志在 Unity 的日志里（Player.log），前缀 `[KazoePlus]`。

**Unity 编辑器**：行为和 PC 一样，点 Play 就照常上报，方便联调；停止 Play 算退出。

- 编辑器的数据放在 `Application.persistentDataPath/KazoePlus-Editor/`，和正式包分开（Windows、macOS 上编辑器和本机跑的独立包的 `persistentDataPath` 是同一个目录），所以编辑器和本机独立包的设备 ID 也不同。
- 关掉了域重载（Enter Play Mode Options）也没关系，每次 Play 照常 `Init`、报 `kp_app_start` / `kp_app_end`。
- **建议编辑器里打开 `Debug`**（数据不入库，见 §14），免得开发时的数据混进正式数据：

  ```csharp
  Debug = Application.isEditor || UnityEngine.Debug.isDebugBuild,
  ```

  如果编辑器里干脆不想上报，可以用 `#if UNITY_EDITOR` 跳过 `Init`（之后的调用都会被忽略，只有一条"还没有 Init"的警告）。

## 13. 授权（欧盟玩家等）

SDK 不会替你弹授权框，要不要征求同意、怎么征求，是你们的合规流程（国内渠道上架要求的"同意隐私政策之前不采集"也可以用这个）。SDK 提供三个开关：

- **`RequireConsent = true`**：在调用 `OptInTracking()` 之前，什么都不采集、不上报，连自动采集也不做（`kp_app_install` 在同意之后的下一次启动时报）。
- **`OptInTracking()`**：玩家同意时调用。同意会保存下来，下次启动不用再问。
- **`OptOutTracking()`**：玩家拒绝（或者在设置里撤回同意）时调用。会清空本地还没发出去的数据、删掉保存的角色 ID，之后什么都不采集、不上报，**下次启动也是**；设备 ID 保留，玩家以后改为同意（再调用 `OptInTracking()`）时还是同一台设备。

典型流程：

```csharp
KazoePlus.Init(new KPConfig("...", "...", "...") { RequireConsent = needsConsent });

// 你们自己的隐私弹窗
privacyDialog.OnAgree += () => KazoePlus.OptInTracking();
privacyDialog.OnDecline += () => KazoePlus.OptOutTracking();
```

已经同意或拒绝过的玩家，SDK 记得他的选择，不用每次启动都调用；每次启动都调用同样的选择也没关系。

## 14. 调试和联调

**调试模式**（`Debug = true`）是联调用的：

- 每条事件**立即单独发送**，服务端当场校验并把结果返回给 SDK，**数据不入库**，不会污染正式数据。
- SDK 在本地检查事件名和属性名（§8 的规则），不合规的打提示，事件照样发送。
- 调试模式下的事件只放在内存里，不写进本地缓存；之前缓存的正式数据也不会在调试模式下发出去，关掉调试之后照常发。
- 每个项目每分钟最多 60 次请求，只在联调时用。

**步骤**：

1. 初始化时打开 `Debug = true` 和 `EnableLog = true`。
2. 先在编辑器里 Play，把每个自定义事件都触发一遍，在 Console 里看结果：

   ```
   [KazoePlus] 调试：level_up → ok
   [KazoePlus] 调试（名字不合规）：事件名 Level-Up：要以字母开头，只含字母、数字、下划线，最长 50 个字符
   [KazoePlus] 调试（有问题）：boss_kill → future_time 2026-12-03 10:00:00.000
   ```

3. 再在真机（iOS、Android 各一台）上跑一遍：这时结果在原生日志里（§12）。
4. 每条都是 `ok` 就说明格式没问题。最后把 `Debug` 改回 `false`。

**服务端的结果**：

| 结果 | 含义 | 怎么办 |
|---|---|---|
| `ok` | 校验通过 | — |
| `future_time` | 事件时间比服务器时间晚一天以上 | 设备时钟快了很多。SDK 拿到服务器时间后会自动校准，一般只在第一次启动时出现 |
| `bad_time` | 事件时间格式不对或早于 2000 年 | 设备时钟严重不准 |
| `too_large` | 这一条超过 64 KiB | 减少属性、去掉长文本 |
| `missing_field`、`not_object` | 缺字段、格式不对 | 用 SDK 不会出现；出现了请联系我们 |

其他日志的含义见 §17。

## 15. SDK 替你处理的事

- **缓存和批量发送**：事件先存在本地（手机上是原生 SDK 的 SQLite，PC 上是 `persistentDataPath` 下的文件），每 `FlushIntervalMs`、攒够 `FlushBulkSize` 条、退到后台（手机）或退出（PC）时批量发送（每批最多 100 条，gzip 压缩）。
- **重试**：网络错误、服务端临时出错时保留数据、退避重试（15 秒起，每次翻倍，最长 10 分钟）。服务端确认收到才从缓存里删。
- **接入码不对（401）、被限流（429）**：按服务端的要求等一段时间再发（最长 1 小时），重启后照样等，不会每次启动都先撞一次。
- **缓存上限**：最多缓存 1 万条、7 天，超出时丢最旧的。
- **磁盘写不进去**：退回内存，不报错（这时没发出去的数据在进程退出后就没了）。
- **PC 上状态文件一时读不了**（被杀毒软件、备份软件占着，或权限不对）：SDK 不知道玩家之前有没有拒绝过采集，所以先不采集、不上报，也不覆盖原文件；每次定时发送时重试，读到后恢复。这期间 `GetDistinctId()` 返回的是临时 ID，读到文件后会换回原来的。如果你在启动时把设备 ID 传给自己的服务器，遇到这种情况两边会对不上，可以晚一点再取。
- **请求卡住**：一次请求（连同读应答）超过 30 秒就放弃，按网络错误退避重试。
- **时钟不准**：按服务器时间校准 `#time`。
- **去重**：每条事件有唯一的 `#uuid`，重试时不变，服务端按它去重，不会重复入库。
- **代码裁剪**：对外接口标了 `[Preserve]`，PC 上要用的 `HttpClientHandler` 由插件在构建时生成的 link.xml 保住，Managed Stripping Level 调高也不用自己写 link.xml；插件不用反射。
- **服务端要求暂停**：极少数情况下（比如客户端出了严重问题）我们会让 SDK 暂停采集一段时间，SDK 自动遵守，到期后恢复，不用你处理。

## 16. 上线前检查

- [ ] `Debug` 是 `false`（编辑器里联调用的配置别带进正式包）。
- [ ] `serverUrl`（https）、`appId`、`clientKey` 是正式环境的值（不是测试项目的）。
- [ ] `Init` 在第一个场景里、主线程上调用；Console 里没有"还没有 Init"的警告。
- [ ] 设备 ID 和游戏服务器是同一套（§5）：用做法 A 的，初始化时传入了游戏自己内部的设备 ID；用做法 B 的，把 KazoePlus SDK 生成的设备 ID 读出来发给了游戏服务器。用调试模式核对一次，客户端和服务器报的 `#distinct_id` 是同一个值。
- [ ] **iOS、Android 包的归因渠道已接入（§7）**：拿到归因结果时把 `media_source`（转小写，自然量写 `organic`）、`campaign` 设成了公共属性，并记了 `attribution` 事件；用调试模式确认 `attribution` 的结果是 `ok`；拿不到归因时什么都没写（没有传 `""`、`unknown` 这类占位值）。
- [ ] 玩家登录（选好角色）后调用了 `Login`，登出时调用了 `Logout`，切换角色时用新的角色 ID 调用了 `Login`。
- [ ] 区服、渠道这类信息设成了公共属性，切换时更新了。
- [ ] 需要征求同意的地区（或渠道）打开了 `RequireConsent`，并且在玩家同意时调用了 `OptInTracking()`、拒绝时调用了 `OptOutTracking()`。
- [ ] 用调试模式把每个自定义事件都发一遍，结果都是 `ok`，事件名、属性名、属性类型和埋点方案一致。
- [ ] 用正式的构建设置（IL2CPP、裁剪级别）打包，在真机（iOS、Android 各一台）和要发的 PC 平台上各跑一次，确认收到了 `kp_app_start`、`kp_app_end`。
- [ ] iOS：导出的 Xcode 工程 Archive 之后生成隐私报告，里面有 KazoePlus 的条目。

## 17. 排查：数据没到

先打开 `EnableLog = true`（最好同时打开 `Debug = true`），在日志里找 `[KazoePlus]`（在哪里看见 §12）：

| 看到的日志（或现象） | 原因 | 怎么办 |
|---|---|---|
| `还没有 Init（或者 Init 没成功），xxx 被忽略` | 在 `Init` 之前调用了其他方法，或者 `Init` 的三个必填项有空的 | 把 `Init` 挪到第一个场景的 `Awake` 里；检查 `appId`、`clientKey`、`serverUrl` |
| `Init 要在 Unity 主线程上调用，这次 Init 被忽略` | 在后台线程里调用了 `Init` | 改到主线程（`Awake`、`Start`） |
| `事件 xxx 的属性不能上报（……），这条事件被丢弃` | 属性里有不支持的值 | 按括号里说的属性改，见 §8 |
| `接入码不对（401），1 小时后再试` | `appId` 或 `clientKey` 不对 | 核对后改正。正式模式下 SDK 会记住这 1 小时的等待（重启也照样等）：改正之后，手机上卸载重装，PC 上删掉 `persistentDataPath/KazoePlus/`（编辑器是 `KazoePlus-Editor/`）就能马上发。调试模式下不记这个等待，所以联调时先开调试模式 |
| `被限流（429），N 秒后再试` | 发得太快 | 正常使用碰不到；检查是不是在 `Update` 里每帧调用 `Track`。数据不会丢，等完照常发 |
| `上报失败（网络错误或超时），稍后重试`、`上报失败（5xx），稍后重试` | 网络不通、服务端临时出问题、`serverUrl` 写错 | 检查 `serverUrl`：用浏览器打开 `<serverUrl>/v1/track`，看到 404 说明域名是通的（这个地址只收 POST）。数据在缓存里，网络好了自动补发 |
| `上报被拒（400），这批已丢弃` | 请求格式不对 | 用 SDK 不会出现；出现了请把日志发给我们 |
| 什么日志都没有，也没数据 | 打开了 `RequireConsent` 但没调用 `OptInTracking()`；之前调用过 `OptOutTracking()`（会一直记住）；调用了 `EnableTracking(false)` | 检查授权流程；`OptOutTracking` 过的设备要调用 `OptInTracking()` 才恢复 |
| 编辑器里有数据，真机上没有 | 真机的日志要在原生日志里看；iOS 构建前没切平台（构建会失败并提示）；Android 7.0 及以下设备不认接收地址的证书 | 见 §3、§12 |
| 调试模式里是 `ok`，正式模式下后台查不到 | 数据还在缓存里没到发送时机；或者看的是别的项目 | 等 15 秒或调用 `Flush()`；核对后台的项目和 `appId` 一致 |
| 事件时间不对 | 设备时钟不准 | SDK 收到服务器应答后会自动校准，之后的事件就对了 |

## 18. 常见问题

**数据在哪里看？** 在 KazoePlus 后台查。客户端上报的数据和游戏服务器日志的数据在同一张事件表里，客户端上报的 `source` 列是 `client`。

**同一个玩家在多台设备上？** 设备 ID 各不相同，角色 ID 相同。按角色统计用 `#account_id`，按设备统计用 `#distinct_id`。

**会影响游戏帧率吗？** 不会：调用线程上只做参数检查和复制属性，网络和磁盘操作都在后台线程里，不占 Unity 主线程。

**WebGL 能用吗？** 不能。网页版用 [JS SDK](js-sdk.md)。

**同时接数数做对比？** 两个 SDK 各自初始化，你自己 track 的事件两边同名，预置属性（`#` 开头）两边也一样；自动采集的事件名不同（数数是 `ta_` 开头，KazoePlus 是 `kp_` 开头：`ta_app_install`、`ta_app_start`、`ta_app_end` 分别对应 `kp_app_install`、`kp_app_start`、`kp_app_end`），对比时按名字对应一下。为了按设备、按角色也能对上，把数数 SDK 的设备 ID 用 `SetDistinctId` 传给 KazoePlus（紧跟在 `Init` 后面），玩家登录时两边都调用 `Login`。数数的用户属性（`user_set` 等）在 KazoePlus 里没有对应，对比时排除。PC 上的时长口径不同，见 §12。

**不想用 SDK？** 直接调用上报接口，见 [接口说明](api.md)。
