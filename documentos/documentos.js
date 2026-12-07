// Documentos do Espaço Serena: plano de cuidados e termo de responsabilidade.
// Tudo roda no navegador. Nada é salvo nem enviado: o PDF sai pela impressão
// do próprio navegador ("Salvar como PDF"), com o nome da cliente no arquivo.
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var abaAtual = 'plano';
  var assinaturas = { cliente: null, barbara: null };

  // ---------- datas ----------
  function hojeISO() {
    var d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }
  function partes(iso) {
    var p = (iso || hojeISO()).split('-');
    return { a: p[0], m: p[1], d: p[2] };
  }
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function dataCurta(iso) { var p = partes(iso); return p.d + '/' + p.m + '/' + p.a; }
  function dataLonga(iso) { var p = partes(iso); return parseInt(p.d, 10) + ' de ' + MESES[parseInt(p.m, 10) - 1] + ' de ' + p.a; }

  // ---------- CPF ----------
  function mascaraCpf(v) {
    var n = v.replace(/\D/g, '').slice(0, 11);
    if (n.length > 9) return n.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, '$1.$2.$3-$4');
    if (n.length > 6) return n.replace(/(\d{3})(\d{3})(\d{1,3})/, '$1.$2.$3');
    if (n.length > 3) return n.replace(/(\d{3})(\d{1,3})/, '$1.$2');
    return n;
  }

  // ---------- tratamentos ----------
  function novoTratamento(focar) {
    var frag = $('#modelo-tratamento').content.cloneNode(true);
    var el = frag.querySelector('.trat');
    $('#tratamentos').appendChild(frag);
    numerar();
    if (focar !== false) $('[data-c="nome"]', el).focus();
    atualizar();
  }
  function numerar() {
    $$('#tratamentos .trat').forEach(function (t, i) { $('.trat-num', t).textContent = 'Tratamento ' + (i + 1); });
  }

  // ---------- prévia ----------
  function valor(id) { return $('#' + id).value.trim(); }

  function preencher(chave, texto, vazio) {
    $$('[data-v="' + chave + '"]').forEach(function (el) { el.textContent = texto || vazio || ''; });
  }

  function mostrarSecao(nome, temConteudo) {
    var sec = $('[data-sec="' + nome + '"]');
    if (sec) sec.classList.toggle('vazio', !temConteudo);
  }

  function atualizar() {
    var nome = valor('nome');
    var cpf = valor('cpf');
    var iso = $('#data').value || hojeISO();

    preencher('nome', nome, 'Nome da cliente');
    preencher('cpf', cpf, '___.___.___-__');
    preencher('data-curta', dataCurta(iso));
    preencher('data-longa', dataLonga(iso));
    preencher('nome-cpf', nome ? (nome + (cpf ? ' · CPF ' + cpf : '')) : '');

    ['objetivo', 'avaliacao', 'cuidados', 'retorno'].forEach(function (id) {
      var v = valor(id);
      preencher(id, v);
      mostrarSecao(id, !!v);
    });

    var lista = $('#doc-trat');
    lista.textContent = '';
    $$('#tratamentos .trat').forEach(function (t) {
      var n = $('[data-c="nome"]', t).value.trim();
      var q = $('[data-c="quando"]', t).value.trim();
      var o = $('[data-c="obs"]', t).value.trim();
      if (!n && !q && !o) return;
      var li = document.createElement('li');
      [['t-nome', n], ['t-quando', q], ['t-obs', o]].forEach(function (par) {
        if (!par[1]) return;
        var s = document.createElement('span');
        s.className = par[0];
        s.textContent = par[1];
        li.appendChild(s);
      });
      lista.appendChild(li);
    });
    mostrarSecao('tratamentos', lista.children.length > 0);

    ['cliente', 'barbara'].forEach(function (quem) {
      var img = $('[data-img="' + quem + '"]');
      if (assinaturas[quem]) { img.src = assinaturas[quem]; img.hidden = false; }
      else { img.removeAttribute('src'); img.hidden = true; }
    });

    atualizarFichas();
  }

  // ---------- abas ----------
  function trocarAba(aba) {
    abaAtual = aba;
    $$('.aba').forEach(function (b) {
      var ativa = b.getAttribute('data-aba') === aba;
      b.classList.toggle('ativa', ativa);
      b.setAttribute('aria-selected', ativa ? 'true' : 'false');
    });
    $$('[data-form]').forEach(function (f) { f.hidden = f.getAttribute('data-form') !== aba; });
    $$('[data-doc]').forEach(function (d) { d.hidden = d.getAttribute('data-doc') !== aba; });
    if (aba === 'termo') prepararCanvas();
  }

  // ---------- assinatura ----------
  function prepararCanvas() {
    $$('canvas[data-assina]').forEach(function (c) {
      if (c.dataset.pronto) return;
      var largura = c.clientWidth;
      if (!largura) return;
      var dpr = window.devicePixelRatio || 1;
      c.width = Math.round(largura * dpr);
      c.height = Math.round(150 * dpr);
      var ctx = c.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1f1d1e';
      c.dataset.pronto = '1';

      var desenhando = false, ultimo = null, tracou = false;
      function ponto(e) { var r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      c.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        c.setPointerCapture(e.pointerId);
        desenhando = true; ultimo = ponto(e);
        ctx.beginPath(); ctx.arc(ultimo.x, ultimo.y, 1.1, 0, Math.PI * 2); ctx.fillStyle = '#1f1d1e'; ctx.fill();
        tracou = true;
      });
      c.addEventListener('pointermove', function (e) {
        if (!desenhando) return;
        var p = ponto(e);
        ctx.beginPath(); ctx.moveTo(ultimo.x, ultimo.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        ultimo = p;
      });
      function fim() {
        if (!desenhando) return;
        desenhando = false;
        if (tracou) { assinaturas[c.getAttribute('data-assina')] = recortar(c); atualizar(); }
      }
      c.addEventListener('pointerup', fim);
      c.addEventListener('pointercancel', fim);
    });
  }

  // Corta o espaço em branco em volta da assinatura, pra ela ficar do tamanho certo no PDF.
  function recortar(c) {
    var ctx = c.getContext('2d');
    var d = ctx.getImageData(0, 0, c.width, c.height).data;
    var x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (var y = 0; y < c.height; y++) {
      for (var x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] > 0) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    var m = 8;
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m);
    x1 = Math.min(c.width - 1, x1 + m); y1 = Math.min(c.height - 1, y1 + m);
    var out = document.createElement('canvas');
    out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }

  function limparAssinatura(quem) {
    var c = $('canvas[data-assina="' + quem + '"]');
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
    assinaturas[quem] = null;
    atualizar();
  }

  // ---------- fichas de aplicação: rosto para marcar os pontos ----------
  // O lado esquerdo da imagem é o lado direito da cliente.
  var MUSCULOS = ['Frontal', 'Prócero', 'Corrugador D', 'Corrugador E', 'Orbicular do olho D', 'Orbicular do olho E',
    'Nasal', 'Depressor do septo nasal', 'Orbicular da boca', 'Depressor do ângulo da boca', 'Mentoniano', 'Platisma', 'Outra região'];
  var REGIOES_US = [
    ['palp-sup', 'Pálpebra superior', ['2,0', '1,5']],
    ['palp-inf', 'Pálpebra inferior', ['2,0', '1,5']],
    ['terco-medio', 'Terço médio', ['6,0', '4,5', '3,0', '2,0', '1,5']],
    ['submento', 'Região submentoniana', ['6,0', '4,5', '3,0', '2,0', '1,5']],
    ['pescoco', 'Pescoço', ['4,5', '3,0', '2,0', '1,5']]
  ];
  var CAMPOS_US = [['energia', 'Energia'], ['pitch', 'Pitch/vetor'], ['disparos', 'Disparos']];
  var pontos = { injetaveis: [], ultrassom: [] };

  // Imagem: "Facial muscle anatomy illustration", Pixabay 8060866 (https://pixabay.com/illustrations/head-medical-preparation-anatomy-8060866/),
  // Pixabay Content License (uso comercial e alteração livres, sem crédito obrigatório). Recortada, com mais contraste.
  var ROSTO =
    '<image href="rosto-musculos.webp" x="46" y="18" width="307" height="440" preserveAspectRatio="xMidYMid meet"/>' +
    '<g stroke="#8A6416" stroke-width="1.2" stroke-dasharray="6 5"><line x1="40" y1="184" x2="356" y2="184"/><line x1="40" y1="330" x2="356" y2="330"/></g>' +
    '<g font-family="Alice, Georgia, serif" font-size="13" fill="#8A6416"><text x="362" y="104">Terço</text><text x="362" y="120">superior</text><text x="362" y="252">Terço</text><text x="362" y="268">médio</text><text x="362" y="384">Terço</text><text x="362" y="400">inferior</text></g>' +
    '<g font-family="Alice, Georgia, serif" font-size="13" fill="#6f6a66" text-anchor="middle"><text x="120" y="488">Direito</text><text x="280" y="488">Esquerdo</text></g>';

  function svgDoRosto() {
    return '<svg viewBox="0 0 460 500" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rosto para marcar os pontos">' + ROSTO + '<g class="pontos"></g></svg>';
  }
  function numero(v) { var n = parseFloat(String(v || '').replace(',', '.')); return isNaN(n) ? 0 : n; }
  function formatar(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }
  function escapar(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function desenharPontos(qual) {
    var html = pontos[qual].map(function (p) {
      if (qual === 'ultrassom') return '<circle cx="' + p.x + '" cy="' + p.y + '" r="7" fill="#ffffff" fill-opacity="0.75" stroke="#373435" stroke-width="2"/>';
      var u = String(p.unidades || '').trim();
      return '<circle cx="' + p.x + '" cy="' + p.y + '" r="6.5" fill="#373435" stroke="#fff" stroke-width="1.8"/>' +
        (u ? '<text x="' + (p.x + 10) + '" y="' + (p.y + 5) + '" font-family="Alice, Georgia, serif" font-size="17" font-weight="700" fill="#373435" stroke="#fff" stroke-width="3.5" paint-order="stroke">' + escapar(u) + '</text>' : '');
    }).join('');
    $$('[data-rosto="' + qual + '"] .pontos, [data-rosto-doc="' + qual + '"] .pontos').forEach(function (g) { g.innerHTML = html; });
  }

  function listarPontosInj() {
    var ol = $('#inj-pontos');
    ol.innerHTML = pontos.injetaveis.map(function (p, i) {
      var opcoes = MUSCULOS.map(function (m) { return '<option' + (m === p.musculo ? ' selected' : '') + '>' + m + '</option>'; }).join('');
      return '<li data-i="' + i + '"><select data-campo="musculo" aria-label="Músculo do ponto ' + (i + 1) + '">' + opcoes + '</select>' +
        '<input data-campo="unidades" type="number" inputmode="decimal" min="0" step="0.5" value="' + escapar(p.unidades) + '" aria-label="Unidades do ponto ' + (i + 1) + '">' +
        '<button type="button" class="botao-leve" data-tira="' + i + '">Remover</button></li>';
    }).join('');
  }

  function montarFichas() {
    $('#inj-musculo').innerHTML = '<option value="">Escolha o músculo</option>' + MUSCULOS.map(function (m) { return '<option>' + m + '</option>'; }).join('');
    $('#us-tabelas').innerHTML = REGIOES_US.map(function (r) {
      return '<div class="us-regiao"><h4>' + r[1] + '</h4><table class="us-tab"><thead><tr><th>Cartucho</th>' +
        CAMPOS_US.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
        r[2].map(function (cart) {
          return '<tr><td>' + cart + '</td>' + CAMPOS_US.map(function (c) {
            return '<td><input data-us="' + r[0] + '|' + cart + '|' + c[0] + '" inputmode="decimal" autocomplete="off" aria-label="' + r[1] + ', cartucho ' + cart + ', ' + c[1] + '"></td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>';
    }).join('');
    $$('[data-rosto], [data-rosto-doc]').forEach(function (caixa) { caixa.innerHTML = svgDoRosto(); });

    $$('[data-rosto]').forEach(function (caixa) {
      var qual = caixa.getAttribute('data-rosto');
      var svg = $('svg', caixa);
      svg.addEventListener('click', function (e) {
        var m = svg.getScreenCTM();
        if (!m) return;
        var pt = svg.createSVGPoint();
        pt.x = e.clientX; pt.y = e.clientY;
        var p = pt.matrixTransform(m.inverse());
        var x = Math.round(p.x), y = Math.round(p.y);
        if (x < 0 || y < 0 || x > 460 || y > 500) return;
        if (qual === 'injetaveis') {
          var musculo = $('#inj-musculo').value;
          if (!musculo) { alert('Escolha o músculo antes de marcar o ponto.'); $('#inj-musculo').focus(); return; }
          pontos.injetaveis.push({ x: x, y: y, musculo: musculo, unidades: $('#inj-unidades').value });
          listarPontosInj();
        } else {
          pontos.ultrassom.push({ x: x, y: y });
        }
        atualizar();
      });
    });

    $$('[data-desfaz]').forEach(function (b) {
      b.addEventListener('click', function () {
        var qual = b.getAttribute('data-desfaz');
        pontos[qual].pop();
        if (qual === 'injetaveis') listarPontosInj();
        atualizar();
      });
    });
    $('#inj-pontos').addEventListener('input', function (e) {
      var li = e.target.closest('li');
      if (!li) return;
      var p = pontos.injetaveis[+li.getAttribute('data-i')];
      p[e.target.getAttribute('data-campo')] = e.target.value;
      atualizar();
    });
    $('#inj-pontos').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tira]');
      if (!b) return;
      pontos.injetaveis.splice(+b.getAttribute('data-tira'), 1);
      listarPontosInj();
      atualizar();
    });
  }

  function dados(alvo, pares) {
    var el = $(alvo);
    el.innerHTML = pares.filter(function (p) { return p[1]; }).map(function (p) { return '<dt>' + p[0] + '</dt><dd>' + escapar(p[1]) + '</dd>'; }).join('');
    return el.children.length > 0;
  }
  function dataOuVazio(id) { var v = $('#' + id).value; return v ? dataCurta(v) : ''; }

  function atualizarFichas() {
    // Injetáveis
    desenharPontos('injetaveis');
    var porMusculo = {}, total = 0;
    pontos.injetaveis.forEach(function (p) {
      var m = porMusculo[p.musculo] || (porMusculo[p.musculo] = { pontos: 0, unidades: 0 });
      m.pontos += 1; m.unidades += numero(p.unidades); total += numero(p.unidades);
    });
    var linhas = MUSCULOS.filter(function (m) { return porMusculo[m]; }).map(function (m) {
      return '<tr><td>' + m + '</td><td>' + porMusculo[m].pontos + '</td><td>' + formatar(porMusculo[m].unidades) + '</td></tr>';
    }).join('');
    $('#doc-inj-musculos').innerHTML = linhas
      ? linhas + '<tr><td><strong>Total</strong></td><td><strong>' + pontos.injetaveis.length + '</strong></td><td><strong>' + formatar(total) + ' U</strong></td></tr>'
      : '<tr><td colspan="3">Nenhum ponto marcado</td></tr>';
    $('#inj-total').textContent = pontos.injetaveis.length
      ? pontos.injetaveis.length + (pontos.injetaveis.length === 1 ? ' ponto' : ' pontos') + ' · ' + formatar(total) + ' unidades'
      : 'Nenhum ponto marcado';
    dados('#doc-inj-produto', [['Profissional', valor('inj-profissional')], ['Produto', valor('inj-produto')], ['Lote', valor('inj-lote')],
      ['Validade', dataOuVazio('inj-validade')], ['Fabricação', dataOuVazio('inj-fabricacao')], ['Diluição', valor('inj-diluicao')], ['Unidades por ml', valor('inj-uml')]]);
    mostrarSecao('inj-tercos', dados('#doc-inj-tercos', [['Superior', valor('inj-t-sup')], ['Médio', valor('inj-t-med')], ['Inferior', valor('inj-t-inf')]]));
    preencher('inj-retorno', dataOuVazio('inj-retorno'), '—');
    ['inj-outras', 'inj-evolucao', 'us-obs'].forEach(function (id) { var v = valor(id); preencher(id, v); mostrarSecao(id, !!v); });

    // Ultrassom
    desenharPontos('ultrassom');
    preencher('us-aparelho', valor('us-aparelho'), '—');
    var disparos = 0;
    var tabelas = REGIOES_US.map(function (r) {
      var rows = r[2].map(function (cart) {
        var vals = CAMPOS_US.map(function (c) { return $('[data-us="' + r[0] + '|' + cart + '|' + c[0] + '"]').value.trim(); });
        if (!vals.some(Boolean)) return '';
        disparos += numero(vals[2]);
        return '<tr><td>' + cart + '</td>' + vals.map(function (v) { return '<td>' + escapar(v) + '</td>'; }).join('') + '</tr>';
      }).join('');
      return rows ? '<div class="doc-us-regiao"><h4>' + r[1] + '</h4><table class="doc-tabela"><thead><tr><th>Cartucho</th>' +
        CAMPOS_US.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '';
    }).join('');
    $('#doc-us-tabelas').innerHTML = tabelas || '<p class="doc-total">Nenhum disparo preenchido</p>';
    $('#doc-us-total').textContent = tabelas ? 'Total de disparos: ' + formatar(disparos) : '';
    $('#us-total').textContent = 'Total de disparos: ' + formatar(disparos);
  }

  // ---------- gerar e limpar ----------
  var TIPOS = { plano: 'Plano de cuidados', termo: 'Termo de responsabilidade', injetaveis: 'Aplicação de injetáveis', ultrassom: 'Ultrassom microfocado' };
  function nomeDoArquivo() {
    var tipo = TIPOS[abaAtual];
    var p = partes($('#data').value || hojeISO());
    var nome = valor('nome').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ');
    return tipo + ' - ' + nome + ' - ' + p.d + '-' + p.m + '-' + p.a;
  }

  function gerar() {
    if (!valor('nome')) {
      alert('Escreva o nome completo da cliente antes de gerar o PDF.');
      $('#nome').focus();
      return;
    }
    if (abaAtual === 'termo') {
      if (!valor('cpf')) {
        alert('Escreva o CPF da cliente. Ele vai no texto do termo.');
        $('#cpf').focus();
        return;
      }
      if (!assinaturas.cliente && !confirm('A cliente ainda não assinou na tela. Gerar o PDF assim mesmo, pra assinar no papel?')) return;
    }
    if (abaAtual === 'plano' && !$('#doc-trat').children.length && !valor('objetivo') && !valor('avaliacao')) {
      alert('O plano está vazio. Preencha pelo menos um tratamento ou a avaliação.');
      return;
    }
    if (abaAtual === 'injetaveis' && !pontos.injetaveis.length && !valor('inj-produto')) {
      alert('A ficha está vazia. Marque os pontos no rosto ou preencha o produto.');
      return;
    }
    if (abaAtual === 'ultrassom' && !pontos.ultrassom.length && !$$('[data-us]').some(function (i) { return i.value.trim(); })) {
      alert('A ficha está vazia. Preencha os disparos ou marque as áreas no rosto.');
      return;
    }
    atualizar();
    var tituloOriginal = document.title;
    document.title = nomeDoArquivo();
    window.print();
    setTimeout(function () { document.title = tituloOriginal; }, 1500);
  }

  function limparTudo() {
    if (!confirm('Apagar tudo o que está preenchido pra começar a próxima cliente?')) return;
    $$('.painel input, .painel textarea').forEach(function (el) { el.value = ''; });
    $('#data').value = hojeISO();
    $('#tratamentos').textContent = '';
    novoTratamento(false);
    pontos.injetaveis = [];
    pontos.ultrassom = [];
    listarPontosInj();
    $('#inj-profissional').value = 'Bárbara Sanches';
    $('#inj-unidades').value = '2';
    $('#inj-musculo').value = '';
    limparAssinatura('cliente');
    limparAssinatura('barbara');
    $('#nome').focus();
  }

  // ---------- início ----------
  $('#data').value = hojeISO();
  montarFichas();
  novoTratamento(false);

  $('.painel').addEventListener('input', function (e) {
    if (e.target.id === 'cpf') e.target.value = mascaraCpf(e.target.value);
    atualizar();
  });
  $('#tratamentos').addEventListener('click', function (e) {
    var b = e.target.closest('[data-remove]');
    if (!b) return;
    b.closest('.trat').remove();
    if (!$('#tratamentos .trat')) novoTratamento(false);
    numerar();
    atualizar();
  });
  $('#mais-tratamento').addEventListener('click', novoTratamento);
  $$('.aba').forEach(function (b) { b.addEventListener('click', function () { trocarAba(b.getAttribute('data-aba')); }); });
  $$('[data-limpa]').forEach(function (b) { b.addEventListener('click', function () { limparAssinatura(b.getAttribute('data-limpa')); }); });
  $('#gerar').addEventListener('click', gerar);
  $('#limpar').addEventListener('click', limparTudo);
  window.addEventListener('beforeprint', atualizar);

  atualizar();
})();
