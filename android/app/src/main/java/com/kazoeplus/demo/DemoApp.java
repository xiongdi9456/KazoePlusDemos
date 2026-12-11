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
                .setRequireConsent(false)            // 需要先征求同意时改成 true，同意后调用 optInTracking()
                .setDistinctId(DemoConfig.GAME_DEVICE_ID)); // 做法 A：游戏自己内部的设备 ID；null 时用 SDK 生成的（做法 B）

        // 2. 紧跟在 init 后面、第一次 track 之前设置公共属性：启动事件也会带上
        try {
            KazoePlus.setSuperProperties(new JSONObject().put("channel", "demo"));
        } catch (JSONException ignored) {
        }
        // ⚠️ 归因渠道必须接入（docs/android-sdk.md §7）：media_source / campaign 也是公共属性，但这里还拿不到，
        //    要在归因 SDK 的回调里设，并记一条 attribution（自然量也记），见 MainActivity.java 的 onAttribution。
        //    拿不到归因时什么都别做，不要在这里先填 ""、"unknown" 占位。

        // 3. 做法 B：把 SDK 的设备 ID 发给游戏服务器（这里只打印出来，实际放进你们的登录请求里）
        android.util.Log.i("KPDemo", "设备 ID（发给游戏服务器，服务器上报时 #distinct_id 用它）：" + KazoePlus.getDistinctId());
    }
}
