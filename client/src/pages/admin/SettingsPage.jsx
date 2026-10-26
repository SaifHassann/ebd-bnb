import { Card } from '../../components/ui/Card.jsx';
import { FormRow, PageHeader, PageContainer } from '../../components/layout/Layout.jsx';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { settingsSchema } from '@ebd/shared';
import { useAdminRead, useAdminWrite } from '../../hooks/useAdmin.js';
import { QueryView } from '../../components/admin/AdminTools.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
function SettingsForm({ settings }) {
  const mutation = useAdminWrite();
  const [saved, setSaved] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      ...settings,
      reason: '',
    },
  });
  const submit = handleSubmit(async (body) => {
    setSaved(false);
    try {
      await mutation.mutateAsync({
        path: '/settings',
        body,
      });
      setSaved(true);
    } catch {
      /* Retain the edited settings for retry. */
    }
  });
  return (
    <Card className="admin-panel settings-form" onSubmit={submit} noValidate as="form">
      <h2>Fees & tax</h2>
      <p>
        Basis points: 100 = 1%. New quotes use these values; existing booking snapshots stay
        unchanged.
      </p>
      <FormRow className="form-row">
        {[
          ['guestBps', 'Guest fee (bps)'],
          ['hostBps', 'Host fee (bps)'],
          ['taxBps', 'Tax (bps)'],
        ].map(([key, label]) => (
          <Input
            key={key}
            label={label}
            type="number"
            min={0}
            max={10000}
            step={1}
            {...register(`fees.${key}`, {
              valueAsNumber: true,
            })}
            error={errors.fees?.[key]?.message}
          />
        ))}
      </FormRow>
      <h2>Listing approval</h2>
      <label className="checkbox-label">
        <input type="checkbox" {...register('approvalRequired')} />
        Require admin approval before publication
      </label>
      <p>
        New publication requests enter the review queue. Existing published listings stay visible.
      </p>
      <h2>Announcement</h2>
      <label className="checkbox-label">
        <input type="checkbox" {...register('announcement.enabled')} />
        Show site-wide announcement
      </label>
      <Input
        label="Announcement text"
        maxLength={500}
        {...register('announcement.text')}
        error={errors.announcement?.text?.message}
      />
      <Input
        label="Reason for change"
        {...register('reason')}
        error={errors.reason?.message}
        maxLength={500}
      />
      {mutation.error && <p role="alert">{mutation.error.message}</p>}
      {saved && <p role="status">Settings saved</p>}
      <Button type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? 'Saving…' : 'Save settings'}
      </Button>
    </Card>
  );
}
export function SettingsPage() {
  const query = useAdminRead('/settings');
  return (
    <PageContainer className="admin-page">
      <PageHeader eyebrow={<>PLATFORM CONTROLS</>}>Settings</PageHeader>
      <QueryView query={query}>{(settings) => <SettingsForm settings={settings} />}</QueryView>
    </PageContainer>
  );
}
