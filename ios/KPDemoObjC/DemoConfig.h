// 改成我们给你的三样东西。KP_DEMO_DEBUG 打开时数据不入库（联调用），上线前改成 NO。
#define KP_DEMO_APP_ID      @"your_app_id"
#define KP_DEMO_CLIENT_KEY  @"your_client_key"
#define KP_DEMO_SERVER_URL  @"https://collect.example.com"
#define KP_DEMO_DEBUG       YES
#define KP_DEMO_ENABLE_LOG  YES

// 设备 ID 要和游戏服务器用同一套（见 docs/ios-sdk.md §5）：
// - 做法 A：游戏自己有设备 ID（游戏服务器也用它）→ 在这里填上，初始化时传给 SDK。
// - 做法 B：游戏没有 → 保持 nil，用 SDK 生成的，[KazoePlus distinctId] 读出来发给游戏服务器。
#define KP_DEMO_GAME_DEVICE_ID nil
