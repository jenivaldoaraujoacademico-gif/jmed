import { useEffect, useState } from 'react'

type Props = {
  title: string
  content: string
  completed?: boolean
  onChange: (value: string) => void
  onToggleCompleted: () => void
}

export default function EditableModuleDocumentCard({
  title,
  content,
  completed,
  onChange,
  onToggleCompleted,
}: Props) {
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

  function handlePrint() {
    if (!content.trim()) {
      return
    }

    const printWindow = window.open('', '_blank', 'width=800,height=900')

    if (!printWindow) {
      return
    }

    printWindow.document.write(`
      <html>
        <head>
          <title>${title}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; white-space: pre-wrap; line-height: 1.6; }
            h1 { font-size: 20px; margin-bottom: 16px; }
          </style>
        </head>
        <body>
          <h1>${title}</h1>
          <div>${content.replace(/\n/g, '<br />')}</div>
        </body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  return (
    <section className={`section-block ${completed ? 'section-block-done' : ''}`}>
      <div className="section-head section-head-stacked">
        <div>
          <h2 className="section-title">{title}</h2>
          <p className="context-line">{completed ? 'Concluido' : 'Pendente de revisao'}</p>
        </div>

        <div className="inline-actions">
          <button
            type="button"
            className={`copy-button ${copied ? 'copy-button-copied' : ''}`}
            onClick={handleCopy}
          >
            {copied ? 'Copiado' : `Copiar ${title}`}
          </button>
          <button type="button" className="secondary-button mini-button" onClick={handlePrint}>
            Imprimir
          </button>
          <button type="button" className="secondary-button mini-button" onClick={onToggleCompleted}>
            {completed ? 'Desmarcar' : 'Concluir'}
          </button>
        </div>
      </div>

      <textarea
        className="simple-textarea module-textarea"
        value={content}
        onChange={(event) => onChange(event.target.value)}
      />
    </section>
  )
}
