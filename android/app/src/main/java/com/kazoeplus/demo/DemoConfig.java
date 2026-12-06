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
     * 做法 A：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK（填在这里）；
     * 做法 B：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器（KazoePlus.getDistinctId()），这里不填。
     */
    static final String GAME_DEVICE_ID = null;

    private DemoConfig() {
    }
}
