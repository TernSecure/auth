import { useTernSecure } from '@tern-secure/shared/react';
import React from 'react';

import { VerificationCodeCard } from '../../common/VerificationCodeCard';
import { useAuthSignUp, useSignUpContext } from '../../ctx';
import { useCardState, withCardStateProvider } from '../../elements';
import { useRouter } from '../../router';

function SignUpEmailCodeInternal(): React.JSX.Element | null {
  const signUp = useAuthSignUp();
  const card = useCardState();
  const { navigate } = useRouter();
  const { afterSignUpUrl } = useSignUpContext();
  const { createActiveSession } = useTernSecure();

  const emailAddress = signUp?.emailAddress;

  // After a reload the address is gone, so the user starts again. `canActivate` can't do this:
  // it leaves the page blank.
  React.useEffect(() => {
    if (!emailAddress) void navigate('../');
  }, [emailAddress]);

  const checkCode = async (
    code: string,
    resolve: () => Promise<void>,
    reject: (err: unknown) => Promise<void>,
  ) => {
    // The Continue button passes no code: a complete one was already sent.
    if (!code || !signUp) return;

    card.clearError();
    const res = await signUp.attemptEmailCode({ code });
    if (res.status !== 'complete') {
      await reject(new Error(res.message));
      return;
    }

    await resolve();
    await createActiveSession({ session: res.user, redirectUrl: afterSignUpUrl });
  };

  const resend = async () => {
    if (!signUp || !emailAddress) return;

    card.clearError();
    const res = await signUp.sendEmailCode({ email: emailAddress });
    if (res.status === 'error') {
      card.setError({ status: 'error', message: res.message, error: res.error });
    }
  };

  if (!emailAddress) return null;

  return (
    <VerificationCodeCard
      cardTitle='Check your email'
      cardDescription={`Enter the code we sent to ${emailAddress}.`}
      inputLabel='Verification code'
      submitButtonText='Continue'
      backLinkText='Use another email address'
      onCodeEntryFinishedAction={(code, resolve, reject) => void checkCode(code, resolve, reject)}
      onResendCodeClicked={() => void resend()}
      onBackLinkClicked={() => void navigate('../')}
    />
  );
}

export const SignUpEmailCode = withCardStateProvider(SignUpEmailCodeInternal);
