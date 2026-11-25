import Stripe from 'stripe';
import { AppError } from '../../utils/AppError.js';
export function createStripeProvider(env, sdk = new Stripe(env.STRIPE_SECRET_KEY)) {
  return {
    name: 'stripe',
    async createPayment(booking, key) {
      const intent = await sdk.paymentIntents.create(
        {
          amount: booking.priceSnapshot.total,
          currency: booking.priceSnapshot.currency.toLowerCase(),
          metadata: { bookingId: String(booking._id) },
          automatic_payment_methods: { enabled: true },
        },
        { idempotencyKey: key },
      );
      return { externalId: intent.id, clientSecret: intent.client_secret };
    },
    async confirm(booking) {
      // Payment Element confirms in the browser; only signed webhooks may confirm our booking.
      const intent = await sdk.paymentIntents.retrieve(booking.payment.externalId);
      return { status: intent.status };
    },
    async settledEvents(booking) {
      const events = [];
      if (!booking.payment.paidAt) {
        const intent = await sdk.paymentIntents.retrieve(booking.payment.externalId);
        if (intent.livemode)
          throw new AppError(
            400,
            'LIVE_PAYMENT_FORBIDDEN',
            'Only Stripe test payments are supported',
          );
        const type =
          intent.status === 'succeeded'
            ? 'succeeded'
            : intent.status === 'canceled' ||
                (intent.status === 'requires_payment_method' && intent.last_payment_error)
              ? 'failed'
              : null;
        if (type)
          events.push({
            eventId: 'reconcile:' + intent.id + ':' + type,
            type,
            externalId: intent.id,
            bookingId: intent.metadata?.bookingId,
            amount: type === 'succeeded' ? intent.amount_received : intent.amount,
            currency: intent.currency,
            method: 'Stripe test payment',
          });
      }
      for (const pending of booking.refunds.filter((refund) => refund.status === 'pending')) {
        const refund = await sdk.refunds.retrieve(pending.externalId);
        if (refund.livemode)
          throw new AppError(
            400,
            'LIVE_PAYMENT_FORBIDDEN',
            'Only Stripe test refunds are supported',
          );
        if (['succeeded', 'failed', 'canceled'].includes(refund.status))
          events.push({
            eventId: 'reconcile:' + refund.id + ':' + refund.status,
            type: 'refund',
            status: refund.status,
            externalId: refund.id,
            bookingId: refund.metadata?.bookingId,
            amount: refund.amount,
            currency: refund.currency,
          });
      }
      return events;
    },
    async refund(booking, amount, key) {
      const refund = await sdk.refunds.create(
        {
          payment_intent: booking.payment.externalId,
          amount,
          metadata: { bookingId: String(booking._id) },
        },
        { idempotencyKey: key },
      );
      return { externalId: refund.id, amount: refund.amount, status: refund.status };
    },
    handleWebhook(body, signature) {
      let event;
      try {
        event = sdk.webhooks.constructEvent(body, signature, env.STRIPE_WEBHOOK_SECRET);
      } catch {
        throw new AppError(400, 'INVALID_WEBHOOK_SIGNATURE', 'Webhook signature is invalid');
      }
      if (['refund.updated', 'refund.failed'].includes(event.type)) {
        const refund = event.data.object;
        if (event.livemode || refund.livemode)
          throw new AppError(
            400,
            'LIVE_PAYMENT_FORBIDDEN',
            'Only Stripe test payments are supported',
          );
        return {
          type: 'refund',
          eventId: event.id,
          bookingId: refund.metadata?.bookingId,
          externalId: refund.id,
          amount: refund.amount,
          currency: refund.currency,
          status: refund.status,
        };
      }
      if (!['payment_intent.succeeded', 'payment_intent.payment_failed'].includes(event.type))
        return null;
      const intent = event.data.object;
      if (event.livemode || intent.livemode)
        throw new AppError(
          400,
          'LIVE_PAYMENT_FORBIDDEN',
          'Only Stripe test payments are supported',
        );
      return {
        eventId: event.id,
        type: event.type === 'payment_intent.succeeded' ? 'succeeded' : 'failed',
        bookingId: intent.metadata?.bookingId,
        externalId: intent.id,
        amount: event.type === 'payment_intent.succeeded' ? intent.amount_received : intent.amount,
        currency: intent.currency,
        method: 'Stripe test payment',
      };
    },
  };
}
