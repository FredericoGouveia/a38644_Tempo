const $ = (id) => document.getElementById(id);
const arred = (n) => (n > 0 ? Math.round(n) : Math.floor(n));
const simbolo = () => (Ceu.unidades === "metric" ? "°C" : "°F");
const simboloVento = () => (Ceu.unidades === "metric" ? "km/h" : "mph");

const NIVEIS_AR = {
  1: { nome: "Bom", cor: "#3ecf8e" },
  2: { nome: "Razoável", cor: "#f4d35e" },
  3: { nome: "Moderado", cor: "#f4a259" },
  4: { nome: "Mau", cor: "#ef6461" },
  5: { nome: "Muito mau", cor: "#b07cff" },
};

const DIRECOES = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO",
];

let fusoHorario = 0;
let pedidoAtual = 0;
const graficos = { temperatura: null, chuva: null, ar: null, arPrevisao: null };

function iconeClima(id, noite = false) {
  if (id >= 200 && id < 300) return "bi-cloud-lightning-rain-fill text-warning";
  if (id >= 300 && id < 600) return "bi-cloud-rain-fill text-info";
  if (id >= 600 && id < 700) return "bi-snow text-info";
  if (id >= 700 && id < 800) return "bi-cloud-fog2-fill text-secondary";
  if (id === 800) return noite ? "bi-moon-stars-fill text-warning" : "bi-sun-fill text-warning";
  if (id === 801 || id === 802) return "bi-cloud-sun-fill text-warning";
  if (id === 803) return "bi-cloud-fill text-secondary";
  return "bi-clouds-fill text-secondary";
}

function horaDe(timestamp) {
  return new Date((timestamp + fusoHorario) * 1000).toISOString().slice(11, 16);
}

function atualizarRelogio() {
  if (!$("horaLocal")) return;
  const agora = new Date(Date.now() + fusoHorario * 1000);
  $("horaLocal").textContent = agora.toISOString().slice(11, 16);
  $("dataLocal").textContent = agora.toLocaleDateString("pt-PT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

function pegarJSON(url) {
  return fetch(url).then((resposta) => {
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    return resposta.json().then((dados) => {
      if (dados && Number(dados.cod) && Number(dados.cod) !== 200) {
        throw new Error(dados.message || "Erro na API");
      }
      return dados;
    });
  });
}

function parametrosLocal(lugar) {
  if (lugar.lat != null && lugar.lon != null) {
    return `lat=${lugar.lat}&lon=${lugar.lon}`;
  }
  return `q=${encodeURIComponent(lugar.busca || lugar.nome)}`;
}

const urlAtual = (lugar) =>
  `https://api.openweathermap.org/data/2.5/weather?${parametrosLocal(lugar)}&units=${Ceu.unidades}&lang=pt&appid=${TEMPO_KEY}`;

const urlPrevisao = (lugar) =>
  `https://api.openweathermap.org/data/2.5/forecast?${parametrosLocal(lugar)}&units=${Ceu.unidades}&lang=pt&appid=${TEMPO_KEY}`;

const urlAr = (lugar) =>
  `https://api.openweathermap.org/data/2.5/air_pollution?${parametrosLocal(lugar)}&appid=${TEMPO_KEY}`;

const urlArPrevisao = (lugar) =>
  `https://api.openweathermap.org/data/2.5/air_pollution/forecast?${parametrosLocal(lugar)}&appid=${TEMPO_KEY}`;

function mostrarEstado(ativo, texto) {
  const spinner = $("spinnerCarregando");
  const rotulo = $("estadoTexto");
  if (spinner) spinner.classList.toggle("d-none", !ativo);
  if (rotulo) rotulo.textContent = texto || (ativo ? "a atualizar" : "ao vivo");
}

function pontoOrvalho(temperatura, humidade) {
  if (!isFinite(temperatura) || !humidade) return null;
  const celsius = Ceu.unidades === "imperial" ? ((temperatura - 32) * 5) / 9 : temperatura;
  const g = Math.log(humidade / 100) + (17.27 * celsius) / (237.7 + celsius);
  const orvalho = (237.7 * g) / (17.27 - g);
  return Ceu.unidades === "imperial" ? (orvalho * 9) / 5 + 32 : orvalho;
}

function direcaoVento(graus) {
  if (graus == null) return "—";
  return DIRECOES[Math.round(graus / 22.5) % 16];
}

function deslocamentoFuso(segundos) {
  const horas = segundos / 3600;
  const valor = Number.isInteger(horas) ? horas : horas.toFixed(1);
  return `UTC${horas >= 0 ? "+" : ""}${valor}`;
}

function renderizarAtual(lugar, dados) {
  const tempo = dados.weather[0];

  $("nomeLugar").textContent = lugar.nome || dados.name;
  $("bandeiraLugar").textContent = lugar.bandeira || "";
  $("subLugar").textContent = lugar.sub || Ceu.nomePais(dados.sys.country);

  $("iconeAtual").className =
    `bi ${iconeClima(tempo.id, tempo.icon.endsWith("n"))} display-1 icone-herói`;
  $("iconeAtual").setAttribute("aria-label", tempo.description);

  $("tempAtual").textContent = arred(dados.main.temp);
  $("unidadeAtual").textContent = simbolo();
  $("descricaoAtual").textContent = tempo.description;
  $("maxAtual").textContent = arred(dados.main.temp_max);
  $("minAtual").textContent = arred(dados.main.temp_min);
  $("sensacaoAtual").textContent = arred(dados.main.feels_like);

  $("humidadeAtual").textContent = `${dados.main.humidity} %`;
  $("ventoAtual").textContent =
    Ceu.unidades === "metric"
      ? `${Math.round(dados.wind.speed * 3.6)} km/h`
      : `${Math.round(dados.wind.speed)} mph`;
  $("pressaoAtual").textContent = `${dados.main.pressure} hPa`;
  $("visibilidadeAtual").textContent =
    Ceu.unidades === "metric"
      ? `${(dados.visibility / 1000).toFixed(1)} km`
      : `${(dados.visibility / 1609.34).toFixed(1)} mi`;
  $("nebulosidadeAtual").textContent = `${dados.clouds.all} %`;

  const nascer = horaDe(dados.sys.sunrise);
  const por = horaDe(dados.sys.sunset);
  $("nascerAtual").textContent = nascer;
  $("porAtual").textContent = por;

  const duracaoMin = Math.round((dados.sys.sunset - dados.sys.sunrise) / 60);
  $("luzDoDia").textContent = `${Math.floor(duracaoMin / 60)} h ${duracaoMin % 60} min de luz`;

  const pctDia = Math.min(
    100,
    Math.max(0, ((dados.dt - dados.sys.sunrise) / (dados.sys.sunset - dados.sys.sunrise)) * 100)
  );
  $("progressoSol").style.width = `${pctDia}%`;

  const orvalho = pontoOrvalho(dados.main.temp, dados.main.humidity);
  const rajada =
    dados.wind.gust != null
      ? `${Math.round(dados.wind.gust * (Ceu.unidades === "metric" ? 3.6 : 1))} ${simboloVento()}`
      : "—";

  const linhas = [
    ["compass", "Direção do vento", `${direcaoVento(dados.wind.deg)} (${dados.wind.deg ?? "—"}°)`],
    ["wind", "Rajadas", rajada],
    ["moisture", "Ponto de orvalho", orvalho != null ? `${arred(orvalho)}${simbolo()}` : "—"],
    ["speedometer2", "Pressão atmosférica", `${dados.main.pressure} hPa`],
    ["eye", "Visibilidade", $("visibilidadeAtual").textContent],
    ["cloud", "Nebulosidade", `${dados.clouds.all} %`],
    ["geo-alt", "Coordenadas", `${dados.coord.lat.toFixed(2)}, ${dados.coord.lon.toFixed(2)}`],
    ["clock", "Fuso horário", deslocamentoFuso(fusoHorario)],
  ];

  $("detalhesClima").innerHTML = linhas
    .map(
      ([icone, rotulo, valor]) => `
      <li class="list-group-item d-flex justify-content-between align-items-center gap-3">
        <span class="texto-suave"><i class="bi bi-${icone} me-2" aria-hidden="true"></i>${rotulo}</span>
        <span class="fw-medium text-end">${valor}</span>
      </li>`
    )
    .join("");

  document.title = `${lugar.nome || dados.name} · Céu Aberto`;
}

function agruparDias(previsao) {
  const fuso = previsao.city.timezone || 0;
  const mapa = new Map();

  for (const item of previsao.list) {
    const chave = new Date((item.dt + fuso) * 1000).toISOString().slice(0, 10);
    if (!mapa.has(chave)) mapa.set(chave, []);
    mapa.get(chave).push(item);
  }

  return [...mapa.entries()].slice(0, 5).map(([chave, itens]) => {
    const representativo = itens.reduce((melhor, item) => {
      const hora = Number(new Date((item.dt + fuso) * 1000).toISOString().slice(11, 13));
      const horaMelhor = Number(new Date((melhor.dt + fuso) * 1000).toISOString().slice(11, 13));
      return Math.abs(hora - 13) < Math.abs(horaMelhor - 13) ? item : melhor;
    }, itens[0]);

    return {
      data: chave,
      representativo,
      max: Math.max(...itens.map((i) => i.main.temp_max)),
      min: Math.min(...itens.map((i) => i.main.temp_min)),
      chuva: itens.reduce((soma, i) => soma + (i.rain && i.rain["3h"] ? i.rain["3h"] : 0), 0),
      pop: Math.max(...itens.map((i) => i.pop || 0)),
    };
  });
}

function rotuloDia(chave, indice) {
  if (indice === 0) return "Hoje";
  return new Date(`${chave}T12:00:00Z`)
    .toLocaleDateString("pt-PT", { weekday: "short", timeZone: "UTC" })
    .replace(".", "");
}

function diaMes(chave) {
  const [ano, mes, dia] = chave.split("-");
  return `${dia}/${mes}`;
}

function renderizarDias(previsao) {
  const dias = agruparDias(previsao);
  $("previsaoDias").innerHTML = dias
    .map(
      (dia, i) => `
      <div class="col">
        <div class="card cartao-vidro cartao-dia h-100 border-0 text-center">
          <div class="card-body p-3">
            <p class="rotulo mb-1 text-capitalize">${rotuloDia(dia.data, i)}</p>
            <p class="small texto-suave mb-2">${diaMes(dia.data)}</p>
            <i class="bi ${iconeClima(dia.representativo.weather[0].id)} icone-dia" aria-hidden="true"></i>
            <p class="small text-capitalize texto-suave mb-2 mt-2">${dia.representativo.weather[0].description}</p>
            <p class="mb-1 fw-medium">${arred(dia.max)}° <span class="texto-suave fw-normal">/ ${arred(dia.min)}°</span></p>
            <p class="small text-info-emphasis mb-0">
              <i class="bi bi-droplet" aria-hidden="true"></i> ${Math.round(dia.pop * 100)}% · ${dia.chuva.toFixed(1)} mm
            </p>
          </div>
        </div>
      </div>`
    )
    .join("");
}

function renderizarHoras(previsao) {
  $("previsaoHoras").innerHTML = previsao.list
    .slice(0, 8)
    .map(
      (item) => `
      <div class="hora-cartao flex-shrink-0">
        <div class="small texto-suave">${horaDe(item.dt)}</div>
        <i class="bi ${iconeClima(item.weather[0].id, item.weather[0].icon.endsWith("n"))} fs-4 d-block my-1" aria-hidden="true"></i>
        <div class="fw-medium">${arred(item.main.temp)}°</div>
        <div class="small text-info-emphasis"><i class="bi bi-droplet" aria-hidden="true"></i> ${Math.round((item.pop || 0) * 100)}%</div>
      </div>`
    )
    .join("");
}

function opcoesBase() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: {
        labels: { color: "#c9d6e3", usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: 16 },
      },
      tooltip: {
        backgroundColor: "rgba(9, 15, 22, 0.96)",
        borderColor: "rgba(255, 255, 255, 0.12)",
        borderWidth: 1,
        titleColor: "#eef4fb",
        bodyColor: "#c9d6e3",
        padding: 10,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        ticks: { color: "#93a6ba", maxRotation: 0, autoSkipPadding: 12 },
        grid: { color: "rgba(255, 255, 255, 0.05)" },
        border: { color: "rgba(255, 255, 255, 0.08)" },
      },
      y: {
        ticks: { color: "#93a6ba" },
        grid: { color: "rgba(255, 255, 255, 0.06)" },
        border: { color: "rgba(255, 255, 255, 0.08)" },
      },
    },
  };
}

function criarGrafico(chave, idCanvas, configuracao) {
  if (graficos[chave]) graficos[chave].destroy();
  const canvas = document.getElementById(idCanvas);
  if (!canvas) return;
  graficos[chave] = new Chart(canvas, configuracao);
}

function desenharGraficos(previsao) {
  const itens = previsao.list.slice(0, 8);
  const rotulos = itens.map((i) => horaDe(i.dt));
  const unidade = simbolo();

  const canvasTemp = $("graficoTemperatura");
  const gradiente = canvasTemp.getContext("2d").createLinearGradient(0, 0, 0, 260);
  gradiente.addColorStop(0, "rgba(124, 196, 255, 0.28)");
  gradiente.addColorStop(1, "rgba(124, 196, 255, 0)");

  const opcoesTemp = opcoesBase();
  opcoesTemp.plugins.tooltip.callbacks = {
    label: (contexto) => ` ${contexto.dataset.label}: ${arred(contexto.parsed.y)} ${unidade}`,
  };
  opcoesTemp.scales.y.ticks.callback = (valor) => `${valor}${unidade}`;

  criarGrafico("temperatura", "graficoTemperatura", {
    type: "line",
    data: {
      labels: rotulos,
      datasets: [
        {
          label: "Temperatura",
          data: itens.map((i) => i.main.temp),
          borderColor: "#7cc4ff",
          backgroundColor: gradiente,
          fill: true,
          tension: 0.4,
          borderWidth: 2,
          pointRadius: 3,
          pointBackgroundColor: "#7cc4ff",
        },
        {
          label: "Sensação",
          data: itens.map((i) => i.main.feels_like),
          borderColor: "#f6c46b",
          borderDash: [6, 4],
          tension: 0.4,
          borderWidth: 2,
          pointRadius: 0,
        },
      ],
    },
    options: opcoesTemp,
  });

  const dias = agruparDias(previsao);
  const opcoesChuva = opcoesBase();
  opcoesChuva.plugins.tooltip.callbacks = {
    label: (contexto) =>
      contexto.dataset.yAxisID === "y1"
        ? ` ${contexto.dataset.label}: ${Math.round(contexto.parsed.y)}%`
        : ` ${contexto.dataset.label}: ${contexto.parsed.y.toFixed(1)} mm`,
  };
  opcoesChuva.scales.y.title = { display: true, text: "mm", color: "#93a6ba" };
  opcoesChuva.scales.y1 = {
    position: "right",
    min: 0,
    max: 100,
    grid: { drawOnChartArea: false },
    ticks: { color: "#93a6ba", callback: (valor) => `${valor}%` },
    border: { color: "rgba(255, 255, 255, 0.08)" },
  };

  criarGrafico("chuva", "graficoChuva", {
    type: "bar",
    data: {
      labels: dias.map((dia, i) => rotuloDia(dia.data, i)),
      datasets: [
        {
          label: "Chuva",
          data: dias.map((dia) => dia.chuva),
          backgroundColor: "rgba(77, 163, 255, 0.62)",
          borderColor: "#4da3ff",
          borderWidth: 1,
          borderRadius: 6,
          yAxisID: "y",
        },
        {
          label: "Probabilidade",
          type: "line",
          data: dias.map((dia) => dia.pop * 100),
          borderColor: "#f6c46b",
          backgroundColor: "#f6c46b",
          pointRadius: 3,
          borderWidth: 2,
          tension: 0.35,
          yAxisID: "y1",
        },
      ],
    },
    options: opcoesChuva,
  });
}

function renderizarAr(dados) {
  const indice = dados.list[0].main.aqi;
  const nivel = NIVEIS_AR[indice] || { nome: "—", cor: "#8899aa" };

  $("aqiNumero").textContent = indice;
  const etiqueta = $("aqiNivel");
  etiqueta.textContent = nivel.nome;
  etiqueta.style.background = nivel.cor;
  etiqueta.style.color = "#081018";
  etiqueta.style.borderColor = "transparent";

  criarGrafico("ar", "graficoAr", {
    type: "doughnut",
    data: {
      labels: ["Índice", "Restante"],
      datasets: [
        {
          data: [indice, 5 - indice],
          backgroundColor: [nivel.cor, "rgba(255, 255, 255, 0.07)"],
          borderWidth: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "78%",
      animation: { animateRotate: true, duration: 800 },
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
    },
  });

  const componentes = dados.list[0].components;
  const ordem = [
    ["pm2_5", "PM2,5"],
    ["pm10", "PM10"],
    ["o3", "Ozono (O₃)"],
    ["no2", "Dióxido de azoto (NO₂)"],
    ["so2", "Dióxido de enxofre (SO₂)"],
    ["co", "Monóxido de carbono (CO)"],
  ];
  const limites = { pm2_5: 50, pm10: 100, o3: 180, no2: 200, so2: 350, co: 10000 };

  $("poluentes").innerHTML = ordem
    .map(([chave, rotulo]) => {
      const valor = componentes[chave];
      if (valor == null) return "";
      const pct = Math.min(100, Math.round((valor / limites[chave]) * 100));
      const cor = pct < 50 ? "bg-success" : pct < 80 ? "bg-warning" : "bg-danger";
      return `
        <div>
          <div class="d-flex justify-content-between">
            <span>${rotulo}</span>
            <span class="texto-suave">${valor.toFixed(1)}</span>
          </div>
          <div class="progress mt-1" style="height: 5px" role="progressbar"
            aria-label="${rotulo}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-bar ${cor}" style="width: ${pct}%"></div>
          </div>
        </div>`;
    })
    .join("");
}

function desenharArPrevisao(previsao) {
  const itens = previsao.list.slice(0, 8);
  const opcoes = opcoesBase();
  opcoes.plugins.legend.display = false;
  opcoes.plugins.tooltip.callbacks = {
    label: (contexto) => {
      const nivel = NIVEIS_AR[contexto.parsed.y];
      return ` ${nivel ? nivel.nome : contexto.parsed.y} (${contexto.parsed.y})`;
    },
  };
  opcoes.scales.y.min = 1;
  opcoes.scales.y.max = 5;
  opcoes.scales.y.ticks.stepSize = 1;
  opcoes.scales.y.ticks.callback = (valor) => {
    const nivel = NIVEIS_AR[valor];
    return nivel ? nivel.nome : valor;
  };

  criarGrafico("arPrevisao", "graficoArPrevisao", {
    type: "line",
    data: {
      labels: itens.map((i) => horaDe(i.dt)),
      datasets: [
        {
          label: "Índice de qualidade do ar",
          data: itens.map((i) => i.main.aqi),
          borderColor: "#b07cff",
          backgroundColor: "rgba(176, 124, 255, 0.16)",
          fill: true,
          stepped: true,
          pointRadius: 3,
          pointBackgroundColor: "#b07cff",
          borderWidth: 2,
        },
      ],
    },
    options: opcoes,
  });
}

async function carregarAr(lugar, marca) {
  if (lugar.lat == null || lugar.lon == null) {
    $("poluentes").innerHTML =
      '<p class="small texto-suave mb-0">Qualidade do ar indisponível para este local.</p>';
    return;
  }
  try {
    const [atual, previsao] = await Promise.all([
      pegarJSON(urlAr(lugar)),
      pegarJSON(urlArPrevisao(lugar)),
    ]);
    if (marca !== pedidoAtual) return;
    renderizarAr(atual);
    desenharArPrevisao(previsao);
  } catch (erro) {
    console.warn("Qualidade do ar indisponível:", erro);
    $("poluentes").innerHTML =
      '<p class="small texto-suave mb-0">Qualidade do ar indisponível para este local.</p>';
  }
}

async function carregarClima(lugar) {
  if (!lugar) return;
  const marca = ++pedidoAtual;
  mostrarEstado(true);

  try {
    const [atual, previsao] = await Promise.all([
      pegarJSON(urlAtual(lugar)),
      pegarJSON(urlPrevisao(lugar)),
    ]);
    if (marca !== pedidoAtual) return;

    fusoHorario = atual.timezone || 0;
    atualizarRelogio();

    renderizarAtual(lugar, atual);
    renderizarDias(previsao);
    renderizarHoras(previsao);
    desenharGraficos(previsao);
    mostrarEstado(false);
    carregarAr(lugar, marca);
  } catch (erro) {
    if (marca !== pedidoAtual) return;
    console.error(erro);
    mostrarEstado(false, "indisponível");
    Ceu.toast("Não foi possível carregar o tempo deste local.", "danger");
  }
}

async function carregarPorTermo(termo) {
  mostrarEstado(true, "a procurar");
  try {
    const geo = await pegarJSON(
      `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(termo)}&limit=1&appid=${TEMPO_KEY}`
    );
    if (!Array.isArray(geo) || !geo.length) throw new Error("Local não encontrado");

    const g = geo[0];
    const nome = (g.local_names && g.local_names.pt) || g.name;
    const fotos = await Ceu.buscarUnsplash(nome);

    Ceu.selecionar({
      id: `custom-${nome.toLowerCase().replace(/\s+/g, "-")}`,
      nome,
      sub: Ceu.nomePais(g.country),
      lat: g.lat,
      lon: g.lon,
      busca: g.name,
      bandeira: "",
      fotos,
    });
  } catch (erro) {
    console.warn(erro);
    mostrarEstado(false, "indisponível");
    Ceu.toast("Não encontrei esse local. Tente outro nome.", "danger");
    history.replaceState(null, "", "index.html");
    carregarClima(Ceu.lugar);
  }
}

document.addEventListener("ceu:lugar", (evento) => {
  carregarClima(evento.detail);
});

document.addEventListener("ceu:unidades", () => {
  carregarClima(Ceu.lugar);
});

const termoInicial = new URLSearchParams(location.search).get("q");
if (termoInicial) {
  carregarPorTermo(termoInicial);
} else {
  carregarClima(Ceu.lugar);
}

setInterval(atualizarRelogio, 15000);
