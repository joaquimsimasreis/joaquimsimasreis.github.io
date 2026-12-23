/* Medidas em metros lidas da planta (planta.webp). Lados na ordem da foto aérea: topo, direita, base, esquerda.
   A planta está girada 180° em relação à foto; o norte da planta fica à direita da foto (+x). */
const RUAS={bela:'Rua Manoel da Bela Cruz',silvestre:'Rua Prof. Silvestre Nunes Junior'};
const MEDIDAS={
 '01':{lados:[77.72,20.49,85.16,20.55],frente:20.55,rua:'silvestre',esquina:true,frente2:85.16},
 '02':{lados:[69.71,20.49,77.72,22.04],frente:22.04,rua:'silvestre'},
 '03':{lados:[61.82,20.49,69.71,21.99],frente:21.99,rua:'silvestre'},
 '04':{lados:[53.97,20.96,61.82,23.14],frente:23.14,rua:'silvestre'},
 '05':{lados:[33.05,82.16,33.06,82.44],frente:33.06,rua:'bela'},
 '06':{lados:[33.06,82.46,33.06,82.16],frente:33.06,rua:'bela'},
 '07':{lados:[33.06,82.57,33.06,82.46],frente:33.06,rua:'bela'},
 '08':{lados:[80.71,83.19,80.71,82.57],frente:80.71,rua:'bela'},
 '09':{lados:[44.59,83.21,44.59,83.19],frente:44.59,rua:'bela'},
 '10':{lados:[44.69,82.76,44.28,83.21],frente:44.28,rua:'bela'}
};
