import { PageHeader, PageContainer } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { guidebookSchema } from '@ebd/shared';
import { useBookingRead, useBookingAction } from '../../hooks/useBookings.js';
import { BookingView } from '../../components/booking/BookingUi.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
function GuidebookForm({ data }) {
  const form = useForm({
      resolver: zodResolver(guidebookSchema),
      defaultValues: {
        wifiName: '',
        wifiPassword: '',
        houseManual: '',
        recommendations: '',
        ...data.guidebook,
      },
    }),
    action = useBookingAction();
  const [saved, setSaved] = useState(false);
  const submit = form.handleSubmit(async (body) => {
    setSaved(false);
    try {
      await action.mutateAsync({
        path: `/listings/${data.listingId}/guidebook`,
        method: 'PUT',
        body,
      });
      setSaved(true);
    } catch {
      /* Preserve edits. */
    }
  });
  return (
    <Card className="booking-panel booking-form" onSubmit={submit} as="form">
      <h2>{data.title || 'Untitled listing'}</h2>
      <p>Your guidebook is private. Confirmed guests see the latest version on their trip page.</p>
      <Input
        label="Wi-Fi network"
        {...form.register('wifiName')}
        maxLength={100}
        error={form.formState.errors.wifiName?.message}
      />
      <Input
        label="Wi-Fi password"
        autoComplete="off"
        {...form.register('wifiPassword')}
        maxLength={100}
        error={form.formState.errors.wifiPassword?.message}
      />
      <label htmlFor="house-manual">House manual</label>
      <textarea id="house-manual" rows={6} maxLength={5000} {...form.register('houseManual')} />
      <label htmlFor="local-recommendations">Local recommendations</label>
      <textarea
        id="local-recommendations"
        rows={6}
        maxLength={5000}
        {...form.register('recommendations')}
      />
      {action.error && <p role="alert">{action.error.message}</p>}
      {saved && <p role="status">Guidebook saved.</p>}
      <Button type="submit" disabled={action.isPending}>
        {action.isPending ? 'Saving…' : 'Save guidebook'}
      </Button>
    </Card>
  );
}
export function GuidebookPage() {
  const { id } = useParams(),
    query = useBookingRead(`/hosting/listings/${id}/guidebook`);
  return (
    <PageContainer className="content-page narrow" width="narrow">
      <Link className="text-link" to="/hosting/listings">
        ← My listings
      </Link>

      <PageHeader eyebrow={<>HELP GUESTS FEEL AT HOME</>}>Guest guidebook</PageHeader>
      <BookingView query={query}>{(data) => <GuidebookForm key={id} data={data} />}</BookingView>
    </PageContainer>
  );
}
