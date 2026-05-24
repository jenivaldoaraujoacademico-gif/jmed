import React, { useEffect, useState } from 'react'

type Props = {
  title: string
  content: string
  displayContent?: string
}

const tokenRegex = /\[\[(RB|B)\]\]([\s\S]*?)\[\[\/\1\]\]/g

function stripTokens(content: string) {
  return content
    .replace(/\[\[(RB|B)\]\]/g, '')
    .replace(/\[\[\/(RB|B)\]\]/g, '')
}

function renderTokenizedLine(line: string, lineIndex: number) {
  const nodes: React.ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  tokenRegex.lastIndex = 0

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index))
    }

    const tokenType = match[1]
    const tokenText = match[2]

    nodes.push(
      <strong
        key={`${lineIndex}-${match.index}`}
        className={tokenType === 'RB' ? 'document-emphasis-danger' : 'document-emphasis'}
      >
        {tokenText}
      </strong>,
    )

    lastIndex = match.index + match[0].length
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex))
  }

  return (
    <div key={lineIndex}>
      {nodes.length ? nodes : line}
    </div>
  )
}

export default function DocumentSectionCard({ title, content, displayContent }: Props) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) {
      return undefined
    }

    const timeout = window.setTimeout(() => setCopied(false), 1200)
    return () => window.clearTimeout(timeout)
  }, [copied])

  async function handleCopy() {
    const textToCopy = stripTokens(content)

    try {
      await navigator.clipboard.writeText(textToCopy)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = textToCopy
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }

    setCopied(true)
  }

  const lines = (displayContent || content).split('\n')

  return (
    <section className="section-block">
      <div className="section-head">
        <h2 className="section-title">{title}</h2>
        <button
          onClick={handleCopy}
          className={`copy-button ${copied ? 'copy-button-copied' : ''}`}
        >
          {copied ? 'Copiado' : `Copiar ${title}`}
        </button>
      </div>

      <div className="document-text">{lines.map(renderTokenizedLine)}</div>
    </section>
  )
}
