// 改成我们给你的三样东西。debug 打开时数据不入库（联调用），上线前改成 false。
window.KP_DEMO_CONFIG = {
  appId: "your_app_id",
  clientKey: "your_client_key",
  serverUrl: "https://collect.example.com",
  appVersion: "1.0.0",
  debug: true,
  enableLog: true,
  // 设备 ID 要和游戏服务器用同一套（docs/js-sdk.md §5）。
  // 做法 A：游戏自己有设备 ID（游戏服务器也用它）→ 填上，初始化时传给 SDK；
  // 做法 B：游戏没有 → 不填，用 SDK 生成的，读出来发给游戏服务器（KazoePlus.getDistinctId()）。
  distinctId: undefined,
}
