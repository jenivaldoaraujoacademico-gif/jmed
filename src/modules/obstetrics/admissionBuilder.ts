import type { AdmissionAnswerMap, ScenarioId } from '@/types/clinical'

type AdmissionInputType = 'single_select' | 'multi_select' | 'numeric_picker'

type VisibilityLeaf = {
  pergunta_id: string
  respostas: string[]
}

type VisibilityRule =
  | VisibilityLeaf
  | {
      or: VisibilityLeaf[]
    }
  | null

export type AdmissionQuestion = {
  id: string
  label: string
  type: AdmissionInputType
  options?: string[]
  min?: number
  max?: number
  defaultValue?: number
  showWhen?: VisibilityRule
}

type AdmissionScenarioDefinition = {
  common: AdmissionQuestion[]
  conditional: AdmissionQuestion[]
}

const omittedLabels = new Set([
  'nao informado',
  'nao descrito',
  'nao avaliado',
  'nao se aplica',
])

const admissionDefinitions: Record<ScenarioId, AdmissionScenarioDefinition> = {
  cesariana: {
    common: [
      { id: 'gesta', label: 'Gesta', type: 'numeric_picker', min: 1, max: 10, defaultValue: 1 },
      {
        id: 'partos_previos',
        label: 'Partos previos',
        type: 'numeric_picker',
        min: 0,
        max: 10,
        defaultValue: 0,
      },
      {
        id: 'abortos_previos',
        label: 'Abortos previos',
        type: 'numeric_picker',
        min: 0,
        max: 10,
        defaultValue: 0,
      },
      {
        id: 'idade_gestacional_semanas',
        label: 'Idade gestacional - semanas',
        type: 'numeric_picker',
        min: 4,
        max: 42,
        defaultValue: 39,
      },
      {
        id: 'idade_gestacional_dias',
        label: 'Idade gestacional - dias',
        type: 'numeric_picker',
        min: 0,
        max: 6,
        defaultValue: 0,
      },
      {
        id: 'pre_natal',
        label: 'Pre-natal',
        type: 'single_select',
        options: [
          'Adequado e com cartao',
          'Adequado sem cartao em maos',
          'Incompleto',
          'Sem pre-natal',
          'Nao informado',
        ],
      },
      {
        id: 'intercorrencias_gestacao',
        label: 'Intercorrencias da gestacao',
        type: 'multi_select',
        options: [
          'Nenhuma relevante',
          'HAS / sindrome hipertensiva',
          'Diabetes gestacional',
          'Sifilis',
          'HIV',
          'Restricao de crescimento fetal',
          'Oligodramnia / polidramnia',
          'ITU / infeccao',
          'Outra',
          'Nao informado',
        ],
      },
    ],
    conditional: [
      {
        id: 'motivo_admissao_cesarea',
        label: 'Motivo principal da admissao',
        type: 'single_select',
        options: [
          'Cesarea eletiva programada',
          'Trabalho de parto',
          'Rotura de membranas',
          'Sangramento vaginal',
          'Alteracao pressorica / intercorrencia materna',
          'Alteracao de vitalidade fetal',
          'Outro',
        ],
      },
      {
        id: 'trabalho_parto_cesarea',
        label: 'Situacao obstetrica na admissao',
        type: 'single_select',
        options: [
          'Sem trabalho de parto',
          'Trabalho de parto fase latente',
          'Trabalho de parto fase ativa',
          'Periodo expulsivo',
          'Nao descrito',
        ],
        showWhen: {
          pergunta_id: 'motivo_admissao_cesarea',
          respostas: [
            'Trabalho de parto',
            'Rotura de membranas',
            'Sangramento vaginal',
            'Alteracao de vitalidade fetal',
            'Outro',
          ],
        },
      },
      {
        id: 'membranas_cesarea',
        label: 'Membranas',
        type: 'single_select',
        options: [
          'Integras',
          'Rotas ha menos de 12h',
          'Rotas entre 12 e 18h',
          'Rotas ha mais de 18h',
          'Nao informado',
        ],
      },
      {
        id: 'liquido_amniotico_cesarea',
        label: 'Liquido amniotico',
        type: 'single_select',
        options: ['Claro', 'Meconial', 'Hematico', 'Nao avaliado'],
        showWhen: {
          pergunta_id: 'membranas_cesarea',
          respostas: [
            'Rotas ha menos de 12h',
            'Rotas entre 12 e 18h',
            'Rotas ha mais de 18h',
            'Nao informado',
          ],
        },
      },
      {
        id: 'sangramento_admissao_cesarea',
        label: 'Sangramento vaginal na admissao',
        type: 'single_select',
        options: ['Ausente', 'Escasso', 'Moderado', 'Importante', 'Nao informado'],
      },
      {
        id: 'bcf_admissao_cesarea',
        label: 'BCF na admissao',
        type: 'single_select',
        options: [
          'Presente sem alteracao descrita',
          'Presente com alteracao',
          'Nao avaliado',
          'Nao se aplica',
        ],
      },
      {
        id: 'tipo_cesarea',
        label: 'Tipo de cesarea',
        type: 'single_select',
        options: ['Eletiva', 'Intraparto', 'Urgencia'],
      },
      {
        id: 'indicacao_cesarea',
        label: 'Indicacao principal da cesarea',
        type: 'single_select',
        options: [
          'Cesarea anterior / iteratividade',
          'Falha de progressao / distocia',
          'Sofrimento fetal / alteracao de vitalidade fetal',
          'Apresentacao anomala',
          'Sindromes hipertensivas / causa materna',
          'Desproporcao cefalo-pelvica',
          'Rotura de membranas / inducao frustrada',
          'Sangramento / suspeita de DPP ou placenta previa',
          'Outra',
          'Nao descrita',
        ],
      },
      {
        id: 'rn_cesarea',
        label: 'Condicao do recem-nascido',
        type: 'single_select',
        options: [
          'RN vivo em boas condicoes',
          'RN vivo em observacao / UTI neonatal',
          'Obito fetal',
          'Nao informado',
        ],
      },
    ],
  },
  parto_normal: {
    common: [
      { id: 'gesta', label: 'Gesta', type: 'numeric_picker', min: 1, max: 10, defaultValue: 1 },
      {
        id: 'partos_previos',
        label: 'Partos previos',
        type: 'numeric_picker',
        min: 0,
        max: 10,
        defaultValue: 0,
      },
      {
        id: 'abortos_previos',
        label: 'Abortos previos',
        type: 'numeric_picker',
        min: 0,
        max: 10,
        defaultValue: 0,
      },
      {
        id: 'idade_gestacional_semanas',
        label: 'Idade gestacional - semanas',
        type: 'numeric_picker',
        min: 4,
        max: 42,
        defaultValue: 39,
      },
      {
        id: 'idade_gestacional_dias',
        label: 'Idade gestacional - dias',
        type: 'numeric_picker',
        min: 0,
        max: 6,
        defaultValue: 0,
      },
      {
        id: 'pre_natal',
        label: 'Pre-natal',
        type: 'single_select',
        options: [
          'Adequado e com cartao',
          'Adequado sem cartao em maos',
          'Incompleto',
          'Sem pre-natal',
          'Nao informado',
        ],
      },
      {
        id: 'intercorrencias_gestacao',
        label: 'Intercorrencias da gestacao',
        type: 'multi_select',
        options: [
          'Nenhuma relevante',
          'HAS / sindrome hipertensiva',
          'Diabetes gestacional',
          'Sifilis',
          'HIV',
          'Restricao de crescimento fetal',
          'Oligodramnia / polidramnia',
          'ITU / infeccao',
          'Outra',
          'Nao informado',
        ],
      },
    ],
    conditional: [
      {
        id: 'motivo_admissao_parto_normal',
        label: 'Motivo principal da admissao',
        type: 'single_select',
        options: [
          'Trabalho de parto',
          'Rotura de membranas',
          'Inducao programada',
          'Sangramento vaginal',
          'Alteracao de vitalidade fetal',
          'Outro',
        ],
      },
      {
        id: 'trabalho_parto_parto_normal',
        label: 'Situacao obstetrica na admissao',
        type: 'single_select',
        options: ['Fase latente', 'Fase ativa', 'Periodo expulsivo', 'Nao descrito'],
      },
      {
        id: 'membranas_parto_normal',
        label: 'Membranas',
        type: 'single_select',
        options: [
          'Integras',
          'Rotas ha menos de 12h',
          'Rotas entre 12 e 18h',
          'Rotas ha mais de 18h',
          'Nao informado',
        ],
      },
      {
        id: 'liquido_amniotico_parto_normal',
        label: 'Liquido amniotico',
        type: 'single_select',
        options: ['Claro', 'Meconial', 'Hematico', 'Nao avaliado'],
        showWhen: {
          pergunta_id: 'membranas_parto_normal',
          respostas: [
            'Rotas ha menos de 12h',
            'Rotas entre 12 e 18h',
            'Rotas ha mais de 18h',
            'Nao informado',
          ],
        },
      },
      {
        id: 'sangramento_admissao_parto_normal',
        label: 'Sangramento vaginal na admissao',
        type: 'single_select',
        options: ['Ausente', 'Escasso', 'Moderado', 'Importante', 'Nao informado'],
      },
      {
        id: 'bcf_admissao_parto_normal',
        label: 'BCF na admissao',
        type: 'single_select',
        options: ['Presente sem alteracao descrita', 'Presente com alteracao', 'Nao avaliado'],
      },
      {
        id: 'tipo_parto_vaginal',
        label: 'Tipo de parto vaginal',
        type: 'single_select',
        options: ['Espontaneo', 'Induzido', 'Instrumentalizado', 'Nao descrito'],
      },
      {
        id: 'perineo_parto_normal',
        label: 'Perineo ao parto',
        type: 'single_select',
        options: [
          'Integro',
          'Laceracao de 1 grau',
          'Laceracao de 2 grau',
          'Laceracao de 3 ou 4 grau',
          'Episiotomia',
          'Nao descrito',
        ],
      },
      {
        id: 'dequitacao_parto_normal',
        label: 'Dequitacao',
        type: 'single_select',
        options: [
          'Sem intercorrencias',
          'Com revisao uterina / suspeita de restos',
          'Com sangramento aumentado',
          'Nao descrita',
        ],
      },
      {
        id: 'rn_parto_normal',
        label: 'Condicao do recem-nascido',
        type: 'single_select',
        options: [
          'RN vivo em boas condicoes',
          'RN vivo em observacao / UTI neonatal',
          'Obito fetal',
          'Nao informado',
        ],
      },
    ],
  },
  curetagem: {
    common: [
      { id: 'gesta', label: 'Gesta', type: 'numeric_picker', min: 1, max: 10, defaultValue: 1 },
      {
        id: 'partos_previos',
        label: 'Partos previos',
        type: 'numeric_picker',
        min: 0,
        max: 10,
        defaultValue: 0,
      },
      {
        id: 'abortos_previos',
        label: 'Abortos previos',
        type: 'numeric_picker',
        min: 0,
        max: 10,
        defaultValue: 0,
      },
      {
        id: 'idade_gestacional_semanas',
        label: 'Idade gestacional - semanas',
        type: 'numeric_picker',
        min: 4,
        max: 42,
        defaultValue: 10,
      },
      {
        id: 'idade_gestacional_dias',
        label: 'Idade gestacional - dias',
        type: 'numeric_picker',
        min: 0,
        max: 6,
        defaultValue: 0,
      },
      {
        id: 'pre_natal',
        label: 'Pre-natal',
        type: 'single_select',
        options: [
          'Adequado e com cartao',
          'Adequado sem cartao em maos',
          'Incompleto',
          'Sem pre-natal',
          'Nao informado',
        ],
      },
      {
        id: 'intercorrencias_gestacao',
        label: 'Intercorrencias da gestacao',
        type: 'multi_select',
        options: [
          'Nenhuma relevante',
          'HAS / sindrome hipertensiva',
          'Diabetes gestacional',
          'Sifilis',
          'HIV',
          'Restricao de crescimento fetal',
          'Oligodramnia / polidramnia',
          'ITU / infeccao',
          'Outra',
          'Nao informado',
        ],
      },
    ],
    conditional: [
      {
        id: 'motivo_admissao_curetagem',
        label: 'Motivo principal da admissao',
        type: 'single_select',
        options: [
          'Sangramento vaginal',
          'Dor tipo colica',
          'Sangramento e dor',
          'Abortamento incompleto',
          'Abortamento retido / obito embrionario-fetal',
          'Suspeita de infeccao',
          'Outro',
        ],
      },
      {
        id: 'sangramento_curetagem',
        label: 'Sangramento na admissao',
        type: 'single_select',
        options: [
          'Ausente',
          'Escasso',
          'Moderado',
          'Importante',
          'Com sinais de repercussao',
          'Nao informado',
        ],
      },
      {
        id: 'dor_curetagem',
        label: 'Dor na admissao',
        type: 'single_select',
        options: ['Ausente', 'Leve', 'Moderada', 'Importante', 'Nao informado'],
      },
      {
        id: 'sinais_infeccao_curetagem',
        label: 'Sinais infecciosos',
        type: 'single_select',
        options: [
          'Ausentes',
          'Febre',
          'Calafrios / mal-estar',
          'Odor fetido',
          'Mais de um sinal',
          'Nao informado',
        ],
      },
      {
        id: 'instabilidade_curetagem',
        label: 'Repercussao clinica',
        type: 'single_select',
        options: [
          'Sem repercussao clinica importante',
          'Taquicardia',
          'Hipotensao',
          'Instabilidade hemodinamica',
          'Nao informado',
        ],
      },
      {
        id: 'eliminacao_material_curetagem',
        label: 'Eliminacao de material ovular',
        type: 'single_select',
        options: ['Nao', 'Sim parcial', 'Sim referida pela paciente', 'Nao informado'],
      },
      {
        id: 'indicacao_curetagem',
        label: 'Indicacao principal da curetagem',
        type: 'single_select',
        options: [
          'Abortamento incompleto',
          'Abortamento retido',
          'Obito embrionario / fetal',
          'Suspeita de restos ovulares',
          'Outra',
          'Nao descrita',
        ],
      },
      {
        id: 'rh_anti_d_curetagem',
        label: 'Rh / anti-D',
        type: 'single_select',
        options: [
          'Nao se aplica',
          'Avaliado e sem necessidade',
          'Necessitou anti-D',
          'Pendente / nao descrito',
        ],
      },
    ],
  },
}

function normalizeText(value?: string) {
  return (value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
}

function isManualLabel(value?: string) {
  const normalized = normalizeText(value)
  return normalized === 'outro' || normalized === 'outra'
}

function isOmittedValue(value?: string) {
  return omittedLabels.has(normalizeText(value))
}

function getSingleLabel(answers: AdmissionAnswerMap, questionId: string) {
  const optionId = answers[questionId]?.optionId
  const manualText = answers[questionId]?.manualText?.trim()

  if (isManualLabel(optionId) && manualText) {
    return manualText
  }

  return optionId
}

function getMultiLabels(answers: AdmissionAnswerMap, questionId: string) {
  const optionIds = answers[questionId]?.optionIds || []
  const manualText = answers[questionId]?.manualText?.trim()

  return optionIds.map((optionId) => {
    if (isManualLabel(optionId) && manualText) {
      return manualText
    }

    return optionId
  })
}

function getNumericValue(answers: AdmissionAnswerMap, questionId: string, fallback = 0) {
  return typeof answers[questionId]?.numericValue === 'number'
    ? answers[questionId]?.numericValue || 0
    : fallback
}

function matchesLeaf(answers: AdmissionAnswerMap, leaf: VisibilityLeaf) {
  const selected = [getSingleLabel(answers, leaf.pergunta_id), ...getMultiLabels(answers, leaf.pergunta_id)]
    .filter(Boolean)
    .map(normalizeText)

  if (!selected.length) {
    return false
  }

  return leaf.respostas.map(normalizeText).some((label) => selected.includes(label))
}

function isVisible(answers: AdmissionAnswerMap, rule?: VisibilityRule) {
  if (!rule) {
    return true
  }

  if ('or' in rule) {
    return rule.or.some((leaf) => matchesLeaf(answers, leaf))
  }

  return matchesLeaf(answers, rule)
}

function humanizeList(items: string[]) {
  if (!items.length) return ''
  if (items.length === 1) return items[0]
  if (items.length === 2) return `${items[0]} e ${items[1]}`
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`
}

function toLowerSentence(value?: string) {
  const text = value?.trim() || ''
  return text ? text.charAt(0).toLowerCase() + text.slice(1) : ''
}

function mapIntercorrencia(label: string) {
  const map: Record<string, string> = {
    'HAS / sindrome hipertensiva': 'HAS / sindrome hipertensiva',
    'Diabetes gestacional': 'diabetes gestacional',
    Sifilis: 'sifilis',
    HIV: 'HIV',
    'Restricao de crescimento fetal': 'restricao de crescimento fetal',
    'Oligodramnia / polidramnia': 'oligodramnia / polidramnia',
    'ITU / infeccao': 'ITU / infeccao',
    Outra: 'outra intercorrencia',
  }

  return map[label] || toLowerSentence(label)
}

function buildCommonPieces(answers: AdmissionAnswerMap) {
  const gesta = getNumericValue(answers, 'gesta', 1)
  const partos = getNumericValue(answers, 'partos_previos', 0)
  const abortos = getNumericValue(answers, 'abortos_previos', 0)
  const semanas = getNumericValue(answers, 'idade_gestacional_semanas', 39)
  const dias = getNumericValue(answers, 'idade_gestacional_dias', 0)
  const preNatal = getSingleLabel(answers, 'pre_natal')
  const intercorrencias = getMultiLabels(answers, 'intercorrencias_gestacao').filter(
    (item) =>
      !['Nenhuma relevante', 'Nao informado'].includes(item),
  )

  const base = `Paciente G${gesta}P${partos}A${abortos}, com ${semanas} semanas e ${dias} dias`

  let preNatalPiece = ''
  if (!isOmittedValue(preNatal)) {
    if (preNatal === 'Adequado e com cartao') {
      preNatalPiece = ', em acompanhamento pre-natal adequado'
    }
    if (preNatal === 'Adequado sem cartao em maos') {
      preNatalPiece = ', em acompanhamento pre-natal referido como adequado'
    }
    if (preNatal === 'Incompleto') {
      preNatalPiece = ', com pre-natal incompleto'
    }
    if (preNatal === 'Sem pre-natal') {
      preNatalPiece = ', sem acompanhamento pre-natal'
    }
  }

  const intercorrenciasPiece = intercorrencias.length
    ? `, gestacao com ${humanizeList(intercorrencias.map(mapIntercorrencia))}`
    : ''

  return {
    intro: `${base}`,
    preNatalPiece,
    intercorrenciasPiece,
  }
}

function buildCesareaAdmission(answers: AdmissionAnswerMap) {
  const common = buildCommonPieces(answers)
  const motivo = toLowerSentence(getSingleLabel(answers, 'motivo_admissao_cesarea')) || 'avaliacao obstetrica'
  const trabalho = getSingleLabel(answers, 'trabalho_parto_cesarea')
  const membranas = getSingleLabel(answers, 'membranas_cesarea')
  const liquido = getSingleLabel(answers, 'liquido_amniotico_cesarea')
  const sangramento = getSingleLabel(answers, 'sangramento_admissao_cesarea')
  const bcf = getSingleLabel(answers, 'bcf_admissao_cesarea')
  const tipo = toLowerSentence(getSingleLabel(answers, 'tipo_cesarea')) || 'nao descrita'
  const indicacao = toLowerSentence(getSingleLabel(answers, 'indicacao_cesarea')) || 'indicacao nao descrita'
  const rn = getSingleLabel(answers, 'rn_cesarea')

  const parts = [
    `${common.intro}, admitida por ${motivo}${common.preNatalPiece}${common.intercorrenciasPiece}.`,
  ]

  if (!isOmittedValue(trabalho)) {
    parts.push(`Encontrava-se em ${toLowerSentence(trabalho)} na admissao.`)
  }

  if (!isOmittedValue(membranas)) {
    let membranasText = `Membranas ${toLowerSentence(membranas)}`
    if (!isOmittedValue(liquido)) {
      membranasText += `, com liquido amniotico ${toLowerSentence(liquido)}`
    }
    parts.push(`${membranasText}.`)
  }

  if (sangramento && sangramento !== 'Ausente' && !isOmittedValue(sangramento)) {
    parts.push(`Sangramento vaginal ${toLowerSentence(sangramento)} na admissao.`)
  }

  if (!isOmittedValue(bcf)) {
    if (bcf === 'Presente sem alteracao descrita') {
      parts.push('BCF presente, sem alteracoes descritas.')
    }
    if (bcf === 'Presente com alteracao') {
      parts.push('BCF com alteracao na admissao.')
    }
  }

  parts.push(`Foi submetida a cesarea ${tipo} por ${indicacao}.`)

  if (!isOmittedValue(rn)) {
    parts.push(`${rn}.`)
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

function buildPartoNormalAdmission(answers: AdmissionAnswerMap) {
  const common = buildCommonPieces(answers)
  const motivo = toLowerSentence(getSingleLabel(answers, 'motivo_admissao_parto_normal')) || 'avaliacao obstetrica'
  const trabalho = getSingleLabel(answers, 'trabalho_parto_parto_normal')
  const membranas = getSingleLabel(answers, 'membranas_parto_normal')
  const liquido = getSingleLabel(answers, 'liquido_amniotico_parto_normal')
  const sangramento = getSingleLabel(answers, 'sangramento_admissao_parto_normal')
  const bcf = getSingleLabel(answers, 'bcf_admissao_parto_normal')
  const tipoParto = toLowerSentence(getSingleLabel(answers, 'tipo_parto_vaginal')) || 'nao descrito'
  const perineo = getSingleLabel(answers, 'perineo_parto_normal')
  const dequitacao = getSingleLabel(answers, 'dequitacao_parto_normal')
  const rn = getSingleLabel(answers, 'rn_parto_normal')

  const parts = [
    `${common.intro}, admitida por ${motivo}${common.preNatalPiece}${common.intercorrenciasPiece}.`,
  ]

  if (!isOmittedValue(trabalho)) {
    parts.push(`Encontrava-se em ${toLowerSentence(trabalho)} na admissao.`)
  }

  if (!isOmittedValue(membranas)) {
    let membranasText = `Membranas ${toLowerSentence(membranas)}`
    if (!isOmittedValue(liquido)) {
      membranasText += `, com liquido amniotico ${toLowerSentence(liquido)}`
    }
    parts.push(`${membranasText}.`)
  }

  if (sangramento && sangramento !== 'Ausente' && !isOmittedValue(sangramento)) {
    parts.push(`Sangramento vaginal ${toLowerSentence(sangramento)} na admissao.`)
  }

  if (!isOmittedValue(bcf)) {
    if (bcf === 'Presente sem alteracao descrita') {
      parts.push('BCF presente, sem alteracoes descritas.')
    }
    if (bcf === 'Presente com alteracao') {
      parts.push('BCF com alteracao na admissao.')
    }
  }

  let partoText = `Evoluiu para parto vaginal ${tipoParto}`
  if (!isOmittedValue(rn)) {
    partoText += `, com ${toLowerSentence(rn)}`
  }
  parts.push(`${partoText}.`)

  if (!isOmittedValue(dequitacao)) {
    parts.push(`Dequitacao ${toLowerSentence(dequitacao)}.`)
  }

  if (!isOmittedValue(perineo)) {
    if (perineo === 'Integro') {
      parts.push('Perineo integro.')
    } else {
      parts.push(`Perineo com ${toLowerSentence(perineo)}.`)
    }
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

function buildCuretagemAdmission(answers: AdmissionAnswerMap) {
  const common = buildCommonPieces(answers)
  const motivo = toLowerSentence(getSingleLabel(answers, 'motivo_admissao_curetagem')) || 'avaliacao ginecologica'
  const sangramento = getSingleLabel(answers, 'sangramento_curetagem')
  const dor = getSingleLabel(answers, 'dor_curetagem')
  const infeccao = getSingleLabel(answers, 'sinais_infeccao_curetagem')
  const repercussao = getSingleLabel(answers, 'instabilidade_curetagem')
  const eliminacao = getSingleLabel(answers, 'eliminacao_material_curetagem')
  const indicacao = toLowerSentence(getSingleLabel(answers, 'indicacao_curetagem')) || 'indicacao nao descrita'
  const antiD = getSingleLabel(answers, 'rh_anti_d_curetagem')

  const parts = [
    `${common.intro}, admitida por ${motivo}${common.preNatalPiece}${common.intercorrenciasPiece}.`,
  ]

  if (sangramento && sangramento !== 'Ausente' && !isOmittedValue(sangramento)) {
    parts.push(`Apresentava sangramento ${toLowerSentence(sangramento)} na admissao.`)
  }

  if (dor && dor !== 'Ausente' && !isOmittedValue(dor)) {
    parts.push(`Referia dor ${toLowerSentence(dor)} na admissao.`)
  }

  if (infeccao && infeccao !== 'Ausentes' && !isOmittedValue(infeccao)) {
    parts.push(`Apresentava ${toLowerSentence(infeccao)}.`)
  }

  if (
    repercussao &&
    repercussao !== 'Sem repercussao clinica importante' &&
    !isOmittedValue(repercussao)
  ) {
    parts.push(`Com ${toLowerSentence(repercussao)} na admissao.`)
  }

  if (eliminacao && eliminacao !== 'Nao' && !isOmittedValue(eliminacao)) {
    parts.push(`Referia ${toLowerSentence(eliminacao)} de material ovular.`)
  }

  let procedure = `Foi submetida a curetagem uterina por ${indicacao}`
  if (antiD === 'Necessitou anti-D') {
    procedure += ', com necessidade de anti-D'
  }
  parts.push(`${procedure}.`)

  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

export function buildAdmissionQuestionFlow(scenarioId: ScenarioId, answers: AdmissionAnswerMap) {
  const definition = admissionDefinitions[scenarioId]

  if (!definition) {
    return [] as AdmissionQuestion[]
  }

  return [...definition.common, ...definition.conditional].filter((question) =>
    isVisible(answers, question.showWhen),
  )
}

export function isAdmissionQuestionAnswered(
  question: AdmissionQuestion,
  answers: AdmissionAnswerMap,
) {
  const answer = answers[question.id]

  if (question.type === 'numeric_picker') {
    return typeof answer?.numericValue === 'number'
  }

  if (question.type === 'multi_select') {
    return Boolean(answer?.optionIds?.length)
  }

  return Boolean(answer?.optionId)
}

export function getAdmissionNumericValue(
  question: AdmissionQuestion,
  answers: AdmissionAnswerMap,
) {
  if (typeof answers[question.id]?.numericValue === 'number') {
    return answers[question.id]?.numericValue || question.defaultValue || 0
  }

  return question.defaultValue || question.min || 0
}

export function buildAdmissionText(scenarioId: ScenarioId, answers: AdmissionAnswerMap) {
  if (scenarioId === 'cesariana') {
    return buildCesareaAdmission(answers)
  }

  if (scenarioId === 'parto_normal') {
    return buildPartoNormalAdmission(answers)
  }

  if (scenarioId === 'curetagem') {
    return buildCuretagemAdmission(answers)
  }

  return ''
}
