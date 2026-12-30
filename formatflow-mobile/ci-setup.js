// Runs automatically after "cap sync" (package.json hook). Applies icons, theme colours and the sign-in return link.
const fs = require("fs"), path = require("path");
const res = "android/app/src/main/res", man = "android/app/src/main/AndroidManifest.xml";
const cp = (s, d) => { fs.mkdirSync(d, { recursive: true }); for (const f of fs.readdirSync(s, { withFileTypes: true })) f.isDirectory() ? cp(path.join(s, f.name), path.join(d, f.name)) : fs.copyFileSync(path.join(s, f.name), path.join(d, f.name)); };
if (!fs.existsSync(res)) { console.log("no android project, skipping"); process.exit(0); }
cp("android-res", res);
fs.rmSync(path.join(res, "mipmap-anydpi-v26"), { recursive: true, force: true });
let m = fs.readFileSync(man, "utf8");
if (!m.includes("com.akdev.formatflow")) {
  m = m.replace("</activity>", '<intent-filter><action android:name="android.intent.action.VIEW"/><category android:name="android.intent.category.DEFAULT"/><category android:name="android.intent.category.BROWSABLE"/><data android:scheme="com.akdev.formatflow" android:host="auth"/></intent-filter></activity>');
  fs.writeFileSync(man, m);
}
// Share sheet: FormatFlow and FormatFlow Drop both appear when you tap Share in any app
if (!m.includes("DropShareActivity")) {
  const filt = '<intent-filter><action android:name="android.intent.action.SEND"/><action android:name="android.intent.action.SEND_MULTIPLE"/><category android:name="android.intent.category.DEFAULT"/><data android:mimeType="*/*"/></intent-filter>';
  const cc = 'android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode|navigation" android:exported="true" android:theme="@style/AppTheme.NoActionBar"';
  m = m.replace("</application>", `<activity android:name="de.mindlib.sendIntent.SendIntentActivity" android:label="FormatFlow" ${cc}>${filt}</activity>
        <activity android:name="com.akdev.formatflow.DropShareActivity" android:label="FormatFlow Drop" ${cc}>${filt}</activity>
    </application>`);
  fs.writeFileSync(man, m);
  const jd = "android/app/src/main/java/com/akdev/formatflow"; fs.mkdirSync(jd, { recursive: true });
  fs.writeFileSync(path.join(jd, "DropShareActivity.java"), `package com.akdev.formatflow;

import android.content.Intent;
import android.os.Bundle;
import de.mindlib.sendIntent.SendIntentActivity;

/** The "FormatFlow Drop" entry in the share sheet: same screen, but marked so the app sends straight to Drop. */
public class DropShareActivity extends SendIntentActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        getIntent().putExtra(Intent.EXTRA_SUBJECT, "FFDROP-MARK");
        super.onCreate(savedInstanceState);
    }
}
`);
}
// Direct save to the Downloads folder (and Open) for files received in Drop
{
  const jd = "android/app/src/main/java/com/akdev/formatflow"; fs.mkdirSync(jd, { recursive: true });
  fs.writeFileSync(path.join(jd, "DownloadSaver.java"), `package com.akdev.formatflow;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "DownloadSaver")
public class DownloadSaver extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "file");
        String mime = call.getString("mime", "application/octet-stream");
        String data = call.getString("data");
        if (data == null) { call.reject("No data"); return; }
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            String uri;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentResolver r = getContext().getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                v.put(MediaStore.Downloads.MIME_TYPE, mime);
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri u = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u == null) throw new Exception("Could not create the file");
                try (OutputStream o = r.openOutputStream(u)) { o.write(bytes); }
                uri = u.toString();
            } else {
                File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                dir.mkdirs();
                File f = new File(dir, name);
                int i = 2;
                while (f.exists()) { f = new File(dir, i + "_" + name); i++; }
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(bytes); }
                uri = Uri.fromFile(f).toString();
            }
            JSObject ret = new JSObject();
            ret.put("uri", uri);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @PluginMethod
    public void open(PluginCall call) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(Uri.parse(call.getString("uri", "")), call.getString("mime", "*/*"));
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(Intent.createChooser(i, "Open with").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }
}
`);
  fs.writeFileSync(path.join(jd, "MainActivity.java"), `package com.akdev.formatflow;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DownloadSaver.class);
        super.onCreate(savedInstanceState);
    }
}
`);
  let mm = fs.readFileSync(man, "utf8");
  if (!mm.includes("maxSdkVersion")) { mm = mm.replace("<application", '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28"/>\n    <application'); fs.writeFileSync(man, mm); }
}
const st = path.join(res, "values/styles.xml");
if (fs.existsSync(st)) {
  let s = fs.readFileSync(st, "utf8");
  if (s.includes("statusBarColor")) { console.log("ci-setup done"); process.exit(0); }
  const add = '<item name="android:statusBarColor">#0a1230</item><item name="android:navigationBarColor">#0a1230</item><item name="android:windowLightStatusBar">false</item><item name="android:windowLightNavigationBar">false</item>';
  s = s.replace(/(<style name="AppTheme\.NoActionBar"[^>]*>)/, "$1" + add);
  fs.writeFileSync(st, s);
}
// Release signing + version number (only in the cloud build, which provides the secret)
const gr = "android/app/build.gradle";
if (process.env.FF_KS_PASS && fs.existsSync(gr)) {
  let g = fs.readFileSync(gr, "utf8");
  if (!g.includes("signingConfigs")) {
    g = g.replace(/(buildTypes\s*\{\s*release\s*\{)/, "$1\n            signingConfig signingConfigs.release");
    g = g.replace(/buildTypes\s*\{/, `signingConfigs {
        release {
            storeFile file("${path.resolve("android/ff.keystore").replace(/\\/g, "/")}")
            storePassword System.getenv("FF_KS_PASS")
            keyAlias "formatflow"
            keyPassword System.getenv("FF_KS_PASS")
        }
    }
    buildTypes {`);
    g = g.replace(/versionCode \d+/, "versionCode " + (process.env.FF_VER || 1));
    fs.writeFileSync(gr, g);
  }
}
console.log("ci-setup done");
