/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
declare module 'node:crypto' { const c: any; export default c; }
declare const __NAM_BUILD__: { buildId: string; commit: string; release: string; builtAt: string };
interface ImportMetaEnv { readonly VITE_SUPABASE_URL?: string; readonly VITE_SUPABASE_ANON_KEY?: string }
