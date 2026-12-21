package ch.duartesantos.opengym;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.text.InputType;
import android.view.WindowManager;
import android.widget.EditText;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.*;

final class WeeklyBridge {
    private static final AtomicBoolean fetching = new AtomicBoolean();

    static String headline(Context ctx, String issue) {
        JSONObject data = new WeeklyStore(ctx).issue(issue);
        if (data == null) return null;
        try {
            JSONObject first = data.getJSONArray("cards").getJSONObject(0);
            return first.optString("heading", "本期收录 " + data.getJSONArray("cards").length() + " 篇研究，点此查看原文与阅读提示");
        } catch (JSONException e) { return null; }
    }

    static boolean generate(Context ctx, String issue) {
        try {
            boolean ready = produce(ctx,issue,true)!=null;
            if (!ready) remember(ctx,issue,"尚未找到符合条件的新论文。");
            return ready;
        } catch (Exception unavailable) {
            remember(ctx,issue,reason(unavailable));
            return false;
        }
    }

    private static void remember(Context ctx,String issue,String text) {
        WeeklySchedule.prefs(ctx).edit().putString("errorIssue",issue).putString("error",text).apply();
    }

    static String reason(Exception error) {
        if (error instanceof javax.net.ssl.SSLException) return "文献站点证书校验失败，请检查设备时间与网络。";
        if (error instanceof java.net.UnknownHostException) return "文献站点无法解析，请检查网络。";
        if (error instanceof java.net.SocketTimeoutException) return "文献检索超时，请稍后再试。";
        if (error instanceof JSONException) return "文献接口返回的数据格式异常。";
        if (error.getMessage()!=null && error.getMessage().matches("HTTP [0-9]{3}"))
            return "文献接口返回 " + error.getMessage() + "，请稍后再试。";
        return "暂时无法读取文献或保存本期，请检查网络和存储空间。";
    }

    private static JSONObject produce(Context ctx,String issue,boolean scheduled) throws Exception {
        WeeklyStore store = new WeeklyStore(ctx);
        JSONObject previous = store.issue(issue);
        if (previous != null && (scheduled || previous.optString("mode").equals("ai") || !store.hasKey())) return previous;
        if (!fetching.compareAndSet(false,true)) throw new IllegalStateException();
        try {
            if (scheduled && !WeeklySchedule.enabled(ctx)) return null;
            JSONArray papers;
            if (previous != null) {
                // Retry analysis of the same papers without altering the archive's citations.
                papers = WeeklyResearch.reload(new JSONArray(previous.getJSONArray("cards").toString()));
            } else {
                papers = WeeklyResearch.collect(issue,store.prior(issue));
            }
            if (papers.length()==0 || Thread.currentThread().isInterrupted()
                    || (scheduled && !WeeklySchedule.enabled(ctx))) return null;
            JSONObject data = new JSONObject().put("issue",issue).put("mode","basic");
            if (store.hasKey()) {
                try {
                    JSONArray cards=WeeklyAnalysis.summarize(papers,store.key());
                    data.put("cards",cards).put("mode","ai");
                } catch (Exception unavailable) {
                    if (previous!=null) return previous;
                }
            }
            if (!data.has("cards")) {
                for (int i=0;i<papers.length();i++) papers.getJSONObject(i).remove("abstract");
                data.put("cards",papers);
            }
            if (Thread.currentThread().isInterrupted() || (scheduled && !WeeklySchedule.enabled(ctx))) return null;
            store.save(data);
            remember(ctx,issue,"");
            return data;
        } finally { fetching.set(false); }
    }

    static void handle(Activity activity,PluginCall call) {
        if (activity==null) { call.reject("请重新打开本周观点"); return; }
        String action=call.getString("action","");
        Context ctx=activity.getApplicationContext();
        WeeklyStore store=new WeeklyStore(ctx);
        if ("configure".equals(action)) {
            activity.runOnUiThread(() -> configure(activity,store,call));
            return;
        }
        new Thread(() -> {
            try {
                String current=WeeklySchedule.currentIssue();
                JSObject result=new JSObject();
                switch (action) {
                    case "forget": store.forget(); break;
                    case "prepare":
                        JSONObject issue=produce(ctx,current,false);
                        if (issue==null) { call.reject("没有符合条件的新论文，已保留往期。"); return; }
                        result.put("item",issue);
                        break;
                    case "read":
                        String requested=call.getString("issue",current);
                        if (requested.compareTo(current)<=0) result.put("item",store.issue(requested));
                        break;
                    case "index": break;
                    default: call.reject("不支持的操作"); return;
                }
                android.content.SharedPreferences prefs=WeeklySchedule.prefs(ctx);
                if (current.equals(prefs.getString("errorIssue",""))) result.put("error",prefs.getString("error",""));
                result.put("current",current).put("configured",store.hasKey())
                    .put("dates",new JSONArray(store.dates(current)));
                call.resolve(result);
            } catch (IllegalStateException busy) { call.reject("已有任务在准备，请稍后再看。"); }
            catch (Exception e) { call.reject(reason(e)); }
        },"weekly-action").start();
    }

    // The key never crosses the WebView bridge or enters the health backup.
    private static void configure(Activity activity,WeeklyStore store,PluginCall call) {
        if (activity.isFinishing() || activity.isDestroyed()) { call.reject("请重新打开页面"); return; }
        EditText field=new EditText(activity);
        field.setSingleLine(true);
        field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        field.setHint("百炼 API Key（北京）");
        AlertDialog dialog=new AlertDialog.Builder(activity)
            .setTitle("为本周观点启用千问")
            .setMessage("每期仅向阿里云百炼（北京）的 qwen-plus 发送论文题名、编号和摘要。手动生成或订阅后自动生成可能按量计费。此密钥仅供本机周报使用，不读取教练密钥或健康日志。")
            .setView(field).setPositiveButton("保存并授权",null)
            .setNegativeButton("取消",(d,b)->call.resolve())
            .setOnCancelListener(d->call.resolve()).create();
        dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dialog.show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            String key=field.getText().toString().trim();
            if (!key.matches("[!-~]{10,512}")) { field.setError("请检查密钥格式"); return; }
            field.setText("");
            dialog.dismiss();
            new Thread(()->{
                try { store.setKey(key); call.resolve(new JSObject().put("saved",true)); }
                catch (Exception e) { call.reject("无法安全保存密钥，请检查系统安全设置。"); }
            },"weekly-save").start();
        });
    }
}

