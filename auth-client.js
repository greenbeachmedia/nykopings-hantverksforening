// Gemensam inloggning med HYRESADMINs Supabase Auth.
// Endast projektets publika publishable key används i webbläsaren.
const NHF_SUPABASE_URL = "https://wyeqkmoymizzvhbafcpf.supabase.co";
const NHF_SUPABASE_KEY = "sb_publishable_wy2DZn8h_mLqtBmzR96RXg_8XoAQr0b";
window.nhfSupabase = window.supabase.createClient(NHF_SUPABASE_URL, NHF_SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});