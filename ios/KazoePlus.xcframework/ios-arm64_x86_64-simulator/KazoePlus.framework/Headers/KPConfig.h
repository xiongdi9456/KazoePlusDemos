#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/// 自动采集的事件，可以分别关掉。默认全开。
typedef NS_OPTIONS(NSUInteger, KPAutoTrackOptions) {
    KPAutoTrackNone = 0,
    /// kp_app_install：第一次启动
    KPAutoTrackInstall = 1 << 0,
    /// kp_app_start：冷启动、从后台回到前台
    KPAutoTrackStart = 1 << 1,
    /// kp_app_end：退到后台，带 #duration
    KPAutoTrackEnd = 1 << 2,
    KPAutoTrackAll = KPAutoTrackInstall | KPAutoTrackStart | KPAutoTrackEnd,
};

/// KazoePlus 的初始化配置。appId、clientKey、serverUrl 必填。
@interface KPConfig : NSObject <NSCopying>

@property (nonatomic, copy) NSString *appId;
@property (nonatomic, copy) NSString *clientKey;
/// 形如 https://collect.example.com，SDK 自己拼 /v1/track。
@property (nonatomic, copy) NSString *serverUrl;
/// 调试模式：每条立即单独发送、带 X-Debug: 1，数据不入库。默认关。
@property (nonatomic) BOOL debug;
/// 打印日志（os_log，标签 KazoePlus）。默认关。
@property (nonatomic) BOOL enableLog;
/// 需要玩家同意（optInTracking）之后才采集。默认关。
@property (nonatomic) BOOL requireConsent;
/// 自动采集哪些事件。默认 KPAutoTrackAll。
@property (nonatomic) KPAutoTrackOptions autoTrack;
/// 定时发送的间隔（秒）。默认 15；不是正数时用默认值，小于 1 按 1 算。
@property (nonatomic) NSTimeInterval flushInterval;
/// 攒够多少条就发送。默认 30；小于 1 时用默认值。
@property (nonatomic) NSInteger flushBulkSize;

- (instancetype)initWithAppId:(NSString *)appId
                    clientKey:(NSString *)clientKey
                    serverUrl:(NSString *)serverUrl NS_DESIGNATED_INITIALIZER;
+ (instancetype)configWithAppId:(NSString *)appId
                      clientKey:(NSString *)clientKey
                      serverUrl:(NSString *)serverUrl NS_SWIFT_UNAVAILABLE("用 init(appId:clientKey:serverUrl:)");
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;

@end

NS_ASSUME_NONNULL_END
