import { diffDays } from './date'

export interface Quote {
  text: string
  author?: string
}

/** frases do dia (uma por dia, a mesma o dia todo) */
export const QUOTES: Quote[] = [
  { text: 'Não é porque as coisas são difíceis que não ousamos; é porque não ousamos que elas são difíceis.', author: 'Sêneca' },
  { text: 'Nenhum vento é favorável para quem não sabe aonde vai.', author: 'Sêneca' },
  { text: 'Somos o que repetidamente fazemos. A excelência, portanto, não é um ato, mas um hábito.', author: 'Will Durant' },
  { text: 'Tudo vale a pena se a alma não é pequena.', author: 'Fernando Pessoa' },
  { text: 'A sorte favorece os audazes.', author: 'Virgílio' },
  { text: 'Devagar se vai ao longe.', author: 'provérbio' },
  { text: 'Água mole em pedra dura, tanto bate até que fura.', author: 'provérbio' },
  { text: 'A educação é a arma mais poderosa que você pode usar para mudar o mundo.', author: 'Nelson Mandela' },
  { text: 'O sucesso é a soma de pequenos esforços repetidos dia após dia.', author: 'Robert Collier' },
  { text: 'Uma questão errada hoje é um ponto garantido na prova.' },
  { text: 'Constância vence intensidade. Um dia de cada vez.' },
  { text: 'Você não precisa estudar tudo hoje. Precisa estudar hoje.' },
  { text: 'O edital é grande, mas a sua meta de hoje cabe na manhã.' },
  { text: 'A aprovação é construída nos dias comuns, não nos dias de prova.' },
  { text: 'Revisar é guardar o que custou caro aprender.' },
  { text: 'Quem erra nas questões acerta na prova.' },
  { text: 'Feito é melhor que perfeito: cumpra a meta e siga.' },
  { text: 'Cada tópico concluído é um degrau a menos até a posse.' },
  { text: 'Descansar faz parte do plano. Desistir, não.' },
  { text: 'Hoje você estuda para a prova; amanhã a prova é que vai trabalhar por você.' },
  { text: 'Disciplina é lembrar do que você quer quando a vontade passar.' },
  { text: 'Atrasou? Remarque e continue. O cronograma é seu, não o contrário.' },
  { text: 'Lei seca lida hoje é pegadinha evitada amanhã.' },
  { text: 'Pequenos avanços diários viram grandes resultados no edital.' },
  { text: 'A sua concorrência também está cansada. Siga em frente.' },
  { text: 'O caminho até a aprovação é feito de manhãs como esta.' },
  { text: 'Não conte os dias; faça os dias contarem.' },
  { text: 'O conhecimento acumulado não se perde: ele rende juros.' },
  { text: 'Uma meta cumprida por dia vale mais que dez planejadas.' },
  { text: 'Confie no processo: questões, revisão, repetição.' },
]

export function quoteOfDay(date: string): Quote {
  const n = diffDays(date, '2026-01-01')
  return QUOTES[((n % QUOTES.length) + QUOTES.length) % QUOTES.length]
}
