import { useTernSecure } from '@tern-secure/shared/react';
import type { SignUpFormValues } from '@tern-secure/types';

import { cn } from '../../../lib/utils';
import { useAuthSignUp, useSignUpContext,useTernSecureOptions } from '../../ctx';
import {
  Alert,
  AlertDescription,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FieldDescription,
  FieldGroup,
  FieldSeparator,
  useAppForm,
  useCardState,
  withCardStateProvider,
} from '../../elements';
import { useRouter } from '../../router';
import { FormButton } from '../../utils/form';
import { SignUpSocialButtons } from './SignUpSocialButtons';
import { completeSignUpFlow } from './util';

function SignUpStartInternal(): React.JSX.Element {
  const signUp = useAuthSignUp();
  const card = useCardState();
  const { navigate } = useRouter();
  const ctx = useSignUpContext();
  const { afterSignUpUrl, signInUrl, shouldShowForm = true, strategy = 'password' } = ctx;
  const usesEmailCode = strategy === 'email_code';
  const { createActiveSession } = useTernSecure();
  const ternSecureOptions = useTernSecureOptions();
  const { appName } = ternSecureOptions;

  const socialProviders = ctx.socialProviders || ternSecureOptions.socialProviders || [];
  const hasSocialProviders = socialProviders.length > 0;

  const defaultValues: SignUpFormValues = {
    // Filled in when the user comes back from the code screen to change it.
    email: (usesEmailCode && signUp?.emailAddress) || '',
    password: '',
  };

  const form = useAppForm({
    defaultValues,
    validators: {
      onSubmitAsync: async ({ value }) => {
        if (usesEmailCode) {
          return await signUpWithEmailCode(value.email);
        }
        return await signUpWithPassword(value.email, value.password);
      },
    },
  });

  const signUpWithEmailCode = async (email: string): Promise<void> => {
    if (!signUp) return;
    const res = await signUp.sendEmailCode({ email });

    if (res.status === 'error') {
      card.setError({
        status: 'error',
        message: res.message,
        error: res.error,
      });
      return;
    }

    await navigate('verify-email-code');
  };

  const signUpWithPassword = async (email: string, password: string): Promise<void> => {
    if (!signUp) return;
    const res = await signUp.withEmailAndPassword({ email, password });

    if (res.status === 'error') {
      card.setError({
        status: 'error',
        message: res.message,
        error: res.error,
      });
      return;
    }

    const redirectUrlComplete = ctx.afterSignUpUrl || '/';
    await completeSignUpFlow({
      signUp: res,
      verifyEmailPath: 'verify-email-address',
      handleComplete: async () =>
        createActiveSession({ session: res.user, redirectUrl: afterSignUpUrl }),
      navigate,
      redirectUrlComplete,
    });
  };

  return (
    <div className='tern:relative tern:flex tern:justify-center tern:p-6 tern:md:p-10'>
      <div className='tern:w-full tern:max-w-sm'>
        <Card className={cn('tern:mt-8 tern:w-full tern:max-w-md')}>
          <CardHeader className='tern:space-y-1 tern:text-center'>
            <CardTitle>{appName ? `Create your ${appName} account` : 'Create your account'}</CardTitle>
            <CardDescription className={cn('tern:text-muted-foreground')}>
              {shouldShowForm
                ? 'Welcome! Please fill in the details to get started.'
                : 'Welcome! Please sign up to continue.'}
            </CardDescription>
          </CardHeader>
          <CardContent className='tern:space-y-4'>
            {card.error && (
              <Alert
                variant='destructive'
                className='tern:animate-in tern:fade-in-50'
              >
                <AlertDescription>{card.error.message}</AlertDescription>
              </Alert>
            )}

            <FieldGroup>
              {shouldShowForm && (
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    e.stopPropagation();
                    void form.handleSubmit();
                  }}
                  className="tern:flex tern:flex-col tern:gap-7"
                >
                  <form.Subscribe
                    selector={state => [state.canSubmit, state.isSubmitting]}
                  >
                    {([canSubmit, isSubmitting]) => (
                      <>
                        <form.AppField name='email'>
                          {field => (
                            <field.TernEmailField
                              label='Email'
                              placeholder='Enter your email'
                              disabled={isSubmitting || card.isLoading}
                              required
                            />
                          )}
                        </form.AppField>

                        {!usesEmailCode && (
                          <form.AppField name='password'>
                            {field => (
                              <field.TernPasswordField
                                label='Password'
                                placeholder='Enter your password'
                                disabled={isSubmitting || card.isLoading}
                                required
                              />
                            )}
                          </form.AppField>
                        )}
                        <FormButton
                          canSubmit={canSubmit}
                          isSubmitting={isSubmitting}
                          submitText='Continue'
                          submittingText={usesEmailCode ? 'Sending code...' : 'Creating Account...'}
                        />
                        {hasSocialProviders && <FieldSeparator>Or continue with</FieldSeparator>}
                      </>
                    )}
                  </form.Subscribe>
                </form>
              )}
              {hasSocialProviders && <SignUpSocialButtons />}
            </FieldGroup>
          </CardContent>
          <FieldDescription className='tern:text-center'>
            Already have an account? <a href={signInUrl}>Sign In</a>
          </FieldDescription>
        </Card>
      </div>
    </div>
  );
}

export const SignUpStart = withCardStateProvider(SignUpStartInternal);
