import { Link } from 'react-router';
import { payoutPreferencesSchema } from '@ebd/shared';
import { useReport, usePayouts } from '../../hooks/useReporting.js';
import { PageContainer, PageHeader, Stack } from '../../components/layout/Layout.jsx';
import { ReportState } from '../../components/reporting/ReportingUi.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { Button } from '../../components/ui/Button.jsx';
export function PayoutsPage() {
  const query = useReport('/hosting/payouts'),
    mutation = usePayouts();
  return (
    <PageContainer width="narrow">
      <PageHeader
        title="Payout preferences"
        subtitle="Payouts are simulated. These demo preferences never move money or request bank or card credentials."
        actions={
          <Link className="text-link" to="/hosting/earnings">
            Back to earnings
          </Link>
        }
      />
      <ReportState query={query}>
        {(data) => (
          <Card>
            <Stack
              as="form"
              onSubmit={(e) => {
                e.preventDefault();
                mutation.mutate(
                  payoutPreferencesSchema.parse(Object.fromEntries(new FormData(e.currentTarget))),
                );
              }}
            >
              <div className="field">
                <label htmlFor="payout-method">Simulated method</label>
                <Select id="payout-method" name="method" defaultValue={data.method}>
                  <option value="demo_wallet">Demo wallet</option>
                  <option value="demo_transfer">Demo transfer</option>
                </Select>
              </div>
              <div className="field">
                <label htmlFor="payout-schedule">Preferred demo schedule</label>
                <Select id="payout-schedule" name="schedule" defaultValue={data.schedule}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </Select>
              </div>
              <p>
                The teaching ledger always releases earnings 24 hours after check-in and records a
                simulated payout after 3 days. Your saved preference is informational.
              </p>
              {mutation.error && <p role="alert">{mutation.error.message}</p>}
              {mutation.isSuccess && <p role="status">Payout preferences saved</p>}
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? 'Saving…' : 'Save preferences'}
              </Button>
            </Stack>
          </Card>
        )}
      </ReportState>
    </PageContainer>
  );
}
