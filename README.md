# a38644 Tempo

Página de tempo feita em HTML, CSS e JavaScript puros (sem framework nem build).
Mostra a cidade, a temperatura, o estado do tempo e uma fotografia de fundo,
com pesquisa para mudar de cidade.

## APIs usadas

| API | Endpoint | Para quê |
|---|---|---|
| OpenWeather | `/data/2.5/weather` | temperatura, sensação, humidade, vento, hora local e ícone |
| Unsplash | `/search/photos` | fotografia da cidade para o fundo |

## Como abrir

Duplo clique no `index.html`, ou servir a pasta:

```bash
python3 -m http.server 8080
```

Depois abrir <http://localhost:8080>.

## Notas de implementação

- O ícone do OpenWeather é usado como `mask` e pintado com `background-color`, para
  acompanhar a cor do tema (o PNG original é cinzento-escuro e desaparecia no fundo).
- O fundo muda com o tempo (paleta por estado) e com a cidade (fotografia do Unsplash).
- 28 cidades têm fotografia escolhida à mão; as restantes são pedidas à API do Unsplash.
- A access key do Unsplash está no `index.html` (é pública por natureza). A secret key não é usada.
- As respostas assíncronas são marcadas com um contador, para uma pesquisa rápida não ser
  sobreposta por um pedido antigo.
