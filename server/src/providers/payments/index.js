import { createSimulatedProvider } from './simulated.js';
import { createStripeProvider } from './stripe.js';
export function createPaymentProvider(env) {
  return env.STRIPE_SECRET_KEY ? createStripeProvider(env) : createSimulatedProvider();
}
