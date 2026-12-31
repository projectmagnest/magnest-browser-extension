import { render, screen } from '@testing-library/react';
import { Logo } from './Logo';
import { MAGNEST_MARK_PATH, MAGNEST_MARK_VIEWBOX } from './magnest-mark';

// The PRD's logo (magnest-prd design/ui-kit.md#logo): white mark on its own, 28px on pages, 24px in the popup.
describe('UI kit, Logo: the Magnest mark and name', () => {
  it('draws the PRD mark in white, on its own, at 28px next to the name', () => {
    const { container } = render(<Logo name="Magnest" />);

    const mark = container.querySelector('svg');
    expect(mark).toHaveAttribute('width', '28');
    expect(mark).toHaveAttribute('height', '28');
    expect(mark).toHaveAttribute('viewBox', MAGNEST_MARK_VIEWBOX);
    const paths = mark?.querySelectorAll('path') ?? [];
    expect(paths).toHaveLength(1);
    expect(paths[0]).toHaveAttribute('d', MAGNEST_MARK_PATH);
    expect(paths[0]).toHaveAttribute('fill', '#FFFFFF');
    expect(mark?.querySelector('rect, circle')).toBeNull();
  });

  it('draws the mark at 24px in the small size', () => {
    const { container } = render(<Logo name="Magnest" size="small" />);

    expect(container.querySelector('svg')).toHaveAttribute('width', '24');
    expect(container.querySelector('svg')).toHaveAttribute('height', '24');
  });

  it('lets screen readers read the name once: the mark is decorative', () => {
    const { container } = render(<Logo name="Magnest" />);

    const mark = container.querySelector('svg');
    expect(mark).toHaveAttribute('aria-hidden', 'true');
    expect(mark).not.toHaveAttribute('role');
    expect(mark).not.toHaveAttribute('aria-label');
    expect(mark?.querySelector('title')).toBeNull();
    expect(screen.getAllByText('Magnest')).toHaveLength(1);
    expect(container).toHaveTextContent(/^Magnest$/);
  });
});
