#import <Foundation/Foundation.h>
#import "KPConfig.h"
#import "KPEnv.h"
#import "KPCore.h"
#import "KPUtil.h"

NS_ASSUME_NONNULL_BEGIN

/// KazoePlus 客户端埋点 SDK。所有方法任意线程可调，不抛异常；参数不对时只在打开日志时提示、忽略这次调用。
/// init 之前调用其他方法什么都不做，并用警告级别提示一次。
@interface KazoePlus : NSObject

/// 初始化。只认第一次，再次调用忽略。
+ (void)initWithConfig:(KPConfig *)config NS_SWIFT_NAME(initialize(config:));
/// 上报一条事件。properties 的值可以是字符串、数字、布尔、NSNull、NSDate、数组、字典。
+ (void)track:(NSString *)eventName properties:(nullable NSDictionary<NSString *, id> *)properties NS_SWIFT_NAME(track(_:properties:));
+ (void)track:(NSString *)eventName NS_SWIFT_NAME(track(_:));
/// 绑定角色 ID（#account_id），保存下来，下次启动自动带上。
+ (void)login:(NSString *)accountId NS_SWIFT_NAME(login(_:));
+ (void)logout;
/// 指定设备 ID（#distinct_id），保存下来。
+ (void)setDistinctId:(NSString *)distinctId NS_SWIFT_NAME(setDistinctId(_:));
/// 读设备 ID。还没 init 时是空字符串。
+ (NSString *)distinctId;
+ (void)setSuperProperties:(NSDictionary<NSString *, id> *)properties NS_SWIFT_NAME(setSuperProperties(_:));
+ (void)unsetSuperProperty:(NSString *)name NS_SWIFT_NAME(unsetSuperProperty(_:));
+ (void)clearSuperProperties;
/// 立即发送本地缓存的数据。
+ (void)flush;
/// 暂停、恢复采集（暂停期间的 track 直接丢弃）。
+ (void)enableTracking:(BOOL)enabled NS_SWIFT_NAME(enableTracking(_:));
/// 玩家拒绝采集：清空本地缓存、删掉角色 ID，之后什么都不采集（重启后也是）。
+ (void)optOutTracking;
/// 玩家同意采集。
+ (void)optInTracking;

/// SDK 版本，"1.0.0"。
+ (NSString *)sdkVersion;

- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;

@end

NS_ASSUME_NONNULL_END
