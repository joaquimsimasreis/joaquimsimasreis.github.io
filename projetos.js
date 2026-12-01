/* Lista de imóveis do portfólio. Para incluir um imóvel novo, acrescente um bloco
   no INÍCIO da lista (o mais recente aparece primeiro) e coloque os vídeos em
   videos/<pasta>/ com os nomes: final.mp4 (+ .jpg), drone1..N.mp4, cel1..N.mp4 (+ .jpg). */
window.PROJETOS = [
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
    resumo: "Loteamento no Centro de Canelinha/SC, com a serra ao fundo. Voo de drone sobre o terreno e edição completa, pronta para as redes.",
    ficha: [["Tipo", "Loteamento"], ["Captação", "Drone · vídeo"], ["Vídeo", "Vertical · 35 s"]],
    destaques: [
      "Voo de drone sobre o terreno, com a serra ao fundo",
      "29 lotes a partir de 360 m², com o terreno como está hoje",
      "Marcador no Centro de Canelinha/SC e fecho com WhatsApp"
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
    resumo: "Casa pronta no Centro de Canelinha/SC. Gravação com drone e celular em uma manhã, e edição completa para divulgação nas redes.",
    ficha: [["Área construída", "100 m²"], ["Terreno", "180 m²"], ["Quartos", "3 · 1 suíte"]],
    destaques: [
      "Abertura aérea e final com a localização do imóvel",
      "Todos os quartos, a suíte, a cozinha e a área gourmet",
      "Cortes no ritmo da música, cor neutra e natural",
      "Informações do imóvel em textos animados"
    ],
    versoes: [
      { nome: "Versão 1", arquivo: "final" },
      { nome: "Versão 2", arquivo: "final_v4" }
    ],
    drone: 9,
    internas: 18
  }
];
