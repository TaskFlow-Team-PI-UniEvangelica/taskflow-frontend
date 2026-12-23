import { useAuth } from 'react-oidc-context';
import React, { useState, useEffect, useContext } from 'react';
import { OrganizationContext } from '../../context/OrganizationContextObject';
import { lerMensagemDeErro } from '../../utils/lerMensagemDeErro';
import styles from './Tasks.module.css';
import { FaCheckCircle, FaCalendarAlt, FaUsers } from 'react-icons/fa'; 

export default function Tasks() {
  const auth = useAuth();
  const { currentOrg } = useContext(OrganizationContext);
  const [teamMembers, setTeamMembers] = useState([]); 
  const [showSuccess, setShowSuccess] = useState(false);
  const [erro, setErro] = useState(null); 
  const [isLoading, setIsLoading] = useState(false); 
  
  const [taskData, setTaskData] = useState({
    titulo: '', descricao: '', prioridade: '', prazo: '', idsResponsaveis: [] 
  });

  const userRole = currentOrg?.myRole || currentOrg?.userRole;
  const isAboveMember = ['OWNER', 'SUB_OWNER', 'MANAGER'].includes(userRole);
  const canCreateTasks = Boolean(
    currentOrg && (isAboveMember || currentOrg.membersCanCreateTasks !== false)
  );
  const canChangeDeadline = Boolean(
    currentOrg && (isAboveMember || currentOrg.membersCanChangeDeadlines === true)
  );

  // Recarrega membros apenas quando o ID da organização ativa muda (evita flicker no hot reload)
  useEffect(() => {
    if (currentOrg?.id) fetchUsers(); 
  }, [currentOrg?.id]);

  const fetchUsers = async () => {
    try {
      const token = auth?.user?.access_token;
      const response = await fetch(`${import.meta.env.VITE_API_URL}/organization/${currentOrg.id}/members`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) setTeamMembers(await response.json());
    } catch (_error) {
      console.error("Erro", _error);
    }
  };

  const handleCheckboxChange = (userId) => {
    const isSelected = taskData.idsResponsaveis.includes(userId);
    setTaskData(prev => ({
      ...prev,
      idsResponsaveis: isSelected 
        ? prev.idsResponsaveis.filter(id => id !== userId) 
        : [...prev.idsResponsaveis, userId] 
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setErro(null);
    if (!currentOrg) return setErro("Selecione uma organização primeiro.");
    if (!canCreateTasks) return setErro("A criação de tarefas por membros está desabilitada nesta organização.");
    setIsLoading(true);

    try {
      const token = auth?.user?.access_token;
      const response = await fetch(`${import.meta.env.VITE_API_URL}/task`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ ...taskData, organizationId: currentOrg.id }) 
      });

      if (response.ok) {
        setShowSuccess(true);
        setTaskData({ titulo: '', descricao: '', prioridade: '', prazo: '', idsResponsaveis: [] });
        setTimeout(() => setShowSuccess(false), 2500);
      } else {
        setErro(await lerMensagemDeErro(response, 'Erro ao registrar a tarefa no sistema.'));
      }
    } catch (_error) {
      setErro('Falha na comunicação com o servidor.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      {showSuccess && (
        <div className={styles.toastContainer}>
          <div className={styles.successToast}>
            <FaCheckCircle className={styles.successIcon} />
            <div className={styles.toastText}>
              <strong>Sucesso!</strong>
              <span>Tarefa criada com sucesso.</span>
            </div>
          </div>
        </div>
      )}

      {erro && (
        <div style={{ backgroundColor: '#ff4d4f', color: 'white', padding: '10px', borderRadius: '5px', marginBottom: '15px', textAlign: 'center' }}>
          {erro}
        </div>
      )}

      <div className={styles.mainCard}>
        <header className={styles.header}>
          <h1 className={styles.title}>Nova Tarefa</h1>
          <p className={styles.subtitle}>Configure os parâmetros técnicos da atividade.</p>
        </header>

        {currentOrg && !canCreateTasks && (
          <div style={{ backgroundColor: 'rgba(245, 158, 11, 0.15)', color: 'var(--warning-text)', padding: '12px', borderRadius: '8px', marginBottom: '20px', fontWeight: 500 }}>
            O Dono da organização desabilitou a criação de novas tarefas para o cargo de Membro.
          </div>
        )}
        
        <form className={styles.form} onSubmit={handleCreate}>
          <div className={styles.layoutGrid}>
            <div className={styles.primarySection}>
              <div className={styles.field}>
                <label htmlFor="tarefa-titulo">TÍTULO DO ITEM</label>
                <input 
                  id="tarefa-titulo"
                  type="text" placeholder="Defina o objetivo principal..." required 
                  disabled={!canCreateTasks}
                  value={taskData.titulo} 
                  onChange={(e) => setTaskData({...taskData, titulo: e.target.value})}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="tarefa-descricao">DOCUMENTAÇÃO / DESCRIÇÃO</label>
                <textarea 
                  id="tarefa-descricao"
                  placeholder="Detalhes técnicos e requisitos..." rows="4"
                  disabled={!canCreateTasks}
                  value={taskData.descricao}
                  onChange={(e) => setTaskData({...taskData, descricao: e.target.value})}
                ></textarea>
              </div>

              <div className={styles.field}>
                <label><FaUsers /> ATRIBUIR RESPONSÁVEIS</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '5px', padding: '10px', background: 'var(--bg-app)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  {teamMembers.length === 0 ? (
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Nenhum membro encontrado.</span>
                  ) : (
                    teamMembers.map(user => (
                      <label key={user.id} style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', background: 'var(--bg-card)', padding: '5px 10px', borderRadius: '15px', border: '1px solid var(--border-color)', fontSize: '0.9rem' }}>
                        <input 
                          type="checkbox" className="customCheckbox" 
                          disabled={!canCreateTasks}
                          checked={taskData.idsResponsaveis.includes(user.id)}
                          onChange={() => handleCheckboxChange(user.id)}
                        />
                        {user.nome.trim().split(/\s+/).length > 1 ? `${user.nome.trim().split(/\s+/)[0]} ${user.nome.trim().split(/\s+/)[1][0]}.` : user.nome.trim().split(/\s+/)[0]} </label>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className={styles.sidebarSection}>
              <div className={styles.field}>
                <label htmlFor="tarefa-prioridade">PRIORIDADE</label>
                <select id="tarefa-prioridade" value={taskData.prioridade} required disabled={!canCreateTasks} onChange={(e) => setTaskData({...taskData, prioridade: e.target.value})}>
                  <option value="" disabled>Nível de urgência</option>
                  <option value="alta">ALTA</option>
                  <option value="media">MÉDIA</option>
                  <option value="baixa">BAIXA</option>
                </select>
              </div>

              <div className={styles.field}>
                <label htmlFor="tarefa-prazo"><FaCalendarAlt /> PRAZO DE ENTREGA</label>
                <input 
                  id="tarefa-prazo"
                  type="date"
                  disabled={!canCreateTasks || !canChangeDeadline}
                  value={taskData.prazo}
                  onChange={(e) => setTaskData({...taskData, prazo: e.target.value})} 
                />
              </div>
            </div>
          </div>

          <footer className={styles.footer} style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className={styles.primaryBtn} disabled={isLoading || !canCreateTasks}>
              {isLoading ? 'Salvando...' : 'Salvar Tarefa'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}