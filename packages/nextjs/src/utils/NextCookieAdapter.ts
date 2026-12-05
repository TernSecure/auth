import type { CookieDeleteOptions, CookieOptions, CookieStore } from '@tern-secure/types';
import { cookies } from 'next/headers';

export class NextCookieStore implements CookieStore {
  async get(name: string): Promise<{ value: string | undefined }> {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(name);
    return { value: cookie?.value };
  }

  async set(name: string, value: string, options: CookieOptions): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.set(name, value, options);
  }

  async delete(name: string, options?: CookieDeleteOptions): Promise<void> {
    const cookieStore = await cookies();
    if (!options) {
      cookieStore.delete(name);
      return;
    }
    cookieStore.delete({ name, ...options });
  }
}
