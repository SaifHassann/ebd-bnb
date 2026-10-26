import { describe, it, expect } from 'vitest';
import { quickReplySchema, substituteQuickReply, NOTIFICATION_TYPES } from '@ebd/shared';
import { emailTemplate, emailTypes } from '../../src/providers/email/template.js';
describe('safe quick reply placeholders', () => {
  it('substitutes repeated supported tokens and rejects unknown or unfinished placeholders', () => {
    const source = 'Hi {guestFirstName}! {listingTitle} on {checkIn}. Thanks {guestFirstName}.';
    expect(quickReplySchema.parse({ name: 'Welcome', body: source }).body).toBe(source);
    expect(
      substituteQuickReply(source, {
        guestFirstName: 'Nour',
        listingTitle: 'Nile View',
        checkIn: '5 Jun 2028',
      }),
    ).toBe('Hi Nour! Nile View on 5 Jun 2028. Thanks Nour.');
    for (const body of ['{email}', '{guestFirstName', 'name}', '{{checkIn}}', 'x'.repeat(2001)])
      expect(quickReplySchema.safeParse({ name: 'Welcome', body }).success).toBe(false);
  });
});
describe('responsive email catalog', () => {
  it('covers every notification type and emits meaningful HTML and text alternatives', () => {
    for (const type of NOTIFICATION_TYPES) expect(emailTypes[type]).toBeDefined();
    for (const type of Object.keys(emailTypes)) {
      const result = emailTemplate({ type, link: 'https://example.test/inbox' });
      expect(result.subject.length).toBeGreaterThan(5);
      expect(result.html).toContain('name="viewport"');
      expect(result.html).toContain('@media(max-width:480px)');
      expect(result.text).toContain(result.subject);
      expect(result.text).toContain('https://example.test/inbox');
      if (
        [
          'security_alert',
          'verify_email',
          'duplicate_signup',
          'password_reset',
          'password_reset_confirmation',
        ].includes(type)
      )
        expect(result.text).toContain('always enabled');
    }
  });
  it('escapes all untrusted content and omits unsafe link schemes', () => {
    const result = emailTemplate({
      type: 'new_message',
      subject: '<img onerror="bad">',
      message: "<script>alert('x')</script>",
      link: 'javascript:alert(1)',
      action: '<b>Open</b>',
    });
    expect(result.html).not.toContain('<script>');
    expect(result.html).not.toContain('javascript:');
    expect(result.html).toContain('&lt;img');
    expect(result.text).toContain("<script>alert('x')</script>");
    expect(
      emailTemplate({ type: 'unknown', link: 'https://example.test', action: '<b>Open</b>' }).html,
    ).toContain('&lt;b&gt;Open&lt;/b&gt;');
  });
});
