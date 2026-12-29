// Fill SUPABASE_KEY with the same public "anon" key that is in FormatFlow's AccountConfig.cs.
window.DROP_CFG = {
  url: "https://ehlwpsavqsebpeldwqnu.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVobHdwc2F2cXNlYnBlbGR3cW51Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM2MzQ5OTcsImV4cCI6MjEwOTIxMDk5N30.QqVKhlBlBEIZMrBcxJlPH1W4I2Xd9NB96l5msTEM1Uw",
  // Set to true after running drop-realtime-policy.sql in Supabase (locks each user's channel to that user).
  privateChannel: false,
  // Optional relay for the few networks that block direct connections, e.g. {urls:"turn:host:3478",username:"u",credential:"p"}
  turn: null
};
