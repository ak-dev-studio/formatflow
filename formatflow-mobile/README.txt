FormatFlow for Android (APK)

Tools inside: Images to PDF, Merge PDFs, Compress PDF, FormatFlow Drop, Advance tax, Typing Practice.
All PDF work happens on the phone. Nothing is uploaded.

BUILD THE APK (the cloud builds it for you)
1. Open www/drop/config.js and paste your public anon key (same as the Drop web app).
2. Copy the folders "formatflow-mobile" and ".github" into the ROOT of your GitHub repo (next to "docs"). Commit and push.
3. On GitHub: Actions tab -> "Build Android APK" -> Run workflow. (It also runs by itself on every push.)
4. Wait about 6 to 10 minutes. Open the finished run, scroll to "Artifacts", download "FormatFlow-apk", unzip, and you get app-debug.apk.
5. Send the APK to your phone (Drop works for this!), open it, and allow "install from this source" when asked.

Notes
- This is a test (debug) build. Android may show a warning when installing; that is normal for apps outside the Play Store.
- Google sign-in inside the app is blocked by Google for embedded browsers. Use email and password in Drop on the phone.
- iPhone cannot install an APK. Use the Drop web app (Add to Home Screen) there for now.
