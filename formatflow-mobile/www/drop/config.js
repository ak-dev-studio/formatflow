// Fill SUPABASE_KEY with the same public "anon" key that is in FormatFlow's AccountConfig.cs.
window.DROP_CFG = {
  url: "https://ehlwpsavqsebpeldwqnu.supabase.co",
  key: "PASTE_YOUR_ANON_KEY_HERE",
  // Set to true after running drop-realtime-policy.sql in Supabase (locks each user's channel to that user).
  privateChannel: false,
  // Optional relay for the few networks that block direct connections, e.g. {urls:"turn:host:3478",username:"u",credential:"p"}
  turn: null
};
