package app.lovable.fd72eacd87214e81ae35b88b0d9f1a11;

import android.Manifest;
import android.app.Service;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;

/** OS-owned location lifecycle: no JavaScript timers or screen wake lock required. */
public class RunLocationService extends Service implements LocationListener {
    private RunStore store;
    private LocationManager locations;
    private String runId;
    private boolean firstFix = true;
    private long lastStamp = 0;
    @Override public void onCreate() {
        super.onCreate(); store = new RunStore(this);
        locations = (LocationManager)getSystemService(LOCATION_SERVICE);
    }
    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        runId = store.activeRun();
        if (runId == null || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED) {
            stopSelf(); return START_NOT_STICKY;
        }
        NotificationManager manager = (NotificationManager)getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT>=26) manager.createNotificationChannel(new NotificationChannel(
            "freakout_run", "Course en cours", NotificationManager.IMPORTANCE_LOW));
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new NotificationCompat.Builder(this, "freakout_run")
            .setContentTitle("FREAK-OUT — Course en cours")
            .setContentText("Suivi GPS actif · touche pour revenir à ta course")
            .setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentIntent(pending)
            .setOngoing(true).setOnlyAlertOnce(true).setCategory(NotificationCompat.CATEGORY_SERVICE).build();
        if (Build.VERSION.SDK_INT>=29) startForeground(4701, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        else startForeground(4701, notification);
        try {
            locations.removeUpdates(this);
            // GPS_PROVIDER records actual satellite fixes even with no Internet.
            locations.requestLocationUpdates(LocationManager.GPS_PROVIDER, 3000L, 0f, this, Looper.getMainLooper());
            if (locations.isProviderEnabled(LocationManager.NETWORK_PROVIDER))
                locations.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 5000L, 0f, this, Looper.getMainLooper());
        } catch (RuntimeException error) {
            store.pause(runId); stopSelf(); return START_NOT_STICKY;
        }
        return START_STICKY;
    }
    @Override public void onLocationChanged(Location location) {
        if (runId==null || location.getTime()<=lastStamp || !location.hasAccuracy()) return;
        try {
            store.append(runId, location.getTime(), location.getLatitude(), location.getLongitude(), location.getAccuracy(), firstFix);
            lastStamp = location.getTime(); firstFix = false;
        } catch (RuntimeException error) {
            // Storage failure must never silently fabricate or discard a run.
            store.pause(runId);
            stopSelf();
        }
    }
    @Override public void onProviderEnabled(String provider) { }
    @Override public void onProviderDisabled(String provider) { }
    @Override public void onStatusChanged(String provider, int status, Bundle extras) { }
    @Override public void onDestroy() {
        if (locations!=null) locations.removeUpdates(this);
        if (store!=null) store.close();
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent intent) { return null; }
}