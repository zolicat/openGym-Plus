package ch.duartesantos.opengym;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.concurrent.atomic.AtomicReference;

@CapacitorPlugin(name = "Weekly", permissions = {
    @Permission(alias = "alerts", strings = {Manifest.permission.POST_NOTIFICATIONS})
})
public final class WeeklyPlugin extends Plugin {
    private final AtomicReference<String> opened = new AtomicReference<>();

    @Override
    public void load() {
        WeeklyReceiver.onLaunch(getContext().getApplicationContext());
        if (getActivity() != null) handleOnNewIntent(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        if (intent == null || !WeeklyReceiver.OPEN.equals(intent.getAction())) return;
        intent.setAction(Intent.ACTION_MAIN);
        String issue = intent.getStringExtra("issue");
        if (issue == null || !issue.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) return;
        opened.set(issue);
        notifyListeners("open", new JSObject(), true);
    }

    @PluginMethod
    public void consumeOpen(PluginCall call) {
        String issue = opened.getAndSet(null);
        call.resolve(new JSObject().put("open", issue != null).put("issue", issue == null ? "" : issue));
    }

    @PluginMethod
    public void status(PluginCall call) {
        Context ctx = getContext();
        call.resolve(new JSObject().put("enabled", WeeklySchedule.enabled(ctx))
                .put("notifications", WeeklyReceiver.notifications(ctx))
                .put("exact", WeeklyReceiver.exact(ctx)).put("next", WeeklySchedule.nextAt()));
    }

    @PluginMethod
    public void setEnabled(PluginCall call) {
        Boolean enable = call.getBoolean("enabled");
        if (enable == null) {
            call.reject("缺少启用状态");
            return;
        }
        if (enable && Build.VERSION.SDK_INT >= 33 && getPermissionState("alerts") != PermissionState.GRANTED) {
            requestPermissionForAlias("alerts", call, "afterPermission");
            return;
        }
        WeeklyReceiver.configure(getContext(), enable);
        status(call);
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        // A denied notification permission still allows local delivery to the archive.
        WeeklyReceiver.configure(getContext(), true);
        status(call);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Context ctx = getContext();
        Uri app = Uri.fromParts("package", ctx.getPackageName(), null);
        Intent settings;
        if (Build.VERSION.SDK_INT >= 31 && call.getBoolean("exact", false)) {
            settings = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, app);
        } else if (Build.VERSION.SDK_INT >= 26) {
            settings = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName());
        } else {
            settings = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app);
        }
        try {
            ctx.startActivity(settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("请到系统设置查看 openGym+ 的通知与闹钟权限");
        }
    }

    @PluginMethod
    public void testNotification(PluginCall call) {
        call.resolve(new JSObject().put("sent", WeeklyReceiver.preview(getContext())));
    }

    @PluginMethod
    public void dispatch(PluginCall call) {
        WeeklyBridge.handle(getActivity(), call);
    }
}
