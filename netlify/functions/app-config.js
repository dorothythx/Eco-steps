// Public client configuration only. Never expose Supabase service-role secrets here.
exports.handler = async () => {
  const supabaseUrl = process.env.SUPABASE_URL || "";
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
  if (!supabaseUrl || !supabaseAnonKey) {
    return { statusCode: 503, headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store" }, body: "window.ECO_STEPS_CONFIG = null;" };
  }
  return {
    statusCode: 200,
    headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store" },
    body: "window.ECO_STEPS_CONFIG = " + JSON.stringify({ supabaseUrl, supabaseAnonKey }) + ";"
  };
};
