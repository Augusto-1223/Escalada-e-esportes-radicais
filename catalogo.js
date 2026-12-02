const lista = document.querySelector('#lista-catalogo');
const resumo = document.querySelector('#resumo');
const estatisticasReduce = document.querySelector('#estatisticas-reduce');
const mensagemVazia = document.querySelector('#mensagem-vazia');
const filtros = document.querySelector('#filtros');
const selectCategoria = document.querySelector('#categoria');
const modelo = document.querySelector('#tpl-item-catalogo');

const CHAVE_FAVORITOS = 'favoritos_escalada_radicais_a3';
let itens = [];
const favoritos = new Set(JSON.parse(localStorage.getItem(CHAVE_FAVORITOS) ?? '[]'));

function preencherCategorias(dados) {
  const categoriasUnicas = [...new Set(dados.map((item) => item.categoria))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR')
  );

  for (const cat of categoriasUnicas) {
    const option = document.createElement('option');
    option.value = cat;
    option.textContent = cat;
    selectCategoria.append(option);
  }
}

function criarCartao(item) {
  const cartao = modelo.content.firstElementChild.cloneNode(true);
  cartao.dataset.id = String(item.id);
  cartao.dataset.iniciantes = String(item.seguro_para_iniciantes);

  cartao.querySelector('.item-nome').textContent = item.nome;
  cartao.querySelector('.item-categoria').textContent = `Categoria: ${item.categoria}`;
  cartao.querySelector('.item-local').textContent = `Local: ${item.local.cidade} — ${item.local.estado}`;
  cartao.querySelector('.item-metricas').textContent =
    `Dificuldade: ${item.dificuldade_nivel}/10 · Altura/Altitude: ${item.altura_metros} m · ` +
    `Iniciantes: ${item.seguro_para_iniciantes ? 'Sim' : 'Não'}`;
  cartao.querySelector('.item-tags').textContent = `Tags: ${item.tags.join(', ')}`;

  const botao = cartao.querySelector('.fav-btn');
  const ehFavorito = favoritos.has(item.id);
  botao.setAttribute('aria-pressed', String(ehFavorito));
  botao.textContent = ehFavorito ? '★ Favorito' : '☆ Favoritar';

  return cartao;
}

function atualizarResumoReduce(visiveis) {
  if (visiveis.length === 0) {
    estatisticasReduce.textContent =
      'Resumo (reduce): 0 itens visíveis · Média de dificuldade: 0,0 · Maior altura/altitude: 0 m.';
    return;
  }

  const somaDificuldade = visiveis.reduce((acumulador, item) => acumulador + item.dificuldade_nivel, 0);
  const mediaDificuldade = (somaDificuldade / visiveis.length).toFixed(1);

  const maiorAltura = visiveis.reduce(
    (maximo, item) => (item.altura_metros > maximo ? item.altura_metros : maximo),
    0
  );

  const totalIniciantes = visiveis.reduce(
    (total, item) => total + (item.seguro_para_iniciantes ? 1 : 0),
    0
  );

  estatisticasReduce.textContent =
    `Resumo (reduce): média de dificuldade ${mediaDificuldade}/10 · ` +
    `maior altura/altitude ${maiorAltura} m · seguros para iniciantes: ${totalIniciantes}.`;
}

function obterVisiveis() {
  const dadosForm = new FormData(filtros);
  const termo = String(dadosForm.get('busca') ?? '').trim().toLowerCase();
  const categoriaEscolhida = String(dadosForm.get('categoria') ?? '');
  const ordem = String(dadosForm.get('ordem') ?? 'nome');
  const soIniciantes = dadosForm.has('apenasIniciantes');

  const filtrados = itens.filter((item) => {
    const correspondeCategoria = !categoriaEscolhida || item.categoria === categoriaEscolhida;
    const correspondeIniciantes = !soIniciantes || item.seguro_para_iniciantes;

    const textoBusca = [
      item.nome,
      item.categoria,
      item.local.cidade,
      item.local.estado,
      ...item.tags
    ]
      .join(' ')
      .toLowerCase();

    const correspondeBusca = !termo || textoBusca.includes(termo);
    return correspondeCategoria && correspondeIniciantes && correspondeBusca;
  });

  return filtrados.toSorted((a, b) => {
    if (ordem === 'dificuldade-desc') {
      return b.dificuldade_nivel - a.dificuldade_nivel || a.nome.localeCompare(b.nome, 'pt-BR');
    }
    if (ordem === 'dificuldade-asc') {
      return a.dificuldade_nivel - b.dificuldade_nivel || a.nome.localeCompare(b.nome, 'pt-BR');
    }
    if (ordem === 'altura-desc') {
      return b.altura_metros - a.altura_metros || a.nome.localeCompare(b.nome, 'pt-BR');
    }
    return a.nome.localeCompare(b.nome, 'pt-BR');
  });
}

function mostrar() {
  const visiveis = obterVisiveis();

  lista.replaceChildren(...visiveis.map(criarCartao));

  const qtdFavoritosVisiveis = visiveis.filter((item) => favoritos.has(item.id)).length;
  resumo.textContent =
    `Exibindo ${visiveis.length} de ${itens.length} atividade(s) · ` +
    `${qtdFavoritosVisiveis} favorita(s) na seleção (${favoritos.size} no total).`;

  atualizarResumoReduce(visiveis);
  mensagemVazia.hidden = visiveis.length > 0;
}

lista.addEventListener('click', (evento) => {
  const botao = evento.target.closest('.fav-btn');
  if (!botao) return;

  const cartao = botao.closest('.card');
  if (!cartao) return;

  const id = Number(cartao.dataset.id);
  if (favoritos.has(id)) {
    favoritos.delete(id);
  } else {
    favoritos.add(id);
  }

  localStorage.setItem(CHAVE_FAVORITOS, JSON.stringify([...favoritos]));
  mostrar();
});

filtros.addEventListener('input', mostrar);
filtros.addEventListener('change', mostrar);

async function carregar() {
  try {
    const resposta = await fetch('dados.json');
    if (!resposta.ok) {
      throw new Error(`HTTP ${resposta.status}`);
    }
    const dados = await resposta.json();
    if (!Array.isArray(dados)) {
      throw new Error('Formato JSON inválido');
    }
    itens = dados;
    preencherCategorias(itens);
    mostrar();
  } catch (erro) {
    resumo.textContent = `Não foi possível carregar o catálogo (${erro.message}).`;
    estatisticasReduce.textContent = '';
    mensagemVazia.hidden = true;
    lista.replaceChildren();
  }
}

carregar();
