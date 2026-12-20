// Static-hosting configuration (used when no Node server serves /config.js).
// transport 'supabase' uses Supabase Realtime Broadcast (no database tables needed). Fill in your project values.
window.CC_CONFIG = window.CC_CONFIG || { transport: 'http', maxLearners: 30 };
