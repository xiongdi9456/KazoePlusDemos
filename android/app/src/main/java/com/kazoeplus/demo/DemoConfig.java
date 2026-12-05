package com.kazoeplus.demo;

/** 改成我们给你的三样东西。DEBUG 打开时数据不入库（联调用），上线前改成 false。 */
final class DemoConfig {
    static final String APP_ID = "your_app_id";
    static final String CLIENT_KEY = "your_client_key";
    static final String SERVER_URL = "https://collect.example.com";
    static final boolean DEBUG = true;
    static final boolean ENABLE_LOG = true;

    private DemoConfig() {
    }
}
