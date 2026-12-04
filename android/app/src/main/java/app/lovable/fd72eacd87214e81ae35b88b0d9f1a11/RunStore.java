package app.lovable.fd72eacd87214e81ae35b88b0d9f1a11;

import android.content.Context;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import org.json.JSONArray;
import org.json.JSONObject;

/** App-private WAL journal. Fixes are committed before the WebView can read them. */
final class RunStore extends SQLiteOpenHelper {
    RunStore(Context context) { super(context, "freakout_gps.db", null, 1); setWriteAheadLoggingEnabled(true); }
    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE runs(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, active INTEGER NOT NULL)");
        db.execSQL("CREATE TABLE fixes(run_id TEXT NOT NULL, stamp INTEGER NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, accuracy REAL NOT NULL, path_break INTEGER NOT NULL, PRIMARY KEY(run_id,stamp))");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) { }
    synchronized void start(String id, String user) {
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            String active = activeRun();
            if (active != null && !active.equals(id)) throw new IllegalStateException("Une course est déjà en cours");
            try (Cursor c = db.rawQuery("SELECT user_id FROM runs WHERE id=?", new String[]{id})) {
                if (c.moveToFirst() && !user.equals(c.getString(0))) throw new IllegalStateException("Course d’un autre compte");
            }
            ContentValues values = new ContentValues();
            values.put("id", id); values.put("user_id", user); values.put("active", 1);
            db.insertWithOnConflict("runs", null, values, SQLiteDatabase.CONFLICT_REPLACE);
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }
    synchronized String activeRun() {
        try (Cursor c = getReadableDatabase().rawQuery("SELECT id FROM runs WHERE active=1 LIMIT 1", null)) {
            return c.moveToFirst() ? c.getString(0) : null;
        }
    }
    synchronized void pause(String id) {
        ContentValues values = new ContentValues(); values.put("active", 0);
        getWritableDatabase().update("runs", values, "id=?", new String[]{id});
    }
    synchronized void append(String id, long stamp, double lat, double lng, float accuracy, boolean pathBreak) {
        if (!id.equals(activeRun())) return;
        if (!Double.isFinite(lat) || !Double.isFinite(lng) || !Float.isFinite(accuracy)
            || Math.abs(lat)>90 || Math.abs(lng)>180 || stamp<=0 || accuracy<=0) return;
        ContentValues v = new ContentValues();
        v.put("run_id", id); v.put("stamp", stamp); v.put("lat", lat); v.put("lng", lng);
        v.put("accuracy", accuracy); v.put("path_break", pathBreak ? 1 : 0);
        getWritableDatabase().insertWithOnConflict("fixes", null, v, SQLiteDatabase.CONFLICT_IGNORE);
    }
    synchronized JSONObject read(String id, String user) throws Exception {
        JSONObject result = new JSONObject();
        result.put("runId", id); result.put("userId", user); result.put("active", false);
        try (Cursor c = getReadableDatabase().rawQuery("SELECT user_id,active FROM runs WHERE id=?", new String[]{id})) {
            if (c.moveToFirst()) {
                if (!user.equals(c.getString(0))) throw new SecurityException("Course d’un autre compte");
                result.put("active", c.getInt(1)==1);
            }
        }
        JSONArray points = new JSONArray();
        try (Cursor c = getReadableDatabase().rawQuery("SELECT stamp,lat,lng,accuracy,path_break FROM fixes WHERE run_id=? ORDER BY stamp", new String[]{id})) {
            while (c.moveToNext()) {
                JSONObject point = new JSONObject();
                point.put("timestamp", c.getLong(0)); point.put("lat", c.getDouble(1));
                point.put("lng", c.getDouble(2)); point.put("accuracy", c.getDouble(3));
                point.put("breakBefore", c.getInt(4)==1); points.put(point);
            }
        }
        result.put("points", points); return result;
    }
    synchronized void clear(String id, String user) throws Exception {
        if (id.equals(activeRun())) throw new IllegalStateException("Course toujours active");
        read(id, user); // ownership guard
        SQLiteDatabase db = getWritableDatabase(); db.beginTransaction();
        try {
            db.delete("fixes", "run_id=?", new String[]{id});
            db.delete("runs", "id=? AND user_id=?", new String[]{id,user});
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }
}