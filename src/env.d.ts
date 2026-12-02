/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Base URL of the real REST backend, e.g. http://localhost:8000/api. Empty = in-browser mock. */
  readonly PUBLIC_API_URL?: string;
  /** "false" hides the "Isi akun demo" button on the login page. */
  readonly PUBLIC_SHOW_DEMO?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
