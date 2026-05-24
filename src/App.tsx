import {
  type ChangeEvent,
  type FormEvent,
  startTransition,
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  Bot,
  Database,
  Lock,
  LogOut,
  PlusSquare,
  SendHorizontal,
  ServerCog,
  X,
} from 'lucide-react'

type DocumentRecord = {
  id: string
  filename: string
  byteSize: number
  uploadedAt: string
  excerpt: string
  chunkCount: number
}

type SourceSnippet = {
  id: string
  label: string
  heading: string
  excerpt: string
}

type ChatMessage = {
  id: string
  role: 'assistant' | 'user'
  content: string
  sources?: SourceSnippet[]
}

type HealthStatus = {
  status: string
  hasApiKey: boolean
  model: string
  documentCount: number
  userCount: number
}

type AuthUser = {
  id: string
  login: string
  createdAt: string
}

type AdminSessionStatus = {
  authenticated: boolean
}

type UserSessionStatus = {
  authenticated: boolean
  user: AuthUser | null
}

const initialAssistantMessage: ChatMessage = {
  id: 'assistant-welcome',
  role: 'assistant',
  content: [
    '1. Escreva o caso clinico em linguagem natural.',
    '2. Inclua idade, sexo, peso, gestacao, sinais vitais, alergias e comorbidades quando souber.',
    '',
    'Exemplo: `gestante 32 anos, 18 semanas, diarreia aquosa ha 2 dias, sem sangue, PA 110x70, FC 92, afebril`',
    '',
    'Uso medico supervisionado. Revise antes de aplicar no paciente.',
  ].join('\n'),
}

function formatBytes(byteSize: number) {
  if (byteSize < 1024) {
    return `${byteSize} B`
  }

  if (byteSize < 1024 * 1024) {
    return `${(byteSize / 1024).toFixed(1)} KB`
  }

  return `${(byteSize / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value))
}

function buildRequestError(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }

  return fallbackMessage
}

async function readJsonResponse(response: Response) {
  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(
      typeof payload.error === 'string' ? payload.error : 'Nao foi possivel concluir a solicitacao.',
    )
  }

  return payload
}

async function fetchHealthStatusFromApi() {
  const payload = await readJsonResponse(await fetch('/api/health'))
  return payload as HealthStatus
}

async function fetchAdminSessionStatus() {
  const payload = await readJsonResponse(await fetch('/api/admin/session'))
  return payload as AdminSessionStatus
}

async function fetchUserSessionStatus() {
  const payload = await readJsonResponse(await fetch('/api/auth/session'))
  return payload as UserSessionStatus
}

async function fetchDocumentsFromApi() {
  const payload = await readJsonResponse(await fetch('/api/documents'))
  return (payload.documents as DocumentRecord[]) ?? []
}

function renderAssistantBody(content: string) {
  const lines = content.split('\n')
  const fieldPrefixes = [
    'HISTORIA DA DOENCA ATUAL:',
    'EXAME FISICO:',
    'AVALIACAO E CID-10:',
    'RELATORIO DE ADMISSAO:',
    'PRESCRICAO HOSPITALAR (OBSERVACAO EM BI):',
    'INTERNACAO "',
  ]

  return (
    <div className="note-content">
      {lines.map((rawLine, index) => {
        const trimmedLine = rawLine.trim()

        if (!trimmedLine) {
          return <div key={`space-${index}`} className="note-space" aria-hidden="true" />
        }

        if (/^\d+\.\s/.test(trimmedLine)) {
          return (
            <section key={`section-${index}`} className="note-section">
              <h3 className="note-section-title">{trimmedLine}</h3>
            </section>
          )
        }

        if (fieldPrefixes.some((prefix) => trimmedLine.toUpperCase().startsWith(prefix))) {
          return (
            <p key={`field-${index}`} className="note-field">
              {trimmedLine}
            </p>
          )
        }

        if (trimmedLine.startsWith('- ')) {
          return (
            <p key={`bullet-${index}`} className="note-bullet">
              {trimmedLine}
            </p>
          )
        }

        if (trimmedLine.startsWith('**') && trimmedLine.endsWith('**')) {
          return (
            <h4 key={`subheading-${index}`} className="note-subheading">
              {trimmedLine.replace(/\*\*/g, '')}
            </h4>
          )
        }

        return (
          <p key={`paragraph-${index}`} className="note-paragraph">
            {trimmedLine}
          </p>
        )
      })}
    </div>
  )
}

function App() {
  const [healthStatus, setHealthStatus] = useState<HealthStatus | null>(null)
  const [userSession, setUserSession] = useState<AuthUser | null>(null)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [loginValue, setLoginValue] = useState('')
  const [passwordValue, setPasswordValue] = useState('')
  const [confirmPasswordValue, setConfirmPasswordValue] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [isAuthenticatingUser, setIsAuthenticatingUser] = useState(false)
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false)
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false)
  const [adminPassword, setAdminPassword] = useState('')
  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([initialAssistantMessage])
  const [draft, setDraft] = useState('')
  const [appError, setAppError] = useState<string | null>(null)
  const [adminError, setAdminError] = useState<string | null>(null)
  const [adminFeedback, setAdminFeedback] = useState<string | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isAuthenticatingAdmin, setIsAuthenticatingAdmin] = useState(false)
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let isCancelled = false

    async function bootstrapApp() {
      try {
        const [nextHealthStatus, adminSession, nextUserSession] = await Promise.all([
          fetchHealthStatusFromApi(),
          fetchAdminSessionStatus(),
          fetchUserSessionStatus(),
        ])

        if (isCancelled) {
          return
        }

        startTransition(() => {
          setHealthStatus(nextHealthStatus)
          setIsAdminAuthenticated(adminSession.authenticated)
          setUserSession(nextUserSession.user)
        })

        if (adminSession.authenticated) {
          const nextDocuments = await fetchDocumentsFromApi()
          if (!isCancelled) {
            setDocuments(nextDocuments)
          }
        }
      } catch (error) {
        if (!isCancelled) {
          setAppError(buildRequestError(error, 'Nao foi possivel carregar a aplicacao.'))
        }
      }
    }

    void bootstrapApp()

    return () => {
      isCancelled = true
    }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, isSending])

  async function refreshHealthAndDocuments(loadDocuments: boolean) {
    const nextHealthStatus = await fetchHealthStatusFromApi()
    setHealthStatus(nextHealthStatus)

    if (loadDocuments) {
      const nextDocuments = await fetchDocumentsFromApi()
      setDocuments(nextDocuments)
    }
  }

  function handleNewConversation() {
    setMessages([initialAssistantMessage])
    setDraft('')
    setAppError(null)
    setCopiedMessageId(null)
  }

  async function handleCopyMessage(messageId: string, content: string) {
    try {
      await navigator.clipboard.writeText(content)
      setCopiedMessageId(messageId)
      window.setTimeout(() => {
        setCopiedMessageId((current) => (current === messageId ? null : current))
      }, 1600)
    } catch (error) {
      setAppError(buildRequestError(error, 'Nao foi possivel copiar a nota.'))
    }
  }

  async function handleUserAuthentication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthError(null)
    setAppError(null)

    const trimmedLogin = loginValue.trim().toLowerCase()
    if (!trimmedLogin || !passwordValue) {
      setAuthError('Preencha login e senha.')
      return
    }

    if (authMode === 'register' && passwordValue !== confirmPasswordValue) {
      setAuthError('As senhas nao conferem.')
      return
    }

    setIsAuthenticatingUser(true)

    try {
      const payload = await readJsonResponse(
        await fetch(authMode === 'register' ? '/api/auth/register' : '/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            login: trimmedLogin,
            password: passwordValue,
          }),
        }),
      )

      setUserSession(payload.user as AuthUser)
      setLoginValue('')
      setPasswordValue('')
      setConfirmPasswordValue('')
      handleNewConversation()
      await refreshHealthAndDocuments(isAdminAuthenticated)
    } catch (error) {
      setAuthError(buildRequestError(error, 'Nao foi possivel acessar sua conta.'))
    } finally {
      setIsAuthenticatingUser(false)
    }
  }

  async function handleUserLogout() {
    setAppError(null)
    setAuthError(null)

    try {
      await readJsonResponse(
        await fetch('/api/auth/logout', {
          method: 'POST',
        }),
      )
    } catch (error) {
      setAppError(buildRequestError(error, 'Nao foi possivel encerrar sua sessao.'))
    } finally {
      setUserSession(null)
      setMessages([initialAssistantMessage])
      setDraft('')
      setCopiedMessageId(null)
      setIsAdminPanelOpen(false)
    }
  }

  async function handleAdminLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAdminError(null)
    setAdminFeedback(null)
    setIsAuthenticatingAdmin(true)

    try {
      await readJsonResponse(
        await fetch('/api/admin/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ password: adminPassword }),
        }),
      )

      setAdminPassword('')
      setIsAdminAuthenticated(true)
      await refreshHealthAndDocuments(true)
      setAdminFeedback('Painel do servidor liberado.')
    } catch (error) {
      setAdminError(buildRequestError(error, 'Nao foi possivel autenticar o servidor.'))
    } finally {
      setIsAuthenticatingAdmin(false)
    }
  }

  async function handleAdminLogout() {
    setAdminError(null)
    setAdminFeedback(null)

    try {
      await readJsonResponse(
        await fetch('/api/admin/logout', {
          method: 'POST',
        }),
      )

      setIsAdminAuthenticated(false)
      setIsAdminPanelOpen(false)
      setDocuments([])
      setAdminFeedback(null)
    } catch (error) {
      setAdminError(buildRequestError(error, 'Nao foi possivel encerrar a sessao do servidor.'))
    }
  }

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.target.files?.[0]
    event.target.value = ''

    if (!selectedFile) {
      return
    }

    if (!selectedFile.name.toLowerCase().endsWith('.md')) {
      setAdminError('Envie apenas arquivos com extensao .md.')
      return
    }

    setAdminError(null)
    setAdminFeedback(null)
    setIsUploading(true)

    try {
      await readJsonResponse(
        await fetch('/api/documents', {
          method: 'POST',
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'X-Upload-Filename': encodeURIComponent(selectedFile.name),
          },
          body: selectedFile,
        }),
      )

      await refreshHealthAndDocuments(true)
      setAdminFeedback(`Base "${selectedFile.name}" adicionada ao banco.`)
    } catch (error) {
      setAdminError(buildRequestError(error, 'Falha ao salvar o markdown na base.'))
    } finally {
      setIsUploading(false)
    }
  }

  async function handleDeleteDocument(documentId: string) {
    setAdminError(null)
    setAdminFeedback(null)

    try {
      await readJsonResponse(
        await fetch(`/api/documents/${documentId}`, {
          method: 'DELETE',
        }),
      )

      await refreshHealthAndDocuments(true)
      setAdminFeedback('Base removida do banco.')
    } catch (error) {
      setAdminError(buildRequestError(error, 'Nao foi possivel remover a base.'))
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedDraft = draft.trim()
    if (!trimmedDraft) {
      setAppError('Descreva o caso clinico antes de enviar.')
      return
    }

    const userMessage: ChatMessage = {
      id: `user-${crypto.randomUUID()}`,
      role: 'user',
      content: trimmedDraft,
    }

    setDraft('')
    setIsSending(true)
    setAppError(null)
    setMessages((currentMessages) => [...currentMessages, userMessage])

    try {
      const payload = await readJsonResponse(
        await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: trimmedDraft,
          }),
        }),
      )

      const assistantMessage: ChatMessage = {
        id: `assistant-${crypto.randomUUID()}`,
        role: 'assistant',
        content: payload.answer as string,
        sources: (payload.sources as SourceSnippet[]) ?? [],
      }

      startTransition(() => {
        setMessages((currentMessages) => [...currentMessages, assistantMessage])
      })
    } catch (error) {
      const message = buildRequestError(error, 'Nao foi possivel gerar a resposta clinica.')
      setAppError(message)
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `assistant-error-${crypto.randomUUID()}`,
          role: 'assistant',
          content: `Falha ao gerar a resposta: ${message}`,
        },
      ])
    } finally {
      setIsSending(false)
    }
  }

  if (!userSession) {
    return (
      <main className="console-shell auth-shell">
        <div className="console-noise" aria-hidden="true" />

        <section className="auth-layout">
          <div className="auth-hero-card">
            <div className="brand-badge">
              <Bot size={22} />
            </div>

            <div className="auth-hero-copy">
              <span className="sidebar-label">Sistema clinico</span>
              <h1>UPA</h1>
              <p>
                Entre com sua conta para usar o assistente. Se ainda nao tiver acesso, crie seu
                login e senha agora mesmo.
              </p>
            </div>

            <div className="auth-meta-row">
              <div className="toolbar-pill">
                <span>{healthStatus?.userCount ?? 0} usuarios cadastrados</span>
              </div>

              <div className="toolbar-pill">
                <span>{healthStatus?.documentCount ?? 0} bases internas ativas</span>
              </div>
            </div>
          </div>

          <form className="auth-card" onSubmit={handleUserAuthentication}>
            <div className="auth-switch">
              <button
                type="button"
                className={`auth-switch-button ${authMode === 'login' ? 'auth-switch-button-active' : ''}`}
                onClick={() => {
                  setAuthMode('login')
                  setAuthError(null)
                }}
              >
                Entrar
              </button>

              <button
                type="button"
                className={`auth-switch-button ${authMode === 'register' ? 'auth-switch-button-active' : ''}`}
                onClick={() => {
                  setAuthMode('register')
                  setAuthError(null)
                }}
              >
                Criar conta
              </button>
            </div>

            <div className="admin-lock-badge">
              <Lock size={18} />
            </div>

            <p className="admin-login-copy">
              {authMode === 'login'
                ? 'Digite seu login e senha para entrar no sistema.'
                : 'Crie seu login e senha. Outras pessoas com acesso ao site tambem poderao se cadastrar.'}
            </p>

            <input
              className="admin-password-input"
              type="text"
              value={loginValue}
              onChange={(event) => setLoginValue(event.target.value)}
              placeholder="Login"
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
            />

            <input
              className="admin-password-input"
              type="password"
              value={passwordValue}
              onChange={(event) => setPasswordValue(event.target.value)}
              placeholder="Senha"
            />

            {authMode === 'register' ? (
              <input
                className="admin-password-input"
                type="password"
                value={confirmPasswordValue}
                onChange={(event) => setConfirmPasswordValue(event.target.value)}
                placeholder="Confirmar senha"
              />
            ) : null}

            {authError ? <div className="feedback-banner feedback-banner-error">{authError}</div> : null}

            <button type="submit" className="sidebar-primary-button" disabled={isAuthenticatingUser}>
              {isAuthenticatingUser
                ? authMode === 'login'
                  ? 'Entrando...'
                  : 'Criando conta...'
                : authMode === 'login'
                  ? 'Entrar no sistema'
                  : 'Criar login e senha'}
            </button>
          </form>
        </section>
      </main>
    )
  }

  return (
    <main className="console-shell console-shell-compact">
      <div className="console-noise" aria-hidden="true" />

      <div className="console-layout console-layout-compact">
        <aside className="console-sidebar console-sidebar-compact">
          <div className="brand-card">
            <div className="brand-row brand-row-compact">
              <div className="brand-badge">
                <Bot size={22} />
              </div>

              <div className="brand-copy">
                <span>Sistema de apoio medico</span>
              </div>
            </div>

            <button type="button" className="sidebar-primary-button" onClick={handleNewConversation}>
              <PlusSquare size={18} />
              Nova conversa
            </button>
          </div>
        </aside>

        <section className="console-main console-main-compact">
          <div className="main-corner-actions">
            <div className="toolbar-pill user-session-pill">
              <span>@{userSession.login}</span>
            </div>

            <button
              type="button"
              className="toolbar-icon-button"
              onClick={() => void handleUserLogout()}
              aria-label="Sair da conta"
              title="Sair"
            >
              <LogOut size={18} />
            </button>

            <button
              type="button"
              className={`server-access-button ${isAdminAuthenticated ? 'server-access-button-open' : ''}`}
              onClick={() => setIsAdminPanelOpen((current) => !current)}
              aria-label="Abrir painel do servidor"
            >
              <ServerCog size={18} />
            </button>
          </div>

          {appError ? <div className="feedback-banner feedback-banner-error">{appError}</div> : null}

          <div className="chat-stage chat-stage-compact">
            <div className="chat-scroll">
              {messages.map((message) => {
                const isAssistant = message.role === 'assistant'
                const isWelcomeMessage = message.id === initialAssistantMessage.id

                return (
                  <div
                    key={message.id}
                    className={`chat-row ${isAssistant ? 'chat-row-assistant' : 'chat-row-user'}`}
                  >
                    {isAssistant ? (
                      <div className="avatar avatar-assistant">
                        <Bot size={20} />
                      </div>
                    ) : null}

                    <article className={`chat-card ${isAssistant ? 'chat-card-assistant' : 'chat-card-user'}`}>
                      <div className="chat-card-head">
                        <span className="chat-card-label">
                          {isAssistant ? 'Nota para notebook' : 'Caso enviado'}
                        </span>

                        {isAssistant && !isWelcomeMessage ? (
                          <button
                            type="button"
                            className="ghost-copy-button"
                            onClick={() => void handleCopyMessage(message.id, message.content)}
                          >
                            {copiedMessageId === message.id ? 'Copiado' : 'Copiar nota'}
                          </button>
                        ) : null}
                      </div>

                      {isAssistant ? renderAssistantBody(message.content) : <p className="user-message-text">{message.content}</p>}

                      {message.sources?.length ? (
                        <div className="citation-strip">
                          <span className="citation-title">Citacoes</span>
                          <div className="citation-pills">
                            {message.sources.map((source) => (
                              <div
                                key={source.id}
                                className="citation-pill"
                                title={`${source.heading}\n\n${source.excerpt}`}
                              >
                                <strong>{source.label}</strong>
                                <span>{source.heading}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </article>
                  </div>
                )
              })}

              {isSending ? (
                <div className="chat-row chat-row-assistant">
                  <div className="avatar avatar-assistant">
                    <Bot size={20} />
                  </div>

                  <article className="chat-card chat-card-assistant">
                    <div className="chat-card-head">
                      <span className="chat-card-label">Nota para notebook</span>
                    </div>
                    <div className="note-content">
                      <p className="note-paragraph">
                        Buscando os trechos mais relevantes e montando a nota clinica...
                      </p>
                    </div>
                  </article>
                </div>
              ) : null}

              <div ref={messagesEndRef} />
            </div>

            <form className="composer-dock" onSubmit={handleSubmit}>
              <label className="sr-only" htmlFor="clinical-case">
                Descreva o caso clinico
              </label>

              <div className="composer-shell">
                <textarea
                  id="clinical-case"
                  className="composer-textarea"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Fale com o UPA: ex. paciente 5 anos com picada de escorpiao ha 2 horas, dor local intensa..."
                  disabled={isSending}
                />

                <button type="submit" className="send-button" disabled={isSending} aria-label="Gerar nota">
                  <SendHorizontal size={18} />
                </button>
              </div>

              <p className="composer-footnote">
                A resposta segue formato clinico e assume somente o que estiver descrito nas bases internas.
              </p>
            </form>
          </div>
        </section>
      </div>

      {isAdminPanelOpen ? (
        <div className="admin-overlay">
          <section className="admin-drawer">
            <div className="admin-drawer-head">
              <div>
                <span className="sidebar-label">Servidor</span>
                <h2 className="admin-drawer-title">Painel protegido</h2>
              </div>

              <button
                type="button"
                className="toolbar-icon-button"
                onClick={() => setIsAdminPanelOpen(false)}
                aria-label="Fechar painel do servidor"
              >
                <X size={18} />
              </button>
            </div>

            {!isAdminAuthenticated ? (
              <form className="admin-login-card" onSubmit={handleAdminLogin}>
                <div className="admin-lock-badge">
                  <Lock size={18} />
                </div>

                <p className="admin-login-copy">
                  Digite a senha do servidor para acessar banco de dados, uploads e gerenciamento interno.
                </p>

                <input
                  className="admin-password-input"
                  type="password"
                  value={adminPassword}
                  onChange={(event) => setAdminPassword(event.target.value)}
                  placeholder="Senha do servidor"
                  autoFocus
                />

                {adminError ? <div className="feedback-banner feedback-banner-error">{adminError}</div> : null}

                <button type="submit" className="sidebar-primary-button" disabled={isAuthenticatingAdmin}>
                  {isAuthenticatingAdmin ? 'Liberando...' : 'Entrar no servidor'}
                </button>
              </form>
            ) : (
              <div className="admin-panel-grid">
                <div className="admin-status-row">
                  <div className="toolbar-pill">
                    <Database size={16} />
                    <span>{healthStatus?.documentCount ?? documents.length} bases no banco</span>
                  </div>

                  <div className="toolbar-pill">
                    <span>{healthStatus?.hasApiKey ? 'IA pronta' : 'Sem chave da IA'}</span>
                  </div>

                  <button type="button" className="toolbar-icon-button" onClick={() => void handleAdminLogout()}>
                    <LogOut size={18} />
                  </button>
                </div>

                {adminError ? <div className="feedback-banner feedback-banner-error">{adminError}</div> : null}
                {adminFeedback ? <div className="feedback-banner feedback-banner-success">{adminFeedback}</div> : null}

                <section className="sidebar-panel">
                  <span className="sidebar-label">Adicionar base</span>

                  <label className="sidebar-upload">
                    <input
                      className="sr-only"
                      type="file"
                      accept=".md,text/markdown"
                      onChange={handleFileUpload}
                      disabled={isUploading}
                    />
                    <span>{isUploading ? 'Enviando markdown...' : 'Adicionar nova base .md'}</span>
                    <small>Ate 150 MB por arquivo.</small>
                  </label>
                </section>

                <section className="sidebar-panel sidebar-panel-scroll">
                  <span className="sidebar-label">Bases internas</span>

                  {documents.length ? (
                    <div className="documents-stack">
                      {documents.map((document) => (
                        <div key={document.id} className="document-chip">
                          <button type="button" className="document-chip-button" title={document.filename}>
                            <strong>{document.filename}</strong>
                            <span>
                              {formatBytes(document.byteSize)} - {document.chunkCount} trechos
                            </span>
                            <p>{formatDate(document.uploadedAt)}</p>
                          </button>

                          <button
                            type="button"
                            className="document-chip-remove"
                            onClick={() => void handleDeleteDocument(document.id)}
                            aria-label={`Excluir ${document.filename}`}
                          >
                            Remover
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="sidebar-empty">Nenhuma base cadastrada no banco ainda.</div>
                  )}
                </section>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </main>
  )
}

export default App
