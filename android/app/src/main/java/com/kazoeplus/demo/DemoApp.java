package com.kazoeplus.demo;

import android.app.Application;

import com.kazoeplus.sdk.KPConfig;
import com.kazoeplus.sdk.KazoePlus;

import org.json.JSONException;
import org.json.JSONObject;

public class DemoApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();

        // 1. 在 Application.onCreate 里尽早初始化：冷启动的 kp_app_start 不会漏
        KazoePlus.init(this, new KPConfig(DemoConfig.APP_ID, DemoConfig.CLIENT_KEY, DemoConfig.SERVER_URL)
                .setDebug(DemoConfig.DEBUG)          // 调试模式：每条立即发送、服务端当场校验，数据不入库
                .setEnableLog(DemoConfig.ENABLE_LOG) // Logcat 里筛选标签 KazoePlus 看日志
                .setRequireConsent(false));          // 需要先征求同意时改成 true，同意后调用 optInTracking()

        // 2. 紧跟在 init 后面、第一次 track 之前设置公共属性：启动事件也会带上
        try {
            KazoePlus.setSuperProperties(new JSONObject().put("channel", "demo"));
        } catch (JSONException ignored) {
        }
    }
}
