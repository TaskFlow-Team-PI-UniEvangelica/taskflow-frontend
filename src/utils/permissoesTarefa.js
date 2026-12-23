/**
 * Regras de permissão sobre tarefas usadas pelas telas (Kanban e Editar Tarefas).
 *
 * Servem só para habilitar ou desabilitar ações na interface: quem decide de fato é a API,
 * que repete as mesmas regras e responde 403 quando a ação não é permitida.
 * O usuário é identificado apenas por ID, como no backend (nomes podem se repetir).
 */

export const CARGOS_ACIMA_DE_MEMBRO = ['OWNER', 'SUB_OWNER', 'MANAGER'];

/** Cargo do usuário na organização (a API envia `myRole`; `userRole` mantido por compatibilidade). */
export function cargoNaOrganizacao(org) {
  return org?.myRole || org?.userRole;
}

/** OWNER, SUB_OWNER e MANAGER podem tudo sobre as tarefas da organização. */
export function ehAcimaDeMembro(org) {
  return CARGOS_ACIMA_DE_MEMBRO.includes(cargoNaOrganizacao(org));
}

export function ehCriadorDaTarefa(task, user) {
  return Boolean(
    task &&
    user?.id != null &&
    task.criadorId != null &&
    Number(task.criadorId) === Number(user.id)
  );
}

export function ehResponsavelPelaTarefa(task, user) {
  return Boolean(
    task &&
    user?.id != null &&
    Array.isArray(task.idsResponsaveis) &&
    task.idsResponsaveis.some(id => id != null && Number(id) === Number(user.id))
  );
}

function ehCriadorOuResponsavel(task, user) {
  return ehCriadorDaTarefa(task, user) || ehResponsavelPelaTarefa(task, user);
}

/**
 * Edição: MEMBER edita todas se membersCanEditAllTasks=true, ou só as que criou ou das quais
 * é responsável enquanto membersCanEditOwnOrAssignedTasks não estiver desligado.
 */
export function podeEditarTarefa(task, org, user) {
  return Boolean(
    task &&
    (ehAcimaDeMembro(org) ||
      org?.membersCanEditAllTasks === true ||
      (org?.membersCanEditOwnOrAssignedTasks !== false && ehCriadorOuResponsavel(task, user)))
  );
}

/**
 * Mudança de status: MEMBER move todas se membersCanMoveAllTasks=true, ou só as que criou ou das
 * quais é responsável enquanto membersCanMoveOwnOrAssignedTasks não estiver desligado.
 */
export function podeMoverTarefa(task, org, user) {
  return Boolean(
    task &&
    (ehAcimaDeMembro(org) ||
      org?.membersCanMoveAllTasks === true ||
      (org?.membersCanMoveOwnOrAssignedTasks !== false && ehCriadorOuResponsavel(task, user)))
  );
}

/**
 * Exclusão: MEMBER exclui todas se membersCanDeleteTasks=true, ou só as que criou quando pode
 * criar tarefas e membersCanDeleteOwnTasks=true.
 */
export function podeExcluirTarefa(task, org, user) {
  return Boolean(
    task &&
    (ehAcimaDeMembro(org) ||
      org?.membersCanDeleteTasks === true ||
      (org?.membersCanCreateTasks !== false &&
        org?.membersCanDeleteOwnTasks === true &&
        ehCriadorDaTarefa(task, user)))
  );
}

/** Prazo: exige poder editar a tarefa e, para MEMBER, membersCanChangeDeadlines=true. */
export function podeAlterarPrazo(task, org, user) {
  return Boolean(
    org && podeEditarTarefa(task, org, user) && (ehAcimaDeMembro(org) || org.membersCanChangeDeadlines === true)
  );
}

/** Reabrir tarefa concluída: exige poder mover e, para MEMBER, membersCanReturnTasks=true. */
export function podeRetornarTarefa(task, org, user) {
  const algumaOpcaoDeMoverLigada = Boolean(
    org?.membersCanMoveAllTasks === true || org?.membersCanMoveOwnOrAssignedTasks !== false
  );
  return Boolean(
    org &&
    podeMoverTarefa(task, org, user) &&
    (ehAcimaDeMembro(org) || (algumaOpcaoDeMoverLigada && org.membersCanReturnTasks === true))
  );
}

/**
 * Arrastar o card no Kanban: exige organização selecionada e permissão de mover; tarefa concluída
 * só sai da coluna, para MEMBER, com membersCanReturnTasks=true.
 */
export function podeArrastarNoKanban(task, org, user) {
  if (!task || !org) return false;
  if (ehAcimaDeMembro(org)) return true;
  if (!podeMoverTarefa(task, org, user)) return false;
  if (String(task.status).toLowerCase() === 'concluida') {
    return org.membersCanReturnTasks === true;
  }
  return true;
}
