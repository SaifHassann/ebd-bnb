import { it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PageContainer, PageHeader, Section, Inline, FormRow } from './Layout.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
import { uiSpacingViolations } from '../../../../scripts/ui-spacing.js';
it('keeps one page heading and tab title while an error or empty state is displayed', () => {
  const { container } = render(
    <PageContainer>
      <PageHeader title="Your trips" subtitle="Arrival details" actions={<Button>Action</Button>} />
      <Section>
        <ErrorState message="Offline" />
        <EmptyState title="No trips" message="Find your next stay." />
      </Section>
      <Inline>
        <Button variant="danger" size="sm">
          Delete
        </Button>
      </Inline>
      <FormRow>
        <Input label="Name" />
      </FormRow>
    </PageContainer>,
  );
  expect(container.querySelectorAll('[data-page-container]')).toHaveLength(1);
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(document.title).toBe("Your trips | ebd bn'b");
  expect(screen.getByText('Find your next stay.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('button-danger', 'button-sm');
});
it('rejects arbitrary spacing in utilities, CSS and React styles', () => {
  for (const source of [
    'md:p-[13px]',
    'gap-[16px]',
    'space-y-1.5',
    '.card { padding: 13px 16px; }',
    '.row { gap: 1.1rem; }',
    '<div style={{ marginTop: 13 }} />',
  ])
    expect(uiSpacingViolations(source).length, source).toBeGreaterThan(0);
  expect(
    uiSpacingViolations(
      'px-4 md:px-6 gap-4 .card { padding: 24px; margin: 0 auto; gap: 1rem; border-width: 1px; }',
    ),
  ).toEqual([]);
});
