using System.Collections.Generic;
using KazoePlusSdk;
using KazoePlusSdk.Core;
using UnityEngine;

/// <summary>
/// 挂在第一个场景（Demo）里的一个 GameObject 上：在 Awake 里初始化 KazoePlus。
/// 接入说明见 Packages/KazoePlus SDK 里的 Documentation~/unity-sdk.md（或发布包里的 docs/unity-sdk.md）。
/// </summary>
public class KazoePlusBoot : MonoBehaviour
{
    void Awake()
    {
        // 1. 在主线程上尽早初始化，只认第一次（切场景时重复调用没关系）
        KazoePlus.Init(new KPConfig(DemoConfig.AppId, DemoConfig.ClientKey, DemoConfig.ServerUrl)
        {
            Debug = DemoConfig.Debug,          // 调试模式：每条立即发送、服务端当场校验，数据不入库
            EnableLog = DemoConfig.EnableLog,  // 编辑器和 PC 上在 Console 看日志，手机上在原生日志（Xcode 控制台 / Logcat）
            RequireConsent = false,            // 需要先征求同意时改成 true，同意后调用 OptInTracking()
            AutoTrack = KPAutoTrack.All,       // kp_app_install、kp_app_start、kp_app_end
            DistinctId = DemoConfig.GameDeviceId, // 做法 A：游戏自己内部的设备 ID；null 时用 SDK 生成的（做法 B）
        });

        // 2. 归因渠道（iOS、Android 包必须接入，unity-sdk.md §7；PC 包不接入）：在这里初始化你们的归因 SDK
        //    （AppsFlyer、Adjust、Singular 等），在它的归因回调里调 KazoePlusBoot.OnAttributionResult，设公共属性 media_source / campaign。
        //    demo 没接归因 SDK，用界面上「模拟归因回调」的两个按钮代替回调。

        // 3. 做法 B：把 SDK 的设备 ID 发给游戏服务器（这里只打印出来，实际放进你们的登录请求里）
        Debug.Log("设备 ID（发给游戏服务器，服务器上报时 #distinct_id 用它）：" + KazoePlus.GetDistinctId());
    }

#if UNITY_IOS || UNITY_ANDROID
    /// <summary>
    /// 归因 SDK 的回调里调一次（iOS、Android 包必须接入，unity-sdk.md §7；PC 包不接入）。参数从你们的归因 SDK 回调里取。
    /// 返回写入的属性，拿不到归因或不是第一次时返回 null（demo 用来显示）。
    /// </summary>
    public static Dictionary<string, object> OnAttributionResult(string mediaSource, string campaign, bool isFirstLaunch)
    {
        if (!isFirstLaunch) return null;                     // 只写第一次
        if (string.IsNullOrEmpty(mediaSource)) return null;  // 拿不到归因：什么都不做
        // 不要传 ""、"unknown" 这类占位值：后台会把它当成真实渠道记下来，而且取首次值，之后改不回来
        var props = new Dictionary<string, object> { ["media_source"] = mediaSource.ToLowerInvariant() }; // 必填，转小写；自然量传 "organic"
        if (!string.IsNullOrEmpty(campaign)) props["campaign"] = campaign.ToLowerInvariant();
        KazoePlus.SetSuperProperties(props);                 // 之后每条事件都带归因渠道，下次启动还在
        KazoePlus.Track("attribution", props);               // 记一条 attribution，自然量也记
        return props;
    }
#endif
}
