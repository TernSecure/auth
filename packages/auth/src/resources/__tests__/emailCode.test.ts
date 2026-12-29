import { signInWithCustomToken } from 'firebase/auth';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TernSecureBase } from '../Base';
import { TernSecureAPIResponseError } from '../Error';
import { SignIn } from '../SignIn';
import { SignUp } from '../SignUp';

vi.mock('firebase/auth', async original => ({
  ...(await original<typeof import('firebase/auth')>()),
  signInWithCustomToken: vi.fn(async () => ({ user: { uid: 'u1' } })),
}));

const EMAIL = 'user@example.com';
const mockFetch = () => vi.spyOn(TernSecureBase as any, '_fetch');

afterEach(() => vi.restoreAllMocks());

describe('email codes in the browser (TAS-48)', () => {
  it('SignUp sends a code, checks it and signs in', async () => {
    const fetch = mockFetch().mockResolvedValueOnce({}).mockResolvedValueOnce({ customToken: 'token' });
    const auth = { tenantId: null };
    const signUp = new SignUp(null, auth as any);

    expect((await signUp.sendEmailCode({ email: EMAIL })).status).toBe('missing_requirements');
    expect((await signUp.attemptEmailCode({ code: '123456' })).status).toBe('complete');

    expect(signUp.user).toEqual({ uid: 'u1' });
    expect(signInWithCustomToken).toHaveBeenCalledWith(auth, 'token');
    expect(fetch.mock.calls.map(([request]: any) => [request.path, request.body])).toEqual([
      ['/sign_ups/create', { strategy: 'email_code', identifier: EMAIL }],
      ['/sign_ups/attemptEmailCode', { strategy: 'email_code', identifier: EMAIL, code: '123456' }],
    ]);
  });

  it('SignUp reports a wrong code and accepts another try', async () => {
    const wrong = new TernSecureAPIResponseError('The code is wrong', {
      status: 400,
      data: [{ code: 'INVALID_CODE', message: 'The code is wrong' }],
    });
    mockFetch().mockResolvedValueOnce({}).mockRejectedValueOnce(wrong).mockResolvedValueOnce({ customToken: 'token' });
    const signUp = new SignUp(null, { tenantId: null } as any);
    await signUp.sendEmailCode({ email: EMAIL });

    expect(await signUp.attemptEmailCode({ code: '000000' })).toMatchObject({
      status: 'error',
      error: 'INVALID_CODE',
    });
    expect(signUp.user).toBeNull();
    expect((await signUp.attemptEmailCode({ code: '123456' })).status).toBe('complete');
  });

  it('SignIn checks the code in the current tenant', async () => {
    const fetch = mockFetch()
      .mockResolvedValueOnce({ status: 'needs_first_factor', identifier: EMAIL, supportedFirstFactors: [] })
      .mockResolvedValueOnce({ customToken: 'token' });
    const signIn = new SignIn(null, { tenantId: 'acme-1' } as any, undefined);

    await signIn.create({ strategy: 'email_code', identifier: EMAIL });
    const result = await signIn.attemptFirstFactor({ strategy: 'email_code', code: '123456' });

    expect(result).toMatchObject({ status: 'success', user: { uid: 'u1' } });
    expect(fetch.mock.lastCall?.[0]).toMatchObject({
      path: '/sign_ins/attemptEmailCode',
      body: { identifier: EMAIL, code: '123456', tenantId: 'acme-1' },
    });
  });
});
