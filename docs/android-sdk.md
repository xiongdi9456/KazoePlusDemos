# KazoePlus Android SDK 接入说明

给原生 Android 游戏用（Java、Kotlin 都行）。SDK 用 Java 写成，没有任何第三方依赖（只用系统自带的 SQLite、`org.json`），AAR 约 60 KB。AAR 里的内部实现做过混淆，公开接口（`KazoePlus`、`KPConfig`）保留原名。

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

- **系统**：Android 5.0（API 21）及以上。作为对比，Firebase 现在要求 `minSdk` 24。
- **工程**：`minSdk`、`compileSdk` 21 以上就行；老版本的 Android Gradle 插件、Java 7 源码级别的工程也能接入（AAR 里是 Java 8 字节码、没有 lambda）。
- **架构**：纯 Java，没有 so 库，所有 CPU 架构都能用。

**你拿到的文件**：发布包 `kazoeplus-sdk-<版本>.zip` 解压后的 `android/kazoeplus-<版本>.aar`。

**接入的步骤**：引入 SDK（§3）→ 在 `Application.onCreate` 里初始化（§4）→ 玩家登录时调用 `login`（§6）→ **拿到归因结果时记归因渠道（§7，必须接入）** → 在游戏里埋自己的事件（§6、§9）→ 打开调试模式逐个验证事件（§13）→ 关掉调试模式上线（§15）。

## 2. 五分钟跑通

先用最少的代码确认能连上、数据能被接收，再慢慢埋点。

1. 按 §3 把 AAR 加进工程。
2. 在自定义的 `Application` 里初始化，**先打开调试模式和日志**：

   ```java
   import com.kazoeplus.sdk.KPConfig;
   import com.kazoeplus.sdk.KazoePlus;
   import org.json.JSONObject;

   public class MyApp extends android.app.Application {
       @Override
       public void onCreate() {
           super.onCreate();
           KazoePlus.init(this, new KPConfig("your_app_id", "your_client_key",
                   "https://collect.example.com")
                   .setDebug(true)        // 联调用：每条立即发送、服务端当场校验，数据不入库
                   .setEnableLog(true));  // 打印 SDK 的日志
           try {
               KazoePlus.track("hello_kazoeplus", new JSONObject().put("from", "quick_start"));
           } catch (org.json.JSONException ignored) {
           }
       }
   }
   ```

   `AndroidManifest.xml` 的 `<application>` 上要有 `android:name=".MyApp"`（已经有自定义 `Application` 的话直接加在它的 `onCreate` 里）。

3. 运行，在 Android Studio 的 Logcat 里筛选标签 `KazoePlus`，看到下面这几行就说明通了（`kp_app_install`、`kp_app_start` 是 SDK 自动采集的）：

   ```
   [KazoePlus] 调试：kp_app_install → ok
   [KazoePlus] 调试：hello_kazoeplus → ok
   [KazoePlus] 调试：kp_app_start → ok
   ```

   没看到的话，看 [§16 排查](#16-排查数据没到)。

4. 跑通后删掉 `hello_kazoeplus` 这一行，按 §6、§9 埋正式的事件，**归因渠道（§7）必须接入**。**上线前把 `setDebug` 改回 `false`**（调试模式的数据不入库）。

## 3. 引入 SDK

1. 把 `kazoeplus-<版本>.aar` 拷到游戏工程的 `app/libs/` 下。
2. 在 `app/build.gradle` 里加上（文件名按你拿到的版本写）：

   ```groovy
   dependencies {
       implementation files('libs/kazoeplus-1.0.0.aar')
   }
   ```

   Kotlin DSL（`build.gradle.kts`）：

   ```kotlin
   dependencies {
       implementation(files("libs/kazoeplus-1.0.0.aar"))
   }
   ```

3. Sync 一下工程。

**权限**：AAR 里带了两条权限声明，会自动合并进你的 App，不用手工加：

- `INTERNET`：上报用。
- `ACCESS_NETWORK_STATE`：取 `#network_type`、网络恢复时立即重试。去掉这条 SDK 照常工作，只是不带 `#network_type`。

都是普通权限，不需要运行时申请，也不会弹窗。

**混淆**：AAR 里带了混淆规则，开了 R8 / ProGuard 不用另外配置。

**https 和证书**：`serverUrl` 要用 https，Android 9 以后默认禁止明文 http。接收地址的证书不要用 Let's Encrypt：Android 7.0 及以下（API 24 及以下）的系统不认它现在用的根证书，这些设备会一直发不出去（一直在退避重试）。我们提供的正式接收地址已经满足这两点；你们自己架代理转发的话要注意。

**升级 SDK**：换掉 `libs/` 下的 AAR，改 `build.gradle` 里的文件名。缓存在手机上、还没发出去的数据升级后照常发。

## 4. 初始化

在 `Application.onCreate` 里**尽早调用一次**，其他方法都要在它之后调用。

```java
// Java
KPConfig config = new KPConfig("your_app_id", "your_client_key",
        "https://collect.example.com")   // 接收地址，不带 /v1/track
        .setDebug(false)                 // 调试模式，见 §13。上线前必须是 false
        .setEnableLog(false)             // 打印 SDK 的日志
        .setRequireConsent(false)        // 需要玩家同意之后才采集，见 §12
        .setAutoTrackInstall(true)       // 自动采集，见 §10，三个可以分别关掉
        .setAutoTrackStart(true)
        .setAutoTrackEnd(true)
        .setFlushInterval(15000)         // 每隔多少【毫秒】发送一次
        .setFlushBulkSize(30)            // 攒够多少条就发送
        .setDistinctId(null);            // 游戏自己内部的设备 ID；没有就不设，见 §5
KazoePlus.init(this, config);
```

```kotlin
// Kotlin
KazoePlus.init(this, KPConfig("your_app_id", "your_client_key", "https://collect.example.com")
    .setDebug(false)
    .setEnableLog(false))
```

### 配置项

`KPConfig` 的构造函数传三个必填项，其余用 `setXxx` 设置（每个 `setXxx` 都返回 `KPConfig` 本身，可以连着写）：

| 配置项 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `appId`（构造函数） | `String` | 必填 | 项目标识 |
| `clientKey`（构造函数） | `String` | 必填 | 接入码 |
| `serverUrl`（构造函数） | `String` | 必填 | 接收地址，只写到域名（不带 `/v1/track`）。要用 https |
| `setDebug` | `boolean` | `false` | 调试模式：每条事件立即单独发送，服务端当场校验并返回结果，**数据不入库**。见 §13 |
| `setEnableLog` | `boolean` | `false` | 在 Logcat 里打印 SDK 的日志，标签 `KazoePlus` |
| `setRequireConsent` | `boolean` | `false` | 打开后，调用 `optInTracking()` 之前什么都不采集、不上报。见 §12 |
| `setAutoTrackInstall` / `setAutoTrackStart` / `setAutoTrackEnd` | `boolean` | 都是 `true` | 分别开关三个自动采集的事件。见 §10 |
| `setFlushInterval` | `long`（**毫秒**） | `15000` | 定时发送的间隔。不是正数时用默认值；小于 1 秒按 1 秒算 |
| `setFlushBulkSize` | `int` | `30` | 缓存里攒够这么多条就立即发送。小于 1 时用默认值 |
| `setDistinctId` | `String` | 不填 | 设备 ID。做法 A（游戏有自己内部的设备 ID）时填上，从第一条事件起就用它，并保存下来；不填（`null` 或空字符串）用 SDK 生成的。见 §5「设备 ID 要和游戏服务器用同一套」 |

`#app_version` 不用配置，SDK 从 App 的 `versionName` 取。

### 规则

- **放在 `Application.onCreate` 里**：这样冷启动的 `kp_app_start` 不会漏。放在 Activity 里也能用，SDK 会把那一刻当作冷启动。
- **只认第一次**：再次调用 `init` 会被忽略（打开日志时提示一次），以第一次为准。
- **`init` 之前的调用被忽略**：在 `init` 之前（或者 `init` 因为 `appId`、`clientKey`、`serverUrl` 有空的而没成功时）调用其他方法，什么都不做，并且**不管开没开日志**都会在 Logcat 里警告一次：`还没有 init（或者 init 没成功），xxx 被忽略。请先调用 init`。
- **任意线程都能调用**：所有方法都可以在任意线程调用。SDK 在调用的线程上只做参数检查、复制属性、记下时间，网络和磁盘操作都在 SDK 自己的后台线程里做，不卡主线程。
- **不会抛异常、不会让 App 崩溃**：参数不对时只在打开日志时提示，这次调用被忽略。
- **`init` 之后紧接着调用的 `setDistinctId`、`login`、`setSuperProperties` 对启动事件也生效**：
  - 在主线程上 `init` 时，"紧接着"指同一段主线程代码：`kp_app_install`、`kp_app_start` 在这段代码之后才记（`kp_app_install` 遇到 `track`、`flush` 会提前记，时间是 `init` 的时间；`init` 时已经在前台的 `kp_app_start` 时间是补记的那一刻，`init` 之后马上 `track` 的事件会排在它前面）。
  - 在别的线程上 `init` 时，启动事件在 `init` 之后 1 秒再记（在那之前有 `track`、`flush` 或退到后台时提前），时间是 `init` 的时间。

  所以如果启动时就知道角色 ID、渠道这些，**紧跟在 `init` 后面、第一次 `track` 之前设置**，启动事件也会带上。
- **多进程**：App 里有推送、广告之类的 `:xxx` 子进程时，`Application.onCreate` 在每个进程里都会执行；SDK 只在主进程里生效，子进程里的 `init` 被忽略（打一条警告），子进程里的调用什么都不做。不用你自己判断进程。

## 5. 基本概念

**事件**：玩家做了一件事，比如登录、升级、充值。每个事件有一个**事件名**（比如 `level_up`）和一组**属性**（比如 `level: 3`）。一次 `track` 上报一条事件。

**属性**：描述这次事件的键值对。属性分三种，**同名时后者覆盖前者**：

1. **预置属性**：SDK 自动采集的设备、系统信息，都以 `#` 开头，比如 `#os_version`、`#device_model`。见 §11。
2. **公共属性**：用 `setSuperProperties` 设置，之后每条事件都自动带上，比如区服、渠道。会保存在手机上，下次启动还在。
3. **事件属性**：`track` 时传的属性，只对这一条事件有效。

**设备 ID（`#distinct_id`）**：标识一台设备。默认由 SDK 第一次启动时生成一个随机 ID，保存在 App 的私有存储里；**卸载、清除应用数据后会重新生成**（并再报一次 `kp_app_install`）。SDK 不读 Android ID、广告 ID、IMEI。游戏有自己内部的设备 ID 时（做法 A），在初始化配置里用 `setDistinctId` 传进来，SDK 就用它（并保存）。每条事件都带。

**设备 ID 要和游戏服务器用同一套（重要）**：游戏服务器也会往 KazoePlus 上报事件，每条都带 `#distinct_id`。客户端和服务器报的设备 ID **必须是同一个值**，否则同一台设备在后台会被当成两台，按设备算的新增、留存、付费都对不上。两种做法选一种，**整个项目统一，不能混用**：

- **做法 A**：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK。
- **做法 B**：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器。

具体怎么做：

| 做法 | 适合 | 客户端怎么做 | 游戏服务器怎么做 |
|---|---|---|---|
| **做法 A** | 游戏有自己内部的设备 ID（游戏自己生成，或者接入的其他 SDK 生成），游戏服务器也在用它 | 初始化时把它填进配置项 `setDistinctId`，从第一条事件（包括启动事件）起就用它 | 照常用这个设备 ID |
| **做法 B** | 游戏自己没有设备 ID | 配置项 `setDistinctId` 不填；初始化之后用 `getDistinctId` 读出来，发给游戏服务器（比如放在登录请求里） | 用客户端发来的这个 ID 填 `#distinct_id` |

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
  "#distinct_id": "6f7dfab7-730d-41b9-9f15-0b259dbb7324",
  "#account_id": "R-1001",
  "properties": {
    "#lib": "Android", "#lib_version": "1.0.0", "#os": "Android", "#os_version": "14",
    "#device_model": "Pixel 7", "#manufacturer": "Google", "#zone_offset": 8,
    "server_id": 12,
    "level": 3
  }
}
```

（`properties` 里实际还有其他预置属性，这里省略了。）`#time` 是事件发生时的设备本地时间（已经按服务器时间校准过），`#zone_offset` 是设备时区（相对 UTC 的小时数），`#uuid` 是这条事件的唯一标识（重发时不变，服务端按它去重）。

## 6. 接口说明

都是 `com.kazoeplus.sdk.KazoePlus` 的静态方法。Kotlin 里直接 `KazoePlus.track(...)` 调用。

### track：上报一条事件

```java
public static void track(String eventName)
public static void track(String eventName, JSONObject properties)
```

```java
JSONObject props = new JSONObject();
props.put("level", 3);
props.put("stage", "1-4");
KazoePlus.track("level_up", props);
KazoePlus.track("open_shop");
```

```kotlin
KazoePlus.track("level_up", JSONObject().put("level", 3).put("stage", "1-4"))
```

- `eventName`：事件名，不能为空。建议用小写字母、数字、下划线，字母开头，最长 50 个字符（见 §8 的命名规则）。
- `properties`：事件属性，可以传 `null`。值的类型见 §8。
- 调用时 SDK 就把属性复制一份，之后你再改自己的 `JSONObject` 不影响这条事件。
- 事件先存进本地缓存，按 `flushInterval` / `flushBulkSize` 批量发送，不是每条都立即发（调试模式除外）。
- 事件名为空、属性嵌套过深（比如循环引用）、整条超过 64 KiB 时，这条事件被丢弃（打开日志时有提示）。

`JSONObject.put` 会抛受检异常 `JSONException`（只在键是 `null` 或值是 NaN 时才会真的抛），Java 里要 `try`/`catch` 或者声明 `throws`。

### login / logout：角色登录、登出

```java
public static void login(String accountId)
public static void logout()
```

- `login`：玩家登录、**选好角色之后**调用，参数是角色 ID（不能为空）。之后每条事件都带 `#account_id`。会保存下来，下次启动自动带上，**不用每次启动都调用**（调用也没关系）。
- 切换角色：直接用新的角色 ID 再调用一次 `login`，不需要先 `logout`。
- `logout`：玩家登出（回到登录界面、切换账号）时调用，之后的事件不再带 `#account_id`。
- 角色 ID 用你们游戏里唯一标识一个角色的 ID。如果同一个账号在不同区服有不同角色，用角色 ID（或者"区服 ID + 角色 ID"拼起来）而不是账号 ID。

### setDistinctId / getDistinctId：设备 ID

```java
public static void setDistinctId(String distinctId)
public static String getDistinctId()
```

- `getDistinctId`：读当前的设备 ID（配置里 `setDistinctId` 传进来的、`KazoePlus.setDistinctId` 设的，或者 SDK 生成的）。用 §5 的做法 B 时，用它读出来发给游戏服务器。`init` 之后马上调用也能拿到真实的 ID。还没 `init` 时返回空字符串。
- `KazoePlus.setDistinctId`：初始化之后换设备 ID。游戏自己内部的设备 ID 在初始化之前就能拿到时，用配置的 `KPConfig.setDistinctId`，不用调用它；只有初始化之后才拿到时才用它，拿到后马上调用。参数不能为空，设置后会保存下来，之后每条事件都用它。
- 设备 ID 一定要和游戏服务器用同一套，见 §5「设备 ID 要和游戏服务器用同一套」。

### setSuperProperties / unsetSuperProperty / clearSuperProperties：公共属性

```java
public static void setSuperProperties(JSONObject properties)
public static void unsetSuperProperty(String name)
public static void clearSuperProperties()
```

```java
KazoePlus.setSuperProperties(new JSONObject().put("server_id", 12).put("channel", "huawei"));
KazoePlus.unsetSuperProperty("server_id");
KazoePlus.clearSuperProperties();
```

- `setSuperProperties`：**合并**到已有的公共属性里（同名的覆盖，其他的保留），不是整个替换。之后每条事件都带上。会保存下来，下次启动还在。
- `unsetSuperProperty`：删掉一个公共属性。
- `clearSuperProperties`：删掉全部公共属性。
- 属性嵌套过深（比如循环引用）时，这次调用整个作废，原来的公共属性不变。
- 适合放公共属性的：区服、渠道、玩家的 VIP 等级、AB 实验分组这类"一段时间内不变、每条事件都想带"的信息。变了就再调用一次覆盖。
- **归因渠道 `media_source`、`campaign` 也是公共属性，必须接入**，但不在启动时设：要等归因 SDK 回调给出结果后再用 `setSuperProperties` 设，并记一条 `attribution` 事件（自然量也记，`media_source` 写 `organic`），写法见 [§7](#7-必须接入归因渠道)。拿不到归因时什么都别设，不要先填 `""`、`unknown` 这类占位值。

### flush：立即发送

```java
public static void flush()
```

把缓存里的事件立即发出去。一般不用调用：SDK 会定时发、攒够条数发、退到后台时发。只在你明确知道接下来 App 可能被杀掉（比如玩家点了游戏内的"退出游戏"按钮）时调用一下。

### enableTracking：暂停、恢复采集

```java
public static void enableTracking(boolean enabled)
```

暂停期间的 `track` 直接丢弃（不缓存）；已经缓存的照常发送。**不保存**：App 重启后恢复成采集状态。要永久停止某个玩家的采集，用 `optOutTracking()`（§12）。

### optOutTracking / optInTracking：玩家拒绝、同意采集

```java
public static void optOutTracking()
public static void optInTracking()
```

见 §12。

### VERSION：SDK 版本

```java
KazoePlus.VERSION   // 比如 "1.0.0"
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

```java
void onAttributionResult(AttributionResult result) {   // 回调名、参数类型换成你的归因 SDK 的
    if (!result.isFirstLaunch) return;                   // 只写第一次
    if (result.mediaSource == null || result.mediaSource.isEmpty()) return;   // 拿不到归因就不设
    try {
        JSONObject props = new JSONObject()
                .put("media_source", result.mediaSource.toLowerCase(Locale.ROOT));   // 自然量传 "organic"
        if (result.campaign != null) props.put("campaign", result.campaign.toLowerCase(Locale.ROOT));
        KazoePlus.setSuperProperties(props);
        KazoePlus.track("attribution", props);
    } catch (org.json.JSONException ignored) {
        // 只有键是 null 或值是 NaN 才会抛，这里不会发生
    }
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
| `String` | 字符串 | `"1-4"` |
| `int`、`long`（及其包装类） | 整数 | `3`、`10000000000L` |
| `double`、`float` | 浮点数。`NaN`、无穷大写成 `null` | `9.99` |
| `boolean` | 布尔 | `true` |
| `JSONObject.NULL` | `null` | `JSONObject.NULL` |
| `java.util.Date` | 字符串，格式 `YYYY-MM-DD HH:MM:SS.mmm`（设备本地时间） | `2026-12-01 10:15:30.123` |
| `JSONArray` | 数组，元素也按这张表转换 | `new JSONArray().put("sword").put("shield")` |
| `JSONObject` | 对象，可以嵌套 | `new JSONObject().put("id", 1001)` |
| 其他对象 | 用它的 `toString()` 写成字符串 | — |

**嵌套超过 32 层（或有循环引用）时，这条事件整条丢弃**（打开日志时提示）。

### 名字的规则

- **事件名、属性名**：字母开头，只含字母、数字、下划线，最长 50 个字符。建议全用小写加下划线，比如 `level_up`、`item_id`。
- 正式模式下 SDK 不检查名字，照样上报；但服务端入库时**事件名和顶层属性名统一转成小写**，属性名里的点号换成下划线。所以 `LevelUp` 和 `levelup` 会被当成同一个事件，别靠大小写区分。调试模式会检查名字，不合规的打提示（§13）。
- **不要用 `#` 开头的属性名**：那是预置属性的前缀。你传的同名属性会覆盖 SDK 采集的预置属性。
- **不要用 `kp_` 开头的事件名**：那是自动采集事件的前缀。

### 大小

- 一条事件（连同所有属性）序列化后最多 **64 KiB**，超过的在本地丢弃。
- 属性的个数没有硬性限制，但建议一条事件几十个以内。长文本（聊天内容、完整的日志）不要放进属性。

## 9. 常见埋点场景

下面是常见的写法，事件名、属性名按你们自己的埋点方案来。**归因渠道不在这里，见 [§7](#7-必须接入归因渠道)，每个游戏都必须接入。**为了简短，省略了 `JSONException` 的处理。

**启动时设置公共属性**：

```java
KazoePlus.init(this, config);
// 紧跟在 init 后面：启动事件也会带上
KazoePlus.setSuperProperties(new JSONObject().put("channel", "huawei"));   // 你们的渠道标识
// 归因渠道 media_source / campaign 不在这里设：等归因 SDK 回调，见 §7（必须接入）
```

**玩家登录、选服、选角色**：

```java
void onRoleSelected(int serverId, String roleId, int roleLevel) throws JSONException {
    KazoePlus.login(roleId);                                                // 之后每条事件都带 #account_id
    KazoePlus.setSuperProperties(new JSONObject().put("server_id", serverId)); // 之后每条事件都带区服
    KazoePlus.track("role_login", new JSONObject().put("role_level", roleLevel));
}
```

**切换角色、退出登录**：

```java
void onSwitchRole(String newRoleId) {
    KazoePlus.login(newRoleId);          // 直接用新角色 ID 再 login
}

void onLogout() {
    KazoePlus.track("role_logout");      // 先记事件（这条还带着角色 ID）
    KazoePlus.logout();
    KazoePlus.unsetSuperProperty("server_id");
}
```

**充值**：

```java
KazoePlus.track("pay_success", new JSONObject()
        .put("order_id", "20261201-000123")
        .put("product_id", "gem_pack_6")
        .put("amount", 6.0)
        .put("currency", "CNY")
        .put("pay_channel", "google_play"));
```

**关卡**：

```java
KazoePlus.track("stage_end", new JSONObject()
        .put("stage_id", "1-4")
        .put("result", "win")             // win / lose / quit
        .put("duration_sec", 95)
        .put("stars", 3)
        .put("used_items", new JSONArray().put("potion").put("bomb")));
```

**新手引导**：

```java
KazoePlus.track("guide_step", new JSONObject().put("step", 5).put("step_name", "first_summon"));
```

**游戏内主动退出**：

```java
KazoePlus.track("game_quit");
KazoePlus.flush();   // 尽量在进程被杀掉前发出去
```

## 10. 自动采集的事件

SDK 自动上报下面三个事件，不用你写代码。可以用 `setAutoTrackInstall`、`setAutoTrackStart`、`setAutoTrackEnd` 分别关掉。

| 事件 | 什么时候 | 带的属性 |
|---|---|---|
| `kp_app_install` | 这台设备第一次启动（设备 ID 刚生成时）。卸载重装、清除应用数据后会再报 | — |
| `kp_app_start` | 冷启动、从后台回到前台 | `#resume_from_background`：`false` 是冷启动，`true` 是从后台回来 |
| `kp_app_end` | 退到后台（按 Home、切到别的 App、锁屏） | `#duration`：这次在前台待了多少秒（可以有小数） |

细节：

- 前后台按 App 里所有 Activity 的 start/stop 判断：只要还有一个 Activity 在前台就算在前台。转屏、在 App 内部切换 Activity 不算一次切换。
- 自动采集的事件名都以 `kp_` 开头，和数数的 `ta_app_install`、`ta_app_start`、`ta_app_end` 一一对应。

## 11. 预置属性

每条事件都自动带下面这些属性，不用你传：

| 属性 | 类型 | 说明 | 例子 |
|---|---|---|---|
| `#lib` | 字符串 | SDK 类型 | `Android` |
| `#lib_version` | 字符串 | SDK 版本 | `1.0.0` |
| `#os` | 字符串 | 操作系统 | `Android` |
| `#os_version` | 字符串 | 系统版本（`Build.VERSION.RELEASE`） | `14` |
| `#device_model` | 字符串 | 机型（`Build.MODEL`） | `Pixel 7` |
| `#manufacturer` | 字符串 | 厂商（`Build.MANUFACTURER`） | `Google` |
| `#app_version` | 字符串 | App 版本（`versionName`） | `2.3.0` |
| `#bundle_id` | 字符串 | 包名 | `com.example.mygame` |
| `#network_type` | 字符串 | 网络类型：`WIFI`、`2G`、`3G`、`4G`、`5G`、`NONE`、`UNKNOWN` | `WIFI` |
| `#screen_width`、`#screen_height` | 数字 | 屏幕分辨率（像素） | `1080`、`2400` |
| `#system_language` | 字符串 | 系统语言 | `zh-CN` |
| `#zone_offset` | 数字 | 设备时区相对 UTC 的小时数，可以是小数 | `8` |

另外 `kp_app_start` 带 `#resume_from_background`，`kp_app_end` 带 `#duration`（§10）。

不读 Android ID、广告 ID、IMEI、MAC 地址，不采集运营商和位置。预置属性的名字和数数一样，同时接数数时可以直接对照。

## 12. 授权（欧盟玩家等）

SDK 不会替你弹授权框，要不要征求同意、怎么征求，是你们的合规流程（国内渠道上架要求的"同意隐私政策之前不采集"也可以用这个）。SDK 提供三个开关：

- **`setRequireConsent(true)`**：在调用 `optInTracking()` 之前，什么都不采集、不上报，连自动采集也不做（`kp_app_install` 在同意之后的下一次启动时报）。
- **`optInTracking()`**：玩家同意时调用。同意会保存下来，下次启动不用再问。
- **`optOutTracking()`**：玩家拒绝（或者在设置里撤回同意）时调用。会清空本地还没发出去的数据、删掉保存的角色 ID，之后什么都不采集、不上报，**下次启动也是**；设备 ID 保留，玩家以后改为同意（再调用 `optInTracking()`）时还是同一台设备。

典型流程：

```java
KazoePlus.init(this, new KPConfig("...", "...", "...")
        .setRequireConsent(true));     // 同意隐私政策之前不采集

// 你们自己的隐私弹窗
privacyDialog.setOnAgree(() -> KazoePlus.optInTracking());
privacyDialog.setOnDecline(() -> KazoePlus.optOutTracking());
```

已经同意或拒绝过的玩家，SDK 记得他的选择，不用每次启动都调用；每次启动都调用同样的选择也没关系。

## 13. 调试和联调

**调试模式**（`setDebug(true)`）是联调用的：

- 每条事件**立即单独发送**，服务端当场校验并把结果返回给 SDK，**数据不入库**，不会污染正式数据。
- SDK 在本地检查事件名和属性名（§8 的规则），不合规的打提示，事件照样发送。
- 调试模式下的事件只放在内存里，不写进本地缓存；之前缓存的正式数据也不会在调试模式下发出去，关掉调试之后照常发。
- 每个项目每分钟最多 60 次请求，只在联调时用。

**步骤**：

1. 初始化时打开 `setDebug(true)` 和 `setEnableLog(true)`。
2. 运行 App，把每个自定义事件都触发一遍。
3. 在 Logcat 里筛选标签 `KazoePlus`（命令行：`adb logcat -s KazoePlus`）看结果：

   ```
   [KazoePlus] 调试：level_up → ok
   [KazoePlus] 调试（名字不合规）：事件名 Level-Up：要以字母开头，只含字母、数字、下划线，最长 50 个字符
   [KazoePlus] 调试（有问题）：boss_kill → future_time 2026-12-03 10:00:00.000
   ```

4. 每条都是 `ok` 就说明格式没问题。最后把 `setDebug` 改回 `false`。

建议用构建类型区分，免得忘了改回来：

```java
.setDebug(BuildConfig.DEBUG)
.setEnableLog(BuildConfig.DEBUG)
```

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

- **缓存和批量发送**：事件先存进 App 私有目录下的 SQLite，每 `flushInterval`、攒够 `flushBulkSize` 条、退到后台时批量发送（每批最多 100 条，gzip 压缩）。
- **重试**：网络错误、服务端临时出错时保留数据、退避重试（15 秒起，每次翻倍，最长 10 分钟），网络从断开变成连上、回到前台时立即再试。服务端确认收到才从缓存里删。
- **接入码不对（401）、被限流（429）**：按服务端的要求等一段时间再发（最长 1 小时），App 重启后照样等，不会每次启动都先撞一次。
- **缓存上限**：最多缓存 1 万条、7 天，超出时丢最旧的。
- **磁盘满、数据库打不开**：退回内存，不报错（这时没发出去的数据在进程被杀掉后就没了）。
- **退到后台**：立即发一次。系统冻结或杀掉进程时没发完的留在本地，下次启动接着发。
- **请求卡住**：连接或读应答超过 30 秒就放弃，按网络错误退避重试。
- **时钟不准**：按服务器时间校准 `#time`。
- **去重**：每条事件有唯一的 `#uuid`，重试时不变，服务端按它去重，不会重复入库。
- **服务端要求暂停**：极少数情况下（比如客户端出了严重问题）我们会让 SDK 暂停采集一段时间，SDK 自动遵守，到期后恢复，不用你处理。

## 15. 上线前检查

- [ ] `setDebug` 是 `false`。
- [ ] `serverUrl`（https）、`appId`、`clientKey` 是正式环境的值（不是测试项目的）。
- [ ] `init` 在 `Application.onCreate` 里调用，`AndroidManifest.xml` 里注册了这个 `Application`；Logcat 里没有"还没有 init"的警告。
- [ ] 设备 ID 和游戏服务器是同一套（§5）：用做法 A 的，初始化时传入了游戏自己内部的设备 ID；用做法 B 的，把 KazoePlus SDK 生成的设备 ID 读出来发给了游戏服务器。用调试模式核对一次，客户端和服务器报的 `#distinct_id` 是同一个值。
- [ ] **归因渠道已接入（§7）**：拿到归因结果时把 `media_source`（转小写，自然量写 `organic`）、`campaign` 设成了公共属性，并记了 `attribution` 事件；用调试模式确认 `attribution` 的结果是 `ok`；拿不到归因时什么都没写（没有传 `""`、`unknown` 这类占位值）。
- [ ] 玩家登录（选好角色）后调用了 `login`，登出时调用了 `logout`，切换角色时用新的角色 ID 调用了 `login`。
- [ ] 区服、渠道这类信息设成了公共属性，切换时更新了。
- [ ] 需要征求同意的地区（或渠道）打开了 `requireConsent`，并且在玩家同意时调用了 `optInTracking()`、拒绝时调用了 `optOutTracking()`。
- [ ] 用调试模式把每个自定义事件都发一遍，结果都是 `ok`，事件名、属性名、属性类型和埋点方案一致。
- [ ] 打开了 R8 的 release 包也跑一遍，确认事件照常上报。
- [ ] 在真机上跑一遍：启动、退到后台、回到前台，确认收到了 `kp_app_start`、`kp_app_end`。

## 16. 排查：数据没到

先打开 `setEnableLog(true)`（最好同时打开 `setDebug(true)`），在 Logcat 里筛选标签 `KazoePlus`：

| 看到的日志（或现象） | 原因 | 怎么办 |
|---|---|---|
| `还没有 init（或者 init 没成功），xxx 被忽略` | 在 `init` 之前调用了其他方法；`init` 的三个必填项有空的；或者在子进程里调用 | 把 `init` 挪到 `Application.onCreate` 的最前面；检查 `appId`、`clientKey`、`serverUrl` |
| `接入码不对（401），1 小时后再试` | `appId` 或 `clientKey` 不对 | 核对后改正。正式模式下 SDK 会记住这 1 小时的等待（重启也照样等）：改正之后清除应用数据（或卸载重装）就能马上发。调试模式下不记这个等待，所以联调时先开调试模式 |
| `被限流（429），N 秒后再试` | 发得太快 | 正常使用碰不到；检查是不是在循环里调用 `track`。数据不会丢，等完照常发 |
| `上报失败（网络错误或超时），稍后重试`、`上报失败（5xx），稍后重试` | 网络不通、服务端临时出问题、`serverUrl` 写错、证书不被信任 | 检查 `serverUrl`：用浏览器打开 `<serverUrl>/v1/track`，看到 404 说明域名是通的（这个地址只收 POST）。数据在缓存里，网络好了自动补发 |
| `上报被拒（400），这批已丢弃` | 请求格式不对 | 用 SDK 不会出现；出现了请把日志发给我们 |
| 什么日志都没有，也没数据 | 打开了 `requireConsent` 但没调用 `optInTracking()`；之前调用过 `optOutTracking()`（会一直记住）；调用了 `enableTracking(false)` | 检查授权流程；`optOutTracking` 过的设备要调用 `optInTracking()` 才恢复 |
| 调试模式里是 `ok`，正式模式下后台查不到 | 数据还在缓存里没到发送时机；或者看的是别的项目 | 等 15 秒或调用 `flush()`；核对后台的项目和 `appId` 一致 |
| 只有 Android 7.0 及以下的设备一直发不出去 | 接收地址的证书这些系统不认（比如 Let's Encrypt） | 见 §3 的"https 和证书" |
| 事件时间不对 | 设备时钟不准 | SDK 收到服务器应答后会自动校准，之后的事件就对了 |

`serverUrl` 用 `http://` 时，Android 9 以上会拦下明文请求，一直发不出去：一定要用 https。

## 17. 常见问题

**数据在哪里看？** 在 KazoePlus 后台查。客户端上报的数据和游戏服务器日志的数据在同一张事件表里，客户端上报的 `source` 列是 `client`。

**同一个玩家在多台设备上？** 设备 ID 各不相同，角色 ID 相同。按角色统计用 `#account_id`，按设备统计用 `#distinct_id`。

**卸载重装后设备 ID 会变吗？** 会。设备 ID 存在 App 的私有存储里，卸载、清除应用数据后重新生成，算一台新设备（再报一次 `kp_app_install`）。需要更稳定的设备标识的话，用你们自己的设备 ID 通过 `setDistinctId` 传进来。

**会影响游戏性能吗？** 调用线程上只做参数检查和复制属性，网络和磁盘操作都在后台线程里，不卡主线程。

**要加 ProGuard 规则吗？** 不用，AAR 里自带了。

**同时接数数做对比？** 两个 SDK 各自初始化，你自己 track 的事件两边同名，预置属性（`#` 开头）两边也一样；自动采集的事件名不同（数数是 `ta_` 开头，KazoePlus 是 `kp_` 开头，比如 `ta_app_start` 对应 `kp_app_start`），对比时按名字对应一下。为了按设备、按角色也能对上，把数数 SDK 的设备 ID 用 `setDistinctId` 传给 KazoePlus（紧跟在 `init` 后面），玩家登录时两边都调用 `login`。数数的用户属性（`user_set` 等）在 KazoePlus 里没有对应，对比时排除。

**Unity、Cocos 游戏？** Unity 游戏用 [Unity 插件](unity-sdk.md)（里面已经带了这个 SDK，不要再单独引入）。Cocos 等其他引擎目前没有插件，要在 Android 原生层（自定义 `Application`）里初始化，引擎侧通过各自的原生调用机制转过来。

**不想用 SDK？** 直接调用上报接口，见 [接口说明](api.md)。
