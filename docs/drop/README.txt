FormatFlow Drop: send files between your own devices (phone, PC, browser).

1. Open config.js and paste your public anon key (same one as in FormatFlow's AccountConfig.cs).
2. Copy this whole "drop" folder into the "docs" folder of your GitHub Pages repo and commit.
   It will be live at  https://<your-site>/drop/
3. Supabase -> Authentication -> URL Configuration -> Redirect URLs: add  https://<your-site>/drop/
   (needed only for "Continue with Google").
4. Open the link on two devices, sign in with the same account. Each device appears on the other.
   On a phone use "Add to Home Screen" (iPhone: Share -> Add to Home Screen; Android: menu -> Install app).
   On Android the app then also appears in the phone's Share menu.
5. Later, for safety: run drop-realtime-policy.sql in the Supabase SQL editor and set privateChannel: true in config.js.
