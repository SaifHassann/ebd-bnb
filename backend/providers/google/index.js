import { OAuth2Client } from 'google-auth-library';
export function createGoogleVerifier(env) {
  const client = new OAuth2Client();
  return async (credential) => {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID,
    });
    return ticket.getPayload();
  };
}
