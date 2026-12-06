import KazoePlus
import UIKit

/// 按钮对应接入文档（docs/ios-sdk.md）里的接口和埋点场景。Xcode 控制台里看 [KazoePlus] 调试：xxx → ok。
class ViewController: UIViewController {
    private let stack = UIStackView()
    private let info = UILabel()
    private let logView = UITextView()

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "KazoePlus Demo"
        view.backgroundColor = .systemBackground

        let scroll = UIScrollView()
        scroll.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(scroll)
        stack.axis = .vertical
        stack.spacing = 8
        stack.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(stack)
        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            scroll.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            scroll.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            stack.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 16),
            stack.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -16),
            stack.leadingAnchor.constraint(equalTo: scroll.frameLayoutGuide.leadingAnchor, constant: 16),
            stack.trailingAnchor.constraint(equalTo: scroll.frameLayoutGuide.trailingAnchor, constant: -16),
        ])

        info.numberOfLines = 0
        info.font = .systemFont(ofSize: 13)
        stack.addArrangedSubview(info)
        refreshInfo()

        section("角色")
        button("登录角色 R-1001（区服 12）") { [weak self] in self?.login("R-1001", serverId: 12) }
        button("切换角色 R-2002（区服 15）") { [weak self] in self?.login("R-2002", serverId: 15) }
        button("登出") { [weak self] in self?.logout() }

        section("事件")
        button("充值成功") { [weak self] in
            KazoePlus.track("pay_success", properties: [
                "order_id": "20261201-000123",
                "product_id": "gem_pack_6",
                "amount": 6.0,
                "currency": "CNY",
                "pay_channel": "appstore",
            ])
            self?.append("track pay_success")
        }
        button("关卡结束") { [weak self] in
            KazoePlus.track("stage_end", properties: [
                "stage_id": "1-4",
                "result": "win",
                "duration_sec": 95,
                "stars": 3,
                "used_items": ["potion", "bomb"],
                "finished_at": Date(),        // Date 上报成 "YYYY-MM-DD HH:MM:SS.mmm"
            ])
            self?.append("track stage_end")
        }
        button("新手引导第 5 步") { [weak self] in
            KazoePlus.track("guide_step", properties: ["step": 5, "step_name": "first_summon"])
            self?.append("track guide_step")
        }
        button("立即发送（flush）") { [weak self] in
            KazoePlus.flush()
            self?.append("flush()")
        }

        // 必须接入（docs/ios-sdk.md §7）：在你们的归因 SDK（AppsFlyer、Adjust、Singular 等）回调里调一次 onAttribution
        section("归因渠道（必须接入）")
        button("模拟归因回调：买量（Facebook Ads）") { [weak self] in
            self?.onAttribution(mediaSource: "Facebook Ads", campaign: "Spring_Sale", isFirstLaunch: true)
        }
        button("模拟归因回调：自然量") { [weak self] in
            self?.onAttribution(mediaSource: "organic", campaign: nil, isFirstLaunch: true)
        }

        section("设备 ID")
        button("读设备 ID（做法 B：发给游戏服务器）") { [weak self] in
            self?.append("distinctId = \(KazoePlus.distinctId())")
        }

        section("授权")
        button("玩家同意采集") { [weak self] in
            KazoePlus.optInTracking()
            self?.append("optInTracking()")
        }
        button("玩家拒绝采集") { [weak self] in
            KazoePlus.optOutTracking()
            self?.append("optOutTracking()：清空本地缓存，之后不再采集")
        }

        section("本次操作记录")
        logView.isEditable = false
        logView.font = .monospacedSystemFont(ofSize: 12, weight: .regular)
        logView.heightAnchor.constraint(equalToConstant: 200).isActive = true
        stack.addArrangedSubview(logView)
    }

    private func login(_ roleId: String, serverId: Int) {
        KazoePlus.login(roleId)                                // 之后每条事件都带 #account_id
        KazoePlus.setSuperProperties(["server_id": serverId])  // 之后每条事件都带区服
        KazoePlus.track("role_login", properties: ["role_level": 10])
        append("login(\(roleId))，公共属性 server_id=\(serverId)，track role_login")
    }

    private func logout() {
        KazoePlus.track("role_logout")       // 先记事件（这条还带着角色 ID）
        KazoePlus.logout()
        KazoePlus.unsetSuperProperty("server_id")
        append("track role_logout，logout()")
    }

    /// 归因渠道（必须接入，docs/ios-sdk.md §7）。方法名、参数换成你们的归因 SDK 回调给的。
    private func onAttribution(mediaSource: String?, campaign: String?, isFirstLaunch: Bool) {
        guard isFirstLaunch else { return }                                   // 只写第一次
        guard let source = mediaSource, !source.isEmpty else { return }       // 拿不到归因：什么都不做
        // 不要传 ""、"unknown" 这类占位值：后台会把它当成真实渠道记下来，而且取首次值，之后改不回来
        var props: [String: Any] = ["media_source": source.lowercased()]      // 转小写；自然量传 "organic"
        if let campaign = campaign, !campaign.isEmpty { props["campaign"] = campaign.lowercased() }
        KazoePlus.setSuperProperties(props)                // 之后每条事件都带归因渠道
        KazoePlus.track("attribution", properties: props)  // 记一条 attribution，自然量也记
        append("公共属性 \(props)，track attribution")
    }

    private func refreshInfo() {
        info.text = "SDK \(KazoePlus.sdkVersion())\n设备 ID：\(KazoePlus.distinctId())"
    }

    private func section(_ title: String) {
        let l = UILabel()
        l.text = title
        l.font = .boldSystemFont(ofSize: 15)
        stack.setCustomSpacing(16, after: stack.arrangedSubviews.last ?? info)
        stack.addArrangedSubview(l)
    }

    private func button(_ title: String, action: @escaping () -> Void) {
        let b = UIButton(type: .system)
        b.setTitle(title, for: .normal)
        b.contentHorizontalAlignment = .leading
        b.addAction(UIAction { [weak self] _ in
            action()
            self?.refreshInfo()
        }, for: .touchUpInside)
        stack.addArrangedSubview(b)
    }

    private func append(_ s: String) {
        let f = DateFormatter()
        f.dateFormat = "HH:mm:ss"
        logView.text += "\(f.string(from: Date()))  \(s)\n"
    }
}
