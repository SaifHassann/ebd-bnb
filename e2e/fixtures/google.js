// Browser-only GIS stub: automated tests must never contact Google.
// Server linking/verification is covered by the injected verifier integration tests.
export async function mockGoogleButton(page) {
  await page.route('**/api/config', async (route) => {
    const response = await route.fetch(),
      data = await response.json();
    await route.fulfill({
      response,
      json: {
        ...data,
        googleClientId: '123-browser-test.apps.googleusercontent.com',
        features: { ...data.features, google: true },
      },
    });
  });
  await page.route('https://accounts.google.com/**', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.google={accounts:{id:{initialize:function(options){this.options=options},renderButton:function(target){const b=document.createElement('button');b.type='button';b.textContent='Continue with Google';b.setAttribute('aria-label','Continue with Google');b.style.cssText='height:48px;width:100%;border:1px solid #747775;border-radius:4px;background:white;color:#1f2328;font:500 16px Arial';b.onclick=()=>this.options.callback({credential:'browser-mock-token'});target.replaceChildren(b)}}}};`,
    }),
  );
}
