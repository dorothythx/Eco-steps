// Netlify resolves environment variables using the active deploy context.
// Set SUPABASE_URL and SUPABASE_ANON_KEY separately for Deploy Previews and Production.
// Only the public anon/publishable key is exposed to the browser; never use service_role here.
exports.handler = async () => {
  const context = process.env.CONTEXT || "unknown";
  const supabaseUrl = process.env.SUPABASE_URL || "";
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
  const configured = Boolean(supabaseUrl && supabaseAnonKey);

  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store"
    },
    body: "window.ECO_STEPS_CONFIG = " + JSON.stringify({
      context,
      supabaseUrl: configured ? supabaseUrl : "",
      supabaseAnonKey: configured ? supabaseAnonKey : "",
      configured
    }) + ";"
  };
};
