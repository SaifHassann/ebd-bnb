import { Badge } from '../ui/Badge.jsx';
import { useMemo, useState } from 'react';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { testCardSchema } from '@ebd/shared';
import { useConfig } from '../../context/ConfigContext.jsx';
import { useBookingAction, usePayment } from '../../hooks/useBookings.js';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
import { BookingView } from './BookingUi.jsx';
import { formatMoney } from '../../lib/format.js';
function SimulatedPayment({ payment, onPaid }) {
  const [cardNumber, setCard] = useState(''),
    [validation, setValidation] = useState('');
  const action = useBookingAction();
  const submit = async (event) => {
    event.preventDefault();
    const parsed = testCardSchema.safeParse({
      cardNumber,
    });
    if (!parsed.success) {
      setValidation('Use a documented test card below.');
      return;
    }
    setValidation('');
    try {
      await action.mutateAsync({
        path: `/payments/simulated/${payment.paymentId}/confirmation`,
        body: parsed.data,
      });
      onPaid();
    } catch {
      /* Show the provider error and allow a test-card retry. */
    } finally {
      setCard('');
    }
  };
  return (
    <form className="booking-form test-payment" onSubmit={submit}>
      <Badge className="test-badge">TEST MODE</Badge>
      <h2>Simulated payment</h2>
      <p>No real money moves. Use only these test cards.</p>
      <ul className="test-cards">
        <li>
          <code>4242 4242 4242 4242</code> — success
        </li>
        <li>
          <code>4000 0000 0000 0002</code> — declined
        </li>
        <li>
          <code>4000 0000 0000 9995</code> — insufficient funds
        </li>
      </ul>
      <Input
        label="Test card number"
        inputMode="numeric"
        autoComplete="off"
        value={cardNumber}
        onChange={(e) => setCard(e.target.value)}
        maxLength={24}
        required
        error={validation}
        hint="Never enter a real card number."
      />
      {action.error && <p role="alert">{action.error.message}</p>}
      <Button type="submit" disabled={action.isPending}>
        {action.isPending
          ? 'Confirming payment…'
          : `Confirm and pay ${formatMoney(payment.amount, payment.currency)}`}
      </Button>
    </form>
  );
}
function StripeFields({ booking, onPaid }) {
  const stripe = useStripe(),
    elements = useElements();
  const [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [waiting, setWaiting] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (!stripe || !elements) return;
    setPending(true);
    setError('');
    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/trips/${booking._id}`,
        },
        redirect: 'if_required',
      });
      if (result.error) setError(result.error.message);
      else {
        setWaiting(true);
        onPaid();
      }
    } catch {
      setError('Payment could not be confirmed. Please try again.');
    } finally {
      setPending(false);
    }
  };
  return (
    <form className="booking-form" onSubmit={submit}>
      <Badge className="test-badge">TEST MODE · STRIPE</Badge>
      <h2>Secure test payment</h2>
      <PaymentElement />
      {error && <p role="alert">{error}</p>}
      {waiting && (
        <p role="status">Waiting for payment verification. Your trip updates automatically.</p>
      )}
      <Button type="submit" disabled={!stripe || pending || waiting}>
        {pending ? 'Confirming…' : 'Confirm and pay'}
      </Button>
    </form>
  );
}
export function PaymentForm({ booking, onPaid }) {
  const query = usePayment(booking._id),
    { stripePublishableKey } = useConfig();
  const stripe = useMemo(
    () => (stripePublishableKey ? loadStripe(stripePublishableKey) : null),
    [stripePublishableKey],
  );
  return (
    <BookingView query={query}>
      {(payment) =>
        payment.provider === 'simulated' ? (
          <SimulatedPayment payment={payment} onPaid={onPaid} />
        ) : (
          <Elements
            stripe={stripe}
            options={{
              clientSecret: payment.clientSecret,
            }}
          >
            <StripeFields booking={booking} onPaid={onPaid} />
          </Elements>
        )
      }
    </BookingView>
  );
}
