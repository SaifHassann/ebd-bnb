import { describe, it, expect } from 'vitest';
import {
  securityRoutes,
  validBodies,
  protectedFields,
  privilegedInputs,
} from '../securityCases.js';
import { emailTemplate, emailTypes, escapeHtml } from '../../src/providers/email/template.js';
const writes = securityRoutes.filter((route) =>
  ['post', 'put', 'patch', 'delete'].includes(route.method),
);

describe('security regression: every write contract prevents mass assignment', () => {
  it('accounts for every write route, including both binary uploads', () => {
    expect(writes.length).toBeGreaterThan(70);
    for (const route of writes)
      expect(Boolean(route.body) || route.upload === true, route.path).toBe(true);
  });
  for (const route of writes.filter((r) => r.body)) {
    it(`${route.method.toUpperCase()} ${route.path}: valid input plus all protected fields`, () => {
      const example = validBodies.get(route.body);
      expect(example, 'Add a valid baseline when introducing a new write schema').toBeDefined();
      const baseline = route.body.safeParse(example.body);
      expect(baseline.success, JSON.stringify(baseline.error?.issues)).toBe(true);
      for (const [key, value] of Object.entries(protectedFields)) {
        if (privilegedInputs.has(`${route.method} ${route.path} ${key}`)) {
          expect(route.role).toBe('admin');
          continue;
        }
        const result = route.body.safeParse({ ...example.body, [key]: value });
        if (result.success) expect(result.data).toEqual(baseline.data);
        else expect(result.error.issues.length).toBeGreaterThan(0);
      }
    });
  }
});

describe('security regression: every email template escapes stored XSS', () => {
  for (const type of Object.keys(emailTypes))
    for (const payload of ['<script>window.__xss=1</script>', '<img src=x onerror=window.__xss=1>'])
      it(`${type}: ${payload.startsWith('<script>') ? 'script' : 'image handler'}`, () => {
        const email = emailTemplate({
          type,
          subject: payload,
          message: payload,
          action: payload,
          link: 'https://example.test/?q=" onmouseover="alert(1)',
        });
        expect(email.text).toContain(payload);
        expect(email.subject).toBe(payload);
        expect(email.html).not.toContain(payload);
        expect(email.html.split(escapeHtml(payload))).toHaveLength(5);
        expect(email.html).toContain('q=&quot; onmouseover=&quot;alert(1)');
        expect(emailTemplate({ type, link: 'javascript:alert(1)' }).html).not.toContain('href=');
      });
});
