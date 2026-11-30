import { it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Wordmark } from './Wordmark.jsx';

it('shows the registered project name in the homepage marker and preserves the brand label', () => {
  const { container } = render(<Wordmark id="project-name" />);

  expect(container.querySelectorAll('#project-name')).toHaveLength(1);
  expect(container.querySelector('#project-name')).toHaveTextContent('ebdnb');
  expect(container.querySelector('.wordmark')).toHaveAttribute('aria-label', "ebd bn'b");
  expect(container.querySelector('.wordmark-dot')).toHaveAttribute('aria-hidden', 'true');
});
