# Céu Aberto · a38644 Tempo

Trabalho de Bootstrap (Desenvolvimento Web): página de meteorologia em HTML, CSS e
JavaScript, com Bootstrap 5 por CDN. Não há build nem framework de JS.

## Páginas

| Ficheiro | O que mostra |
|---|---|
| `index.html` | tempo atual, previsão por horas e por dias, qualidade do ar, pesquisa de cidade |
| `galeria.html` | galeria de fotografias de cidades |
| `mapa.html` | mapa interativo com camadas de meteorologia |

## Bibliotecas

| Biblioteca | Versão | Para quê |
|---|---|---|
| Bootstrap | 5.3.8 | grelha, cards, carousel, offcanvas, tema escuro (`data-bs-theme`) |
| Bootstrap Icons | 1.11.3 | ícones da interface |
| Leaflet | 1.9.4 | mapa da página `mapa.html` |
| Chart.js | 4.4.7 | gráficos da previsão |

## APIs

| API | Endpoints | Para quê |
|---|---|---|
| OpenWeather | `/data/2.5/weather`, `/forecast`, `/air_pollution`, `/geo/1.0` | tempo atual, previsão, qualidade do ar, geocodificação |
| OpenWeather Maps | `/map/{camada}` | camadas (nuvens, temperatura, vento, precipitação) |
| Unsplash | `/search/photos` | fotografia de fundo da cidade |

## Como abrir

Duplo clique no `index.html`, ou servir a pasta:

```bash
python3 -m http.server 8080
```

Depois abrir <http://localhost:8080>.

## Notas de implementação

- As chaves do OpenWeather e do Unsplash estão no `app.js`. São chaves públicas por
  natureza (os pedidos saem do browser), mas convém ficar de olho no consumo.
- 28 cidades têm fotografia escolhida à mão em `dados.js`; as restantes vão à API do Unsplash.
- O ícone do OpenWeather é usado como `mask` e pintado com `background-color`, para
  acompanhar a cor do tema (o PNG original é cinzento-escuro e desaparecia no fundo).
- O fundo muda com o estado do tempo (paleta por estado) e com a cidade (fotografia).
- As respostas assíncronas são marcadas com um contador, para uma pesquisa rápida não ser
  sobreposta por um pedido antigo.
