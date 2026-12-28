import { afterEach, describe, expect, it, vi } from 'vitest';

import { TernSecureBase } from '../Base';
import { SignIn } from '../SignIn';

const EMAIL = 'user@example.com';

const setup = (tenantId: string | null) => {
  const fetch = vi.spyOn(TernSecureBase as any, '_fetch').mockResolvedValue({ response: null });
  const auth = { tenantId };
  const signIn = new SignIn(null, auth as any, undefined);
  return { auth, signIn, lastBody: () => (fetch.mock.lastCall?.[0] as { body: unknown }).body };
};

afterEach(() => vi.restoreAllMocks());

describe('SignIn sends the current tenant (TAS-36)', () => {
  it('in the sign-in and password reset requests', async () => {
    const { signIn, lastBody } = setup('acme-1');

    await signIn.create({ strategy: 'password', identifier: EMAIL });
    expect(lastBody()).toEqual({ strategy: 'password', identifier: EMAIL, tenantId: 'acme-1' });

    await signIn.sendPasswordResetEmail(EMAIL);
    expect(lastBody()).toEqual({ email: EMAIL, tenantId: 'acme-1' });
  });

  it('reads the tenant at the time of the request', async () => {
    const { auth, signIn, lastBody } = setup('acme-1');
    auth.tenantId = 'pbx-2';

    await signIn.create({ strategy: 'password', identifier: EMAIL });

    expect(lastBody()).toMatchObject({ tenantId: 'pbx-2' });
  });

  it('leaves the tenant out when there is none', async () => {
    const { signIn, lastBody } = setup(null);

    await signIn.create({ strategy: 'password', identifier: EMAIL });
    expect(lastBody()).toEqual({ strategy: 'password', identifier: EMAIL });
  });
});
