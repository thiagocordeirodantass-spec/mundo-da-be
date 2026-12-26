import React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
const worlds=[
 {id:'snoopy',number:'01',label:'Snoopy & Woodstock',symbol:'♡',title:'A beleza de nunca caminhar sozinho.',text:'Algumas amizades não precisam de grandes discursos. Elas aparecem, ficam e fazem qualquer telhado parecer o melhor lugar do mundo.',quote:'A vida fica mais leve quando alguém escolhe ficar ao nosso lado.'},
 {id:'chorao',number:'02',label:'Chorão',symbol:'✦',title:'Dias de luta. Dias de glória.',text:'Rua, mar, intensidade e verdade. Um espaço para lembrar que sentir demais também pode ser uma forma bonita de coragem.',quote:'Cada escolha é uma renúncia. Isso é a vida.'},
 {id:'office',number:'03',label:'The Office',symbol:'▣',title:'O extraordinário mora nas coisas comuns.',text:'Café, papel, silêncios engraçados e aquele amor que cresce devagar. Como Pam, ela encontra arte onde quase ninguém procura.',quote:'Não é preciso um grande momento para viver uma grande história.'},
 {id:'cigana',number:'04',label:'Alma cigana',symbol:'☾',title:'Livre para seguir todos os seus caminhos.',text:'Lua, intuição e movimento. Um universo para quem carrega mistério nos olhos e nunca nasceu para caber em lugares pequenos.',quote:'Confie na voz que chega antes de todas as respostas.'}
];
const journeys={
 cigana:{folder:'cigana',count:6,eyebrow:'LUA · INTUIÇÃO · CAMINHO',quotes:['A sua intuição conhece estradas que a razão ainda não alcançou.','Você não nasceu para caber: nasceu para descobrir.','Toda fase da lua lembra que mudar também é continuar inteira.','Há coragem na mulher que escuta a própria alma.','O caminho certo nem sempre é reto — mas sempre faz o coração respirar.','Que a liberdade nunca deixe de morar nos seus olhos.'],notes:['Um portal feito para desacelerar, ouvir o que existe por dentro e confiar mais na própria voz.','Aqui, cada carta guarda uma possibilidade; nenhuma determina seu destino, porque ele continua sendo escrito por você.','Ciclos não apagam quem você foi. Eles iluminam tudo o que você teve coragem de se tornar.','Ser sensível ao mundo também é uma força: significa perceber caminhos invisíveis para quase todo mundo.','Você pode mudar de direção sem se perder. Às vezes, é assim que finalmente nos encontramos.','A sua alma livre não precisa de permissão para ocupar o mundo com beleza, mistério e verdade.'],messages:['Respire fundo: a resposta que você procura talvez já esteja falando baixinho dentro de você.','Escolha uma direção que faça seus olhos brilharem — o resto do mapa aparece no caminho.','Honre suas fases. Você não precisa florescer do mesmo jeito todos os dias.','Bê, a sua força não está em nunca sentir medo, mas em continuar mesmo quando ele aparece.','Se um lugar diminuir sua luz, ele nunca foi o seu destino final.','Leve sua coragem, sua doçura e sua liberdade. É disso que o seu futuro precisa.']},
 snoopy:{folder:'snoopy',count:12,eyebrow:'EU, VOCÊ E O NOSSO JEITO DE AMAR',quotes:['Bê, meu lugar favorito sempre será ao seu lado.','Eu amei você durante todos esses anos, mesmo antes do nosso reencontro.','Você chegou e colocou cor onde meu mundo era silêncio.','Com você, até os dias comuns viram as minhas melhores lembranças.','Se eu pudesse escolher novamente, meu coração ainda escolheria você.','Nosso reencontro fez deste o melhor ano da minha vida.','Eu quero ser seu abrigo nos dias difíceis e sua companhia nos dias leves.','Você deu sentido ao caminho que eu ainda não sabia percorrer.','Meu amor por você mora nos detalhes, nos risos e em cada cuidado.','Como Snoopy e Woodstock, quero dividir com você todos os caminhos.','Você é a mulher incrível que faz meu coração se sentir em casa.','Meu coração ama você, pertence a você e sempre encontra você.'],notes:['Esta é a nossa história: dois caminhos que finalmente voltaram a se encontrar.','Eu esperei seis, sete anos para viver a felicidade de ter você perto novamente.','Você não apenas voltou para minha vida; você transformou tudo dentro dela.','Amar você é reconhecer beleza até nos momentos mais simples.','Entre tantas possibilidades, é com você que eu quero construir os próximos capítulos.','Obrigado por fazer este ano ter uma luz que nenhum outro teve.','Quero cuidar de você com a mesma coragem com que você enfrenta o mundo.','Hoje eu sei que casa também pode ser uma pessoa — e, para mim, essa pessoa é você.','Cada pequeno momento seu se tornou uma parte preciosa do meu mundo.','Não importa a distância do caminho, eu quero continuar seguindo junto com você.','Minha Bê, você é forte, guerreira, linda e muito mais especial do que imagina.','Eu amo você com tudo o que fui, com tudo o que sou e com tudo o que ainda serei.'],messages:['Mesmo em um universo inteiro de possibilidades, eu procuraria você.','A distância levou tempo, mas nunca conseguiu ensinar meu coração a esquecer você.','Foi você quem devolveu cor aos lugares em mim que já estavam ficando cinza.','Meu dia favorito não está no calendário: é qualquer dia em que tenho você por perto.','Se a vida recomeçasse agora, minha primeira escolha ainda seria segurar sua mão.','Nos reencontrar foi a resposta bonita que o tempo guardou para nós.','Quando o mundo pesar, quero lembrar você de que não precisa carregá-lo sozinha.','Você não entrou apenas na minha história; tornou-se o sentido dela.','Eu amo o seu sorriso, sua coragem e até os pequenos jeitos que talvez só eu perceba.','Quero ser seu companheiro de telhado, de estrada, de silêncio e de sonho.','Minha Bê, nunca se esqueça: a mulher que eu vejo em você é extraordinária.','Meu coração não está procurando um lugar. Ele já encontrou você.']},
 chorao:{folder:'chorao',count:8,eyebrow:'CHARLIE BROWN JR. · ETERNO CHORÃO',quotes:['Dias de luta, dias de glória.','O impossível é só questão de opinião.','Cada escolha é uma renúncia.','Histórias, nossas histórias.','Livre pra poder sorrir.','Só os loucos sabem.','Ela vai voltar.','Viver, viver e ser livre.'],notes:['Intensidade não é defeito. É a coragem de estar inteiro em tudo o que se vive.','Para quem cai, levanta, sacode a poeira e volta ainda mais verdadeiro.','Rua, skate e música: um mundo construído sem pedir licença para existir.','Toda escolha deixa algo para trás, mas também abre espaço para um novo caminho.','A liberdade começa quando a gente deixa de viver para a expectativa dos outros.','Há sentimentos que só quem ama de verdade consegue compreender.','Algumas histórias encontram o caminho de volta porque nunca deixaram de pertencer uma à outra.','Que nunca falte coragem para viver intensamente, amar sinceramente e continuar.'],messages:['Sua intensidade não é exagero; é a prova de que você ainda vive com verdade.','Toda cicatriz sua também conta a história de uma mulher que decidiu levantar.','Não peça licença para ocupar o mundo com a força, a voz e a beleza que são suas.','Escolher você mesma nunca será egoísmo; será o começo da sua liberdade.','Que ninguém diminua o tamanho dos sonhos que fazem seus olhos brilharem.','Só quem ama de verdade entende: algumas conexões sobrevivem até ao tempo.','Nós voltamos um para o outro porque há histórias que se recusam a terminar.','Viva livre, ame inteira e nunca deixe o medo escolher o seu caminho.']},
 office:{folder:'pam',count:7,eyebrow:'PAM BEESLY · THE OFFICE',quotes:['Há muita beleza nas coisas comuns. Não é justamente esse o ponto?','Eu não quero mais ser uma pessoa que tem medo de conseguir o que quer.','Às vezes é preciso uma coragem silenciosa para mudar a própria história.','A arte começa quando você para de pedir permissão para tentar.','O amor verdadeiro cresce nos intervalos, nos olhares e nos dias comuns.','Ser delicada nunca significou ser fraca.','A melhor versão da sua vida começa quando você decide escolhê-la.'],notes:['Como Pam, você percebe detalhes que tornam o cotidiano muito mais bonito.','Este capítulo é sobre confiar na própria voz, mesmo quando ela ainda fala baixinho.','Toda mudança importante começa com alguém dizendo: eu mereço algo diferente.','Criar é deixar uma parte de si existir no mundo sem medo do julgamento.','Nem todo grande amor começa com uma cena grandiosa; alguns nascem perto de uma mesa, uma caneca e muita cumplicidade.','Há uma força enorme em continuar sensível sem permitir que o mundo apague quem você é.','Pam encontrou sua arte, sua coragem e seu caminho. Que você nunca deixe de procurar os seus.'],messages:['Seu jeito de notar o que quase ninguém vê transforma o cotidiano em arte.','Mesmo quando sua voz tremer, ela ainda merece ser ouvida.','Você não precisa continuar em um lugar que já não comporta quem se tornou.','Crie primeiro para você; o mundo pode aprender a enxergar depois.','Eu amo nossa cumplicidade, nossos detalhes e tudo o que existe nos intervalos.','Sua delicadeza é uma força rara — preserve-a sem deixar que ninguém a use contra você.','Escolha a vida que faz sentido para você, mesmo que seja preciso redesenhar o caminho.']}
};
function WorldArt({world}) {
  const journey = journeys[world.id];
  return <div className="world-letter-list">
    {journey.quotes.map((quote, index) => <article key={quote} className="world-letter-card">
      {world.id !== "cigana" && <img className="world-letter-photo" src={`./assets/worlds/${journey.folder}/${journey.folder}-${String(index + 1).padStart(2, "0")}.jpg`} alt={`${world.label} — momento ${index + 1}`} loading="eager" decoding="async"/>}
      <span className="world-letter-symbol" aria-hidden="true">{world.symbol}</span>
      <h2>{quote}</h2>
      <p>{journey.notes[index]}</p>
      <details>
        <summary>Descobrir mensagem</summary>
        <p>{journey.messages[index]}</p>
      </details>
    </article>)}
  </div>;
}

const islands = [
  ['about', 'Isso é sobre você', null],
  ['movies', 'Filmes', './assets/aquamarine-2006.webp'],
  ['books', 'Leitura', './assets/book-covers/o-pequeno-principe.webp'],
  ['write', 'Escrever', './assets/island-writing.webp']
];

const worldCovers = {
  snoopy: './assets/worlds/snoopy/snoopy-01.jpg',
  chorao: './assets/worlds/chorao/chorao-01.jpg',
  office: './assets/worlds/pam/pam-01.jpg'
};

function World() {
  // O endereço guarda o universo aberto: o botão voltar do navegador funciona e o link pode ser compartilhado.
  const selected = worlds.find(world => location.hash === '#mundo-' + world.id);
  const resume = selected ? [] : window.beContinue?.() || [];

  if (selected) return <div className={'enchanted-world world-' + selected.id + ' full-world'}>
    <a className="world-dashboard-back" href="#home">← Voltar ao Mundo da Bê</a>
    <section className="world-opening">
      <b aria-hidden="true">{selected.symbol}</b>
      <h1>{selected.title}</h1>
      <p>{selected.text}</p>
      <blockquote>{selected.quote}</blockquote>
    </section>
    <WorldArt world={selected}/>
  </div>;

  return <div className="world-island-map">
    <header className="world-island-heading">
      <h1>Escolha uma ilha.</h1>
    </header>
    {resume.length > 0 && <section className="world-resume" aria-label="Continue de onde parou">
      {resume.map(item => <button type="button" key={item.key} onClick={item.open}>
        <small>{item.label}</small><strong>{item.title}</strong><span>{item.detail}</span>
        {item.percent > 0 && <progress max="100" value={item.percent} aria-label="Progresso"/>}
      </button>)}
    </section>}
    <div className="world-island-water">
      <svg viewBox="0 0 1000 440" preserveAspectRatio="none" aria-hidden="true" className="world-island-routes">
        <path d="M500 220Q290 200 125 100 M500 220Q450 100 375 80 M500 220Q550 100 625 80 M500 220Q710 200 875 100 M500 220Q290 255 125 355 M500 220Q450 310 375 375 M500 220Q550 310 625 375 M500 220Q710 255 875 355"/>
      </svg>
    <nav className="world-island-row" aria-label="Seções do Mundo da Bê">
      {islands.map(([id, title, cover]) => <a href={'#' + id} key={id} className="world-island" data-island={id}>
        <span className="world-island-frame">{cover
          ? <img src={cover} alt="" decoding="async"/>
          : <span className="island-envelope" aria-hidden="true">♡</span>}</span>
        <strong>{title}</strong>
      </a>)}
    </nav>

    <div className="world-island-current" aria-hidden="true">
      <img src="./assets/mermaid-map.webp" alt="" decoding="async"/>
    </div>

    <section className="world-island-row" aria-label="Universos favoritos">
      {worlds.map(world => <a className="world-island" data-island={world.id} key={world.id} href={'#mundo-' + world.id}>
        <span className="world-island-frame">{worldCovers[world.id]
          ? <img src={worldCovers[world.id]} alt="" loading="lazy" decoding="async"/>
          : <span className="world-island-emblem" aria-hidden="true">{world.symbol}</span>}</span>
        <strong>{world.label}</strong>
      </a>)}
    </section>
    </div>

    <nav className="world-island-links" aria-label="Mais seções">
      <a href="#musicas">Músicas</a>
      <a href="#posters">Pôsteres</a>
      <a href="#reforma-tributaria">Reforma Tributária</a>
    </nav>
  </div>;
}

let root;window.mountBeWorld=element=>{root?.unmount();root=createRoot(element);flushSync(()=>root.render(<World/>))};window.unmountBeWorld=()=>{root?.unmount();root=null};
