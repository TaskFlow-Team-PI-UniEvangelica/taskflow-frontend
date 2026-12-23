import { describe, expect, it } from 'vitest';
import {
  ehAcimaDeMembro,
  ehCriadorDaTarefa,
  ehResponsavelPelaTarefa,
  podeAlterarPrazo,
  podeArrastarNoKanban,
  podeEditarTarefa,
  podeExcluirTarefa,
  podeMoverTarefa,
  podeRetornarTarefa,
} from './permissoesTarefa';

const ana = { id: 1, nome: 'Ana' };
const outraAna = { id: 2, nome: 'Ana' }; // mesmo nome, outra pessoa
const tarefaDaAna = { id: 10, criadorId: 1, idsResponsaveis: [], status: 'pendente' };
const tarefaComAnaResponsavel = { id: 11, criadorId: 3, idsResponsaveis: [4, 1], status: 'pendente' };
const tarefaDeOutro = { id: 12, criadorId: 3, idsResponsaveis: [4], status: 'pendente' };

// Organização com todas as opções de membro desligadas, exceto as que o teste ligar
const org = (cargo, opcoes = {}) => ({
  id: 1,
  myRole: cargo,
  membersCanCreateTasks: false,
  membersCanEditAllTasks: false,
  membersCanEditOwnOrAssignedTasks: false,
  membersCanMoveAllTasks: false,
  membersCanMoveOwnOrAssignedTasks: false,
  membersCanDeleteTasks: false,
  membersCanDeleteOwnTasks: false,
  membersCanChangeDeadlines: false,
  membersCanReturnTasks: false,
  ...opcoes,
});

describe('cargo e vínculo com a tarefa', () => {
  it.each(['OWNER', 'SUB_OWNER', 'MANAGER'])('%s está acima de membro', (cargo) => {
    expect(ehAcimaDeMembro(org(cargo))).toBe(true);
  });

  it('MEMBER, cargo ausente e organização nula não estão acima de membro', () => {
    expect(ehAcimaDeMembro(org('MEMBER'))).toBe(false);
    expect(ehAcimaDeMembro({})).toBe(false);
    expect(ehAcimaDeMembro(null)).toBe(false);
  });

  it('aceita userRole quando myRole não vem (compatibilidade)', () => {
    expect(ehAcimaDeMembro({ userRole: 'MANAGER' })).toBe(true);
  });

  it('identifica criador e responsável só pelo ID', () => {
    expect(ehCriadorDaTarefa(tarefaDaAna, ana)).toBe(true);
    expect(ehCriadorDaTarefa(tarefaDaAna, outraAna)).toBe(false);
    expect(ehResponsavelPelaTarefa(tarefaComAnaResponsavel, ana)).toBe(true);
    expect(ehResponsavelPelaTarefa(tarefaComAnaResponsavel, outraAna)).toBe(false);
  });

  it('trata ID em texto e em número como o mesmo usuário', () => {
    expect(ehCriadorDaTarefa({ criadorId: '1' }, ana)).toBe(true);
    expect(ehResponsavelPelaTarefa({ idsResponsaveis: ['1'] }, { id: 1 })).toBe(true);
  });

  it('sem usuário, sem criador ou sem lista de responsáveis não há vínculo', () => {
    expect(ehCriadorDaTarefa(tarefaDaAna, null)).toBe(false);
    expect(ehCriadorDaTarefa({ criadorId: null }, ana)).toBe(false);
    expect(ehResponsavelPelaTarefa({ idsResponsaveis: null }, ana)).toBe(false);
    expect(ehResponsavelPelaTarefa({ idsResponsaveis: [null] }, { id: 0 })).toBe(false);
  });
});

describe('editar e mover (mesma estrutura de regra)', () => {
  const casos = [
    ['editar', podeEditarTarefa, 'membersCanEditAllTasks', 'membersCanEditOwnOrAssignedTasks'],
    ['mover', podeMoverTarefa, 'membersCanMoveAllTasks', 'membersCanMoveOwnOrAssignedTasks'],
  ];

  describe.each(casos)('%s', (_acao, pode, opcaoTodas, opcaoProprias) => {
    it('cargos acima de membro podem em qualquer tarefa, mesmo com tudo desligado', () => {
      expect(pode(tarefaDeOutro, org('MANAGER'), ana)).toBe(true);
    });

    it('membro pode em qualquer tarefa quando a opção "todas" está ligada', () => {
      expect(pode(tarefaDeOutro, org('MEMBER', { [opcaoTodas]: true }), ana)).toBe(true);
    });

    it('membro pode nas que criou ou é responsável quando a opção "próprias" está ligada', () => {
      const o = org('MEMBER', { [opcaoProprias]: true });
      expect(pode(tarefaDaAna, o, ana)).toBe(true);
      expect(pode(tarefaComAnaResponsavel, o, ana)).toBe(true);
      expect(pode(tarefaDeOutro, o, ana)).toBe(false);
    });

    it('a opção "próprias" vale como ligada quando não vem da API (só false desliga)', () => {
      const o = org('MEMBER', { [opcaoProprias]: undefined });
      expect(pode(tarefaDaAna, o, ana)).toBe(true);
    });

    it('membro com mesmo nome mas outro ID não pode', () => {
      expect(pode(tarefaDaAna, org('MEMBER', { [opcaoProprias]: true }), outraAna)).toBe(false);
    });

    it('membro não pode quando as duas opções estão desligadas', () => {
      expect(pode(tarefaDaAna, org('MEMBER'), ana)).toBe(false);
    });

    it('sem tarefa selecionada ninguém pode', () => {
      expect(pode(null, org('OWNER'), ana)).toBe(false);
    });
  });
});

describe('excluir', () => {
  it('cargos acima de membro excluem qualquer tarefa', () => {
    expect(podeExcluirTarefa(tarefaDeOutro, org('SUB_OWNER'), ana)).toBe(true);
  });

  it('membro exclui qualquer tarefa com membersCanDeleteTasks', () => {
    expect(podeExcluirTarefa(tarefaDeOutro, org('MEMBER', { membersCanDeleteTasks: true }), ana)).toBe(true);
  });

  it('membro exclui só a própria quando pode criar e membersCanDeleteOwnTasks está ligada', () => {
    const o = org('MEMBER', { membersCanCreateTasks: true, membersCanDeleteOwnTasks: true });
    expect(podeExcluirTarefa(tarefaDaAna, o, ana)).toBe(true);
    // ser responsável não basta para excluir
    expect(podeExcluirTarefa(tarefaComAnaResponsavel, o, ana)).toBe(false);
    expect(podeExcluirTarefa(tarefaDeOutro, o, ana)).toBe(false);
  });

  it('membro não exclui a própria se não pode criar tarefas', () => {
    const o = org('MEMBER', { membersCanCreateTasks: false, membersCanDeleteOwnTasks: true });
    expect(podeExcluirTarefa(tarefaDaAna, o, ana)).toBe(false);
  });
});

describe('alterar prazo', () => {
  it('cargo acima de membro altera o prazo', () => {
    expect(podeAlterarPrazo(tarefaDeOutro, org('OWNER'), ana)).toBe(true);
  });

  it('membro precisa poder editar e de membersCanChangeDeadlines', () => {
    const podeEditar = { membersCanEditOwnOrAssignedTasks: true };
    expect(podeAlterarPrazo(tarefaDaAna, org('MEMBER', { ...podeEditar, membersCanChangeDeadlines: true }), ana)).toBe(true);
    expect(podeAlterarPrazo(tarefaDaAna, org('MEMBER', podeEditar), ana)).toBe(false);
    expect(podeAlterarPrazo(tarefaDeOutro, org('MEMBER', { ...podeEditar, membersCanChangeDeadlines: true }), ana)).toBe(false);
  });

  it('sem organização selecionada não altera', () => {
    expect(podeAlterarPrazo(tarefaDaAna, null, ana)).toBe(false);
  });
});

describe('reabrir tarefa concluída (Editar Tarefas)', () => {
  const concluida = { ...tarefaDaAna, status: 'concluida' };

  it('cargo acima de membro reabre', () => {
    expect(podeRetornarTarefa(concluida, org('MANAGER'), ana)).toBe(true);
  });

  it('membro reabre se pode mover e membersCanReturnTasks está ligada', () => {
    const o = org('MEMBER', { membersCanMoveOwnOrAssignedTasks: true, membersCanReturnTasks: true });
    expect(podeRetornarTarefa(concluida, o, ana)).toBe(true);
  });

  it('membro não reabre sem membersCanReturnTasks', () => {
    expect(podeRetornarTarefa(concluida, org('MEMBER', { membersCanMoveOwnOrAssignedTasks: true }), ana)).toBe(false);
  });

  it('membro não reabre se não pode mover a tarefa', () => {
    const o = org('MEMBER', { membersCanMoveOwnOrAssignedTasks: true, membersCanReturnTasks: true });
    expect(podeRetornarTarefa({ ...tarefaDeOutro, status: 'concluida' }, o, ana)).toBe(false);
  });
});

describe('arrastar card no Kanban', () => {
  it('sem organização ou sem tarefa não arrasta', () => {
    expect(podeArrastarNoKanban(tarefaDaAna, null, ana)).toBe(false);
    expect(podeArrastarNoKanban(null, org('OWNER'), ana)).toBe(false);
  });

  it('cargo acima de membro arrasta qualquer card, inclusive concluído', () => {
    expect(podeArrastarNoKanban({ ...tarefaDeOutro, status: 'concluida' }, org('OWNER'), ana)).toBe(true);
  });

  it('membro arrasta a própria tarefa com a opção "próprias"', () => {
    expect(podeArrastarNoKanban(tarefaDaAna, org('MEMBER', { membersCanMoveOwnOrAssignedTasks: true }), ana)).toBe(true);
  });

  it('membro não arrasta tarefa de outro sem membersCanMoveAllTasks', () => {
    expect(podeArrastarNoKanban(tarefaDeOutro, org('MEMBER', { membersCanMoveOwnOrAssignedTasks: true }), ana)).toBe(false);
  });

  it('tarefa concluída só sai da coluna, para membro, com membersCanReturnTasks', () => {
    const concluida = { ...tarefaDaAna, status: 'CONCLUIDA' };
    const mover = { membersCanMoveOwnOrAssignedTasks: true };
    expect(podeArrastarNoKanban(concluida, org('MEMBER', mover), ana)).toBe(false);
    expect(podeArrastarNoKanban(concluida, org('MEMBER', { ...mover, membersCanReturnTasks: true }), ana)).toBe(true);
  });
});
