import type {
  AnswerMap,
  DailyPatient,
  ModuleDocumentKey,
} from '@/types/clinical'

export type CurettageFlowId = 'leito' | 'alta' | 'prescricao'

type VisibilityLeaf = {
  questionId: string
  responses: string[]
}

type VisibilityRule =
  | VisibilityLeaf
  | {
      or: VisibilityLeaf[]
    }
  | null

export type CurettageQuestion = {
  id: string
  label: string
  type: 'single_select' | 'numeric_picker'
  options?: string[]
  min?: number
  max?: number
  defaultValue?: number
  unknownLabel?: string
  showWhen?: VisibilityRule
}

export type CurettageFlags = {
  flag_analgesia_base: boolean
  flag_antitermico: boolean
  flag_opioide: boolean
  flag_antiemetico: boolean
  flag_hidratacao_venosa: boolean
  flag_anti_d: boolean
  flag_diu_bloqueado: boolean
  flag_pendencia_rh: boolean
  flag_pendencia_ap: boolean
}

export type SafetyCard = {
  id: string
  title: string
  status: string
  tone: 'ok' | 'warning' | 'danger'
}

export type ModuleDocument = {
  key: ModuleDocumentKey
  title: string
  content: string
}

type StateSnapshot = {
  estado_geral: string
  temperatura: string
  dor: string
  dor_refrataria: string
  nauseas_vomitos: string
  aceitacao_oral: string
  estado_volemico: string
  diurese: string
  abo_rh_status: string
  rh: string
  ig_semanas: number | null
  anti_d_status: string
  tolerancia_medicacao_vo: string
  necessita_hidratacao_venosa: string
  contracepcao_discutida: string
  metodo_escolhido: string
  aborto_infectado: string
  anatomopatologico: string
  retorno_ap: string
  protecao_gastrica: string
  apta_alta: string
  sintomas_controlados: string
  aceitacao_oral_alta: string
  diurese_alta: string
  orientacao_contracepcao_alta: string
  orientacao_ap_alta: string
  prescricao_casa: string
  atestado: string
  dias_atestado: number | null
}

const leitoQuestions: CurettageQuestion[] = [
  {
    id: 'estado_geral',
    label: 'Estado geral',
    type: 'single_select',
    options: [
      'Bom estado geral',
      'Estado geral regular',
      'Mau estado geral',
      'Outro / descrever manualmente',
    ],
  },
  {
    id: 'temperatura',
    label: 'Temperatura',
    type: 'single_select',
    options: [
      'Afebril',
      'Febricula',
      'Febre >= 37,8C',
      'Outro / descrever manualmente',
    ],
  },
  {
    id: 'dor',
    label: 'Dor',
    type: 'single_select',
    options: [
      'Ausente',
      'Leve / controlada',
      'Moderada / controlada',
      'Intensa / refrataria',
      'Outro / descrever manualmente',
    ],
  },
  {
    id: 'nauseas_vomitos',
    label: 'Nauseas / vomitos',
    type: 'single_select',
    options: [
      'Ausentes',
      'Nauseas',
      'Vomitos',
      'Nauseas e vomitos',
      'Outro / descrever manualmente',
    ],
  },
  {
    id: 'aceitacao_oral',
    label: 'Aceitacao oral',
    type: 'single_select',
    options: [
      'Boa',
      'Parcial',
      'Ruim',
      'Nao tolera via oral',
      'Outro / descrever manualmente',
    ],
  },
  {
    id: 'estado_volemico',
    label: 'Estado volemico',
    type: 'single_select',
    options: [
      'Sem sinais de hipovolemia',
      'Suspeita leve de hipovolemia',
      'Hipovolemia importante',
      'Outro / descrever manualmente',
    ],
  },
  {
    id: 'diurese',
    label: 'Diurese',
    type: 'single_select',
    options: [
      'Presente sem alteracoes',
      'Diminuida',
      'Ausente',
      'Outro / descrever manualmente',
    ],
  },
  {
    id: 'abo_rh_status',
    label: 'Tipagem ABO/Rh',
    type: 'single_select',
    options: [
      'Ja checada',
      'Pendente',
      'Nao localizada no sistema',
      'Outro / descrever manualmente',
    ],
  },
  {
    id: 'rh',
    label: 'Rh',
    type: 'single_select',
    options: ['Rh positivo', 'Rh negativo', 'Outro / descrever manualmente'],
    showWhen: {
      questionId: 'abo_rh_status',
      responses: ['Ja checada'],
    },
  },
  {
    id: 'ig_semanas',
    label: 'Idade gestacional em semanas',
    type: 'numeric_picker',
    min: 4,
    max: 42,
    defaultValue: 12,
    unknownLabel: 'Nao sei',
    showWhen: {
      questionId: 'rh',
      responses: ['Rh negativo'],
    },
  },
  {
    id: 'anti_d_status',
    label: 'Imunoglobulina anti-D',
    type: 'single_select',
    options: [
      'Ja realizada',
      'Indicada e pendente',
      'Nao realizada',
      'Outro / descrever manualmente',
    ],
    showWhen: null,
  },
  {
    id: 'dor_refrataria',
    label: 'Dor refrataria apesar de analgesia inicial?',
    type: 'single_select',
    options: ['Sim', 'Nao', 'Outro / descrever manualmente'],
    showWhen: {
      questionId: 'dor',
      responses: ['Intensa / refrataria'],
    },
  },
  {
    id: 'tolerancia_medicacao_vo',
    label: 'Tolerancia a medicacao VO',
    type: 'single_select',
    options: ['Tolera VO', 'Nao tolera VO', 'Outro / descrever manualmente'],
    showWhen: {
      questionId: 'nauseas_vomitos',
      responses: [
        'Nauseas',
        'Vomitos',
        'Nauseas e vomitos',
        'Outro / descrever manualmente',
      ],
    },
  },
  {
    id: 'necessita_hidratacao_venosa',
    label: 'Necessita hidratacao venosa?',
    type: 'single_select',
    options: ['Sim', 'Nao', 'Outro / descrever manualmente'],
    showWhen: {
      or: [
        {
          questionId: 'aceitacao_oral',
          responses: ['Nao tolera via oral'],
        },
        {
          questionId: 'estado_volemico',
          responses: ['Hipovolemia importante'],
        },
      ],
    },
  },
  {
    id: 'contracepcao_discutida',
    label: 'Contracepcao pos-procedimento discutida?',
    type: 'single_select',
    options: ['Sim', 'Nao', 'Outro / descrever manualmente'],
  },
  {
    id: 'metodo_escolhido',
    label: 'Metodo escolhido',
    type: 'single_select',
    options: [
      'DIU',
      'Outro metodo',
      'Ainda sem definicao',
      'Nao deseja no momento',
      'Outro / descrever manualmente',
    ],
    showWhen: {
      questionId: 'contracepcao_discutida',
      responses: ['Sim'],
    },
  },
  {
    id: 'aborto_infectado',
    label: 'Suspeita/diagnostico de aborto infectado?',
    type: 'single_select',
    options: ['Nao', 'Sim', 'Outro / descrever manualmente'],
    showWhen: {
      questionId: 'metodo_escolhido',
      responses: ['DIU'],
    },
  },
  {
    id: 'anatomopatologico',
    label: 'Produto de abortamento com anatomopatologico?',
    type: 'single_select',
    options: ['Sim', 'Nao', 'Nao sei', 'Outro / descrever manualmente'],
  },
  {
    id: 'retorno_ap',
    label: 'Retorno para avaliacao anatomopatologica',
    type: 'single_select',
    options: ['Ja agendado', 'Pendente', 'Outro / descrever manualmente'],
    showWhen: {
      questionId: 'anatomopatologico',
      responses: ['Sim'],
    },
  },
]

const dischargeQuestions: CurettageQuestion[] = [
  {
    id: 'apta_alta',
    label: 'Esta apta para alta?',
    type: 'single_select',
    options: ['Sim', 'Nao'],
  },
  {
    id: 'sintomas_controlados',
    label: 'Sintomas controlados?',
    type: 'single_select',
    options: ['Sim', 'Nao parcialmente', 'Nao'],
    showWhen: { questionId: 'apta_alta', responses: ['Sim'] },
  },
  {
    id: 'aceitacao_oral_alta',
    label: 'Aceitacao oral na alta',
    type: 'single_select',
    options: ['Boa', 'Parcial', 'Ruim'],
    showWhen: { questionId: 'apta_alta', responses: ['Sim'] },
  },
  {
    id: 'diurese_alta',
    label: 'Diurese na alta',
    type: 'single_select',
    options: ['Preservada', 'Diminuida', 'Nao informada'],
    showWhen: { questionId: 'apta_alta', responses: ['Sim'] },
  },
  {
    id: 'orientacao_contracepcao_alta',
    label: 'Contracepcao orientada na alta?',
    type: 'single_select',
    options: ['Sim', 'Nao', 'Pendente'],
    showWhen: { questionId: 'apta_alta', responses: ['Sim'] },
  },
  {
    id: 'orientacao_ap_alta',
    label: 'Anatomopatologico / retorno orientado?',
    type: 'single_select',
    options: ['Sim', 'Nao', 'Nao se aplica'],
    showWhen: { questionId: 'apta_alta', responses: ['Sim'] },
  },
  {
    id: 'prescricao_casa',
    label: 'Necessita prescricao para casa?',
    type: 'single_select',
    options: ['Nao', 'Sim'],
    showWhen: { questionId: 'apta_alta', responses: ['Sim'] },
  },
  {
    id: 'atestado',
    label: 'Necessita atestado?',
    type: 'single_select',
    options: ['Nao', 'Sim'],
    showWhen: { questionId: 'apta_alta', responses: ['Sim'] },
  },
  {
    id: 'dias_atestado',
    label: 'Dias de atestado',
    type: 'numeric_picker',
    min: 1,
    max: 30,
    defaultValue: 1,
    showWhen: { questionId: 'atestado', responses: ['Sim'] },
  },
]

const prescriptionQuestions: CurettageQuestion[] = [
  {
    id: 'protecao_gastrica',
    label: 'Protecao gastrica?',
    type: 'single_select',
    options: ['Nao', 'Sim VO', 'Sim EV'],
  },
]

function getOptionValue(answers: AnswerMap, questionId: string) {
  return answers[questionId]?.optionId || ''
}

function isManualOptionValue(value?: string) {
  return (value || '').trim().toLowerCase() === 'outro / descrever manualmente'
}

function getOptionText(answers: AnswerMap, questionId: string) {
  const optionId = getOptionValue(answers, questionId)
  const manualText = answers[questionId]?.manualText?.trim()

  if (isManualOptionValue(optionId) && manualText) {
    return manualText
  }

  return optionId
}

function getNumericValue(answers: AnswerMap, questionId: string) {
  return typeof answers[questionId]?.numericValue === 'number'
    ? answers[questionId]?.numericValue || 0
    : null
}

function matchesLeaf(answers: AnswerMap, leaf: VisibilityLeaf) {
  return leaf.responses.includes(getOptionValue(answers, leaf.questionId))
}

function isQuestionVisible(answers: AnswerMap, rule?: VisibilityRule) {
  if (!rule) {
    return true
  }

  if ('or' in rule) {
    return rule.or.some((leaf) => matchesLeaf(answers, leaf))
  }

  return matchesLeaf(answers, rule)
}

function isQuestionEnabled(question: CurettageQuestion, answers: AnswerMap) {
  if (question.id === 'anti_d_status') {
    const snapshot = buildSnapshot(answers)
    return snapshot.rh === 'Rh negativo' && typeof snapshot.ig_semanas === 'number' && snapshot.ig_semanas >= 12
  }

  return isQuestionVisible(answers, question.showWhen)
}

export function buildCurettageQuestionFlow(flowId: CurettageFlowId, answers: AnswerMap) {
  const source =
    flowId === 'leito'
      ? leitoQuestions
      : flowId === 'alta'
        ? dischargeQuestions
        : prescriptionQuestions

  return source.filter((question) => isQuestionEnabled(question, answers))
}

export function isCurettageQuestionAnswered(question: CurettageQuestion, answers: AnswerMap) {
  if (question.type === 'numeric_picker') {
    return typeof answers[question.id]?.numericValue === 'number' || Boolean(answers[question.id]?.optionId)
  }

  return Boolean(answers[question.id]?.optionId)
}

function buildSnapshot(answers: AnswerMap): StateSnapshot {
  return {
    estado_geral: getOptionText(answers, 'estado_geral'),
    temperatura: getOptionText(answers, 'temperatura'),
    dor: getOptionText(answers, 'dor'),
    dor_refrataria: getOptionText(answers, 'dor_refrataria'),
    nauseas_vomitos: getOptionText(answers, 'nauseas_vomitos'),
    aceitacao_oral: getOptionText(answers, 'aceitacao_oral'),
    estado_volemico: getOptionText(answers, 'estado_volemico'),
    diurese: getOptionText(answers, 'diurese'),
    abo_rh_status: getOptionText(answers, 'abo_rh_status'),
    rh: getOptionText(answers, 'rh'),
    ig_semanas: getOptionValue(answers, 'ig_semanas') === 'Nao sei' ? null : getNumericValue(answers, 'ig_semanas'),
    anti_d_status: getOptionText(answers, 'anti_d_status'),
    tolerancia_medicacao_vo: getOptionText(answers, 'tolerancia_medicacao_vo'),
    necessita_hidratacao_venosa: getOptionText(answers, 'necessita_hidratacao_venosa'),
    contracepcao_discutida: getOptionText(answers, 'contracepcao_discutida'),
    metodo_escolhido: getOptionText(answers, 'metodo_escolhido'),
    aborto_infectado: getOptionText(answers, 'aborto_infectado'),
    anatomopatologico: getOptionText(answers, 'anatomopatologico'),
    retorno_ap: getOptionText(answers, 'retorno_ap'),
    protecao_gastrica: getOptionText(answers, 'protecao_gastrica'),
    apta_alta: getOptionText(answers, 'apta_alta'),
    sintomas_controlados: getOptionText(answers, 'sintomas_controlados'),
    aceitacao_oral_alta: getOptionText(answers, 'aceitacao_oral_alta'),
    diurese_alta: getOptionText(answers, 'diurese_alta'),
    orientacao_contracepcao_alta: getOptionText(answers, 'orientacao_contracepcao_alta'),
    orientacao_ap_alta: getOptionText(answers, 'orientacao_ap_alta'),
    prescricao_casa: getOptionText(answers, 'prescricao_casa'),
    atestado: getOptionText(answers, 'atestado'),
    dias_atestado: getNumericValue(answers, 'dias_atestado'),
  }
}

function buildFlags(snapshot: StateSnapshot): CurettageFlags {
  const flag_anti_d =
    snapshot.rh === 'Rh negativo' &&
    typeof snapshot.ig_semanas === 'number' &&
    snapshot.ig_semanas >= 12

  return {
    flag_analgesia_base: snapshot.dor !== '' && snapshot.dor !== 'Ausente',
    flag_antitermico:
      (snapshot.dor !== '' && snapshot.dor !== 'Ausente') ||
      snapshot.temperatura === 'Febre >= 37,8C',
    flag_opioide:
      snapshot.dor === 'Intensa / refrataria' && snapshot.dor_refrataria === 'Sim',
    flag_antiemetico: snapshot.nauseas_vomitos !== '' && snapshot.nauseas_vomitos !== 'Ausentes',
    flag_hidratacao_venosa:
      snapshot.estado_volemico !== '' &&
      snapshot.estado_volemico !== 'Sem sinais de hipovolemia'
        ? true
        : ['Ruim', 'Nao tolera via oral'].includes(snapshot.aceitacao_oral) ||
          snapshot.necessita_hidratacao_venosa === 'Sim',
    flag_anti_d,
    flag_diu_bloqueado:
      snapshot.metodo_escolhido === 'DIU' && snapshot.aborto_infectado === 'Sim',
    flag_pendencia_rh:
      snapshot.abo_rh_status === 'Pendente' ||
      snapshot.abo_rh_status === 'Nao localizada no sistema',
    flag_pendencia_ap:
      snapshot.anatomopatologico === 'Sim' && snapshot.retorno_ap === 'Pendente',
  }
}

function buildTemperaturePhrase(snapshot: StateSnapshot) {
  if (snapshot.temperatura === 'Afebril') return 'afebril'
  if (snapshot.temperatura === 'Febricula') return 'com febricula'
  if (snapshot.temperatura === 'Febre >= 37,8C') return 'febril'
  return ''
}

function buildPainPhrase(snapshot: StateSnapshot) {
  if (snapshot.dor === 'Ausente') return 'sem dor'
  if (snapshot.dor === 'Leve / controlada') return 'com dor leve/controlada'
  if (snapshot.dor === 'Moderada / controlada') return 'com dor moderada/controlada'
  if (snapshot.dor === 'Intensa / refrataria') return 'com dor intensa/refrataria'
  return ''
}

function buildNauseaPhrase(snapshot: StateSnapshot) {
  if (snapshot.nauseas_vomitos === 'Ausentes') return 'sem nauseas ou vomitos'
  if (snapshot.nauseas_vomitos === 'Nauseas') return 'com nauseas'
  if (snapshot.nauseas_vomitos === 'Vomitos') return 'com vomitos'
  if (snapshot.nauseas_vomitos === 'Nauseas e vomitos') return 'com nauseas e vomitos'
  return ''
}

function buildOralPhrase(snapshot: StateSnapshot) {
  if (snapshot.aceitacao_oral === 'Boa') return 'boa aceitacao oral'
  if (snapshot.aceitacao_oral === 'Parcial') return 'aceitacao oral parcial'
  if (snapshot.aceitacao_oral === 'Ruim') return 'baixa aceitacao oral'
  if (snapshot.aceitacao_oral === 'Nao tolera via oral') return 'sem tolerancia a via oral'
  return ''
}

function buildDiuresePhrase(snapshot: StateSnapshot) {
  if (snapshot.diurese === 'Presente sem alteracoes') return 'diurese presente sem alteracoes'
  if (snapshot.diurese === 'Diminuida') return 'diurese diminuida'
  if (snapshot.diurese === 'Ausente') return 'diurese ausente'
  return ''
}

function buildVolemiaPhrase(snapshot: StateSnapshot) {
  if (snapshot.estado_volemico === 'Sem sinais de hipovolemia') return 'sem sinais de hipovolemia'
  if (snapshot.estado_volemico === 'Suspeita leve de hipovolemia') return 'com suspeita leve de hipovolemia'
  if (snapshot.estado_volemico === 'Hipovolemia importante') return 'com hipovolemia importante'
  return ''
}

function buildRhPhrase(snapshot: StateSnapshot, flags: CurettageFlags) {
  if (snapshot.abo_rh_status === 'Ja checada') {
    if (snapshot.rh === 'Rh positivo') {
      return 'Tipagem ABO/Rh ja checada, Rh positivo.'
    }

    if (snapshot.rh === 'Rh negativo') {
      if (typeof snapshot.ig_semanas === 'number') {
        return `Tipagem ABO/Rh ja checada, Rh negativo, com ${snapshot.ig_semanas} semanas.`
      }

      return 'Tipagem ABO/Rh ja checada, Rh negativo, com idade gestacional nao informada.'
    }
  }

  if (flags.flag_pendencia_rh) {
    return 'Tipagem ABO/Rh ainda pendente de checagem.'
  }

  return ''
}

function buildAntiDPhrase(snapshot: StateSnapshot, flags: CurettageFlags) {
  if (!flags.flag_anti_d) {
    return ''
  }

  if (snapshot.anti_d_status === 'Ja realizada') {
    return 'Imunoglobulina anti-D ja realizada.'
  }

  if (snapshot.anti_d_status === 'Indicada e pendente') {
    return 'Imunoglobulina anti-D indicada e pendente.'
  }

  if (snapshot.anti_d_status === 'Nao realizada') {
    return 'Imunoglobulina anti-D indicada, ainda nao realizada.'
  }

  return 'Imunoglobulina anti-D indicada conforme protocolo institucional.'
}

function buildContraceptionPhrase(snapshot: StateSnapshot, flags: CurettageFlags) {
  if (snapshot.contracepcao_discutida === 'Nao') {
    return 'Contracepcao pos-procedimento ainda pendente de discussao.'
  }

  if (snapshot.contracepcao_discutida !== 'Sim') {
    return ''
  }

  if (snapshot.metodo_escolhido === 'DIU' && flags.flag_diu_bloqueado) {
    return 'Contracepcao pos-procedimento discutida, com DIU bloqueado no momento por suspeita/diagnostico de aborto infectado.'
  }

  if (snapshot.metodo_escolhido === 'DIU') {
    return 'Contracepcao pos-procedimento discutida, com opcao por DIU.'
  }

  if (snapshot.metodo_escolhido === 'Outro metodo') {
    return 'Contracepcao pos-procedimento discutida, com opcao por outro metodo.'
  }

  if (snapshot.metodo_escolhido === 'Ainda sem definicao') {
    return 'Contracepcao pos-procedimento discutida, ainda sem definicao de metodo.'
  }

  if (snapshot.metodo_escolhido === 'Nao deseja no momento') {
    return 'Contracepcao pos-procedimento discutida, sem desejo de metodo no momento.'
  }

  return 'Contracepcao pos-procedimento discutida.'
}

function buildApPhrase(snapshot: StateSnapshot) {
  if (snapshot.anatomopatologico === 'Sim' && snapshot.retorno_ap === 'Ja agendado') {
    return 'Produto de abortamento enviado para anatomopatologico, com retorno ja agendado.'
  }

  if (snapshot.anatomopatologico === 'Sim' && snapshot.retorno_ap === 'Pendente') {
    return 'Produto de abortamento enviado para anatomopatologico, com retorno pendente.'
  }

  if (snapshot.anatomopatologico === 'Sim') {
    return 'Produto de abortamento enviado para anatomopatologico.'
  }

  return ''
}

function buildSupportPhrase(snapshot: StateSnapshot, flags: CurettageFlags) {
  const hydration = flags.flag_hidratacao_venosa
    ? 'com hidratacao venosa conforme avaliacao do estado volemico'
    : 'com hidratacao oral'
  const antiemetic = flags.flag_antiemetico ? ', antiemetico se necessario' : ''
  const gastric = snapshot.protecao_gastrica ? ', com protecao gastrica quando indicada' : ''

  return `Mantida dieta oral livre${snapshot.aceitacao_oral === 'Nao tolera via oral' ? ', com vigilancia da baixa tolerancia oral' : ''}, ${hydration}, analgesia conforme necessidade${antiemetic}${gastric}.`
}

function buildPendingSuffix(flags: CurettageFlags) {
  const pending: string[] = []

  if (flags.flag_pendencia_rh) {
    pending.push('tipagem ABO/Rh pendente')
  }

  if (flags.flag_pendencia_ap) {
    pending.push('retorno de anatomopatologico pendente')
  }

  if (!pending.length) {
    return ''
  }

  return ` Pendencias: ${pending.join('; ')}.`
}

export function buildCurettageEvolutionText(answers: AnswerMap) {
  const snapshot = buildSnapshot(answers)
  const flags = buildFlags(snapshot)
  const mainSentence = [
    'Paciente em pos-operatorio de curetagem',
    snapshot.estado_geral ? `em ${snapshot.estado_geral.toLowerCase()}` : '',
    buildTemperaturePhrase(snapshot),
    buildPainPhrase(snapshot),
    buildNauseaPhrase(snapshot),
    buildOralPhrase(snapshot),
    buildDiuresePhrase(snapshot),
    buildVolemiaPhrase(snapshot),
  ]
    .filter(Boolean)
    .join(', ')
    .replace(', em estado geral regular', ', em estado geral regular')

  return [
    `${mainSentence}.`,
    buildRhPhrase(snapshot, flags),
    buildAntiDPhrase(snapshot, flags),
    buildContraceptionPhrase(snapshot, flags),
    buildApPhrase(snapshot),
    buildSupportPhrase(snapshot, flags),
  ]
    .filter(Boolean)
    .join(' ')
    .concat(buildPendingSuffix(flags))
    .replace(/\s+/g, ' ')
    .trim()
}

export function buildCurettageHospitalPrescription(answers: AnswerMap) {
  const snapshot = buildSnapshot(answers)
  const flags = buildFlags(snapshot)
  const lines = ['1. Dieta oral livre.']

  if (flags.flag_hidratacao_venosa) {
    lines.push('2. Hidratacao venosa conforme avaliacao do estado volemico.')
  }

  let index = lines.length + 1

  if (flags.flag_analgesia_base) {
    lines.push(
      `${index}. Tenoxicam 20 mg ${['Boa', 'Parcial'].includes(snapshot.aceitacao_oral) ? 'VO' : 'EV'} 12/12h.`,
    )
    index += 1
  }

  if (flags.flag_antitermico) {
    lines.push(
      `${index}. ${['Boa', 'Parcial'].includes(snapshot.aceitacao_oral) ? 'Dipirona 500-1.000 mg VO ate 4/4h se dor ou febre.' : 'Dipirona 1-2 g EV ate 4/4h se dor ou febre.'}`,
    )
    index += 1
  }

  if (flags.flag_opioide) {
    lines.push(`${index}. Tramadol 50 mg + SF 0,9% 100 mL EV em 20 minutos ate 6/6h se dor refrataria.`)
    index += 1
  }

  if (flags.flag_antiemetico) {
    lines.push(
      `${index}. ${snapshot.tolerancia_medicacao_vo === 'Tolera VO' ? 'Metoclopramida 10 mg VO 8/8h se nauseas/vomitos.' : 'Metoclopramida 10 mg EV 8/8h se nauseas/vomitos.'}`,
    )
    index += 1
  }

  if (snapshot.protecao_gastrica === 'Sim VO') {
    lines.push(`${index}. Omeprazol 20-40 mg VO 24/24h pela manha.`)
    index += 1
  }

  if (snapshot.protecao_gastrica === 'Sim EV') {
    lines.push(`${index}. Pantoprazol 40 mg EV 24/24h.`)
    index += 1
  }

  if (flags.flag_anti_d) {
    lines.push('')
    lines.push('Pendencia de seguranca: realizar imunoglobulina anti-D conforme protocolo institucional.')
  }

  return lines.join('\n')
}

export function buildCurettageSafetyCards(answers: AnswerMap): SafetyCard[] {
  const snapshot = buildSnapshot(answers)
  const flags = buildFlags(snapshot)
  const symptoms: string[] = []

  if (snapshot.dor && snapshot.dor !== 'Ausente') symptoms.push('dor')
  if (snapshot.temperatura === 'Febre >= 37,8C') symptoms.push('febre')
  if (snapshot.nauseas_vomitos && snapshot.nauseas_vomitos !== 'Ausentes') symptoms.push('nauseas/vomitos')

  return [
    {
      id: 'abo_rh',
      title: 'ABO/Rh',
      status:
        snapshot.abo_rh_status === 'Ja checada'
          ? 'Resolvido'
          : snapshot.abo_rh_status === 'Pendente'
            ? 'Pendente'
            : 'Nao localizado',
      tone:
        snapshot.abo_rh_status === 'Ja checada'
          ? 'ok'
          : snapshot.abo_rh_status === 'Pendente'
            ? 'warning'
            : 'danger',
    },
    {
      id: 'anti_d',
      title: 'Anti-D',
      status: !flags.flag_anti_d
        ? snapshot.rh === 'Rh negativo' && snapshot.ig_semanas === null
          ? 'Rh negativo com IG nao informada'
          : 'Nao se aplica'
        : snapshot.anti_d_status === 'Ja realizada'
          ? 'Indicada e ja realizada'
          : 'Indicada e pendente',
      tone: !flags.flag_anti_d
        ? snapshot.rh === 'Rh negativo' && snapshot.ig_semanas === null
          ? 'warning'
          : 'ok'
        : snapshot.anti_d_status === 'Ja realizada'
          ? 'ok'
          : 'danger',
    },
    {
      id: 'contracepcao',
      title: 'Contracepcao',
      status:
        snapshot.contracepcao_discutida !== 'Sim'
          ? 'Pendente'
          : flags.flag_diu_bloqueado
            ? 'DIU bloqueado por suspeita/diagnostico de aborto infectado'
            : snapshot.metodo_escolhido === 'DIU'
              ? 'DIU elegivel'
              : 'Discutida',
      tone:
        snapshot.contracepcao_discutida !== 'Sim'
          ? 'warning'
          : flags.flag_diu_bloqueado
            ? 'danger'
            : 'ok',
    },
    {
      id: 'ap',
      title: 'Anatomopatologico',
      status:
        snapshot.anatomopatologico !== 'Sim'
          ? 'Nao se aplica'
          : snapshot.retorno_ap === 'Ja agendado'
            ? 'Enviado e retorno agendado'
            : 'Enviado com retorno pendente',
      tone:
        snapshot.anatomopatologico !== 'Sim'
          ? 'ok'
          : snapshot.retorno_ap === 'Ja agendado'
            ? 'ok'
            : 'warning',
    },
    {
      id: 'hidrata',
      title: 'Via de hidratacao',
      status: flags.flag_hidratacao_venosa
        ? 'Venosa necessaria conforme estado volemico'
        : 'Oral liberada',
      tone: flags.flag_hidratacao_venosa ? 'warning' : 'ok',
    },
    {
      id: 'sintomas',
      title: 'Sintomas ativos',
      status: symptoms.length ? symptoms.join(', ') : 'Sem sintomas ativos relevantes',
      tone: symptoms.length ? 'warning' : 'ok',
    },
  ]
}

function buildDischargeCriteria(snapshot: StateSnapshot) {
  if (snapshot.apta_alta !== 'Sim') {
    return 'Paciente sem alta definida neste momento.'
  }

  return [
    `Sintomas controlados: ${snapshot.sintomas_controlados || 'nao informado'}.`,
    `Aceitacao oral na alta: ${snapshot.aceitacao_oral_alta || 'nao informada'}.`,
    `Diurese na alta: ${snapshot.diurese_alta || 'nao informada'}.`,
  ].join(' ')
}

function buildDischargeReport(answers: AnswerMap) {
  const snapshot = buildSnapshot(answers)
  const flags = buildFlags(snapshot)

  if (snapshot.apta_alta !== 'Sim') {
    return 'Paciente sem criterios suficientes para alta no momento.'
  }

  const pieces = [
    `Paciente em pos-operatorio de curetagem, evoluindo em ${snapshot.estado_geral ? snapshot.estado_geral.toLowerCase() : 'avaliacao clinica atual'}, ${snapshot.temperatura ? snapshot.temperatura.toLowerCase() : 'temperatura nao informada'}, com ${snapshot.sintomas_controlados === 'Sim' ? 'sintomas controlados' : snapshot.sintomas_controlados === 'Nao parcialmente' ? 'controle parcial dos sintomas' : 'sintomas ainda nao controlados'}, ${snapshot.aceitacao_oral_alta ? snapshot.aceitacao_oral_alta.toLowerCase() : 'aceitacao oral nao informada'} aceitacao oral e ${snapshot.diurese_alta ? snapshot.diurese_alta.toLowerCase() : 'diurese nao informada'}.`,
    snapshot.orientacao_contracepcao_alta === 'Sim'
      ? snapshot.metodo_escolhido === 'DIU'
        ? flags.flag_diu_bloqueado
          ? 'Contracepcao orientada, com DIU nao indicado no momento por suspeita/diagnostico de aborto infectado.'
          : 'Contracepcao orientada, com opcao por DIU.'
        : snapshot.metodo_escolhido === 'Outro metodo'
          ? 'Contracepcao orientada, com opcao por outro metodo.'
          : snapshot.metodo_escolhido === 'Ainda sem definicao'
            ? 'Contracepcao orientada, ainda sem definicao de metodo.'
            : 'Contracepcao orientada.'
      : snapshot.orientacao_contracepcao_alta === 'Pendente'
        ? 'Orientacao contraceptiva ainda pendente.'
        : '',
    snapshot.orientacao_ap_alta === 'Sim'
      ? snapshot.retorno_ap === 'Ja agendado'
        ? 'Seguimento anatomopatologico com retorno ja agendado.'
        : 'Seguimento anatomopatologico orientado.'
      : '',
    flags.flag_anti_d
      ? snapshot.anti_d_status === 'Ja realizada'
        ? 'Com imunoglobulina anti-D ja realizada.'
        : 'Com pendencia de anti-D.'
      : '',
  ]

  return pieces.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
}

function buildDischargeInstructions(answers: AnswerMap) {
  const snapshot = buildSnapshot(answers)
  const lines: string[] = []

  if (snapshot.orientacao_contracepcao_alta === 'Sim') {
    lines.push('- Reforcada orientacao contraceptiva pos-procedimento.')
  }

  if (snapshot.orientacao_ap_alta === 'Sim') {
    lines.push('- Manter seguimento para avaliacao anatomopatologica do produto de abortamento.')
  }

  if (snapshot.metodo_escolhido === 'DIU' && snapshot.aborto_infectado !== 'Sim') {
    lines.push('- DIU pode ser considerado imediatamente apos o procedimento conforme avaliacao clinica.')
  }

  if (snapshot.metodo_escolhido === 'DIU' && snapshot.aborto_infectado === 'Sim') {
    lines.push('- DIU nao indicado neste momento por suspeita/diagnostico de aborto infectado.')
  }

  return lines.join('\n')
}

function buildHomePrescription(answers: AnswerMap) {
  const snapshot = buildSnapshot(answers)

  if (snapshot.prescricao_casa !== 'Sim') {
    return ''
  }

  const lines: string[] = []

  if (snapshot.temperatura === 'Febre >= 37,8C') {
    lines.push('1. Dipirona 500-1.000 mg VO ate 4/4h se dor ou febre. Duracao: ____ dias.')
  } else if (
    ['Leve / controlada', 'Moderada / controlada', 'Intensa / refrataria'].includes(snapshot.dor)
  ) {
    lines.push('1. Tenoxicam 20 mg VO 12/12h. Duracao: ____ dias.')
  }

  if (
    snapshot.nauseas_vomitos !== '' &&
    snapshot.nauseas_vomitos !== 'Ausentes' &&
    snapshot.aceitacao_oral_alta !== 'Ruim'
  ) {
    lines.push(`${lines.length + 1}. Metoclopramida 10 mg VO 8/8h se nauseas/vomitos. Duracao: ____ dias.`)
  }

  if (snapshot.protecao_gastrica === 'Sim VO') {
    lines.push(`${lines.length + 1}. Omeprazol 20-40 mg VO 24/24h pela manha. Duracao: ____ dias.`)
  }

  if (snapshot.protecao_gastrica === 'Sim EV') {
    lines.push(`${lines.length + 1}. Pantoprazol 20-40 mg VO 24/24h em jejum. Duracao: ____ dias.`)
  }

  return lines.join('\n')
}

function buildCertificate(patient: DailyPatient, answers: AnswerMap) {
  const snapshot = buildSnapshot(answers)

  if (snapshot.atestado !== 'Sim' || !snapshot.dias_atestado) {
    return ''
  }

  const today = new Date().toLocaleDateString('pt-BR')

  return [
    'ATESTADO',
    '',
    `Atesto, para os devidos fins, que ${patient.name} esteve sob atendimento medico, necessitando de afastamento por ${snapshot.dias_atestado} dias a contar desta data.`,
    '',
    `Data: ${today}`,
    '',
    'CRM/assinatura: ______________________________',
  ].join('\n')
}

function buildPendingBlock(answers: AnswerMap) {
  return buildCurettageSafetyCards(answers)
    .map((card) => `${card.title}: ${card.status}`)
    .join('\n')
}

function buildDischargeBlock(answers: AnswerMap) {
  const snapshot = buildSnapshot(answers)

  return [
    'Criterios de alta',
    buildDischargeCriteria(snapshot),
    '',
    'Relatorio de alta',
    buildDischargeReport(answers),
    '',
    'Orientacoes finais',
    buildDischargeInstructions(answers),
  ]
    .filter(Boolean)
    .join('\n')
}

export function buildCurettageModuleDocuments(patient: DailyPatient): ModuleDocument[] {
  return [
    {
      key: 'curettage_evolution',
      title: 'Evolucao do dia',
      content: buildCurettageEvolutionText(patient.answers),
    },
    {
      key: 'curettage_hospital_prescription',
      title: 'Prescricao hospitalar',
      content: buildCurettageHospitalPrescription(patient.answers),
    },
    {
      key: 'curettage_pending',
      title: 'Pendencias',
      content: buildPendingBlock(patient.answers),
    },
    {
      key: 'curettage_discharge',
      title: 'Alta',
      content: buildDischargeBlock(patient.answers),
    },
    {
      key: 'curettage_home_prescription',
      title: 'Prescricao para casa',
      content: buildHomePrescription(patient.answers),
    },
    {
      key: 'curettage_certificate',
      title: 'Atestado',
      content: buildCertificate(patient, patient.answers),
    },
  ]
}
