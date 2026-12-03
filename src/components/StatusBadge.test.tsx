import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from './StatusBadge';
import { Money } from './Money';
import { MarkdownView } from './MarkdownView';

describe('components/StatusBadge, Money, MarkdownView', () => {
  it('renders exact Section 9.2 semantic badge color triads', () => {
    const { rerender } = render(<StatusBadge label="Pagado" tone="success" />);
    const badge = screen.getByText('Pagado');
    expect(badge).toHaveStyle({
      color: 'rgb(21, 128, 61)',
      backgroundColor: 'rgb(220, 252, 231)',
      borderColor: 'rgb(187, 247, 208)',
    });

    rerender(<StatusBadge label="Pago parcial" tone="warning" />);
    expect(screen.getByText('Pago parcial')).toHaveStyle({
      color: 'rgb(180, 83, 9)',
      backgroundColor: 'rgb(254, 243, 199)',
    });

    rerender(<StatusBadge label="Revocada" tone="danger" />);
    expect(screen.getByText('Revocada')).toHaveStyle({
      color: 'rgb(185, 28, 28)',
      backgroundColor: 'rgb(254, 226, 226)',
    });
  });

  it('renders formatted euro amounts with tabular-nums and optional monospace class', () => {
    render(
      <div>
        <Money cents={49900} />
        <Money cents={50316} mono />
      </div>,
    );
    expect(screen.getByText('499,00 €')).toHaveClass('tabular-nums');
    expect(screen.getByText('503,16 €')).toHaveClass('font-mono-code');
  });

  it('renders Markdown headings, lists, and code blocks safely without executing HTML', () => {
    const md = [
      '# Arquitectura limpia',
      '',
      'Texto con **énfasis** y `int64` seguro.',
      '',
      '- Punto uno',
      '- Punto dos',
      '',
      '```go',
      'type Money int64',
      '```',
      '',
      '<script>window.__xss = true</script>',
    ].join('\n');

    const { container } = render(<MarkdownView content={md} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Arquitectura limpia' })).toBeInTheDocument();
    expect(screen.getByText('énfasis')).toBeInTheDocument();
    expect(screen.getByText('type Money int64')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
  });
});
