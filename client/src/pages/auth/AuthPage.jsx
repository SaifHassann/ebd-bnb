import { GoogleButton } from '../../components/auth/GoogleButton.jsx';
import { loginDestination } from '../../lib/loginDestination.js';
import { Card } from '../../components/ui/Card.jsx';
import { PageHeader, FormRow, PageContainer, Stack } from '../../components/layout/Layout.jsx';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  registerSchema,
  loginSchema,
  emailRequestSchema,
  resetConfirmationSchema,
  passwordIssues,
} from '@ebd/shared';
import { useAuthAction } from '../../hooks/useAuthQueries.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfig } from '../../context/ConfigContext.jsx';
import { safeRedirect } from '../../components/auth/Guards.jsx';
import { useCountdown } from '../../hooks/useCountdown.js';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
const forms = {
  '/signup': {
    title: 'Make yourself at home',
    description: 'Create your account to save your next chapter.',
    action: 'register',
    label: 'Create account',
    schema: registerSchema,
  },
  '/login': {
    title: 'Welcome back',
    description: 'Your next stay starts here.',
    action: 'login',
    label: 'Log in',
    schema: loginSchema,
  },
  '/forgot-password': {
    title: 'Forgot your password?',
    description: 'We’ll send a link to help you get back in.',
    action: 'requestReset',
    label: 'Send reset link',
    schema: emailRequestSchema,
  },
  '/reset-password': {
    title: 'Choose a new password',
    description: 'All devices will be signed out when you save.',
    action: 'confirmReset',
    label: 'Reset password',
    schema: resetConfirmationSchema,
  },
};
export function AuthPage() {
  const { pathname } = useLocation();
  return <AuthForm key={pathname} pathname={pathname} />;
}
function AuthForm({ pathname }) {
  const [params] = useSearchParams();
  const definition = forms[pathname];
  const mutation = useAuthAction(definition.action);
  const google = useAuthAction('google');
  const { acceptUser } = useAuth();
  const { features } = useConfig();
  const navigate = useNavigate();
  const [finished, setFinished] = useState('');
  const [seconds, startCountdown] = useCountdown();
  const redirect = safeRedirect(params.get('redirect'));
  const signup = pathname === '/signup';
  const reset = pathname === '/reset-password';
  const strength = signup || reset;
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(definition.schema),
    defaultValues: reset
      ? {
          token: params.get('token') ?? '',
        }
      : {},
  });
  const password = watch('password') ?? '';
  const email = watch('email') ?? '';
  const issues = passwordIssues(password, email);
  const level = password.length === 0 ? 0 : issues.length ? 1 : password.length >= 16 ? 3 : 2;
  const submit = handleSubmit(async (values) => {
    try {
      const result = await mutation.mutateAsync(values);
      if (result.twoFactorRequired) {
        acceptUser(null);
        navigate('/login/2fa', {
          state: {
            challengeToken: result.challengeToken,
            redirect: params.has('redirect') ? redirect : null,
          },
          replace: true,
        });
      } else if (result.user) {
        acceptUser(result.user);
        navigate(params.has('redirect') ? redirect : loginDestination(result.user), {
          replace: true,
        });
      } else {
        if (signup) sessionStorage.setItem('ebd-return-to', redirect);
        if (reset) acceptUser(null);
        setFinished(result.message);
      }
    } catch (error) {
      if (error.retryAfter) startCountdown(error.retryAfter);
    }
  });
  async function googleSignIn(credential) {
    try {
      const result = await google.mutateAsync({ credential });
      if (result.twoFactorRequired) {
        acceptUser(null);
        navigate('/login/2fa', {
          state: {
            challengeToken: result.challengeToken,
            redirect: params.has('redirect') ? redirect : null,
          },
          replace: true,
        });
      } else {
        acceptUser(result.user);
        navigate(params.has('redirect') ? redirect : loginDestination(result.user), {
          replace: true,
        });
      }
    } catch {
      /* Render the provider error and preserve the password form. */
    }
  }
  return (
    <PageContainer className="auth-layout">
      <div className="auth-intro">
        <PageHeader eyebrow={<>A PLACE TO BELONG</>} subtitle={<>{definition.description}</>}>
          {definition.title}
        </PageHeader>

        <div className="auth-decoration" aria-hidden="true">
          ✳
        </div>
        <Link className="text-link" to="/">
          Explore places to stay →
        </Link>
      </div>
      <Card className="form-card">
        {(pathname === '/login' || signup) && !finished && (
          <>
            <GoogleButton
              onCredential={googleSignIn}
              disabled={google.isPending || mutation.isPending}
            />
            {google.error && <p role="alert">{google.error.message}</p>}
          </>
        )}
        {finished ? (
          <Stack role="status">
            <h2 className="heading-card">{signup ? 'Check your inbox' : 'You’re all set'}</h2>
            <p>{finished}</p>
            {!features.smtp && !features.brevo && (
              <Link className="button button-primary" to="/dev/mail">
                Open development mailbox
              </Link>
            )}
            <Link className="text-link" to={`/login?redirect=${encodeURIComponent(redirect)}`}>
              Back to log in
            </Link>
          </Stack>
        ) : (
          <form onSubmit={submit} noValidate>
            <h2 className="heading-card">{definition.label}</h2>
            {signup && (
              <FormRow className="form-row">
                <Input
                  label="First name"
                  autoComplete="given-name"
                  {...register('firstName')}
                  error={errors.firstName?.message}
                />
                <Input
                  label="Last name"
                  autoComplete="family-name"
                  {...register('lastName')}
                  error={errors.lastName?.message}
                />
              </FormRow>
            )}
            {!reset && (
              <Input
                label="Email"
                type="email"
                autoComplete="email"
                {...register('email')}
                error={errors.email?.message}
              />
            )}
            {pathname !== '/forgot-password' && (
              <Input
                label={reset ? 'New password' : 'Password'}
                type="password"
                autoComplete={strength ? 'new-password' : 'current-password'}
                {...register('password')}
                error={errors.password?.message}
              />
            )}
            {strength && (
              <div className="password-strength">
                <label htmlFor="password-strength">
                  Password strength: {['Enter a password', 'Needs work', 'Good', 'Strong'][level]}
                </label>
                <meter id="password-strength" min="0" max="3" value={level} />
                <p>
                  {password
                    ? issues.join('. ') || 'Your password meets the requirements.'
                    : 'At least 10 characters, at most 72 UTF-8 bytes. Avoid common passwords and your email name.'}
                </p>
              </div>
            )}
            {errors.token && <p role="alert">This reset link is invalid. Request a new one.</p>}
            {mutation.error && (
              <p className="field-error" role="alert">
                {mutation.error.message}
                {mutation.error.details?.map((detail) => (
                  <span key={detail.path}> {detail.message}</span>
                ))}
              </p>
            )}
            {seconds > 0 && <p role="status">Try again in {seconds} seconds.</p>}
            <Button type="submit" disabled={mutation.isPending || google.isPending || seconds > 0}>
              {mutation.isPending ? 'Please wait…' : definition.label}
            </Button>
            {pathname === '/login' && (
              <>
                <Link className="text-link" to="/forgot-password">
                  Forgot password?
                </Link>
                <p>
                  New here?{' '}
                  <Link
                    className="text-link"
                    to={`/signup?redirect=${encodeURIComponent(redirect)}`}
                  >
                    Sign up
                  </Link>
                </p>
              </>
            )}
            {signup && (
              <p>
                Already have an account?{' '}
                <Link className="text-link" to={`/login?redirect=${encodeURIComponent(redirect)}`}>
                  Log in
                </Link>
              </p>
            )}
            {reset && (
              <Link className="text-link" to="/forgot-password">
                Request a new reset link
              </Link>
            )}
          </form>
        )}
      </Card>
    </PageContainer>
  );
}
