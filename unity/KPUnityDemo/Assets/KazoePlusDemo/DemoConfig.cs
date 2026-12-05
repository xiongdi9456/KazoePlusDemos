/// <summary>改成我们给你的三样东西。Debug 打开时数据不入库（联调用），上线前改成 false。</summary>
public static class DemoConfig
{
    public const string AppId = "your_app_id";
    public const string ClientKey = "your_client_key";
    public const string ServerUrl = "https://collect.example.com";
    public const bool Debug = true;
    public const bool EnableLog = true;
}
