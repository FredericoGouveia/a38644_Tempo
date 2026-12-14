const TEMPO_KEY = "a1c39d3fbf621f2262aea0ff8f616586";
const UNSPLASH_KEY = "XnuVN40YRLZgYMC7445Uc9Qnp8Y5VIXPxgEmqIAkC8k";

const semAcentos = (t) =>
  (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const nomesPaises = (() => {
  try {
    return new Intl.DisplayNames(["pt"], { type: "region" });
  } catch {
    return null;
  }
})();

const nomePais = (codigo) => {
  if (!codigo) return "";
  try {
    return (nomesPaises && nomesPaises.of(codigo)) || codigo;
  } catch {
    return codigo;
  }
};

const TODOS_LUGARES = [...LUGARES.aldeias, ...LUGARES.cidades, ...LUGARES.paises];

function lugarPorId(id) {
  return TODOS_LUGARES.find((l) => l.id === id) || null;
}

function categoriaDe(lugar) {
  if (!lugar) return "cidades";
  for (const cat of ["aldeias", "cidades", "paises"]) {
    if (LUGARES[cat].some((l) => l.id === lugar.id)) return cat;
  }
  return "cidades";
}

function lerJSON(chave, padrao) {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? JSON.parse(bruto) : padrao;
  } catch {
    return padrao;
  }
}

function guardarJSON(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    /* modo privado ou limite cheio */
  }
}

let unidades = localStorage.getItem("ceu.unidades") === "imperial" ? "imperial" : "metric";
const simboloUnidade = () => (unidades === "metric" ? "°C" : "°F");

let lugarAtual = null;
let carrosselFundo = null;
let fotosFundo = [];

const cacheUnsplash = new Map();

async function buscarUnsplash(termo) {
  const chave = semAcentos(termo);
  if (!chave) return [];
  if (cacheUnsplash.has(chave)) return cacheUnsplash.get(chave);

  try {
    const url =
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(termo)}` +
      `&orientation=landscape&per_page=10&client_id=${UNSPLASH_KEY}`;
    const resposta = await fetch(url);
    if (!resposta.ok) throw new Error(`Unsplash ${resposta.status}`);
    const dados = await resposta.json();

    const fotos = (dados.results || [])
      .filter((f) => !f.premium && f.width > f.height)
      .slice(0, 4)
      .map((f) => {
        const separador = f.urls.raw.includes("?") ? "&" : "?";
        return {
          url: `${f.urls.raw}${separador}w=1920&q=70&fit=crop&auto=format`,
          autor: f.user.name,
          link: f.links.html,
        };
      });

    cacheUnsplash.set(chave, fotos);
    return fotos;
  } catch (erro) {
    console.warn("Sem fotos do Unsplash:", erro);
    cacheUnsplash.set(chave, []);
    return [];
  }
}

const miniatura = (url, largura = 640) =>
  (url || "").replace(/([?&])w=\d+/, `$1w=${largura}`);

function garantirToasts() {
  let alvo = document.getElementById("toasts");
  if (!alvo) {
    alvo = document.createElement("div");
    alvo.id = "toasts";
    alvo.className = "toast-container position-fixed bottom-0 end-0 p-3";
    document.body.appendChild(alvo);
  }
  return alvo;
}

function toast(mensagem, tipo = "secondary") {
  const alvo = garantirToasts();
  const el = document.createElement("div");
  el.className = `toast align-items-center text-bg-${tipo} border-0`;
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  el.innerHTML =
    '<div class="d-flex"><div class="toast-body"></div>' +
    '<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Fechar"></button></div>';
  el.querySelector(".toast-body").textContent = mensagem;
  alvo.appendChild(el);
  el.addEventListener("hidden.bs.toast", () => el.remove());
  bootstrap.Toast.getOrCreateInstance(el, { delay: 4000 }).show();
}

function atualizarCredito(indice = 0) {
  const alvo = document.getElementById("creditoFoto");
  if (!alvo) return;
  const foto = fotosFundo[indice];
  if (!foto) {
    alvo.textContent = "Fotografias: Unsplash";
    return;
  }
  const link = foto.link.includes("utm_source")
    ? foto.link
    : `${foto.link}?utm_source=ceu_aberto&utm_medium=referral`;
  alvo.innerHTML = "";
  alvo.append("Foto de ");
  const a = document.createElement("a");
  a.href = link;
  a.target = "_blank";
  a.rel = "noopener";
  a.textContent = foto.autor || "Unsplash";
  alvo.append(a, " / Unsplash");
}

function montarFundo(lugar) {
  const el = document.getElementById("carrosselFundo");
  if (!el) return;

  const fotos = (lugar && Array.isArray(lugar.fotos) ? lugar.fotos : []).slice(0, 5);
  fotosFundo = fotos;

  const inner = el.querySelector(".carousel-inner");
  if (!fotos.length) {
    inner.innerHTML = '<div class="carousel-item active"><div class="fundo-vazio"></div></div>';
  } else {
    inner.innerHTML = fotos
      .map(
        (foto, i) => `
        <div class="carousel-item ${i === 0 ? "active" : ""}">
          <img src="${foto.url}" alt="${lugar ? lugar.nome : "Paisagem"}" ${i === 0 ? "" : 'loading="lazy"'} draggable="false">
        </div>`
      )
      .join("");
  }

  const badge = document.getElementById("fotoAtual");
  if (badge) {
    badge.textContent = lugar
      ? `${lugar.bandeira ? lugar.bandeira + " " : ""}${lugar.nome}`
      : "—";
  }

  if (carrosselFundo) {
    carrosselFundo.dispose();
    carrosselFundo = null;
  }
  if (fotos.length > 1) {
    carrosselFundo = new bootstrap.Carousel(el, { interval: 7000, pause: false });
    carrosselFundo.cycle();
  }
  atualizarCredito(0);
}

function registarRecente(lugar) {
  let recentes = lerJSON("ceu.recentes", []);
  recentes = recentes.filter((l) => !(l.nome === lugar.nome && l.sub === lugar.sub));
  recentes.unshift(lugar);
  guardarJSON("ceu.recentes", recentes.slice(0, 6));
}

function renderizarRecentes() {
  const lista = document.getElementById("listaRecentes");
  if (!lista) return;
  const recentes = lerJSON("ceu.recentes", []);
  if (!recentes.length) {
    lista.innerHTML = '<p class="small text-secondary-emphasis mb-0">Ainda não há locais recentes.</p>';
    return;
  }
  lista.innerHTML = recentes
    .map(
      (l, i) => `
      <button type="button" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center gap-3 text-start" data-indice="${i}">
        <span><span class="fw-medium">${l.bandeira || ""} ${l.nome}</span><br><small class="text-secondary-emphasis">${l.sub || ""}</small></span>
        <i class="bi bi-chevron-right small opacity-50"></i>
      </button>`
    )
    .join("");
}

function atualizarUrl(lugar) {
  try {
    const url = new URL(location.href);
    if (lugar && lugar.id && !lugar.id.startsWith("custom-") && !lugar.id.startsWith("geo-")) {
      url.searchParams.set("lugar", lugar.id);
    } else {
      url.searchParams.delete("lugar");
    }
    url.searchParams.delete("q");
    history.replaceState(null, "", url);
  } catch {
    /* histórico indisponível */
  }
}

function selecionarLugar(lugar, opcoes = {}) {
  if (!lugar) return;
  lugarAtual = lugar;
  guardarJSON("ceu.lugar", lugar);
  if (!opcoes.semRecente) registarRecente(lugar);
  montarFundo(lugar);
  atualizarUrl(lugar);
  document.dispatchEvent(new CustomEvent("ceu:lugar", { detail: lugar }));
}

function menuCategoria(titulo, categoria) {
  return `
    <li class="nav-item dropdown">
      <a class="nav-link dropdown-toggle py-1" href="#" role="button" data-bs-toggle="dropdown" aria-expanded="false">${titulo}</a>
      <ul class="dropdown-menu dropdown-menu-dark menu-fotos" data-categoria="${categoria}"></ul>
    </li>`;
}

function montarTopo() {
  const topo = document.getElementById("topo");
  if (!topo) return;

  const pagina = location.pathname.split("/").pop() || "index.html";
  const linkNav = (arquivo, texto) => {
    const ativo = pagina === arquivo;
    return `<li class="nav-item"><a class="nav-link${ativo ? " active" : ""}"${ativo ? ' aria-current="page"' : ""} href="${arquivo}">${texto}</a></li>`;
  };

  topo.innerHTML = `
    <nav class="navbar navbar-expand-lg navbar-dark navbar-vidro">
      <div class="container-fluid px-3 px-lg-4">
        <a class="navbar-brand d-flex align-items-center gap-2" href="index.html">
          <i class="bi bi-cloud-sun-fill text-warning fs-4" aria-hidden="true"></i>
          <span class="fw-semibold">Céu Aberto</span>
        </a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#menuTempo"
          aria-controls="menuTempo" aria-expanded="false" aria-label="Abrir menu">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="menuTempo">
          <ul class="navbar-nav me-auto ms-lg-3">
            ${linkNav("index.html", "Tempo")}
            ${linkNav("mapa.html", "Mapa")}
            ${linkNav("galeria.html", "Galeria")}
          </ul>
          <form class="d-flex gap-2 my-2 my-lg-0" id="formProcura" role="search">
            <div class="input-group input-group-sm flex-grow-1 procura-campo">
              <span class="input-group-text bg-transparent border-end-0 text-secondary-emphasis"><i class="bi bi-search"></i></span>
              <input id="campoCidade" class="form-control border-start-0" type="search"
                placeholder="Cidade, vila ou país…" aria-label="Procurar local" autocomplete="off"
                list="sugestoesLocais">
            </div>
            <button class="btn btn-sm btn-outline-light" type="submit">Procurar</button>
            <datalist id="sugestoesLocais"></datalist>
          </form>
          <div class="d-flex gap-2 ms-lg-2 my-2 my-lg-0">
            <button class="btn btn-sm btn-outline-light" id="btnLocalizacao" type="button"
              title="Usar a minha localização" aria-label="Usar a minha localização">
              <i class="bi bi-geo-alt" aria-hidden="true"></i>
            </button>
            <button class="btn btn-sm btn-outline-light" id="btnRecentes" type="button"
              title="Locais recentes" aria-label="Locais recentes"
              data-bs-toggle="offcanvas" data-bs-target="#painelRecentes">
              <i class="bi bi-clock-history" aria-hidden="true"></i>
            </button>
            <button class="btn btn-sm btn-outline-light" id="btnUnidades" type="button"
              title="Mudar unidades" aria-label="Mudar unidades">${simboloUnidade()}</button>
          </div>
        </div>
      </div>
    </nav>
    <nav class="navbar navbar-dark navbar-fotos px-0" aria-label="Fotografias por categoria">
      <div class="container-fluid px-3 px-lg-4 d-flex flex-wrap align-items-center gap-2 py-1">
        <span class="text-uppercase small text-secondary-emphasis me-1">
          <i class="bi bi-images me-1" aria-hidden="true"></i>Fotos
        </span>
        <ul class="navbar-nav flex-row flex-wrap align-items-center gap-1">
          ${menuCategoria("Aldeias", "aldeias")}
          ${menuCategoria("Cidades", "cidades")}
          ${menuCategoria("Países", "paises")}
        </ul>
        <div class="ms-auto d-flex align-items-center gap-2">
          <span class="badge rounded-pill text-bg-dark border border-secondary-subtle" id="fotoAtual">—</span>
          <button class="btn btn-sm btn-outline-light" id="btnFotoAleatoria" type="button"
            title="Fotos de outro lugar" aria-label="Fotos de outro lugar">
            <i class="bi bi-shuffle" aria-hidden="true"></i>
          </button>
        </div>
      </div>
    </nav>`;

  topo.querySelectorAll(".menu-fotos").forEach((ul) => {
    const categoria = ul.dataset.categoria;
    ul.innerHTML = LUGARES[categoria]
      .map(
        (l) => `
        <li><a class="dropdown-item py-2" href="#" data-lugar="${l.id}">
          <span class="me-1">${l.bandeira || ""}</span>${l.nome}
          <span class="d-block small text-secondary-emphasis ms-4">${l.sub}</span>
        </a></li>`
      )
      .join("");
  });

  topo.addEventListener("click", (evento) => {
    const alvo = evento.target.closest("[data-lugar]");
    if (!alvo) return;
    evento.preventDefault();
    const lugar = lugarPorId(alvo.dataset.lugar);
    const dropdown = alvo.closest(".dropdown");
    if (dropdown) {
      const alternador = dropdown.querySelector('[data-bs-toggle="dropdown"]');
      bootstrap.Dropdown.getOrCreateInstance(alternador).hide();
    }
    if (lugar) selecionarLugar(lugar);
  });

  document.getElementById("formProcura").addEventListener("submit", (evento) => {
    evento.preventDefault();
    const termo = document.getElementById("campoCidade").value.trim();
    if (!termo) return;
    location.href = `index.html?q=${encodeURIComponent(termo)}`;
  });

  const campoCidade = document.getElementById("campoCidade");
  const sugestoes = document.getElementById("sugestoesLocais");
  let temporizadorSugestoes = null;

  campoCidade.addEventListener("input", () => {
    clearTimeout(temporizadorSugestoes);
    const termo = campoCidade.value.trim();
    if (termo.length < 2) {
      sugestoes.replaceChildren();
      return;
    }
    temporizadorSugestoes = setTimeout(async () => {
      try {
        const resposta = await fetch(
          `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(termo)}&limit=5&appid=${TEMPO_KEY}`
        );
        if (!resposta.ok) return;
        const locais = await resposta.json();
        sugestoes.replaceChildren(
          ...locais.map((local) => {
            const opcao = document.createElement("option");
            opcao.value = `${local.name}${local.country ? ", " + local.country : ""}`;
            if (local.state) opcao.label = local.state;
            return opcao;
          })
        );
      } catch {
        /* sem sugestões */
      }
    }, 400);
  });

  const botaoUnidades = document.getElementById("btnUnidades");
  botaoUnidades.addEventListener("click", () => {
    unidades = unidades === "metric" ? "imperial" : "metric";
    localStorage.setItem("ceu.unidades", unidades);
    botaoUnidades.textContent = simboloUnidade();
    toast(unidades === "metric" ? "Unidades: Celsius e km/h" : "Unidades: Fahrenheit e mph");
    document.dispatchEvent(new CustomEvent("ceu:unidades", { detail: unidades }));
  });

  document.getElementById("btnLocalizacao").addEventListener("click", usarLocalizacao);

  document.getElementById("btnFotoAleatoria").addEventListener("click", () => {
    const opcoes = TODOS_LUGARES.filter((l) => !lugarAtual || l.id !== lugarAtual.id);
    const lugar = opcoes[Math.floor(Math.random() * opcoes.length)];
    if (!lugar) return;
    selecionarLugar(lugar);
    toast(`Fotos de ${lugar.nome}`, "secondary");
  });

  document.getElementById("painelRecentes").addEventListener("show.bs.offcanvas", renderizarRecentes);
  document.getElementById("listaRecentes").addEventListener("click", (evento) => {
    const botao = evento.target.closest("[data-indice]");
    if (!botao) return;
    const recentes = lerJSON("ceu.recentes", []);
    const lugar = recentes[Number(botao.dataset.indice)];
    if (!lugar) return;
    const painel = bootstrap.Offcanvas.getInstance(document.getElementById("painelRecentes"));
    if (painel) painel.hide();
    selecionarLugar(lugar);
    if (!document.getElementById("painelAtual")) location.href = "index.html";
  });
}

async function usarLocalizacao() {
  const botao = document.getElementById("btnLocalizacao");
  if (!botao) return;
  if (!navigator.geolocation) {
    toast("O navegador não suporta geolocalização.", "danger");
    return;
  }

  botao.disabled = true;
  botao.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>';

  navigator.geolocation.getCurrentPosition(
    async (posicao) => {
      try {
        const lat = posicao.coords.latitude;
        const lon = posicao.coords.longitude;
        const resposta = await fetch(
          `https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${TEMPO_KEY}`
        );
        const dados = await resposta.json();
        const nome = dados?.[0]?.name || "A minha localização";
        const sub = nomePais(dados?.[0]?.country);
        const fotos = await buscarUnsplash(`${nome} ${sub}`.trim());
        const lugar = {
          id: `geo-${lat.toFixed(3)}-${lon.toFixed(3)}`,
          nome,
          sub,
          lat,
          lon,
          busca: nome,
          bandeira: "",
          fotos,
        };
        const estavaNoTempo = Boolean(document.getElementById("painelAtual"));
        selecionarLugar(lugar);
        if (!estavaNoTempo) location.href = "index.html";
      } catch (erro) {
        console.error(erro);
        toast("Não foi possível obter os dados desta localização.", "danger");
      } finally {
        botao.disabled = false;
        botao.innerHTML = '<i class="bi bi-geo-alt" aria-hidden="true"></i>';
      }
    },
    (erro) => {
      botao.disabled = false;
      botao.innerHTML = '<i class="bi bi-geo-alt" aria-hidden="true"></i>';
      toast(
        erro.code === 1
          ? "Permissão de localização recusada."
          : "Não foi possível obter a localização.",
        "danger"
      );
    },
    { enableHighAccuracy: false, timeout: 10000 }
  );
}

function criarPainelRecentes() {
  const painel = document.createElement("div");
  painel.innerHTML = `
    <div class="offcanvas offcanvas-end" tabindex="-1" id="painelRecentes" aria-labelledby="tituloRecentes">
      <div class="offcanvas-header">
        <h2 class="offcanvas-title h5" id="tituloRecentes">
          <i class="bi bi-clock-history me-1" aria-hidden="true"></i>Locais recentes
        </h2>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Fechar"></button>
      </div>
      <div class="offcanvas-body">
        <div class="list-group" id="listaRecentes"></div>
        <p class="small text-secondary-emphasis mt-3 mb-0">Os locais ficam guardados neste navegador.</p>
      </div>
    </div>`;
  document.body.appendChild(painel.firstElementChild);
}

function montarRodape() {
  const rodape = document.getElementById("rodape");
  if (!rodape) return;
  rodape.innerHTML = `
    <div class="container d-flex flex-column flex-md-row align-items-center justify-content-between gap-2 small">
      <p class="mb-0">Dados: <a href="https://openweathermap.org/" target="_blank" rel="noopener">OpenWeather</a> · Fotografias: <a href="https://unsplash.com/" target="_blank" rel="noopener">Unsplash</a></p>
      <p class="mb-0 text-secondary-emphasis" id="creditoFoto">Fotografias: Unsplash</p>
    </div>`;
}

function iniciar() {
  criarPainelRecentes();
  montarTopo();
  montarRodape();

  document.getElementById("carrosselFundo").addEventListener("slid.bs.carousel", (evento) => {
    atualizarCredito(evento.to);
  });

  const params = new URLSearchParams(location.search);
  const idUrl = params.get("lugar");
  const guardado = lerJSON("ceu.lugar", null);
  const inicial =
    (idUrl && lugarPorId(idUrl)) ||
    (guardado && guardado.nome && guardado.lat != null ? guardado : null) ||
    lugarPorId("lisboa");

  lugarAtual = inicial;
  montarFundo(inicial);
  renderizarRecentes();
}

window.Ceu = {
  get lugar() {
    return lugarAtual;
  },
  get unidades() {
    return unidades;
  },
  selecionar: selecionarLugar,
  toast,
  buscarUnsplash,
  miniatura,
  lugarPorId,
  categoriaDe,
  nomePais,
};

iniciar();
