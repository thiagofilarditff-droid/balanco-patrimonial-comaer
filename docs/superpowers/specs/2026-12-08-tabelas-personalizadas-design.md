# Inclusão e exclusão de tabelas nas notas explicativas — desenho

## Objetivo
Permitir, na aba "Tabelas e notas", excluir tabelas existentes e incluir tabelas novas montadas a partir
dos saldos analíticos (Tesouro Gerencial), sem alterar o código a cada período.

## Decisões (confirmadas pelo usuário)
1. Contas de cada rubrica: códigos separados por vírgula, tratados como prefixo; "-" na frente exclui
   (ex.: `1212, -121219902`). Sem filtro por Entidade CCor nesta versão.
2. Tabelas renumeradas automaticamente pela ordem no documento. A Conferência passa a localizar as
   tabelas pelo nome, não pelo número. Referências a "Tabela N" dentro dos textos não são ajustadas.
3. Excluir remove a tabela e seus textos acima/abaixo. O título da nota permanece (passa ao bloco
   seguinte da mesma nota ou fica sozinho); a numeração das notas se ajusta.
4. "Após o texto": o usuário cola um trecho; a tabela entra logo depois do parágrafo que o contém.
5. Só notas já existentes podem receber tabelas.
6. Inclusões e exclusões ficam salvas no navegador e são reaplicadas a cada importação.

## Regras da tabela nova
- Mesmo padrão visual das demais (rubricas por saldo decrescente, TOTAL GERAL, R$ milhares, Fonte: SIAFI).
- Colunas: AH, AV ou ambas.
- Cada conta entra só na primeira rubrica que a reconhece (evita dupla contagem).
- Se algum código incluído não existir no arquivo de saldos, a tabela não é elaborada e o app
  informa quais contas faltaram. Na reaplicação a um novo arquivo, a falha vira aviso.

## Abordagem
As tabelas geradas pelo parser são a base. Sobre ela aplicam-se, em ordem: exclusões, inclusões,
edições de texto (por id do bloco) e, por fim, a renumeração de tabelas e notas. Assim o resultado
é sempre derivado e reprodutível a partir do arquivo e das definições salvas.
