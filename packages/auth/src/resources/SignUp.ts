import { handleFirebaseAuthError } from '@tern-secure/shared/errors';
import type {
  SignUpFormValues,
  SignUpJson,
  SignUpResource,
  SignUpStatus,
  TernSecureUser,
  UnverifiedField
} from '@tern-secure/types';
import type { Auth } from 'firebase/auth';
import { createUserWithEmailAndPassword, sendEmailVerification, signInWithCustomToken } from 'firebase/auth';

import { TernSecureBase } from './Base';
import { customTokenFrom } from './customToken';
import { TernSecureAPIResponseError } from './Error';

export class SignUp extends TernSecureBase implements SignUpResource {
  status: SignUpStatus | null = null;
  user: TernSecureUser | null = null;
  unverifiedFields?: UnverifiedField[];
  message?: string;
  error?: any;
  private auth: Auth;
  private emailCodeAddress: string | null = null;

  constructor(data: SignUpJson | null = null, auth: Auth) {
    super();
    this.auth = auth;
    this.fromJSON(data);
  }

  withEmailAndPassword = async (params: SignUpFormValues): Promise<SignUpResource> => {
    try {
      const { email, password } = params;
      const { user } = await createUserWithEmailAndPassword(
        this.auth,
        email,
        password,
      );

      this.user = user;

      if (!user.emailVerified) {
        this.status = 'missing_requirements';
        this.unverifiedFields = ['email_address'];
        this.message = 'User created successfully. Email verification required.';
      }

      return this;
    } catch (error) {
      const authError = handleFirebaseAuthError(error);
      this.status = 'error';
      this.message = authError.message;
      this.error = authError.code;
      return this;
    }
  };

  sendEmailCode = async ({ email }: { email: string }): Promise<SignUpResource> => {
    try {
      await this._post({ path: '/sign_ups/create', body: this.emailCodeBody(email) });
      this.emailCodeAddress = email;
      this.status = 'missing_requirements';
      this.unverifiedFields = ['email_address'];
      this.message = 'Code sent';
      this.error = undefined;
    } catch (error) {
      this.setEmailCodeError(error);
    }
    return this;
  };

  attemptEmailCode = async ({ code }: { code: string }): Promise<SignUpResource> => {
    try {
      if (!this.emailCodeAddress) {
        throw new Error('Ask for a code first.');
      }
      const json = await this._post({
        path: '/sign_ups/attemptEmailCode',
        body: { ...this.emailCodeBody(this.emailCodeAddress), code },
      });
      const { user } = await signInWithCustomToken(this.auth, customTokenFrom(json));
      this.user = user;
      this.status = 'complete';
      this.unverifiedFields = [];
      this.message = 'Email address confirmed';
      this.error = undefined;
    } catch (error) {
      this.setEmailCodeError(error);
    }
    return this;
  };

  private emailCodeBody(email: string) {
    const tenantId = this.auth.tenantId;
    return { strategy: 'email_code', identifier: email, ...(tenantId && { tenantId }) };
  }

  private setEmailCodeError(error: unknown): void {
    this.status = 'error';
    if (error instanceof TernSecureAPIResponseError) {
      this.message = error.message;
      this.error = error.errors[0]?.code;
      return;
    }
    const code = (error as { code?: unknown } | null)?.code;
    const authError = typeof code === 'string' && code.startsWith('auth/') ? handleFirebaseAuthError(error) : null;
    this.message = authError?.message ?? (error instanceof Error ? error.message : 'Something went wrong.');
    this.error = authError?.code ?? 'UNKNOWN_ERROR';
  }

  withSocialProvider(): Promise<void> {
    throw new Error('Method not implemented.');
  }

  attemptEmailVerification = async (options?: {
    url?: string;
    handleCodeInApp?: boolean;
  }): Promise<SignUpResource> => {
    try {
      if (!this.user) {
        this.status = 'error';
        this.message = 'No user found to send verification email';
        this.error = 'NO_USER';
        return this;
      }

      await sendEmailVerification(this.user, {
        url: options?.url || window.location.origin,
        handleCodeInApp: options?.handleCodeInApp ?? true,
      });

      this.message = 'Verification email sent successfully';
      return this;
    } catch (error) {
      const authError = handleFirebaseAuthError(error);
      this.status = 'error';
      this.message = authError.message;
      this.error = authError.code;
      return this;
    }
  };

  protected fromJSON(data: SignUpJson | null): this {
    if (data) {
      this.id = data.id;
      this.status = data.status;
    }
    return this;
  }
}
