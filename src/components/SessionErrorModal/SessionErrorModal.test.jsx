import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import SessionErrorModal from './SessionErrorModal';

describe('SessionErrorModal', () => {
  it('é um alertdialog modal com título e descrição acessíveis', () => {
    render(<SessionErrorModal onLogin={() => {}} onClose={() => {}} />);
    const dialogo = screen.getByRole('alertdialog', { name: 'Sessão não validada' });
    expect(dialogo).toHaveAttribute('aria-modal', 'true');
    expect(dialogo).toHaveAccessibleDescription(/não pôde ser validada/);
  });

  it('"Entrar novamente" chama onLogin', async () => {
    const onLogin = vi.fn();
    const onClose = vi.fn();
    render(<SessionErrorModal onLogin={onLogin} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Entrar novamente' }));
    expect(onLogin).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('"Fechar" chama onClose', async () => {
    const onLogin = vi.fn();
    const onClose = vi.fn();
    render(<SessionErrorModal onLogin={onLogin} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onLogin).not.toHaveBeenCalled();
  });
});
