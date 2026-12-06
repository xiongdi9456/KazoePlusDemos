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
    /// 做法 A：都用游戏自己内部的设备 ID（游戏自己生成或者接入的其他 SDK 生成），客户端初始化时传入 KazoePlus SDK（填在这里）；
    /// 做法 B：都用 KazoePlus SDK 生成的，客户端读出来发给游戏服务器（KazoePlus.GetDistinctId()），这里不填。
    /// </summary>
    public const string GameDeviceId = null;
}
