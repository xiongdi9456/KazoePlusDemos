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

    // 2. 归因渠道（必须接入，docs/ios-sdk.md §7）：在这里初始化你们的归因 SDK（AppsFlyer、Adjust、Singular 等），
    //    在它的归因回调里调 [AppDelegate onAttributionWithMediaSource:...]，设公共属性 media_source / campaign。
    //    demo 没接归因 SDK，用界面上「模拟归因回调」的两个按钮代替回调。

    // 3. 做法 B：把 SDK 的设备 ID 发给游戏服务器（这里只打印出来，实际放进你们的登录请求里）
    NSLog(@"设备 ID（发给游戏服务器，服务器上报时 #distinct_id 用它）：%@", [KazoePlus distinctId]);

    self.window = [[UIWindow alloc] initWithFrame:[UIScreen mainScreen].bounds];
    self.window.rootViewController =
        [[UINavigationController alloc] initWithRootViewController:[[ViewController alloc] init]];
    [self.window makeKeyAndVisible];
    return YES;
}

+ (NSDictionary<NSString *, id> *)onAttributionWithMediaSource:(NSString *)mediaSource
                                                       campaign:(NSString *)campaign
                                                  isFirstLaunch:(BOOL)isFirstLaunch {
    if (!isFirstLaunch) return nil;              // 只写第一次
    if (mediaSource.length == 0) return nil;     // 拿不到归因：什么都不做
    // 不要传 @""、@"unknown" 这类占位值：后台会把它当成真实渠道记下来，而且取首次值，之后改不回来
    NSMutableDictionary *props = [NSMutableDictionary dictionary];
    props[@"media_source"] = mediaSource.lowercaseString;   // 必填，转小写；自然量传 @"organic"
    if (campaign.length > 0) props[@"campaign"] = campaign.lowercaseString;
    [KazoePlus setSuperProperties:props];                   // 之后每条事件都带归因渠道，下次启动还在
    [KazoePlus track:@"attribution" properties:props];      // 记一条 attribution，自然量也记
    return props;
}

@end
