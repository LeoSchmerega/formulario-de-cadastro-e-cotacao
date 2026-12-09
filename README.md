# Induslab: formulários de cadastro e cotação
 
Protótipo em HTML, CSS e JavaScript puros dos formulários de **cadastro de cliente** e **envio de cotação** da loja [induslab.com.br](https://www.induslab.com.br). Serve de referência visual e funcional para a Bis2Bis implementar no Magento 2 e no Cart2Quote.
 
## Páginas
 
| Página | Arquivo | O que tem |
|---|---|---|
| Criar conta | `cadastro.html` | Tipo de cliente (PJ ou PF), dados de contato, senha, endereço, área de atuação e aceites (LGPD) |
| Enviar cotação | `cotacao.html` | Identificação do comprador, quem vai pagar, entrega, faturamento, detalhes, anexos e tela de confirmação |
 
Os dois formulários usam os mesmos arquivos de apoio:
 
- `formularios.css`: estilos (prefixo `if-`, paleta e fonte da Induslab)
- `formularios.js`: máscaras, validações, campos condicionais e integrações (sem dependências)
 
## Como testar
 
1. Clone o repositório:
   ```
   git clone https://github.com/LeoSchmerega/formulario-de-cadastro-e-cotacao.git
   ```
2. Abra a pasta no VS Code e rode com o **Live Server** (botão "Go Live").
3. Acesse `cadastro.html` e `cotacao.html` no navegador.
 
Use um servidor local em vez de abrir o arquivo direto (`file://`), porque as consultas ao ViaCEP e ao CNPJá precisam dele.
 
## Principais recursos
 
- **Máscaras:** CPF, CNPJ, CPF ou CNPJ automático, telefone, CEP, número da casa e nomes.
- **Validação:** obrigatórios, dígitos de CPF e CNPJ, e-mail, senha forte, nomes e limites de caracteres, com o erro abaixo de cada campo.
- **Campos condicionais:** PJ ou PF, área "Outra", inscrição estadual só para CNPJ, verba de projeto, órgão público e faturamento diferente.
- **Endereço:** preenchimento pelo CEP (ViaCEP), busca do CEP pelo endereço ("Não sei meu CEP") e conferência de CEP x cidade, UF e rua.
- **CNPJ:** preenchimento da razão social pela API aberta do CNPJá.
- **Anexos:** até 5 arquivos por campo, com 10 MB cada.
- **Acessibilidade:** rótulos ligados aos campos, foco visível, erros anunciados por leitores de tela e layout adaptado ao celular.
 
## APIs externas
 
| Serviço | Uso | Endereço |
|---|---|---|
| ViaCEP | Endereço pelo CEP e CEP pelo endereço | `https://viacep.com.br/ws/...` |
| CNPJá (API aberta) | Razão social e nome fantasia pelo CNPJ | `https://open.cnpja.com/office/{cnpj}` |
 
Se uma consulta falhar, o formulário continua funcionando e o cliente preenche os dados manualmente.
 
## Integração
 
O detalhamento de cada regra, os nomes dos campos e o que a Bis2Bis precisa fazer no Magento e no Cart2Quote estão no **[LEIA-ME.md](LEIA-ME.md)**.
 
Pontos principais:
- O envio está bloqueado no protótipo. O ponto de integração está marcado com `Bis2Bis:` em `formularios.js`.
- As validações precisam ser repetidas no servidor.
- Remover o bloco "Demonstração de sucesso" no fim de `formularios.js`.
 
