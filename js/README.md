# KazoePlus JS Demo

网页游戏接入 KazoePlus JS SDK 的示例。接入说明见 [docs/js-sdk.md](../docs/js-sdk.md)。

## 支持的平台

| 项 | 说明 |
|---|---|
| 运行环境 | 浏览器：近两年的 Chrome、Edge、Firefox、Safari，电脑和手机上的都行 |
| 不支持 | 微信小游戏等非浏览器环境、Unity 打的 WebGL 包 |
| 实际验证过 | Chrome（桌面） |

## 运行

1. 改 `config.js`：填上我们给你的 `appId`、`clientKey`、`serverUrl`。
2. 用任意静态服务器打开这个目录（直接双击 `index.html` 用 `file://` 打开时浏览器会限制 localStorage 等功能）：

   ```bash
   python3 -m http.server 8000
   ```

   浏览器打开 http://localhost:8000/ ，地址后面加 `?utm_source=facebook&utm_campaign=spring_sale` 可以看到归因渠道公共属性的效果（只在第一次打开时写；要再看一次，在开发者工具里清掉这个网站的 localStorage）。
3. 打开开发者工具的 Console，点按钮，看到 `[KazoePlus] 调试：xxx → ok` 就说明数据格式没问题。

`config.js` 里默认开着调试模式（数据不入库），正式接入时改成 `false`。

**设备 ID**：客户端和游戏服务器上报的设备 ID（`#distinct_id`）必须是同一套。两种做法选一种：**做法 A**：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK，填进 `config.js` 的 `distinctId`；**做法 B**：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器（`KazoePlus.getDistinctId()`），这里不填，demo 启动时会把它打印出来。详见 [docs/js-sdk.md](../docs/js-sdk.md) §5「设备 ID 要和游戏服务器用同一套」。

## 文件

| 文件 | 说明 |
|---|---|
| `index.html` 的 `recordAttribution` | 归因渠道（**可选**，投了广告时；docs/js-sdk.md 常见埋点场景）：第一次打开时读链接里的 `utm_source`、`utm_campaign`，没带就什么都不做 |
| `kazoeplus.js` | SDK（发布包 `js/` 下的同名文件） |
| `config.js` | 接入信息和调试开关 |
| `index.html` | 示例：初始化、公共属性、登录/切换角色/登出、几类典型事件、授权、flush |
