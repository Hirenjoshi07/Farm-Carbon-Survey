/* Deployment settings.
   Fill these in once before hosting the app for the field team, so every
   phone connects to the project's Supabase server and only has to sign in.
   Use the anon / publishable key (Project Settings → API) — never the
   service_role or secret key. Leave empty to configure each device in
   Settings → Server connection instead. */
window.App = window.App || {};
App.config = {
  supabaseUrl: '',   // e.g. 'https://abcd1234.supabase.co'
  supabaseKey: ''    // anon / publishable key
};
