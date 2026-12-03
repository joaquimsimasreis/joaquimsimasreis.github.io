/* Lista de imóveis do portfólio. Para incluir um imóvel novo, acrescente um bloco
   no INÍCIO da lista (o mais recente aparece primeiro) e coloque os vídeos em
   videos/<pasta>/ com os nomes: final.mp4 (+ .jpg), drone1..N.mp4, cel1..N.mp4 (+ .jpg).
   Acompanhamento de obra (tipo: "obra"): cada gravação é uma pasta com a data,
   videos/<pasta>/<AAAA-MM-DD>/ (final.mp4 + brutos daquele dia), e entra em "datas". */
window.PROJETOS = [
  {
    slug: "residencial-multifamiliar-obra",
    pasta: "residencial-multifamiliar",
    tipo: "obra",
    nome: "Residencial Multifamiliar",
    local: "Canelinha/SC",
    resumo: "Três casas em construção, acompanhadas do alto a cada etapa da obra.",
    ficha: [["Casas", "3"], ["Etapa atual", "Laje"], ["Captação", "Drone"]],
    destaques: [
      "Fundação concluída",
      "Alvenaria concluída",
      "Laje em fase final"
    ],
    datas: [
      { data: "2026-12-02", drone: 6, internas: 0 }
    ]
  },
  {
    slug: "exclusive-2-quartos",
    pasta: "exclusive-2q",
    nome: "Residencial Exclusive · 2 quartos",
    local: "Centro · Canelinha/SC",
    resumo: "Casa pronta no Centro de Canelinha/SC, com 80 m² de área construída em um terreno de 180 m².",
    ficha: [["Área construída", "80 m²"], ["Terreno", "180 m²"], ["Quartos", "2 · 1 suíte"]],
    destaques: [
      "2 quartos, sendo 1 suíte",
      "2 vagas: 1 coberta e 1 descoberta",
      "Fechadura eletrônica, porcelanato e box até o teto",
      "Churrasqueira e terreno amplo nos fundos",
      "Esquadrias de alumínio, iluminação em LED e jardim decorado"
    ],
    versoes: [
      { nome: "Versão final", arquivo: "final" }
    ],
    drone: 10,
    internas: 13
  },
  {
    slug: "loteamento-nova-esperanca",
    pasta: "loteamento-ne",
    nome: "Loteamento Nova Esperança",
    local: "Centro · Canelinha/SC",
    resumo: "Loteamento no Centro de Canelinha/SC, com a serra ao fundo.",
    ficha: [["Tipo", "Loteamento"], ["Captação", "Drone · vídeo"], ["Vídeo", "Vertical · 35 s"]],
    destaques: [
      "29 lotes a partir de 360 m²",
      "Localização no Centro de Canelinha/SC",
      "Terreno limpo, com casas novas em volta"
    ],
    versoes: [
      { nome: "Versão final", arquivo: "final" }
    ],
    drone: 5,
    internas: 0
  },
  {
    slug: "exclusive-3-quartos",
    pasta: "exclusive-3q",
    nome: "Residencial Exclusive · 3 quartos",
    local: "Centro · Canelinha/SC",
    resumo: "Casa pronta no Centro de Canelinha/SC, com 100 m² de área construída em um terreno de 180 m².",
    ficha: [["Área construída", "100 m²"], ["Terreno", "180 m²"], ["Quartos", "3 · 1 suíte"]],
    destaques: [
      "3 quartos, sendo 1 suíte",
      "2 vagas: 1 coberta e 1 descoberta",
      "Porcelanato e churrasqueira",
      "Espaço amplo"
    ],
    versoes: [
      { nome: "Versão 1", arquivo: "final" },
      { nome: "Versão 2", arquivo: "final_v4" }
    ],
    drone: 9,
    internas: 18
  }
];
