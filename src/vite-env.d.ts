/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Desktop app only: the website that hosts the account API. Defaults to the live site. */
  readonly VITE_API_URL?: string;
}
