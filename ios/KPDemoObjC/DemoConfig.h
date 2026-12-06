// 改成我们给你的三样东西。KP_DEMO_DEBUG 打开时数据不入库（联调用），上线前改成 NO。
#define KP_DEMO_APP_ID      @"your_app_id"
#define KP_DEMO_CLIENT_KEY  @"your_client_key"
#define KP_DEMO_SERVER_URL  @"https://collect.example.com"
#define KP_DEMO_DEBUG       YES
#define KP_DEMO_ENABLE_LOG  YES

// 设备 ID 要和游戏服务器用同一套（见 docs/ios-sdk.md §5）：
// - 做法 A：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK（填在这里）。
// - 做法 B：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器（[KazoePlus distinctId]），这里保持 nil。
#define KP_DEMO_GAME_DEVICE_ID nil
