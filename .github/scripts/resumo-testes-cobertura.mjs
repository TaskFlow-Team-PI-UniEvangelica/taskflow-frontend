// Resumo dos testes (relatório JSON do Vitest) e da cobertura (json-summary do v8) em Markdown.
// Uso: node .github/scripts/resumo-testes-cobertura.mjs [pasta-coverage]
// No CI, a saída vai para o resumo do job ($GITHUB_STEP_SUMMARY).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const pasta = process.argv[2] ?? 'coverage';
const ler = (arquivo) => {
  const caminho = join(pasta, arquivo);
  return existsSync(caminho) ? JSON.parse(readFileSync(caminho, 'utf8')) : null;
};

const linhas = ['## Testes e cobertura do frontend', ''];
const testes = ler('resultado-testes.json');
if (testes) {
  linhas.push(
    '| Arquivos de teste | Testes | Aprovados | Falhas | Ignorados |',
    '|---|---|---|---|---|',
    `| ${testes.testResults.length} | **${testes.numTotalTests}** | ${testes.numPassedTests} | ${testes.numFailedTests} | ${testes.numPendingTests + testes.numTodoTests} |`,
  );
} else {
  linhas.push('_Relatório do Vitest não encontrado._');
}

const cobertura = ler('coverage-summary.json');
if (cobertura) {
  linhas.push('', '| Cobertura (v8) | Cobertos | Total | Percentual |', '|---|---|---|---|');
  for (const [rotulo, chave] of [['Linhas', 'lines'], ['Ramos', 'branches'], ['Funções', 'functions']]) {
    const { covered, total, pct } = cobertura.total[chave];
    linhas.push(`| ${rotulo} | ${covered} | ${total} | ${pct}% |`);
  }
} else {
  linhas.push('', '_Relatório de cobertura não encontrado._');
}

console.log(linhas.join('\n'));
