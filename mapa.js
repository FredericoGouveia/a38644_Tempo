const CAMADAS = [
  { id: "temp_new", nome: "Temperatura", icone: "thermometer-half" },
  { id: "precipitation_new", nome: "Precipitação", icone: "cloud-rain" },
  { id: "clouds_new", nome: "Nuvens", icone: "cloud" },
  { id: "wind_new", nome: "Vento", icone: "wind" },
  { id: "pressure_new", nome: "Pressão", icone: "speedometer2" },
];

let mapa = null;
let camadaClima = null;
let marcadorAtual = null;
let camadaAtiva = "temp_new";

const urlTile = (camada) =>
  `https://tile.openweathermap.org/map/${camada}/{z}/{x}/{y}.png?appid=${TEMPO_KEY}`;

function popupClima(lugar) {
  return `<strong>${lugar.bandeira ? lugar.bandeira + " " : ""}${lugar.nome}</strong><br><span>${lugar.sub || ""}</span>`;
}

function definirMarcador(lugar) {
  if (!mapa || !lugar || lugar.lat == null || lugar.lon == null) return;
  if (marcadorAtual) marcadorAtual.remove();
  marcadorAtual = L.marker([lugar.lat, lugar.lon])
    .addTo(mapa)
    .bindPopup(popupClima(lugar))
    .openPopup();
}

function montarCamadas() {
  const alvo = document.getElementById("camadas");
  if (!alvo) return;

  alvo.innerHTML = CAMADAS.map(
    (camada) => `
    <button type="button" class="btn btn-outline-light btn-sm text-start d-flex align-items-center gap-2 btn-camada ${camada.id === camadaAtiva ? "active" : ""}"
      data-camada="${camada.id}">
      <i class="bi bi-${camada.icone}" aria-hidden="true"></i>${camada.nome}
    </button>`
  ).join("");

  alvo.addEventListener("click", (evento) => {
    const botao = evento.target.closest("[data-camada]");
    if (!botao || !camadaClima) return;
    camadaAtiva = botao.dataset.camada;
    camadaClima.setUrl(urlTile(camadaAtiva));
    alvo.querySelectorAll(".btn-camada").forEach((b) => {
      b.classList.toggle("active", b.dataset.camada === camadaAtiva);
    });
  });

  const opacidade = document.getElementById("opacidade");
  opacidade.addEventListener("input", () => {
    if (camadaClima) camadaClima.setOpacity(opacidade.value / 100);
  });
}

async function clicouMapa(evento) {
  const { lat, lng } = evento.latlng;
  try {
    const [reverso, clima] = await Promise.all([
      fetch(
        `https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lng}&limit=1&appid=${TEMPO_KEY}`
      ).then((r) => r.json()),
      fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&units=${Ceu.unidades}&lang=pt&appid=${TEMPO_KEY}`
      ).then((r) => r.json()),
    ]);

    const nome = reverso?.[0]?.name || "Ponto no mapa";
    const pais = Ceu.nomePais(reverso?.[0]?.country);
    const tempo = clima.weather?.[0];
    const unidade = Ceu.unidades === "metric" ? "°C" : "°F";

    L.popup()
      .setLatLng(evento.latlng)
      .setContent(
        `<div class="text-center">
          <strong>${nome}${pais ? ", " + pais : ""}</strong><br>
          <span class="fs-4">${Math.round(clima.main.temp)}${unidade}</span><br>
          <span class="text-capitalize">${tempo ? tempo.description : ""}</span>
        </div>`
      )
      .openOn(mapa);
  } catch (erro) {
    console.warn(erro);
    Ceu.toast("Sem dados para este ponto do mapa.", "danger");
  }
}

function procurarNoMapa(evento) {
  evento.preventDefault();
  const campo = document.getElementById("campoMapa");
  const termo = campo.value.trim();
  if (!termo) return;

  fetch(
    `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(termo)}&limit=1&appid=${TEMPO_KEY}`
  )
    .then((r) => r.json())
    .then((dados) => {
      if (!Array.isArray(dados) || !dados.length) throw new Error("Local não encontrado");
      const local = dados[0];
      mapa.setView([local.lat, local.lon], 9);
      L.popup()
        .setLatLng([local.lat, local.lon])
        .setContent(`<strong>${local.name}</strong><br>${Ceu.nomePais(local.country)}`)
        .openOn(mapa);
      campo.value = "";
    })
    .catch(() => Ceu.toast("Não encontrei esse local.", "danger"));
}

function iniciarMapa() {
  const elemento = document.getElementById("mapa");
  if (!elemento) return;
  if (!window.L) {
    elemento.innerHTML =
      '<p class="p-4 text-center texto-suave mb-0">O mapa não carregou. Verifique a ligação à internet.</p>';
    return;
  }

  const lugar = Ceu.lugar || { lat: 38.7167, lon: -9.1333, nome: "Lisboa" };
  const lat = lugar.lat != null ? lugar.lat : 38.7167;
  const lon = lugar.lon != null ? lugar.lon : -9.1333;

  mapa = L.map(elemento, { scrollWheelZoom: true }).setView([lat, lon], 7);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(mapa);

  camadaClima = L.tileLayer(urlTile(camadaAtiva), {
    opacity: 0.7,
    attribution: '&copy; <a href="https://openweathermap.org/">OpenWeather</a>',
  }).addTo(mapa);

  definirMarcador(lugar);
  mapa.on("click", clicouMapa);

  montarCamadas();
  document.getElementById("formMapa").addEventListener("submit", procurarNoMapa);

  const opacidade = document.getElementById("opacidade");
  camadaClima.setOpacity(opacidade.value / 100);

  document.addEventListener("ceu:lugar", (evento) => {
    const novo = evento.detail;
    if (!novo || novo.lat == null || novo.lon == null) return;
    mapa.setView([novo.lat, novo.lon], 7, { animate: true });
    definirMarcador(novo);
  });
}

iniciarMapa();
