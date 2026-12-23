import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';

/** Critérios avaliados: WCAG 2.0 e 2.1, níveis A e AA. */
export const CRITERIOS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/** Gravidades que reprovam a jornada (meta do RNF de usabilidade). */
export const GRAVIDADES_BLOQUEANTES = ['critical', 'serious'];

const ORDEM = ['critical', 'serious', 'moderate', 'minor'];
const NOMES = { critical: 'Crítica', serious: 'Séria', moderate: 'Moderada', minor: 'Leve' };
export const PASTA_RELATORIO = process.env.E2E_A11Y_DIR || 'relatorio-acessibilidade';

/** Audita a página atual com o axe-core, anexa o resultado bruto ao teste e devolve um resumo. */
export async function auditar(page, testInfo, tela) {
  // Mede o estado final: espera terminar animações e transições de entrada (cores no meio da animação variam)
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'), null, { timeout: 10_000 });
  const resultado = await new AxeBuilder({ page }).withTags(CRITERIOS).analyze();
  await testInfo.attach(`axe - ${tela}.json`, {
    body: JSON.stringify(resultado.violations, null, 2),
    contentType: 'application/json',
  });
  const endereco = new URL(page.url());
  return {
    tela,
    endereco: `${endereco.origin}${endereco.pathname}`,
    versaoAxe: resultado.testEngine.version,
    regrasAprovadas: resultado.passes.length,
    regrasParaRevisaoManual: resultado.incomplete.length,
    violacoes: resultado.violations
      .map((v) => ({
        regra: v.id,
        gravidade: v.impact,
        descricao: v.help,
        referencia: v.helpUrl,
        criterios: v.tags.filter((t) => /^wcag\d{3,}$/.test(t)),
        ocorrencias: v.nodes.length,
        exemplos: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
        elementos: v.nodes.map((n) => ({ alvo: n.target.join(' '), html: n.html.slice(0, 160) })),
      }))
      .sort((a, b) => ORDEM.indexOf(a.gravidade) - ORDEM.indexOf(b.gravidade)),
  };
}

/** Violações que reprovam a tela. */
export function bloqueantes(auditoria) {
  return auditoria.violacoes.filter((v) => GRAVIDADES_BLOQUEANTES.includes(v.gravidade));
}

/** Grava resultado.json e resumo.md (também usado no resumo do GitHub Actions). */
export function gravarRelatorio(auditorias) {
  fs.mkdirSync(PASTA_RELATORIO, { recursive: true });
  const contar = (a, g) => a.violacoes.filter((v) => v.gravidade === g).length;
  const dados = {
    data: new Date().toISOString(),
    commit: process.env.GITHUB_SHA || process.env.COMMIT || 'local',
    criterios: CRITERIOS,
    versaoAxe: auditorias[0]?.versaoAxe,
    telas: auditorias,
  };
  fs.writeFileSync(path.join(PASTA_RELATORIO, 'resultado.json'), JSON.stringify(dados, null, 2));

  const linhas = [
    '## Acessibilidade (axe-core)',
    '',
    `Critérios WCAG 2.1 níveis A e AA (\`${CRITERIOS.join(', ')}\`), axe-core ${dados.versaoAxe}, commit \`${dados.commit}\`, ${dados.data}.`,
    'Meta: nenhuma violação crítica ou séria. A contagem é de regras violadas; "ocorrências" é o número de elementos afetados.',
    '',
    '| Tela | Crítica | Séria | Moderada | Leve | Regras aprovadas | Para revisão manual |',
    '|---|---|---|---|---|---|---|',
    ...auditorias.map((a) => `| ${a.tela} | ${ORDEM.map((g) => contar(a, g)).join(' | ')} | ${a.regrasAprovadas} | ${a.regrasParaRevisaoManual} |`),
    '',
  ];
  const comViolacao = auditorias.filter((a) => a.violacoes.length);
  if (comViolacao.length) {
    linhas.push('### Violações encontradas', '');
    for (const a of comViolacao) {
      linhas.push(`**${a.tela}** (\`${a.endereco}\`)`, '');
      for (const v of a.violacoes) {
        linhas.push(`- ${NOMES[v.gravidade] ?? v.gravidade}: \`${v.regra}\`, ${v.descricao} (${v.criterios.join(', ') || 'boa prática'}; ${v.ocorrencias} ocorrência(s); ex.: \`${v.exemplos[0]}\`)`);
      }
      linhas.push('');
    }
  } else {
    linhas.push('Nenhuma violação encontrada nas telas auditadas.', '');
  }
  fs.writeFileSync(path.join(PASTA_RELATORIO, 'resumo.md'), linhas.join('\n'));
}
