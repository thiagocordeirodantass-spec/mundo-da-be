/* Escrever: uma escrivaninha no fundo do mar.
   A folha é a tela. Guardar enrola a folha, põe numa garrafa e ela vai parar na areia.
   Os textos antigos continuam no mesmo lugar e no mesmo formato; só ganham campos opcionais:
   papel, humor, abrirEm (AAAA-MM-DD), quebrado e lida. */
const BeEscrever = (() => {
  const $ = (sel, raiz = document) => raiz.querySelector(sel), $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const PAPEIS = {
    livre: {nome: 'Folha livre', dica: 'Escreva sem pressa. Este espaço é seu.', titulo: 'Um nome, se quiser'},
    lembranca: {nome: 'Uma lembrança', dica: 'Hoje eu quero lembrar que…', titulo: 'Que momento foi esse?'},
    dia: {nome: 'O melhor do dia', dica: 'Uma coisa bonita que aconteceu hoje foi…', titulo: 'O dia em uma frase'},
    futuro: {nome: 'Carta para o futuro', dica: 'Conte como você está hoje, o que sonha e o que não quer esquecer…', titulo: 'Um nome para esta carta'}
  };
  const HUMORES = {
    sol: ['Ensolarado', '<circle cx="16" cy="16" r="6"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3"/>'],
    calmo: ['Calmo', '<path d="M3 13q4-4 8 0t8 0 10 0M3 20q4-4 8 0t8 0 10 0"/>'],
    ondas: ['Agitado', '<path d="M3 23c5 0 6-14 14-14 6 0 8 5 6 8-2 2-5 1-5-1M3 23h26"/>'],
    chuva: ['Chuvoso', '<path d="M9 18a5 5 0 0 1 0-10 7 7 0 0 1 13 1 4.6 4.6 0 0 1 1 9ZM11 22l-2 5M17 22l-2 5M23 22l-2 5"/>'],
    estrelas: ['Estrelado', '<path d="M14 5l3 7 7 3-7 3-3 7-3-7-7-3 7-3ZM26 4v5M23.500 6.500h5"/>']
  };
  const MAX_ITENS = 10, MAX_MURAIS = 8;
  const el = (tag, classe, texto) => { const node = document.createElement(tag); if (classe) node.className = classe; if (texto != null) node.textContent = texto; return node; };
  const botao = (classe, texto, acao) => { const b = el('button', classe, texto); b.type = 'button'; if (acao) b.onclick = acao; return b; };
  const papelDe = nota => PAPEIS[nota?.papel] ? nota.papel : 'livre';
  const isoDe = data => data.getFullYear() + '-' + String(data.getMonth() + 1).padStart(2, '0') + '-' + String(data.getDate()).padStart(2, '0');
  const hoje = () => isoDe(new Date());
  const daqui = (meses, dias = 0) => { const d = new Date(), dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + meses); d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) + dias); return isoDe(d); };
  const dataDe = iso => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
  const extenso = data => data.toLocaleDateString('pt-BR', {day: 'numeric', month: 'long', year: 'numeric'});
  const temData = nota => /^\d{4}-\d{2}-\d{2}$/.test(nota?.abrirEm || '');
  const lacrada = nota => temData(nota) && !nota.quebrado && nota.abrirEm > hoje();
  const chegou = nota => temData(nota) && !nota.quebrado && !nota.lida && nota.abrirEm <= hoje();
  const faltam = nota => Math.round((dataDe(nota.abrirEm) - dataDe(hoje())) / 864e5);
  const nomeDe = nota => nota.title || (nota.content || '').trim().split('\n')[0].slice(0, 42) || (nota.papel === 'futuro' ? 'Carta para o futuro' : 'Sem título');
  const guardar = notas => localStorage.setItem(writingStorageKey(), JSON.stringify(notas));
  const mudarNota = (id, campos) => { const notas = getWritings(), nota = notas.find(n => n.id === id); if (nota) { Object.assign(nota, campos); guardar(notas); } return nota; };

  const itensValidos = itens => (Array.isArray(itens) ? itens : []).filter(item => isWritingImage(item?.src) || isWritingText(item)).map(item => ({...item}));
  const muralDe = valor => ({id: valor?.id || uid(), line: typeof valor?.line === 'string' ? valor.line : '', items: itensValidos(valor?.items ?? valor?.images)});
  // As folhas antigas guardavam uma colagem só, em images e collageLine.
  const muraisDe = nota => (Array.isArray(nota?.collages) && nota.collages.length ? nota.collages.map(muralDe) : [muralDe({line: nota?.collageLine, items: nota?.images})]).filter(m => m.items.length || m.line.trim());

  /* ---------- Desenhos ---------- */
  const VIDROS = {livre: '#a9e4dc', lembranca: '#c9a2dc', dia: '#a8cdf0', futuro: '#e6a9bd'};
  const garrafa = (papel, selo) => {
    const vidro = VIDROS[papel];
    return `<svg class="esc-vidro" viewBox="0 0 330 150" aria-hidden="true"><path d="M46 32Q24 38 24 75T46 118H214Q246 116 258 92L304 91V59L258 58Q246 34 214 32Z" fill="${vidro}" fill-opacity=".34"/>
      <g class="rolo"><rect x="66" y="47" width="142" height="56" rx="7" fill="#fff0cf"/><path d="M66 53q0-6 7-6h128q7 0 7 6v7H66Z" fill="#fffaf0"/><ellipse cx="208" cy="75" rx="9" ry="28" fill="#dcbf8c"/><ellipse cx="208" cy="75" rx="4" ry="15" fill="#b8926a"/><path d="M132 46h13v58h-13z" fill="${selo ? '#7d1f37' : '#b22e47'}"/>${selo ? '<g class="cera"><path d="M138 52c9-3 13 3 19 6s7 9 5 16 1 12-6 16-10 9-18 8-13-4-18-9-6-10-4-17 0-11 7-14 9-5 15-6Z" fill="#a3243f"/><circle cx="139" cy="75" r="15" fill="none" stroke="#6f152b" stroke-width="2.500"/></g>' : '<circle cx="138" cy="75" r="16" fill="#c93a52"/>'}<path d="M138.500 85q-13-9-10-15.500q5.500-5.500 10 1q4.500-6.500 10-1q3 6.500-10 14.500Z" fill="#ffd3c8"/></g>
      <path d="M46 32Q24 38 24 75T46 118H214Q246 116 258 92L304 91V59L258 58Q246 34 214 32Z" fill="none" stroke="#effffb" stroke-width="3"/><path d="M52 46Q130 38 208 45M40 62q-5 14 0 28" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".75" fill="none"/>
      <g class="rolha"><rect x="298" y="54" width="28" height="42" rx="6" fill="#b87a49"/><path d="M302 64h20M302 77h20" stroke="#85502f" stroke-width="3"/></g></svg>`;
  };
  function polvo() {
    const caixa = el('div', 'esc-polvo'); caixa.setAttribute('aria-hidden', 'true');
    caixa.innerHTML = BeMar.cena('write', false, '-10 -4 640 428'); BeMar.vestir(caixa);
    const svg = caixa.firstElementChild, pena = svg.querySelector('.quill'), braco = pena.firstElementChild;
    svg.firstElementChild.remove(); svg.lastElementChild.remove();
    const pernas = ['M136 306C104 330 66 336 50 376Q42 404 72 402', 'M172 330C166 366 146 388 108 412', 'M212 334C214 372 232 396 268 408', 'M250 316C278 332 306 344 318 378Q322 404 296 400'], tents = [...svg.querySelectorAll('.tent')];
    pernas.forEach((d, i) => { const p = tents[i] || tents[0].cloneNode(); p.setAttribute('d', d); p.setAttribute('stroke-width', '30'); p.setAttribute('stroke', '#b94a5c'); if (!tents[i]) tents[0].before(p); });
    braco.classList.add('esc-braco');
    const mao = document.createElementNS('http://www.w3.org/2000/svg', 'g'); mao.setAttribute('class', 'esc-pena'); mao.append(...[...pena.children].slice(1));
    pena.replaceWith(braco, mao);
    for (const c of svg.querySelectorAll('circle[fill="#2d1636"], circle[r="6"][fill="#fff"]')) c.classList.add('esc-olho');
    // O tinteiro chega mais perto para o braço alcançar.
    const tinta = document.createElementNS('http://www.w3.org/2000/svg', 'g'), pote = svg.querySelector('path[fill="#241943"]'); tinta.setAttribute('class', 'esc-tinteiro'); pote.before(tinta);
    for (const node of [pote, ...svg.querySelectorAll('.heart'), svg.querySelector('path[d^="M526 366"]')]) tinta.append(node);
    svg.append(braco, mao);
    svg.insertAdjacentHTML('beforeend', '<g class="esc-sono" fill="#fff0dc" font-family="Caveat" font-size="60"><text x="318" y="70">z</text><text x="356" y="34" font-size="44">z</text></g>');
    return caixa;
  }

  /* ---------- A folha, para escrever e para ler ---------- */
  const cabecaDia = data => { const d = el('div', 'esc-data-dia'); d.append(el('b', '', String(data.getDate())), el('span', '', data.toLocaleDateString('pt-BR', {weekday: 'long'}) + '\n' + data.toLocaleDateString('pt-BR', {month: 'long', year: 'numeric'}))); return d; };
  function cabeca(papel, data) {
    const topo = el('div', 'esc-cabeca');
    if (papel === 'dia') topo.append(cabecaDia(data)); else topo.append(el('time', '', extenso(data)));
    if (papel === 'lembranca') { const selo = el('span', 'esc-carimbo'); selo.setAttribute('aria-hidden', 'true'); selo.append(el('b', '', data.getDate() + ' ' + data.toLocaleDateString('pt-BR', {month: 'short'}).replace('.', '')), el('i', '', String(data.getFullYear()))); topo.append(selo); }
    return topo;
  }
  const humorSvg = id => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HUMORES[id][1]}</svg>`;
  function por(figura, item) { figura.style.left = (Number(item.x) || 50) + '%'; figura.style.top = (Number(item.y) || 50) + '%'; figura.style.width = Math.max(18, Math.min(80, Number(item.w) || 34)) + '%'; figura.style.transform = 'translate(-50%,-50%) rotate(' + (Number(item.r) || 0) + 'deg)'; }
  function figuraDe(item) {
    const texto = isWritingText(item), figura = el('figure', 'esc-item' + (texto ? ' esc-recado' : ''));
    if (texto) { figura.dataset.cor = ['rosa', 'agua'].includes(item.cor) ? item.cor : 'sol'; figura.append(el('p', '', item.text)); }
    else { const img = el('img'); img.src = item.src; img.alt = item.title || 'Foto colada na folha'; img.draggable = false; figura.append(img); }
    por(figura, item); return figura;
  }

  function render() {
    const notas = getWritings(), novas = notas.filter(chegou).length;
    const itens = notas.map((nota, i) => {
      const selada = lacrada(nota), pronta = chegou(nota), papel = papelDe(nota);
      const quando = selada ? 'Abre em ' + extenso(dataDe(nota.abrirEm)) : pronta ? 'Chegou o dia de abrir' : new Date(nota.createdAt).toLocaleDateString('pt-BR', {day: 'numeric', month: 'short', year: 'numeric'});
      return `<li class="${selada ? 'lacrada' : pronta ? 'pronta' : ''}" data-g="${i % 5}" data-id="${esc(nota.id)}"><button type="button" data-open-writing="${esc(nota.id)}">${garrafa(papel, selada || pronta)}<strong>${esc(nomeDe(nota))}</strong><small>${esc(quando)}</small></button></li>`;
    }).join('');
    return `<div class="esc" data-papel="livre"><div class="esc-mar" aria-hidden="true"></div>
      <header class="esc-topo"><h1>Escrever</h1></header>
      <div class="esc-mesa">
        <div class="esc-papeis" role="group" aria-label="Escolha o papel">${Object.entries(PAPEIS).map(([id, p]) => `<button type="button" data-papel="${id}" aria-pressed="false"><i class="mini mini-${id}" aria-hidden="true"></i><span>${p.nome}</span></button>`).join('')}</div>
        <form id="escForm" class="esc-folha esc-papel" autocomplete="off">
          <div id="escCabeca"></div>
          <div class="esc-humor" role="group" aria-label="Como estava o seu mar hoje?"><span>Como estava o seu mar hoje?</span><div>${Object.keys(HUMORES).map(id => `<button type="button" data-humor="${id}" aria-pressed="false" aria-label="${HUMORES[id][0]}" title="${HUMORES[id][0]}">${humorSvg(id)}</button>`).join('')}</div></div>
          <p class="esc-saudacao">Querida eu do futuro,</p>
          <input name="title" maxlength="120" aria-label="Título">
          <div class="esc-texto"><textarea name="content" maxlength="30000" aria-label="Suas palavras"></textarea></div>
          <div id="escMurais"></div>
          <div class="esc-prazo"><span>Só abrir em</span><div role="group" aria-label="Quando abrir"><button type="button" data-prazo="1">1 mês</button><button type="button" data-prazo="6">6 meses</button><button type="button" data-prazo="12">1 ano</button><button type="button" data-prazo="">Sem lacre</button></div><label>Outro dia<input type="date" name="abrirEm"></label></div>
          <p class="esc-pe"><span id="escEstado" aria-live="polite"></span><button type="button" id="escNova" hidden>Nova folha</button></p>
        </form>
        <div class="esc-barra" role="group" aria-label="Colar e guardar"><label class="esc-foto"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="6" width="24" height="20" rx="2"/><path d="M4 22l7-7 6 6 4-4 7 6"/><circle cx="21" cy="12" r="2.200"/></svg>Foto<input id="escFotos" type="file" accept="image/*" multiple></label><button type="button" id="escPoster"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 4h18v24H7zM7 20h18M11 24h10"/></svg>Pôster</button><button type="button" id="escRecado"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 5h22v15l-7 7H5zM20 27v-7h7M10 12h12M10 17h7"/></svg>Bilhete</button><button type="submit" form="escForm" class="esc-guardar"><span>Guardar na garrafa</span></button></div>
      </div>
      <section class="esc-praia" aria-labelledby="escPraia"><svg class="esc-onda" viewBox="0 0 1200 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 46Q150 4 300 40T600 40 900 38 1200 30V90H0Z" fill="#fff4dc" opacity=".55"/><path d="M0 60Q150 20 300 54T600 54 900 52 1200 44V90H0Z" fill="#e6c795"/></svg>
        <h2 id="escPraia">${notas.length ? 'Suas garrafas' : 'A areia está esperando'}</h2>
        <p class="esc-conta">${!notas.length ? 'A primeira folha que você guardar chega aqui, dentro de uma garrafa.' : novas ? (novas === 1 ? 'Uma carta sua chegou do passado.' : novas + ' cartas suas chegaram do passado.') : 'Toque em uma para abrir.'}</p>
        <ul class="esc-garrafas">${itens}</ul>
        <div class="esc-copia"><p>Tudo fica só neste aparelho. Guarde uma cópia de vez em quando.</p><button type="button" id="escCopia">Baixar cópia</button><label>Restaurar cópia<input id="escRestaurar" type="file" accept=".json,application/json"></label></div>
      </section></div>`;
  }

  let recemChegada = null;
  function bind() {
    const raiz = $('#main .esc'), form = $('#escForm'); if (!form || form.dataset.pronto) return; form.dataset.pronto = '1';
    const titulo = form.elements.title, area = form.elements.content, prazo = form.elements.abrirEm, caixaTexto = area.parentNode, lugar = $('#escMurais'), estado = $('#escEstado'), nova = $('#escNova');
    const chave = writingStorageKey() + ':draft', salvo = readJSON(chave, {}) || {};
    const editavel = getWritings().some(n => n.id === salvo.editingId);
    let mudou = Boolean(salvo.changed ?? (salvo.title?.trim() || salvo.content?.trim()));
    // Rascunho intocado trazia três pôsteres de exemplo; a folha nova começa limpa.
    const rascunho = mudou || editavel ? salvo : {};
    let editando = editavel ? salvo.editingId : null, papel = papelDe(rascunho), humor = HUMORES[rascunho.humor] ? rascunho.humor : '', murais = muraisDe(rascunho), escolhido = null, espera, inicio = new Date();
    const bicho = polvo(); $('.esc-topo', raiz).append(bicho);

    /* Rascunho */
    const foto = () => murais.map(m => ({id: m.id, line: m.line, items: m.items.map(i => ({...i}))})).filter(m => m.items.length || m.line.trim());
    const temAlgo = () => Boolean(area.value.trim() || titulo.value.trim() || murais.some(m => m.items.length || m.line.trim()));
    const gravar = () => { clearTimeout(espera); espera = 0; try { localStorage.setItem(chave, JSON.stringify({title: titulo.value, content: area.value, collages: foto(), papel, humor, abrirEm: prazo.value, editingId: editando, changed: mudou, at: Date.now()})); return true; } catch { toast('A folha ficou pesada demais para este aparelho. Tire uma foto para continuar salvando.', true); return false; } };
    const mexeu = () => { mudou = true; clearTimeout(espera); espera = setTimeout(gravar, 350); pintarEstado(); };
    const aoSair = () => { if (!form.isConnected) { removeEventListener('pagehide', aoSair); return; } if (espera) gravar(); }; addEventListener('pagehide', aoSair);
    const pintarEstado = () => { const n = area.value.trim() ? area.value.trim().split(/\s+/).length : 0; estado.textContent = n ? n + (n === 1 ? ' palavra' : ' palavras') + (mudou ? ', rascunho salvo' : '') : ''; nova.hidden = !editando && !temAlgo(); $('.esc-guardar span', raiz).textContent = editando ? 'Guardar de novo' : papel === 'futuro' && prazo.value ? 'Lacrar a carta' : 'Guardar na garrafa'; };
    const espelhar = () => { caixaTexto.dataset.t = area.value || area.placeholder; };

    /* Papel */
    const vestirPapel = () => {
      raiz.dataset.papel = papel; form.dataset.papel = papel; $('#escCabeca').replaceChildren(cabeca(papel, inicio));
      titulo.placeholder = PAPEIS[papel].titulo; area.placeholder = PAPEIS[papel].dica; espelhar();
      $$('.esc-papeis button', raiz).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.papel === papel)));
      $$('[data-humor]', form).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.humor === humor)));
      prazo.min = daqui(0, 1); $$('[data-prazo]', form).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.prazo ? prazo.value === daqui(+b.dataset.prazo) : !prazo.value)));
      pintarEstado();
    };
    $$('.esc-papeis button', raiz).forEach(b => b.onclick = () => {
      if (b.dataset.papel === papel) return; papel = b.dataset.papel; if (papel === 'futuro' && !prazo.value) prazo.value = daqui(12);
      BeSom.toque('papel'); vestirPapel(); if (temAlgo()) mexeu();
      if (!calmo.matches) form.animate([{transform: 'translateY(26px) rotate(-1.500deg)', opacity: .3}, {transform: 'none', opacity: 1}], {duration: 460, easing: 'cubic-bezier(.2,1.2,.3,1)'});
    });
    $$('[data-humor]', form).forEach(b => b.onclick = () => { humor = humor === b.dataset.humor ? '' : b.dataset.humor; vestirPapel(); mexeu(); BeSom.nota(Object.keys(HUMORES).indexOf(b.dataset.humor) + 2); });
    $$('[data-prazo]', form).forEach(b => b.onclick = () => { prazo.value = b.dataset.prazo ? daqui(+b.dataset.prazo) : ''; vestirPapel(); mexeu(); });
    prazo.onchange = () => { if (prazo.value && prazo.value <= hoje()) { prazo.value = daqui(0, 1); toast('O lacre precisa de pelo menos um dia.'); } vestirPapel(); mexeu(); };

    /* Murais: pedaços da mesma folha onde se cola coisa */
    const escolher = (figura, item, mural) => {
      escolhido?.figura.classList.remove('sel'); $$('.esc-ferramentas', form).forEach(f => f.remove()); escolhido = figura ? {figura, item, mural} : null; if (!figura) return;
      figura.classList.add('sel'); const barra = el('div', 'esc-ferramentas'); barra.setAttribute('role', 'group'); barra.setAttribute('aria-label', 'Ajustar o que está colado');
      const ajuste = (glifo, nome, acao) => { const b = botao('', glifo, () => { acao(); por(figura, item); mexeu(); }); b.setAttribute('aria-label', nome); b.title = nome; barra.append(b); };
      ajuste('−', 'Diminuir', () => { item.w = Math.max(18, (Number(item.w) || 34) - 5); }); ajuste('+', 'Aumentar', () => { item.w = Math.min(80, (Number(item.w) || 34) + 5); });
      ajuste('↺', 'Girar para a esquerda', () => { item.r = ((Number(item.r) || 0) - 6) % 360; }); ajuste('↻', 'Girar para a direita', () => { item.r = ((Number(item.r) || 0) + 6) % 360; });
      if (isWritingText(item)) barra.append(botao('palavra', 'Editar', () => recado(item)));
      barra.append(botao('palavra', 'Tirar', () => { mural.items.splice(mural.items.indexOf(item), 1); if (!mural.items.length && !mural.line.trim()) murais.splice(murais.indexOf(mural), 1); pintarMurais(); mexeu(); }));
      figura.closest('.esc-mural').after(barra);
    };
    const pintarMurais = () => {
      escolhido = null; lugar.replaceChildren(...murais.map((mural, n) => {
        const bloco = el('div', 'esc-bloco'), quadro = el('div', 'esc-mural'); bloco.append(quadro); if (!mural.items.length) quadro.classList.add('vazio');
        for (const item of mural.items) {
          const figura = figuraDe(item); figura.tabIndex = 0; figura.setAttribute('role', 'group'); figura.setAttribute('aria-label', (isWritingText(item) ? 'Bilhete' : item.title || 'Foto') + '. As setas movem.'); quadro.append(figura);
          figura.onfocus = () => { if (escolhido?.item !== item) escolher(figura, item, mural); };
          figura.onkeydown = e => { const passo = {ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2]}[e.key]; if (!passo || e.target !== figura) return; e.preventDefault(); item.x = Math.max(5, Math.min(95, (Number(item.x) || 50) + passo[0])); item.y = Math.max(5, Math.min(95, (Number(item.y) || 50) + passo[1])); por(figura, item); mexeu(); };
          let de = null;
          // No toque, o primeiro dedo só escolhe: assim rolar a página por cima das fotos continua funcionando.
          figura.onpointerdown = e => { if (e.pointerType !== 'mouse' && escolhido?.item !== item) return; e.preventDefault(); figura.focus({preventScroll: true}); if (escolhido?.item !== item) escolher(figura, item, mural); figura.setPointerCapture(e.pointerId); de = {x: e.clientX, y: e.clientY, ix: Number(item.x) || 50, iy: Number(item.y) || 50, andou: false}; };
          figura.onpointermove = e => { if (!de) return; const b = quadro.getBoundingClientRect(); item.x = Math.max(5, Math.min(95, de.ix + (e.clientX - de.x) / b.width * 100)); item.y = Math.max(5, Math.min(95, de.iy + (e.clientY - de.y) / b.height * 100)); de.andou = true; figura.classList.add('leva'); por(figura, item); };
          figura.onpointerup = figura.onpointercancel = () => { if (de?.andou) mexeu(); de = null; figura.classList.remove('leva'); };
          figura.onclick = () => { if (escolhido?.item !== item) escolher(figura, item, mural); };
        }
        const caixa = el('div', 'esc-legenda'), linha = el('textarea'); linha.maxLength = 500; linha.rows = 1; linha.placeholder = 'Uma legenda, se quiser'; linha.value = mural.line; linha.setAttribute('aria-label', 'Legenda da colagem ' + (n + 1)); caixa.dataset.t = linha.value; linha.oninput = () => { mural.line = linha.value; caixa.dataset.t = linha.value; mexeu(); }; caixa.append(linha); bloco.append(caixa); return bloco;
      })); pintarEstado();
    };
    raiz.addEventListener('pointerdown', e => { if (escolhido && !e.target.closest('.esc-item, .esc-ferramentas')) escolher(null); });
    const VAGAS = [[29, 38, -4], [71, 42, 3], [35, 74, 4], [69, 76, -3], [50, 56, 2]];
    const colar = lista => {
      let postos = 0;
      for (const novo of lista) {
        let mural = murais[murais.length - 1]; if (!mural || mural.items.length >= MAX_ITENS) { if (murais.length >= MAX_MURAIS) break; murais.push(mural = muralDe({})); }
        const k = mural.items.length, [x, y, r] = VAGAS[k % VAGAS.length], recadinho = novo.type === 'text';
        if (k === 1 && mural.items[0].sozinha) { Object.assign(mural.items[0], {x: VAGAS[0][0], y: VAGAS[0][1], w: Math.min(mural.items[0].w, 40)}); delete mural.items[0].sozinha; }
        mural.items.push({id: uid(), x, y, r, w: recadinho ? 38 : 36, ...(!k && {x: 50, y: 48, w: recadinho ? 46 : 52, r: -2, sozinha: true}), ...novo}); postos++;
      }
      if (postos < lista.length) toast('Esta folha está cheia. Guarde e comece outra.', true); if (!postos) return;
      pintarMurais(); mexeu(); BeSom.toque('papel'); const ultimo = [...lugar.querySelectorAll('.esc-item')].pop(); ultimo?.closest('.esc-mural').scrollIntoView({behavior: calmo.matches ? 'auto' : 'smooth', block: 'center'});
      if (!calmo.matches) ultimo?.animate([{scale: 1.500, opacity: 0}, {scale: 1, opacity: 1}], {duration: 420, easing: 'cubic-bezier(.2,1.300,.4,1)'});
    };
    $('#escFotos').onchange = async e => { const entrada = e.target, arquivos = [...entrada.files].filter(f => f.type.startsWith('image/')).slice(0, MAX_ITENS); entrada.value = ''; if (!arquivos.length) return; try { const prontas = await Promise.all(arquivos.map(writingImageData)); if (form.isConnected) colar(prontas.map(src => ({src}))); } catch (erro) { toast(erro.message, true); } };
    $('#escPoster').onclick = () => {
      const dlg = janela('esc-escolha', 'Escolha um pôster'), grade = el('div', 'esc-grade');
      for (const p of [...WRITING_POSTERS, ...Extras.posters()]) { const b = botao('', null, () => { dlg.close(); colar([{src: p.src, title: p.title}]); }), img = el('img'); img.src = p.src; img.alt = p.title; img.loading = 'lazy'; b.append(img); grade.append(b); }
      dlg.append(grade); dlg.showModal();
    };
    const recado = item => {
      const dlg = janela('esc-escolha esc-novo-recado', item ? 'Editar bilhete' : 'Novo bilhete'), texto = el('textarea'); let cor = item?.cor || 'sol'; texto.maxLength = 280; texto.rows = 4; texto.placeholder = 'Uma frase curta'; texto.value = item?.text || ''; texto.setAttribute('aria-label', 'Texto do bilhete'); texto.className = 'cor-' + cor;
      const cores = el('div', 'esc-cores'); cores.setAttribute('role', 'group'); cores.setAttribute('aria-label', 'Cor do papel'); for (const [id, nome] of [['sol', 'Amarelo'], ['rosa', 'Rosa'], ['agua', 'Azul']]) { const b = botao('cor-' + id, '', () => { cor = id; texto.className = 'cor-' + id; [...cores.children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); }); b.setAttribute('aria-label', nome); b.setAttribute('aria-pressed', String(id === cor)); cores.append(b); }
      const pronto = botao('esc-cheio', item ? 'Pronto' : 'Colar na folha', () => { const t = texto.value.trim(); if (!t) { texto.focus(); return; } dlg.close(); if (item) { Object.assign(item, {text: t, cor}); pintarMurais(); mexeu(); } else colar([{type: 'text', text: t, cor}]); });
      dlg.append(texto, cores, pronto); dlg.showModal(); texto.focus();
    };
    $('#escRecado').onclick = () => recado();

    /* O polvo acompanha */
    let sossego, sono; const acordar = () => { bicho.classList.remove('dorme'); clearTimeout(sono); sono = setTimeout(() => bicho.classList.add('dorme'), 25000); };
    const olhar = (x, y) => { const b = bicho.getBoundingClientRect(), dx = x - b.left - b.width * .35, dy = y - b.top - b.height * .5, d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / 160); bicho.style.setProperty('--ox', (dx / d * f * 9).toFixed(1) + 'px'); bicho.style.setProperty('--oy', (dy / d * f * 8).toFixed(1) + 'px'); };
    raiz.addEventListener('pointermove', e => { acordar(); olhar(e.clientX, e.clientY); }, {passive: true}); raiz.addEventListener('pointerdown', acordar, {passive: true});
    form.addEventListener('input', () => { acordar(); bicho.classList.add('escreve'); const b = area.getBoundingClientRect(); olhar(b.left + b.width * .4, Math.max(b.top, b.bottom - 40)); clearTimeout(sossego); sossego = setTimeout(() => bicho.classList.remove('escreve'), 1600); }); acordar();

    /* Texto */
    titulo.value = rascunho.title || ''; area.value = rascunho.content || ''; prazo.value = /^\d{4}-\d{2}-\d{2}$/.test(rascunho.abrirEm || '') ? rascunho.abrirEm : '';
    const notaEmEdicao = getWritings().find(n => n.id === editando); if (notaEmEdicao) inicio = new Date(notaEmEdicao.createdAt);
    titulo.oninput = mexeu; titulo.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); area.focus(); } }; area.oninput = () => { espelhar(); mexeu(); };
    vestirPapel(); pintarMurais();
    const trocar = acao => { if (mudou && temAlgo()) showConfirm('Trocar de folha?', 'O que você escreveu nesta folha ainda não foi guardado e será perdido.', acao, 'Trocar'); else acao(); };
    nova.onclick = () => trocar(() => { clearTimeout(espera); localStorage.removeItem(chave); refazer(0); });

    form.onsubmit = async e => {
      e.preventDefault(); if (form.dataset.guardando) return; const conteudo = area.value.trim(), colado = foto();
      if (!conteudo && !colado.length) { toast('A folha ainda está em branco.', true); area.focus(); return; }
      const notas = getWritings(), antiga = notas.find(n => n.id === editando), agora = new Date().toISOString();
      for (const m of colado) for (const i of m.items) delete i.sozinha;
      const nota = {...antiga, id: antiga?.id || uid(), title: titulo.value.trim(), content: conteudo, collages: colado, papel, createdAt: antiga?.createdAt || agora, ...(antiga && {updatedAt: agora})};
      delete nota.images; delete nota.collageLine; delete nota.humor; if (papel === 'dia' && humor) nota.humor = humor;
      const prazoNovo = papel === 'futuro' && prazo.value ? prazo.value : ''; if (prazoNovo !== (antiga?.abrirEm || '')) { delete nota.quebrado; delete nota.lida; } if (prazoNovo) nota.abrirEm = prazoNovo; else delete nota.abrirEm;
      if (antiga) notas[notas.indexOf(antiga)] = nota; else notas.unshift(nota);
      // Primeiro guarda de verdade; a cena vem depois e pode ser pulada.
      try { guardar(notas); } catch { toast('Não foi possível guardar: as fotos passaram do espaço deste aparelho. Tire uma e tente de novo.', true); return; }
      form.dataset.guardando = '1'; clearTimeout(espera); espera = 0; localStorage.removeItem(chave); recemChegada = nota.id; await ritual(nota); if (!form.isConnected) return;
      refazer('praia'); toast(lacrada(nota) ? 'Carta lacrada até ' + extenso(dataDe(nota.abrirEm)) + '.' : 'Guardado. A garrafa está na areia.');
    };

    /* Praia */
    $('#escCopia').onclick = Extras.downloadBackup;
    $('#escRestaurar').onchange = e => { const arquivo = e.target.files[0]; e.target.value = ''; if (arquivo) Extras.restoreBackup(arquivo).catch(erro => toast(erro.message, true)); };
    $$('[data-open-writing]', raiz).forEach(b => b.onclick = () => { const nota = getWritings().find(n => n.id === b.dataset.openWriting); if (nota) abrir(nota, editar); });
    const editar = nota => trocar(() => {
      clearTimeout(espera); espera = 0; const colado = muraisDe(nota);
      try { localStorage.setItem(chave, JSON.stringify({title: nota.title || '', content: nota.content || '', collages: colado, papel: papelDe(nota), humor: nota.humor || '', abrirEm: nota.abrirEm || '', editingId: nota.id, changed: false, at: Date.now()})); } catch { toast('Não há espaço neste aparelho para editar esta folha.', true); return; }
      refazer(0);
    });
    if (recemChegada) { const li = $$('.esc-garrafas li', raiz).find(n => n.dataset.id === recemChegada); recemChegada = null; if (li && !calmo.matches) li.classList.add('chegando'); }
  }
  // Redesenha só esta tela, sem mexer na rolagem do resto do site.
  function refazer(onde) {
    const main = $('#main'); main.innerHTML = render(); bind();
    if (onde === 'praia') { const li = $('.esc-garrafas .chegando') || $('.esc-praia'); li.scrollIntoView({behavior: 'instant', block: 'center'}); $('button', li)?.focus({preventScroll: true}); } else scrollTo({top: 0, behavior: 'instant'});
  }

  /* ---------- Janelas ---------- */
  function janela(classe, titulo) {
    const dlg = el('dialog', 'esc-janela ' + classe), topo = el('header'), h = el('h2', '', titulo), x = botao('esc-fechar', '×', () => dlg.close()); x.setAttribute('aria-label', 'Fechar');
    h.id = 'escJanela' + uid().slice(0, 6); dlg.setAttribute('aria-labelledby', h.id); topo.append(h, x); dlg.append(topo); dlg.onclose = () => dlg.remove(); dlg.close = () => { HTMLDialogElement.prototype.close.call(dlg); dlg.remove(); }; dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
    const fora = () => { removeEventListener('hashchange', fora); if (dlg.open) dlg.close(); }; addEventListener('hashchange', fora); document.body.append(dlg); return dlg;
  }
  const excluir = (nota, dlg) => showConfirm('Excluir esta garrafa?', '“' + nomeDe(nota) + '” e tudo que está colado nela serão apagados deste aparelho. Isso não pode ser desfeito.', () => {
    guardar(getWritings().filter(n => n.id !== nota.id)); const chave = writingStorageKey() + ':draft', r = readJSON(chave, {}); if (r?.editingId === nota.id && !r.changed) localStorage.removeItem(chave); dlg.close(); const y = scrollY; refazer(0); scrollTo({top: y, behavior: 'instant'}); toast('Garrafa excluída.');
  });
  function abrir(nota, editar) {
    if (lacrada(nota)) {
      const dias = faltam(nota), dlg = janela('esc-selo', 'Esta carta está lacrada'); dlg.insertAdjacentHTML('beforeend', garrafa(papelDe(nota), true));
      dlg.append(el('p', 'grande', dias === 1 ? 'Falta 1 dia.' : 'Faltam ' + dias + ' dias.'), el('p', '', 'Ela abre em ' + extenso(dataDe(nota.abrirEm)) + '. Você escreveu no dia ' + extenso(new Date(nota.createdAt)) + '.'));
      const pe = el('footer'); pe.append(botao('esc-cheio', 'Deixar lacrada', () => dlg.close()), botao('', 'Quebrar o lacre', () => showConfirm('Quebrar o lacre agora?', 'A carta deixa de ser surpresa e o lacre não volta sozinho.', () => { const aberta = mudarNota(nota.id, {quebrado: true, lida: true}); dlg.close(); const y = scrollY; refazer(0); scrollTo({top: y, behavior: 'instant'}); if (aberta) $$('[data-open-writing]').find(b => b.dataset.openWriting === nota.id)?.click(); }, 'Quebrar')), botao('', 'Excluir', () => excluir(nota, dlg))); dlg.append(pe); BeSom.toque('papel'); dlg.showModal(); return;
    }
    const doPassado = chegou(nota); if (doPassado) { mudarNota(nota.id, {lida: true}); const li = $$('.esc-garrafas li').find(n => n.dataset.id === nota.id); li?.classList.remove('pronta'); }
    const papel = papelDe(nota), dlg = janela('esc-ler', PAPEIS[papel].nome), folha = el('article', 'esc-papel'), data = new Date(nota.createdAt); folha.dataset.papel = papel;
    folha.append(cabeca(papel, data)); if (doPassado) folha.append(el('p', 'esc-chegou', 'Você escreveu esta carta para hoje.'));
    if (papel === 'dia' && HUMORES[nota.humor]) { const h = el('p', 'esc-humor-lido'); h.innerHTML = humorSvg(nota.humor) + '<span>Mar ' + HUMORES[nota.humor][0].toLowerCase() + '</span>'; folha.append(h); }
    if (papel === 'futuro') folha.append(el('p', 'esc-saudacao', 'Querida eu do futuro,'));
    if (nota.title) folha.append(el('h3', '', nota.title)); if (nota.content) folha.append(el('p', 'esc-lido', nota.content));
    for (const mural of muraisDe(nota)) { const bloco = el('div', 'esc-bloco'); if (mural.items.length) { const quadro = el('div', 'esc-mural'); quadro.append(...mural.items.map(figuraDe)); bloco.append(quadro); } if (mural.line.trim()) bloco.append(el('p', 'esc-legenda-lida', mural.line)); folha.append(bloco); }
    const pe = el('footer'); pe.append(botao('esc-cheio', 'Fechar', () => dlg.close()), botao('', 'Editar', () => { dlg.close(); editar(nota); }), botao('', 'Excluir', () => excluir(nota, dlg)));
    dlg.append(folha, pe); BeSom.toque('papel'); if (doPassado) setTimeout(() => BeSom.toque('harpa'), 500); dlg.showModal(); dlg.scrollTop = 0;
    if (!calmo.matches) folha.animate([{clipPath: 'inset(0 0 100% 0)', transform: 'translateY(-14px)'}, {clipPath: 'inset(0 0 0 0)', transform: 'none'}], {duration: 750, easing: 'cubic-bezier(.3,.8,.3,1)'});
  }

  /* ---------- A folha vira carta na garrafa ---------- */
  async function ritual(nota) {
    if (calmo.matches || document.hidden || !Element.prototype.animate) return;
    const cena = el('div', 'esc-ritual'), folha = el('div', 'esc-papel r-folha'), papel = papelDe(nota), selo = lacrada(nota); folha.dataset.papel = papel;
    folha.append(el('b', '', nota.title || ''), el('p', '', (nota.content || '').slice(0, 260)), el('i', 'r-rolo')); const vidro = el('div', 'r-garrafa'); vidro.innerHTML = garrafa(papel, selo);
    const pular = botao('r-pular', 'Pular'); cena.setAttribute('role', 'status'); cena.setAttribute('aria-label', 'Guardando a folha na garrafa'); cena.append(vidro, folha, pular); document.body.append(cena); pular.focus({preventScroll: true});
    const rolo = $('.rolo', vidro), rolha = $('.rolha', vidro), cera = $('.cera', vidro), anims = [], sons = [];
    const anima = (alvo, quadros, delay, duration, easing = 'cubic-bezier(.4,0,.2,1)') => { if (alvo) anims.push(alvo.animate(quadros, {delay, duration, easing, fill: 'both'})); };
    const som = (nome, quando) => sons.push(setTimeout(() => BeSom.toque(nome), quando));
    anima(cena, [{opacity: 0}, {opacity: 1}], 0, 350);
    anima(folha, [{height: '340px', transform: 'translate(-50%,-50%) scale(1.080)'}, {height: '340px', transform: 'translate(-50%,-50%)', offset: .25}, {height: '44px', transform: 'translate(-50%,-50%)'}], 250, 1250); som('papel', 450);
    anima(vidro, [{transform: 'translate(-50%,90vh) rotate(24deg)'}, {transform: 'translate(-50%,-50%) rotate(-13deg)'}], 900, 1000, 'cubic-bezier(.2,.9,.3,1)');
    anima(folha, [{translate: '0 0', scale: 1, rotate: '0deg', opacity: 1}, {translate: '118px -150px', scale: .62, rotate: '-13deg', opacity: 1, offset: .55}, {translate: '96px -34px', scale: .42, rotate: '-13deg', opacity: 0}], 1550, 850);
    anima(rolo, [{transform: 'translateX(150px) scale(.8)', opacity: 0}, {transform: 'translateX(70px) scale(.9)', opacity: 1, offset: .4}, {transform: 'none', opacity: 1}], 2150, 550);
    anima(rolha, [{transform: 'translate(90px,-30px) rotate(40deg)', opacity: 0}, {transform: 'translate(24px,0)', opacity: 1, offset: .6}, {transform: 'none', opacity: 1}], 2600, 480); som('bolha', 2950);
    let fim = 3150; if (cera) { anima(cera, [{transform: 'scale(2.400)', opacity: 0}, {transform: 'scale(.9)', opacity: 1, offset: .7}, {transform: 'none', opacity: 1}], 3050, 420, 'ease-in'); som('coracao', 3300); fim = 3650; }
    anima(vidro, [{translate: '0 0', rotate: '0deg'}, {translate: '0 -26px', rotate: '-5deg', offset: .25}, {translate: '0 95vh', rotate: '22deg'}], fim, 1050, 'cubic-bezier(.5,0,.8,.6)'); som('splash', fim + 450);
    anima(cena, [{opacity: 1}, {opacity: 0}], fim + 800, 300);
    await new Promise(pronto => { const acabar = () => { clearTimeout(limite); removeEventListener('keydown', tecla); removeEventListener('hashchange', acabar); sons.forEach(clearTimeout); cena.remove(); pronto(); }, limite = setTimeout(acabar, fim + 1150), tecla = e => { if (e.key === 'Escape') acabar(); }; addEventListener('keydown', tecla); addEventListener('hashchange', acabar); cena.onclick = acabar; });
  }

  return {render, bind, lacrada, chegou, nomeDe};
})();
