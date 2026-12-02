/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Base URL of the real REST backend, e.g. http://localhost:8000/api. Empty = in-browser mock. */
  readonly PUBLIC_API_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
