#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

typedef NS_ENUM(NSInteger, KPLogLevel) {
    KPLogLevelInfo = 0,
    KPLogLevelWarning = 1,
};

/// HTTP 应答。status 为 0 表示网络错误或超时；headers 的键一律小写。
typedef void (^KPHTTPCompletion)(NSInteger status,
                                 NSDictionary<NSString *, NSString *> *_Nullable headers,
                                 NSData *_Nullable body);

/// KPEnv：SDK 和平台打交道的所有地方（时钟、存储、网络、定时器、App 生命周期、设备信息、日志）。
/// App 里用的是 SDK 内置的实现；单元测试换成假的（假时钟、假 HTTP、假定时器、内存键值）。
/// 和 JS SDK 的 Env 对应。
@protocol KPEnv <NSObject>

/// 当前时间，Unix 毫秒。
- (int64_t)nowMs;
/// 设备当前时区相对 UTC 的小时数（可以是小数）。
- (double)zoneOffsetHours;
/// 随机 UUID v4（小写）。
- (NSString *)randomUUID;

/// 小的持久化键值（NSUserDefaults）。value 为 nil 表示删除。
- (nullable NSString *)stringForKey:(NSString *)key;
- (void)setString:(nullable NSString *)value forKey:(NSString *)key;

/// 设备 ID 的存储：iOS 上是 Keychain（卸载重装仍在）。
/// 返回 nil 时用 failed 区分"确实没有"（NO）和"读出错了、不知道有没有"（YES）：出错时 SDK 不会生成并保存新的设备 ID。
- (nullable NSString *)secureStringForKey:(NSString *)key failed:(nullable BOOL *)failed;
- (void)setSecureString:(nullable NSString *)value forKey:(NSString *)key;

/// SQLite 数据库文件的路径。返回 nil 表示没有可用的位置（只用内存）。
- (nullable NSString *)databasePath;

/// 发 POST 请求。completion 可以在任意线程回调，最多回调一次。返回取消请求的 block（可以为 nil）。
- (nullable dispatch_block_t)postToURL:(NSString *)url
                               headers:(NSDictionary<NSString *, NSString *> *)headers
                                  body:(NSData *)body
                            completion:(KPHTTPCompletion)completion;

/// 定时器：ms 毫秒后执行 block（任意线程），返回句柄，可以用 cancelTimer: 取消。
- (id)scheduleAfterMs:(int64_t)ms block:(dispatch_block_t)block;
- (void)cancelTimer:(id)handle;
/// 等调用方这一段同步代码跑完再执行（App 里是主线程的下一轮 runloop）。
- (void)runSoon:(dispatch_block_t)block;

/// 设备相关的预置属性：#os、#os_version、#device_model、#manufacturer、#app_version、#bundle_id、
/// #network_type、#screen_width、#screen_height、#system_language。取不到的不带。
- (NSDictionary<NSString *, id> *)deviceProperties;

/// 受保护的数据（Keychain、NSUserDefaults、数据库文件）能读了就执行 block：现在就能读时可以直接执行。
/// iOS 上设备开机后第一次解锁之前（预热启动、静默推送等后台唤醒）读不了，要等 UIApplicationProtectedDataDidBecomeAvailable。
/// SDK 把读回保存状态的那一步放在这之后；这期间的对外调用照常排队，不丢。
- (void)whenProtectedDataAvailable:(dispatch_block_t)block;

/// App 现在是否在前台。SDK 在 whenProtectedDataAvailable: 的 block 执行之后才读它。
- (BOOL)isForeground;
/// 注册 App 生命周期和网络变化的回调（只调用一次）。block 可以在任意线程回调。
/// background 带的是实现在退到后台的那一刻（iOS 上在主线程的通知回调里同步）开始的后台任务句柄（可以为 nil），
/// SDK 把缓存发完后用 endBackgroundTask: 结束它。时间用完时实现自己结束，重复结束要无害。
- (void)observeForeground:(dispatch_block_t)foreground
               background:(void (^)(id _Nullable backgroundTask))background
         networkAvailable:(dispatch_block_t)networkAvailable;
- (void)endBackgroundTask:(id)token;

- (void)log:(NSString *)message level:(KPLogLevel)level;

@end

NS_ASSUME_NONNULL_END
