# Induslab: cadastro de cliente e envio de cotação

Referência visual e funcional para a Bis2Bis implementar no Magento 2 (cadastro de cliente) e no Cart2Quote (envio de cotação).

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `cadastro.html` | Página "Criar conta" |
| `cotacao.html` | Formulário de envio da cotação, com a tela de confirmação |
| `formularios.css` | Estilos dos dois formulários (prefixo `if-`) |
| `formularios.js` | Máscaras, validações, campos condicionais, ViaCEP e CNPJá (JS puro, sem dependências) |

Para testar, abra os arquivos HTML no navegador (de preferência por um servidor local, como o Live Server).

## Demonstração (GitHub Pages)

- O endereço do GitHub Pages abre direto o **cadastro**: o `index.html` da raiz redireciona para `cadastro.html`.
- A barra no topo das duas páginas tem um botão que alterna entre elas: "Ver cotação →" no cadastro e "← Ver cadastro" na cotação. A mensagem de sucesso do cadastro também leva à cotação.
- **A Bis2Bis deve remover na integração:** o `index.html`, os `<nav class="if-demo">` das duas páginas (marcados com o comentário `DEMONSTRAÇÃO: remover na integração (Bis2Bis)`) e o CSS da seção "Demonstração", no fim de `formularios.css`.

## O que já funciona no protótipo

- **Máscaras:** CPF, CNPJ, CPF ou CNPJ automático (na cotação), telefone fixo e celular, CEP, número da casa (só números, até 5 dígitos), cidade e nomes de pessoas (`data-mask="letras"`, regras em "Nomes de pessoas" abaixo). Rua, bairro e complemento aceitam números e ficam sem máscara.
- **Validação:** campos obrigatórios, dígitos verificadores de CPF e CNPJ, e-mail, senha forte (veja abaixo) e confirmação igual. Os erros aparecem abaixo de cada campo.
- **Limites de caracteres:** instituição vinculada (50), "Outra" área de atuação (100) e observações (até **1000**), com contador. Nas observações da cotação (`#cot-obs`), a caixa começa com 140px e o cliente pode aumentá-la só para baixo até 320px (acima disso aparece a barra de rolagem interna) e o contador "0/1000" fica vermelho a partir de 950 caracteres.
- **Inscrição estadual (cotação):** obrigatória quando o documento é **CNPJ**: preencher a IE **ou** marcar "Isento". Sem nenhum dos dois: "Informe a inscrição estadual ou marque Isento.". Ao marcar "Isento", o campo é limpo, desabilitado e o erro some; ao desmarcar, volta a ser editável. Aceita só números, ponto, hífen e barra, com no máximo 20 caracteres. Com CPF, o bloco fica escondido e nada disso é validado.
- **Refrigerado ou congelado (cotação):** "O local recebe material refrigerado ou congelado?" é obrigatório. Sem escolha: "Escolha uma opção. Se não souber, marque Não sei.".
- **Senha:** mínimo de 8 caracteres, com pelo menos 1 letra minúscula, 1 maiúscula, 1 número e 1 caractere especial (qualquer caractere que não seja letra ou número). Não pode ser igual ao e-mail nem ao nome completo (sem diferenciar maiúsculas e ignorando espaços nas pontas). A lista de regras marca cada item cumprido (classe `is-ok`, em verde) enquanto a pessoa digita a senha, o e-mail ou o nome; o item "Diferente do e-mail e do nome" só fica verde com a senha preenchida. Se a senha não passar, a mensagem de erro mostra a primeira regra não cumprida (ex.: "A senha precisa ter uma letra maiúscula."), e tudo é conferido de novo no envio. Há botão para mostrar ou ocultar a senha e aviso quando a confirmação não confere.
- **Campos condicionais:** PJ ou PF no cadastro; "Outra" área de atuação; inscrição estadual só quando o documento é CNPJ; verba de projeto ou órgão público em "Quem vai pagar"; endereço de faturamento diferente.
- **ViaCEP:** o CEP só sugere o endereço (`https://viacep.com.br/ws/{cep}/json/`). Rua, bairro, cidade e UF são preenchidos com o que o ViaCEP devolver, mas ficam **sempre editáveis** (nunca travados) e continuam **obrigatórios**. Se o ViaCEP não trouxer um dado (ex.: CEP geral da cidade, sem rua e bairro), o que o cliente já digitou é mantido. Mensagens: "Endereço encontrado. Confira e complete."; CEP inexistente: erro no campo "CEP não encontrado. Confira o número."; falha de rede ou CORS: "Não foi possível buscar o CEP agora. Preencha o endereço abaixo." (o erro vai para o console).
- **CEP automático pelo endereço:** com o CEP **vazio**, a rua e a cidade com 3 letras ou mais e a UF escolhida, o formulário busca o CEP em `https://viacep.com.br/ws/{UF}/{cidade}/{rua}/json/`. A busca dispara ao sair da rua ou da cidade e ao trocar a UF, 400 ms depois. Com 1 resultado, preenche o CEP (com máscara) e, se estiverem vazios, o bairro e o complemento: "CEP encontrado pelo endereço: 00000-000.". Com vários, abre o painel "Não sei meu CEP" já com UF, cidade, rua e a lista para escolher: "Encontramos mais de um CEP para essa rua. Escolha o seu.". Sem resultado: "Não encontramos o CEP desse endereço. Confira a rua ou informe o CEP.". Falha de rede: só aviso no console.
- **Conferência CEP x endereço:** o formulário guarda o último retorno do ViaCEP para o CEP digitado e confere a **cidade**, a **UF** e a **rua** digitadas (sem diferenciar maiúsculas, acentos, pontuação e espaços duplos). Erros: "CEP não encontrado. Confira o número." (no CEP), "A UF não corresponde ao CEP.", "A cidade não corresponde ao CEP." e "A rua não corresponde ao CEP.". Na rua, tira o tipo (rua, r, avenida, av, travessa, tv, alameda, al, rodovia, rod, estrada, praca, pc) dos dois lados, e um nome precisa estar contido no outro. Em CEP geral de cidade (sem rua no retorno), confere só cidade e UF. O bairro não é conferido. A conferência roda ao sair da rua, da cidade e da UF, quando o CEP muda e no envio: se o CEP ainda não foi consultado, o botão mostra "Conferindo o endereço..." enquanto consulta. Se a consulta falhar por rede ou CORS, o envio **não** é bloqueado (aviso no console). Abreviações diferentes (ex.: "Brig." x "Brigadeiro") podem dar erro de rua: o cliente corrige ou usa o nome do ViaCEP.
- **"Não sei meu CEP":** em todos os endereços (cadastro, entrega e faturamento da cotação), um botão secundário com ícone de lupa (`.if-btn-sec`) logo abaixo do CEP abre um painel para buscar o CEP pelo endereço: UF, cidade e rua. A busca usa `https://viacep.com.br/ws/{UF}/{cidade}/{rua}/json/` (cidade e rua com `encodeURIComponent`) e exige a UF e pelo menos 3 letras na cidade e na rua. Mostra até 10 resultados (CEP, rua, complemento e bairro). Ao escolher um, o CEP, a rua, o bairro, a cidade e a UF do grupo são preenchidos, o painel fecha e o foco vai para o Número. Sem resultado ou com falha de rede (erro no console): "Não encontramos. Confira a rua ou preencha o endereço manualmente." Ao abrir, o painel já traz a UF e a cidade que o cliente preencheu. Os campos do painel não têm `name` e usam `data-ignorar-validacao`: não são validados nem enviados. No cadastro, o botão substitui o link para o site dos Correios.
- **UF:** é uma lista (`<select>`) com as 27 siglas. O ViaCEP seleciona a sigla certa, e o cliente pode trocar.
- **CNPJá:** busca pela API aberta (`https://open.cnpja.com/office/{cnpj}`) quando o CNPJ tem 14 números e é válido. No cadastro, preenche a razão social e o nome fantasia; na cotação, o campo CPF ou CNPJ preenche "Razão social ou nome completo". Os campos ficam **sempre editáveis** (nunca travados), e o que o cliente já digitou não é sobrescrito. Se a busca falhar (o erro vai para o console, útil para ver CORS), aparece "Não foi possível buscar agora. Digite a razão social." Verificar o limite de consultas da API aberta ou usar a versão com chave.
- **Anexos da cotação:** o edital (`publico_edital[]`) e o anexo (`anexo[]`) aceitam **vários arquivos** (`<input type="file" multiple>`): até **5 arquivos por campo**, com até **10 MB cada**. O `<input type="file">` continua no HTML (escondido só visualmente, ainda acessível pelo teclado). A área "arraste os arquivos aqui ou clique para anexar" fica sempre visível, em cima, para adicionar mais arquivos. Os novos arquivos se **juntam** aos já escolhidos (não substituem). Abaixo, a lista mostra cada arquivo com ícone, nome, tamanho e o botão "Remover", e o contador "2 de 5 arquivos". Com 5 arquivos, a área fica desabilitada com o texto "Limite de 5 arquivos atingido". Formatos aceitos: edital em **PDF ou Word** (`.pdf, .doc, .docx`); anexo em **PDF, Word, Excel ou imagem** (`.pdf, .doc, .docx, .xls, .xlsx, .jpg, .png`). Cada arquivo é validado sozinho: os recusados aparecem abaixo do campo, um por linha, com o nome ("planilha.zip: formato não aceito.", "x.pdf: passa de 10 MB.", "x.pdf: arquivo já adicionado." para o mesmo nome e tamanho, "x.pdf: limite de 5 arquivos atingido."), e os válidos do mesmo envio entram na lista. O JS guarda os arquivos num array e remonta o `input.files` (com `DataTransfer`) a cada mudança, para o formulário enviar todos.
- **Nomes de pessoas** (`data-mask="letras"` + `data-valida="nome"`, `maxlength="100"`): nome completo no cadastro (`#cad-nome`); quem vai receber (`#cot-rec`), contato financeiro (`#cot-finnome`) e coordenador do projeto (`#cot-coord`) na cotação. Os dois últimos são opcionais e só são validados se preenchidos.
  - **Ao digitar** (máscara, também usada na cidade): só letras (com acento), espaço, apóstrofo (`'`), hífen (`-`) e ponto (`.`). Não começa com espaço nem pontuação. Não aceita dois espaços seguidos nem dois sinais seguidos, mesmo com espaço no meio (ex.: `--`, `..`, `. -`).
  - **Validação:** antes de validar, tira os espaços das pontas e junta os espaços duplos; ao sair do campo, o valor é trocado por essa versão limpa. Regras, na ordem:
    1. Pelo menos 2 palavras: "Informe nome e sobrenome."
    2. Cada palavra começa com letra: "Digite um nome válido."
    3. A primeira e a última palavra têm, cada uma, pelo menos 2 letras (pontuação não conta): "Digite um nome válido."
    4. Sem a mesma letra 3 vezes seguidas, sem diferenciar maiúsculas (ex.: "Aaa"): "Digite um nome válido."
    5. De 5 a 100 caracteres: "O nome deve ter entre 5 e 100 caracteres."
  - Razão social, nome fantasia, instituição, a agência "Outra" e "Razão social ou nome completo" da cotação (`#cot-nome`) podem ter números ou nomes de empresa e ficam **sem** essa máscara e validação.

## O que a Bis2Bis precisa fazer

### Cadastro (Magento)
1. Colocar o **tipo de cliente** como primeiro campo, mostrando os campos de PJ ou PF.
2. Criar os atributos de cliente novos: `tipo_cliente`, `instituicao`, `telefone_whatsapp`, `area_atuacao`, `area_atuacao_outra`, `optin_novidades`, `aceite_privacidade` (guardar a data do aceite).
3. Usar os campos de CPF/CNPJ, razão social e inscrição estadual do módulo Bis2Bis já instalado (Extensões > BIS2BIS > Atributos do Cliente).
4. Confirmar se o ViaCEP já existe na plataforma. Se existir, usar o que já está lá.
5. Configurar no Magento as mesmas regras de senha do formulário (Lojas > Configuração > Clientes > Configuração do cliente > Opções de senha): **tamanho mínimo 8** e **4 classes de caractere obrigatórias** (minúscula, maiúscula, número e especial). Sem isso, o Magento pode aceitar ou recusar senhas de forma diferente da lista mostrada ao cliente. O Magento já recusa senha igual ao e-mail, mas não confere o nome completo: essa regra precisa ser validada também no servidor.
6. Manter o opt-in de novidades separado do aceite da política e desmarcado por padrão (LGPD).

### Cotação (Cart2Quote)
1. Adicionar os campos do `cotacao.html` ao formulário de envio da cotação. Os nomes estão no atributo `name` de cada campo.
2. Com o cliente logado, preencher o CPF/CNPJ, o nome e o endereço com os dados do cadastro.
3. Aceitar anexos: o edital (PDF ou Word: `.pdf, .doc, .docx`) e a lista de itens (PDF, Word, Excel ou imagem: `.pdf, .doc, .docx, .xls, .xlsx, .jpg, .png`), com **até 5 arquivos por campo e 10 MB cada**. O servidor (Cart2Quote) precisa aceitar **vários arquivos no mesmo campo**: os campos vão como `publico_edital[]` e `anexo[]` (com os colchetes, o PHP recebe todos em `$_FILES`; sem eles, só o último). **A Bis2Bis deve confirmar se o Cart2Quote permite vários arquivos por campo**; se não permitir, avisar antes da integração. Aplicar **no servidor** os mesmos limites (5 arquivos por campo, 10 MB por arquivo) e a mesma lista de extensões: a validação do navegador pode ser contornada. Conferir também se o `upload_max_filesize`, o `post_max_size` e o `max_file_uploads` do PHP comportam o pior caso: 10 arquivos de 10 MB (cerca de 100 MB num envio).
4. Depois do envio, mandar o e-mail para o comercial e para o cliente com o número da cotação.
5. Mostrar a tela de confirmação com o número real da cotação, no lugar de `[Nº]`.
6. Avaliar se a cotação pode entrar automaticamente no Bitrix.

### Nomes de pessoas (cadastro e cotação)
Repetir **no servidor** a mesma validação de nome (`nome` no cadastro; `recebedor_nome`, `financeiro_nome` e `projeto_coordenador` na cotação): limpar os espaços, conferir os caracteres aceitos e as 5 regras de "Nomes de pessoas", com as mesmas mensagens. A máscara e a validação do navegador podem ser contornadas. `financeiro_nome` e `projeto_coordenador` só são validados quando vierem preenchidos.

### Endereços (cadastro e cotação)
Repetir **no servidor** a conferência do CEP com a cidade, a UF e a rua (cadastro; entrega e faturamento da cotação), com as mesmas regras e mensagens de "Conferência CEP x endereço". A conferência do navegador pode ser contornada e é pulada quando o ViaCEP não responde.

## Campos obrigatórios da cotação

- **Sempre:** CPF/CNPJ, nome, quem vai pagar, endereço de entrega (CEP, rua, número, bairro, cidade e UF), nome e telefone de quem vai receber, "recebe material refrigerado ou congelado" (Sim, Não ou Não sei), e-mail para a nota fiscal e "aceita equivalente".
- **Só se o documento for CNPJ:** inscrição estadual (`inscricao_estadual`) **ou** "Isento" marcado (`ie_isento=1`). Com "Isento", o campo da IE vai desabilitado e não é enviado. Repetir essa regra **no servidor**.
- **Só se "Verba de projeto":** número do projeto, agência de fomento e instituição.
- **Só se "Órgão público":** tipo de compra.
- **Só se o faturamento for diferente:** endereço de faturamento completo.

## Observações para a integração

- O envio está bloqueado no protótipo (`e.preventDefault()`). O ponto de integração está marcado com o comentário `Bis2Bis:` em `formularios.js`.
- Remover o bloco "Demonstração de sucesso" no fim de `formularios.js`.
- Cores e fonte seguem o padrão da Induslab: azul principal #2F4A8B e fonte Arial.
