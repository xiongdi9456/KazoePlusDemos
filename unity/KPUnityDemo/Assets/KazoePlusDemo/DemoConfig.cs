/// <summary>改成我们给你的三样东西。Debug 打开时数据不入库（联调用），上线前改成 false。</summary>
public static class DemoConfig
{
    public const string AppId = "your_app_id";
    public const string ClientKey = "your_client_key";
    public const string ServerUrl = "https://collect.example.com";
    public const bool Debug = true;
    public const bool EnableLog = true;
    /// <summary>
    /// 设备 ID 要和游戏服务器用同一套（unity-sdk.md §5）。
    /// 做法 A：游戏自己有设备 ID（游戏服务器也用它）→ 填上，初始化时传给 SDK；
    /// 做法 B：游戏没有 → 不填，用 SDK 生成的，读出来发给游戏服务器（KazoePlus.GetDistinctId()）。
    /// </summary>
    public const string GameDeviceId = null;
}
