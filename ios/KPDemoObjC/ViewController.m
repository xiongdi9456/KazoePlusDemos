#import "ViewController.h"
#import <KazoePlus/KazoePlus.h>

@interface ViewController ()
@property (nonatomic, strong) UIStackView *stack;
@property (nonatomic, strong) UILabel *info;
@property (nonatomic, strong) UITextView *logView;
@property (nonatomic, strong) NSMutableDictionary<NSValue *, void (^)(void)> *actions;
@end

@implementation ViewController

- (void)viewDidLoad {
    [super viewDidLoad];
    self.title = @"KazoePlus Demo (ObjC)";
    self.view.backgroundColor = [UIColor systemBackgroundColor];
    self.actions = [NSMutableDictionary dictionary];

    UIScrollView *scroll = [[UIScrollView alloc] init];
    scroll.translatesAutoresizingMaskIntoConstraints = NO;
    [self.view addSubview:scroll];
    self.stack = [[UIStackView alloc] init];
    self.stack.axis = UILayoutConstraintAxisVertical;
    self.stack.spacing = 8;
    self.stack.translatesAutoresizingMaskIntoConstraints = NO;
    [scroll addSubview:self.stack];
    [NSLayoutConstraint activateConstraints:@[
        [scroll.topAnchor constraintEqualToAnchor:self.view.safeAreaLayoutGuide.topAnchor],
        [scroll.bottomAnchor constraintEqualToAnchor:self.view.bottomAnchor],
        [scroll.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor],
        [scroll.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor],
        [self.stack.topAnchor constraintEqualToAnchor:scroll.contentLayoutGuide.topAnchor constant:16],
        [self.stack.bottomAnchor constraintEqualToAnchor:scroll.contentLayoutGuide.bottomAnchor constant:-16],
        [self.stack.leadingAnchor constraintEqualToAnchor:scroll.frameLayoutGuide.leadingAnchor constant:16],
        [self.stack.trailingAnchor constraintEqualToAnchor:scroll.frameLayoutGuide.trailingAnchor constant:-16],
    ]];

    self.info = [[UILabel alloc] init];
    self.info.numberOfLines = 0;
    self.info.font = [UIFont systemFontOfSize:13];
    [self.stack addArrangedSubview:self.info];
    [self refreshInfo];

    __weak typeof(self) weakSelf = self;

    [self section:@"角色"];
    [self button:@"登录角色 R-1001（区服 12）" action:^{ [weakSelf loginRole:@"R-1001" serverId:12]; }];
    [self button:@"切换角色 R-2002（区服 15）" action:^{ [weakSelf loginRole:@"R-2002" serverId:15]; }];
    [self button:@"登出" action:^{ [weakSelf logoutRole]; }];

    [self section:@"事件"];
    [self button:@"充值成功" action:^{
        [KazoePlus track:@"pay_success" properties:@{
            @"order_id": @"20261201-000123",
            @"product_id": @"gem_pack_6",
            @"amount": @6.0,
            @"currency": @"CNY",
            @"pay_channel": @"appstore",
        }];
        [weakSelf append:@"track pay_success"];
    }];
    [self button:@"关卡结束" action:^{
        NSInteger stars = 3;
        NSString *usedItem = nil;   // 可能为空的值：字典字面量里放 nil 会闪退，所以写成 ?: [NSNull null]
        [KazoePlus track:@"stage_end" properties:@{
            @"stage_id": @"1-4",
            @"result": @"win",
            @"duration_sec": @95,
            @"stars": @(stars),                       // 变量要装箱
            @"used_items": @[@"potion", @"bomb"],
            @"last_item": usedItem ?: [NSNull null],  // 上报成 null
            @"finished_at": [NSDate date],            // NSDate 上报成 "YYYY-MM-DD HH:MM:SS.mmm"
        }];
        [weakSelf append:@"track stage_end"];
    }];
    [self button:@"新手引导第 5 步" action:^{
        [KazoePlus track:@"guide_step" properties:@{@"step": @5, @"step_name": @"first_summon"}];
        [weakSelf append:@"track guide_step"];
    }];
    [self button:@"立即发送（flush）" action:^{
        [KazoePlus flush];
        [weakSelf append:@"flush"];
    }];

    // 必须接入（docs/ios-sdk.md §7）：在你们的归因 SDK（AppsFlyer、Adjust、Singular 等）回调里调一次 onAttribution...
    [self section:@"归因渠道（必须接入）"];
    [self button:@"模拟归因回调：买量（Facebook Ads）" action:^{
        [weakSelf onAttributionWithMediaSource:@"Facebook Ads" campaign:@"Spring_Sale" isFirstLaunch:YES];
    }];
    [self button:@"模拟归因回调：自然量" action:^{
        [weakSelf onAttributionWithMediaSource:@"organic" campaign:nil isFirstLaunch:YES];
    }];

    [self section:@"设备 ID"];
    [self button:@"读设备 ID（做法 B：发给游戏服务器）" action:^{
        [weakSelf append:[NSString stringWithFormat:@"distinctId = %@", [KazoePlus distinctId]]];
    }];

    [self section:@"授权"];
    [self button:@"玩家同意采集" action:^{
        [KazoePlus optInTracking];
        [weakSelf append:@"optInTracking"];
    }];
    [self button:@"玩家拒绝采集" action:^{
        [KazoePlus optOutTracking];
        [weakSelf append:@"optOutTracking：清空本地缓存，之后不再采集"];
    }];

    [self section:@"本次操作记录"];
    self.logView = [[UITextView alloc] init];
    self.logView.editable = NO;
    self.logView.font = [UIFont monospacedSystemFontOfSize:12 weight:UIFontWeightRegular];
    [self.logView.heightAnchor constraintEqualToConstant:200].active = YES;
    [self.stack addArrangedSubview:self.logView];
}

- (void)loginRole:(NSString *)roleId serverId:(NSInteger)serverId {
    [KazoePlus login:roleId];                                      // 之后每条事件都带 #account_id
    [KazoePlus setSuperProperties:@{@"server_id": @(serverId)}];   // 之后每条事件都带区服
    [KazoePlus track:@"role_login" properties:@{@"role_level": @10}];
    [self append:[NSString stringWithFormat:@"login(%@)，公共属性 server_id=%ld，track role_login", roleId, (long)serverId]];
}

- (void)logoutRole {
    [KazoePlus track:@"role_logout"];     // 先记事件（这条还带着角色 ID）
    [KazoePlus logout];
    [KazoePlus unsetSuperProperty:@"server_id"];
    [self append:@"track role_logout，logout"];
}

// 归因渠道（必须接入，docs/ios-sdk.md §7）。方法名、参数换成你们的归因 SDK 回调给的。
- (void)onAttributionWithMediaSource:(NSString *)mediaSource
                            campaign:(NSString *)campaign
                       isFirstLaunch:(BOOL)isFirstLaunch {
    if (!isFirstLaunch) return;              // 只写第一次
    if (mediaSource.length == 0) return;     // 拿不到归因：什么都不做
    // 不要传 ""、"unknown" 这类占位值：后台会把它当成真实渠道记下来，而且取首次值，之后改不回来
    NSMutableDictionary *props = [NSMutableDictionary dictionary];
    props[@"media_source"] = mediaSource.lowercaseString;   // 转小写；自然量传 @"organic"
    if (campaign.length > 0) props[@"campaign"] = campaign.lowercaseString;
    [KazoePlus setSuperProperties:props];                   // 之后每条事件都带归因渠道
    [KazoePlus track:@"attribution" properties:props];      // 记一条 attribution，自然量也记
    [self append:[NSString stringWithFormat:@"公共属性 %@，track attribution", props]];
}

- (void)refreshInfo {
    self.info.text = [NSString stringWithFormat:@"SDK %@\n设备 ID：%@", [KazoePlus sdkVersion], [KazoePlus distinctId]];
}

- (void)section:(NSString *)title {
    UILabel *l = [[UILabel alloc] init];
    l.text = title;
    l.font = [UIFont boldSystemFontOfSize:15];
    [self.stack setCustomSpacing:16 afterView:self.stack.arrangedSubviews.lastObject ?: self.info];
    [self.stack addArrangedSubview:l];
}

- (void)button:(NSString *)title action:(void (^)(void))action {
    UIButton *b = [UIButton buttonWithType:UIButtonTypeSystem];
    [b setTitle:title forState:UIControlStateNormal];
    b.contentHorizontalAlignment = UIControlContentHorizontalAlignmentLeading;
    [b addTarget:self action:@selector(tapped:) forControlEvents:UIControlEventTouchUpInside];
    self.actions[[NSValue valueWithNonretainedObject:b]] = action;
    [self.stack addArrangedSubview:b];
}

- (void)tapped:(UIButton *)sender {
    void (^action)(void) = self.actions[[NSValue valueWithNonretainedObject:sender]];
    if (action) action();
    [self refreshInfo];
}

- (void)append:(NSString *)s {
    NSDateFormatter *f = [[NSDateFormatter alloc] init];
    f.dateFormat = @"HH:mm:ss";
    self.logView.text = [self.logView.text stringByAppendingFormat:@"%@  %@\n", [f stringFromDate:[NSDate date]], s];
}

@end
