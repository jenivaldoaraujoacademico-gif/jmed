import {
  getPhaseById,
  getSelectedOption,
  getSelectedOptions,
} from '@/modules/obstetrics/scenarios'
import type {
  AnswerMap,
  ClinicalQuestion,
  OptionItem,
  OptionSemantic,
  ScenarioId,
} from '@/types/clinical'

type FlowCategory = 'base' | 'paciente' | 'exame' | 'sistema'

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

type RawScenarioQuestion = {
  id: string
  titulo: string
  categoria: Exclude<FlowCategory, 'base'>
  tipo: 'single_select' | 'multi_select'
  opcoes: string[]
  mostrar_se: VisibilityRule
}

type ScenarioFlowDefinition = {
  usar_base_ids: string[]
  ocultar_base_ids: string[]
  renomear_base?: Record<string, string>
  perguntas_adicionais: RawScenarioQuestion[]
  itens_sistema: RawScenarioQuestion[]
}

export type FlowQuestion = ClinicalQuestion & {
  logicalId: string
  flowCategory: FlowCategory
  source: 'base' | 'additional'
}

type QuestionGroup = {
  id: string
  title: string
  questions: FlowQuestion[]
}

const normalLabels = new Set([
  'nao',
  'normal',
  'ok e documentados',
  'ok e documentado',
  'adequada',
  'adequado',
  'sim',
  'completas',
  'sem anemia relevante',
  'sem alteracoes',
  'sem alteracoes relevantes',
  'sem ardor ou queixa',
  'sem restos',
  'nao necessario',
  'nao se aplica',
  'ausente',
  'afebril',
  'diminuindo',
  'bem',
  'sem alteracoes relevantes',
  'sem edema/dor',
  'baixa',
  'flacido',
  'boa',
  'limpa e seca',
  'bem contraido',
  'bem contraido',
  'tonico',
  'bom',
])

const attentionPatterns = [
  /leve/i,
  /moderad/i,
  /parcial/i,
  /limitrofe/i,
  /incompleta/i,
  /incompleto/i,
  /suspeit/i,
  /pendente/i,
  /nao solicitado/i,
  /nao avaliado/i,
  /nao localizados/i,
  /nao localizado/i,
  /nao descritas/i,
  /nao descrito/i,
  /dificuldade/i,
  /ardor/i,
  /disuria/i,
  /regular/i,
  /dor/i,
  /ansiosa/i,
  /triste/i,
  /abalada/i,
  /pouco/i,
  /aumentada/i,
  /alteracao visual/i,
  /cefaleia/i,
]

const dangerPatterns = [
  /intens/i,
  /ruim/i,
  /febre/i,
  /febril/i,
  /muito elevado/i,
  /elevado/i,
  /red_flag/i,
  /purulenta/i,
  /purulento/i,
  /fetor/i,
  /fetido/i,
  /coagulos/i,
  /com secrecao/i,
  /secrecao/i,
  /deiscencia/i,
  /hematoma/i,
  /hipotonico/i,
  /hipotonico/i,
  /dispneia/i,
  /dor epigastrica/i,
  /hcd/i,
  /dor em panturrilha/i,
  /edema assimetrico/i,
  /taquicardia/i,
  /taquipneia/i,
  /spo2 baixa/i,
  /anemia relevante/i,
  /leucocitose preocupante/i,
  /nao prescrita/i,
  /nao ur/i,
  /nao deambula/i,
  /calor local/i,
  /assimetria/i,
  /mastite/i,
  /distendido/i,
  /defesa/i,
  /aumentando/i,
  /importante/i,
  /mais de um/i,
]

const categoryTitles: Record<Exclude<FlowCategory, 'base'>, string> = {
  paciente: 'Paciente',
  exame: 'Exame',
  sistema: 'Sistema',
}

const flowDefinitions: Record<ScenarioId, ScenarioFlowDefinition> = {
  cesariana: {
    usar_base_ids: [
      'estado_geral',
      'temperatura',
      'dor',
      'diurese',
      'flatos',
      'apetite',
      'deambulacao',
      'mamas',
      'ferida_operatoria',
      'utero',
      'sangramento_loquios',
    ],
    ocultar_base_ids: [],
    perguntas_adicionais: [
      {
        id: 'local_dor_cesarea',
        titulo: 'Local predominante da dor',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: [
          'Ferida operatoria',
          'Abdome',
          'Mamas',
          'Panturrilha / MMII',
          'Outro / descrever manualmente',
        ],
        mostrar_se: {
          pergunta_id: 'dor',
          respostas: [
            'Leve / controlada',
            'Moderada / controlada',
            'Intensa / nao controlada',
            'Outro / descrever manualmente',
          ],
        },
      },
      {
        id: 'tipo_secrecao_ferida_cesarea',
        titulo: 'Aspecto da secrecao da ferida',
        categoria: 'exame',
        tipo: 'single_select',
        opcoes: ['Serosa', 'Purulenta', 'Sanguinolenta', 'Outro / descrever manualmente'],
        mostrar_se: {
          pergunta_id: 'ferida_operatoria',
          respostas: ['Com secrecao', 'Outro / descrever manualmente'],
        },
      },
      {
        id: 'coagulos_cesarea',
        titulo: 'Ha coagulos nos loquios?',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: ['Nao', 'Sim', 'Outro / descrever manualmente'],
        mostrar_se: {
          pergunta_id: 'sangramento_loquios',
          respostas: ['Moderado', 'Intenso', 'Outro / descrever manualmente'],
        },
      },
      {
        id: 'sintomas_urinarios_cesarea',
        titulo: 'Sintomas urinarios',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: [
          'Sem ardor ou queixa',
          'Ardor / disuria',
          'Dificuldade para urinar',
          'Outro / descrever manualmente',
        ],
        mostrar_se: {
          pergunta_id: 'diurese',
          respostas: ['Presente sem alteracoes', 'Diminuida', 'Outro / descrever manualmente'],
        },
      },
      {
        id: 'sinais_alarme_hipertensivo_cesarea',
        titulo: 'Ha sinais de alarme hipertensivo?',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: [
          'Nao',
          'Cefaleia',
          'Alteracao visual',
          'Dor epigastrica / HCD',
          'Dispneia',
          'Mais de um',
          'Outro / descrever manualmente',
        ],
        mostrar_se: null,
      },
      {
        id: 'sinais_tvp_cesarea',
        titulo: 'Ha sinais sugestivos de TVP?',
        categoria: 'exame',
        tipo: 'single_select',
        opcoes: [
          'Nao',
          'Dor em panturrilha',
          'Edema assimetrico',
          'Dor + edema',
          'Outro / descrever manualmente',
        ],
        mostrar_se: {
          or: [
            {
              pergunta_id: 'deambulacao',
              respostas: [
                'Com dificuldade',
                'Nao deambula',
                'Outro / descrever manualmente',
              ],
            },
            {
              pergunta_id: 'local_dor_cesarea',
              respostas: ['Panturrilha / MMII', 'Outro / descrever manualmente'],
            },
          ],
        },
      },
    ],
    itens_sistema: [
      {
        id: 'controle_pressorico_cesarea',
        titulo: 'Controle pressorico no sistema',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: ['Normal', 'Limotrofe', 'Elevado', 'Muito elevado', 'Sem registros suficientes'],
        mostrar_se: null,
      },
      {
        id: 'hemograma_cesarea',
        titulo: 'Hemograma',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: [
          'Sem anemia relevante',
          'Anemia leve',
          'Anemia relevante',
          'Leucocitose compativel',
          'Leucocitose preocupante',
          'Pendente',
          'Nao solicitado',
        ],
        mostrar_se: {
          or: [
            {
              pergunta_id: 'estado_geral',
              respostas: [
                'Estado geral regular',
                'Mau estado geral',
                'Outro / descrever manualmente',
              ],
            },
            {
              pergunta_id: 'temperatura',
              respostas: ['Febricula', 'Febre', 'Outro / descrever manualmente'],
            },
            {
              pergunta_id: 'sangramento_loquios',
              respostas: ['Moderado', 'Intenso', 'Outro / descrever manualmente'],
            },
          ],
        },
      },
      {
        id: 'sorologias_cesarea',
        titulo: 'Sorologias / testes rapidos no sistema',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: [
          'Ok e documentados',
          'Sifilis pendente / alterada',
          'HIV pendente / alterado',
          'Mais de um alterado / pendente',
          'Nao localizados',
        ],
        mostrar_se: null,
      },
      {
        id: 'tromboprofilaxia_cesarea',
        titulo: 'Tromboprofilaxia / mobilizacao prescrita',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: ['Adequada', 'Incompleta', 'Nao prescrita', 'Nao se aplica', 'Nao avaliado'],
        mostrar_se: {
          pergunta_id: 'deambulacao',
          respostas: ['Com dificuldade', 'Nao deambula', 'Outro / descrever manualmente'],
        },
      },
    ],
  },
  parto_normal: {
    usar_base_ids: [
      'estado_geral',
      'temperatura',
      'dor',
      'diurese',
      'deambulacao',
      'mamas',
      'utero',
      'sangramento_loquios',
    ],
    ocultar_base_ids: ['flatos', 'apetite', 'ferida_operatoria'],
    perguntas_adicionais: [
      {
        id: 'local_dor_parto_normal',
        titulo: 'Local predominante da dor',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: ['Perineo', 'Utero / baixo ventre', 'Mamas', 'Outro / descrever manualmente'],
        mostrar_se: {
          pergunta_id: 'dor',
          respostas: [
            'Leve / controlada',
            'Moderada / controlada',
            'Intensa / nao controlada',
            'Outro / descrever manualmente',
          ],
        },
      },
      {
        id: 'perineo_parto_normal',
        titulo: 'Perineo',
        categoria: 'exame',
        tipo: 'single_select',
        opcoes: [
          'Sem alteracoes relevantes',
          'Edema leve',
          'Dor importante',
          'Hematoma',
          'Secrecao / deiscencia',
          'Outro / descrever manualmente',
        ],
        mostrar_se: null,
      },
      {
        id: 'tipo_secrecao_perineo_parto_normal',
        titulo: 'Aspecto da secrecao perineal',
        categoria: 'exame',
        tipo: 'single_select',
        opcoes: ['Serosa', 'Purulenta', 'Sanguinolenta', 'Outro / descrever manualmente'],
        mostrar_se: {
          pergunta_id: 'perineo_parto_normal',
          respostas: ['Secrecao / deiscencia', 'Outro / descrever manualmente'],
        },
      },
      {
        id: 'coagulos_parto_normal',
        titulo: 'Ha coagulos nos loquios?',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: ['Nao', 'Sim', 'Outro / descrever manualmente'],
        mostrar_se: {
          pergunta_id: 'sangramento_loquios',
          respostas: ['Moderado', 'Intenso', 'Outro / descrever manualmente'],
        },
      },
      {
        id: 'sintomas_urinarios_parto_normal',
        titulo: 'Sintomas urinarios',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: [
          'Sem ardor ou queixa',
          'Ardor / disuria',
          'Dificuldade para urinar',
          'Incontinencia',
          'Outro / descrever manualmente',
        ],
        mostrar_se: {
          pergunta_id: 'diurese',
          respostas: ['Presente sem alteracoes', 'Diminuida', 'Outro / descrever manualmente'],
        },
      },
      {
        id: 'sinais_alarme_hipertensivo_parto_normal',
        titulo: 'Ha sinais de alarme hipertensivo?',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: [
          'Nao',
          'Cefaleia',
          'Alteracao visual',
          'Dor epigastrica / HCD',
          'Dispneia',
          'Mais de um',
          'Outro / descrever manualmente',
        ],
        mostrar_se: null,
      },
    ],
    itens_sistema: [
      {
        id: 'laceracao_registro_parto_normal',
        titulo: 'Laceracao / episiotomia documentada',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: ['Sim', 'Nao', 'Nao se aplica', 'Parcial'],
        mostrar_se: null,
      },
      {
        id: 'placenta_membranas_parto_normal',
        titulo: 'Placenta e membranas revisadas',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: ['Completas', 'Duvida de retencao', 'Nao descritas'],
        mostrar_se: null,
      },
      {
        id: 'controle_pressorico_parto_normal',
        titulo: 'Controle pressorico no sistema',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: ['Normal', 'Limotrofe', 'Elevado', 'Muito elevado', 'Sem registros suficientes'],
        mostrar_se: null,
      },
      {
        id: 'hemograma_parto_normal',
        titulo: 'Hemograma',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: [
          'Sem anemia relevante',
          'Anemia leve',
          'Anemia relevante',
          'Leucocitose compativel',
          'Leucocitose preocupante',
          'Pendente',
          'Nao solicitado',
        ],
        mostrar_se: {
          or: [
            {
              pergunta_id: 'estado_geral',
              respostas: [
                'Estado geral regular',
                'Mau estado geral',
                'Outro / descrever manualmente',
              ],
            },
            {
              pergunta_id: 'temperatura',
              respostas: ['Febricula', 'Febre', 'Outro / descrever manualmente'],
            },
            {
              pergunta_id: 'sangramento_loquios',
              respostas: ['Moderado', 'Intenso', 'Outro / descrever manualmente'],
            },
          ],
        },
      },
      {
        id: 'sorologias_parto_normal',
        titulo: 'Sorologias / testes rapidos no sistema',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: [
          'Ok e documentados',
          'Sifilis pendente / alterada',
          'HIV pendente / alterado',
          'Mais de um alterado / pendente',
          'Nao localizados',
        ],
        mostrar_se: null,
      },
    ],
  },
  curetagem: {
    usar_base_ids: [
      'estado_geral',
      'temperatura',
      'dor',
      'diurese',
      'deambulacao',
      'sangramento_loquios',
    ],
    ocultar_base_ids: ['flatos', 'apetite', 'mamas', 'ferida_operatoria', 'utero'],
    renomear_base: {
      sangramento_loquios: 'Sangramento vaginal',
    },
    perguntas_adicionais: [
      {
        id: 'local_dor_curetagem',
        titulo: 'Local predominante da dor',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: ['Hipogastrio / pelvica', 'Abdome difuso', 'Outro / descrever manualmente'],
        mostrar_se: {
          pergunta_id: 'dor',
          respostas: [
            'Leve / controlada',
            'Moderada / controlada',
            'Intensa / nao controlada',
            'Outro / descrever manualmente',
          ],
        },
      },
      {
        id: 'tontura_curetagem',
        titulo: 'Ha tontura / fraqueza / pre-sincope?',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: ['Nao', 'Sim leve', 'Sim importante', 'Outro / descrever manualmente'],
        mostrar_se: null,
      },
      {
        id: 'evolucao_sangramento_curetagem',
        titulo: 'O sangramento esta',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: ['Diminuindo', 'Inalterado', 'Aumentando', 'Outro / descrever manualmente'],
        mostrar_se: {
          pergunta_id: 'sangramento_loquios',
          respostas: ['Discreto', 'Moderado', 'Intenso', 'Outro / descrever manualmente'],
        },
      },
      {
        id: 'odor_sangramento_curetagem',
        titulo: 'Ha odor fetido?',
        categoria: 'paciente',
        tipo: 'single_select',
        opcoes: ['Nao', 'Sim', 'Outro / descrever manualmente'],
        mostrar_se: {
          pergunta_id: 'sangramento_loquios',
          respostas: ['Discreto', 'Moderado', 'Intenso', 'Outro / descrever manualmente'],
        },
      },
      {
        id: 'sensibilidade_pelvica_curetagem',
        titulo: 'Sensibilidade uterina / pelvica ao exame',
        categoria: 'exame',
        tipo: 'single_select',
        opcoes: ['Ausente', 'Leve', 'Moderada', 'Importante', 'Outro / descrever manualmente'],
        mostrar_se: {
          or: [
            {
              pergunta_id: 'dor',
              respostas: [
                'Leve / controlada',
                'Moderada / controlada',
                'Intensa / nao controlada',
                'Outro / descrever manualmente',
              ],
            },
            {
              pergunta_id: 'temperatura',
              respostas: ['Febricula', 'Febre', 'Outro / descrever manualmente'],
            },
          ],
        },
      },
    ],
    itens_sistema: [
      {
        id: 'indicacao_curetagem_sistema',
        titulo: 'Indicacao da curetagem registrada e clara',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: ['Sim', 'Nao', 'Parcial'],
        mostrar_se: null,
      },
      {
        id: 'hemograma_curetagem',
        titulo: 'Hemograma',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: [
          'Sem anemia relevante',
          'Anemia leve',
          'Anemia relevante',
          'Leucocitose compativel',
          'Leucocitose preocupante',
          'Pendente',
          'Nao solicitado',
        ],
        mostrar_se: {
          or: [
            {
              pergunta_id: 'estado_geral',
              respostas: [
                'Estado geral regular',
                'Mau estado geral',
                'Outro / descrever manualmente',
              ],
            },
            {
              pergunta_id: 'temperatura',
              respostas: ['Febricula', 'Febre', 'Outro / descrever manualmente'],
            },
            {
              pergunta_id: 'sangramento_loquios',
              respostas: ['Moderado', 'Intenso', 'Outro / descrever manualmente'],
            },
            {
              pergunta_id: 'tontura_curetagem',
              respostas: ['Sim leve', 'Sim importante', 'Outro / descrever manualmente'],
            },
          ],
        },
      },
      {
        id: 'usg_controle_curetagem',
        titulo: 'USG de controle / suspeita de restos',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: ['Nao necessario', 'Sem restos', 'Suspeita de restos', 'Pendente', 'Nao solicitado'],
        mostrar_se: {
          or: [
            {
              pergunta_id: 'evolucao_sangramento_curetagem',
              respostas: ['Aumentando', 'Outro / descrever manualmente'],
            },
            {
              pergunta_id: 'sensibilidade_pelvica_curetagem',
              respostas: ['Moderada', 'Importante', 'Outro / descrever manualmente'],
            },
            {
              pergunta_id: 'temperatura',
              respostas: ['Febre', 'Outro / descrever manualmente'],
            },
          ],
        },
      },
      {
        id: 'rh_anti_d_curetagem',
        titulo: 'Tipagem / Rh e necessidade de anti-D',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: ['Nao se aplica', 'Avaliado e ok', 'Necessita anti-D', 'Pendente', 'Nao avaliado'],
        mostrar_se: null,
      },
      {
        id: 'sorologias_curetagem',
        titulo: 'Sorologias / testes rapidos no sistema',
        categoria: 'sistema',
        tipo: 'single_select',
        opcoes: [
          'Ok e documentados',
          'Sifilis pendente / alterada',
          'HIV pendente / alterado',
          'Mais de um alterado / pendente',
          'Nao localizados',
        ],
        mostrar_se: null,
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

function slugify(value: string) {
  return normalizeText(value).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

function getLogicalBaseId(actualId: string) {
  if (actualId === 'sangramento' || actualId === 'sangramento_curetagem') {
    return 'sangramento_loquios'
  }

  if (
    actualId === 'utero' ||
    actualId === 'utero_pos_imediato' ||
    actualId === 'utero_1dpo_psnv'
  ) {
    return 'utero'
  }

  return actualId
}

function resolveActualBaseQuestionId(
  scenarioId: ScenarioId,
  phaseId: string,
  logicalId: string,
) {
  if (logicalId === 'sangramento_loquios') {
    return scenarioId === 'curetagem' ? 'sangramento_curetagem' : 'sangramento'
  }

  if (logicalId === 'utero') {
    if (scenarioId === 'parto_normal' && phaseId === 'pos_imediato') {
      return 'utero_pos_imediato'
    }

    if (scenarioId === 'parto_normal' && phaseId === '1dpo') {
      return 'utero_1dpo_psnv'
    }
  }

  return logicalId
}

function inferSemantic(questionId: string, label: string): OptionSemantic {
  const normalized = normalizeText(label)

  if (normalized === 'outro / descrever manualmente') {
    return 'manual'
  }

  if (normalLabels.has(normalized)) {
    return 'normal'
  }

  if (questionId.includes('sorologias') && /ok e documentados/.test(normalized)) {
    return 'normal'
  }

  if (dangerPatterns.some((pattern) => pattern.test(normalized))) {
    return 'red_flag'
  }

  if (attentionPatterns.some((pattern) => pattern.test(normalized))) {
    return 'attention'
  }

  return 'normal'
}

function buildAdditionalOption(questionId: string, optionLabel: string): OptionItem {
  const semantic = inferSemantic(questionId, optionLabel)
  const isManual = semantic === 'manual'

  return {
    id: `${questionId}__${slugify(optionLabel)}`,
    label: optionLabel,
    value: optionLabel,
    semantic,
    triggersManualInput: isManual,
  }
}

function buildAdditionalQuestion(question: RawScenarioQuestion): FlowQuestion {
  return {
    id: question.id,
    logicalId: question.id,
    label: question.titulo,
    type: question.tipo === 'multi_select' ? 'multi_choice' : 'single_choice',
    required: false,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever manualmente',
    manualPlaceholder: 'Descreva manualmente',
    includeInEvolution: false,
    flowCategory: question.categoria,
    source: 'additional',
    options: question.opcoes.map((option) => buildAdditionalOption(question.id, option)),
  }
}

function getSelectedLabels(question: FlowQuestion, answers: AnswerMap) {
  const answer = answers[question.id]

  if (!answer) {
    return []
  }

  return getSelectedOptions(question, answer).map((option) => option.label)
}

function matchesVisibilityLeaf(
  leaf: VisibilityLeaf,
  visibleQuestions: FlowQuestion[],
  answers: AnswerMap,
) {
  const dependency = visibleQuestions.find(
    (question) => question.logicalId === leaf.pergunta_id || question.id === leaf.pergunta_id,
  )

  if (!dependency) {
    return false
  }

  const selectedLabels = getSelectedLabels(dependency, answers).map(normalizeText)

  if (!selectedLabels.length) {
    return false
  }

  return leaf.respostas.map(normalizeText).some((response) => selectedLabels.includes(response))
}

function isVisible(
  rule: VisibilityRule,
  visibleQuestions: FlowQuestion[],
  answers: AnswerMap,
) {
  if (!rule) {
    return true
  }

  if ('or' in rule) {
    return rule.or.some((leaf) => matchesVisibilityLeaf(leaf, visibleQuestions, answers))
  }

  return matchesVisibilityLeaf(rule, visibleQuestions, answers)
}

function cloneBaseQuestion(
  question: ClinicalQuestion,
  logicalId: string,
  overrideLabel?: string,
): FlowQuestion {
  return {
    ...question,
    label: overrideLabel || question.label,
    logicalId,
    flowCategory: 'base',
    source: 'base',
  }
}

export function buildScenarioQuestionFlow(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
) {
  const phase = getPhaseById(scenarioId, phaseId)
  const definition = flowDefinitions[scenarioId]

  if (!phase || !definition) {
    return [] as FlowQuestion[]
  }

  const flow: FlowQuestion[] = []
  const usedActualIds = new Set<string>()
  const usedLogicalIds = new Set<string>()
  const hiddenActualIds = new Set(
    definition.ocultar_base_ids
      .map((logicalId) => resolveActualBaseQuestionId(scenarioId, phaseId, logicalId))
      .filter(Boolean),
  )

  function pushBaseQuestion(question: ClinicalQuestion, logicalId: string) {
    if (usedActualIds.has(question.id) || usedLogicalIds.has(logicalId) || hiddenActualIds.has(question.id)) {
      return
    }

    flow.push(cloneBaseQuestion(question, logicalId, definition.renomear_base?.[logicalId]))
    usedActualIds.add(question.id)
    usedLogicalIds.add(logicalId)
  }

  for (const logicalId of definition.usar_base_ids) {
    const actualId = resolveActualBaseQuestionId(scenarioId, phaseId, logicalId)
    const question = phase.questions.find((item) => item.id === actualId)

    if (question) {
      pushBaseQuestion(question, logicalId)
    }
  }

  for (const question of phase.questions) {
    if (hiddenActualIds.has(question.id)) {
      continue
    }

    pushBaseQuestion(question, getLogicalBaseId(question.id))
  }

  for (const question of definition.perguntas_adicionais) {
    if (usedActualIds.has(question.id) || usedLogicalIds.has(question.id)) {
      continue
    }

    if (!isVisible(question.mostrar_se, flow, answers)) {
      continue
    }

    const builtQuestion = buildAdditionalQuestion(question)
    flow.push(builtQuestion)
    usedActualIds.add(builtQuestion.id)
    usedLogicalIds.add(builtQuestion.logicalId)
  }

  for (const question of definition.itens_sistema) {
    if (usedActualIds.has(question.id) || usedLogicalIds.has(question.id)) {
      continue
    }

    if (!isVisible(question.mostrar_se, flow, answers)) {
      continue
    }

    const builtQuestion = buildAdditionalQuestion(question)
    flow.push(builtQuestion)
    usedActualIds.add(builtQuestion.id)
    usedLogicalIds.add(builtQuestion.logicalId)
  }

  return flow
}

export function getAdditionalInfoQuestionGroups(
  scenarioId: ScenarioId,
  phaseId: string,
  answers: AnswerMap,
) {
  const visibleQuestions = buildScenarioQuestionFlow(scenarioId, phaseId, answers).filter(
    (question) => question.flowCategory !== 'base',
  )

  const groups: QuestionGroup[] = []

  for (const category of ['paciente', 'exame', 'sistema'] as const) {
    const questions = visibleQuestions.filter(
      (question) =>
        question.flowCategory === category &&
        (getSelectedOption(question, answers[question.id]) ||
          (question.type === 'multi_choice' && answers[question.id]?.optionIds?.length)),
    )

    if (!questions.length) {
      continue
    }

    groups.push({
      id: `${scenarioId}_${phaseId}_${category}`,
      title: categoryTitles[category],
      questions,
    })
  }

  return groups
}
