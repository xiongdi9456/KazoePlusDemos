#import "AppDelegate.h"
#import <KazoePlus/KazoePlus.h>
#import "DemoConfig.h"
#import "ViewController.h"

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions {
    // 1. 在 didFinishLaunching 里尽早初始化
    KPConfig *config = [[KPConfig alloc] initWithAppId:KP_DEMO_APP_ID
                                             clientKey:KP_DEMO_CLIENT_KEY
                                             serverUrl:KP_DEMO_SERVER_URL];
    config.debug = KP_DEMO_DEBUG;            // 调试模式：每条立即发送、服务端当场校验，数据不入库
    config.enableLog = KP_DEMO_ENABLE_LOG;   // Xcode 控制台里看 [KazoePlus] 日志
    config.requireConsent = NO;              // 需要先征求同意时改成 YES，同意后调用 [KazoePlus optInTracking]
    config.distinctId = KP_DEMO_GAME_DEVICE_ID;  // 做法 A：游戏自己内部的设备 ID；nil 时用 SDK 生成的（做法 B）
    [KazoePlus initWithConfig:config];

    // 2. 紧跟在 init 后面、第一次 track 之前设置公共属性：启动事件也会带上
    [KazoePlus setSuperProperties:@{@"channel": @"appstore"}];
    // ⚠️ 归因渠道必须接入（docs/ios-sdk.md §7）：media_source / campaign 也是公共属性，但这里还拿不到，
    //    要在归因 SDK 的回调里设，并记一条 attribution（自然量也记），见 ViewController.m 的 onAttributionWithMediaSource。
    //    拿不到归因时什么都别做，不要在这里先填 @""、@"unknown" 占位。

    // 3. 做法 B：把 SDK 的设备 ID 发给游戏服务器（这里只打印出来，实际放进你们的登录请求里）
    NSLog(@"设备 ID（发给游戏服务器，服务器上报时 #distinct_id 用它）：%@", [KazoePlus distinctId]);

    self.window = [[UIWindow alloc] initWithFrame:[UIScreen mainScreen].bounds];
    self.window.rootViewController =
        [[UINavigationController alloc] initWithRootViewController:[[ViewController alloc] init]];
    [self.window makeKeyAndVisible];
    return YES;
}

@end
