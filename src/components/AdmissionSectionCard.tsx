import { useEffect, useState } from 'react'

type Props = {
  content: string
  onChange: (value: string) => void
  onOpenGuided: () => void
}

export default function AdmissionSectionCard({ content, onChange, onOpenGuided }: Props) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) {
      return undefined
    }

    const timeout = window.setTimeout(() => setCopied(false), 1200)
    return () => window.clearTimeout(timeout)
  }, [copied])

  async function handleCopy() {
    if (!content.trim()) {
      return
    }

    try {
      await navigator.clipboard.writeText(content)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = content
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }

    setCopied(true)
  }

  return (
    <section className="section-block">
      <div className="section-head section-head-stacked">
        <div>
          <h2 className="section-title">Admissao</h2>
          <p className="context-line">Preencha manualmente ou gere pelo fluxo guiado.</p>
        </div>

        <div className="inline-actions">
          <button type="button" className="secondary-button mini-button" onClick={onOpenGuided}>
            Gerar admissao guiada
          </button>
          <button
            type="button"
            className={`copy-button ${copied ? 'copy-button-copied' : ''}`}
            onClick={handleCopy}
          >
            {copied ? 'Copiado' : 'Copiar Admissao'}
          </button>
        </div>
      </div>

      <textarea
        className="simple-textarea"
        placeholder="Escreva a admissao aqui ou use o fluxo guiado."
        value={content}
        onChange={(event) => onChange(event.target.value)}
      />
    </section>
  )
}
