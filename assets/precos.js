/* Gere Vendas: fonte única de preços e configurador da seção de preços.
   Usado pela LP principal (/) e pela página de parceiros (/parceiros/v4).
   Os preços-base são mensais (R$, sem desconto). O desconto do período é
   calculado aqui; planos sob consulta não têm preço nem cálculo.
   A LP principal mostra só a contratação direta; o seletor de tipo
   (direta/V4) aparece apenas quando a página passa mostrarTipo: true. */
(function () {
  'use strict';

  // Desconto (%) por período, em meses.
  var DESCONTO = { 1: 0, 3: 10, 6: 15, 12: 20 };

  // Preço-base mensal (R$). Equipe: 3, 6 ou 10 usuários. Acima de 10 usuários, sob consulta.
  var PRECOS = {
    crm: {
      v4: { 3: 329, 6: 419, 10: 549 },
      direta: { 3: 399, 6: 509, 10: 649 }
    },
    sdra: {
      v4: {
        500: { 3: 800, 6: 890, 10: 1020 },
        1000: { 3: 1090, 6: 1180, 10: 1310 },
        1500: { 3: 1390, 6: 1480, 10: 1610 },
        2500: { 3: 1990, 6: 2080, 10: 2210 }
      },
      direta: {
        500: { 3: 990, 6: 1100, 10: 1240 },
        1000: { 3: 1290, 6: 1400, 10: 1540 },
        1500: { 3: 1590, 6: 1700, 10: 1840 },
        2500: { 3: 2290, 6: 2400, 10: 2540 }
      }
    }
  };

  var PRODUTOS = [
    { id: 'crm', label: 'Só CRM', sub: 'Funil, inbox e relatórios', nome: 'Só CRM' },
    { id: 'sdra', label: 'CRM + SDRA', sub: 'Com agente SDR de IA', nome: 'CRM + SDRA' }
  ];
  var TIPOS = [
    { id: 'direta', label: 'Contratação direta' },
    { id: 'v4', label: 'Cliente V4' }
  ];
  var PERIODOS = [
    { id: 1, label: 'Mensal', sub: 'Sem desconto', nome: 'mensal' },
    { id: 3, label: 'Trimestral', sub: 'Economize 10%', nome: 'trimestral' },
    { id: 6, label: 'Semestral', sub: 'Economize 15%', nome: 'semestral' },
    { id: 12, label: 'Anual', sub: 'Economize 20%', nome: 'anual', destaque: 'Maior economia' }
  ];
  var EQUIPES = [
    { id: 3, label: 'Até 3 usuários', plano: 'Essencial', resumo: 'Até 3 usuários' },
    { id: 6, label: 'Até 6 usuários', plano: 'Crescimento', resumo: 'Até 6 usuários' },
    { id: 10, label: 'Até 10 usuários', plano: 'Equipe', resumo: 'Até 10 usuários' },
    { id: 'empresarial', label: '11 ou mais', sub: 'Sob consulta', plano: 'Empresarial', resumo: '11 usuários ou mais' }
  ];
  // Como o contrato com compromisso é cobrado. Validar com o comercial antes de publicar.
  var COBRANCA = 'Mensal, durante o contrato';
  var LEADS = [
    { id: 500, label: 'Até 500' },
    { id: 1000, label: 'Até 1.000' },
    { id: 1500, label: 'Até 1.500' },
    { id: 2500, label: 'Até 2.500' },
    { id: 'acima', label: 'Acima de 2.500', sub: 'Sob consulta' }
  ];

  function precoBase(o) {
    if (o.equipe === 'empresarial') return null;
    if (o.produto === 'crm') return PRECOS.crm[o.tipo][o.equipe];
    if (o.leads === 'acima') return null;
    return PRECOS.sdra[o.tipo][o.leads][o.equipe];
  }

  // Cotação em centavos. { sobConsulta: true } quando não há preço publicado.
  function cotar(o) {
    var base = precoBase(o);
    if (base == null) return { sobConsulta: true };
    var baseCentavos = Math.round(base * 100);
    var desconto = DESCONTO[o.meses];
    var centavos = Math.round(baseCentavos * (100 - desconto) / 100);
    return { sobConsulta: false, baseCentavos: baseCentavos, centavos: centavos, desconto: desconto, economiaMes: baseCentavos - centavos };
  }

  function valor(centavos) {
    return (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function brl(centavos) { return 'R$ ' + valor(centavos); }

  function achar(lista, id) {
    for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i];
    return null;
  }
  function linkWhatsApp(base, texto) {
    if (!base) return '#';
    return base + (base.indexOf('?') === -1 ? '?' : '&') + 'text=' + encodeURIComponent(texto);
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  var CHECK = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"></path></svg>';
  var SETA = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>';

  var contador = 0;

  function grupo(pref, nome, titulo, opcoes, atual, colunas) {
    var h = '<fieldset class="gvp-group" data-grupo="' + nome + '"><legend class="gvp-legend">' + titulo + '</legend>';
    h += '<div class="gvp-seg gvp-cols-' + colunas + '">';
    for (var i = 0; i < opcoes.length; i++) {
      var op = opcoes[i];
      var id = pref + '-' + nome + '-' + op.id;
      h += '<label class="gvp-opt' + (op.destaque ? ' gvp-opt-best' : '') + '" for="' + id + '">';
      h += '<input type="radio" id="' + id + '" name="' + pref + '-' + nome + '" value="' + op.id + '"' + (String(op.id) === String(atual) ? ' checked' : '') + '>';
      h += '<span class="gvp-opt-box">';
      if (op.destaque) h += '<em class="gvp-flag">' + op.destaque + '</em>';
      h += '<b>' + op.label + '</b>' + (op.sub ? '<small>' + op.sub + '</small>' : '') + '</span></label>';
    }
    return h + '</div></fieldset>';
  }

  function montar(el, opcoes) {
    if (!el) return;
    opcoes = opcoes || {};
    var urls = opcoes.urls || {};
    var pref = 'gvp' + (++contador);
    var estado = {
      produto: opcoes.produto || 'crm',
      tipo: opcoes.mostrarTipo && opcoes.tipo === 'v4' ? 'v4' : 'direta',
      meses: opcoes.meses || 1,
      equipe: 3,
      leads: 500
    };

    el.classList.add('gvp');
    el.innerHTML =
      '<div class="gvp-controls">' +
      grupo(pref, 'produto', 'Produto', PRODUTOS, estado.produto, 2) +
      (opcoes.mostrarTipo ? grupo(pref, 'tipo', 'Tipo de contratação', TIPOS, estado.tipo, 2) : '') +
      grupo(pref, 'equipe', 'Quantidade de usuários', EQUIPES, estado.equipe, 4) +
      grupo(pref, 'leads', 'Leads atendidos por mês', LEADS, estado.leads, 5) +
      grupo(pref, 'meses', 'Prazo do contrato', PERIODOS, estado.meses, 4) +
      '</div>' +
      '<div class="gvp-result" aria-live="polite" aria-atomic="true"></div>';

    var resultado = el.querySelector('.gvp-result');
    var grupoLeads = el.querySelector('[data-grupo="leads"]');

    function ler(nome, v) {
      if (nome === 'produto' || nome === 'tipo') return v;
      if (v === 'empresarial' || v === 'acima') return v;
      return Number(v);
    }

    el.addEventListener('change', function (ev) {
      var alvo = ev.target;
      if (!alvo || alvo.type !== 'radio') return;
      var nome = alvo.name.slice(pref.length + 1);
      estado[nome] = ler(nome, alvo.value);
      desenhar();
    });
    el.addEventListener('click', function (ev) {
      var botao = ev.target.closest && ev.target.closest('[data-ir-anual]');
      if (!botao) return;
      var radio = document.getElementById(pref + '-meses-12');
      if (radio) { radio.checked = true; estado.meses = 12; desenhar(); radio.focus(); }
    });

    // A simulação em texto: usada no resumo e na mensagem do WhatsApp.
    // Leads só entram quando o produto é CRM + SDRA.
    function simulacao() {
      var sdra = estado.produto === 'sdra';
      var c = cotar(estado);
      var leads = achar(LEADS, estado.leads);
      return {
        sdra: sdra,
        c: c,
        produto: achar(PRODUTOS, estado.produto),
        equipe: achar(EQUIPES, estado.equipe),
        periodo: achar(PERIODOS, estado.meses),
        leadsTexto: !sdra ? null : (estado.leads === 'acima' ? 'Acima de 2.500 por mês' : leads.label + ' por mês'),
        totalCentavos: c.sobConsulta ? null : c.centavos * estado.meses
      };
    }

    function mensagem(s) {
      var l = ['Olá! Simulei um plano no site do Gere Vendas e quero falar sobre ele:'];
      l.push('• Produto: ' + s.produto.nome);
      l.push('• Usuários: ' + s.equipe.resumo.toLowerCase());
      if (s.sdra) l.push('• Leads atendidos: ' + s.leadsTexto.toLowerCase());
      l.push('• Prazo: ' + s.periodo.nome);
      if (s.c.sobConsulta) l.push('• Valor: sob consulta');
      else {
        l.push('• Valor mensal: ' + brl(s.c.centavos));
        if (estado.meses > 1) l.push('• Total do contrato: ' + brl(s.totalCentavos) + ' em ' + estado.meses + ' meses');
      }
      return l.join('\n');
    }

    function desenhar() {
      grupoLeads.hidden = estado.produto !== 'sdra';
      var s = simulacao();
      var c = s.c;
      var v4 = estado.tipo === 'v4';

      var h = '<div class="gvp-head"><span class="gvp-eyebrow">' + s.produto.label + (v4 ? ' · Cliente V4' : '') + '</span>';
      h += '<b class="gvp-plan">' + s.equipe.plano + '</b></div>';

      if (c.sobConsulta) {
        h += '<div class="gvp-price gvp-price-custom"><span class="gvp-amount">Sob consulta</span></div>';
        h += '<p class="gvp-line">' + (estado.equipe === 'empresarial'
          ? 'Para equipes a partir de 11 usuários, montamos a proposta com você.'
          : 'Para mais de 2.500 leads atendidos por mês, montamos a proposta com você.') + '</p>';
      } else {
        h += '<div class="gvp-price">';
        if (c.desconto > 0) h += '<span class="gvp-was"><s aria-label="De ' + brl(c.baseCentavos) + ' por mês">' + brl(c.baseCentavos) + '</s><em class="gvp-save">Economize ' + c.desconto + '%</em></span>';
        h += '<span class="gvp-now"><span class="gvp-cur">R$</span><span class="gvp-amount">' + valor(c.centavos) + '</span><span class="gvp-unit">/mês</span></span></div>';
        h += '<p class="gvp-line">' + (c.desconto > 0
          ? 'Valor mensal no contrato ' + s.periodo.nome + '. Você economiza ' + brl(c.economiaMes) + ' por mês.'
          : 'Valor mensal, sem compromisso de prazo.') + '</p>';
        if (estado.meses !== 12) {
          var anual = cotar({ produto: estado.produto, tipo: estado.tipo, meses: 12, equipe: estado.equipe, leads: estado.leads });
          h += '<button type="button" class="gvp-nudge" data-ir-anual>No contrato anual: <b>' + brl(anual.centavos) + '/mês</b>, 20% de economia</button>';
        }
      }

      var linhas = [['Produto', s.produto.nome], ['Usuários', s.equipe.resumo]];
      if (s.sdra) linhas.push(['Leads atendidos', s.leadsTexto]);
      linhas.push(['Valor mensal', c.sobConsulta ? 'Sob consulta' : brl(c.centavos)]);
      linhas.push(['Prazo', s.periodo.label]);
      if (!c.sobConsulta && estado.meses > 1) {
        linhas.push(['Total do contrato', brl(s.totalCentavos)]);
        linhas.push(['Cobrança', COBRANCA]);
      }
      h += '<dl class="gvp-summary">';
      for (var j = 0; j < linhas.length; j++) h += '<div><dt>' + linhas[j][0] + '</dt><dd>' + esc(linhas[j][1]) + '</dd></div>';
      h += '</dl>';

      if (v4) {
        var hrefV4 = urls.v4 || '#';
        h += '<a class="gvp-cta" href="' + esc(hrefV4) + '"' + (/^https?:/.test(hrefV4) ? ' target="_blank" rel="noopener"' : '') + '>Ativar condição V4 ' + SETA + '</a>';
      } else {
        h += '<a class="gvp-cta" data-falar-plano href="' + esc(linkWhatsApp(urls.whatsapp, mensagem(s))) + '" target="_blank" rel="noopener">Falar sobre este plano ' + SETA + '</a>';
      }

      var itens = [];
      itens.push('Todos os recursos do CRM');
      itens.push('Inbox de WhatsApp, funil e tarefas');
      itens.push('Automações, relatórios e atribuição');
      if (s.sdra) {
        itens.push(estado.leads === 'acima' ? 'Agente SDR com IA no volume que você precisa' : 'Agente SDR com IA: ' + achar(LEADS, estado.leads).label.toLowerCase() + ' leads atendidos/mês');
        itens.push('Atendimento da IA incluso na faixa de leads');
      }
      h += '<ul class="gvp-list">';
      for (var i = 0; i < itens.length; i++) h += '<li>' + CHECK + '<span>' + esc(itens[i]) + '</span></li>';
      h += '</ul>';
      if (v4) h += '<p class="gvp-foot">Condição para clientes de unidades V4 participantes, confirmada com a unidade antes de qualquer cobrança.</p>';

      resultado.innerHTML = h;
    }

    desenhar();
  }

  window.GVPrecos = { DESCONTO: DESCONTO, PRECOS: PRECOS, cotar: cotar, brl: brl, montar: montar };
})();
