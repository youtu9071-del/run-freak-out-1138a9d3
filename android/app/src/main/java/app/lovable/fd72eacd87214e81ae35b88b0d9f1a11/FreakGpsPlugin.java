package app.lovable.fd72eacd87214e81ae35b88b0d9f1a11;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(name="FreakGps", permissions={
    @Permission(alias="location", strings={Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION}),
    @Permission(alias="notification", strings={Manifest.permission.POST_NOTIFICATIONS})
})
public class FreakGpsPlugin extends Plugin {
    private RunStore store;
    @Override public void load() { store = new RunStore(getContext()); }
    @PluginMethod public void start(PluginCall call) {
        if (getActivity()==null || getActivity().isFinishing()) { call.reject("Ouvre l’application pour démarrer la course"); return; }
        if (ContextCompat.checkSelfPermission(getContext(),Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("location",call,"locationReady"); return;
        }
        startWithNotifications(call);
    }
    @PermissionCallback private void locationReady(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(),Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED) {
            call.reject("Autorise la localisation précise pour suivre la course"); return;
        }
        startWithNotifications(call);
    }
    private void startWithNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT>=33 && ContextCompat.checkSelfPermission(getContext(),Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("notification",call,"notificationsReady"); return;
        }
        launch(call);
    }
    @PermissionCallback private void notificationsReady(PluginCall call) {
        if (Build.VERSION.SDK_INT>=33 && ContextCompat.checkSelfPermission(getContext(),Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) {
            call.reject("Autorise les notifications pour afficher la course écran éteint"); return;
        }
        launch(call);
    }
    private void launch(PluginCall call) {
        String id = call.getString("runId"); String user = call.getString("userId");
        if (id==null || user==null || id.isEmpty() || user.isEmpty()) { call.reject("Course ou compte manquant"); return; }
        try {
            store.start(id,user);
            ContextCompat.startForegroundService(getContext(),new Intent(getContext(),RunLocationService.class));
            call.resolve();
        } catch (RuntimeException error) { store.pause(id); call.reject("Impossible de démarrer le GPS Android",error); }
    }
    @PluginMethod public void pause(PluginCall call) { stop(call); }
    @PluginMethod public void finish(PluginCall call) { stop(call); }
    private void stop(PluginCall call) {
        String id = call.getString("runId");
        if (id==null) { call.reject("Course manquante"); return; }
        store.pause(id); getContext().stopService(new Intent(getContext(),RunLocationService.class)); call.resolve();
    }
    @PluginMethod public void read(PluginCall call) {
        String id=call.getString("runId"); String user=call.getString("userId");
        if (id==null || user==null) { call.reject("Course ou compte manquant"); return; }
        try { call.resolve(new JSObject(store.read(id,user).toString())); }
        catch (Exception error) { call.reject("Impossible de lire les points GPS sauvegardés",error); }
    }
    @PluginMethod public void clear(PluginCall call) {
        String id=call.getString("runId"); String user=call.getString("userId");
        if (id==null || user==null) { call.reject("Course ou compte manquant"); return; }
        try { store.clear(id,user); call.resolve(); }
        catch (Exception error) { call.reject("Les points GPS n’ont pas été supprimés",error); }
    }
    @PluginMethod public void batteryStatus(PluginCall call) {
        PowerManager power=(PowerManager)getContext().getSystemService(android.content.Context.POWER_SERVICE);
        JSObject result=new JSObject(); result.put("unrestricted",power.isIgnoringBatteryOptimizations(getContext().getPackageName()));
        call.resolve(result);
    }
    @PluginMethod public void openBatterySettings(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); call.resolve();
    }
    @Override protected void handleOnDestroy() { if(store!=null)store.close(); }
}