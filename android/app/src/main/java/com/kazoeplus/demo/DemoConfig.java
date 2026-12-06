package com.kazoeplus.demo;

/** 改成我们给你的三样东西。DEBUG 打开时数据不入库（联调用），上线前改成 false。 */
final class DemoConfig {
    static final String APP_ID = "your_app_id";
    static final String CLIENT_KEY = "your_client_key";
    static final String SERVER_URL = "https://collect.example.com";
    static final boolean DEBUG = true;
    static final boolean ENABLE_LOG = true;
    /**
     * 设备 ID 要和游戏服务器用同一套（docs/android-sdk.md §5）。
     * 做法 A：游戏自己有设备 ID（游戏服务器也用它）→ 填上，初始化时传给 SDK；
     * 做法 B：游戏没有 → 不填，用 SDK 生成的，读出来发给游戏服务器（KazoePlus.getDistinctId()）。
     */
    static final String GAME_DEVICE_ID = null;

    private DemoConfig() {
    }
}
