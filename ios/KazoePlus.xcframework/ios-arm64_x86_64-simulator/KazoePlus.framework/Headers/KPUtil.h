#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/// 把 Unix 毫秒按给定时区（相对 UTC 的小时数，可以是小数）写成 YYYY-MM-DD HH:MM:SS.mmm。
FOUNDATION_EXPORT NSString *KPFormatTime(int64_t ms, double zoneOffsetHours);

/// gzip 压缩（zlib，windowBits 15+16）。失败返回 nil。
FOUNDATION_EXPORT NSData *_Nullable KPGzip(NSData *data);

NS_ASSUME_NONNULL_END
