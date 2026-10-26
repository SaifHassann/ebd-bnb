import { useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { profileSchema } from '@ebd/shared';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfig } from '../../context/ConfigContext.jsx';
import { useProfileAction } from '../../hooks/useProfiles.js';
import {
  PageContainer,
  PageHeader,
  Stack,
  FormRow,
  Inline,
} from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
function ProfileForm({ user }) {
  const action = useProfileAction(),
    {
      register,
      handleSubmit,
      setError,
      formState: { errors },
    } = useForm({
      defaultValues: {
        firstName: user.firstName,
        lastName: user.lastName,
        bio: user.bio ?? '',
        homeCity: user.homeCity ?? '',
        languages: user.languages?.join(', ') ?? '',
      },
    });
  const submit = handleSubmit(async (values) => {
    const parsed = profileSchema.safeParse({
      ...values,
      languages: values.languages
        .split(',')
        .map((language) => language.trim())
        .filter(Boolean),
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) setError(issue.path[0], { message: issue.message });
      return;
    }
    try {
      await action.mutateAsync(parsed.data);
    } catch {
      /* Keep edited values for retry. */
    }
  });
  return (
    <Card>
      <form onSubmit={submit}>
        <Stack>
          <h2>About you</h2>
          <FormRow>
            <Input
              label="First name"
              {...register('firstName')}
              required
              maxLength={100}
              error={errors.firstName?.message}
            />
            <Input
              label="Last name"
              {...register('lastName')}
              required
              maxLength={100}
              error={errors.lastName?.message}
            />
          </FormRow>
          <div className="field">
            <label htmlFor="bio">Bio</label>
            <textarea
              id="bio"
              rows={5}
              maxLength={500}
              {...register('bio')}
              aria-describedby="bio-help"
              aria-invalid={Boolean(errors.bio)}
            />
            <p id="bio-help" className={errors.bio ? 'field-error' : 'muted'}>
              {errors.bio?.message ||
                'Up to 500 characters. Your bio appears on your public profile.'}
            </p>
          </div>
          <Input
            label="Languages"
            hint="Separate languages with commas, for example Arabic, English."
            {...register('languages')}
            error={errors.languages?.message}
          />
          <Input
            label="Home city"
            {...register('homeCity')}
            maxLength={100}
            error={errors.homeCity?.message}
          />
          <p className="muted">
            Your name, photo, bio, languages and home city are public. Your email stays private.
          </p>
          {action.error && <p role="alert">{action.error.message}</p>}
          {action.isSuccess && <p role="status">Your personal info was saved.</p>}
          <Button type="submit" disabled={action.isPending}>
            {action.isPending ? 'Saving…' : 'Save personal info'}
          </Button>
        </Stack>
      </form>
    </Card>
  );
}
export function PersonalInfoPage() {
  const { user } = useAuth(),
    { features } = useConfig(),
    avatar = useProfileAction(true),
    [file, setFile] = useState(null);
  async function upload(event) {
    event.preventDefault();
    try {
      await avatar.mutateAsync(file);
      setFile(null);
      event.target.reset();
    } catch {
      /* Keep selection for retry. */
    }
  }
  return (
    <PageContainer width="narrow">
      <Link className="text-link" to="/account">
        ← Account
      </Link>
      <PageHeader
        title="Personal info"
        subtitle="Give guests and hosts a little introduction before you meet."
      />
      <Card>
        <Stack>
          <h2>Profile photo</h2>
          <Inline>
            <Avatar user={user} large />
            <p className="muted">
              Your photo is cropped to a square. Without one, we show your initials.
            </p>
          </Inline>
          {features.uploads ? (
            <form onSubmit={upload}>
              <Stack>
                <Input
                  label="Choose profile photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hint="JPEG, PNG or WebP, up to 8 MB. Saved at 400 × 400 pixels."
                  onChange={(event) => setFile(event.target.files[0] ?? null)}
                />
                <Button type="submit" disabled={!file || avatar.isPending}>
                  {avatar.isPending ? 'Uploading…' : 'Upload photo'}
                </Button>
              </Stack>
            </form>
          ) : (
            <p className="notice">
              Photo uploads are disabled on this deployment. Your initials will appear until uploads
              are configured.
            </p>
          )}
          {avatar.error && <p role="alert">{avatar.error.message}</p>}
          {avatar.isSuccess && <p role="status">Your profile photo was updated.</p>}
        </Stack>
      </Card>
      <ProfileForm user={user} />
      <Link className="text-link" to={`/users/${user._id}`}>
        View your public profile
      </Link>
    </PageContainer>
  );
}
