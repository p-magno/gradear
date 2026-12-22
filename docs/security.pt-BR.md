# Política de segurança

## Versões com suporte

O Gradear está em desenvolvimento pré-lançamento (v0.1 em andamento). As correções de segurança são aplicadas direto na
`main`.

| Versão                   | Com suporte |
| ------------------------ | ----------- |
| `main` (pré-lançamento)  | Sim         |
| Versões anteriores       | Não         |

## Como relatar uma vulnerabilidade

**Não relate vulnerabilidades em issues, discussões ou pull requests públicos.**

Use o relato privado de vulnerabilidades do GitHub: abra a aba **Security** do repositório e escolha
**Report a vulnerability** (`https://github.com/p-magno/gradear/security/advisories/new`). Só o mantenedor vê o relato, e
a conversa fica dentro do aviso (advisory).

### O que incluir

- Qual é a vulnerabilidade e o que ela permitiria.
- Os passos para reproduzi-la, ou uma prova de conceito.
- O commit ou a versão que você testou.
- Uma sugestão de correção, se tiver.

Não inclua no relato credenciais reais nem dados pessoais de outras pessoas.

### O que esperar

- Uma confirmação de recebimento em até 5 dias úteis.
- Atualizações no próprio aviso enquanto o relato é analisado e corrigido.
- Divulgação coordenada: os detalhes são publicados depois que a correção entra, em conjunto com quem relatou.

## Escopo

Dentro do escopo: o código e a configuração deste repositório, segredos ou dados pessoais expostos nele e
vulnerabilidades conhecidas nas dependências (verificadas pelo `npm audit` em todo pull request e pelo Dependabot).

Fora do escopo: os sistemas da Universidade de Brasília que o Gradear lê (SIGAA, UnDb), a Vercel e outros serviços de
terceiros, e ataques de negação de serviço contra eles.

## Segurança desde o projeto

- Sem contas na v1 ([ADR 0012](adr/0012-no-accounts-in-v1.md)): não há login nem credencial guardada para roubar.
- O histórico é lido no navegador ([ADR 0009](adr/0009-transcript-parsed-in-the-browser.md)) e as grades são geradas no
  aparelho ([ADR 0004](adr/0004-schedule-generation-runs-on-the-device.md)), então dados pessoais não chegam a um
  servidor.
- Os dados publicados ficam em um repositório privado
  ([ADR 0016](adr/0016-published-data-in-a-private-repository.md)).
- As dependências são auditadas no CI e pelo Dependabot ([ADR 0015](adr/0015-quality-pipeline-tools.md)).
