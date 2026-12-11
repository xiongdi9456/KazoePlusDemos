#import <UIKit/UIKit.h>

@interface AppDelegate : UIResponder <UIApplicationDelegate>

@property (nonatomic, strong) UIWindow *window;

/// 归因 SDK 的回调里调一次（docs/ios-sdk.md §7）。参数从你们的归因 SDK 回调里取。
/// 返回写入的属性，拿不到归因或不是第一次时返回 nil（demo 用来显示）。
+ (NSDictionary<NSString *, id> *)onAttributionWithMediaSource:(NSString *)mediaSource
                                                                campaign:(NSString *)campaign
                                                           isFirstLaunch:(BOOL)isFirstLaunch;

@end
