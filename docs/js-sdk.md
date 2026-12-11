# KazoePlus JS SDK 接入说明

给浏览器里运行的网页游戏用。SDK 是一个没有任何依赖的单文件，gzip 后约 9 KB。

Unity 打的 WebGL 包、微信小游戏这类非浏览器环境不支持。

**目录**

1. [接入前准备](#1-接入前准备)
2. [五分钟跑通](#2-五分钟跑通)
3. [引入 SDK](#3-引入-sdk)
4. [初始化](#4-初始化)
5. [基本概念](#5-基本概念)
6. [接口说明](#6-接口说明)
7. [属性值的类型和限制](#7-属性值的类型和限制)
8. [常见埋点场景](#8-常见埋点场景)
9. [自动采集的事件](#9-自动采集的事件)
10. [预置属性](#10-预置属性)
11. [授权（欧盟玩家等）](#11-授权欧盟玩家等)
12. [调试和联调](#12-调试和联调)
13. [SDK 替你处理的事](#13-sdk-替你处理的事)
14. [上线前检查](#14-上线前检查)
15. [排查：数据没到](#15-排查数据没到)
16. [常见问题](#16-常见问题)

## 1. 接入前准备

**向我们要三样东西**（每个项目一套，我们从后台「项目设置 → 前后端接入信息 → 客户端接入信息」复制给你）：

| 东西 | 例子 | 说明 |
|---|---|---|
| 接收地址 `serverUrl` | `https://collect.example.com` | 只写到域名，SDK 自己拼 `/v1/track` |
| 项目标识 `appId` | `my_game_web` | 区分项目 |
| 接入码 `clientKey` | 一串随机字符 | 会写在网页代码里发出去，不是密码，只用来认出项目；但只给你们用，不要公开贴出来 |

**兼容性**：近两年的主流浏览器（Chrome、Edge、Firefox、Safari，含手机上的）。用到 `fetch`、`localStorage`、`TextEncoder`；浏览器支持 `CompressionStream` 时请求体用 gzip 压缩，不支持时不压缩，照样能发。

**你拿到的文件**：发布包 `kazoeplus-sdk-<版本>.zip` 解压后的 `js/` 目录：

| 文件 | 用法 |
|---|---|
| `kazoeplus.js` | 普通 `<script>` 引入，之后用全局的 `KazoePlus` |
| `kazoeplus.mjs` | ES 模块，`import` 进来用（适合 webpack、Vite 等打包工具） |

两个文件功能一样，选一个。文件没有压缩成一行，你们的打包工具会自己压缩。

**接入的步骤**：引入 SDK（§3）→ 页面加载后初始化（§4）→ 玩家登录时调用 `login`（§6）→ 在游戏里埋自己的事件（§6、§8）→ 打开调试模式逐个验证事件（§12）→ 关掉调试模式上线（§14）。

## 2. 五分钟跑通

先用最少的代码确认能连上、数据能被接收，再慢慢埋点。

1. 把 `kazoeplus.js` 放到网页能访问到的地方。
2. 在页面里引入、初始化，**先打开调试模式和日志**：

   ```html
   <script src="kazoeplus.js"></script>
   <script>
     KazoePlus.init({
       appId: "your_app_id",
       clientKey: "your_client_key",
       serverUrl: "https://collect.example.com",
       debug: true,       // 联调用：每条立即发送、服务端当场校验，数据不入库
       enableLog: true,   // 在控制台打印 SDK 的日志
     })
     KazoePlus.track("hello_kazoeplus", { from: "quick_start" })
   </script>
   ```

3. 打开页面，在浏览器开发者工具的 Console 里看到下面这几行就说明通了（`kp_pageview` 是 SDK 自动采集的）：

   ```
   [KazoePlus] 调试：kp_pageview → ok
   [KazoePlus] 调试：hello_kazoeplus → ok
   ```

   没看到的话，看 [§15 排查](#15-排查数据没到)。

4. 跑通后删掉 `hello_kazoeplus` 这一行，按 §6、§8 埋正式的事件。**上线前把 `debug` 改回 `false`**（调试模式的数据不入库）。

## 3. 引入 SDK

**普通脚本**：

```html
<script src="/path/to/kazoeplus.js"></script>
<script>
  KazoePlus.init({ /* 见 §4 */ })
</script>
```

引入后全局有一个 `KazoePlus` 对象（`window.KazoePlus`），直接用。

**ES 模块**：

```js
import { createKazoePlus, browserEnv } from "./kazoeplus.mjs"

// 自己创建一个实例；整个游戏只创建一个，放在一个模块里导出给别处用
export const KazoePlus = createKazoePlus(browserEnv())
KazoePlus.init({ /* 见 §4 */ })
```

**TypeScript**：SDK 没有附带类型声明。用普通脚本引入时可以自己声明 `declare const KazoePlus: any`；用 ES 模块时在 `tsconfig.json` 里打开 `allowJs`，或者给 `kazoeplus.mjs` 写一个简单的 `.d.ts`。接口见 §6。

**网页的安全设置**：

- **跨域**：接收地址允许任何页面跨域调用，不用额外配置。
- **CSP**：网页设了 Content-Security-Policy 的话，`connect-src` 里要加上接收地址（比如 `connect-src 'self' https://collect.example.com`），否则请求会被浏览器拦下。
- **https**：游戏页面是 https 时，`serverUrl` 也必须是 https（浏览器禁止 https 页面请求 http 地址）。

**升级 SDK**：换掉 `kazoeplus.js` / `kazoeplus.mjs` 文件。浏览器里缓存的、还没发出去的数据升级后照常发。注意 CDN、浏览器缓存，最好在文件名或地址里带上版本号。

## 4. 初始化

页面加载后**尽早调用一次**，其他方法都要在它之后调用。

```js
KazoePlus.init({
  appId: "your_app_id",                     // 必填：项目标识
  clientKey: "your_client_key",             // 必填：接入码
  serverUrl: "https://collect.example.com", // 必填：接收地址（不带 /v1/track）
  appVersion: "2.3.0",                      // 可选：游戏版本，每条事件带 #app_version
  debug: false,                             // 可选：调试模式，见 §12。上线前必须是 false
  enableLog: false,                         // 可选：在控制台打印 SDK 的日志
  requireConsent: false,                    // 可选：需要玩家同意之后才采集，见 §11
  autoTrack: { pageview: true, pageHide: true }, // 可选：自动采集，见 §9
  flushInterval: 15000,                     // 可选：每隔多少毫秒发送一次
  flushBulkSize: 30,                        // 可选：攒够多少条就发送
  distinctId: undefined,                    // 可选：游戏自己内部的设备 ID；没有就不设，见 §5
})
```

### 配置项

| 配置项 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `appId` | string | 必填 | 项目标识 |
| `clientKey` | string | 必填 | 接入码 |
| `serverUrl` | string | 必填 | 接收地址，只写到域名（不带 `/v1/track`） |
| `appVersion` | string | 不带 | 游戏版本。设了之后每条事件都带 `#app_version`。网页拿不到"App 版本"，要你传 |
| `debug` | boolean | `false` | 调试模式：每条事件立即单独发送，服务端当场校验并返回结果，**数据不入库**。见 §12 |
| `enableLog` | boolean | `false` | 在浏览器控制台打印 SDK 的日志，前缀 `[KazoePlus]` |
| `requireConsent` | boolean | `false` | 打开后，调用 `optInTracking()` 之前什么都不采集、不上报。见 §11 |
| `autoTrack` | `{ pageview?, pageHide? }` | 都是 `true` | 分别开关两个自动采集的事件，写 `false` 关掉。见 §9 |
| `flushInterval` | number（**毫秒**） | `15000` | 定时发送的间隔。不是正数时用默认值；小于 1 秒按 1 秒算 |
| `flushBulkSize` | number | `30` | 缓存里攒够这么多条就立即发送。小于 1 时用默认值 |
| `distinctId` | string | 不填 | 设备 ID（或访客 ID）。游戏自己有、游戏服务器也用它时填上，从第一条事件起就用它，并保存下来；不填（或空字符串）用 SDK 生成的。见 §5「设备 ID 要和游戏服务器用同一套」 |

### 规则

- **只认第一次**：再次调用 `init` 会被忽略（打开日志时提示一次），以第一次为准。单页游戏切场景、切路由时重复调用没关系。
- **`init` 之前的调用被忽略**：在 `init` 之前（或者 `init` 因为 `appId`、`clientKey`、`serverUrl` 有空的而没成功时）调用其他方法，什么都不做，并且**不管开没开日志**都会在控制台提示一次：`[KazoePlus] 还没有 init（或者 init 没成功），xxx 被忽略。请先调用 init`。
- **不会抛异常**：SDK 的任何方法都不会抛异常、不会打断你的游戏代码。参数不对时只在打开日志时提示，这次调用被忽略。
- **`init` 之后紧接着调用的 `setDistinctId`、`login`、`setSuperProperties` 对 `kp_pageview` 也生效**：`kp_pageview` 在这段同步代码之后才记（在那之前有 `track`、`flush` 时提前记，保证它排在最前面）。所以如果页面打开时就知道角色 ID、渠道这些，**紧跟在 `init` 后面、第一次 `track` 之前设置**，`kp_pageview` 也会带上。

## 5. 基本概念

**事件**：玩家做了一件事，比如登录、升级、充值。每个事件有一个**事件名**（比如 `level_up`）和一组**属性**（比如 `level: 3`）。一次 `track` 上报一条事件。

**属性**：描述这次事件的键值对。属性分三种，**同名时后者覆盖前者**：

1. **预置属性**：SDK 自动采集的浏览器、系统、页面信息，都以 `#` 开头，比如 `#browser`、`#url`。见 §10。
2. **公共属性**：用 `setSuperProperties` 设置，之后每条事件都自动带上，比如区服、渠道。会保存在浏览器里（localStorage），下次打开页面还在。
3. **事件属性**：`track` 时传的属性，只对这一条事件有效。

**设备 ID（`#distinct_id`）**：标识一个浏览器。默认由 SDK 第一次打开时生成一个随机 ID，保存在浏览器的 localStorage 里；**换浏览器、清除网站数据、用无痕模式时会是新的 ID**。游戏有自己内部的设备 ID 时（做法 A），在初始化配置里用 `distinctId` 传进来，SDK 就用它（并保存）。每条事件都带。

**设备 ID 要和游戏服务器用同一套（重要）**：游戏服务器也会往 KazoePlus 上报事件，每条都带 `#distinct_id`。客户端和服务器报的设备 ID **必须是同一个值**，否则同一台设备在后台会被当成两台，按设备算的新增、留存、付费都对不上。两种做法选一种，**整个项目统一，不能混用**：

- **做法 A**：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK。
- **做法 B**：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器。

具体怎么做：

| 做法 | 适合 | 客户端怎么做 | 游戏服务器怎么做 |
|---|---|---|---|
| **做法 A** | 游戏有自己内部的设备 ID（游戏自己生成，或者接入的其他 SDK 生成），游戏服务器也在用它 | 初始化时把它填进配置项 `distinctId`，从第一条事件（包括启动事件）起就用它 | 照常用这个设备 ID |
| **做法 B** | 游戏自己没有设备 ID | 配置项 `distinctId` 不填；初始化之后用 `getDistinctId` 读出来，发给游戏服务器（比如放在登录请求里） | 用客户端发来的这个 ID 填 `#distinct_id` |

做法 A 的设备 ID 要在初始化之前拿到。只能在初始化之后才拿到时，拿到后马上调用 `setDistinctId`；在那之前的事件（包括启动事件）用的是 SDK 生成的 ID，和服务器对不上。所以尽量在初始化之前拿到。

**角色 ID（`#account_id`）**：标识一个玩家角色。玩家登录（选好角色）后调用 `login` 设上，之后每条事件都带，**会保存下来**，下次打开页面自动带上，直到调用 `logout`。没登录时事件里没有这个字段。

按设备统计（新增访客、访客留存）用 `#distinct_id`，按角色统计（付费、角色留存）用 `#account_id`。

**一条事件最终发出去的样子**（你不需要自己拼，这里只是帮助理解）：

```json
{
  "#type": "track",
  "#event_name": "level_up",
  "#time": "2026-12-01 10:15:30.123",
  "#uuid": "0b2c1e7a-9d1f-4c55-8a1e-2f7a3c5d6e8f",
  "#distinct_id": "3d0f9a64-2b7e-4c1d-9e5a-8f6b2c1d0e9a",
  "#account_id": "R-1001",
  "properties": {
    "#lib": "JS", "#lib_version": "1.0.0", "#os": "Windows", "#browser": "Chrome",
    "#url": "https://game.example.com/play", "#zone_offset": 8,
    "server_id": 12,
    "level": 3
  }
}
```

（`properties` 里实际还有其他预置属性，这里省略了。）`#time` 是事件发生时的设备本地时间（已经按服务器时间校准过），`#zone_offset` 是设备时区（相对 UTC 的小时数），`#uuid` 是这条事件的唯一标识（重发时不变，服务端按它去重）。

## 6. 接口说明

### track：上报一条事件

```js
KazoePlus.track(eventName, properties?)
```

```js
KazoePlus.track("level_up", { level: 3, stage: "1-4" })
KazoePlus.track("open_shop")
```

- `eventName`：事件名，非空字符串。建议用小写字母、数字、下划线，字母开头，最长 50 个字符（见 §7 的命名规则）。
- `properties`：事件属性，普通对象，可以不传。值的类型见 §7。不是普通对象（比如数组、`null`）时当作没有属性。
- 事件先存进缓存，按 `flushInterval` / `flushBulkSize` 批量发送，不是每条都立即发（调试模式除外）。
- 事件名不是非空字符串、属性里有不能转成 JSON 的值、整条超过 64 KiB 时，这条事件被丢弃（打开日志时有提示）。

### login / logout：角色登录、登出

```js
KazoePlus.login(accountId)
KazoePlus.logout()
```

- `login`：玩家登录、**选好角色之后**调用，参数是角色 ID（非空字符串；数字 ID 要先转成字符串，比如 `String(roleId)`）。之后每条事件都带 `#account_id`。会保存下来，下次打开页面自动带上，**不用每次打开都调用**（调用也没关系）。
- 切换角色：直接用新的角色 ID 再调用一次 `login`，不需要先 `logout`。
- `logout`：玩家登出（回到登录界面、切换账号）时调用，之后的事件不再带 `#account_id`。
- 角色 ID 用你们游戏里唯一标识一个角色的 ID。如果同一个账号在不同区服有不同角色，用角色 ID（或者"区服 ID + 角色 ID"拼起来）而不是账号 ID。

### setDistinctId / getDistinctId：设备 ID

```js
KazoePlus.setDistinctId(id)
const id = KazoePlus.getDistinctId()
```

- `getDistinctId`：读当前的设备 ID（配置项 `distinctId` 传进来的、`setDistinctId` 设的，或者 SDK 生成的）。用 §5 的做法 B 时，用它读出来发给游戏服务器。还没 `init` 时返回空字符串。
- `setDistinctId`：初始化之后换设备 ID。游戏自己内部的设备 ID（或访客 ID）在初始化之前就能拿到时，用配置项 `distinctId`，不用调用它；只有初始化之后才拿到时才用它，拿到后马上调用。参数是非空字符串，设置后会保存下来，之后每条事件都用它。
- 设备 ID 一定要和游戏服务器用同一套，见 §5「设备 ID 要和游戏服务器用同一套」。

### setSuperProperties / unsetSuperProperty / clearSuperProperties：公共属性

```js
KazoePlus.setSuperProperties({ server_id: 12, channel: "4399" })
KazoePlus.unsetSuperProperty("server_id")
KazoePlus.clearSuperProperties()
```

- `setSuperProperties`：**合并**到已有的公共属性里（同名的覆盖，其他的保留），不是整个替换。之后每条事件都带上。会保存在浏览器里，下次打开页面还在。
- `unsetSuperProperty`：删掉一个公共属性。
- `clearSuperProperties`：删掉全部公共属性。
- 属性里有不能转成 JSON 的值（循环引用、`BigInt`）时，这次调用整个作废，原来的公共属性不变。
- 适合放公共属性的：区服、渠道、玩家的 VIP 等级、AB 实验分组这类"一段时间内不变、每条事件都想带"的信息。变了就再调用一次覆盖。
- 投了广告时，归因渠道 `media_source`、`campaign` 也用公共属性记（网页游戏可选），写法见 §8 常见埋点场景里的「记录归因渠道」。没带来源参数时什么都别设，不要先填 `""`、`unknown` 这类占位值。

### flush：立即发送

```js
await KazoePlus.flush()
```

把缓存里的事件立即发出去，返回一个 Promise，发完（或失败）后 resolve，不会 reject。一般不用调用：SDK 会定时发、攒够条数发、页面隐藏时发。

### enableTracking：暂停、恢复采集

```js
KazoePlus.enableTracking(false)   // 暂停
KazoePlus.enableTracking(true)    // 恢复
```

暂停期间的 `track` 直接丢弃（不缓存）；已经缓存的照常发送。**不保存**：刷新页面后恢复成采集状态。要永久停止某个玩家的采集，用 `optOutTracking()`（§11）。

### optOutTracking / optInTracking：玩家拒绝、同意采集

```js
KazoePlus.optOutTracking()
KazoePlus.optInTracking()
```

见 §11。

### VERSION：SDK 版本

```js
KazoePlus.VERSION   // "1.0.0"（普通脚本引入时）
```

ES 模块里是 `import { VERSION } from "./kazoeplus.mjs"`。

## 7. 属性值的类型和限制

### 值的类型

属性按 `JSON.stringify` 的规则转成 JSON：

| 你传的值 | 上报成 | 说明 |
|---|---|---|
| 字符串 | 字符串 | |
| 数字 | 数字 | `NaN`、`Infinity` 变成 `null` |
| 布尔 | 布尔 | |
| `null` | `null` | |
| 数组 | 数组 | 元素也按这张表转换 |
| 普通对象 | 对象 | 可以嵌套 |
| `Date` | **UTC 时间的 ISO 字符串**，比如 `2026-12-01T02:15:30.123Z` | 这和其他平台的日期格式不一样。想和其他平台一致，自己格式化成本地时间的 `YYYY-MM-DD HH:MM:SS.mmm`（见 §8 的例子） |
| `undefined`、函数 | 这个属性被去掉 | |
| `BigInt`、循环引用 | 这条事件整条丢弃 | |

**注意**：JS 的数字是双精度浮点数，超过 `2^53`（约 9 千万亿）的整数会丢精度。很长的数字 ID（比如 19 位的订单号）**用字符串传**。

### 名字的规则

- **事件名、属性名**：字母开头，只含字母、数字、下划线，最长 50 个字符。建议全用小写加下划线，比如 `level_up`、`item_id`。
- 正式模式下 SDK 不检查名字，照样上报；但服务端入库时**事件名和顶层属性名统一转成小写**，属性名里的点号换成下划线。所以 `LevelUp` 和 `levelup` 会被当成同一个事件，别靠大小写区分。调试模式会检查名字，不合规的打提示（§12）。
- **不要用 `#` 开头的属性名**：那是预置属性的前缀。你传的同名属性会覆盖 SDK 采集的预置属性。
- **不要用 `kp_` 开头的事件名**：那是自动采集事件的前缀。

### 大小

- 一条事件（连同所有属性）序列化后最多 **64 KiB**，超过的在本地丢弃。
- 属性的个数没有硬性限制，但建议一条事件几十个以内。长文本（聊天内容、完整的日志）不要放进属性。

## 8. 常见埋点场景

下面是常见的写法，事件名、属性名按你们自己的埋点方案来。

**页面打开时设置公共属性**：

```js
KazoePlus.init(config)
// 紧跟在 init 后面：kp_pageview 也会带上
const channel = new URLSearchParams(location.search).get("channel") || "official"
KazoePlus.setSuperProperties({ channel })
```

**玩家登录、选服、选角色**：

```js
function onRoleSelected(serverId, roleId, roleLevel) {
  KazoePlus.login(String(roleId))                       // 之后每条事件都带 #account_id
  KazoePlus.setSuperProperties({ server_id: serverId }) // 之后每条事件都带区服
  KazoePlus.track("role_login", { role_level: roleLevel })
}
```

**切换角色、退出登录**：

```js
function onSwitchRole(newRoleId) {
  KazoePlus.login(String(newRoleId))   // 直接用新角色 ID 再 login
}

function onLogout() {
  KazoePlus.track("role_logout")       // 先记事件（这条还带着角色 ID）
  KazoePlus.logout()
  KazoePlus.unsetSuperProperty("server_id")
}
```

**充值**：

```js
KazoePlus.track("pay_success", {
  order_id: "20261201000123456789",   // 长数字 ID 用字符串
  product_id: "gem_pack_6",
  amount: 6.0,
  currency: "CNY",
  pay_channel: "alipay",
})
```

**关卡**：

```js
KazoePlus.track("stage_end", {
  stage_id: "1-4",
  result: "win",          // win / lose / quit
  duration_sec: 95,
  stars: 3,
  used_items: ["potion", "bomb"],
})
```

**日期属性和其他平台保持一致**：

```js
function localTime(d) {
  const p = (n, w = 2) => String(n).padStart(w, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
         `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`
}
KazoePlus.track("mail_claim", { sent_at: localTime(new Date(mail.sentAt)) })
```

**单页游戏切场景（路由）**：`kp_pageview` 只在 `init` 时（页面打开时）记一次。切场景、切路由要统计的话，自己 `track` 一个事件：

```js
router.afterEach((to) => KazoePlus.track("scene_view", { scene: to.name }))
```

**记录归因渠道（可选：网页游戏投了广告时）**：

网页游戏没有手机上那种归因 SDK，**不要求接入**。投了广告、想在后台按"归因渠道"（买量来源）看新增、留存、付费时，再按下面做：玩家点广告打开的链接里一般带着来源参数（比如 `?utm_source=facebook&utm_campaign=spring_sale`），第一次打开时把它写进公共属性，并记一条 `attribution` 事件。名字是固定的约定（和 iOS、Android 一样）：

| 名字 | 种类 | 说明 |
|---|---|---|
| `media_source` | 公共属性，字符串 | 来源，取链接里的 `utm_source`（或你们投放时约定的参数），**写入前统一转成小写**。链接里没带来源参数就是拿不到归因，什么都不写（见下面的「拿不到归因时」） |
| `campaign` | 公共属性，字符串，可选 | 广告系列，取 `utm_campaign`，**写入前同样转成小写** |
| `attribution` | 事件 | 写入时记一条，带上面两个属性 |

什么时候写：

- 只在玩家**第一次打开**时写一次（自己用 localStorage 记一个"写过了"的标记）。之后再从别的广告点进来也不改，和手机上按安装归因的口径一致。
- 公共属性会保存，之后的事件都带上，之后再打开页面不用再设。

示例（`init` 之后调一次）：

```js
function recordAttribution() {
  if (localStorage.getItem("my_game_attributed")) return            // 只写第一次
  const q = new URLSearchParams(location.search)
  const source = q.get("utm_source")
  if (!source) return                                               // 没带来源参数：拿不到归因，什么都不做
  const props = { media_source: source.toLowerCase() }
  const campaign = q.get("utm_campaign")
  if (campaign) props.campaign = campaign.toLowerCase()
  KazoePlus.setSuperProperties(props)
  KazoePlus.track("attribution", props)
  localStorage.setItem("my_game_attributed", "1")
}
```

参数名（`utm_source`、`utm_campaign`）按你们投放链接的实际写法换。清除网站数据后再打开会被当成第一次，再写一次，游戏不用另外处理。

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
- 角色登录后，客户端还没有离开或重新打开页面之前，这个角色按角色看会落在"(空)"；新角色当天的付款也可能短暂落在"(空)"。

`media_source`、`campaign`、`attribution` 是固定约定。改了属性名 `media_source`，默认的"归因渠道"维度按角色、按设备都取不到值；改了 `attribution` 的事件名，或者关掉自动采集的页面事件（`autoTrack`），按角色就对不上。

## 9. 自动采集的事件

SDK 自动上报下面两个事件，不用你写代码。可以用配置项 `autoTrack` 分别关掉。

| 事件 | 什么时候 | 带的属性 |
|---|---|---|
| `kp_pageview` | `init` 时（页面打开）。`init` 之后紧接着调用的 `setDistinctId`、`login`、`setSuperProperties` 对它也生效 | — |
| `kp_page_hide` | 页面被隐藏（切到别的标签页、最小化、手机上切到别的应用）或关闭 | `#duration`：这次可见了多少秒。在后台标签页打开的页面从第一次可见算起，一直没可见过就关掉的是 0 |

页面隐藏后又回到前台，下一次隐藏时会再报一次 `kp_page_hide`，`#duration` 从回到前台时重新算。

自动采集的事件名都以 `kp_` 开头，和数数的 `ta_pageview` 等对应。

## 10. 预置属性

每条事件都自动带下面这些属性，不用你传：

| 属性 | 类型 | 说明 | 例子 |
|---|---|---|---|
| `#lib` | 字符串 | SDK 类型 | `JS` |
| `#lib_version` | 字符串 | SDK 版本 | `1.0.0` |
| `#os` | 字符串 | 操作系统：`Windows`、`macOS`、`iOS`、`Android`、`Linux` | `Windows` |
| `#os_version` | 字符串 | 系统版本（从 User-Agent 里取） | `10.0` |
| `#browser` | 字符串 | 浏览器：`Chrome`、`Edge`、`Firefox`、`Safari` | `Chrome` |
| `#browser_version` | 字符串 | 浏览器版本 | `131.0.0.0` |
| `#app_version` | 字符串 | 游戏版本（配置了 `appVersion` 才有） | `2.3.0` |
| `#screen_width`、`#screen_height` | 数字 | 屏幕尺寸（CSS 像素，`screen.width` / `screen.height`） | `1920`、`1080` |
| `#system_language` | 字符串 | 浏览器语言（`navigator.language`） | `zh-CN` |
| `#zone_offset` | 数字 | 设备时区相对 UTC 的小时数，可以是小数 | `8` |
| `#url` | 字符串 | 当前页面地址 | `https://game.example.com/play?channel=4399` |
| `#referrer` | 字符串 | 从哪个页面跳过来的 | `https://www.4399.com/` |
| `#title` | 字符串 | 页面标题 | `我的游戏` |

认不出的系统、浏览器（比如某些应用内置的浏览器）就不带 `#os`、`#browser` 这几项。另外 `kp_page_hide` 带 `#duration`（§9）。

预置属性的名字和数数一样，同时接数数时可以直接对照。不采集 IP（服务端会用请求的 IP 换算国家，不保存 IP）、位置、浏览器指纹。

## 11. 授权（欧盟玩家等）

SDK 不会替你弹授权框，要不要征求同意、怎么征求，是你们的合规流程。SDK 提供三个开关：

- **`requireConsent: true`**：在调用 `optInTracking()` 之前，什么都不采集、不上报，连自动采集也不做。对需要先征求同意的玩家（比如欧盟玩家）打开它。
- **`optInTracking()`**：玩家同意时调用。同意会保存在浏览器里，下次打开页面不用再问。
- **`optOutTracking()`**：玩家拒绝（或者撤回同意）时调用。会清空本地还没发出去的数据（包括其他标签页的）、删掉保存的角色 ID，之后什么都不采集、不上报，其他开着的标签页也一样，**下次打开页面也是**；设备 ID 保留，玩家以后改为同意（再调用 `optInTracking()`）时还是同一个设备。

典型流程（配合你们的 Cookie / 隐私弹窗）：

```js
KazoePlus.init({ ...config, requireConsent: isEU })

cookieBanner.onAccept(() => KazoePlus.optInTracking())
cookieBanner.onReject(() => KazoePlus.optOutTracking())
```

已经同意或拒绝过的玩家，SDK 记得他的选择（存在浏览器里，清除网站数据后就忘了），不用每次打开页面都调用；每次都调用同样的选择也没关系。

## 12. 调试和联调

**调试模式**（`debug: true`）是联调用的：

- 每条事件**立即单独发送**，服务端当场校验并把结果返回给 SDK，**数据不入库**，不会污染正式数据。
- SDK 在本地检查事件名和属性名（§7 的规则），不合规的打提示，事件照样发送。
- 调试模式下的事件只放在内存里，关页面时也不会补发，保证一条都不入库；之前缓存的正式数据也不会在调试模式下发出去，关掉调试之后照常发。
- 每个项目每分钟最多 60 次请求，只在联调时用。

**步骤**：

1. 初始化时打开 `debug: true` 和 `enableLog: true`。
2. 打开页面，把每个自定义事件都触发一遍。
3. 在开发者工具的 Console 里看结果：

   ```
   [KazoePlus] 调试：level_up → ok
   [KazoePlus] 调试（名字不合规）：事件名 Level-Up：要以字母开头，只含字母、数字、下划线，最长 50 个字符
   [KazoePlus] 调试（有问题）：boss_kill → future_time 2026-12-03 10:00:00.000
   ```

   也可以在 Network 面板里看请求：地址是 `<serverUrl>/v1/track`，调试模式的请求头带 `X-Debug: 1`，应答里有每条的结果。

4. 每条都是 `ok` 就说明格式没问题。最后把 `debug` 改回 `false`。

建议按环境区分，免得忘了改回来：

```js
const isDev = location.hostname === "localhost" || location.hostname.startsWith("test.")
KazoePlus.init({ ...config, debug: isDev, enableLog: isDev })
```

**服务端的结果**：

| 结果 | 含义 | 怎么办 |
|---|---|---|
| `ok` | 校验通过 | — |
| `future_time` | 事件时间比服务器时间晚一天以上 | 电脑时钟快了很多。SDK 拿到服务器时间后会自动校准，一般只在第一次打开时出现 |
| `bad_time` | 事件时间格式不对或早于 2000 年 | 电脑时钟严重不准 |
| `too_large` | 这一条超过 64 KiB | 减少属性、去掉长文本 |
| `missing_field`、`not_object` | 缺字段、格式不对 | 用 SDK 不会出现；出现了请联系我们 |

其他日志的含义见 §15。

## 13. SDK 替你处理的事

- **缓存和批量发送**：事件先存在浏览器里（localStorage），每 `flushInterval`、攒够 `flushBulkSize` 条、页面隐藏时批量发送（每批最多 100 条，浏览器支持时 gzip 压缩）。
- **重试**：网络错误、服务端临时出错时保留数据、退避重试（15 秒起，每次翻倍，最长 10 分钟），网络恢复、页面回到前台时立即再试。服务端确认收到才从缓存里删。
- **接入码不对（401）、被限流（429）**：按服务端的要求等一段时间再发（最长 1 小时），等待的截止时间保存下来，刷新页面、新开标签页也照样等。
- **缓存上限**：最多缓存 1 万条、7 天，超出时丢最旧的。为了不挤占你的游戏自己的 localStorage 配额，存进 localStorage 的部分最多约 1 MB（只存最新的）；页面开着时内存里的照样发。
- **多个标签页**：每个标签页用自己的缓存，不会互相覆盖（"复制标签页"也是）；关掉的标签页留下的数据，过 5 分钟由还开着或下一个打开的标签页发出去（浏览器支持 Web Locks 时同一时间只有一个标签页接手，不会两边各发一遍）。
- **隐私模式、存储写满**：localStorage 不能用时只放在内存里（关页面就没了）；写满时只把最新的那部分存进 localStorage，没存的还在内存里，页面开着时照样发。不会报错。
- **切到后台、关页面**：页面只是切到后台（切标签页、最小化、手机上切到别的应用）时，照常发请求，服务端确认收到才从缓存里删，没收到就留着重试。页面真的关掉时普通请求来不及，改用 `sendBeacon` 把剩下的发出去；它拿不到应答，这一批如果正好被服务端拒收就没了。
- **请求卡住**：一次请求（连同读应答）超过 30 秒就取消，按网络错误退避重试。
- **时钟不准**：按服务器时间校准 `#time`。
- **去重**：每条事件有唯一的 `#uuid`，重试时不变，服务端按它去重，不会重复入库。
- **服务端要求暂停**：极少数情况下（比如客户端出了严重问题）我们会让 SDK 暂停采集一段时间，SDK 自动遵守，到期后恢复，不用你处理。

SDK 在 localStorage 里用的键都以 `kp_<appId>_` 开头，sessionStorage 里用 `kp_tab`。不要清掉这些键（会丢设备 ID 和缓存的数据）。

## 14. 上线前检查

- [ ] `debug` 是 `false`。
- [ ] `serverUrl`、`appId`、`clientKey` 是正式环境的值（不是测试项目的）。
- [ ] `init` 在页面加载后尽早调用，控制台里没有"还没有 init"的提示。
- [ ] 配置了 `appVersion`（不然没有 `#app_version`）。
- [ ] 设备 ID 和游戏服务器是同一套（§5）：用做法 A 的，初始化时传入了游戏自己内部的设备 ID；用做法 B 的，把 KazoePlus SDK 生成的设备 ID 读出来发给了游戏服务器。用调试模式核对一次，客户端和服务器报的 `#distinct_id` 是同一个值。
- [ ] 玩家登录（选好角色）后调用了 `login`，登出时调用了 `logout`，切换角色时用新的角色 ID 调用了 `login`。
- [ ] 区服、渠道这类信息设成了公共属性，切换时更新了。
- [ ] 需要征求同意的地区打开了 `requireConsent`，并且在玩家同意时调用了 `optInTracking()`、拒绝时调用了 `optOutTracking()`。
- [ ] 用调试模式把每个自定义事件都发一遍，结果都是 `ok`，事件名、属性名、属性类型和埋点方案一致。
- [ ] 网页的 CSP 允许连接接收地址；正式域名的页面上跑一遍，Network 面板里 `/v1/track` 的请求是 200。
- [ ] 手机浏览器上也跑一遍：切到别的应用再回来，确认收到了 `kp_page_hide`。

## 15. 排查：数据没到

先打开 `enableLog: true`（最好同时打开 `debug: true`），看浏览器控制台里的 `[KazoePlus]` 日志，再看 Network 面板里的 `/v1/track` 请求：

| 看到的日志（或现象） | 原因 | 怎么办 |
|---|---|---|
| `还没有 init（或者 init 没成功），xxx 被忽略` | 在 `init` 之前调用了其他方法，或者 `init` 的三个必填项有空的 | 把 `init` 挪到最前面；检查 `appId`、`clientKey`、`serverUrl` |
| `init 需要 appId、clientKey、serverUrl` | 三个必填项有空的 | 检查配置 |
| `接入码不对（401），1 小时后再试` | `appId` 或 `clientKey` 不对 | 核对后改正。SDK 会记住这 1 小时的等待（刷新页面也照样等）：改正之后在开发者工具里清掉这个网站的 localStorage（Application → Local Storage，删掉 `kp_` 开头的键）就能马上发 |
| `被限流（429），N 秒后再试` | 发得太快 | 正常使用碰不到；检查是不是在循环、动画帧里调用 `track`。数据不会丢，等完照常发 |
| `上报失败（5xx），稍后重试`，或者 Network 里请求失败 | 网络不通、服务端临时出问题、`serverUrl` 写错 | 检查 `serverUrl`：用浏览器打开 `<serverUrl>/v1/track`，看到 404 说明域名是通的（这个地址只收 POST）。数据在缓存里，网络好了自动补发 |
| Console 里有 CSP 或 Mixed Content 的报错 | 网页的 CSP 没放行接收地址；https 页面请求了 http 地址 | 见 §3 的"网页的安全设置" |
| `上报被拒（400），这批已丢弃` | 请求格式不对 | 用 SDK 不会出现；出现了请把日志发给我们 |
| 什么日志都没有，也没数据 | 打开了 `requireConsent` 但没调用 `optInTracking()`；之前调用过 `optOutTracking()`（会一直记住）；调用了 `enableTracking(false)` | 检查授权流程；`optOutTracking` 过的浏览器要调用 `optInTracking()` 才恢复 |
| 调试模式里是 `ok`，正式模式下后台查不到 | 数据还在缓存里没到发送时机；或者看的是别的项目 | 等 15 秒或调用 `flush()`；核对后台的项目和 `appId` 一致 |
| 广告拦截插件拦了请求 | 部分拦截插件会拦统计类的请求 | 这部分玩家的数据收不到，这是浏览器端的普遍情况 |

## 16. 常见问题

**数据在哪里看？** 在 KazoePlus 后台查。客户端上报的数据和游戏服务器日志的数据在同一张事件表里，客户端上报的 `source` 列是 `client`。

**同一个玩家在多个浏览器、多台设备上？** 设备 ID 各不相同，角色 ID 相同。按角色统计用 `#account_id`，按设备统计用 `#distinct_id`。

**会影响页面性能吗？** SDK 只在事件入队时做 JSON 序列化，写 localStorage 最多每秒一次，网络请求是异步的，不会卡住游戏的主循环。

**游戏嵌在别的网站的 iframe 里（比如游戏平台）？** 能用。注意 Safari 等浏览器会限制第三方 iframe 里的存储，这时设备 ID 可能每次都不一样；平台能给你稳定的用户标识的话，用 `setDistinctId` 传进来。

**同时接数数做对比？** 两个 SDK 各自初始化，你自己 track 的事件两边同名，预置属性（`#` 开头）两边也一样；自动采集的事件名不同（数数是 `ta_` 开头，KazoePlus 是 `kp_` 开头，比如 `ta_pageview` 对应 `kp_pageview`），对比时按名字对应一下。为了按设备、按角色也能对上，把数数 SDK 的设备 ID 用 `setDistinctId` 传给 KazoePlus（紧跟在 `init` 后面），玩家登录时两边都调用 `login`。数数的用户属性（`userSet` 等）在 KazoePlus 里没有对应，对比时排除。

**不想用 SDK？** 直接调用上报接口，见 [接口说明](api.md)。
