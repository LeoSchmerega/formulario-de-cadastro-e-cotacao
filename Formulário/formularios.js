/* =========================================================
   INDUSLAB - Formulários de cadastro e cotação
   JS puro, sem dependências. Ativa em todo <form data-if-form>.

   Atributos usados no HTML:
   data-mask="cpf|cnpj|doc|tel|cep|num5|letras|ie"  máscara do campo (ie = números, ponto, hífen e barra, até 20)
   data-msg-obrigatorio  mensagem própria para o campo obrigatório vazio (no radio: no primeiro do grupo)
   data-isento="id"  id do checkbox "Isento": marcado, limpa e desabilita o campo (fica fora da validação)
   data-valida="cpf|cnpj|doc|email|senha|confirma|nome"  validação extra (nome = nome de pessoa)
   data-if="campo:valor1|valor2"  mostra o bloco só nessas condições
   data-cep-grupo / data-cep="logradouro|bairro|localidade|uf"  ViaCEP
     No grupo: CEP automático pela rua + cidade + UF (com o CEP vazio) e conferência
     do CEP com cidade, UF e rua (conferirEndereco). O complemento é o campo [name$="complemento"].
   data-cep-busca-abrir / data-cep-busca  "Não sei meu CEP": busca o CEP pelo endereço
   data-ignorar-validacao  campo fora da validação e do envio (ex.: painel de busca de CEP)
   data-cnpja  campo de CNPJ (ou CPF/CNPJ) que dispara a busca na API CNPJá
   data-cnpja-alvo="razao|fantasia" / data-cnpja-status  alvos e aviso, no mesmo formulário
   data-contador  mostra "digitados/máximo" (usa maxlength); data-contador-alerta="N" deixa o contador vermelho a partir de N
   input[type=file][multiple] + .if-drop + ul.if-files + .if-files__count  anexos com arrastar e soltar (até 5 arquivos de 10 MB, formatos do accept)
   ========================================================= */
(() => {
  'use strict';

  const digitos = (v, max) => String(v || '').replace(/\D/g, '').slice(0, max);
  const SINAL = /['’.-]/; // pontuação aceita em nomes

  /* ---------- Máscaras ---------- */
  const mascaras = {
    cpf(v) {
      return digitos(v, 11)
        .replace(/^(\d{3})(\d)/, '$1.$2')
        .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
        .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
    },
    cnpj(v) {
      return digitos(v, 14)
        .replace(/^(\d{2})(\d)/, '$1.$2')
        .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
        .replace(/\.(\d{3})(\d)/, '.$1/$2')
        .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
    },
    doc(v) {
      return digitos(v, 14).length <= 11 ? mascaras.cpf(v) : mascaras.cnpj(v);
    },
    tel(v) {
      const d = digitos(v, 11);
      if (!d) return '';
      if (d.length <= 2) return '(' + d;
      const corte = d.length > 10 ? 7 : 6;
      const fim = d.slice(corte);
      return '(' + d.slice(0, 2) + ') ' + d.slice(2, corte) + (fim ? '-' + fim : '');
    },
    cep(v) {
      const d = digitos(v, 8);
      return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
    },
    num5(v) { return digitos(v, 5); },
    // Inscrição estadual: o formato muda por estado, então aceita só números, ponto, hífen e barra
    ie(v) { return String(v || '').replace(/[^\d./-]/g, '').slice(0, 20); },
    // Nomes (pessoa, cidade): letras com acento, espaço, apóstrofo, hífen e ponto.
    // Não começa com espaço, sinal ou acento solto; sem dois espaços seguidos.
    // Hífen, apóstrofo e ponto só logo depois de uma letra (ex.: "Ana-Maria", "D'Ávila", "Jr.").
    // Depois de hífen ou apóstrofo não vem espaço (ex.: "Ana - Souza" vira "Ana Souza").
    letras(v) {
      let saida = '';
      for (const ch of String(v || '')) {
        if (!/[\p{L}\p{M} '’.-]/u.test(ch)) continue;
        const ultimo = saida.slice(-1);
        if (ch === ' ') {
          if (!saida || ultimo === ' ' || /['’-]/.test(ultimo)) continue;
        } else if (SINAL.test(ch)) {
          if (!/[\p{L}\p{M}]/u.test(ultimo)) continue;
        } else if (!saida && /\p{M}/u.test(ch)) continue;
        saida += ch;
      }
      return saida;
    }
  };

  /* ---------- Validações ---------- */
  function cpfValido(v) {
    const d = digitos(v, 11);
    if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    const dv = (n) => {
      let soma = 0;
      for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
      const r = (soma * 10) % 11;
      return r === 10 ? 0 : r;
    };
    return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
  }

  function cnpjValido(v) {
    const d = digitos(v, 14);
    if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
    const dv = (n) => {
      const pesos = n === 12 ? [5,4,3,2,9,8,7,6,5,4,3,2] : [6,5,4,3,2,9,8,7,6,5,4,3,2];
      const soma = pesos.reduce((s, p, i) => s + Number(d[i]) * p, 0);
      const r = soma % 11;
      return r < 2 ? 0 : 11 - r;
    };
    return dv(12) === Number(d[12]) && dv(13) === Number(d[13]);
  }

  const emailValido = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

  /* ---------- Nome de pessoa (data-valida="nome") ---------- */
  const NOME_MIN = 5;
  const NOME_MAX = 100;
  // Tira os espaços das pontas e junta os espaços duplos
  const limparNome = (v) => String(v || '').trim().replace(/\s+/g, ' ');

  function erroNome(v) {
    const nome = limparNome(v);
    const palavras = nome.split(' ').filter(Boolean);
    if (palavras.length < 2) return 'Informe nome e sobrenome.';
    if (!palavras.every((p) => /^\p{L}/u.test(p))) return 'Digite um nome válido.';
    const letrasDe = (p) => (p.match(/\p{L}/gu) || []).length;
    if (letrasDe(palavras[0]) < 2 || letrasDe(palavras[palavras.length - 1]) < 2) return 'Digite um nome válido.';
    if (/(\p{L})\1\1/u.test(nome.toLocaleLowerCase('pt-BR'))) return 'Digite um nome válido.';
    if (nome.length < NOME_MIN || nome.length > NOME_MAX) return `O nome deve ter entre ${NOME_MIN} e ${NOME_MAX} caracteres.`;
    return '';
  }
  /* ---------- Regras de senha ----------
     Cada regra tem a chave usada em data-regra="..." na lista do HTML
     e o trecho que entra na mensagem de erro. */
  const SENHA_MIN = 8;
  const REGRAS_SENHA = [
    { id: 'min', msg: `no mínimo ${SENHA_MIN} caracteres`, ok: (s) => s.length >= SENHA_MIN },
    { id: 'minuscula', msg: 'uma letra minúscula', ok: (s) => /\p{Ll}/u.test(s) },
    { id: 'maiuscula', msg: 'uma letra maiúscula', ok: (s) => /\p{Lu}/u.test(s) },
    { id: 'numero', msg: 'um número', ok: (s) => /[0-9]/.test(s) },
    // Especial = qualquer caractere que não seja letra nem número (inclui espaço)
    { id: 'especial', msg: 'um caractere especial (! @ # $ %)', ok: (s) => /[^\p{L}\p{N}]/u.test(s) }
  ];

  const normalizar = (v) => String(v || '').trim().toLocaleLowerCase('pt-BR');

  // Campos que a senha não pode repetir (data-diferente="id1 id2"), com o nome usado na mensagem
  function camposProibidos(senha, form) {
    return (senha.dataset.diferente || '').split(/\s+/).filter(Boolean)
      .map((id) => form.querySelector('#' + id))
      .filter(Boolean)
      .map((c) => ({ campo: c, nome: c.type === 'email' ? 'ao e-mail' : 'ao nome completo' }));
  }

  // Devolve { faltando: [ids das regras não cumpridas], igualA: 'ao e-mail' | 'ao nome completo' | '' }
  function analisarSenha(senha, form) {
    const s = senha.value;
    const faltando = REGRAS_SENHA.filter((r) => !r.ok(s)).map((r) => r.id);
    const alvo = normalizar(s);
    const igual = alvo ? camposProibidos(senha, form).find((p) => normalizar(p.campo.value) === alvo) : null;
    return { faltando, igualA: igual ? igual.nome : '' };
  }

  function erroSenha(senha, form) {
    const { faltando, igualA } = analisarSenha(senha, form);
    // Mostra só a primeira regra não cumprida, na ordem da lista
    const primeira = REGRAS_SENHA.find((r) => faltando.includes(r.id));
    if (primeira) return `A senha precisa ter ${primeira.msg}.`;
    if (igualA) return `A senha não pode ser igual ${igualA}.`;
    return '';
  }

  /* ---------- Mensagens de erro ---------- */
  function caixaErro(campo) {
    const caixa = campo.closest('.if-field, .if-seg');
    const check = !caixa && campo.closest('.if-check');
    const id = (campo.id || campo.name) + '-erro';
    let p = document.getElementById(id);
    if (!p) {
      p = document.createElement('p');
      p.className = 'if-err';
      p.id = id;
      p.setAttribute('aria-live', 'polite');
      if (check) check.after(p);
      // CEP: erro logo abaixo do input, antes do "Não sei meu CEP" e do status
      else if (campo.dataset.mask === 'cep') campo.after(p);
      else (caixa || campo.parentElement).appendChild(p);
    }
    return p;
  }

  function marcarErro(campo, msg) {
    const p = caixaErro(campo);
    p.textContent = msg || '';
    // Guarda a descrição original (ex.: lista de regras da senha) para não perdê-la
    if (campo.dataset.descOriginal === undefined) campo.dataset.descOriginal = campo.getAttribute('aria-describedby') || '';
    const original = campo.dataset.descOriginal;
    if (msg) {
      campo.setAttribute('aria-invalid', 'true');
      campo.setAttribute('aria-describedby', (p.id + ' ' + original).trim());
    } else {
      campo.removeAttribute('aria-invalid');
      if (original) campo.setAttribute('aria-describedby', original);
      else campo.removeAttribute('aria-describedby');
    }
  }

  function erroDoCampo(campo, form) {
    if (campo.disabled || campo.type === 'hidden' || campo.hasAttribute('data-ignorar-validacao')) return '';
    const v = campo.type === 'checkbox' ? campo.checked : campo.value.trim();

    if (campo.required) {
      const msg = campo.dataset.msgObrigatorio;
      if (campo.type === 'checkbox' && !v) return msg || 'Marque esta opção para continuar.';
      if (campo.type === 'radio') {
        const marcado = form.querySelector(`input[name="${campo.name}"]:checked`);
        if (!marcado) return msg || 'Escolha uma opção.';
      } else if (!v) return msg || 'Preencha este campo.';
    }
    if (!v || campo.type === 'checkbox') return '';

    switch (campo.dataset.valida) {
      case 'cpf': return cpfValido(v) ? '' : 'CPF inválido.';
      case 'cnpj': return cnpjValido(v) ? '' : 'CNPJ inválido.';
      case 'doc': {
        const n = digitos(v, 14).length;
        if (n === 11) return cpfValido(v) ? '' : 'CPF inválido.';
        if (n === 14) return cnpjValido(v) ? '' : 'CNPJ inválido.';
        return 'Digite um CPF (11 números) ou CNPJ (14 números).';
      }
      case 'email': return emailValido(v) ? '' : 'Digite um e-mail válido.';
      case 'nome': return erroNome(v); // opcional vazio já saiu acima
      case 'senha': return erroSenha(campo, form); // usa o valor sem trim: espaço conta como caractere
      case 'confirma': {
        const alvo = form.querySelector('#' + campo.dataset.confirma);
        return alvo && alvo.value === campo.value ? '' : 'As senhas não conferem.';
      }
    }
    if (campo.dataset.mask === 'tel' && digitos(v, 11).length < 10) return 'Telefone incompleto.';
    if (campo.dataset.mask === 'cep' && digitos(v, 8).length < 8) return 'CEP incompleto.';
    return erroConferencia(campo); // CEP x cidade, UF e rua (vazio se não houver retorno do ViaCEP)
  }

  /* ---------- Blocos condicionais (data-if) ---------- */
  function valorDe(form, nome) {
    const campos = form.querySelectorAll(`[name="${nome}"]`);
    if (!campos.length) return '';
    const c = campos[0];
    if (c.type === 'radio') {
      const m = form.querySelector(`[name="${nome}"]:checked`);
      return m ? m.value : '';
    }
    if (c.type === 'checkbox') return c.checked ? c.value : '';
    return c.value;
  }

  /* ---------- "Isento" (data-isento="id do checkbox") ----------
     Marcado: o campo fica vazio, desabilitado e sem erro (não é validado nem enviado). */
  function isentoMarcado(campo) {
    const chk = campo.dataset.isento && document.getElementById(campo.dataset.isento);
    return Boolean(chk && chk.checked);
  }

  function aplicarIsento(chk) {
    const form = chk.form;
    if (!form || !chk.id) return;
    form.querySelectorAll(`[data-isento="${chk.id}"]`).forEach((campo) => {
      if (chk.checked) {
        campo.value = '';
        marcarErro(campo, '');
        campo.disabled = true;
      } else campo.disabled = chk.disabled; // dentro de bloco escondido, continua desabilitado
    });
  }

  function atualizarCondicionais(form) {
    form.querySelectorAll('[data-if]').forEach((bloco) => {
      const [nome, valores] = bloco.dataset.if.split(':');
      const pai = bloco.parentElement.closest('[data-if]');
      const mostrar = valores.split('|').includes(valorDe(form, nome)) && !(pai && pai.hidden);
      bloco.hidden = !mostrar;
      bloco.querySelectorAll('input, select, textarea').forEach((c) => {
        c.disabled = !mostrar || isentoMarcado(c);
        if (!mostrar && !c.hasAttribute('data-ignorar-validacao')) marcarErro(c, '');
      });
    });
  }

  /* ---------- ViaCEP ---------- */
  const campoCep = (grupo) => grupo.querySelector('[data-mask="cep"]');
  const campoEnd = (grupo, nome) => grupo.querySelector(`[data-cep="${nome}"]`);
  const campoComplemento = (grupo) => grupo.querySelector('[name$="complemento"]');

  function avisarCep(grupo, msg, ok) {
    const dica = grupo.querySelector('[data-cep-status]');
    if (dica) { dica.className = ok ? 'if-hint if-hint--ok' : 'if-hint'; dica.textContent = msg; }
  }

  // Preenche rua, bairro, cidade e UF do grupo com um endereço do ViaCEP
  function preencherEndereco(grupo, j) {
    grupo.querySelectorAll('[data-cep]').forEach((a) => {
      const valor = String(j[a.dataset.cep] || '').trim();
      // ViaCEP sem esse dado (ex.: CEP geral da cidade, sem rua e bairro): mantém o que o cliente digitou
      if (!valor) return;
      a.value = valor; // no <select> de UF, seleciona a sigla
      if (a.value === valor) marcarErro(a, ''); // limpa também os erros de conferência
    });
  }

  // Consulta um CEP. Devolve o JSON do ViaCEP ({ erro: true } se o CEP não existe) ou null se a consulta falhar.
  async function consultarViaCep(cep) {
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      if (r.status === 400) return { erro: true }; // formato inválido: tratado como CEP inexistente
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) {
      console.warn('ViaCEP: falha ao buscar o CEP ' + cep, e); // rede ou CORS
      return null;
    }
  }

  // Consulta pelo endereço. Devolve a lista de endereços (pode ser vazia) ou null se a consulta falhar.
  async function consultarViaCepEndereco(uf, cidade, rua) {
    try {
      const r = await fetch(`https://viacep.com.br/ws/${uf}/${encodeURIComponent(cidade)}/${encodeURIComponent(rua)}/json/`);
      if (r.status === 400) return []; // busca inválida: tratada como sem resultados
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const lista = await r.json();
      return Array.isArray(lista) ? lista.filter((item) => item && digitos(item.cep, 8).length === 8) : [];
    } catch (e) {
      console.warn(`ViaCEP: falha ao buscar o CEP de "${rua}", ${cidade}/${uf}`, e); // rede ou CORS
      return null;
    }
  }

  // Guarda no grupo o último retorno válido do ViaCEP, usado na conferência do endereço
  function guardarViaCep(grupo, cep, j) {
    grupo._viacep = j.erro
      ? { cep, erro: true }
      : { cep, logradouro: String(j.logradouro || ''), localidade: String(j.localidade || ''), uf: String(j.uf || '') };
  }

  /* ---------- Conferência: CEP x cidade, UF e rua ----------
     Compara o endereço digitado com o retorno guardado em grupo._viacep. O bairro não é conferido. */
  const MSG_CONFERENCIA = {
    cep: 'CEP não encontrado. Confira o número.',
    uf: 'A UF não corresponde ao CEP.',
    localidade: 'A cidade não corresponde ao CEP.',
    logradouro: 'A rua não corresponde ao CEP.'
  };
  const MSGS_CONFERENCIA = new Set(Object.values(MSG_CONFERENCIA));
  const PREFIXOS_RUA = new Set(['rua', 'r', 'avenida', 'av', 'travessa', 'tv', 'alameda', 'al', 'rodovia', 'rod', 'estrada', 'praca', 'pc']);

  // Minúsculas, sem acentos, sem pontuação e sem espaços duplos
  const textoBase = (v) => String(v || '')
    .normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’`´]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Nome da rua sem o tipo (ex.: "Av. Paulista" -> "paulista")
  function nomeDaRua(v) {
    const partes = textoBase(v).split(' ').filter(Boolean);
    if (partes.length > 1 && PREFIXOS_RUA.has(partes[0])) partes.shift();
    return partes.join(' ');
  }

  function ruasBatem(digitada, viacep) {
    const a = nomeDaRua(digitada);
    const b = nomeDaRua(viacep);
    return !a || !b || a.includes(b) || b.includes(a);
  }

  // Devolve um Map campo -> mensagem com os erros de conferência do grupo
  function errosConferencia(grupo) {
    const erros = new Map();
    const cep = campoCep(grupo);
    const v = grupo._viacep;
    if (!cep || cep.disabled || !v || digitos(cep.value, 8) !== v.cep) return erros;
    if (v.erro) {
      erros.set(cep, MSG_CONFERENCIA.cep);
      return erros;
    }
    const uf = campoEnd(grupo, 'uf');
    const cidade = campoEnd(grupo, 'localidade');
    const rua = campoEnd(grupo, 'logradouro');
    if (uf && uf.value && v.uf && uf.value.toUpperCase() !== v.uf.toUpperCase()) erros.set(uf, MSG_CONFERENCIA.uf);
    if (cidade && cidade.value.trim() && v.localidade && textoBase(cidade.value) !== textoBase(v.localidade)) {
      erros.set(cidade, MSG_CONFERENCIA.localidade);
    }
    // CEP geral da cidade (sem rua no retorno): confere só cidade e UF
    if (rua && rua.value.trim() && v.logradouro.trim() && !ruasBatem(rua.value, v.logradouro)) {
      erros.set(rua, MSG_CONFERENCIA.logradouro);
    }
    return erros;
  }

  // Erro de conferência de um campo (usado por erroDoCampo, no focusout, na digitação e no envio)
  function erroConferencia(campo) {
    const grupo = campo.closest('[data-cep-grupo]');
    return grupo ? errosConferencia(grupo).get(campo) || '' : '';
  }

  // Mostra os erros de conferência do grupo e apaga os que deixaram de valer
  function conferirEndereco(grupo) {
    const erros = errosConferencia(grupo);
    [campoCep(grupo), campoEnd(grupo, 'uf'), campoEnd(grupo, 'localidade'), campoEnd(grupo, 'logradouro')].forEach((c) => {
      if (!c || c.disabled) return;
      const msg = erros.get(c);
      if (msg) {
        marcarErro(c, msg);
        return;
      }
      const atual = document.getElementById((c.id || c.name) + '-erro');
      if (atual && MSGS_CONFERENCIA.has(atual.textContent)) marcarErro(c, erroDoCampo(c, c.form));
    });
  }

  // Consulta o CEP do grupo e guarda o retorno (se o cliente não trocou o CEP no meio)
  async function atualizarViaCep(grupo) {
    const input = campoCep(grupo);
    const cep = digitos(input.value, 8);
    const j = await consultarViaCep(cep);
    if (j && digitos(input.value, 8) === cep) guardarViaCep(grupo, cep, j);
    return j;
  }

  // O CEP só sugere: preenche o que o ViaCEP devolver, mas os campos ficam sempre editáveis.
  async function buscarCep(input) {
    const grupo = input.closest('[data-cep-grupo]');
    if (!grupo) return;
    const cep = digitos(input.value, 8);
    if (cep.length !== 8) return;

    const avisar = (msg, ok) => avisarCep(grupo, msg, ok);
    avisar('Buscando endereço...');

    const j = await consultarViaCep(cep);
    // O cliente trocou o CEP enquanto a busca rodava: ignora a resposta antiga
    if (digitos(input.value, 8) !== cep) return;

    if (!j) {
      avisar('Não foi possível buscar o CEP agora. Preencha o endereço abaixo.');
      return;
    }
    guardarViaCep(grupo, cep, j);
    if (j.erro) {
      avisar(''); // o erro "CEP não encontrado" aparece no próprio campo
      conferirEndereco(grupo);
      return;
    }
    preencherEndereco(grupo, j);
    conferirEndereco(grupo); // CEP geral da cidade: a rua digitada é mantida e a cidade/UF conferidas
    avisar('Endereço encontrado. Confira e complete.', true);
    const num = grupo.querySelector('[data-mask="num5"]');
    if (num) num.focus();
  }

  /* ---------- CEP automático pelo endereço ----------
     Com o CEP vazio e rua, cidade e UF preenchidas, busca o CEP no ViaCEP.
     Dispara no focusout da rua e da cidade e no change da UF, com espera de 400 ms. */
  const CEP_AUTO_ESPERA = 400;

  function agendarCepPorEndereco(grupo) {
    clearTimeout(grupo._cepAutoTimer);
    grupo._cepAutoTimer = setTimeout(() => cepPorEndereco(grupo), CEP_AUTO_ESPERA);
  }

  async function cepPorEndereco(grupo) {
    const cep = campoCep(grupo);
    const uf = campoEnd(grupo, 'uf');
    const cidade = campoEnd(grupo, 'localidade');
    const rua = campoEnd(grupo, 'logradouro');
    if (!cep || !uf || !cidade || !rua || cep.disabled) return;
    const painel = grupo.querySelector('[data-cep-busca]');
    if (painel && !painel.hidden) return; // o cliente já está buscando pelo painel

    const u = uf.value;
    const c = cidade.value.trim();
    const r = rua.value.trim();
    if (digitos(cep.value, 8) || !u || contarLetras(c) < 3 || contarLetras(r) < 3) return;
    const chave = [u, c, r].join('|');
    if (grupo._cepAutoChave === chave) return; // já buscou este endereço
    grupo._cepAutoChave = chave;

    const lista = await consultarViaCepEndereco(u, c, r);
    // O cliente digitou um CEP ou mudou o endereço enquanto a busca rodava
    if (digitos(cep.value, 8) || [uf.value, cidade.value.trim(), rua.value.trim()].join('|') !== chave) return;
    if (!lista) {
      grupo._cepAutoChave = ''; // falha de rede ou CORS: permite tentar de novo
      return;
    }

    if (!lista.length) {
      avisarCep(grupo, 'Não encontramos o CEP desse endereço. Confira a rua ou informe o CEP.');
      return;
    }
    if (lista.length > 1) {
      if (grupo._abrirBuscaCep) grupo._abrirBuscaCep(u, c, r, lista);
      avisarCep(grupo, 'Encontramos mais de um CEP para essa rua. Escolha o seu.');
      return;
    }

    const item = lista[0];
    const valorCep = mascaras.cep(item.cep);
    cep.value = valorCep;
    marcarErro(cep, '');
    const bairro = campoEnd(grupo, 'bairro');
    if (bairro && !bairro.value.trim() && item.bairro) {
      bairro.value = item.bairro;
      marcarErro(bairro, '');
    }
    const comp = campoComplemento(grupo);
    if (comp && !comp.value.trim() && item.complemento) comp.value = item.complemento;
    guardarViaCep(grupo, digitos(item.cep, 8), item);
    conferirEndereco(grupo);
    avisarCep(grupo, `CEP encontrado pelo endereço: ${valorCep}.`, true);
  }

  /* ---------- "Não sei meu CEP": busca pelo endereço (ViaCEP) ---------- */
  // https://viacep.com.br/ws/{UF}/{cidade}/{rua}/json/ devolve uma lista de endereços.
  // Os campos do painel não têm name e usam data-ignorar-validacao: não são validados nem enviados.
  const CEP_BUSCA_MAX = 10;
  const CEP_BUSCA_VAZIA = 'Não encontramos. Confira a rua ou preencha o endereço manualmente.';
  const contarLetras = (v) => (String(v || '').match(/\p{L}/gu) || []).length;

  function ligarBuscaCep(grupo) {
    const abrir = grupo.querySelector('[data-cep-busca-abrir]');
    const painel = grupo.querySelector('[data-cep-busca]');
    if (!abrir || !painel) return;
    const uf = painel.querySelector('[data-cep-busca-uf]');
    const cidade = painel.querySelector('[data-cep-busca-cidade]');
    const rua = painel.querySelector('[data-cep-busca-rua]');
    const res = painel.querySelector('[data-cep-busca-res]');
    let buscaAtual = 0; // descarta respostas de buscas antigas

    const mensagem = (txt) => {
      res.replaceChildren();
      if (!txt) return;
      const p = document.createElement('p');
      p.className = 'if-hint';
      p.textContent = txt;
      res.appendChild(p);
    };

    function alternar(mostrar) {
      painel.hidden = !mostrar;
      abrir.setAttribute('aria-expanded', String(mostrar));
      if (!mostrar) {
        buscaAtual++;
        mensagem('');
        return;
      }
      // Leva para o painel a UF e a cidade que o cliente já preencheu no endereço
      const ufGrupo = grupo.querySelector('[data-cep="uf"]');
      const cidadeGrupo = grupo.querySelector('[data-cep="localidade"]');
      if (ufGrupo && ufGrupo.value) uf.value = ufGrupo.value;
      if (cidadeGrupo && cidadeGrupo.value.trim()) cidade.value = mascaras.letras(cidadeGrupo.value.trim());
      (!uf.value ? uf : !cidade.value ? cidade : rua).focus();
    }

    function escolher(item) {
      const cep = campoCep(grupo);
      if (cep) {
        cep.value = mascaras.cep(item.cep);
        marcarErro(cep, '');
      }
      preencherEndereco(grupo, item);
      guardarViaCep(grupo, digitos(item.cep, 8), item);
      conferirEndereco(grupo);
      avisarCep(grupo, 'Endereço encontrado. Confira e complete.', true);
      alternar(false);
      const num = grupo.querySelector('[data-mask="num5"]');
      if (num) num.focus();
    }

    function mostrarResultados(lista) {
      const total = lista.length;
      const intro = document.createElement('p');
      intro.className = 'if-hint';
      intro.textContent = total > CEP_BUSCA_MAX
        ? `Mostrando os ${CEP_BUSCA_MAX} primeiros de ${total} endereços. Escolha o seu ou detalhe a rua.`
        : (total === 1 ? 'Encontramos 1 endereço. Escolha para preencher:' : `Encontramos ${total} endereços. Escolha o seu:`);

      const ul = document.createElement('ul');
      ul.className = 'if-cepbusca__lista';
      lista.slice(0, CEP_BUSCA_MAX).forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'if-cepbusca__item';
        const forte = document.createElement('strong');
        forte.textContent = mascaras.cep(item.cep);
        const detalhe = [item.logradouro, item.complemento, item.bairro]
          .map((x) => String(x || '').trim())
          .filter(Boolean)
          .join(', ');
        btn.append(forte, detalhe ? ' ' + detalhe : '');
        btn.addEventListener('click', () => escolher(item));
        const li = document.createElement('li');
        li.appendChild(btn);
        ul.appendChild(li);
      });
      res.replaceChildren(intro, ul);
    }

    async function buscar() {
      const u = uf.value;
      const c = cidade.value.trim();
      const r = rua.value.trim();
      let falta = null;
      if (!u) falta = [uf, 'Escolha a UF.'];
      else if (contarLetras(c) < 3) falta = [cidade, 'Digite pelo menos 3 letras da cidade.'];
      else if (contarLetras(r) < 3) falta = [rua, 'Digite pelo menos 3 letras da rua.'];
      if (falta) {
        mensagem(falta[1]);
        falta[0].focus();
        return;
      }

      const id = ++buscaAtual;
      mensagem('Buscando CEP...');
      const lista = await consultarViaCepEndereco(u, c, r); // null em falha de rede ou CORS
      if (id !== buscaAtual) return; // painel fechado ou nova busca enquanto esta rodava

      if (!lista || !lista.length) mensagem(CEP_BUSCA_VAZIA);
      else mostrarResultados(lista);
    }

    // Usado pelo CEP automático: abre o painel já com a busca feita e a lista para escolher
    grupo._abrirBuscaCep = (u, c, r, lista) => {
      buscaAtual++;
      painel.hidden = false;
      abrir.setAttribute('aria-expanded', 'true');
      uf.value = u;
      cidade.value = mascaras.letras(c);
      rua.value = r;
      mostrarResultados(lista);
    };

    abrir.addEventListener('click', () => alternar(painel.hidden));
    painel.querySelector('[data-cep-busca-buscar]').addEventListener('click', buscar);
    painel.addEventListener('keydown', (e) => {
      // Enter num campo do painel busca o CEP em vez de enviar o formulário
      if (e.key === 'Enter' && e.target.matches('input, select')) {
        e.preventDefault();
        buscar();
      } else if (e.key === 'Escape') {
        alternar(false);
        abrir.focus();
      }
    });
  }

  /* ---------- CNPJá (API aberta) ----------
     Procura os alvos (data-cnpja-alvo) e o aviso (data-cnpja-status) no mesmo formulário do campo.
     Os campos preenchidos ficam sempre editáveis. Só preenche se o campo estiver vazio
     ou ainda com o valor que a própria busca colocou (não apaga o que o cliente digitou). */
  function preencherSeLivre(campo, valor) {
    if (!campo || !valor) return false;
    const atual = campo.value.trim();
    if (atual && atual !== campo.dataset.cnpjaValor) return false;
    campo.value = valor;
    campo.dataset.cnpjaValor = valor;
    marcarErro(campo, '');
    return true;
  }

  async function buscarCnpj(input, form) {
    const cnpj = digitos(input.value, 14);
    if (cnpj.length !== 14 || !cnpjValido(cnpj)) return;
    const razao = form.querySelector('[data-cnpja-alvo="razao"]');
    const fantasia = form.querySelector('[data-cnpja-alvo="fantasia"]');
    // Já buscou este CNPJ (ex.: tecla extra que a máscara descartou): não repete a consulta
    if (!razao || input.dataset.cnpjaBuscado === cnpj) return;
    input.dataset.cnpjaBuscado = cnpj;
    // Aviso: primeiro o do próprio campo; se não houver, o primeiro do formulário
    const caixa = input.closest('.if-field');
    const dica = (caixa && caixa.querySelector('[data-cnpja-status]')) || form.querySelector('[data-cnpja-status]');
    const avisar = (msg, ok) => {
      if (!dica) return;
      dica.hidden = false;
      dica.className = ok ? 'if-hint if-hint--ok' : 'if-hint';
      dica.textContent = msg;
    };

    avisar('Buscando a razão social...');
    let j = null;
    try {
      const r = await fetch(`https://open.cnpja.com/office/${cnpj}`);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      j = await r.json();
      if (!(j && j.company && j.company.name)) throw new Error('resposta sem razão social');
    } catch (e) {
      console.warn('CNPJá: falha ao buscar o CNPJ ' + cnpj, e); // rede, CORS ou limite da API
      j = null;
      delete input.dataset.cnpjaBuscado; // permite tentar de novo
    }
    // O cliente trocou o documento enquanto a busca rodava: ignora a resposta antiga
    if (digitos(input.value, 14) !== cnpj) return;

    if (!j) {
      avisar('Não foi possível buscar agora. Digite a razão social.');
      return;
    }
    const preencheu = preencherSeLivre(razao, j.company.name);
    preencherSeLivre(fantasia, j.alias);
    if (preencheu) avisar('Razão social preenchida pelo CNPJ. Confira.', true);
    else avisar('Mantivemos o nome que você digitou.');
  }

  /* ---------- Senha ---------- */
  function ligarSenha(form) {
    form.querySelectorAll('.if-eye').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = btn.parentElement.querySelector('input');
        const mostrar = input.type === 'password';
        input.type = mostrar ? 'text' : 'password';
        btn.setAttribute('aria-pressed', String(mostrar));
        btn.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha');
      });
    });

    const senha = form.querySelector('[data-valida="senha"]');
    const conf = form.querySelector('[data-valida="confirma"]');
    const ok = form.querySelector('[data-senha-ok]');
    if (!senha) return;

    // Atualiza a lista de regras (✓) a cada tecla
    const checar = () => {
      const { faltando, igualA } = analisarSenha(senha, form);
      form.querySelectorAll('[data-regra]').forEach((li) => {
        const id = li.dataset.regra;
        const cumprida = id === 'diferente' ? Boolean(senha.value) && !igualA : !faltando.includes(id);
        li.classList.toggle('is-ok', cumprida);
      });
      if (conf && conf.value) {
        marcarErro(conf, conf.value === senha.value ? '' : 'As senhas não conferem.');
        if (ok) ok.hidden = conf.value !== senha.value;
      } else if (ok) ok.hidden = true;
    };
    senha.addEventListener('input', checar);
    if (conf) conf.addEventListener('input', checar);

    // Mudou o e-mail ou o nome: reavalia a regra "diferente" e o erro da senha
    camposProibidos(senha, form).forEach(({ campo }) => {
      campo.addEventListener('input', () => {
        checar();
        if (senha.value) marcarErro(senha, erroDoCampo(senha, form));
      });
    });
  }

  /* ---------- Contador de caracteres ---------- */
  function ligarContadores(form) {
    form.querySelectorAll('[data-contador]').forEach((campo) => {
      const max = Number(campo.getAttribute('maxlength'));
      const p = document.createElement('p');
      p.className = 'if-count';
      p.setAttribute('aria-live', 'polite');
      campo.insertAdjacentElement('afterend', p);
      const alerta = Number(campo.dataset.contadorAlerta) || 0;
      const atualizar = () => {
        const n = campo.value.length;
        p.textContent = `${n}/${max}`;
        p.classList.toggle('is-limite', alerta > 0 && n >= alerta);
      };
      campo.addEventListener('input', atualizar);
      atualizar();
    });
  }

  /* ---------- Anexos (input[type=file]) ----------
     HTML: input.if-file__input[multiple] + label.if-drop (área de soltar, sempre visível)
     + ul.if-files (arquivos escolhidos) + p.if-files__count ("2 de 5 arquivos").
     Valida cada arquivo: extensão pelo accept do input, tamanho, duplicado (nome + tamanho) e limite. */
  const ARQUIVOS_MAX = 5; // por campo
  const ARQUIVO_MAX_MB = 10;
  const ARQUIVO_MAX = ARQUIVO_MAX_MB * 1024 * 1024;

  function formatarTamanho(bytes) {
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
    return (bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB';
  }

  function formatoAceito(arquivo, accept) {
    const regras = String(accept || '').split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
    if (!regras.length) return true;
    const nome = arquivo.name.toLowerCase();
    const tipo = (arquivo.type || '').toLowerCase();
    return regras.some((r) => {
      if (r.startsWith('.')) return nome.endsWith(r);
      if (r.endsWith('/*')) return tipo.startsWith(r.slice(0, -1));
      return tipo === r;
    });
  }

  const ICONE_DOC = '<svg class="if-files__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/></svg>';

  function ligarArquivo(input) {
    const caixa = input.closest('.if-field') || input.parentElement;
    const drop = caixa.querySelector('.if-drop');
    const lista = caixa.querySelector('.if-files');
    const contador = caixa.querySelector('.if-files__count');
    if (!drop || !lista) return;
    const textoDrop = drop.querySelector('.if-drop__text');
    const textoOriginal = textoDrop ? textoDrop.innerHTML : '';
    const max = input.multiple ? ARQUIVOS_MAX : 1;
    let arquivos = []; // fonte da verdade: input.files é remontado a partir daqui
    const chave = (a) => a.name + '|' + a.size;
    const cheio = () => arquivos.length >= max;

    // Monta um DataTransfer novo com todos os arquivos, para o envio levar a lista inteira
    function sincronizar() {
      const dt = new DataTransfer();
      arquivos.forEach((a) => dt.items.add(a));
      input.value = ''; // permite escolher de novo um arquivo removido
      input.files = dt.files;
    }

    function itemDe(arquivo, i) {
      const li = document.createElement('li');
      li.className = 'if-files__item';
      li.innerHTML = ICONE_DOC
        + '<span class="if-files__info"><span class="if-files__name"></span><span class="if-files__size"></span></span>'
        + '<button type="button" class="if-files__remove">Remover</button>';
      const nome = li.querySelector('.if-files__name');
      nome.textContent = arquivo.name;
      nome.title = arquivo.name;
      li.querySelector('.if-files__size').textContent = formatarTamanho(arquivo.size);
      const btn = li.querySelector('.if-files__remove');
      btn.setAttribute('aria-label', 'Remover ' + arquivo.name);
      btn.dataset.indice = String(i);
      return li;
    }

    function desenhar() {
      lista.replaceChildren(...arquivos.map(itemDe));
      lista.hidden = !arquivos.length;
      if (contador) {
        contador.hidden = !arquivos.length;
        contador.textContent = `${arquivos.length} de ${max} ${max > 1 ? 'arquivos' : 'arquivo'}`;
      }
      const lotado = cheio();
      drop.classList.toggle('is-cheia', lotado);
      if (lotado) input.setAttribute('aria-disabled', 'true');
      else input.removeAttribute('aria-disabled');
      if (textoDrop) {
        if (lotado) textoDrop.textContent = `Limite de ${max} ${max > 1 ? 'arquivos atingido' : 'arquivo atingido'}`;
        else textoDrop.innerHTML = textoOriginal;
      }
    }

    // Junta os arquivos novos aos que já estão na lista; os válidos entram, os outros viram erro
    function adicionar(novos) {
      const erros = [];
      const vistos = new Set(arquivos.map(chave));
      novos.forEach((a) => {
        let erro = '';
        if (!formatoAceito(a, input.accept)) erro = 'formato não aceito.';
        else if (a.size > ARQUIVO_MAX) erro = `passa de ${ARQUIVO_MAX_MB} MB.`;
        else if (vistos.has(chave(a))) erro = 'arquivo já adicionado.';
        else if (arquivos.length >= max) erro = `limite de ${max} arquivos atingido.`;
        if (erro) { erros.push(`${a.name}: ${erro}`); return; }
        vistos.add(chave(a));
        arquivos.push(a);
      });
      sincronizar();
      desenhar();
      marcarErro(input, erros.join('\n'));
    }

    // Lista cheia: não abre a janela de arquivos (o clique no label chega aqui)
    input.addEventListener('click', (e) => {
      if (cheio()) e.preventDefault();
    });

    input.addEventListener('change', () => {
      const novos = Array.from(input.files || []);
      // Janela cancelada (alguns navegadores esvaziam o input): devolve a lista atual
      if (!novos.length) { sincronizar(); return; }
      adicionar(novos);
    });

    drop.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (input.disabled || cheio()) { e.dataTransfer.dropEffect = 'none'; return; }
      e.dataTransfer.dropEffect = 'copy';
      drop.classList.add('is-over');
    });
    drop.addEventListener('dragleave', (e) => {
      if (!drop.contains(e.relatedTarget)) drop.classList.remove('is-over');
    });
    drop.addEventListener('drop', (e) => {
      e.preventDefault();
      drop.classList.remove('is-over');
      const novos = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
      if (!novos.length || input.disabled) return;
      adicionar(novos);
    });

    lista.addEventListener('click', (e) => {
      const btn = e.target.closest('.if-files__remove');
      if (!btn) return;
      const i = Number(btn.dataset.indice);
      arquivos.splice(i, 1);
      sincronizar();
      desenhar();
      marcarErro(input, '');
      // Foco: o próximo "Remover" (que agora ocupa a mesma posição) ou a área de soltar
      const proximo = lista.querySelectorAll('.if-files__remove')[i];
      (proximo || input).focus();
    });

    // Voltar no navegador pode restaurar arquivos no input: passam pela mesma validação
    if (input.files && input.files.length) adicionar(Array.from(input.files));
  }

  // Arquivo solto fora da área de soltar: evita que o navegador abra o arquivo e o formulário se perca
  ['dragover', 'drop'].forEach((tipo) => {
    window.addEventListener(tipo, (e) => {
      const temArquivo = e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
      if (temArquivo && !(e.target.closest && e.target.closest('.if-drop'))) {
        e.preventDefault();
        if (tipo === 'dragover') e.dataTransfer.dropEffect = 'none';
      }
    });
  });

  /* ---------- Inicialização ---------- */
  function iniciar(form) {
    form.noValidate = true;

    form.addEventListener('input', (e) => {
      const c = e.target;
      const m = c.dataset.mask;
      if (m && mascaras[m]) {
        const antes = c.value;
        const depois = mascaras[m](antes);
        if (depois !== antes) {
          if (m === 'letras' || m === 'ie') {
            // Mantém o cursor no lugar ao remover um caractere no meio do texto
            const pos = Math.max(0, (c.selectionStart || 0) - (antes.length - depois.length));
            c.value = depois;
            c.setSelectionRange(pos, pos);
          } else c.value = depois;
        }
      }
      if (m === 'doc') {
        const tipo = form.querySelector('[name="doc_tipo"]');
        const n = digitos(c.value, 14).length;
        if (tipo) tipo.value = n > 11 ? 'cnpj' : (n ? 'cpf' : '');
        const caixa = c.closest('.if-field');
        const dica = caixa.querySelector('[data-doc-status]');
        if (dica) dica.textContent = n > 11 ? 'Empresa' : (n ? 'Pessoa física' : 'Informe o documento de quem está comprando.');
        // O aviso do CNPJá some quando o documento deixa de ser um CNPJ completo
        const dicaCnpja = caixa.querySelector('[data-cnpja-status]');
        if (dicaCnpja && n < 14) dicaCnpja.hidden = true;
      }
      if (m === 'cep') {
        const grupo = c.closest('[data-cep-grupo]');
        if (grupo) {
          const cep = digitos(c.value, 8);
          grupo._cepAutoChave = ''; // mexeu no CEP: a busca pelo endereço pode rodar de novo
          // CEP mudou: o retorno guardado deixa de valer e os erros de conferência somem
          if (grupo._viacep && grupo._viacep.cep !== cep) {
            grupo._viacep = null;
            conferirEndereco(grupo);
          }
        }
        if (digitos(c.value, 8).length === 8 && c.hasAttribute('data-viacep')) buscarCep(c);
      }
      if (c.hasAttribute('data-cnpja')) {
        if (digitos(c.value, 14).length === 14) buscarCnpj(c, form);
        else delete c.dataset.cnpjaBuscado; // apagou um número: ao completar de novo, busca outra vez
      }
      if (c.getAttribute('aria-invalid') === 'true') marcarErro(c, erroDoCampo(c, form));
      atualizarCondicionais(form);
    });

    form.addEventListener('change', (e) => {
      const alvo = e.target;
      if (alvo.type === 'checkbox' && alvo.id && form.querySelector(`[data-isento="${alvo.id}"]`)) aplicarIsento(alvo);
      // Radio: o erro fica no primeiro do grupo; escolher qualquer opção apaga o erro
      if (alvo.type === 'radio') {
        const primeiro = form.querySelector(`input[type="radio"][name="${alvo.name}"]`);
        if (primeiro && primeiro.getAttribute('aria-invalid') === 'true') marcarErro(primeiro, erroDoCampo(primeiro, form));
      }
      atualizarCondicionais(form);
      const grupo = e.target.closest('[data-cep-grupo]');
      if (grupo && e.target.matches('[data-cep="uf"]')) agendarCepPorEndereco(grupo);
    });

    form.addEventListener('focusout', (e) => {
      const c = e.target;
      if (!c.matches('input, select, textarea') || c.type === 'radio' || c.type === 'file' || c.hasAttribute('data-ignorar-validacao')) return;
      // Nome de pessoa: guarda a versão limpa (sem espaços nas pontas nem duplos)
      if (c.dataset.valida === 'nome') {
        const limpo = limparNome(c.value);
        if (limpo !== c.value) c.value = limpo;
      }
      if (c.value || c.getAttribute('aria-invalid') === 'true') marcarErro(c, erroDoCampo(c, form));

      // Endereço: confere com o CEP e, sem CEP, tenta achar o CEP pela rua, cidade e UF
      const grupo = c.closest('[data-cep-grupo]');
      if (grupo && c.matches('[data-cep="logradouro"], [data-cep="localidade"], [data-cep="uf"]')) {
        conferirEndereco(grupo);
        if (!c.matches('[data-cep="uf"]')) agendarCepPorEndereco(grupo); // a UF dispara no change
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form._conferindo) return; // envio já em andamento

      // CEP completo sem retorno guardado: consulta antes de validar (falha de rede não bloqueia)
      const pendentes = Array.from(form.querySelectorAll('[data-cep-grupo]')).filter((g) => {
        const campo = campoCep(g);
        const cep = campo && !campo.disabled ? digitos(campo.value, 8) : '';
        return cep.length === 8 && !(g._viacep && g._viacep.cep === cep);
      });
      if (pendentes.length) {
        const botao = form.querySelector('[type="submit"]');
        const texto = botao ? botao.textContent : '';
        form._conferindo = true;
        if (botao) { botao.disabled = true; botao.textContent = 'Conferindo o endereço...'; }
        try {
          await Promise.all(pendentes.map(atualizarViaCep));
        } finally {
          form._conferindo = false;
          if (botao) { botao.disabled = false; botao.textContent = texto; }
        }
      }

      let primeiro = null;
      const vistos = new Set();
      form.querySelectorAll('input, select, textarea').forEach((c) => {
        if (c.hasAttribute('data-ignorar-validacao')) return; // ex.: painel "Não sei meu CEP"
        if (c.type === 'radio') {
          if (vistos.has(c.name)) return;
          vistos.add(c.name);
        }
        const msg = erroDoCampo(c, form);
        marcarErro(c, msg);
        if (msg && !primeiro) primeiro = c;
      });
      const aviso = form.querySelector('[data-aviso]');
      if (primeiro) {
        if (aviso) { aviso.hidden = false; aviso.className = 'if-alert if-alert--err'; aviso.textContent = 'Confira os campos marcados em vermelho.'; }
        primeiro.focus();
        return;
      }
      if (aviso) aviso.hidden = true;
      // Bis2Bis: aqui entra o envio real (Magento / Cart2Quote).
      form.dispatchEvent(new CustomEvent('if:valido', { bubbles: true }));
    });

    ligarSenha(form);
    ligarContadores(form);
    form.querySelectorAll('input[type="file"]').forEach(ligarArquivo);
    form.querySelectorAll('[data-cep-grupo]').forEach(ligarBuscaCep);
    atualizarCondicionais(form);
    // "Isento" já marcado ao carregar (ex.: voltar no navegador): aplica o estado no campo
    form.querySelectorAll('[data-isento]').forEach((campo) => {
      const chk = document.getElementById(campo.dataset.isento);
      if (chk && chk.checked) aplicarIsento(chk);
    });
  }

  document.querySelectorAll('form[data-if-form]').forEach(iniciar);

  /* ---------- Demonstração de sucesso (remover na integração) ---------- */
  document.addEventListener('if:valido', (e) => {
    const form = e.target;
    const sucesso = document.getElementById(form.dataset.sucesso || '');
    if (sucesso) {
      form.hidden = true;
      sucesso.hidden = false;
      sucesso.focus();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
})();
