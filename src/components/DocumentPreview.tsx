import DocumentSectionCard from '@/components/DocumentSectionCard'
import { buildExactDocuments } from '@/modules/obstetrics/exactDocumentEngine'
import type { AnswerMap, ScenarioId } from '@/types/clinical'

type Props = {
  scenarioId: ScenarioId
  phaseId: string
  isDischarge: boolean
  admissionReportText?: string
  answers: AnswerMap
}

export default function DocumentPreview(props: Props) {
  const docs = buildExactDocuments(props)

  return (
    <div className="stack">
      {docs.map((doc) => (
        <DocumentSectionCard
          key={doc.key}
          title={doc.title}
          content={doc.content}
          displayContent={doc.displayContent}
        />
      ))}
    </div>
  )
}
