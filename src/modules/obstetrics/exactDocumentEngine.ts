import { getAdditionalInfoQuestionGroups } from '@/modules/obstetrics/additionalQuestions'
import { exactTemplates } from '@/modules/obstetrics/exactTemplates'
import {
  getPhaseById,
  getSelectedOption,
  getSelectedOptions,
} from '@/modules/obstetrics/scenarios'
import type {
  AdditionalInfoSection,
  AnswerMap,
  ClinicalQuestion,
  ExactGeneratedSection,
  ExactTemplateSet,
  OptionItem,
  ScenarioId,
} from '@/types/clinical'

export type BuildExactDocsInput = {
  scenarioId: ScenarioId
  phaseId: string
  isDischarge: boolean
  admissionReportText?: string
  answers: AnswerMap
}

type AnswerSelection = {
  question: ClinicalQuestion
  selected: OptionItem
  answer: AnswerMap[string]
  value: string
  manualText?: string
  isNormal: boolean
  isDanger: boolean
  isManual: boolean
}

function normalize(value?: string) {
  return (value || '').trim()
}

function bold(value: string) {
  return `[[B]]${normalize(value)}[[/B]]`
}

function danger(value: string) {
  return `[[RB]]${normalize(value)}[[/RB]]`
}

function stripTokens(value: string) {
  return value
    .replace(/\[\[(RB|B)\]\]/g, '')
    .replace(/\[\[\/(RB|B)\]\]/g, '')
}

function ensurePeriod(value: string) {
  const cleaned = normalize(stripTokens(value))

  if (!cleaned) {
    return ''
  }

  return /[.!?]$/.test(cleaned) ? value : `${value}.`
}

function lowerFirst(value: string) {
  if (!value) return value
  return value.charAt(0).toLowerCase() + value.slice(1)
}

function parseTextBlock(value: string) {
  const lines = value.split('\n')
  const hdIndex = lines.findIndex((line) => line.trim().startsWith('HD:'))

  if (hdIndex === -1) {
    return {
      headerLine: lines[0] || '',
      bodyLines: lines.slice(1).filter((line) => line.trim()),
      hdLine: '',
      conductLines: [],
    }
  }

  return {
    headerLine: lines[0] || '',
    bodyLines: lines.slice(1, hdIndex).filter((line) => line.trim()),
    hdLine: lines[hdIndex] || '',
    conductLines: lines.slice(hdIndex + 1).filter((line) => line.trim()),
  }
}

function normalizeSearch(value?: string) {
  return stripTokens(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function formatBodyContent(bodyLines: string[]) {
  const cleanedLines = bodyLines.filter((line) => normalize(line))
  const examIndex = cleanedLines.findIndex((line) => normalizeSearch(line).includes('ao exame'))

  if (examIndex === -1) {
    return cleanedLines.join('\n')
  }

  const introLines = cleanedLines.slice(0, examIndex)
  const examLines = cleanedLines.slice(examIndex)

  return [...introLines, '', ...examLines].join('\n')
}

function formatEvolutionContent(
  headerLine: string,
  bodyLines: string[],
  hdLine: string,
  conductLines: string[],
) {
  const parts = [headerLine, '', formatBodyContent(bodyLines)]

  if (normalize(hdLine)) {
    parts.push('', hdLine)
  }

  if (conductLines.length) {
    parts.push('', ...conductLines)
  }

  return parts.join('\n')
}

function extractDischargeInstructions(template?: ExactTemplateSet) {
  const footer = normalize(template?.dischargeReportFooterExact)

  if (!footer) {
    return ''
  }

  const lines = footer
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const numberedLines = lines.filter((line) => line.startsWith('1.') || line.startsWith('2.'))

  if (numberedLines.length) {
    return numberedLines.join('\n')
  }

  return footer
}

function getScenarioTemplates(scenarioId: ScenarioId) {
  return exactTemplates?.[scenarioId] || {}
}

function hasDischargeAssets(template?: ExactTemplateSet) {
  return Boolean(
    template?.dischargeReportFooterExact ||
      template?.dischargePrescriptionExact ||
      template?.certificateExact,
  )
}

function getCurrentTemplate(scenarioId: ScenarioId, phaseId: string) {
  return getScenarioTemplates(scenarioId)?.[phaseId]
}

function getDischargeTemplate(scenarioId: ScenarioId, phaseId: string) {
  const currentTemplate = getCurrentTemplate(scenarioId, phaseId)

  if (hasDischargeAssets(currentTemplate)) {
    return currentTemplate
  }

  return Object.values(getScenarioTemplates(scenarioId)).find((template) => hasDischargeAssets(template))
}

function getQuestion(scenarioId: ScenarioId, phaseId: string, questionId: string) {
  return getPhaseById(scenarioId, phaseId)?.questions.find((question) => question.id === questionId)
}

function getAnswerSelection(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
  questionId: string,
): AnswerSelection | undefined {
  const question = getQuestion(scenarioId, phaseId, questionId)

  if (!question) {
    return undefined
  }

  const answer = answers[question.id]
  const selected = getSelectedOption(question, answer)

  if (!selected) {
    return undefined
  }

  return {
    question,
    selected,
    answer,
    value: selected.value,
    manualText: normalize(answer?.manualText),
    isNormal: selected.semantic === 'normal',
    isDanger: selected.semantic === 'red_flag',
    isManual: Boolean(selected.triggersManualInput),
  }
}

function formatMarkedText(selection: AnswerSelection | undefined, text: string) {
  if (!selection) {
    return ensurePeriod(text)
  }

  if (selection.isManual) {
    return ensurePeriod(bold(selection.manualText || text))
  }

  if (selection.isDanger) {
    return ensurePeriod(danger(text))
  }

  if (!selection.isNormal) {
    return ensurePeriod(bold(text))
  }

  return ensurePeriod(text)
}

function formatMarkedInline(selection: AnswerSelection | undefined, text: string) {
  const plain = lowerFirst(stripTokens(ensurePeriod(text)).replace(/[.!?]$/, ''))

  if (!selection) {
    return plain
  }

  if (selection.isManual) {
    return bold(lowerFirst(selection.manualText || plain))
  }

  if (selection.isDanger) {
    return danger(plain)
  }

  if (!selection.isNormal) {
    return bold(plain)
  }

  return plain
}

function hasPhaseAbnormalFindings(scenarioId: ScenarioId, phaseId: string, answers: AnswerMap) {
  const phase = getPhaseById(scenarioId, phaseId)

  if (!phase) {
    return false
  }

  return phase.questions.some((question) => {
    const selected = getSelectedOption(question, answers[question.id])

    if (!selected) {
      return false
    }

    if (selected.triggersManualInput && normalize(answers[question.id]?.manualText)) {
      return true
    }

    return selected.semantic !== 'normal'
  })
}

function buildIntroLine(
  scenarioId: ScenarioId,
  phaseId: string,
  fallback: string,
  answers: AnswerMap,
) {
  if (!hasPhaseAbnormalFindings(scenarioId, phaseId, answers)) {
    return fallback
  }

  return fallback.replace(
    /sem complicações\./i,
    `${bold('com alterações clínicas em acompanhamento')}.`,
  )
}

function buildStatusLine(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
  fallback: string,
) {
  const estado = getAnswerSelection(scenarioId, phaseId, answers, 'estado_geral')
  const temperatura = getAnswerSelection(scenarioId, phaseId, answers, 'temperatura')

  if ((!estado || estado.isNormal) && (!temperatura || temperatura.isNormal)) {
    return fallback
  }

  const estadoText = (() => {
    if (!estado) return 'Bom estado geral'
    if (estado.isManual) return bold(estado.manualText || 'Estado geral descrito manualmente')
    if (estado.value === 'regular') return bold('Estado geral regular')
    if (estado.value === 'ruim') return danger('Mau estado geral')
    return 'Bom estado geral'
  })()

  const temperaturaFragment = (() => {
    if (!temperatura || temperatura.isNormal) return ''
    if (temperatura.isManual) return `, ${bold(temperatura.manualText || 'temperatura alterada')}`
    if (temperatura.value === 'febricula') return `, ${bold('com febrícula')}`
    if (temperatura.value === 'febre') return `, ${danger('febril')}`
    return `, ${formatMarkedInline(temperatura, temperatura.selected.label)}`
  })()

  return `${estadoText}, lúcida, orientada, corada, hidratada${temperaturaFragment}, ventilando confortavelmente em ar ambiente.`
}

function buildPainLine(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
  fallback: string,
) {
  const dor = getAnswerSelection(scenarioId, phaseId, answers, 'dor')

  if (!dor || dor.value === 'ausente') {
    return fallback
  }

  if (dor.isManual) {
    return `Evolui clinicamente estável em leito de enfermaria, ${formatMarkedInline(
      dor,
      dor.manualText || 'com dor descrita manualmente',
    )}.`
  }

  const painTextMap: Record<string, string> = {
    leve_controlada: 'referindo dor leve controlada',
    moderada_controlada: 'referindo dor moderada controlada',
    intensa: 'referindo dor intensa sem controle adequado',
  }

  return `Evolui clinicamente estável em leito de enfermaria, ${formatMarkedInline(
    dor,
    painTextMap[dor.value] || `referindo ${lowerFirst(dor.selected.label)}`,
  )}.`
}

function buildDiureseLine(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
  fallback: string,
) {
  const diurese = getAnswerSelection(scenarioId, phaseId, answers, 'diurese')

  if (!diurese) {
    return fallback
  }

  const textMap: Record<string, string> = {
    presente_sem_alteracoes: 'Diurese presente sem alterações',
    diminuida: 'Diurese diminuída',
    ausente: 'Diurese ausente',
  }

  return formatMarkedText(diurese, textMap[diurese.value] || diurese.selected.label)
}

function buildFlatosLine(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
  fallback: string,
) {
  const flatos = getAnswerSelection(scenarioId, phaseId, answers, 'flatos')

  if (!flatos) {
    return fallback
  }

  const textMap: Record<string, string> = {
    presentes: 'Dejeções ausentes, referindo flatos',
    ausentes: 'Dejeções ausentes, sem eliminação de flatos',
  }

  return formatMarkedText(flatos, textMap[flatos.value] || flatos.selected.label)
}

function buildApetiteLine(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
  fallback: string,
) {
  const apetite = getAnswerSelection(scenarioId, phaseId, answers, 'apetite')

  if (!apetite || apetite.isNormal) {
    return fallback
  }

  if (apetite.isManual) {
    return `Sono preservado. ${formatMarkedText(apetite, apetite.manualText || 'Apetite descrito manualmente')}`
  }

  const textMap: Record<string, string> = {
    reduzido: 'Apetite reduzido',
    recusa_alimentar: 'Recusa alimentar',
  }

  return `Sono preservado. ${formatMarkedText(apetite, textMap[apetite.value] || apetite.selected.label)}`
}

function buildMamasLine(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
  fallback: string,
) {
  const mamas = getAnswerSelection(scenarioId, phaseId, answers, 'mamas')

  if (!mamas || mamas.isNormal) {
    return fallback
  }

  const textMap: Record<string, string> = {
    fissura_mamilar: 'Fissura mamilar',
    mastalgia_importante: 'Dor mamária importante',
  }

  return `${fallback} ${formatMarkedText(mamas, textMap[mamas.value] || mamas.selected.label)}`
}

function buildCesareanAbdLine(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
) {
  const ferida = getAnswerSelection(scenarioId, phaseId, answers, 'ferida_operatoria')
  const utero = getAnswerSelection(scenarioId, phaseId, answers, 'utero')

  const feridaMap: Record<string, string> = {
    limpa_seca: 'Ferida operatória limpa e seca',
    hiperemiada: 'Ferida operatória hiperemiada',
    com_secrecao: 'Ferida operatória com secreção',
    deiscente: 'Ferida operatória com deiscência',
  }

  const uteroMap: Record<string, string> = {
    tonico: 'Útero tônico',
    hipotonico: 'Útero hipotônico',
  }

  const feridaText = formatMarkedText(
    ferida,
    ferida ? feridaMap[ferida.value] || ferida.selected.label : 'Ferida operatória limpa e seca',
  )
  const uteroText = formatMarkedText(
    utero,
    utero ? uteroMap[utero.value] || utero.selected.label : 'Útero tônico',
  )

  return `ABD: Abdome flácido, timpânico, pouco doloroso a palpação, sem sinais de IP. ${feridaText} ${uteroText}`
}

function buildPartoAbdLine(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
  fallback: string,
) {
  const abdome = getAnswerSelection(scenarioId, phaseId, answers, 'abdome_puerperio')
  const utero = getAnswerSelection(scenarioId, phaseId, answers, 'utero_1dpo_psnv')

  if ((!abdome || abdome.isNormal) && (!utero || utero.isNormal)) {
    return fallback
  }

  const abdomeMap: Record<string, string> = {
    flacido_pouco_doloroso: 'Abdome flácido, timpânico, pouco doloroso a palpação, sem sinais de IP',
    doloroso: 'Abdome doloroso a palpação, sem sinais de IP',
    sinais_ip: 'Abdome com sinais de irritação peritoneal',
  }

  const uteroMap: Record<string, string> = {
    tonico: 'Útero tônico',
    hipotonico: 'Útero hipotônico',
  }

  const abdomeText = formatMarkedText(
    abdome,
    abdome ? abdomeMap[abdome.value] || abdome.selected.label : abdomeMap.flacido_pouco_doloroso,
  ).replace(/\.$/, '')
  const uteroText = formatMarkedText(
    utero,
    utero ? uteroMap[utero.value] || utero.selected.label : 'Útero tônico',
  )

  return `ABD: ${abdomeText}. ${uteroText}`
}

function buildCurettageAbdLine(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
  fallback: string,
) {
  const abdome = getAnswerSelection(scenarioId, phaseId, answers, 'abdome_curetagem')

  if (!abdome) {
    return fallback
  }

  const abdomeMap: Record<string, string> = {
    flacido_pouco_doloroso: 'Abdome flácido, timpânico, pouco doloroso a palpação sem sinais de IP',
    doloroso: 'Abdome doloroso a palpação',
    sinais_ip: 'Abdome com sinais de irritação peritoneal',
  }

  return formatMarkedText(abdome, abdomeMap[abdome.value] || abdome.selected.label)
}

function buildAguLine(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
  questionId: string,
  fallback: string,
  prefix: string,
) {
  const sangramento = getAnswerSelection(scenarioId, phaseId, answers, questionId)

  if (!sangramento) {
    return fallback
  }

  const textMap: Record<string, string> = {
    fisiologico: 'Lóquios fisiológicos',
    discreto: 'Sangramento discreto',
    moderado: 'Sangramento moderado',
    intenso: 'Sangramento intenso',
    odor_fetido: 'Sangramento com odor fétido',
  }

  return `${prefix}${formatMarkedText(
    sangramento,
    textMap[sangramento.value] || sangramento.selected.label,
  )}`
}

function buildAdditionalCoreLines(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
) {
  const lines: string[] = []
  const deambulacao = getAnswerSelection(scenarioId, phaseId, answers, 'deambulacao')

  if (deambulacao && !deambulacao.isNormal) {
    const map: Record<string, string> = {
      com_dificuldade: 'Deambulando com dificuldade',
      nao_deambula: 'Não deambula',
    }

    lines.push(formatMarkedText(deambulacao, map[deambulacao.value] || deambulacao.selected.label))
  }

  return lines
}

function buildPartoImediatoBodyLines(
  bodyLines: string[],
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
) {
  let line = bodyLines[0] || ''
  const canalParto = getAnswerSelection(scenarioId, phaseId, answers, 'canal_parto')
  const hemostasia = getAnswerSelection(scenarioId, phaseId, answers, 'hemostasia')
  const utero = getAnswerSelection(scenarioId, phaseId, answers, 'utero_pos_imediato')
  const sangramento = getAnswerSelection(scenarioId, phaseId, answers, 'sangramento')

  if (canalParto) {
    const canalMap: Record<string, string> = {
      sem_laceracao_relevante: 'Realizada revisão do canal de parto sem alterações relevantes.',
      laceracao_grau_ii_suturada: 'Realizada revisão do canal de parto, com laceração grau II, realizado sutura.',
      laceracao_importante: stripTokens(
        formatMarkedText(canalParto, 'Realizada revisão do canal de parto com laceração importante'),
      ),
    }

    line = line.replace(
      /Realizada revisão do canal de parto, com laceração grau II, realizado sutura\./,
      canalMap[canalParto.value] || canalParto.selected.label,
    )
  }

  if (hemostasia) {
    const hemostasiaText =
      hemostasia.value === 'controlada'
        ? 'Hemostasia controlada.'
        : stripTokens(formatMarkedText(hemostasia, 'Hemostasia não controlada'))

    line = line.replace(/Hemostasia controlada\./, hemostasiaText)
  }

  if (utero) {
    const uteroText =
      utero.value === 'tonico'
        ? 'Útero tônico;'
        : `${stripTokens(formatMarkedText(utero, 'Útero atônico')).replace(/\.$/, '')};`

    line = line.replace(/Útero tônico;/, uteroText)
  }

  if (sangramento) {
    const sangramentoText =
      sangramento.value === 'fisiologico'
        ? 'loquiação fisiológica.'
        : lowerFirst(stripTokens(formatMarkedText(sangramento, sangramento.selected.label)))

    line = line.replace(/loquiação fisiológica\./, sangramentoText)
  }

  const extraLines = [
    getAnswerSelection(scenarioId, phaseId, answers, 'estado_geral'),
    getAnswerSelection(scenarioId, phaseId, answers, 'temperatura'),
    getAnswerSelection(scenarioId, phaseId, answers, 'dor'),
    getAnswerSelection(scenarioId, phaseId, answers, 'deambulacao'),
    getAnswerSelection(scenarioId, phaseId, answers, 'mamas'),
  ]
    .filter((item) => item && !item.isNormal)
    .map((item) => {
      if (!item) return ''
      return formatMarkedText(item, item.manualText || item.selected.label)
    })

  return [line, ...extraLines]
}

function buildDynamicEvolutionParts(input: BuildExactDocsInput) {
  const currentTemplate = getCurrentTemplate(input.scenarioId, input.phaseId)
  const dischargeTemplate = getDischargeTemplate(input.scenarioId, input.phaseId)

  if (!currentTemplate) {
    return undefined
  }

  const { headerLine, bodyLines, hdLine } = parseTextBlock(currentTemplate.evolutionExact)
  const currentConduct = parseTextBlock(currentTemplate.conductExact).conductLines
  const dischargeConduct = dischargeTemplate
    ? parseTextBlock(dischargeTemplate.conductExact).conductLines
    : currentConduct

  let nextBodyLines = [...bodyLines]

  if (input.scenarioId === 'cesariana') {
    nextBodyLines[0] = buildIntroLine(input.scenarioId, input.phaseId, bodyLines[0], input.answers)
    nextBodyLines[1] = buildPainLine(input.scenarioId, input.phaseId, input.answers, bodyLines[1])
    nextBodyLines[2] = buildDiureseLine(input.scenarioId, input.phaseId, input.answers, bodyLines[2])
    nextBodyLines[3] = buildFlatosLine(input.scenarioId, input.phaseId, input.answers, bodyLines[3])
    nextBodyLines[4] = buildApetiteLine(input.scenarioId, input.phaseId, input.answers, bodyLines[4])
    nextBodyLines[6] = buildStatusLine(input.scenarioId, input.phaseId, input.answers, bodyLines[6])
    nextBodyLines[7] = buildMamasLine(input.scenarioId, input.phaseId, input.answers, bodyLines[7])
    nextBodyLines[10] = buildCesareanAbdLine(input.scenarioId, input.phaseId, input.answers)
    nextBodyLines[11] = buildAguLine(
      input.scenarioId,
      input.phaseId,
      input.answers,
      'sangramento',
      bodyLines[11],
      'AGU: ',
    )
    nextBodyLines = [
      ...nextBodyLines.slice(0, 13),
      ...buildAdditionalCoreLines(input.scenarioId, input.phaseId, input.answers),
    ]
  }

  if (input.scenarioId === 'parto_normal' && input.phaseId === '1dpo') {
    nextBodyLines[0] = buildIntroLine(input.scenarioId, input.phaseId, bodyLines[0], input.answers)
    nextBodyLines[1] = buildPainLine(input.scenarioId, input.phaseId, input.answers, bodyLines[1])
    nextBodyLines[2] = buildDiureseLine(input.scenarioId, input.phaseId, input.answers, bodyLines[2])
    nextBodyLines[3] = buildFlatosLine(input.scenarioId, input.phaseId, input.answers, bodyLines[3])
    nextBodyLines[4] = buildApetiteLine(input.scenarioId, input.phaseId, input.answers, bodyLines[4])
    nextBodyLines[6] = buildStatusLine(input.scenarioId, input.phaseId, input.answers, bodyLines[6])
    nextBodyLines[7] = buildMamasLine(input.scenarioId, input.phaseId, input.answers, bodyLines[7])
    nextBodyLines[10] = buildPartoAbdLine(input.scenarioId, input.phaseId, input.answers, bodyLines[10])
    nextBodyLines[11] = buildAguLine(
      input.scenarioId,
      input.phaseId,
      input.answers,
      'sangramento',
      bodyLines[11],
      'AGU: ',
    )
    nextBodyLines = [
      ...nextBodyLines.slice(0, 13),
      ...buildAdditionalCoreLines(input.scenarioId, input.phaseId, input.answers),
    ]
  }

  if (input.scenarioId === 'parto_normal' && input.phaseId === 'pos_imediato') {
    nextBodyLines = buildPartoImediatoBodyLines(
      bodyLines,
      input.scenarioId,
      input.phaseId,
      input.answers,
    )
  }

  if (input.scenarioId === 'curetagem') {
    nextBodyLines[0] = buildIntroLine(input.scenarioId, input.phaseId, bodyLines[0], input.answers)
    nextBodyLines[1] = buildPainLine(input.scenarioId, input.phaseId, input.answers, bodyLines[1])
    nextBodyLines[2] = buildDiureseLine(input.scenarioId, input.phaseId, input.answers, bodyLines[2])
    nextBodyLines[3] = buildFlatosLine(input.scenarioId, input.phaseId, input.answers, bodyLines[3])
    nextBodyLines[4] = buildApetiteLine(input.scenarioId, input.phaseId, input.answers, bodyLines[4])
    nextBodyLines[6] = buildStatusLine(input.scenarioId, input.phaseId, input.answers, bodyLines[6])
    nextBodyLines[10] = buildCurettageAbdLine(
      input.scenarioId,
      input.phaseId,
      input.answers,
      bodyLines[10],
    )
    nextBodyLines[11] = buildAguLine(
      input.scenarioId,
      input.phaseId,
      input.answers,
      'sangramento_curetagem',
      bodyLines[11],
      'AGU: ',
    )
    nextBodyLines = [
      ...nextBodyLines.slice(0, 13),
      ...buildAdditionalCoreLines(input.scenarioId, input.phaseId, input.answers),
    ]
  }

  const fallbackConductMap: Partial<Record<ScenarioId, Partial<Record<string, string[]>>>> = {
    cesariana: {
      '2dpo': parseTextBlock(exactTemplates.cesariana['1dpo'].conductExact).conductLines,
    },
    parto_normal: {
      '1dpo': parseTextBlock(exactTemplates.parto_normal.pos_imediato.conductExact).conductLines,
    },
    curetagem: {
      '1dpo': ['CD: Segue sob observação da equipe.'],
    },
  }

  const conductLines =
    input.isDischarge
      ? dischargeConduct
      : !fallbackConductMap[input.scenarioId]?.[input.phaseId]
        ? currentConduct
      : fallbackConductMap[input.scenarioId]?.[input.phaseId] || currentConduct

  return {
    headerLine,
    bodyLines: nextBodyLines.filter((line) => normalize(line)),
    hdLine,
    conductLines,
    currentTemplate,
    dischargeTemplate,
  }
}

function selectedOptionsToMarkedText(question: ClinicalQuestion, answer: AnswerMap[string]) {
  const selectedOptions = getSelectedOptions(question, answer)
  const parts = selectedOptions.map((option) => {
    if (option.triggersManualInput) {
      const manualText = normalize(answer?.manualText) || option.label
      return danger(manualText)
    }

    if (option.semantic === 'normal') {
      return option.label
    }

    return danger(option.label)
  })

  if (!parts.length && normalize(answer?.manualText)) {
    return danger(answer?.manualText || '')
  }

  return parts.join(', ')
}

export function buildAdditionalInfoSections(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
): AdditionalInfoSection[] {
  return getAdditionalInfoQuestionGroups(scenarioId, phaseId, answers)
    .map((group) => {
      const lines = group.questions
        .map((question) => {
          const answer = answers[question.id]
          const selected = selectedOptionsToMarkedText(question, answer)

          if (!selected) {
            return ''
          }

          return `${question.label}: ${selected}`
        })
        .filter(Boolean)

      if (!lines.length) {
        return null
      }

      return {
        id: group.id,
        title: group.title,
        content: lines.join('\n\n'),
      } satisfies AdditionalInfoSection
    })
    .filter((section): section is AdditionalInfoSection => Boolean(section))
}

export function buildExactDocuments(input: BuildExactDocsInput): ExactGeneratedSection[] {
  const evolved = buildDynamicEvolutionParts(input)

  if (!evolved) {
    return []
  }

  const docs: ExactGeneratedSection[] = [
    {
      key: 'evolution',
      title: 'Evolucao',
      content: formatEvolutionContent(
        evolved.headerLine,
        evolved.bodyLines,
        evolved.hdLine,
        evolved.conductLines,
      ),
    },
  ]

  if (!input.isDischarge && evolved.currentTemplate.inpatientPrescriptionExact) {
    docs.push({
      key: 'inpatient_prescription',
      title: 'Prescricao hospitalar',
      content: evolved.currentTemplate.inpatientPrescriptionExact,
    })
  }

  if (input.isDischarge) {
    docs.push({
      key: 'discharge_evolution',
      title: 'Evolucao sem HD e conduta',
      content: formatBodyContent(evolved.bodyLines),
    })
  }

  if (input.isDischarge) {
    const instructions = extractDischargeInstructions(evolved.dischargeTemplate)

    if (instructions) {
      docs.push({
        key: 'discharge_instructions',
        title: 'Orientacoes',
        content: instructions,
      })
    }
  }

  if (input.isDischarge && evolved.dischargeTemplate?.dischargePrescriptionExact) {
    docs.push({
      key: 'discharge_prescription',
      title: 'Receita de alta',
      content: evolved.dischargeTemplate.dischargePrescriptionExact,
    })
  }

  if (input.isDischarge && evolved.dischargeTemplate?.certificateExact) {
    docs.push({
      key: 'certificate',
      title: 'Atestado',
      content: evolved.dischargeTemplate.certificateExact,
    })
  }

  return docs
}
