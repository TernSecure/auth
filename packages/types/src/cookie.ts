export interface CookieStore {
  get(name: string): Promise<{ value: string | undefined }>;
  set(name: string, value: string, options: CookieOptions): Promise<void>;
  /**
   * Deletes a cookie. Pass the same `path`/`domain` the cookie was set with,
   * otherwise the browser treats it as a different cookie and keeps it.
   */
  delete(name: string, options?: CookieDeleteOptions): Promise<void>;
}

export interface CookieOptions {
  /**
   * Cookie domain, e.g. `.app.ternsecure.com` to share the cookie across subdomains.
   * When unset the cookie is host-only.
   */
  domain?: string | undefined;
  httpOnly?: boolean | undefined;
  path?: string | undefined;
  partitioned?: boolean | undefined;
  maxAge?: number | undefined;
  expires?: Date | undefined;
  priority?: 'low' | 'medium' | 'high' | undefined;
  sameSite?: 'strict' | 'lax' | 'none' | undefined;
  secure?: boolean | undefined;
}

export type CookieDeleteOptions = Pick<
  CookieOptions,
  'domain' | 'path' | 'httpOnly' | 'secure' | 'sameSite'
>;


export interface CookieResource {
  idToken?: string;
  sessionToken?: string;
  refreshToken?: string;
  customToken?: string;
}
