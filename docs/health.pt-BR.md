# Saúde da aplicação

GET /api/health devolve um estado sem cache e as chaves públicas de funcionalidades.
GRADEAR_EXPERIMENTAL_CRITERIA=1 liga a chave dos critérios experimentais. A futura
tela de critérios precisa ler a chave antes de aparecer. Mudanças de ambiente na
Vercel valem para os novos deploys. Nunca coloque dados pessoais ou tokens nas chaves.

NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE=1 é uma chave pública que liga o convite para o
questionário, mostrado depois que o estudante importa o histórico, a página aberta
/avaliar com os links para ela e o formulário de pedido de exclusão na página de
Privacidade. Sem ela, /avaliar responde 404.

GRADEAR_INBOX_TOKEN é um segredo definido só no ambiente Production da Vercel, com
permissão de escrita em Contents restrita a p-magno/gradear-dados. POST /api/questionnaire
e POST /api/questionnaire/delete o usam para gravar envios e pedidos de exclusão no
branch órfão inbox do repositório privado gradear-dados, e nenhuma das duas rotas
registra corpos de requisição, endereços IP ou cabeçalhos.

Para verificar o deploy de produção, defina a variável do Actions GRADEAR_HEALTH_URL
com a URL HTTPS completa terminada em /api/health. O workflow Vercel health consulta
duas vezes por hora no branch padrão. Uma falha usa as notificações do GitHub Actions.
Remova a variável para desligar. Nenhuma URL de produção é presumida.

Nos logs de execução da Vercel, filtre por app_failure. A aplicação informa apenas os
rótulos client ou server. Verifique com npm run test:coverage e npm run test:e2e.
