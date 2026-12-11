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

        // 2. 紧跟在 Init 后面、第一次 Track 之前设置公共属性：启动事件也会带上
        KazoePlus.SetSuperProperties(new Dictionary<string, object> { ["channel"] = "demo" });
        // ⚠️ iOS、Android 包的归因渠道必须接入（unity-sdk.md §7；PC 包不接入）：media_source / campaign 也是公共属性，
        //    但这里还拿不到，要在归因 SDK 的回调里设，并记一条 attribution（自然量也记），见 KazoePlusDemo.cs 的 OnAttributionResult。
        //    拿不到归因时什么都别做，不要在这里先填 ""、"unknown" 占位。

        // 3. 做法 B：把 SDK 的设备 ID 发给游戏服务器（这里只打印出来，实际放进你们的登录请求里）
        Debug.Log("设备 ID（发给游戏服务器，服务器上报时 #distinct_id 用它）：" + KazoePlus.GetDistinctId());
    }
}
