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

  // ---------- gerar e limpar ----------
  function nomeDoArquivo() {
    var tipo = abaAtual === 'plano' ? 'Plano de cuidados' : 'Termo de responsabilidade';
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
    limparAssinatura('cliente');
    limparAssinatura('barbara');
    $('#nome').focus();
  }

  // ---------- início ----------
  $('#data').value = hojeISO();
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
