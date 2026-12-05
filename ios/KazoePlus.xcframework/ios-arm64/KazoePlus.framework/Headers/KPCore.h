#import <Foundation/Foundation.h>
#import "KPConfig.h"
#import "KPEnv.h"

NS_ASSUME_NONNULL_BEGIN

/// SDK 版本。
FOUNDATION_EXPORT NSString *const KPSDKVersion;

/// KPCore：SDK 的全部逻辑，一个实例对应一个 KPEnv。
/// 接入方用 KazoePlus 的类方法就行，它背后是一个用内置环境的 KPCore。
/// 单元测试直接创建 KPCore，传入假环境。
///
/// 对外方法任意线程可调、不抛异常；调用方线程上只做参数检查，其余放到内部的串行队列里做。
/// synchronous 为 YES 时不用队列、在调用方线程上直接执行（只给单线程的单元测试用）。
@interface KPCore : NSObject

- (instancetype)initWithEnv:(id<KPEnv>)env synchronous:(BOOL)synchronous NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;

- (void)setupWithConfig:(KPConfig *)config;
- (void)track:(NSString *)eventName properties:(nullable NSDictionary *)properties;
- (void)login:(NSString *)accountId;
- (void)logout;
- (void)setDistinctId:(NSString *)distinctId;
/// 还没 init 时是空字符串。
- (NSString *)distinctId;
- (void)setSuperProperties:(NSDictionary *)properties;
- (void)unsetSuperProperty:(NSString *)name;
- (void)clearSuperProperties;
- (void)flush;
- (void)enableTracking:(BOOL)enabled;
- (void)optOutTracking;
- (void)optInTracking;

/// 等内部队列里已经排着的工作做完（不等网络应答）。只给测试和诊断用；不要在主线程上频繁调用。
- (void)waitUntilIdle;

@end

NS_ASSUME_NONNULL_END
