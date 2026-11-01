import { z } from 'zod';

// Check before field allowlists discard input. Serialized operators are not search terms.
// An explicit stack also bounds work for deeply nested, attacker-controlled JSON.
export const safeInputSchema = z.unknown().superRefine((input, context) => {
  const pending = [input];
  let visited = 0;
  while (pending.length) {
    const value = pending.pop();
    if (++visited > 10000) {
      context.addIssue({ code: 'custom', message: 'Input is too complex' });
      return;
    }
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        if (key.startsWith('$') || key.includes('.$') || key.includes('[$')) {
          context.addIssue({ code: 'custom', message: 'Database operators are not accepted' });
          return;
        }
        pending.push(child);
      }
    } else if (typeof value === 'string' && ['{', '['].includes(value.trimStart()[0])) {
      try {
        pending.push(JSON.parse(value));
      } catch {
        // Ordinary prose, including braces, remains text.
      }
    }
  }
});
