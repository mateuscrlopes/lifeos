# Central Nordestrip — implementação incremental
## Escopo desta branch
- Reutilizar o módulo existente, com Resumo, Roteiro, Gastos, Fechar dia, Pendências e Passagens; manter o fluxo de PDF protegido e as regras de sessão.
- Hoje é dono do banner; evento explícito abre o módulo sem alterar a renderização interna de Hoje por outro módulo.
- Tokens oficiais, ícones compartilhados, cartões e navegação do protótipo aprovado. Foto opcional HTTPS cadastrada no dado privado.
- Cronograma usa relógio de Brasília, distingue horário passado de realizado. Confirmação por participante após migration.
- Não duplicar despesas. Até validar escrita e deduplicação com a ponte de Nordestrip, botão abre Acertos existente; não simula despesa paga nem fechamento financeiro.
## Próximas etapas (bloqueiam publicação)
1. Revisar e aplicar migration em ambiente de teste. Importar arquivo de planejamento autorizado via canal privado: cada dia vira detail JSON no registro correspondente, mantendo as âncoras reais e preservando informações existentes. Não carregar JSON pessoal no GitHub público. Validar chave de cada item e estados de confirmações.
2. Cadastrar fotos licenciadas ou próprias com URL e atribuição. Testar fallback sem foto.
3. Integrar despesas por meio da fonte canônica Nordestrip, com operação de gravação autenticada, idempotência por external_transaction_id, split em centavos, método, pagador, status de provisão e acertos existentes. Verificar casos de duplicação Open Finance. Não chamar endpoint de integração privilegiado no navegador.
4. Orçamento por participante: Gustavo informa manualmente; Mat confirma teto de consumo, sem expor saldo e extrato ao outro. Consultar despesas efetivas; registrar fechamento atômico e redistribuição exata em centavos, com revisão explícita e possibilidade de reabrir.
5. Radar: relatórios programados na conversa; se for adicionar feed no LifeOS, armazenar aviso com fonte, verificação, dia afetado, severidade, ação e status; mudanças de horários ou reservas exigem aprovação. Sem publicação automática.
6. Testar mobile iOS/Android, tema claro/escuro, acesso de membro/não membro, expiração de sessão, anexos, banner, conexão, navegação, gasto e fechamento. Depois aprovar publicação.
## Estado
Branch de desenvolvimento. Nenhum dado de viagem privado adicionado ao repo. Nenhuma migration ou deploy aplicado.
