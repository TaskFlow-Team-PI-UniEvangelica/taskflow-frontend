import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ErrorBoundary from './ErrorBoundary';

let deveQuebrar = true;
function Conteudo() {
  if (deveQuebrar) throw new Error('falha de renderização simulada');
  return <p>Conteúdo carregado</p>;
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    deveQuebrar = true;
    // o React e o próprio componente registram o erro no console; aqui isso é esperado
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('renderiza os filhos quando não há erro', () => {
    deveQuebrar = false;
    render(<ErrorBoundary><Conteudo /></ErrorBoundary>);
    expect(screen.getByText('Conteúdo carregado')).toBeInTheDocument();
  });

  it('troca a tela branca por um aviso quando um filho quebra', () => {
    render(<ErrorBoundary><Conteudo /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('Algo deu errado');
    expect(screen.queryByText('Conteúdo carregado')).not.toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith(
      'Erro de renderização capturado pelo ErrorBoundary:',
      expect.any(Error),
      expect.anything(),
    );
  });

  it('"Tentar novamente" renderiza os filhos de novo', async () => {
    render(<ErrorBoundary><Conteudo /></ErrorBoundary>);
    deveQuebrar = false;
    await userEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(screen.getByText('Conteúdo carregado')).toBeInTheDocument();
  });

  it('descarta o erro quando a resetKey muda (troca de rota)', () => {
    const { rerender } = render(<ErrorBoundary resetKey="/kanban"><Conteudo /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    deveQuebrar = false;
    rerender(<ErrorBoundary resetKey="/dashboard"><Conteudo /></ErrorBoundary>);
    expect(screen.getByText('Conteúdo carregado')).toBeInTheDocument();
  });

  it('"Voltar ao início" leva para a página inicial', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    render(<ErrorBoundary><Conteudo /></ErrorBoundary>);
    await userEvent.click(screen.getByRole('button', { name: 'Voltar ao início' }));
    expect(assign).toHaveBeenCalledWith('/');
  });
});
