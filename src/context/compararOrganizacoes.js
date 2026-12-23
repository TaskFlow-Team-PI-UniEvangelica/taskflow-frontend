/**
 * Comparação de organizações usada pelo OrganizationProvider na sincronização silenciosa:
 * só atualiza o estado (e re-renderiza as telas) quando algum campo exibido ou alguma
 * permissão da organização mudou de fato.
 */
export function isSameOrg(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.nome === b.nome &&
    a.myRole === b.myRole &&
    Boolean(a.membersCanCreateTasks) === Boolean(b.membersCanCreateTasks) &&
    Boolean(a.membersCanDeleteTasks) === Boolean(b.membersCanDeleteTasks) &&
    Boolean(a.membersCanDeleteOwnTasks) === Boolean(b.membersCanDeleteOwnTasks) &&
    Boolean(a.membersCanEditAllTasks) === Boolean(b.membersCanEditAllTasks) &&
    Boolean(a.membersCanEditOwnOrAssignedTasks) === Boolean(b.membersCanEditOwnOrAssignedTasks) &&
    Boolean(a.membersCanMoveAllTasks) === Boolean(b.membersCanMoveAllTasks) &&
    Boolean(a.membersCanMoveOwnOrAssignedTasks) === Boolean(b.membersCanMoveOwnOrAssignedTasks) &&
    Boolean(a.membersCanChangeDeadlines) === Boolean(b.membersCanChangeDeadlines) &&
    Boolean(a.membersCanReturnTasks) === Boolean(b.membersCanReturnTasks) &&
    (a.deletedTasksRetentionDays ?? null) === (b.deletedTasksRetentionDays ?? null)
  );
}

export function isSameOrgList(listA, listB) {
  if (listA === listB) return true;
  if (!Array.isArray(listA) || !Array.isArray(listB)) return false;
  if (listA.length !== listB.length) return false;
  for (let i = 0; i < listA.length; i++) {
    if (!isSameOrg(listA[i], listB[i])) return false;
  }
  return true;
}
