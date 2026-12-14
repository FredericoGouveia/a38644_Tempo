const TITULOS_GALERIA = {
  aldeias: "Aldeias",
  cidades: "Cidades",
  paises: "Países",
  todas: "Todos os lugares",
};

const ETIQUETAS_CATEGORIA = {
  aldeias: "Aldeia",
  cidades: "Cidade",
  paises: "País",
};

let categoriaGaleria = (() => {
  const hash = location.hash.replace("#", "");
  if (["aldeias", "cidades", "paises", "todas"].includes(hash)) return hash;
  return Ceu.categoriaDe(Ceu.lugar);
})();

let lugarModal = null;
let indiceModal = 0;

function lugaresDaGaleria() {
  if (categoriaGaleria === "todas") {
    return [
      ...LUGARES.aldeias.map((l) => ({ lugar: l, categoria: "aldeias" })),
      ...LUGARES.cidades.map((l) => ({ lugar: l, categoria: "cidades" })),
      ...LUGARES.paises.map((l) => ({ lugar: l, categoria: "paises" })),
    ];
  }
  return LUGARES[categoriaGaleria].map((l) => ({ lugar: l, categoria: categoriaGaleria }));
}

function renderizarGaleria() {
  const grelha = document.getElementById("grelhaGaleria");
  const itens = lugaresDaGaleria();

  document.getElementById("tituloGaleria").textContent = TITULOS_GALERIA[categoriaGaleria];
  document.getElementById("contagemGaleria").textContent =
    `${itens.length} ${itens.length === 1 ? "lugar" : "lugares"}`;

  document.querySelectorAll("[data-categoria-galeria]").forEach((botao) => {
    botao.classList.toggle("active", botao.dataset.categoriaGaleria === categoriaGaleria);
    botao.setAttribute("aria-pressed", String(botao.dataset.categoriaGaleria === categoriaGaleria));
  });

  grelha.innerHTML = itens
    .map(({ lugar, categoria }) => {
      const capa = lugar.fotos[0];
      const imagem = capa
        ? Ceu.miniatura(capa.url, 800)
        : `https://placehold.co/800x500/0e1720/8fa9bf?text=${encodeURIComponent(lugar.nome)}`;

      return `
      <div class="col">
        <article class="card cartao-vidro cartao-galeria h-100 border-0" data-id="${lugar.id}">
          <img src="${imagem}" class="card-img-top" alt="Vista de ${lugar.nome}" loading="lazy">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-start gap-2">
              <div>
                <h3 class="h5 mb-1">${lugar.bandeira ? lugar.bandeira + " " : ""}${lugar.nome}</h3>
                <p class="small texto-suave mb-0">${lugar.sub}</p>
              </div>
              <span class="badge text-bg-dark border border-secondary-subtle">
                ${categoriaGaleria === "todas" ? ETIQUETAS_CATEGORIA[categoria] : `${lugar.fotos.length} fotos`}
              </span>
            </div>
            <div class="d-flex gap-2 mt-3">
              <button type="button" class="btn btn-sm btn-outline-light">
                <i class="bi bi-images me-1" aria-hidden="true"></i>Ver fotos
              </button>
              <a class="btn btn-sm btn-primary" href="index.html?lugar=${lugar.id}">
                <i class="bi bi-cloud-sun me-1" aria-hidden="true"></i>Ver tempo
              </a>
            </div>
          </div>
        </article>
      </div>`;
    })
    .join("");
}

function atualizarCreditoModal() {
  const alvo = document.getElementById("creditoModal");
  if (!alvo) return;
  const foto =
    lugarModal && lugarModal.fotos ? lugarModal.fotos[indiceModal] : null;

  if (!foto) {
    alvo.textContent = "";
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

function abrirModal(lugar) {
  if (!lugar) return;
  lugarModal = lugar;
  indiceModal = 0;

  const carrosselEl = document.getElementById("carrosselGaleria");
  const inner = carrosselEl.querySelector(".carousel-inner");

  inner.innerHTML = lugar.fotos
    .map(
      (foto, i) => `
      <div class="carousel-item ${i === 0 ? "active" : ""}">
        <img src="${foto.url}" class="d-block w-100" alt="${lugar.nome} — fotografia ${i + 1}">
      </div>`
    )
    .join("");

  document.getElementById("tituloModalGaleria").textContent =
    `${lugar.bandeira ? lugar.bandeira + " " : ""}${lugar.nome} · ${lugar.sub}`;
  document.getElementById("linkTempoModal").href =
    lugar.id && !lugar.id.startsWith("custom-") && !lugar.id.startsWith("geo-")
      ? `index.html?lugar=${lugar.id}`
      : "index.html";

  atualizarCreditoModal();

  const carrossel = bootstrap.Carousel.getOrCreateInstance(carrosselEl, { interval: 5000 });
  carrossel.to(0);
  bootstrap.Modal.getOrCreateInstance(document.getElementById("modalGaleria")).show();
}

document.querySelectorAll("[data-categoria-galeria]").forEach((botao) => {
  botao.addEventListener("click", () => {
    categoriaGaleria = botao.dataset.categoriaGaleria;
    renderizarGaleria();
  });
});

document.getElementById("grelhaGaleria").addEventListener("click", (evento) => {
  if (evento.target.closest("a")) return;
  const cartao = evento.target.closest("[data-id]");
  if (!cartao) return;
  const lugar = Ceu.lugarPorId(cartao.dataset.id);
  if (!lugar) return;
  Ceu.selecionar(lugar);
  abrirModal(lugar);
});

document.getElementById("carrosselGaleria").addEventListener("slid.bs.carousel", (evento) => {
  indiceModal = evento.to;
  atualizarCreditoModal();
});

document.addEventListener("ceu:lugar", (evento) => {
  const categoria = Ceu.categoriaDe(evento.detail);
  if (categoria !== categoriaGaleria && categoriaGaleria !== "todas") {
    categoriaGaleria = categoria;
    renderizarGaleria();
  }
});

renderizarGaleria();
