package com.kazoeplus.demo;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.kazoeplus.sdk.KazoePlus;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** 按钮对应接入文档（docs/android-sdk.md）里的接口和埋点场景。Logcat 里筛选标签 KazoePlus 看结果。 */
public class MainActivity extends Activity {
    private LinearLayout root;
    private TextView info;
    private TextView log;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        int pad = (int) (16 * getResources().getDisplayMetrics().density);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(pad, pad, pad, pad);
        ScrollView scroll = new ScrollView(this);
        scroll.addView(root);
        setContentView(scroll);

        info = new TextView(this);
        root.addView(info);
        refreshInfo();

        section("角色");
        button("登录角色 R-1001（区服 12）", new Runnable() { public void run() { login("R-1001", 12); } });
        button("切换角色 R-2002（区服 15）", new Runnable() { public void run() { login("R-2002", 15); } });
        button("登出", new Runnable() { public void run() { logout(); } });

        section("事件");
        button("充值成功", new Runnable() { public void run() { pay(); } });
        button("关卡结束", new Runnable() { public void run() { stage(); } });
        button("新手引导第 5 步", new Runnable() { public void run() { guide(); } });
        button("立即发送（flush）", new Runnable() {
            public void run() {
                KazoePlus.flush();
                append("flush()");
            }
        });

        // 必须接入（docs/android-sdk.md §7）：在你们的归因 SDK（AppsFlyer、Adjust、Singular 等）回调里调一次 onAttribution
        section("归因渠道（必须接入）");
        button("模拟归因回调：买量（Facebook Ads）", new Runnable() { public void run() { onAttribution("Facebook Ads", "Spring_Sale", true); } });
        button("模拟归因回调：自然量", new Runnable() { public void run() { onAttribution("organic", null, true); } });

        section("授权");
        button("玩家同意采集", new Runnable() {
            public void run() {
                KazoePlus.optInTracking();
                append("optInTracking()");
            }
        });
        button("玩家拒绝采集", new Runnable() {
            public void run() {
                KazoePlus.optOutTracking();
                append("optOutTracking()：清空本地缓存，之后不再采集");
            }
        });

        section("本次操作记录");
        log = new TextView(this);
        log.setTextIsSelectable(true);
        root.addView(log);
    }

    private void login(String roleId, int serverId) {
        try {
            KazoePlus.login(roleId);                                                    // 之后每条事件都带 #account_id
            KazoePlus.setSuperProperties(new JSONObject().put("server_id", serverId)); // 之后每条事件都带区服
            KazoePlus.track("role_login", new JSONObject().put("role_level", 10));
            append("login(" + roleId + ")，公共属性 server_id=" + serverId + "，track role_login");
        } catch (JSONException ignored) {
        }
    }

    private void logout() {
        KazoePlus.track("role_logout");          // 先记事件（这条还带着角色 ID）
        KazoePlus.logout();
        KazoePlus.unsetSuperProperty("server_id");
        append("track role_logout，logout()");
    }

    private void pay() {
        try {
            KazoePlus.track("pay_success", new JSONObject()
                    .put("order_id", "20261201-000123")
                    .put("product_id", "gem_pack_6")
                    .put("amount", 6.0)
                    .put("currency", "CNY")
                    .put("pay_channel", "google_play"));
            append("track pay_success");
        } catch (JSONException ignored) {
        }
    }

    private void stage() {
        try {
            KazoePlus.track("stage_end", new JSONObject()
                    .put("stage_id", "1-4")
                    .put("result", "win")
                    .put("duration_sec", 95)
                    .put("stars", 3)
                    .put("used_items", new JSONArray().put("potion").put("bomb"))
                    .put("finished_at", new Date()));  // Date 上报成 "YYYY-MM-DD HH:MM:SS.mmm"
            append("track stage_end");
        } catch (JSONException ignored) {
        }
    }

    private void guide() {
        try {
            KazoePlus.track("guide_step", new JSONObject().put("step", 5).put("step_name", "first_summon"));
            append("track guide_step");
        } catch (JSONException ignored) {
        }
    }

    /** 归因渠道（必须接入，docs/android-sdk.md §7）。方法名、参数换成你们的归因 SDK 回调给的。 */
    private void onAttribution(String mediaSource, String campaign, boolean isFirstLaunch) {
        if (!isFirstLaunch) return;                                   // 只写第一次
        if (mediaSource == null || mediaSource.isEmpty()) return;     // 拿不到归因：什么都不做
        // 不要传 ""、"unknown" 这类占位值：后台会把它当成真实渠道记下来，而且取首次值，之后改不回来
        try {
            JSONObject props = new JSONObject()
                    .put("media_source", mediaSource.toLowerCase(Locale.ROOT));   // 转小写；自然量传 "organic"
            if (campaign != null && !campaign.isEmpty()) props.put("campaign", campaign.toLowerCase(Locale.ROOT));
            KazoePlus.setSuperProperties(props);            // 之后每条事件都带归因渠道
            KazoePlus.track("attribution", props);          // 记一条 attribution，自然量也记
            append("公共属性 " + props + "，track attribution");
        } catch (JSONException ignored) {
        }
    }

    private void refreshInfo() {
        info.setText("SDK " + KazoePlus.VERSION + "\n设备 ID：" + KazoePlus.getDistinctId());
    }

    private void section(String title) {
        TextView t = new TextView(this);
        t.setText(title);
        t.setPadding(0, (int) (16 * getResources().getDisplayMetrics().density), 0, 0);
        root.addView(t);
    }

    private void button(String text, final Runnable action) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                action.run();
                refreshInfo();
            }
        });
        root.addView(b);
    }

    private void append(String s) {
        String time = new SimpleDateFormat("HH:mm:ss", Locale.US).format(new Date());
        log.append(time + "  " + s + "\n");
    }
}
