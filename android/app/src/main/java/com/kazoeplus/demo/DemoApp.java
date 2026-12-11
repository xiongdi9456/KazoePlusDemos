package com.kazoeplus.demo;

import android.app.Application;

import com.kazoeplus.sdk.KPConfig;
import com.kazoeplus.sdk.KazoePlus;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Locale;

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

        // 2. 归因渠道（必须接入，docs/android-sdk.md §7）：在这里初始化你们的归因 SDK（AppsFlyer、Adjust、Singular 等），
        //    在它的归因回调里调 DemoApp.onAttributionResult，设公共属性 media_source / campaign。
        //    demo 没接归因 SDK，用界面上「模拟归因回调」的两个按钮代替回调。

        // 3. 做法 B：把 SDK 的设备 ID 发给游戏服务器（这里只打印出来，实际放进你们的登录请求里）
        android.util.Log.i("KPDemo", "设备 ID（发给游戏服务器，服务器上报时 #distinct_id 用它）：" + KazoePlus.getDistinctId());
    }

    /**
     * 归因 SDK 的回调里调一次（docs/android-sdk.md §7）。参数从你们的归因 SDK 回调里取。
     * 返回写入的属性，拿不到归因或不是第一次时返回 null（demo 用来显示）。
     */
    public static JSONObject onAttributionResult(String mediaSource, String campaign, boolean isFirstLaunch) {
        if (!isFirstLaunch) return null;                                   // 只写第一次
        if (mediaSource == null || mediaSource.isEmpty()) return null;     // 拿不到归因：什么都不做
        // 不要传 ""、"unknown" 这类占位值：后台会把它当成真实渠道记下来，而且取首次值，之后改不回来
        try {
            JSONObject props = new JSONObject()
                    .put("media_source", mediaSource.toLowerCase(Locale.ROOT));   // 必填，转小写；自然量传 "organic"
            if (campaign != null && !campaign.isEmpty()) props.put("campaign", campaign.toLowerCase(Locale.ROOT));
            KazoePlus.setSuperProperties(props);            // 之后每条事件都带归因渠道，下次启动还在
            KazoePlus.track("attribution", props);          // 记一条 attribution，自然量也记
            return props;
        } catch (JSONException e) {
            return null;
        }
    }
}
