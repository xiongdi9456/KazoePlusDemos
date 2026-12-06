# KazoePlus 上报接口（直接调用）

写给不用 KazoePlus SDK、自己发 HTTP 请求上报客户端数据的使用方。用 SDK 的话不需要读这份，SDK 已经按这里的规则做好了（见 [JS](js-sdk.md)、[iOS](ios-sdk.md)、[Android](android-sdk.md) SDK 接入说明）。

这个接口的版本是 v1。v1 发布之后行为不会再改：以后要改只会出 `/v2/track`，`/v1/track` 继续按这里写的工作。

**目录**

1. [你需要的](#1-你需要的)
2. [请求](#2-请求)
3. [大小限制](#3-大小限制)
4. [应答和你该怎么做](#4-应答和你该怎么做)
5. [应答头](#5-应答头)
6. [调试模式](#6-调试模式)
7. [限流](#7-限流)
8. [浏览器关页面时（sendBeacon）](#8-浏览器关页面时sendbeacon)
9. [例子](#9-例子)
10. [自己实现客户端时的建议](#10-自己实现客户端时的建议)

## 1. 你需要的

- **接收地址**：形如 `https://collect.<域名>`，由我们提供。
- **项目标识 `app_id`** 和**接入码 `client_key`**：每个项目一对，由我们提供。接入码会跟着你的 App 发出去，它不是密码，只用来认出项目；但只给对应的使用方，不要公开贴出来。

## 2. 请求

```
POST https://collect.<域名>/v1/track
Content-Type: application/json
Content-Encoding: gzip          （可选：请求体用 gzip 压缩时带上）
X-App-Id: <app_id>
X-Client-Key: <client_key>
X-SDK: <你的客户端名>/<版本>      （可选，建议带上，比如 my-game-client/2.3.0）
X-Debug: 1                      （可选：调试模式，见 §6）
```

只接受 `POST`，用别的方法请求这个地址回 404。

`X-App-Id`、`X-Client-Key`、`X-SDK` 也可以放在查询参数里：`?app_id=...&key=...&sdk=...`。两处都给时以请求头为准。浏览器里关页面时用 `navigator.sendBeacon` 就只能这样（§8）。

请求体是一个 JSON 数组，每个元素是一条事件，格式就是数数的 `track` 格式：

```json
[
  {
    "#type": "track",
    "#event_name": "level_up",
    "#time": "2026-12-01 10:15:30.123",
    "#uuid": "0b2c1e7a-9d1f-4c55-8a1e-2f7a3c5d6e8f",
    "#distinct_id": "device-001",
    "#account_id": "R-1001",
    "properties": {
      "#zone_offset": 9,
      "level": 3,
      "stage": "1-2"
    }
  }
]
```

### 每条事件的字段

| 字段 | 必填 | 说明 |
|---|---|---|
| `#type` | 是 | 固定是 `"track"`。只收事件，不收用户属性（`user_set` 等） |
| `#event_name` | 是 | 事件名，非空字符串。建议只用字母、数字、下划线；入库时统一转成小写 |
| `#time` | 是 | 事件发生的**设备本地时间**，格式 `YYYY-MM-DD HH:MM:SS` 或 `YYYY-MM-DD HH:MM:SS.mmm`（年份四位、各段位数固定） |
| `#uuid` | 是 | 这条事件的唯一标识（建议 UUID v4）。**重试时必须不变**，我们靠它去重 |
| `#distinct_id` | 是 | 设备 ID（或访客 ID）。同一台设备一直用同一个，并且**和游戏服务器上报的是同一个值**（见 §10） |
| `#account_id` | 否 | 角色 ID。玩家登录后带上 |
| `properties` | 否 | 属性，必须是 JSON 对象。值可以是字符串、数字、布尔、对象、数组 |
| `properties.#zone_offset` | 建议带 | 设备当前时区相对 UTC 的小时数（-12 到 14，可以是小数，比如 5.5）。不带时用项目的默认时区 |

还要注意：

- `#time` 不能早于 2000-01-01，也不能比我们收到它的时间晚一天以上，否则这一条会被丢进死信。设备时钟不准的话，用应答头 `X-Server-Time` 校准（§5）。
- 不用传 `#ip`，传了也会被我们收到请求时看到的玩家真实 IP 覆盖。IP 只用来换算国家，不保存。
- 属性名里的点号会被换成下划线；顶层属性名统一转成小写。
- 汇总类数据（占位 ID）只来自游戏服务器日志，客户端不要发。

## 3. 大小限制

| 项 | 上限 | 超过时 |
|---|---|---|
| 一批的条数 | 100 条 | 整批拒绝（400） |
| 一批解压后的大小 | 1 MiB | 整批拒绝（413） |
| 请求体压缩后的大小 | 1 MiB | 整批拒绝（413） |
| 一条事件序列化后的大小 | 64 KiB | 这一条进死信，同一批的其他条照收 |

## 4. 应答和你该怎么做

应答体是 JSON，成功时 `{"code":0,"accepted":<条数>}`，失败时 `{"code":<状态码>,"message":"<原因，英文>"}`。

| 状态码 | 含义 | 你该怎么做 |
|---|---|---|
| 200 | 整批已经收下（写进了我们的消息队列） | 删掉本地的这一批 |
| 400 | 整批的外层有问题：不是 JSON 数组、空数组、超过 100 条、某条的 `#type` 不是 `track`、`Content-Encoding` 不认识 | 删掉这一批，不要重试（重试也一样被拒）；查 `message` 修客户端 |
| 401 | `app_id` 或接入码不对 | **保留**这一批，暂停上报（比如 1 小时后再试）。这也可能是我们这边的配置问题，不要删数据 |
| 413 | 大小超限 | 拆成更小的批再发；单条就超限的删掉 |
| 429 | 发得太快，被限流 | 保留，等应答头 `Retry-After` 给的秒数之后再试（没有这个头时等 60 秒） |
| 5xx、超时、网络错误 | 我们这边临时出了问题 | 保留，退避重试：建议 15 秒起，每次翻倍，最长 10 分钟，成功一次就复位 |
| 其他状态码（比如网关临时回的 403、404） | 中间的网络设备出了问题 | 按 5xx 处理：保留、退避重试 |

401、429 的等待建议保存下来（App 重启、页面刷新后仍然等到截止时间），不然每次启动都会先撞一次。

**一批要么整批成功、要么整批失败**：收到 200 才算这批全部收下；其他情况整批重发，重复的条目我们按 `#uuid` 去重，所以重发是安全的。

## 5. 应答头

| 应答头 | 说明 |
|---|---|
| `X-Server-Time` | 服务器当前时间，毫秒级 Unix 时间戳。所有应答都带。设备时钟不准时，记下它和设备时钟的差，之后生成 `#time` 时加上这个差 |
| `X-Collect-Pause` | 秒数，最长 7 天。出现时，请在这段时间里**既不采集也不上报**，并且把截止时间保存下来（App 重启后仍然生效）。我们只在客户端出了严重问题（比如上报拖慢了游戏）时才会下发 |
| `Retry-After` | 秒数，只在 429 时出现，表示多久之后再试 |

浏览器里跨域调用时，这三个应答头都已经允许页面读取。

## 6. 调试模式

联调时在请求头加 `X-Debug: 1`：我们当场逐条校验，把结果返回给你，**数据不入库**。

```json
{"code":0,"debug":[{"index":0,"result":"ok"},{"index":1,"result":"missing_field","detail":"#uuid"}]}
```

`index` 是这一条在请求体数组里的位置，`result` 是 `ok` 或下面的原因之一，`detail` 是补充说明：

| 原因 | 含义 |
|---|---|
| `not_object` | 这一条不是 JSON 对象，或者 `properties` 不是对象 |
| `missing_field` | 缺必填字段，`detail` 是哪一个 |
| `bad_time` | `#time` 格式不对、早于 2000 年，或者 `#zone_offset` 超出 -12 到 14 |
| `future_time` | `#time` 比服务器时间晚一天以上 |
| `too_large` | 这一条超过 64 KiB |

外层的问题（请求体不是 JSON 数组、超过 100 条、某条的 `#type` 不是 `track` 等）在调试模式里也一样整批回 400，不会逐条给结果，见 §4。

调试模式每个项目每分钟最多 60 次请求，只在联调时用，上线前一定要去掉这个请求头。

正式上报（不带 `X-Debug`）时，外层没问题的一批会先整批收下，单条有上面这些问题的会被丢进死信、不入库。

## 7. 限流

每个项目、每个 IP、每台设备（`#distinct_id`）都有上报频率的上限，正常使用碰不到。超过时回 429，按 §4 处理即可，数据不会丢。

## 8. 浏览器关页面时（sendBeacon）

页面关闭时普通请求可能发不出去，可以用 `navigator.sendBeacon`。它不能设请求头，所以：

- 项目标识和接入码放在查询参数里：`POST /v1/track?app_id=<app_id>&key=<client_key>&sdk=<客户端名>%2F<版本>`；
- 请求体用字符串（浏览器会以 `text/plain` 发出，不会触发跨域预检），**不要压缩**；
- 我们不检查 `Content-Type`，`text/plain` 的请求照常处理；
- 大多数浏览器限制 sendBeacon 的请求体在 64 KB 左右，一次别发太多；
- sendBeacon 拿不到应答。返回 `true` 只表示浏览器接受了，可以把这些条目从本地删掉；返回 `false` 就留着下次再发。重复的我们按 `#uuid` 去重。

## 9. 例子

把 `<client_key>` 换成你的接入码。

普通上报：

```bash
curl -i -X POST https://collect.<域名>/v1/track \
  -H 'Content-Type: application/json' \
  -H 'X-App-Id: <app_id>' -H 'X-Client-Key: <client_key>' -H 'X-SDK: my-client/1.0.0' \
  --data-binary '[{"#type":"track","#event_name":"level_up","#time":"2026-12-01 10:15:30.123","#uuid":"0b2c1e7a-9d1f-4c55-8a1e-2f7a3c5d6e8f","#distinct_id":"device-001","#account_id":"R-1001","properties":{"#zone_offset":9,"level":3}}]'
```

应答：

```
HTTP/1.1 200 OK
X-Server-Time: 1796042103051
{"accepted":1,"code":0}
```

gzip 压缩：

```bash
printf '%s' "$EVENTS_JSON" | gzip | curl -X POST https://collect.<域名>/v1/track \
  -H 'Content-Type: application/json' -H 'Content-Encoding: gzip' \
  -H 'X-App-Id: <app_id>' -H 'X-Client-Key: <client_key>' --data-binary @-
```

调试模式（这条故意不带 `#uuid`）：

```bash
curl -X POST https://collect.<域名>/v1/track -H 'X-Debug: 1' \
  -H 'X-App-Id: <app_id>' -H 'X-Client-Key: <client_key>' \
  --data-binary '[{"#type":"track","#event_name":"level_up","#time":"2026-12-01 10:15:30","#distinct_id":"device-001"}]'
```

```json
{"code":0,"debug":[{"index":0,"result":"missing_field","detail":"#uuid"}]}
```

接入码不对：

```json
{"code":401,"message":"unknown app id or client key"}
```

类型不是 track：

```json
{"code":400,"message":"bad batch: event 0: only #type \"track\" is accepted"}
```

以上例子都在本机环境里实际执行过，应答和这里写的一致。

## 10. 自己实现客户端时的建议

不用 SDK、自己实现上报时，照下面做，行为就和 SDK 一样可靠。

### 每条事件

1. `#uuid` 在**生成事件时**就定下（UUID v4），存进本地缓存，重发时用同一个。
2. `#time` 用设备本地时间，按 `YYYY-MM-DD HH:MM:SS.mmm` 格式化；加上 `X-Server-Time` 校准出的时差（见下面）。
3. `properties` 里带上 `#zone_offset`（设备时区相对 UTC 的小时数）。
4. `#distinct_id`：客户端和游戏服务器必须用同一套，否则同一台设备会被当成两台。两种做法选一种：
   - **做法 A**：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端直接用它。
   - **做法 B**：都用客户端生成的：第一次启动时生成一个随机 ID 存起来，之后一直用它，并发给游戏服务器，让服务器上报时用同一个值。
5. `#account_id`：玩家登录后带上，登出后去掉。
6. 序列化后超过 64 KiB 的事件直接丢掉，不要发。

### 缓存和发送

1. 事件先写进本地的持久缓存（数据库、文件），再发送。**收到 200 之后**才从缓存里删掉这一批，发送期间新加的事件不受影响。
2. 每批最多 100 条、解压前最多 1 MiB。建议每 15 秒发一次、攒够 30 条立即发、App 退到后台时发一次。
3. 同一时间只有一个请求在发。
4. 请求超时设 30 秒，超时按网络错误处理。
5. 缓存设上限（比如 1 万条、7 天），超出时丢最旧的，免得设备长期离线时无限增长。

### 应答

按 §4 的表处理。伪代码：

```text
status, headers = POST /v1/track (batch)
if headers has X-Server-Time:
    clockOffset = X-Server-Time - deviceNowMillis()      // 存起来，之后生成 #time 时加上
if headers has X-Collect-Pause:
    pauseUntil = now + X-Collect-Pause 秒                  // 存起来；期间不采集、不上报
switch status:
    200:            删掉这一批；backoff = 0
    400:            删掉这一批（重试也一样被拒），记日志
    413:            这一批多于 1 条：下次每批条数减半再发；只有 1 条：删掉
    401:            保留；1 小时后再试（截止时间存起来）
    429:            保留；Retry-After 秒后再试（没有就 60 秒，最长按 1 小时；截止时间存起来）
    其他（5xx、超时、网络错误、别的状态码）:
                    保留；backoff = backoff ? min(backoff*2, 10 分钟) : 15 秒；backoff 之后再试
```

网络从断开变成连上、App 回到前台时，可以不等退避、立即试一次（401、429 的等待照样等）。

### 自查

- [ ] 用调试模式（`X-Debug: 1`）发一遍每种事件，每条都是 `ok`。
- [ ] 断网时事件留在缓存里，联网后补发；重发的事件 `#uuid` 不变。
- [ ] 把接入码改错，确认收到 401 后不删数据、不会每次启动都重试。
- [ ] 设备时钟调快两天，确认收到一次应答之后，新事件的 `#time` 回到了正确的时间。
