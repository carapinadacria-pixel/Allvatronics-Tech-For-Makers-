import { CourseExerciseQuestion } from '../lib/communityTypes';

export interface SuggestedCourseVideo {
  id: string;
  title: string;
  durationLabel?: string;
}

export interface FreeCourseLevel {
  id: string;
  levelNumber: number;
  titlePt: string;
  titleEn: string;
  summaryPt: string;
  summaryEn: string;
  youtubeId: string;
  youtubeTitle: string;
  youtubeIdPt: string;
  youtubeTitlePt: string;
  youtubeIdEn: string;
  youtubeTitleEn: string;
  suggestedVideosPt: SuggestedCourseVideo[];
  suggestedVideosEn: SuggestedCourseVideo[];
  durationLabel: string;
  quizzes: CourseExerciseQuestion[];
}

export interface FreeCourseDef {
  id: string;
  areaId: string;
  titlePt: string;
  titleEn: string;
  descriptionPt: string;
  descriptionEn: string;
  levels: FreeCourseLevel[];
}

export const FREE_COURSES_CATALOG: FreeCourseDef[] = [
  {
    id: 'free-geral',
    areaId: 'geral',
    titlePt: 'Fundamentos Maker & Cultura de Engenharia',
    titleEn: 'Maker Fundamentals & Engineering Culture',
    descriptionPt:
      'Metodologia de projetos, leitura técnica, segurança na bancada e planeamento de protótipos do conceito à entrega.',
    descriptionEn:
      'Project methodology, technical reading, bench safety, and prototyping from concept to delivery.',
    levels: [
      {
        id: 'geral-l1',
        levelNumber: 1,
        titlePt: 'Nível 1 · Planeamento e Segurança na Bancada',
        titleEn: 'Level 1 · Planning & Bench Safety',
        summaryPt: 'Aprenda a organizar um projeto técnico, definir lista de materiais (BOM) e evitar danos elétricos.',
        summaryEn: 'Learn to plan a technical project, define a BOM, and prevent electrical hazards.',
        youtubeId: 'DfU6llvIMcM',
        youtubeTitle: 'Uso do Multímetro e Diagnóstico de Bancada',
        youtubeIdPt: 'DfU6llvIMcM',
        youtubeTitlePt: 'Uso do Multímetro e Diagnóstico de Bancada',
        youtubeIdEn: 'ts0EVc9vXcs',
        youtubeTitleEn: 'How to Use a Multimeter on the Bench',
        suggestedVideosPt: [
          { id: 'Kh9s5YaNmro', title: 'Segurança Elétrica e Cuidados na Bancada Maker', durationLabel: '11 min' },
          { id: '-8DkhtP8Ml0', title: 'Conceitos Base: Tensão, Corrente e Resistência', durationLabel: '13 min' },
        ],
        suggestedVideosEn: [
          { id: 'W6mixXsn-Vc', title: 'How to Use a Breadboard Safely', durationLabel: '10 min' },
          { id: '6WReFkfrUIk', title: 'Essential Electronics Bench Components', durationLabel: '14 min' },
        ],
        durationLabel: '14 min',
        quizzes: [
          {
            id: 'g1-q1',
            question: 'O que significa a sigla BOM num projeto de engenharia?',
            options: [
              'Bill of Materials (Lista de Materiais)',
              'Binary Output Mode',
              'Board Orientation Map',
              'Basic Oscillation Module',
            ],
            correctIndex: 0,
            explanation: 'A BOM lista todos os componentes, referências, valores e quantidades necessários para montar o projeto.',
          },
          {
            id: 'g1-q2',
            question: 'Antes de alterar ligações num circuito em protoboard, deve-se:',
            options: [
              'Aumentar a corrente da fonte',
              'Desligar a alimentação do circuito',
              'Ligar o ferro de soldar diretamente',
              'Curto-circuitar o GND ao VCC',
            ],
            correctIndex: 1,
            explanation: 'Desligar a alimentação evita curto-circuitos acidentais que danificam microcontroladores e fontes.',
          },
          {
            id: 'g1-q3',
            question: 'Qual ferramenta mede tensão, corrente e resistência?',
            options: ['Alicate de corte', 'Ferro de soldar', 'Multímetro', 'Bomba dessoldadora'],
            correctIndex: 2,
            explanation: 'O multímetro digital é o instrumento base para diagnóstico e validação de circuitos.',
          },
          {
            id: 'g1-q4',
            question: 'Qual a ordem mais segura para validar um protótipo novo?',
            options: [
              'Ligar logo a 220V',
              'Esquema → simulação → inspeção visual → teste energizado',
              'Soldar tudo sem testar',
              'Trocar os pinos de alimentação',
            ],
            correctIndex: 1,
            explanation: 'Validar o esquema e simular antes de energizar reduz falhas e desperdício de componentes.',
          },
          {
            id: 'g1-q5',
            question: 'Por convenção eletrónica, que cor de fio representa normalmente a referência negativa (GND)?',
            options: ['Vermelho', 'Preto ou Azul escuro', 'Amarelo vivo', 'Branco transparente'],
            correctIndex: 1,
            explanation: 'O padrão vermelho = positivo (+VCC) e preto = terra/negativo (GND) previne inversões de polaridade.',
          },
          {
            id: 'g1-q6',
            question: 'Para evitar descargas eletrostáticas (ESD) ao manusear microcontroladores sensíveis, recomenda-se:',
            options: [
              'Trabalhar sobre tapete seco de lã',
              'Descarregar a estática numa superfície aterrada ou usar pulseira ESD',
              'Tocar sempre nos pinos com os dedos molhados',
              'Aquecer o chip com isqueiro antes de ligar',
            ],
            correctIndex: 1,
            explanation: 'Descargas eletrostáticas podem danificar silenciosamente portas CMOS internas sem sinais visíveis.',
          },
          {
            id: 'g1-q7',
            question: 'Qual precaução é obrigatória ao soldar componentes com ferro de soldar na bancada?',
            options: [
              'Trabalhar em local ventilado e apoiar o ferro no suporte metálico',
              'Segurar a ponta metálica do ferro para dar estabilidade',
              'Soldar com a placa ligada à bateria de 12V',
              'Soprar a solda líquida enquanto ferve',
            ],
            correctIndex: 0,
            explanation: 'Ventilação evita inalação de fumos do fluxo de solda e o suporte metálico previne queimaduras e incêndios.',
          },
        ],
      },
      {
        id: 'geral-l2',
        levelNumber: 2,
        titlePt: 'Nível 2 · Prototipagem Rápida & Documentação',
        titleEn: 'Level 2 · Rapid Prototyping & Documentation',
        summaryPt: 'Da protoboard à placa perfurada e documentação profissional para clientes e equipas.',
        summaryEn: 'From breadboard to perfboard and clean engineering documentation.',
        youtubeId: 'L0tAVO7ah7Y',
        youtubeTitle: 'Como usar a Protoboard correctamente',
        youtubeIdPt: 'L0tAVO7ah7Y',
        youtubeTitlePt: 'Como usar a Protoboard correctamente',
        youtubeIdEn: 'W6mixXsn-Vc',
        youtubeTitleEn: 'How to Use a Breadboard Properly',
        suggestedVideosPt: [
          { id: 'vMTDRdhA2VI', title: 'Ligações em Protoboard e Barramentos de Energia', durationLabel: '10 min' },
          { id: '27dj-DSPoi8', title: 'Primeiros Circuitos em Matriz de Contatos', durationLabel: '12 min' },
        ],
        suggestedVideosEn: [
          { id: '6WReFkfrUIk', title: 'Electronics Tools & Prototyping Essentials', durationLabel: '14 min' },
          { id: 'NREtn59WPho', title: 'Soldering & Perfboard Prototyping Guide', durationLabel: '11 min' },
        ],
        durationLabel: '12 min',
        quizzes: [
          {
            id: 'g2-q1',
            question: 'Numa protoboard padrão de 830 pontos, os barramentos laterais correm:',
            options: [
              'Em diagonal',
              'Na horizontal/longitudinal para VCC e GND',
              'Apenas por 3 furos isolados',
              'Ligados diretamente à terra elétrica da tomada',
            ],
            correctIndex: 1,
            explanation: 'Os barramentos vermelho (+) e azul (-) distribuem alimentação ao longo da placa.',
          },
          {
            id: 'g2-q2',
            question: 'Qual o benefício de documentar versões do projeto (v1, v2...)?',
            options: [
              'Ocupar espaço no disco',
              'Rastrear alterações e permitir reversão rápida',
              'Aumentar a voltagem',
              'Substituir o multímetro',
            ],
            correctIndex: 1,
            explanation: 'Controlo de versões facilita manutenção, trabalho em equipa e suporte ao cliente.',
          },
          {
            id: 'g2-q3',
            question: 'Para testar continuidade elétrica entre duas trilhas usa-se:',
            options: [
              'Modo de continuidade (bip) no multímetro sem energia',
              'Tensão AC 220V',
              'Teste de luminosidade LED sem resistor',
              'Oscilador 555',
            ],
            correctIndex: 0,
            explanation: 'O modo de continuidade só deve ser usado em circuitos desenergizados.',
          },
          {
            id: 'g2-q4',
            question: 'O sulco central (canaleta) de uma protoboard serve principalmente para:',
            options: [
              'Encaixar circuitos integrados DIP sem curto-circuitar os dois lados',
              'Drenar água do circuito',
              'Ligar fios de 220V AC',
              'Guardar parafusos M3',
            ],
            correctIndex: 0,
            explanation: 'A canaleta isola eletricamente a fileira superior (E) da inferior (F), ideal para CIs DIP-8/14/16.',
          },
          {
            id: 'g2-q5',
            question: 'Ao passar da protoboard para uma placa perfurada (perfboard), qual o ganho principal?',
            options: [
              'Conexões mecânicas soldadas resistentes a vibrações e mau contacto',
              'Aumento automático da frequência da CPU',
              'Eliminação da necessidade de resistores',
              'Redução do consumo para 0 mA',
            ],
            correctIndex: 0,
            explanation: 'Jumpers em protoboard podem soltar-se com movimento; na placa perfurada tudo fica firmemente soldado.',
          },
          {
            id: 'g2-q6',
            question: 'Num esquema elétrico, qual documento detalha limites de tensão, pinagem e temperatura de um CI?',
            options: ['Folha de encomenda', 'Datasheet (Folha de Dados)', 'Fatura comercial', 'Manual do browser'],
            correctIndex: 1,
            explanation: 'Consultar sempre o Datasheet do fabricante evita exceder tensões máximas e garante ligações corretas.',
          },
          {
            id: 'g2-q7',
            question: 'Que informação nunca deve faltar ao entregar um protótipo a um cliente ou equipa?',
            options: [
              'Esquema de ligações, pinout e especificações da fonte de alimentação',
              'Apenas a cor da caixa',
              'Lista de compras do supermercado',
              'Palavra-passe do Wi-Fi pessoal do técnico',
            ],
            correctIndex: 0,
            explanation: 'Pinout e limites da fonte evitam que o utilizador ligue polaridades trocadas ou fontes incompatíveis.',
          },
        ],
      },
    ],
  },
  {
    id: 'free-electronica',
    areaId: 'electronica',
    titlePt: 'Electrónica Analógica & Digital Prática',
    titleEn: 'Practical Analog & Digital Electronics',
    descriptionPt:
      'Lei de Ohm, resistores, capacitores, transístores, LEDs, CI 555, reguladores de tensão e portas lógicas.',
    descriptionEn:
      'Ohm’s Law, resistors, capacitors, transistors, LEDs, 555 timer, regulators, and logic gates.',
    levels: [
      {
        id: 'elec-l1',
        levelNumber: 1,
        titlePt: 'Nível 1 · Lei de Ohm, Resistores e LEDs',
        titleEn: 'Level 1 · Ohm’s Law, Resistors & LEDs',
        summaryPt: 'Calcule correntes, dimensione resistores para LEDs e interprete o código de cores.',
        summaryEn: 'Calculate currents, size LED resistors, and read color codes.',
        youtubeId: 'LC0nL4cjxYg',
        youtubeTitle: 'Lei de Ohm e Resistores Explicados',
        youtubeIdPt: 'LC0nL4cjxYg',
        youtubeTitlePt: 'Lei de Ohm e Resistores Explicados',
        youtubeIdEn: 'HsLLq6Rm5tU',
        youtubeTitleEn: "Ohm's Law & Resistors Explained Clearly",
        suggestedVideosPt: [
          { id: 'jAl-EaUwKnc', title: 'Dimensionamento de Resistores para LEDs', durationLabel: '11 min' },
          { id: '-8DkhtP8Ml0', title: 'Código de Cores de Resistores na Prática', durationLabel: '13 min' },
        ],
        suggestedVideosEn: [
          { id: 'yK_ncPr2lS4', title: 'Resistors & LED Current Limiting', durationLabel: '10 min' },
          { id: '_a7GKyCnpsA', title: 'Reading Resistor Color Codes Easily', durationLabel: '9 min' },
        ],
        durationLabel: '16 min',
        quizzes: [
          {
            id: 'e1-q1',
            question: 'Segundo a Lei de Ohm, qual é a fórmula da tensão (V)?',
            options: ['V = R / I', 'V = I × R', 'V = I / R', 'V = R + I'],
            correctIndex: 1,
            explanation: 'Tensão é igual ao produto da corrente (A) pela resistência (Ω).',
          },
          {
            id: 'e1-q2',
            question: 'Qual resistor é ideal para limitar corrente num LED vermelho de 2V ligado em 5V (≈15 mA)?',
            options: ['10 Ω', '220 Ω', '100 kΩ', '1 MΩ'],
            correctIndex: 1,
            explanation: 'R = (5V - 2V) / 0,015A = 200 Ω; o valor comercial próximo seguro é 220 Ω ou 330 Ω.',
          },
          {
            id: 'e1-q3',
            question: 'O que acontece ao ligar um LED comum diretamente a 9V sem resistor?',
            options: [
              'Acende normalmente por anos',
              'Queima por sobrecorrente',
              'Funciona como bateria',
              'Reduz a tensão para 1V sem aquecer',
            ],
            correctIndex: 1,
            explanation: 'Sem resistência limitadora, a corrente excede o limite do díodo emissor e danifica-o.',
          },
          {
            id: 'e1-q4',
            question: 'As cores Castanho-Preto-Vermelho representam que resistência?',
            options: ['100 Ω', '1 kΩ (1000 Ω)', '10 kΩ', '220 Ω'],
            correctIndex: 1,
            explanation: 'Castanho (1), Preto (0) e multiplicador Vermelho (×100) = 1000 Ω = 1 kΩ.',
          },
          {
            id: 'e1-q5',
            question: 'Num circuito com dois resistores de 1 kΩ ligados em série, a resistência equivalente é:',
            options: ['500 Ω', '2 kΩ (2000 Ω)', '1 kΩ', '0 Ω'],
            correctIndex: 1,
            explanation: 'Em série as resistências somam-se diretamente: R_eq = R1 + R2 = 2 kΩ.',
          },
          {
            id: 'e1-q6',
            question: 'Num LED padrão de 5mm, qual terminal costuma ser o positivo (Ânodo)?',
            options: [
              'O terminal mais comprido (sem chanfro no invólucro)',
              'O terminal mais curto junto ao lado plano',
              'Qualquer um porque LEDs não têm polaridade',
              'Apenas o aro plástico colorido',
            ],
            correctIndex: 0,
            explanation: 'O terminal mais longo é o ânodo (+); o mais curto, próximo ao chanfro plano da cápsula, é o cátodo (-).',
          },
          {
            id: 'e1-q7',
            question: 'Qual a potência dissipada num resistor atravessado por 0,1 A sob 5V (P = V × I)?',
            options: ['0,5 W', '50 W', '0,02 W', '5,1 W'],
            correctIndex: 0,
            explanation: 'P = 5V × 0,1A = 0,5 W; deve-se usar resistor de 1 W para margem térmica segura (acima de 0,25 W).',
          },
        ],
      },
      {
        id: 'elec-l2',
        levelNumber: 2,
        titlePt: 'Nível 2 · Capacitores, Díodos e Transístores',
        titleEn: 'Level 2 · Capacitors, Diodes & Transistors',
        summaryPt: 'Filtragem de fonte, retificação e chaveamento de cargas com BJT e MOSFET.',
        summaryEn: 'Power filtering, rectification, and load switching with BJTs and MOSFETs.',
        youtubeId: 'fxFkgxr69ro',
        youtubeTitle: 'Como funcionam os Transístores NPN/PNP',
        youtubeIdPt: 'fxFkgxr69ro',
        youtubeTitlePt: 'Como funcionam os Transístores NPN/PNP',
        youtubeIdEn: 'J4oO7PT_nzQ',
        youtubeTitleEn: 'How Transistors Work Simply',
        suggestedVideosPt: [
          { id: 'Z9aA2V1Wzno', title: 'Díodos Retificadores e Díodo de Proteção', durationLabel: '12 min' },
          { id: 'Y4tCFmATDTc', title: 'Capacitores: Filtragem e Desacoplamento', durationLabel: '14 min' },
        ],
        suggestedVideosEn: [
          { id: 'X4EUwTwZ110', title: 'Capacitors Explained Simply', durationLabel: '11 min' },
          { id: 'Fwj_d3uO5g8', title: 'Diodes & Flyback Protection', durationLabel: '10 min' },
        ],
        durationLabel: '18 min',
        quizzes: [
          {
            id: 'e2-q1',
            question: 'Qual componente permite a passagem de corrente num único sentido?',
            options: ['Resistor', 'Capacitor cerâmico', 'Díodo', 'Potenciómetro'],
            correctIndex: 2,
            explanation: 'O díodo conduz diretamente do ânodo para o cátodo quando polarizado diretamente.',
          },
          {
            id: 'e2-q2',
            question: 'Para que serve o díodo de roda-livre (flyback) em paralelo com um relé?',
            options: [
              'Aumentar a velocidade da bobina',
              'Proteger o transístor contra picos de tensão reversa',
              'Substituir a fonte de 5V',
              'Gerar som piezoelétrico',
            ],
            correctIndex: 1,
            explanation: 'Ao desligar a bobina indutiva, o díodo 1N4007 dissipa o pico reverso com segurança.',
          },
          {
            id: 'e2-q3',
            question: 'Qual dos seguintes é um transistor NPN clássico de sinal?',
            options: ['BC547', '1N4007', 'LM7805', 'NE555'],
            correctIndex: 0,
            explanation: 'O BC547 é um BJT NPN amplamente usado em estágios de comutação e amplificação.',
          },
          {
            id: 'e2-q4',
            question: 'Que cuidado crítico exige um capacitor eletrolítico de 1000 µF?',
            options: [
              'Respeitar a polaridade (+ e -) e a tensão máxima marcada no corpo',
              'Ligar sempre em corrente alternada 220V',
              'Cortar os terminais totalmente antes de testar',
              'Usar apenas como fusível térmico',
            ],
            correctIndex: 0,
            explanation: 'Capacitores eletrolíticos são polarizados; inverter polaridade ou exceder a tensão provoca aquecimento e rompimento.',
          },
          {
            id: 'e2-q5',
            question: 'Quais são os três terminais de um transistor BJT?',
            options: [
              'Gate, Drain, Source',
              'Base, Coletor, Emissor',
              'VCC, SDA, SCL',
              'Ânodo, Cátodo, Terra',
            ],
            correctIndex: 1,
            explanation: 'Nos BJTs (como BC547/TIP41C) os terminais são Base, Coletor e Emissor; em MOSFETs são Gate, Drain e Source.',
          },
          {
            id: 'e2-q6',
            question: 'Porque colocamos um resistor na Base de um transistor NPN ligado ao pino do Arduino?',
            options: [
              'Para limitar a corrente de base e proteger a porta do microcontrolador',
              'Para aumentar o brilho de um LCD',
              'Para inverter o sinal PWM',
              'Para reduzir o capacitor eletrolítico',
            ],
            correctIndex: 0,
            explanation: 'Sem resistor de base (ex: 1 kΩ), a junção Base-Emissor comporta-se quase como um curto e sobrecarrega o pino.',
          },
          {
            id: 'e2-q7',
            question: 'Qual família de transístores como IRFZ44N é mais indicada para comutar cargas DC de alta corrente com mínima perda?',
            options: ['MOSFET de potência', 'LDR', 'Potenciómetro linear', 'Díodo Zener 3V3'],
            correctIndex: 0,
            explanation: 'MOSFETs possuem baixíssima resistência RDS(on) quando saturados, aquecendo muito menos em altas correntes.',
          },
        ],
      },
      {
        id: 'elec-l3',
        levelNumber: 3,
        titlePt: 'Nível 3 · Reguladores, CI 555 e Lógica Digital',
        titleEn: 'Level 3 · Regulators, 555 Timer & Digital Logic',
        summaryPt: 'Estabilização de 5V com 7805, temporização astável/monoestável e famílias TTL/CMOS.',
        summaryEn: '5V regulation with 7805, astable/monostable timing, and TTL/CMOS logic.',
        youtubeId: 'I7AccyBJEyU',
        youtubeTitle: 'Regulador de Tensão 7805 na Bancada',
        youtubeIdPt: 'I7AccyBJEyU',
        youtubeTitlePt: 'Regulador de Tensão 7805 na Bancada',
        youtubeIdEn: 'KZdOEosygtc',
        youtubeTitleEn: '555 Timer IC & Digital Logic Basics',
        suggestedVideosPt: [
          { id: '_bMB7tBxRPE', title: 'Timer 555 em Modo Astável e Pisca-LED', durationLabel: '13 min' },
          { id: 'XStBhBbLLk4', title: 'Portas Lógicas Digitais AND, OR e NOT', durationLabel: '15 min' },
        ],
        suggestedVideosEn: [
          { id: 'QfnkuXDf6NE', title: 'LM7805 5V Regulator Circuit Guide', durationLabel: '10 min' },
          { id: 'h5NXvS098mA', title: 'Digital Logic Gates Explained', durationLabel: '12 min' },
        ],
        durationLabel: '15 min',
        quizzes: [
          {
            id: 'e3-q1',
            question: 'Qual tensão de saída fornece o regulador linear LM7805?',
            options: ['+3.3V', '+5V', '+9V', '+12V'],
            correctIndex: 1,
            explanation: 'A série 78XX regula tensões positivas; 05 indica saída estabilizada de +5V.',
          },
          {
            id: 'e3-q2',
            question: 'No modo astável, o CI NE555 gera:',
            options: [
              'Um pulso único e desliga',
              'Uma onda quadrada contínua (oscilação)',
              'Apenas corrente contínua fixa',
              'Sinal Ethernet Cat6',
            ],
            correctIndex: 1,
            explanation: 'No modo astável o 555 funciona como oscilador contínuo para pisca-LEDs e relógios digitais.',
          },
          {
            id: 'e3-q3',
            question: 'Numa porta lógica AND, a saída só é nível ALTO (1) quando:',
            options: [
              'Apenas uma entrada é 1',
              'Todas as entradas são 1',
              'Todas as entradas são 0',
              'A fonte está desligada',
            ],
            correctIndex: 1,
            explanation: 'A operação AND exige que todas as condições de entrada sejam verdadeiras.',
          },
          {
            id: 'e3-q4',
            question: 'Qual é a tensão mínima de entrada recomendada num LM7805 para regular 5V estáveis?',
            options: ['3.3V', 'Pelo menos ~7V a 7.5V DC', '5V exatos', '220V AC'],
            correctIndex: 1,
            explanation: 'Reguladores lineares 78XX têm queda interna (dropout) de cerca de 2V, precisando de ~7V+ na entrada.',
          },
          {
            id: 'e3-q5',
            question: 'O que faz uma porta lógica NOT (inversora como 74HC04)?',
            options: [
              'Multiplica a tensão por 10',
              'Inverte o nível lógico da entrada (0 vira 1, 1 vira 0)',
              'Soma duas correntes analógicas',
              'Funciona como bateria de lítio',
            ],
            correctIndex: 1,
            explanation: 'A porta NOT nega/inverte o estado lógico de entrada.',
          },
          {
            id: 'e3-q6',
            question: 'Porque se ligam capacitores cerâmicos de 100 nF próximos aos pinos de alimentação de CIs digitais?',
            options: [
              'Para desacoplamento, filtrando ruído rápido de comutação',
              'Para armazenar carga por vários dias',
              'Para aumentar o clock para 5 GHz',
              'Apenas por estética',
            ],
            correctIndex: 0,
            explanation: 'Capacitores de desacoplamento absorvem picos transitórios e evitam reinícios falsos na lógica digital.',
          },
          {
            id: 'e3-q7',
            question: 'No modo monoestável, o CI NE555 comporta-se como:',
            options: [
              'Um temporizador de pulso único acionado por disparo (trigger)',
              'Um retificador em ponte',
              'Um sensor de temperatura ambiente',
              'Um regulador de 12V para 24V',
            ],
            correctIndex: 0,
            explanation: 'No modo monoestável (one-shot), ao receber um disparo, a saída fica alta por um tempo definido por R e C.',
          },
        ],
      },
    ],
  },
  {
    id: 'free-robotica',
    areaId: 'robotica',
    titlePt: 'Robótica & Cinemática de Atuadores',
    titleEn: 'Robotics & Actuator Kinematics',
    descriptionPt:
      'Controlo de servo motores SG90, sensores ultrassónicos HC-SR04, braços robóticos e navegação autónoma.',
    descriptionEn:
      'Controlling SG90 servos, HC-SR04 ultrasonic sensors, robotic arms, and autonomous navigation.',
    levels: [
      {
        id: 'rob-l1',
        levelNumber: 1,
        titlePt: 'Nível 1 · Motores, Servos & PWM',
        titleEn: 'Level 1 · Motors, Servos & PWM',
        summaryPt: 'Como posicionar servo motores com precisão usando sinais PWM.',
        summaryEn: 'How to precisely position servo motors using PWM signals.',
        youtubeId: '38ebkQwbjYY',
        youtubeTitle: 'Controlo de Servo Motores com Arduino',
        youtubeIdPt: '38ebkQwbjYY',
        youtubeTitlePt: 'Controlo de Servo Motores com Arduino',
        youtubeIdEn: 'aFHu65LiFok',
        youtubeTitleEn: 'Arduino Servo Motor Control Tutorial',
        suggestedVideosPt: [
          { id: 'wzP-OS4rGG4', title: 'Sinais PWM e Controlo de Velocidade de Motores', durationLabel: '12 min' },
          { id: 'xmM1sl7oRcI', title: 'Driver Ponte H L298N e Alimentação Separada', durationLabel: '15 min' },
        ],
        suggestedVideosEn: [
          { id: 'mDyQkTIzDsc', title: 'PWM Motor Control Basics', durationLabel: '11 min' },
          { id: 'fJWR7dBuc18', title: 'Arduino Hardware Foundations for Robotics', durationLabel: '14 min' },
        ],
        durationLabel: '13 min',
        quizzes: [
          {
            id: 'r1-q1',
            question: 'Qual é o ângulo típico de operação do micro servo SG90?',
            options: ['0° a 180°', '0° a 30°', 'Apenas 3600°', '0° a 45°'],
            correctIndex: 0,
            explanation: 'O SG90 padrão posiciona o eixo entre 0 e 180 graus conforme a largura do pulso PWM.',
          },
          {
            id: 'r1-q2',
            question: 'Qual pino do micro servo SG90 recebe o sinal de controlo PWM?',
            options: ['Fio castanho/preto', 'Fio vermelho', 'Fio laranja/amarelo', 'Nenhum'],
            correctIndex: 2,
            explanation: 'Castanho/Preto = GND, Vermelho = VCC (5V), Laranja/Amarelo = Sinal PWM.',
          },
          {
            id: 'r1-q3',
            question: 'Porque se deve usar fonte externa de 5V ao ligar 4 ou mais servos?',
            options: [
              'Para melhorar a cor da caixa',
              'Para evitar queda de tensão e reinícios do microcontrolador',
              'Porque os servos usam 220V',
              'Para desativar o GND comum',
            ],
            correctIndex: 1,
            explanation: 'Múltiplos servos puxam picos de corrente acima da capacidade do regulador da placa.',
          },
          {
            id: 'r1-q4',
            question: 'Ao usar uma fonte externa para os servos, o que deve obrigatoriamente ser ligado ao GND do Arduino?',
            options: [
              'O pólo negativo (GND) da fonte externa, formando referência comum',
              'O fio +5V diretamente no pino AREF',
              'O fio laranja de dois servos juntos ao 220V',
              'Nada, os fios não devem partilhar referência',
            ],
            correctIndex: 0,
            explanation: 'Sem GND comum entre a fonte dos servos e o microcontrolador, o sinal PWM não tem referência e o servo treme.',
          },
          {
            id: 'r1-q5',
            question: 'No Arduino UNO, que biblioteca nativa controla facilmente ângulos de servo motores?',
            options: ['<Servo.h>', '<WiFi.h>', '<SD.h>', '<Audio.h>'],
            correctIndex: 0,
            explanation: 'A biblioteca padrão Servo.h gera os pulsos PWM de 50 Hz com comandos simples como servo.write(90).',
          },
          {
            id: 'r1-q6',
            question: 'Qual é a função de uma Ponte H (como o módulo L298N) num robô com motores DC?',
            options: [
              'Inverter o sentido de rotação e controlar a velocidade de motores DC',
              'Medir temperatura ambiente',
              'Gerar energia solar',
              'Substituir as rodas do chassis',
            ],
            correctIndex: 0,
            explanation: 'A Ponte H permite avançar, recuar, travar e modular velocidade via PWM com corrente elevada.',
          },
          {
            id: 'r1-q7',
            question: 'Num sinal PWM com ciclo de trabalho (duty cycle) de 25%, o sinal fica em nível ALTO:',
            options: [
              'Durante 25% do tempo de cada período',
              'Durante 100% do tempo',
              'Apenas quando o motor trava',
              'Por 25 segundos fixos',
            ],
            correctIndex: 0,
            explanation: 'O duty cycle define a proporção de tempo ativo dentro de cada ciclo de onda.',
          },
        ],
      },
      {
        id: 'rob-l2',
        levelNumber: 2,
        titlePt: 'Nível 2 · Sensores de Distância & Navegação',
        titleEn: 'Level 2 · Distance Sensors & Navigation',
        summaryPt: 'Desvio de obstáculos usando HC-SR04 e infravermelho bidirecional.',
        summaryEn: 'Obstacle avoidance with HC-SR04 and infrared sensors.',
        youtubeId: 'PW-dPNWuS3A',
        youtubeTitle: 'Sensor Ultrassónico HC-SR04 na Prática',
        youtubeIdPt: 'PW-dPNWuS3A',
        youtubeTitlePt: 'Sensor Ultrassónico HC-SR04 na Prática',
        youtubeIdEn: 'n-gJ00GTsNg',
        youtubeTitleEn: 'HC-SR04 Ultrasonic Sensor With Arduino',
        suggestedVideosPt: [
          { id: 'egELLk0iHE0', title: 'Robô Seguidor de Linha com Sensores IR', durationLabel: '14 min' },
          { id: '38ebkQwbjYY', title: 'Torre de Radar com Servo + Ultrassom', durationLabel: '13 min' },
        ],
        suggestedVideosEn: [
          { id: 'KGwtit2bFyo', title: 'IR Line Following Robot Sensors', durationLabel: '12 min' },
          { id: 'ZqQgxgnH9wg', title: 'Autonomous Obstacle Avoidance Robot', durationLabel: '15 min' },
        ],
        durationLabel: '11 min',
        quizzes: [
          {
            id: 'r2-q1',
            question: 'Quais são os dois pinos de sinal do sensor ultrassónico HC-SR04?',
            options: ['SDA e SCL', 'TRIG e ECHO', 'TX e RX', 'MOSI e MISO'],
            correctIndex: 1,
            explanation: 'TRIG envia o pulso sonoro e ECHO devolve o tempo de retorno do eco.',
          },
          {
            id: 'r2-q2',
            question: 'O cálculo da distância no HC-SR04 divide o percurso total por 2 porque:',
            options: [
              'O sensor só mede meio metro',
              'A onda vai até ao obstáculo e volta ao sensor',
              'A velocidade do som dobra em 5V',
              'É apenas uma constante estética',
            ],
            correctIndex: 1,
            explanation: 'O tempo medido corresponde à viagem de ida e volta da onda sonora.',
          },
          {
            id: 'r2-q3',
            question: 'Que sensor é ideal para seguidor de linha em pista preta e branca?',
            options: ['MQ-2 gás', 'Sensor infravermelho reflexivo', 'RTC DS1307', 'Buzzer passivo'],
            correctIndex: 1,
            explanation: 'Superfícies brancas refletem mais IR que superfícies pretas, permitindo deteção rápida.',
          },
          {
            id: 'r2-q4',
            question: 'Qual função do Arduino mede a duração do pulso no pino ECHO em microssegundos?',
            options: ['analogWrite()', 'pulseIn()', 'Serial.print()', 'digitalWrite()'],
            correctIndex: 1,
            explanation: 'pulseIn(echoPin, HIGH) mede exatamente quantos microssegundos o pino ECHO permaneceu em nível ALTO.',
          },
          {
            id: 'r2-q5',
            question: 'Qual fenómeno reduz a precisão do HC-SR04 frente a tecidos macios ou superfícies muito inclinadas?',
            options: [
              'Absorção ou desvio do eco ultrassónico longe do recetor',
              'Falta de cor no obstáculo',
              'Cor do LED da placa',
              'Temperatura de 25°C',
            ],
            correctIndex: 0,
            explanation: 'Materiais porosos absorvem o som e ângulos agudos refletem o feixe para outra direção.',
          },
          {
            id: 'r2-q6',
            question: 'Num braço robótico de 4 graus de liberdade (4-DOF), cada junta móvel corresponde a:',
            options: [
              'Um eixo independente de movimento (ex: base, ombro, cotovelo, garra)',
              'Quatro baterias em série',
              'Quatro sensores de gás',
              'Um único parafuso fixo',
            ],
            correctIndex: 0,
            explanation: 'Cada grau de liberdade adiciona um movimento articulado independente ao manipulador.',
          },
          {
            id: 'r2-q7',
            question: 'Ao detetar um obstáculo a menos de 15 cm à frente, qual a sequência lógica recomendada?',
            options: [
              'Parar motores, recuar brevemente ou rodar para o lado livre e retomar avanço',
              'Acelerar ao máximo contra o objeto',
              'Desligar a bateria permanentemente',
              'Mudar o pino VCC para saída analógica',
            ],
            correctIndex: 0,
            explanation: 'Parar antes de manobrar evita colisões mecânicas e protege engrenagens e chassis.',
          },
        ],
      },
    ],
  },
  {
    id: 'free-programacao',
    areaId: 'programacao',
    titlePt: 'Programação Embarcada (C/C++ & Arduino)',
    titleEn: 'Embedded Programming (C/C++ & Arduino)',
    descriptionPt:
      'Estrutura setup/loop, variáveis, funções, controlo de I/O digital/analógico e comunicação serial.',
    descriptionEn:
      'setup/loop structure, variables, functions, digital/analog I/O, and serial communication.',
    levels: [
      {
        id: 'prog-l1',
        levelNumber: 1,
        titlePt: 'Nível 1 · Lógica C/C++ para Microcontroladores',
        titleEn: 'Level 1 · C/C++ Logic for Microcontrollers',
        summaryPt: 'Domine setup(), loop(), pinMode() e leitura de botões sem ruído.',
        summaryEn: 'Master setup(), loop(), pinMode(), and clean button reading.',
        youtubeId: 'qmCtF63nE1E',
        youtubeTitle: 'Arduino do Zero ao Primeiro Código',
        youtubeIdPt: 'qmCtF63nE1E',
        youtubeTitlePt: 'Arduino do Zero ao Primeiro Código',
        youtubeIdEn: 'fJWR7dBuc18',
        youtubeTitleEn: 'Arduino Programming Tutorial From Scratch',
        suggestedVideosPt: [
          { id: '9S-3KdvNR-k', title: 'Variáveis, Condicionais e Botões no Arduino', durationLabel: '14 min' },
          { id: 'ItgOzuWNR8k', title: 'Comunicação Serial e Leitura Analógica', durationLabel: '13 min' },
        ],
        suggestedVideosEn: [
          { id: '9uHZB7-T_XA', title: 'Arduino Digital Inputs & Button Debounce', durationLabel: '12 min' },
          { id: 'd8_xXNcGYgo', title: 'Analog Read & Serial Monitor Debugging', durationLabel: '11 min' },
        ],
        durationLabel: '19 min',
        quizzes: [
          {
            id: 'p1-q1',
            question: 'Quantas vezes a função setup() é executada ao ligar o Arduino?',
            options: ['Nenhuma', 'Apenas uma vez no arranque', '10 vezes por segundo', 'Infinitamente'],
            correctIndex: 1,
            explanation: 'setup() inicializa pinos e bibliotecas uma única vez; loop() repete continuamente.',
          },
          {
            id: 'p1-q2',
            question: 'Qual função lê um sinal analógico (0 a 1023) no Arduino UNO?',
            options: ['digitalRead()', 'analogRead()', 'pinMode()', 'Serial.begin()'],
            correctIndex: 1,
            explanation: 'Os pinos A0–A5 possuem conversor ADC de 10 bits lido através de analogRead().',
          },
          {
            id: 'p1-q3',
            question: 'Para definir o pino 13 como saída usa-se:',
            options: ['pinMode(13, INPUT);', 'pinMode(13, OUTPUT);', 'digitalWrite(13, INPUT);', 'analogWrite(13);'],
            correctIndex: 1,
            explanation: 'pinMode(13, OUTPUT) configura o pino para fornecer corrente a um LED ou sinal.',
          },
          {
            id: 'p1-q4',
            question: 'Para que serve pinMode(2, INPUT_PULLUP) ao ligar um botão ao GND?',
            options: [
              'Ativa o resistor interno para evitar leituras flutuantes (ruído) quando o botão está solto',
              'Aumenta a tensão do botão para 12V',
              'Apaga a memória EEPROM',
              'Transforma o pino em saída analógica',
            ],
            correctIndex: 0,
            explanation: 'Com INPUT_PULLUP o pino lê HIGH por defeito e LOW quando pressionado ao GND, dispensando resistor externo.',
          },
          {
            id: 'p1-q5',
            question: 'Qual instrução inicia a comunicação para depuração no Monitor Serial a 9600 bps?',
            options: ['Serial.begin(9600);', 'Serial.stop(9600);', 'Wire.begin(220);', 'delay(9600);'],
            correctIndex: 0,
            explanation: 'Serial.begin(9600) configura a taxa de transmissão (baud rate) igual à selecionada no Monitor Serial.',
          },
          {
            id: 'p1-q6',
            question: 'Qual função permite criar temporizações sem bloquear a leitura de botões e sensores?',
            options: ['millis()', 'delay(10000)', 'while(true);', 'reset()'],
            correctIndex: 0,
            explanation: 'millis() devolve os milissegundos decorridos sem parar o processador, ao contrário de delay().',
          },
          {
            id: 'p1-q7',
            question: 'Qual tipo de variável em C/C++ armazena números inteiros com melhor eficiência no Arduino UNO?',
            options: ['int', 'String gigante', 'float com 15 casas', 'void'],
            correctIndex: 0,
            explanation: 'Variáveis int (ou byte/uint8_t para valores 0–255) poupam RAM preciosa nos microcontroladores.',
          },
        ],
      },
    ],
  },
  {
    id: 'free-automacao',
    areaId: 'automacao',
    titlePt: 'Automação Residencial & Industrial',
    titleEn: 'Home & Industrial Automation',
    descriptionPt:
      'Relés optoacoplados, controlo de bombas, temporização com RTC DS1307 e deteção de gás/movimento.',
    descriptionEn:
      'Optocoupled relays, pump control, RTC DS1307 scheduling, and gas/motion detection.',
    levels: [
      {
        id: 'auto-l1',
        levelNumber: 1,
        titlePt: 'Nível 1 · Relés, Sensores PIR & Segurança',
        titleEn: 'Level 1 · Relays, PIR Sensors & Safety',
        summaryPt: 'Como isolar circuitos de baixa tensão de cargas AC com módulos relé.',
        summaryEn: 'How to isolate low-voltage logic from AC loads using relay modules.',
        youtubeId: '8xjiDxvxRVE',
        youtubeTitle: 'Como usar Módulo Relé com Segurança',
        youtubeIdPt: '8xjiDxvxRVE',
        youtubeTitlePt: 'Como usar Módulo Relé com Segurança',
        youtubeIdEn: 'lL1_9PHpVSE',
        youtubeTitleEn: 'PIR Motion Sensor & Relay Automation',
        suggestedVideosPt: [
          { id: 'PW-dPNWuS3A', title: 'Sensores de Presença e Deteção Automática', durationLabel: '11 min' },
          { id: 'qmCtF63nE1E', title: 'Lógica de Acionamento com Microcontrolador', durationLabel: '16 min' },
        ],
        suggestedVideosEn: [
          { id: '1j-NG_C-imA', title: 'Relay Modules & High Voltage Isolation', durationLabel: '12 min' },
          { id: 'fJWR7dBuc18', title: 'Microcontroller Automation Fundamentals', durationLabel: '14 min' },
        ],
        durationLabel: '14 min',
        quizzes: [
          {
            id: 'a1-q1',
            question: 'Qual é a função do contacto COM, NO e NC num relé?',
            options: [
              'Ligar áudio estéreo',
              'Comum, Normalmente Aberto e Normalmente Fechado',
              'Medir temperatura',
              'Armazenar dados na nuvem',
            ],
            correctIndex: 1,
            explanation: 'NO só fecha quando a bobina é energizada; NC abre quando energizada.',
          },
          {
            id: 'a1-q2',
            question: 'Que sensor deteta movimento humano por radiação infravermelha?',
            options: ['PIR HC-SR501', 'DS1307', 'LDR', '7805'],
            correctIndex: 0,
            explanation: 'O sensor PIR capta variações de calor corporal na lente Fresnel.',
          },
          {
            id: 'a1-q3',
            question: 'Para agendar acionamentos por hora exata mesmo sem energia usa-se:',
            options: ['Módulo RTC DS1307 com pilha', 'Potenciómetro', 'LED RGB', 'Díodo 1N4148'],
            correctIndex: 0,
            explanation: 'O relógio de tempo real mantém data e hora graças à bateria de backup.',
          },
          {
            id: 'a1-q4',
            question: 'Qual componente dentro de módulos relé isola opticamente o microcontrolador da bobina?',
            options: ['Optoacoplador (ex: PC817)', 'LDR fotoresistor', 'Display 7 segmentos', 'Fusível de vidro'],
            correctIndex: 0,
            explanation: 'O optoacoplador transmite o sinal via luz infravermelha interna, isolando o lado lógico.',
          },
          {
            id: 'a1-q5',
            question: 'Em qual fio da rede elétrica AC (220V) recomenda-se interromper a carga pelo contacto do relé?',
            options: [
              'No fio de Fase (mantendo Neutro isolado e respeitando corrente máxima do relé)',
              'Ligar Fase e Neutro juntos dentro do contacto COM e NO',
              'Diretamente nos pinos 5V do Arduino',
              'Sem usar caixa isolada ou bornes',
            ],
            correctIndex: 0,
            explanation: 'Interromper a Fase garante que o equipamento fique sem potencial perigoso quando desligado.',
          },
          {
            id: 'a1-q6',
            question: 'Que sensor mede presença de fumo, GLP ou gás inflamável em projetos de segurança?',
            options: ['Sensores da série MQ (ex: MQ-2, MQ-5)', 'Servo SG90', 'HC-SR04', 'Display 1602'],
            correctIndex: 0,
            explanation: 'A família MQ altera a condutividade na presença de gases combustíveis e fumo.',
          },
          {
            id: 'a1-q7',
            question: 'Qual cuidado evita repiques rápidos num relé ao ligar uma bomba d’água por nível ou luminosidade?',
            options: [
              'Aplicar histerese (margem entre limiar de ligar e desligar) e atraso mínimo',
              'Ligar o pino IN a uma entrada analógica sem código',
              'Remover o díodo de proteção',
              'Reduzir a alimentação para 1V',
            ],
            correctIndex: 0,
            explanation: 'A histerese impede que pequenas oscilações do sensor fiquem ligando e desligando o relé repetidamente.',
          },
        ],
      },
    ],
  },
  {
    id: 'free-iot-ia',
    areaId: 'iot-ia',
    titlePt: 'IoT com ESP32 & Telemetria Inteligente',
    titleEn: 'IoT with ESP32 & Smart Telemetry',
    descriptionPt:
      'Conectividade Wi-Fi/BLE, leitura de sensores DHT/MQ e envio de dados em tempo real para dashboards.',
    descriptionEn:
      'Wi-Fi/BLE connectivity, DHT/MQ sensor readings, and real-time dashboard telemetry.',
    levels: [
      {
        id: 'iot-l1',
        levelNumber: 1,
        titlePt: 'Nível 1 · ESP32, Wi-Fi & 3.3V',
        titleEn: 'Level 1 · ESP32, Wi-Fi & 3.3V',
        summaryPt: 'Primeiros passos no ESP32-WROOM-32, tensão lógica e envio HTTP/MQTT.',
        summaryEn: 'Getting started with ESP32-WROOM-32, 3.3V logic, and HTTP/MQTT.',
        youtubeId: 'ybUHNAobBSM',
        youtubeTitle: 'ESP32 com Wi-Fi e Broker MQTT na Prática',
        youtubeIdPt: 'ybUHNAobBSM',
        youtubeTitlePt: 'ESP32 com Wi-Fi e Broker MQTT na Prática',
        youtubeIdEn: 'xPlN_Tk3VLQ',
        youtubeTitleEn: 'Getting Started with ESP32 & Wi-Fi',
        suggestedVideosPt: [
          { id: 'b0qEgjdCUc4', title: 'ESP32 e Sensores Ambientais em Telemetria', durationLabel: '14 min' },
          { id: '38ebkQwbjYY', title: 'Atuação e Controlo de Dispositivos', durationLabel: '13 min' },
        ],
        suggestedVideosEn: [
          { id: 'visj0KE5VtY', title: 'ESP32 MQTT & Cloud Telemetry', durationLabel: '15 min' },
          { id: 'bEKjCDDUPaU', title: 'ESP32 Pinout & 3.3V Logic Guide', durationLabel: '12 min' },
        ],
        durationLabel: '15 min',
        quizzes: [
          {
            id: 'i1-q1',
            question: 'Qual é a tensão lógica segura dos pinos GPIO do ESP32?',
            options: ['3.3V', '9V', '12V', '24V'],
            correctIndex: 0,
            explanation: 'Aplicar 5V diretamente nos GPIOs do ESP32 pode danificá-lo permanentemente.',
          },
          {
            id: 'i1-q2',
            question: 'Que tecnologias sem fio já vêm integradas no ESP32?',
            options: ['Apenas infravermelho', 'Wi-Fi e Bluetooth (BLE)', 'Apenas cabo RJ45', 'Rádio FM'],
            correctIndex: 1,
            explanation: 'O ESP32 integra Wi-Fi 2.4 GHz e Bluetooth clássico/BLE no mesmo módulo.',
          },
          {
            id: 'i1-q3',
            question: 'Qual protocolo leve é amplamente usado em IoT para publicar mensagens?',
            options: ['MQTT', 'BMP', 'MP3', 'ZIP'],
            correctIndex: 0,
            explanation: 'MQTT utiliza modelo publish/subscribe de baixíssimo consumo de banda.',
          },
          {
            id: 'i1-q4',
            question: 'Como ligar com segurança um sensor com saída digital de 5V a um GPIO de 3.3V do ESP32?',
            options: [
              'Usar um conversor de nível lógico (Level Shifter) ou divisor resistivo',
              'Ligar diretamente no pino GPIO2',
              'Aumentar a corrente do USB',
              'Desativar o Wi-Fi',
            ],
            correctIndex: 0,
            explanation: 'Divisores de tensão ou conversores bidirecionais protegem as entradas de 3.3V do ESP32.',
          },
          {
            id: 'i1-q5',
            question: 'Num broker MQTT, os dispositivos organizam dados através de:',
            options: ['Tópicos hierárquicos (ex: casa/sala/temperatura)', 'Pastas PDF', 'Pinos analógicos A0', 'Chaves mecânicas'],
            correctIndex: 0,
            explanation: 'Publicadores enviam payloads para tópicos e subscritores recebem apenas os tópicos que assinaram.',
          },
          {
            id: 'i1-q6',
            question: 'Ao usar Wi-Fi no ESP32, qual cuidado deve ter com o conversor analógico ADC2?',
            options: [
              'Preferir pinos do ADC1 (GPIO 32–39), pois o ADC2 conflita quando o Wi-Fi está ativo',
              'Usar apenas GPIO0 durante transmissão Wi-Fi',
              'Alimentar o pino ADC com 12V',
              'Desligar o regulador 3.3V',
            ],
            correctIndex: 0,
            explanation: 'No ESP32 clássico o driver Wi-Fi utiliza o controlador ADC2; o ADC1 mantém-se sempre disponível.',
          },
          {
            id: 'i1-q7',
            question: 'Qual formato de dados leve é mais comum para enviar leituras estruturadas via HTTP/MQTT para dashboards?',
            options: ['JSON (ex: {"temp": 26.4, "hum": 58})', 'Vídeo AVI bruto', 'Imagem BMP sem compressão', 'Executável EXE'],
            correctIndex: 0,
            explanation: 'JSON é legível por humanos e nativamente interpretado por APIs Node.js/TypeScript e dashboards.',
          },
        ],
      },
    ],
  },
  {
    id: 'free-redes',
    areaId: 'redes',
    titlePt: 'Redes, Crimpagem RJ45 & Infraestrutura',
    titleEn: 'Networking, RJ45 Crimping & Infrastructure',
    descriptionPt:
      'Padrão T568A/T568B, cabos Cat6, testes de continuidade RJ45/RJ11 e boas práticas de cabeamento.',
    descriptionEn:
      'T568A/T568B standards, Cat6 cabling, RJ45/RJ11 continuity testing, and structured wiring.',
    levels: [
      {
        id: 'red-l1',
        levelNumber: 1,
        titlePt: 'Nível 1 · Padrão T568B & Teste de Cabos',
        titleEn: 'Level 1 · T568B Standard & Cable Testing',
        summaryPt: 'Aprenda a crimpar conectores RJ45 Cat6 sem perda de velocidade.',
        summaryEn: 'Learn to crimp Cat6 RJ45 connectors cleanly for full throughput.',
        youtubeId: 'Vq_yNjGjfVc',
        youtubeTitle: 'Como Crimpar Cabo de Rede RJ45 (T568A / T568B)',
        youtubeIdPt: 'Vq_yNjGjfVc',
        youtubeTitlePt: 'Como Crimpar Cabo de Rede RJ45 (T568A / T568B)',
        youtubeIdEn: 'vhTpKN14dJI',
        youtubeTitleEn: 'How to Crimp RJ45 Cat6 Cable (T568B)',
        suggestedVideosPt: [
          { id: 'oC-LhX1UfDw', title: 'Ordem de Cores T568A e T568B Sem Erro', durationLabel: '9 min' },
          { id: 'DyICdx4kQZM', title: 'Testador de Cabos de Rede RJ45 e Diagnóstico', durationLabel: '10 min' },
        ],
        suggestedVideosEn: [
          { id: 'ujv7trbDJxU', title: 'Structured Cat6 Cabling Best Practices', durationLabel: '11 min' },
          { id: 'xPlN_Tk3VLQ', title: 'Connected Hardware & Network Nodes', durationLabel: '12 min' },
        ],
        durationLabel: '10 min',
        quizzes: [
          {
            id: 'n1-q1',
            question: 'Quantos fios internos possui um cabo de rede UTP Cat6?',
            options: ['4 fios (2 pares)', '8 fios (4 pares entrançados)', '2 fios', '12 fios'],
            correctIndex: 1,
            explanation: 'O cabo UTP Cat6 tem 4 pares entrançados para reduzir interferência eletromagnética.',
          },
          {
            id: 'n1-q2',
            question: 'Para criar um cabo direto (straight-through) usa-se:',
            options: [
              'T568B nas duas pontas',
              'Uma ponta sem conector',
              'Ordem aleatória de cores',
              'Apenas 3 fios ligados',
            ],
            correctIndex: 0,
            explanation: 'Aplicar o mesmo padrão (normalmente T568B) em ambas as extremidades forma um cabo direto.',
          },
          {
            id: 'n1-q3',
            question: 'Qual ferramenta valida rapidamente se todos os 8 pinos RJ45 estão ligados?',
            options: ['Testador de cabos RJ45/RJ11', 'Ferro de soldar', 'Servo SG90', 'LED 5mm'],
            correctIndex: 0,
            explanation: 'O testador acende a sequência 1 a 8 nas duas unidades indicando ligações corretas ou falhas.',
          },
          {
            id: 'n1-q4',
            question: 'Qual é a sequência exata de cores nos pinos 1 a 4 do padrão T568B?',
            options: [
              'Branco/Laranja, Laranja, Branco/Verde, Azul',
              'Preto, Vermelho, Amarelo, Castanho',
              'Azul, Verde, Azul, Verde',
              'Branco/Castanho, Castanho, Laranja, Azul',
            ],
            correctIndex: 0,
            explanation: 'T568B completo (1→8): B/Laranja, Laranja, B/Verde, Azul, B/Azul, Verde, B/Castanho, Castanho.',
          },
          {
            id: 'n1-q5',
            question: 'Porque a capa externa do cabo UTP deve entrar dentro da trava do conector RJ45?',
            options: [
              'Para dar resistência mecânica à tração e evitar que os fios internos se soltem',
              'Para impedir o sinal Wi-Fi de escapar',
              'Para reduzir o diâmetro do fio',
              'Apenas para tapar o cobre',
            ],
            correctIndex: 0,
            explanation: 'A prensa plástica do RJ45 morde a capa externa, protegendo os contactos crimpados contra puxões.',
          },
          {
            id: 'n1-q6',
            question: 'Porque se deve destrançar o mínimo possível os pares antes de inserir no RJ45?',
            options: [
              'Preservar o entrançado mantém a imunidade contra diafonia (crosstalk) em velocidades Gigabit',
              'Para gastar menos cabo na bobina',
              'Porque os fios destrançados mudam de cor',
              'Para transformar Cat6 em RJ11 telefónico',
            ],
            correctIndex: 0,
            explanation: 'Destrançar mais que 13 mm aumenta interferência entre pares e pode limitar o link de 1 Gbps para 100 Mbps.',
          },
          {
            id: 'n1-q7',
            question: 'Qual protocolo atribui automaticamente endereços IP locais aos dispositivos ligados ao router?',
            options: ['DHCP', 'PWM', 'SPI', 'I2C'],
            correctIndex: 0,
            explanation: 'O servidor DHCP do router atribui IP, máscara de sub-rede, gateway e DNS automaticamente.',
          },
        ],
      },
    ],
  },
  {
    id: 'free-design-motion',
    areaId: 'design-motion',
    titlePt: 'Design Gráfico, CAD & Motion para Hardware',
    titleEn: 'Graphic Design, CAD & Motion for Hardware',
    descriptionPt:
      'Apresentação visual de produtos eletrónicos, modelação 3D de invólucros e animação técnica.',
    descriptionEn:
      'Visual presentation for electronics, 3D enclosure modeling, and technical motion design.',
    levels: [
      {
        id: 'dm-l1',
        levelNumber: 1,
        titlePt: 'Nível 1 · Modelação 3D & Apresentação Técnica',
        titleEn: 'Level 1 · 3D Modeling & Technical Storytelling',
        summaryPt: 'Como criar enquadramentos limpos, contraste de materiais e hierarquia visual.',
        summaryEn: 'How to frame prototypes cleanly with strong material contrast and visual hierarchy.',
        youtubeId: 'ZWZcF_IcIpU',
        youtubeTitle: 'Aula 01 · Modelação 3D do Zero para Iniciantes',
        youtubeIdPt: 'ZWZcF_IcIpU',
        youtubeTitlePt: 'Aula 01 · Modelação 3D do Zero para Iniciantes',
        youtubeIdEn: 'nIoXOplUvAw',
        youtubeTitleEn: '3D Modeling Fundamentals for Beginners',
        suggestedVideosPt: [
          { id: 'wQa9mRj_yVA', title: 'Iluminação, Materiais e Render de Produto', durationLabel: '15 min' },
          { id: 'EA3WYhPgCCM', title: 'Invólucros Técnicos e Motion Design 3D', durationLabel: '14 min' },
        ],
        suggestedVideosEn: [
          { id: '-tbSCMbJA6o', title: 'Bevels, Studio Lighting & PBR Materials', durationLabel: '14 min' },
          { id: 'K1UyEdmSttQ', title: 'Motion Design Camera & Smooth Curves', durationLabel: '12 min' },
        ],
        durationLabel: '16 min',
        quizzes: [
          {
            id: 'd1-q1',
            question: 'Em apresentações de hardware, a regra 60-30-10 refere-se a:',
            options: [
              'Tensão máxima do circuito',
              'Equilíbrio de cores (fundo neutro, superfície secundária e acento)',
              'Frequência de clock',
              'Tamanho do parafuso',
            ],
            correctIndex: 1,
            explanation: 'Concentrar o acento em 10% do ecrã mantém o foco visual no produto e na ação principal.',
          },
          {
            id: 'd1-q2',
            question: 'Qual característica melhora imediatamente o realismo de peças 3D mecânicas?',
            options: [
              'Deixar todas as arestas perfeitamente afiadas',
              'Aplicar chanfros/bevels nas arestas e iluminação de recorte',
              'Usar cor preta pura sem sombra',
              'Esconder todos os parafusos e juntas',
            ],
            correctIndex: 1,
            explanation: 'Chanfros e bordas arredondadas captam reflexos reais e eliminam aspeto artificial.',
          },
          {
            id: 'd1-q3',
            question: 'No motion design de produto, curvas de aceleração suaves (ease-out) servem para:',
            options: [
              'Tornar o movimento mais natural e profissional',
              'Bloquear o ecrã do utilizador',
              'Aumentar o ruído do vídeo',
              'Remover todas as sombras',
            ],
            correctIndex: 0,
            explanation: 'Easing natural simula inércia física e guia o olhar sem saltos bruscos.',
          },
          {
            id: 'd1-q4',
            question: 'Ao projetar uma caixa 3D (enclosure) para um Arduino + visor LCD para impressão 3D, deve-se incluir:',
            options: [
              'Folga dimensional (tolerância de ~0,3–0,5 mm) e aberturas para USB e fixação',
              'Medidas exatamente 2 mm menores que a placa',
              'Paredes maciças sem furos de encaixe',
              'Apenas textura sem espessura real',
            ],
            correctIndex: 0,
            explanation: 'Tolerâncias mecânicas compensam contração de plástico e permitem montagem sem forçar a PCB.',
          },
          {
            id: 'd1-q5',
            question: 'Qual formato padrão de malha 3D é universalmente aceite por fatiadores de impressão 3D?',
            options: ['STL ou 3MF', 'MP3', 'CSV', 'TXT'],
            correctIndex: 0,
            explanation: 'STL e 3MF descrevem a geometria triangular fechada necessária para gerar G-code.',
          },
          {
            id: 'd1-q6',
            question: 'Num render técnico de três pontos (Three-Point Lighting), qual luz destaca a silhueta contra o fundo escuro?',
            options: ['Rim Light / Back Light (luz de recorte)', 'Luz zero', 'Flash frontal direto estourado', 'Sombra sólida'],
            correctIndex: 0,
            explanation: 'A luz de recorte cria um contorno luminoso elegante separando peças pretas ou escuras do cenário.',
          },
          {
            id: 'd1-q7',
            question: 'Qual prática garante legibilidade instantânea em etiquetas, painéis e UI de equipamentos técnicos?',
            options: [
              'Contraste alto entre texto e fundo e ícones acompanhados de rótulos claros',
              'Texto cinza claro sobre fundo branco',
              'Cinco fontes decorativas diferentes na mesma placa',
              'Remover todas as unidades (V, A, Ω)',
            ],
            correctIndex: 0,
            explanation: 'Hierarquia tipográfica clara e contraste garantem leitura segura em bancada ou ecrã.',
          },
        ],
      },
    ],
  },
];

export function getFreeCoursesForArea(areaId: string): FreeCourseDef[] {
  if (!areaId || areaId === 'all') return FREE_COURSES_CATALOG;
  return FREE_COURSES_CATALOG.filter((c) => c.areaId === areaId);
}
