// Configuración de conexión a Supabase
// Estas credenciales son públicas (clave "anon"), están protegidas por Row Level Security.
export const SUPABASE_URL = "https://iyqoywszjnsfjuzddrgj.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml5cW95d3N6am5zZmp1emRkcmdqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTgyNTAsImV4cCI6MjExMjE3NDI1MH0.FUIcc_oHWQJWrswLfrM37XvJ1E2N5eNTVLM2O2Uy1io";

export const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
