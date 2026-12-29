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
const st = path.join(res, "values/styles.xml");
if (fs.existsSync(st)) {
  let s = fs.readFileSync(st, "utf8");
  if (s.includes("statusBarColor")) { console.log("ci-setup done"); process.exit(0); }
  const add = '<item name="android:statusBarColor">#0a1230</item><item name="android:navigationBarColor">#0a1230</item><item name="android:windowLightStatusBar">false</item><item name="android:windowLightNavigationBar">false</item>';
  s = s.replace(/(<style name="AppTheme\.NoActionBar"[^>]*>)/, "$1" + add);
  fs.writeFileSync(st, s);
}
console.log("ci-setup done");
