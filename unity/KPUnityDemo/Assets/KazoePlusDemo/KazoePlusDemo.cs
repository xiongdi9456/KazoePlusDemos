using System;
using System.Collections.Generic;
using KazoePlusSdk;
using UnityEngine;

/// <summary>
/// 按钮对应接入文档（unity-sdk.md）里的接口和埋点场景。用 IMGUI 画界面，不依赖 UGUI，任何 Unity 版本都能直接跑。
/// 看结果：编辑器和 PC 上在 Console 里找 "[KazoePlus] 调试：xxx → ok"；手机上在 Xcode 控制台 / Logcat（标签 KazoePlus）。
/// </summary>
public class KazoePlusDemo : MonoBehaviour
{
    readonly List<string> log = new List<string>();
    Vector2 scroll;

    void Login(string roleId, int serverId)
    {
        KazoePlus.Login(roleId);                                                                    // 之后每条事件都带 #account_id
        KazoePlus.SetSuperProperties(new Dictionary<string, object> { ["server_id"] = serverId }); // 之后每条事件都带区服
        KazoePlus.Track("role_login", new Dictionary<string, object> { ["role_level"] = 10 });
        Append($"Login({roleId})，公共属性 server_id={serverId}，Track role_login");
    }

    void Logout()
    {
        KazoePlus.Track("role_logout");          // 先记事件（这条还带着角色 ID）
        KazoePlus.Logout();
        KazoePlus.UnsetSuperProperty("server_id");
        Append("Track role_logout，Logout()");
    }

#if UNITY_IOS || UNITY_ANDROID
    /// <summary>
    /// 归因渠道（iOS、Android 包必须接入，unity-sdk.md §7；PC 包不接入）。方法名、参数换成你们的归因 SDK 回调给的。
    /// 拿不到归因时什么都不做：不设 media_source、不记 attribution，不要传 ""、"unknown" 这类占位值。
    /// </summary>
    void OnAttributionResult(string mediaSource, string campaign, bool isFirstLaunch)
    {
        if (!isFirstLaunch) return;                          // 只写第一次
        if (string.IsNullOrEmpty(mediaSource)) return;       // 拿不到归因就不设
        var props = new Dictionary<string, object> { ["media_source"] = mediaSource.ToLowerInvariant() }; // 转小写；自然量传 "organic"
        if (!string.IsNullOrEmpty(campaign)) props["campaign"] = campaign.ToLowerInvariant();
        KazoePlus.SetSuperProperties(props);                 // 之后每条事件都带归因渠道
        KazoePlus.Track("attribution", props);               // 记一条 attribution，自然量也记
        Append("公共属性 media_source=" + props["media_source"] + "，Track attribution");
    }
#endif

    void Pay()
    {
        KazoePlus.Track("pay_success", new Dictionary<string, object>
        {
            ["order_id"] = "20261201-000123",
            ["product_id"] = "gem_pack_6",
            ["amount"] = 6.0,
            ["currency"] = "CNY",
            ["pay_channel"] = "appstore",
        });
        Append("Track pay_success");
    }

    void Stage()
    {
        KazoePlus.Track("stage_end", new Dictionary<string, object>
        {
            ["stage_id"] = "1-4",
            ["result"] = "win",
            ["duration_sec"] = 95,
            ["stars"] = 3,
            ["used_items"] = new List<object> { "potion", "bomb" },
            ["finished_at"] = DateTime.Now,     // DateTime 上报成 "YYYY-MM-DD HH:MM:SS.mmm"
        });
        Append("Track stage_end");
    }

    void Guide()
    {
        KazoePlus.Track("guide_step", new Dictionary<string, object> { ["step"] = 5, ["step_name"] = "first_summon" });
        Append("Track guide_step");
    }

    void Append(string s)
    {
        log.Add(DateTime.Now.ToString("HH:mm:ss") + "  " + s);
        if (log.Count > 50) log.RemoveAt(0);
    }

    void OnGUI()
    {
        // 按屏幕大小放大，手机上也点得到
        float scale = Mathf.Max(1f, Screen.height / 720f);
        GUI.matrix = Matrix4x4.Scale(new Vector3(scale, scale, 1));
        float w = Screen.width / scale - 20, h = Screen.height / scale - 20;

        GUILayout.BeginArea(new Rect(10, 10, w, h));
        GUILayout.Label("KazoePlus Unity Demo　SDK " + KazoePlus.Version);
        GUILayout.Label("设备 ID：" + KazoePlus.GetDistinctId());

        GUILayout.Label("角色");
        GUILayout.BeginHorizontal();
        if (GUILayout.Button("登录 R-1001（区服 12）")) Login("R-1001", 12);
        if (GUILayout.Button("切换 R-2002（区服 15）")) Login("R-2002", 15);
        if (GUILayout.Button("登出")) Logout();
        GUILayout.EndHorizontal();

        GUILayout.Label("事件");
        GUILayout.BeginHorizontal();
        if (GUILayout.Button("充值成功")) Pay();
        if (GUILayout.Button("关卡结束")) Stage();
        if (GUILayout.Button("新手引导第 5 步")) Guide();
        if (GUILayout.Button("立即发送")) { KazoePlus.Flush(); Append("Flush()"); }
        GUILayout.EndHorizontal();

#if UNITY_IOS || UNITY_ANDROID
        // iOS、Android 包必须接入（unity-sdk.md §7）：在你们的归因 SDK（AppsFlyer、Adjust、Singular 等）回调里调一次 OnAttributionResult
        GUILayout.Label("归因渠道（iOS、Android 包必须接入）");
        GUILayout.BeginHorizontal();
        if (GUILayout.Button("模拟归因回调：买量（Facebook Ads）")) OnAttributionResult("Facebook Ads", "Spring_Sale", true);
        if (GUILayout.Button("模拟归因回调：自然量")) OnAttributionResult("organic", null, true);
        GUILayout.EndHorizontal();
#else
        GUILayout.Label("归因渠道：PC 包不接入（只有 iOS、Android 包要接；编辑器里切到 iOS 或 Android 平台能看到示例）");
#endif

        GUILayout.Label("授权");
        GUILayout.BeginHorizontal();
        if (GUILayout.Button("玩家同意采集")) { KazoePlus.OptInTracking(); Append("OptInTracking()"); }
        if (GUILayout.Button("玩家拒绝采集")) { KazoePlus.OptOutTracking(); Append("OptOutTracking()：清空本地缓存，之后不再采集"); }
        GUILayout.EndHorizontal();

        GUILayout.Label("本次操作记录");
        scroll = GUILayout.BeginScrollView(scroll);
        for (int i = log.Count - 1; i >= 0; i--) GUILayout.Label(log[i]);
        GUILayout.EndScrollView();
        GUILayout.EndArea();
    }
}
