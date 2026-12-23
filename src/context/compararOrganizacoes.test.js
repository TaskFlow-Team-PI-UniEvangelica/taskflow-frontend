import { describe, expect, it } from 'vitest';
import { isSameOrg, isSameOrgList } from './compararOrganizacoes';

const base = {
  id: 1,
  nome: 'Empresa A',
  myRole: 'OWNER',
  membersCanCreateTasks: true,
  membersCanDeleteTasks: false,
  membersCanDeleteOwnTasks: true,
  membersCanEditAllTasks: false,
  membersCanEditOwnOrAssignedTasks: true,
  membersCanMoveAllTasks: false,
  membersCanMoveOwnOrAssignedTasks: true,
  membersCanChangeDeadlines: false,
  membersCanReturnTasks: false,
  deletedTasksRetentionDays: 30,
};

describe('isSameOrg', () => {
  it('considera iguais objetos diferentes com os mesmos dados', () => {
    expect(isSameOrg(base, { ...base })).toBe(true);
  });

  it.each([
    ['id', 2],
    ['nome', 'Empresa B'],
    ['myRole', 'MEMBER'],
    ['membersCanCreateTasks', false],
    ['membersCanDeleteTasks', true],
    ['membersCanDeleteOwnTasks', false],
    ['membersCanEditAllTasks', true],
    ['membersCanEditOwnOrAssignedTasks', false],
    ['membersCanMoveAllTasks', true],
    ['membersCanMoveOwnOrAssignedTasks', false],
    ['membersCanChangeDeadlines', true],
    ['membersCanReturnTasks', true],
    ['deletedTasksRetentionDays', 7],
  ])('detecta mudança em %s', (campo, valor) => {
    expect(isSameOrg(base, { ...base, [campo]: valor })).toBe(false);
  });

  it('trata permissão ausente como false', () => {
    expect(isSameOrg({ ...base, membersCanReturnTasks: undefined }, base)).toBe(true);
  });

  it('trata prazo de retenção ausente como null', () => {
    const semRetencao = { ...base, deletedTasksRetentionDays: undefined };
    expect(isSameOrg(semRetencao, { ...base, deletedTasksRetentionDays: null })).toBe(true);
  });

  it('lida com valores nulos', () => {
    expect(isSameOrg(null, null)).toBe(true);
    expect(isSameOrg(base, null)).toBe(false);
    expect(isSameOrg(undefined, base)).toBe(false);
  });
});

describe('isSameOrgList', () => {
  it('listas com as mesmas organizações na mesma ordem são iguais', () => {
    expect(isSameOrgList([base, { ...base, id: 2 }], [{ ...base }, { ...base, id: 2 }])).toBe(true);
  });

  it('tamanho, ordem ou conteúdo diferentes tornam as listas diferentes', () => {
    const b = { ...base, id: 2 };
    expect(isSameOrgList([base], [base, b])).toBe(false);
    expect(isSameOrgList([base, b], [b, base])).toBe(false);
    expect(isSameOrgList([base], [{ ...base, nome: 'Outra' }])).toBe(false);
  });

  it('valor que não é lista nunca é igual', () => {
    expect(isSameOrgList(null, [])).toBe(false);
    expect(isSameOrgList([], undefined)).toBe(false);
  });
});
