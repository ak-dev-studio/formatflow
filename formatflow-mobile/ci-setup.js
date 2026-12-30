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
