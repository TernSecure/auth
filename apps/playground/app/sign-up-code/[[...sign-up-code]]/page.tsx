import { SignUp } from '@tern-secure/nextjs';

export default function SignUpWithCodePage() {
  return (
    <SignUp
      routing='path'
      path='/sign-up-code'
      strategy='email_code'
      socialProviders={[{ name: 'google' }]}
    />
  );
}
