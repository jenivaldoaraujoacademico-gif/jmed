import { createServer } from 'node:http'
import { randomUUID, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { mkdirSync, createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '..')
const storageDir = path.join(projectRoot, 'storage')
const databasePath = path.join(storageDir, 'knowledge-base.sqlite')
const distDir = path.join(projectRoot, 'dist')
const maxUploadBytes = 150 * 1024 * 1024
const maxChatBodyBytes = 128 * 1024
const adminPassword = process.env.UPA_ADMIN_PASSWORD ?? '1999'
const adminSessionCookieName = 'upa_admin_session'
const userSessionCookieName = 'upa_user_session'
const adminSessions = new Map()

function loadEnvironmentFile(filePath) {
  if (!existsSync(filePath)) {
    return
  }

  const rawFile = readFileSync(filePath, 'utf-8')
  for (const rawLine of rawFile.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) {
      continue
    }

    const separatorIndex = line.indexOf('=')
    if (separatorIndex === -1) {
      continue
    }

    const key = line.slice(0, separatorIndex).trim()
    const value = line.slice(separatorIndex + 1).trim().replace(/^['"]|['"]$/g, '')

    if (key && !(key in process.env)) {
      process.env[key] = value
    }
  }
}

loadEnvironmentFile(path.join(projectRoot, '.env'))
loadEnvironmentFile(path.join(projectRoot, '.env.local'))

const port = Number(process.env.PORT ?? 8787)
const openAiModel = process.env.OPENAI_MODEL ?? 'gpt-4.1-mini'
const configuredClinicalSystemPromptPath = process.env.UPA_SYSTEM_PROMPT_PATH?.trim() ?? ''
const publicBaseUrl = String(process.env.PUBLIC_BASE_URL ?? '').trim().replace(/\/+$/, '')
const searchIndexingEnabled = /^(1|true|yes|on)$/i.test(String(process.env.SEARCH_INDEXING_ENABLED ?? 'false'))
const cookieSecure =
  /^(1|true|yes|on)$/i.test(String(process.env.COOKIE_SECURE ?? '')) ||
  process.env.NODE_ENV === 'production' ||
  publicBaseUrl.startsWith('https://')
const cookieSameSite = process.env.COOKIE_SAMESITE?.trim() || 'Lax'
const cookieDomain = process.env.COOKIE_DOMAIN?.trim() || ''
const cookieBaseAttributes = [
  'Path=/',
  'HttpOnly',
  `SameSite=${cookieSameSite}`,
  cookieSecure ? 'Secure' : '',
  cookieDomain ? `Domain=${cookieDomain}` : '',
]
  .filter(Boolean)
  .join('; ')

function normalizePromptFileToken(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function resolveConfiguredPath(rawPath) {
  if (!rawPath) {
    return ''
  }

  return path.isAbsolute(rawPath) ? rawPath : path.join(projectRoot, rawPath)
}

function resolveClinicalSystemPromptPath() {
  const resolvedConfiguredPromptPath = resolveConfiguredPath(configuredClinicalSystemPromptPath)
  if (resolvedConfiguredPromptPath && existsSync(resolvedConfiguredPromptPath)) {
    return resolvedConfiguredPromptPath
  }

  const defaultSearchDirectories = [
    path.join(projectRoot, 'server'),
    path.join(projectRoot, 'server', 'prompts'),
    'C:\\RESIDENCIA\\TRANSFERENCIA ALEATORIA',
    path.join(projectRoot, 'storage'),
  ]

  for (const directoryPath of defaultSearchDirectories) {
    if (!existsSync(directoryPath)) {
      continue
    }

    const candidate = requirePromptCandidate(directoryPath)
    if (candidate) {
      return candidate
    }
  }

  return ''
}

function requirePromptCandidate(directoryPath) {
  const directoryEntries = statSync(directoryPath).isDirectory() ? readdirSync(directoryPath) : []

  for (const entryName of directoryEntries) {
    const normalizedEntryName = normalizePromptFileToken(entryName)
    if (
      normalizedEntryName.startsWith('system prompt assistente medico') &&
      normalizedEntryName.endsWith('.txt')
    ) {
      return path.join(directoryPath, entryName)
    }
  }

  return ''
}

function loadClinicalSystemPromptText() {
  const promptPath = resolveClinicalSystemPromptPath()

  if (!promptPath) {
    throw new Error(
      'Nao encontrei o arquivo do system prompt clinico. Defina UPA_SYSTEM_PROMPT_PATH ou mantenha o arquivo na pasta esperada.',
    )
  }

  const rawPrompt = readFileSync(promptPath, 'utf-8').replace(/\r\n?/g, '\n').trim()

  if (!rawPrompt) {
    throw new Error(`O arquivo de system prompt clinico esta vazio: ${promptPath}`)
  }

  return {
    promptPath,
    promptText: rawPrompt,
  }
}

const { promptPath: clinicalSystemPromptPath, promptText: clinicalSystemPrompt } =
  loadClinicalSystemPromptText()

mkdirSync(storageDir, { recursive: true })

const database = new DatabaseSync(databasePath)
database.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    filename TEXT NOT NULL,
    byte_size INTEGER NOT NULL,
    uploaded_at TEXT NOT NULL,
    excerpt TEXT NOT NULL,
    chunk_count INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS document_chunks (
    id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    heading TEXT NOT NULL,
    content TEXT NOT NULL,
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
  );

  CREATE VIRTUAL TABLE IF NOT EXISTS document_chunks_fts USING fts5(
    chunk_id UNINDEXED,
    document_id UNINDEXED,
    heading,
    content,
    tokenize = 'unicode61 remove_diacritics 2'
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    login TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`)

const insertDocumentStatement = database.prepare(`
  INSERT INTO documents (id, filename, byte_size, uploaded_at, excerpt, chunk_count)
  VALUES (?, ?, ?, ?, ?, ?)
`)

const insertChunkStatement = database.prepare(`
  INSERT INTO document_chunks (id, document_id, chunk_index, heading, content)
  VALUES (?, ?, ?, ?, ?)
`)

const insertChunkFtsStatement = database.prepare(`
  INSERT INTO document_chunks_fts (chunk_id, document_id, heading, content)
  VALUES (?, ?, ?, ?)
`)

const listDocumentsStatement = database.prepare(`
  SELECT id, filename, byte_size AS byteSize, uploaded_at AS uploadedAt, excerpt, chunk_count AS chunkCount
  FROM documents
  ORDER BY uploaded_at DESC
`)

const documentCountStatement = database.prepare(`
  SELECT COUNT(*) AS total
  FROM documents
`)

const userCountStatement = database.prepare(`
  SELECT COUNT(*) AS total
  FROM users
`)

const getDocumentStatement = database.prepare(`
  SELECT id, filename, byte_size AS byteSize, uploaded_at AS uploadedAt, excerpt, chunk_count AS chunkCount
  FROM documents
  WHERE id = ?
`)

const deleteDocumentStatement = database.prepare(`DELETE FROM documents WHERE id = ?`)
const deleteChunkRowsStatement = database.prepare(`DELETE FROM document_chunks WHERE document_id = ?`)
const deleteChunkFtsRowsStatement = database.prepare(`DELETE FROM document_chunks_fts WHERE document_id = ?`)
const insertUserStatement = database.prepare(`
  INSERT INTO users (id, login, password_hash, password_salt, created_at)
  VALUES (?, ?, ?, ?, ?)
`)
const getUserByLoginStatement = database.prepare(`
  SELECT id, login, password_hash AS passwordHash, password_salt AS passwordSalt, created_at AS createdAt
  FROM users
  WHERE login = ?
`)
const getUserByIdStatement = database.prepare(`
  SELECT id, login, created_at AS createdAt
  FROM users
  WHERE id = ?
`)
const insertUserSessionStatement = database.prepare(`
  INSERT INTO user_sessions (id, user_id, created_at, expires_at)
  VALUES (?, ?, ?, ?)
`)
const getUserSessionStatement = database.prepare(`
  SELECT id, user_id AS userId, created_at AS createdAt, expires_at AS expiresAt
  FROM user_sessions
  WHERE id = ?
`)
const deleteUserSessionStatement = database.prepare(`DELETE FROM user_sessions WHERE id = ?`)
const deleteExpiredUserSessionsStatement = database.prepare(`
  DELETE FROM user_sessions
  WHERE expires_at <= ?
`)

const searchChunksStatement = database.prepare(`
  SELECT
    chunk_id AS id,
    heading,
    content,
    bm25(document_chunks_fts, 1.0, 0.6) AS score
  FROM document_chunks_fts
  WHERE document_chunks_fts MATCH ? AND document_id = ?
  ORDER BY score
  LIMIT 16
`)

const searchAllChunksStatement = database.prepare(`
  SELECT
    chunk_id AS id,
    document_id AS documentId,
    heading,
    content,
    bm25(document_chunks_fts, 1.0, 0.6) AS score
  FROM document_chunks_fts
  WHERE document_chunks_fts MATCH ?
  ORDER BY score
  LIMIT 24
`)

const fallbackChunksStatement = database.prepare(`
  SELECT id, heading, content
  FROM document_chunks
  WHERE document_id = ?
  ORDER BY chunk_index
  LIMIT 4
`)

const fallbackAllChunksStatement = database.prepare(`
  SELECT id, document_id AS documentId, heading, content
  FROM document_chunks
  ORDER BY rowid DESC
  LIMIT 8
`)

function json(res, statusCode, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

function text(res, statusCode, payload, headers = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  })
  res.end(payload)
}

function xml(res, statusCode, payload, headers = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  })
  res.end(payload)
}

function getEffectivePublicBaseUrl(requestUrl) {
  if (publicBaseUrl) {
    return publicBaseUrl
  }

  return requestUrl.origin.replace(/\/+$/, '')
}

function buildRobotsTxt(requestUrl) {
  const baseUrl = getEffectivePublicBaseUrl(requestUrl)
  if (!searchIndexingEnabled) {
    return ['User-agent: *', 'Disallow: /'].join('\n')
  }

  return ['User-agent: *', 'Allow: /', `Sitemap: ${baseUrl}/sitemap.xml`].join('\n')
}

function buildSitemapXml(requestUrl) {
  const baseUrl = getEffectivePublicBaseUrl(requestUrl)
  const escapedUrl = `${baseUrl}/`.replace(/&/g, '&amp;')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url>',
    `    <loc>${escapedUrl}</loc>`,
    '    <changefreq>daily</changefreq>',
    '    <priority>0.9</priority>',
    '  </url>',
    '</urlset>',
  ].join('\n')
}

function parseCookies(cookieHeader) {
  if (!cookieHeader) {
    return {}
  }

  return Object.fromEntries(
    cookieHeader
      .split(';')
      .map((cookiePart) => cookiePart.trim())
      .filter(Boolean)
      .map((cookiePart) => {
        const separatorIndex = cookiePart.indexOf('=')
        if (separatorIndex === -1) {
          return [cookiePart, '']
        }

        return [cookiePart.slice(0, separatorIndex), cookiePart.slice(separatorIndex + 1)]
      }),
  )
}

function setCookie(res, cookieValue) {
  res.setHeader('Set-Cookie', cookieValue)
}

function clearUserSession(res) {
  setCookie(res, `${userSessionCookieName}=; ${cookieBaseAttributes}; Max-Age=0`)
}

function clearAdminSession(res) {
  setCookie(res, `${adminSessionCookieName}=; ${cookieBaseAttributes}; Max-Age=0`)
}

function normalizeUserLogin(login) {
  return String(login ?? '')
    .trim()
    .toLowerCase()
}

function validateUserCredentials(login, password) {
  const normalizedLogin = normalizeUserLogin(login)

  if (!/^[a-z0-9._-]{3,32}$/.test(normalizedLogin)) {
    const error = new Error(
      'Use um login com 3 a 32 caracteres, apenas letras, numeros, ponto, traço ou sublinhado.',
    )
    error.statusCode = 400
    throw error
  }

  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    const error = new Error('A senha precisa ter entre 6 e 128 caracteres.')
    error.statusCode = 400
    throw error
  }

  return {
    login: normalizedLogin,
    password,
  }
}

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const passwordHash = scryptSync(password, salt, 64).toString('hex')
  return {
    passwordHash,
    passwordSalt: salt,
  }
}

function verifyPassword(password, storedHash, storedSalt) {
  const nextHashBuffer = Buffer.from(scryptSync(password, storedSalt, 64).toString('hex'), 'hex')
  const storedHashBuffer = Buffer.from(storedHash, 'hex')

  if (nextHashBuffer.length !== storedHashBuffer.length) {
    return false
  }

  return timingSafeEqual(nextHashBuffer, storedHashBuffer)
}

function purgeExpiredUserSessions() {
  deleteExpiredUserSessionsStatement.run(new Date().toISOString())
}

function createUserSession(res, userId) {
  purgeExpiredUserSessions()

  const sessionId = randomUUID()
  const createdAt = new Date().toISOString()
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString()
  insertUserSessionStatement.run(sessionId, userId, createdAt, expiresAt)

  setCookie(
    res,
    `${userSessionCookieName}=${sessionId}; ${cookieBaseAttributes}; Max-Age=${60 * 60 * 24 * 14}`,
  )
}

function getAuthenticatedUser(req) {
  purgeExpiredUserSessions()

  const cookies = parseCookies(req.headers.cookie)
  const sessionId = cookies[userSessionCookieName]
  if (!sessionId) {
    return null
  }

  const session = getUserSessionStatement.get(sessionId)
  if (!session) {
    return null
  }

  const user = getUserByIdStatement.get(session.userId)
  if (!user) {
    deleteUserSessionStatement.run(sessionId)
    return null
  }

  return {
    sessionId,
    user,
  }
}

function requireUserSession(req, res) {
  const authSession = getAuthenticatedUser(req)

  if (!authSession) {
    json(res, 401, { error: 'Faca login para acessar o sistema clinico.' })
    return null
  }

  return authSession
}

function requireAdminSession(req, res) {
  const cookies = parseCookies(req.headers.cookie)
  const sessionId = cookies[adminSessionCookieName]

  if (!sessionId || !adminSessions.has(sessionId)) {
    json(res, 401, { error: 'Acesso restrito ao painel do servidor.' })
    return null
  }

  return sessionId
}

function decodeFilename(headerValue) {
  if (!headerValue) {
    return ''
  }

  try {
    return decodeURIComponent(headerValue)
  } catch {
    return headerValue
  }
}

function sanitizeFilename(filename) {
  const baseName = path.basename(filename || 'protocolo.md')
  return baseName.replace(/[^\w.\-() ]/g, '_')
}

async function readRequestBody(req, limitBytes) {
  const chunks = []
  let totalBytes = 0

  for await (const chunk of req) {
    const bufferChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    totalBytes += bufferChunk.length

    if (totalBytes > limitBytes) {
      const error = new Error(`O arquivo excede o limite de ${Math.round(limitBytes / (1024 * 1024))} MB.`)
      error.statusCode = 413
      throw error
    }

    chunks.push(bufferChunk)
  }

  return Buffer.concat(chunks)
}

function normalizeMarkdown(markdownText) {
  return markdownText.replace(/\u0000/g, '').replace(/\r\n?/g, '\n').trim()
}

function extractExcerpt(markdownText) {
  return markdownText.replace(/[#>*`_\-\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220)
}

function createMarkdownChunks(markdownText, maxLength = 2400) {
  const chunks = []
  const blocks = normalizeMarkdown(markdownText).split(/\n{2,}/)
  let currentContent = ''
  let currentHeading = 'Visao geral'
  let sectionHeading = 'Visao geral'

  const flushChunk = () => {
    const content = currentContent.trim()
    if (!content) {
      return
    }

    chunks.push({
      heading: currentHeading,
      content,
    })

    currentContent = ''
    currentHeading = sectionHeading
  }

  const appendLongBlock = (blockText, heading) => {
    let startIndex = 0
    const overlap = 240

    while (startIndex < blockText.length) {
      const slice = blockText.slice(startIndex, startIndex + maxLength).trim()
      if (slice) {
        chunks.push({ heading, content: slice })
      }

      if (startIndex + maxLength >= blockText.length) {
        break
      }

      startIndex += maxLength - overlap
    }
  }

  for (const rawBlock of blocks) {
    const block = rawBlock.trim()
    if (!block) {
      continue
    }

    const firstLine = block.split('\n', 1)[0]?.trim() ?? ''
    if (/^#{1,6}\s+/.test(firstLine)) {
      sectionHeading = firstLine.replace(/^#{1,6}\s+/, '').trim() || sectionHeading
    }

    if (!currentContent) {
      currentHeading = sectionHeading
    }

    const nextContent = currentContent ? `${currentContent}\n\n${block}` : block

    if (nextContent.length <= maxLength) {
      currentContent = nextContent
      continue
    }

    flushChunk()

    if (block.length > maxLength) {
      appendLongBlock(block, sectionHeading)
      currentHeading = sectionHeading
      continue
    }

    currentContent = block
    currentHeading = sectionHeading
  }

  flushChunk()

  return chunks.map((chunk, index) => ({
    id: randomUUID(),
    index,
    heading: chunk.heading,
    content: chunk.content,
  }))
}

function normalizeSearchToken(token) {
  const aliases = new Map([
    ['escopiao', 'escorpiao'],
    ['escorpiao', 'escorpiao'],
    ['escopiao', 'escorpiao'],
    ['escopionico', 'escorpionico'],
    ['escorpionico', 'escorpionico'],
    ['abdominla', 'abdominal'],
    ['abdominla', 'abdominal'],
    ['vomitos', 'vomitos'],
    ['vomito', 'vomitos'],
    ['nauseas', 'nausea'],
    ['gestante', 'gestacao'],
  ])

  return aliases.get(token) ?? token
}

function normalizeLooseText(text) {
  return normalizeMarkdown(String(text ?? ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function getSearchTokens(message) {
  const normalized = normalizeLooseText(message)

  const stopWords = new Set([
    'para',
    'com',
    'sem',
    'uma',
    'caso',
    'anos',
    'ano',
    'apos',
    'hoje',
    'paciente',
    'apresenta',
    'muito',
    'muita',
    'muitoa',
    'local',
    'alem',
    'disso',
    'dias',
    'dia',
    'horas',
    'hora',
    'desde',
    'quando',
    'teve',
    'esta',
    'estao',
    'foi',
  ])

  return Array.from(
    new Set((normalized.match(/[a-z0-9]{3,}/g) ?? []).map(normalizeSearchToken)),
  ).filter((token) => !stopWords.has(token))
}

function buildSearchQuery(tokens, mode) {
  if (!tokens.length) {
    return ''
  }

  if (mode === 'strict') {
    return tokens.slice(0, 4).join(' ')
  }

  return tokens.slice(0, 8).join(' OR ')
}

function extractSymptomDurationDays(normalizedMessage) {
  const match = normalizedMessage.match(
    /\b(diarreia|dor abdominal|dor|vomitos|nausea|tosse|coriza)[^.\n,;]{0,24}\b(?:ha|a)\s+(\d+)\s+dias\b/,
  )

  return match ? Number(match[2]) : null
}

function extractFoodExposureHours(normalizedMessage) {
  const match = normalizedMessage.match(
    /\b(maionese|camarao|alimento|comida)[^.\n,;]{0,24}\b(?:ha|a)\s+(\d+)\s+horas\b/,
  )

  return match ? Number(match[2]) : null
}

function detectClinicalProfile(message) {
  const normalizedMessage = normalizeLooseText(message)
  const searchTokens = Array.isArray(message) ? message : getSearchTokens(message)
  const tokenSet = new Set(searchTokens)
  const hasPainSignal = ['dor', 'ardencia', 'queimacao', 'abdominal', 'abdome'].some((token) =>
    tokenSet.has(token),
  )
  const hasRespiratorySignal = ['tosse', 'coriza'].some((token) => tokenSet.has(token))
  const hasScorpionSignal = ['escorpiao', 'escorpionico', 'picada'].some((token) =>
    tokenSet.has(token),
  )
  const hasDiarrheaSignal = [
    'diarreia',
    'vomitos',
    'nausea',
    'fezes',
    'abdominal',
    'abdome',
    'maionese',
    'gastroenterite',
    'gastroenterocolite',
    'geca',
    'evacuacao',
    'evacuacoes',
  ].some((token) => tokenSet.has(token))
  const hasFoodExposureSignal = ['maionese', 'camarao', 'alimento', 'alimentar'].some((token) =>
    tokenSet.has(token),
  )
  const symptomDurationDays = extractSymptomDurationDays(normalizedMessage)
  const foodExposureHours = extractFoodExposureHours(normalizedMessage)
  const mentionsFemaleBiology = /\b(feminina|mulher|gestacao|gravida|gravidez)\b/.test(normalizedMessage)
  const mentionsMaleBiology = /\b(masculino|homem|menino)\b/.test(normalizedMessage)

  let id = 'default'
  if (hasScorpionSignal) {
    id = 'scorpion_envenomation'
  } else if (hasDiarrheaSignal) {
    id = 'acute_gastroenteritis'
  } else if (hasRespiratorySignal) {
    id = 'mild_respiratory'
  }

  return {
    id,
    normalizedMessage,
    searchTokens,
    hasPainSignal,
    hasRespiratorySignal,
    hasScorpionSignal,
    hasDiarrheaSignal,
    hasFoodExposureSignal,
    symptomDurationDays,
    foodExposureHours,
    hasTemporalConflictBetweenFoodAndSymptoms:
      hasFoodExposureSignal &&
      Number.isFinite(symptomDurationDays) &&
      Number.isFinite(foodExposureHours) &&
      symptomDurationDays * 24 > foodExposureHours,
    mentionsFemaleBiology,
    mentionsMaleBiology,
    sourceLimit: id === 'acute_gastroenteritis' ? 12 : 10,
  }
}

function scoreChunkRelevance(chunk, tokens, clinicalProfile = null) {
  const normalizedHeading = normalizeLooseText(chunk.heading)
  const normalizedContent = normalizeLooseText(chunk.content)
  const normalizedHaystack = `${normalizedHeading}\n${normalizedContent}`

  let score = 0

  for (const token of tokens) {
    if (normalizedHeading.includes(token)) {
      score += 6
    }

    if (normalizedContent.includes(token)) {
      score += 2
    }
  }

  if (/\bprescricao\b|\bambulatorial\b|\bobservacao em bi\b|\bsem criterios de internacao\b/.test(normalizedHaystack)) {
    score += 6
  }

  if (/\b\d+\s*(mg|ml|g|gotas|gota|ampola|comprimido|comprimidos|envelope|envelopes|horas|hora|dias|dia)\b/.test(normalizedContent)) {
    score += 4
  }

  if (/\b(vo|ev|im|sc)\b/.test(normalizedContent)) {
    score += 3
  }

  if (/bodyexcerpt:\s*prescricao|bodyexcerpt:\s*prescricao ambulatorial|bodyexcerpt:\s*sem criterios de internacao/.test(normalizedContent)) {
    score += 8
  }

  if (/lista-inicial-modificada-min|\/ identificacao$|\/ extraidoem$|medicacoes extraidas \//.test(normalizedHeading)) {
    score -= 24
  }

  if (/^erros \//.test(normalizedHeading) || /\/ erros \//.test(normalizedHeading)) {
    score -= 28
  }

  if (/application error|campo de busca|page\.goto|savedat:|stage: garantindo tela de busca/.test(normalizedContent)) {
    score -= 26
  }

  if (/progresso extracao/.test(normalizedHeading) && !/bodyexcerpt:\s*prescricao|bodyexcerpt:\s*sem criterios de internacao/.test(normalizedContent)) {
    score -= 16
  }

  if (clinicalProfile?.id === 'acute_gastroenteritis') {
    if (/\bdiarreia aguda\b/.test(normalizedHaystack)) {
      score += 20
    }

    if (/\bgastroenterocolite infecciosa\b|\bgeca\b/.test(normalizedHaystack)) {
      score += 22
    }

    if (/\bintoxicacao alimentar\b/.test(normalizedHaystack)) {
      score += 18
    }

    if (/\bsinais de desidratacao\b|\bdesidratacao\b/.test(normalizedHaystack)) {
      score += 12
    }

    if (/\bsoro de reidratacao oral\b|\bsro\b|\bsais de reidratacao oral\b/.test(normalizedHaystack)) {
      score += 12
    }

    if (/\bdieta branda\b|\bdieta oral branda\b|\bconforme aceitacao\b|\bo jejum nao esta indicado\b/.test(normalizedHaystack)) {
      score += 10
    }

    if (/\bescopolamina\b|\bbutilbrometo\b|\bbuscopam\b/.test(normalizedHaystack)) {
      score += 10
    }

    if (/\bmetoclopramida\b|\bondansetrona\b|\bbromoprida\b|\bdramin\b/.test(normalizedHaystack)) {
      score += 8
    }

    if (/\bsaccharomyces\b|\bfloratil\b|\brepoflor\b|\bprobio/.test(normalizedHaystack)) {
      score += 8
    }

    if (/\bfrequencia evacuatoria\b|\bepisodios por dia\b|\bmuco\b|\bsangue nas fezes\b|\bdisenteria\b/.test(normalizedHaystack)) {
      score += 8
    }

    if (/\bstaphylococcus aureus\b|\bincubacao: 1 a 6 horas\b|\bbacillus cereus\b/.test(normalizedHaystack)) {
      score += 10
    }

    if (/\bdiarreia\/\s*vomitos\s*\/\s*geca\s*\/\s*dor abdominal\b/.test(normalizedHaystack)) {
      score += 18
    }
  }

  return score
}

function collectSearchRows(documentId, queryConfigs, clinicalProfile = null) {
  const mergedRows = new Map()

  for (const queryConfig of queryConfigs) {
    if (!queryConfig.query) {
      continue
    }

    const rows = searchChunksStatement.all(queryConfig.query, documentId)
    for (const row of rows) {
      const relevanceScore = scoreChunkRelevance(row, queryConfig.tokens, clinicalProfile)
      const currentRow = mergedRows.get(row.id)

      if (!currentRow || relevanceScore > currentRow.relevanceScore) {
        mergedRows.set(row.id, {
          ...row,
          relevanceScore,
        })
      }
    }
  }

  return Array.from(mergedRows.values()).sort(
    (leftRow, rightRow) => rightRow.relevanceScore - leftRow.relevanceScore,
  )
}

function collectSearchRowsAcrossDocuments(queryConfigs, clinicalProfile = null) {
  const mergedRows = new Map()

  for (const queryConfig of queryConfigs) {
    if (!queryConfig.query) {
      continue
    }

    const rows = searchAllChunksStatement.all(queryConfig.query)
    for (const row of rows) {
      const relevanceScore = scoreChunkRelevance(row, queryConfig.tokens, clinicalProfile)
      const currentRow = mergedRows.get(row.id)

      if (!currentRow || relevanceScore > currentRow.relevanceScore) {
        mergedRows.set(row.id, {
          ...row,
          relevanceScore,
        })
      }
    }
  }

  return Array.from(mergedRows.values()).sort(
    (leftRow, rightRow) => rightRow.relevanceScore - leftRow.relevanceScore,
  )
}

function searchRankedRows(documentId, query, tokens, clinicalProfile = null) {
  if (!query) {
    return []
  }

  return searchChunksStatement
    .all(query, documentId)
    .map((row) => ({
      ...row,
      relevanceScore: scoreChunkRelevance(row, tokens, clinicalProfile),
    }))
    .sort((leftRow, rightRow) => rightRow.relevanceScore - leftRow.relevanceScore)
}

function searchRankedRowsAcrossDocuments(query, tokens, clinicalProfile = null) {
  if (!query) {
    return []
  }

  return searchAllChunksStatement
    .all(query)
    .map((row) => ({
      ...row,
      relevanceScore: scoreChunkRelevance(row, tokens, clinicalProfile),
    }))
    .sort((leftRow, rightRow) => rightRow.relevanceScore - leftRow.relevanceScore)
}

function appendUniqueRows(
  targetRows,
  selectedRowIds,
  rows,
  maxItems,
  matchers = [],
  minRelevanceScore = Number.NEGATIVE_INFINITY,
) {
  let addedItems = 0

  for (const row of rows) {
    if (selectedRowIds.has(row.id)) {
      continue
    }

    if ((row.relevanceScore ?? 0) < minRelevanceScore) {
      continue
    }

    if (matchers.length) {
      const haystack = `${row.heading}\n${row.content}`
      const matchesSomePattern = matchers.some((matcher) => matcher.test(haystack))
      if (!matchesSomePattern) {
        continue
      }
    }

    targetRows.push(row)
    selectedRowIds.add(row.id)
    addedItems += 1

    if (addedItems >= maxItems) {
      break
    }
  }
}

function legacyGetRelevantChunks(documentId, message) {
  const searchTokens = getSearchTokens(message)
  const primaryQueryConfigs = [
    {
      query: buildSearchQuery(searchTokens, 'strict'),
      tokens: searchTokens,
    },
    {
      query: buildSearchQuery(searchTokens, 'broad'),
      tokens: searchTokens,
    },
  ]

  const primaryRows = collectSearchRows(documentId, primaryQueryConfigs)
  const selectedRows = []
  const selectedRowIds = new Set()
  appendUniqueRows(selectedRows, selectedRowIds, primaryRows, 3)

  const hasPainSignal = searchTokens.some((token) => ['dor', 'ardencia', 'queimacao'].includes(token))
  const hasRespiratorySignal = searchTokens.some((token) => ['tosse', 'coriza'].includes(token))
  const hasScorpionSignal = searchTokens.some((token) =>
    ['escorpiao', 'escorpionico', 'picada'].includes(token),
  )

  if (hasScorpionSignal) {
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      searchRankedRows(documentId, 'escorpiao observacao criancas', [
        ...searchTokens,
        'observacao',
        'criancas',
      ]),
      2,
    )
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      searchRankedRows(documentId, 'soro antiescorpionico escorpiao', [
        ...searchTokens,
        'soro',
        'antiescorpionico',
        'escorpiao',
      ]),
      1,
    )
  }

  if (hasPainSignal) {
    const analgesiaRows = [
      ...searchRankedRows(documentId, '15 25 mg kg dipirona', [...searchTokens, 'dipirona', 'kg']),
      ...searchRankedRows(documentId, '20 25 mg kg dipirona', [...searchTokens, 'dipirona', 'kg']),
    ].sort((leftRow, rightRow) => rightRow.relevanceScore - leftRow.relevanceScore)

    appendUniqueRows(selectedRows, selectedRowIds, analgesiaRows, 1, [
      /Pediatria/i,
      /Crianc/i,
      /Bronquiolite/i,
      /V[oô]mitos em Crian[cç]as/i,
      /Linfangite/i,
      /Crises Falc/i,
    ])
  }

  if (hasRespiratorySignal) {
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      searchRankedRows(documentId, 'mel tosse', [...searchTokens, 'mel', 'tosse']),
      1,
      [/Resfriado Comum em Pediatria/i, /Tosse/i],
    )
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      searchRankedRows(documentId, '5 20 mL cada narina SF', [
        ...searchTokens,
        'sf',
        'narina',
      ]),
      1,
      [/Bronquiolite/i, /Resfriado Comum/i, /Corpo Estranho Nasal/i],
    )
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      searchRankedRows(documentId, 'resfriado comum pediatria', [
        ...searchTokens,
        'resfriado',
        'pediatria',
      ]),
      1,
      [/Resfriado Comum em Pediatria/i],
    )
  }

  if (selectedRows.length < 10) {
    appendUniqueRows(selectedRows, selectedRowIds, primaryRows, 10 - selectedRows.length)
  }

  if (selectedRows.length) {
    return selectedRows.slice(0, 10)
  }

  return fallbackChunksStatement.all(documentId)
}

function legacyGetRelevantChunksAcrossDocuments(message) {
  const searchTokens = getSearchTokens(message)
  const primaryQueryConfigs = [
    {
      query: buildSearchQuery(searchTokens, 'strict'),
      tokens: searchTokens,
    },
    {
      query: buildSearchQuery(searchTokens, 'broad'),
      tokens: searchTokens,
    },
  ]

  const primaryRows = collectSearchRowsAcrossDocuments(primaryQueryConfigs)
  const selectedRows = []
  const selectedRowIds = new Set()
  appendUniqueRows(selectedRows, selectedRowIds, primaryRows, 3)

  const hasPainSignal = searchTokens.some((token) => ['dor', 'ardencia', 'queimacao'].includes(token))
  const hasRespiratorySignal = searchTokens.some((token) => ['tosse', 'coriza'].includes(token))
  const hasScorpionSignal = searchTokens.some((token) =>
    ['escorpiao', 'escorpionico', 'picada'].includes(token),
  )

  if (hasScorpionSignal) {
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      searchRankedRowsAcrossDocuments('escorpiao observacao criancas', [
        ...searchTokens,
        'observacao',
        'criancas',
      ]),
      2,
    )
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      searchRankedRowsAcrossDocuments('soro antiescorpionico escorpiao', [
        ...searchTokens,
        'soro',
        'antiescorpionico',
        'escorpiao',
      ]),
      1,
    )
  }

  if (hasPainSignal) {
    const analgesiaRows = [
      ...searchRankedRowsAcrossDocuments('15 25 mg kg dipirona', [...searchTokens, 'dipirona', 'kg']),
      ...searchRankedRowsAcrossDocuments('20 25 mg kg dipirona', [...searchTokens, 'dipirona', 'kg']),
    ].sort((leftRow, rightRow) => rightRow.relevanceScore - leftRow.relevanceScore)

    appendUniqueRows(selectedRows, selectedRowIds, analgesiaRows, 1, [
      /Pediatria/i,
      /Crianc/i,
      /Bronquiolite/i,
      /V[oô]mitos em Crian[cç]as/i,
      /Linfangite/i,
      /Crises Falc/i,
    ])
  }

  if (hasRespiratorySignal) {
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      searchRankedRowsAcrossDocuments('mel tosse', [...searchTokens, 'mel', 'tosse']),
      1,
      [/Resfriado Comum em Pediatria/i, /Tosse/i],
    )
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      searchRankedRowsAcrossDocuments('5 20 mL cada narina SF', [
        ...searchTokens,
        'sf',
        'narina',
      ]),
      1,
      [/Bronquiolite/i, /Resfriado Comum/i, /Corpo Estranho Nasal/i],
    )
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      searchRankedRowsAcrossDocuments('resfriado comum pediatria', [
        ...searchTokens,
        'resfriado',
        'pediatria',
      ]),
      1,
      [/Resfriado Comum em Pediatria/i],
    )
  }

  if (selectedRows.length < 10) {
    appendUniqueRows(selectedRows, selectedRowIds, primaryRows, 10 - selectedRows.length)
  }

  if (selectedRows.length) {
    return selectedRows.slice(0, 10)
  }

  return fallbackAllChunksStatement.all()
}

function buildPrimaryQueryConfigs(searchTokens) {
  return [
    {
      query: buildSearchQuery(searchTokens, 'strict'),
      tokens: searchTokens,
    },
    {
      query: buildSearchQuery(searchTokens, 'broad'),
      tokens: searchTokens,
    },
  ]
}

function appendProfileQueryConfigs(selectedRows, selectedRowIds, searchRows, clinicalProfile) {
  const { searchTokens } = clinicalProfile
  const queryConfigs = []

  if (clinicalProfile.hasScorpionSignal) {
    queryConfigs.push(
      {
        query: 'escorpiao observacao criancas',
        tokens: [...searchTokens, 'observacao', 'criancas'],
        maxItems: 2,
        minRelevanceScore: 8,
      },
      {
        query: 'soro antiescorpionico escorpiao',
        tokens: [...searchTokens, 'soro', 'antiescorpionico', 'escorpiao'],
        maxItems: 1,
        minRelevanceScore: 8,
      },
    )
  }

  if (clinicalProfile.hasDiarrheaSignal) {
    queryConfigs.push(
      {
        query: 'diarreia aguda',
        tokens: [...searchTokens, 'diarreia', 'aguda'],
        maxItems: 2,
        matchers: [/Diarreia Aguda/i],
        minRelevanceScore: 10,
      },
      {
        query: 'gastroenterocolite infecciosa geca',
        tokens: [...searchTokens, 'gastroenterocolite', 'infecciosa', 'geca'],
        maxItems: 3,
        matchers: [/Gastroenterocolite Infecciosa \(Geca\)/i],
        minRelevanceScore: 10,
      },
      {
        query: 'intoxicacao alimentar diarreia',
        tokens: [...searchTokens, 'intoxicacao', 'alimentar', 'diarreia'],
        maxItems: 1,
        matchers: [/Intoxica[cç][aã]o Alimentar/i, /Sem Crit[eé]rios de Interna[cç][aã]o/i],
        minRelevanceScore: 8,
      },
      {
        query: 'sinais de desidratacao diarreia',
        tokens: [...searchTokens, 'desidratacao', 'diarreia'],
        maxItems: 1,
        matchers: [/Sinais de desidrata/i, /Diarreia Aguda/i, /Gastroenterocolite Infecciosa \(Geca\)/i],
        minRelevanceScore: 8,
      },
      {
        query: 'frequencia evacuatoria 3 episodios por dia',
        tokens: [...searchTokens, 'frequencia', 'evacuatoria', 'episodios'],
        maxItems: 1,
        matchers: [/frequ[eê]ncia evacuat[oó]ria/i, /Diarreia Aguda/i],
        minRelevanceScore: 8,
      },
      {
        query: 'incubacao 1 6 horas diarreia',
        tokens: [...searchTokens, 'incubacao', 'horas', 'staphylococcus'],
        maxItems: 1,
        matchers: [/Staphylococcus aureus/i, /Incuba[cç][aã]o: 1 a 6 horas/i, /Intoxica[cç][aã]o Alimentar/i, /Diarreia Aguda/i],
        minRelevanceScore: 8,
      },
      {
        query: 'soro de reidratacao oral diarreia',
        tokens: [...searchTokens, 'soro', 'reidratacao', 'oral'],
        maxItems: 1,
        matchers: [/Soro de reidrata[cç][aã]o oral/i, /Gastroenterite Aguda/i, /Gastroenterocolite Infecciosa \(Geca\)/i],
        minRelevanceScore: 8,
      },
      {
        query: 'diarreia vomitos geca dor abdominal',
        tokens: [...searchTokens, 'diarreia', 'vomitos', 'geca', 'abdominal', 'escopolamina'],
        maxItems: 1,
        matchers: [/Diarreia\/\s*V[oô]mitos\s*\/\s*Geca\s*\/\s*Dor Abdominal/i, /Escopolamina/i, /Soro de reidrata[cç][aã]o oral/i],
        minRelevanceScore: 6,
      },
      {
        query: 'saccharomyces boulardii diarreia',
        tokens: [...searchTokens, 'saccharomyces', 'boulardii', 'diarreia'],
        maxItems: 1,
        matchers: [/Saccharomyces/i, /Floratil/i, /Repoflor/i, /Diarreia Aguda/i, /Intoxica[cç][aã]o Alimentar/i, /Gastroenterocolite Infecciosa \(Geca\)/i],
        minRelevanceScore: 6,
      },
      {
        query: 'ondansetrona 4 mg diarreia vomitos',
        tokens: [...searchTokens, 'ondansetrona', 'vomitos', 'diarreia'],
        maxItems: 1,
        matchers: [/Ondansetrona/i, /Metoclopramida/i, /Bromoprida/i, /Dramin/i, /Diarreia Aguda/i, /Gastroenterocolite Infecciosa \(Geca\)/i],
        minRelevanceScore: 6,
      },
    )
  }

  if (clinicalProfile.hasPainSignal && !clinicalProfile.hasDiarrheaSignal) {
    queryConfigs.push({
      query: '15 25 mg kg dipirona',
      tokens: [...searchTokens, 'dipirona', 'kg'],
      maxItems: 1,
      matchers: [/Pediatria/i, /Crianc/i, /Bronquiolite/i, /Vomitos em Crian/i, /Linfangite/i, /Crises Falc/i],
      minRelevanceScore: 8,
    })
  }

  if (clinicalProfile.hasRespiratorySignal) {
    queryConfigs.push(
      {
        query: 'mel tosse',
        tokens: [...searchTokens, 'mel', 'tosse'],
        maxItems: 1,
        matchers: [/Resfriado Comum em Pediatria/i, /Tosse/i],
        minRelevanceScore: 8,
      },
      {
        query: '5 20 mL cada narina SF',
        tokens: [...searchTokens, 'sf', 'narina'],
        maxItems: 1,
        matchers: [/Bronquiolite/i, /Resfriado Comum/i, /Corpo Estranho Nasal/i],
        minRelevanceScore: 8,
      },
      {
        query: 'resfriado comum pediatria',
        tokens: [...searchTokens, 'resfriado', 'pediatria'],
        maxItems: 1,
        matchers: [/Resfriado Comum em Pediatria/i],
        minRelevanceScore: 8,
      },
    )
  }

  for (const queryConfig of queryConfigs) {
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      searchRows(queryConfig.query, queryConfig.tokens, clinicalProfile),
      queryConfig.maxItems,
      queryConfig.matchers ?? [],
      queryConfig.minRelevanceScore ?? Number.NEGATIVE_INFINITY,
    )
  }
}

function selectRelevantChunks(message, options) {
  const clinicalProfile = detectClinicalProfile(message)
  const primaryRows = options.collectPrimaryRows(
    buildPrimaryQueryConfigs(clinicalProfile.searchTokens),
    clinicalProfile,
  )
  const selectedRows = []
  const selectedRowIds = new Set()
  const initialPrimaryLimit = clinicalProfile.id === 'acute_gastroenteritis' ? 0 : 3

  if (initialPrimaryLimit > 0) {
    appendUniqueRows(selectedRows, selectedRowIds, primaryRows, initialPrimaryLimit)
  }

  appendProfileQueryConfigs(selectedRows, selectedRowIds, options.searchRows, clinicalProfile)

  if (selectedRows.length < clinicalProfile.sourceLimit) {
    appendUniqueRows(
      selectedRows,
      selectedRowIds,
      primaryRows,
      clinicalProfile.sourceLimit - selectedRows.length,
      [],
      4,
    )
  }

  if (selectedRows.length) {
    return selectedRows.slice(0, clinicalProfile.sourceLimit)
  }

  return options.fallbackRows()
}

function getRelevantChunks(documentId, message) {
  return selectRelevantChunks(message, {
    collectPrimaryRows: (queryConfigs, clinicalProfile) =>
      collectSearchRows(documentId, queryConfigs, clinicalProfile),
    searchRows: (query, tokens, clinicalProfile) =>
      searchRankedRows(documentId, query, tokens, clinicalProfile),
    fallbackRows: () => fallbackChunksStatement.all(documentId),
  })
}

function getRelevantChunksAcrossDocuments(message) {
  return selectRelevantChunks(message, {
    collectPrimaryRows: (queryConfigs, clinicalProfile) =>
      collectSearchRowsAcrossDocuments(queryConfigs, clinicalProfile),
    searchRows: (query, tokens, clinicalProfile) =>
      searchRankedRowsAcrossDocuments(query, tokens, clinicalProfile),
    fallbackRows: () => fallbackAllChunksStatement.all(),
  })
}

function getMimeType(filePath) {
  const extension = path.extname(filePath).toLowerCase()

  switch (extension) {
    case '.html':
      return 'text/html; charset=utf-8'
    case '.js':
      return 'text/javascript; charset=utf-8'
    case '.css':
      return 'text/css; charset=utf-8'
    case '.json':
      return 'application/json; charset=utf-8'
    case '.svg':
      return 'image/svg+xml'
    case '.png':
      return 'image/png'
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg'
    case '.webmanifest':
      return 'application/manifest+json; charset=utf-8'
    case '.ico':
      return 'image/x-icon'
    default:
      return 'application/octet-stream'
  }
}

function resolveStaticFile(requestPath) {
  const safePath = requestPath === '/' ? '/index.html' : requestPath
  const normalized = path.normalize(safePath).replace(/^(\.\.[/\\])+/, '')
  const candidate = path.join(distDir, normalized.replace(/^[/\\]+/, ''))

  if (!candidate.startsWith(distDir)) {
    return null
  }

  if (existsSync(candidate) && statSync(candidate).isFile()) {
    return candidate
  }

  const fallback = path.join(distDir, 'index.html')
  return existsSync(fallback) ? fallback : null
}

async function serveStaticAsset(req, res, requestPath) {
  const filePath = resolveStaticFile(requestPath)

  if (!filePath) {
    return text(res, 404, 'Build do frontend nao encontrado. Rode npm run build primeiro.')
  }

  const fileStats = await fs.stat(filePath)
  res.writeHead(200, {
    'Content-Type': getMimeType(filePath),
    'Content-Length': fileStats.size,
  })

  if (req.method === 'HEAD') {
    res.end()
    return
  }

  createReadStream(filePath).pipe(res)
}

async function handleDocumentUpload(req, res) {
  const filenameHeader = decodeFilename(req.headers['x-upload-filename'])
  const filename = sanitizeFilename(filenameHeader)

  if (!filename.toLowerCase().endsWith('.md')) {
    return json(res, 400, { error: 'Envie apenas arquivos .md.' })
  }

  const rawBody = await readRequestBody(req, maxUploadBytes)
  const markdownText = normalizeMarkdown(rawBody.toString('utf-8'))

  if (!markdownText) {
    return json(res, 400, { error: 'O arquivo enviado esta vazio.' })
  }

  const documentId = randomUUID()
  const uploadedAt = new Date().toISOString()
  const excerpt = extractExcerpt(markdownText)
  const chunks = createMarkdownChunks(markdownText)

  if (!chunks.length) {
    return json(res, 400, { error: 'Nao foi possivel gerar trechos pesquisaveis para este markdown.' })
  }

  database.exec('BEGIN IMMEDIATE')

  try {
    insertDocumentStatement.run(
      documentId,
      filename,
      rawBody.length,
      uploadedAt,
      excerpt,
      chunks.length,
    )

    for (const chunk of chunks) {
      insertChunkStatement.run(chunk.id, documentId, chunk.index, chunk.heading, chunk.content)
      insertChunkFtsStatement.run(chunk.id, documentId, chunk.heading, chunk.content)
    }

    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }

  return json(res, 201, {
    document: {
      id: documentId,
      filename,
      byteSize: rawBody.length,
      uploadedAt,
      excerpt,
      chunkCount: chunks.length,
    },
  })
}

async function handleDeleteDocument(res, documentId) {
  const existing = getDocumentStatement.get(documentId)
  if (!existing) {
    return json(res, 404, { error: 'Base nao encontrada.' })
  }

  database.exec('BEGIN IMMEDIATE')

  try {
    deleteChunkFtsRowsStatement.run(documentId)
    deleteChunkRowsStatement.run(documentId)
    deleteDocumentStatement.run(documentId)
    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }

  return json(res, 200, { success: true })
}

async function handleUserRegister(req, res) {
  const bodyBuffer = await readRequestBody(req, maxChatBodyBytes)
  const body = JSON.parse(bodyBuffer.toString('utf-8'))
  const { login, password } = validateUserCredentials(body.login, body.password)

  const existingUser = getUserByLoginStatement.get(login)
  if (existingUser) {
    return json(res, 409, { error: 'Esse login ja esta em uso.' })
  }

  const userId = randomUUID()
  const createdAt = new Date().toISOString()
  const { passwordHash, passwordSalt } = hashPassword(password)
  insertUserStatement.run(userId, login, passwordHash, passwordSalt, createdAt)
  createUserSession(res, userId)

  return json(res, 201, {
    user: {
      id: userId,
      login,
      createdAt,
    },
  })
}

async function handleUserLogin(req, res) {
  const bodyBuffer = await readRequestBody(req, maxChatBodyBytes)
  const body = JSON.parse(bodyBuffer.toString('utf-8'))
  const { login, password } = validateUserCredentials(body.login, body.password)
  const user = getUserByLoginStatement.get(login)

  if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
    return json(res, 401, { error: 'Login ou senha invalidos.' })
  }

  createUserSession(res, user.id)

  return json(res, 200, {
    user: {
      id: user.id,
      login: user.login,
      createdAt: user.createdAt,
    },
  })
}

function handleUserLogout(req, res) {
  const sessionId = parseCookies(req.headers.cookie)[userSessionCookieName]
  if (sessionId) {
    deleteUserSessionStatement.run(sessionId)
  }

  clearUserSession(res)
  return json(res, 200, { success: true })
}

async function handleAdminLogin(req, res) {
  const bodyBuffer = await readRequestBody(req, maxChatBodyBytes)
  const body = JSON.parse(bodyBuffer.toString('utf-8'))
  const password = typeof body.password === 'string' ? body.password : ''

  if (password !== adminPassword) {
    return json(res, 401, { error: 'Senha do servidor invalida.' })
  }

  const sessionId = randomUUID()
  adminSessions.set(sessionId, {
    createdAt: Date.now(),
  })

  setCookie(
    res,
    `${adminSessionCookieName}=${sessionId}; ${cookieBaseAttributes}; Max-Age=${60 * 60 * 12}`,
  )

  return json(res, 200, {
    success: true,
  })
}

function handleAdminLogout(res, sessionId) {
  if (sessionId) {
    adminSessions.delete(sessionId)
  }

  clearAdminSession(res)
  return json(res, 200, { success: true })
}

function extractResponseText(payload) {
  if (typeof payload.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text.trim()
  }

  const textParts = []
  for (const outputItem of payload.output ?? []) {
    for (const contentItem of outputItem.content ?? []) {
      if (contentItem.type === 'output_text' && typeof contentItem.text === 'string') {
        textParts.push(contentItem.text)
      }
    }
  }

  return textParts.join('\n').trim()
}

const requiredStructuredSections = [
  'hypotheses',
  'alerts',
  'soap',
  'unitPrescription',
  'homePrescription',
  'admission',
  'examsNotifications',
  'attestation',
  'dischargeGuidance',
  'technicalNotes',
]

const prohibitedPrescriptionRules = [
  { pattern: /\bSE NECESSARIO\b/i, label: 'se necessario' },
  { pattern: /\bA CRITERIO\b/i, label: 'a criterio' },
  { pattern: /\bCONSIDERAR\b/i, label: 'considerar' },
  { pattern: /\bAVALIAR\b/i, label: 'avaliar' },
  { pattern: /\bPODE SER\b/i, label: 'pode ser' },
  { pattern: /\bCONFORME NECESSIDADE\b/i, label: 'conforme necessidade' },
]

const clinicalJsonSkeleton = JSON.stringify(
  {
    hypotheses: [{ text: '...', citations: ['caso', '1'] }],
    alerts: [{ text: '...', citations: ['caso', '1'] }],
    soap: {
      history: { text: '...', citations: ['caso', '1'] },
      exam: { text: '...', citations: ['caso', 'estimativa', '1'] },
      assessment: { text: '...', citations: ['1', '2'] },
      plan: { text: '...', citations: ['1', '2'] },
    },
    unitPrescription: [{ text: '...', citations: ['1', '2'] }],
    homePrescription: [{ text: '...', citations: ['1', '2'] }],
    admission: {
      status: { text: 'NAO NECESSARIO', citations: ['1', '2'] },
      report: { text: '...', citations: ['caso', '1', '2'] },
      hospitalPrescription: [{ text: '...', citations: ['1', '2'] }],
    },
    examsNotifications: [{ text: '...', citations: ['1', '2'] }],
    attestation: [{ text: '...', citations: ['1', '2'] }],
    dischargeGuidance: [{ text: '...', citations: ['1', '2'] }],
    technicalNotes: [{ text: '...', citations: ['1', '2'] }],
  },
  null,
  2,
)

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function stripCodeFence(answer) {
  return answer
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
}

function parseClinicalPayload(answer) {
  const normalized = stripCodeFence(answer)
  const firstBraceIndex = normalized.indexOf('{')
  const lastBraceIndex = normalized.lastIndexOf('}')

  if (firstBraceIndex === -1 || lastBraceIndex === -1 || lastBraceIndex < firstBraceIndex) {
    throw new Error('A resposta da IA nao retornou um objeto JSON completo.')
  }

  return JSON.parse(normalized.slice(firstBraceIndex, lastBraceIndex + 1))
}

function normalizeCitationToken(citation) {
  if (typeof citation !== 'string' && typeof citation !== 'number') {
    return ''
  }

  return String(citation)
    .trim()
    .replace(/^\[/, '')
    .replace(/\]$/, '')
    .toLowerCase()
}

function normalizeClinicalEntry(entry) {
  if (!isPlainObject(entry)) {
    return {
      text: '',
      citations: [],
    }
  }

  return {
    text:
      typeof entry.text === 'string'
        ? entry.text
            .replace(/\s+/g, ' ')
            .replace(/\bacidente of[ií]dico por escorpi[aã]o\b/gi, 'acidente por picada de escorpiao')
            .replace(/\bof[ií]dico por escorpi[aã]o\b/gi, 'por escorpiao')
            .trim()
        : '',
    citations: Array.isArray(entry.citations)
      ? entry.citations.map(normalizeCitationToken).filter(Boolean)
      : [],
  }
}

function stripVisibleCitations(text) {
  return String(text ?? '')
    .replace(/\s*\[(?:[^[\]]+)\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function stripOuterQuotes(text) {
  return String(text ?? '')
    .trim()
    .replace(/^"+|"+$/g, '')
    .trim()
}

function formatCitationList(citations) {
  return `[${citations.join(',')}]`
}

function formatCleanBullet(entry, prefix = '- ') {
  const normalizedText = stripVisibleCitations(normalizeClinicalEntry(entry).text)
  return normalizedText ? `${prefix}${normalizedText}` : ''
}

function formatAlertLine(entry) {
  const normalizedText = stripVisibleCitations(normalizeClinicalEntry(entry).text).replace(/^⚠️\s*/u, '')
  return normalizedText ? `⚠️ ${normalizedText}` : ''
}

function formatClinicalField(label, entry) {
  const normalizedText = stripOuterQuotes(stripVisibleCitations(normalizeClinicalEntry(entry).text))
  return `${label}: ${normalizedText}`.trim()
}

function formatPrescriptionLine(entry) {
  const normalizedText = stripVisibleCitations(normalizeClinicalEntry(entry).text)
  return normalizedText ? normalizedText.toUpperCase() : ''
}

function formatPlainLine(entry, prefix = '') {
  const normalizedText = stripOuterQuotes(stripVisibleCitations(normalizeClinicalEntry(entry).text))
  return normalizedText ? `${prefix}${normalizedText}` : ''
}

function formatNumberedList(items) {
  return items.map((item, index) => `${index + 1}. ${item}`)
}

function sanitizePrescriptionText(text) {
  let sanitizedText = text
    .replace(/\brespirat[oó]rio ou cardiovascular\b/gi, 'cardiorrespiratorio')
    .replace(/\bpuro ou [^,.;]+/gi, 'puro')
    .replace(/\bmeia a uma colher de ch[aá]\b/gi, 'meia colher de cha')
    .replace(/\b0,?5 a 1 colher de ch[aá]\b/gi, '0,5 colher de cha')

  if (/mel/i.test(sanitizedText)) {
    sanitizedText = sanitizedText.replace(/\bou\b/gi, 'e')
  }

  return sanitizedText
}

function sanitizePrescriptionEntries(entries) {
  if (!Array.isArray(entries)) {
    return entries
  }

  return entries.map((entry) => {
    const normalizedEntry = normalizeClinicalEntry(entry)
    return {
      text: sanitizePrescriptionText(normalizedEntry.text),
      citations: normalizedEntry.citations,
    }
  })
}

function sanitizeClinicalPayload(payload, clinicalProfile = null) {
  if (!isPlainObject(payload) || !isPlainObject(payload.admission)) {
    return payload
  }

  const sanitizedHistory = normalizeClinicalEntry(payload.soap?.history).text
  const normalizedSanitizedHistory = normalizeLooseText(sanitizedHistory)
  const shouldNeutralizeSexInHistory =
    clinicalProfile &&
    !clinicalProfile.mentionsFemaleBiology &&
    !clinicalProfile.mentionsMaleBiology &&
    /\b(paciente masculino|paciente feminina|paciente feminino)\b/.test(
      normalizedSanitizedHistory,
    )

  const neutralizedHistoryText = shouldNeutralizeSexInHistory
    ? sanitizedHistory.replace(
        /\bPaciente\s+(masculino|feminino|feminina)\b/i,
        'Paciente adulto, sexo nao informado',
      )
    : sanitizedHistory

  return {
    ...payload,
    unitPrescription: sanitizePrescriptionEntries(payload.unitPrescription),
    homePrescription: sanitizePrescriptionEntries(payload.homePrescription),
    soap: {
      ...payload.soap,
      history: {
        ...payload.soap.history,
        text: neutralizedHistoryText || sanitizeClinicalEntry(payload.soap?.history).text,
      },
    },
    admission: {
      ...payload.admission,
      hospitalPrescription: sanitizePrescriptionEntries(payload.admission.hospitalPrescription),
    },
  }
}

function collectClinicalAnswerValidationErrors(answer) {
  void answer
  return []
  /*

  const missingSections = requiredClinicalSections.filter((sectionTitle) => !normalizedAnswer.includes(sectionTitle))
  if (missingSections.length) {
    validationErrors.push(`Faltam secoes obrigatorias: ${missingSections.join(', ')}`)
  }

  const citationMatches = answer.match(/\[(?:\d+(?:\s*,\s*\d+)*)\]|\[(?:caso|estimativa)\]/gi) ?? []
  if (citationMatches.length < 10) {
    validationErrors.push('A resposta precisa de mais citacoes no formato [1], [2], [1,2], [caso] ou [estimativa].')
  }

  const linesWithoutCitation = answer
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => {
      if (line === 'HIPOTESES DIAGNOSTICAS') {
        return false
      }

      if (/^\d+\.\s/.test(line)) {
        return false
      }

      if (
        line === 'PRESCRICAO HOSPITALAR (OBSERVACAO EM BI):' ||
        line === 'PRESCRIÇÃO HOSPITALAR (OBSERVAÇÃO EM BI):'
      ) {
        return false
      }

      return !/\[(?:\d+(?:\s*,\s*\d+)*)\]|\[(?:caso|estimativa)\]/i.test(line)
    })

  if (linesWithoutCitation.length) {
    validationErrors.push(
      `Existem linhas sem citacao obrigatoria, por exemplo: ${linesWithoutCitation.slice(0, 4).join(' / ')}`,
    )
  }

  for (const [startMarker, endMarker] of prescriptionSectionBoundaries) {
    const normalizedSection = extractNormalizedSection(normalizedAnswer, startMarker, endMarker)
    if (!normalizedSection) {
      continue
    }

    if (/\bOU\b/.test(normalizedSection)) {
      validationErrors.push(`A secao "${startMarker}" contem o termo proibido "ou".`)
    }

    if (/\bSE NECESSARIO\b/.test(normalizedSection)) {
      validationErrors.push(`A secao "${startMarker}" contem o termo proibido "se necessario".`)
    }

    if (/\bA CRITERIO\b/.test(normalizedSection)) {
      validationErrors.push(`A secao "${startMarker}" contem o termo proibido "a criterio".`)
    }

    if (/\bCONSIDERAR\b/.test(normalizedSection)) {
      validationErrors.push(`A secao "${startMarker}" contem o termo proibido "considerar".`)
    }

    if (/\bCONFORME NECESSIDADE\b/.test(normalizedSection)) {
      validationErrors.push(`A secao "${startMarker}" contem o termo proibido "conforme necessidade".`)
    }
  }

  return validationErrors
  */
}

function collectStructuredEntries(payload) {
  if (!isPlainObject(payload) || !isPlainObject(payload.soap) || !isPlainObject(payload.admission)) {
    return []
  }

  const entries = []
  const appendArrayEntries = (sectionName, value) => {
    if (!Array.isArray(value)) {
      return
    }

    value.forEach((entry, index) => {
      entries.push([`${sectionName}[${index}]`, normalizeClinicalEntry(entry)])
    })
  }

  appendArrayEntries('hypotheses', payload.hypotheses)
  appendArrayEntries('alerts', payload.alerts)
  entries.push(['soap.history', normalizeClinicalEntry(payload.soap.history)])
  entries.push(['soap.exam', normalizeClinicalEntry(payload.soap.exam)])
  entries.push(['soap.assessment', normalizeClinicalEntry(payload.soap.assessment)])
  entries.push(['soap.plan', normalizeClinicalEntry(payload.soap.plan)])
  appendArrayEntries('unitPrescription', payload.unitPrescription)
  appendArrayEntries('homePrescription', payload.homePrescription)
  entries.push(['admission.status', normalizeClinicalEntry(payload.admission.status)])
  entries.push(['admission.report', normalizeClinicalEntry(payload.admission.report)])
  appendArrayEntries('admission.hospitalPrescription', payload.admission.hospitalPrescription)
  appendArrayEntries('examsNotifications', payload.examsNotifications)
  appendArrayEntries('attestation', payload.attestation)
  appendArrayEntries('dischargeGuidance', payload.dischargeGuidance)
  appendArrayEntries('technicalNotes', payload.technicalNotes)

  return entries
}

function joinClinicalEntryTexts(entries) {
  if (!Array.isArray(entries)) {
    return ''
  }

  return entries.map((entry) => normalizeClinicalEntry(entry).text).join(' ')
}

function buildSourceEvidence(clinicalProfile, sourceText) {
  const normalizedSourceText = normalizeLooseText(sourceText)

  return {
    clinicalProfileId: clinicalProfile.id,
    hasOrs:
      normalizedSourceText.includes('soro de reidratacao oral') ||
      normalizedSourceText.includes('sais de reidratacao oral') ||
      normalizedSourceText.includes(' sro '),
    hasAntispasmodic:
      normalizedSourceText.includes('escopolamina') ||
      normalizedSourceText.includes('butilbrometo') ||
      normalizedSourceText.includes('buscopam'),
    hasAntiemetic:
      normalizedSourceText.includes('ondansetrona') ||
      normalizedSourceText.includes('metoclopramida') ||
      normalizedSourceText.includes('bromoprida') ||
      normalizedSourceText.includes('dramin'),
    hasProbiotic:
      normalizedSourceText.includes('saccharomyces') ||
      normalizedSourceText.includes('floratil') ||
      normalizedSourceText.includes('repoflor') ||
      normalizedSourceText.includes('probiot'),
    hasDietPlan:
      normalizedSourceText.includes('dieta branda') ||
      normalizedSourceText.includes('dieta oral branda') ||
      normalizedSourceText.includes('conforme aceitacao'),
    hasDehydrationWarnings:
      normalizedSourceText.includes('sinais de desidratacao') ||
      normalizedSourceText.includes('desidratacao'),
    hasStoolCharacterization:
      normalizedSourceText.includes('sangue') ||
      normalizedSourceText.includes('muco') ||
      normalizedSourceText.includes('disenteria'),
    hasFoodTiming:
      normalizedSourceText.includes('staphylococcus aureus') ||
      normalizedSourceText.includes('bacillus cereus') ||
      normalizedSourceText.includes('incubacao: 1 a 6 horas'),
  }
}

function buildProfileGenerationDirectives(clinicalProfile, sourceEvidence) {
  const directives = []

  if (clinicalProfile.id === 'acute_gastroenteritis') {
    directives.push(
      'Monte a nota no estilo de UPA com alertas especificos, SOAP sintetico e prescricoes prontas para copiar.',
    )
    directives.push(
      'Nos alerts, priorize sinais de desidratacao, caracteristicas das fezes, frequencia evacuatoria e red flags antes das condutas.',
    )
    directives.push(
      'Se o sexo biologico nao estiver claro no caso, inclua explicitamente um alerta com a ideia de "SEXO DO PACIENTE / POSSIBILIDADE DE GRAVIDEZ" antes de prescrever medicamentos.',
    )
    directives.push(
      'Se o sexo nao estiver informado no caso, nao invente masculino ou feminino na HDA; use formulacao neutra como "paciente adulto, sexo nao informado".',
    )
    directives.push(
      'Quando sinais vitais nao vierem no caso, nao invente numeros; deixe em soap.exam que PA, FC, FR, SatO2 e temperatura precisam ser aferidos imediatamente.',
    )

    if (clinicalProfile.hasFoodExposureSignal) {
      directives.push(
        'Com alimento suspeito relatado, comente a compatibilidade temporal entre a ingestao e o inicio dos sintomas nos alerts e nas notas tecnicas.',
      )
    }

    if (clinicalProfile.hasTemporalConflictBetweenFoodAndSymptoms) {
      directives.push(
        'Ha conflito temporal entre a duracao dos sintomas e a ingestao do alimento suspeito. Deixe explicito que os sintomas precedem o alimento e que isso enfraquece relacao causal direta.',
      )
    }

    if (sourceEvidence.hasOrs) {
      directives.push(
        'Use a base para transformar hidratacao oral em prescricao pronta com SRO na homePrescription quando houver suporte literal.',
      )
    }

    if (sourceEvidence.hasAntispasmodic) {
      directives.push(
        'Se a base trouxer escopolamina, butilbrometo ou equivalente, inclua linha pronta tambem na homePrescription quando houver dor abdominal no caso.',
      )
    }

    if (sourceEvidence.hasProbiotic) {
      directives.push(
        'Se a base trouxer Saccharomyces boulardii ou probiotico equivalente, inclua isso na prescricao para casa com posologia pronta.',
      )
    }

    if (sourceEvidence.hasDietPlan) {
      directives.push(
        'Converta dieta branda, reintroducao alimentar e restricoes alimentares em orientacao objetiva de alta.',
      )
    }
  }

  return directives
}

function collectProfileSpecificValidationErrors(payload, clinicalProfile, sourceEvidence) {
  const validationErrors = []

  if (clinicalProfile.id !== 'acute_gastroenteritis') {
    return validationErrors
  }

  const alertsText = normalizeLooseText(joinClinicalEntryTexts(payload.alerts))
  const unitPrescriptionText = normalizeLooseText(joinClinicalEntryTexts(payload.unitPrescription))
  const homePrescriptionText = normalizeLooseText(joinClinicalEntryTexts(payload.homePrescription))
  const hospitalPrescriptionText = normalizeLooseText(
    joinClinicalEntryTexts(payload.admission?.hospitalPrescription),
  )
  const dischargeGuidanceText = normalizeLooseText(
    joinClinicalEntryTexts(payload.dischargeGuidance),
  )
  const technicalNotesText = normalizeLooseText(joinClinicalEntryTexts(payload.technicalNotes))
  const historyText = normalizeLooseText(normalizeClinicalEntry(payload.soap?.history).text)
  const examText = normalizeLooseText(normalizeClinicalEntry(payload.soap?.exam).text)
  const allPrescriptionText = `${unitPrescriptionText} ${homePrescriptionText} ${hospitalPrescriptionText}`

  if ((payload.alerts?.length ?? 0) < 4) {
    validationErrors.push(
      'Em diarreia aguda, a secao alerts precisa ter pelo menos 4 itens clinicos especificos.',
    )
  }

  if ((payload.unitPrescription?.length ?? 0) < 2) {
    validationErrors.push(
      'Em diarreia aguda, a secao unitPrescription precisa ter pelo menos 2 linhas prontas.',
    )
  }

  if ((payload.homePrescription?.length ?? 0) < 3) {
    validationErrors.push(
      'Em diarreia aguda, a secao homePrescription precisa ter pelo menos 3 linhas prontas.',
    )
  }

  if (!/desidrat/.test(alertsText)) {
    validationErrors.push(
      'Em diarreia aguda, a secao alerts precisa citar sinais de desidratacao.',
    )
  }

  if (!/(frequenc|evacua|episodio)/.test(alertsText)) {
    validationErrors.push(
      'Em diarreia aguda, a secao alerts precisa cobrar frequencia evacuatoria.',
    )
  }

  if (!/(fezes|sangue|muco|disenter)/.test(alertsText)) {
    validationErrors.push(
      'Em diarreia aguda, a secao alerts precisa abordar caracteristicas das fezes.',
    )
  }

  if (
    !clinicalProfile.mentionsFemaleBiology &&
    !clinicalProfile.mentionsMaleBiology &&
    !/(\bsexo\b|\bgravidez\b|\bgesta(?:cao|nte)?\b)/.test(alertsText)
  ) {
    validationErrors.push(
      'Quando o sexo nao estiver claro no caso, alerts precisa lembrar gravidez/sexo biologico para seguranca.',
    )
  }

  if (
    clinicalProfile.hasFoodExposureSignal &&
    !/(timing|incub|maionese|alimento|compativel|precede|precedem|previamente)/.test(
      `${alertsText} ${technicalNotesText} ${historyText}`,
    )
  ) {
    validationErrors.push(
      'Com alimento suspeito no caso, alerts ou technicalNotes precisam comentar a compatibilidade temporal.',
    )
  }

  if (
    clinicalProfile.hasTemporalConflictBetweenFoodAndSymptoms &&
    !/(preced|previ|afasta relacao direta|incompativel|conflito temporal)/.test(
      `${alertsText} ${technicalNotesText} ${historyText}`,
    )
  ) {
    validationErrors.push(
      'Quando os sintomas precedem o alimento suspeito, a resposta precisa deixar esse conflito temporal explicito.',
    )
  }

  if (
    clinicalProfile.hasTemporalConflictBetweenFoodAndSymptoms &&
    /(antes do inicio dos sintomas|apos ingestao|apos a ingestao|apos ingerir)/.test(historyText)
  ) {
    validationErrors.push(
      'A HDA descreveu o alimento suspeito como se tivesse ocorrido antes do inicio, apesar do conflito temporal do caso.',
    )
  }

  if (sourceEvidence.hasOrs && !/(reidrat|sro)/.test(`${allPrescriptionText} ${dischargeGuidanceText}`)) {
    validationErrors.push(
      'A resposta nao aproveitou a base para prescrever soro de reidratacao oral.',
    )
  }

  if (sourceEvidence.hasAntispasmodic && !/(escopolamina|butilbrometo|buscopam)/.test(allPrescriptionText)) {
    validationErrors.push(
      'A resposta nao aproveitou a base para incluir antiespasmodico pronto.',
    )
  }

  if (sourceEvidence.hasProbiotic && !/(saccharomyces|floratil|repoflor|probiot)/.test(homePrescriptionText)) {
    validationErrors.push(
      'A resposta nao aproveitou a base para incluir probiotico domiciliar.',
    )
  }

  if (sourceEvidence.hasDietPlan && !/dieta/.test(`${homePrescriptionText} ${dischargeGuidanceText}`)) {
    validationErrors.push(
      'A resposta nao aproveitou a base para orientar dieta de forma objetiva.',
    )
  }

  if (!/(aferir|sinais vitais|nao informado|pendente)/.test(examText)) {
    validationErrors.push(
      'Sem sinais vitais no caso, soap.exam precisa deixar explicita a necessidade de afericao imediata.',
    )
  }

  return validationErrors
}

function collectClinicalPayloadValidationErrors(
  payload,
  availableCitationTokens,
  clinicalProfile,
  sourceEvidence,
) {
  const validationErrors = []

  if (!isPlainObject(payload)) {
    return ['A resposta precisa ser um objeto JSON valido.']
  }

  const missingSections = requiredStructuredSections.filter((sectionName) => !(sectionName in payload))
  if (missingSections.length) {
    validationErrors.push(`Faltam secoes obrigatorias no JSON: ${missingSections.join(', ')}`)
  }

  if (!Array.isArray(payload.hypotheses) || !payload.hypotheses.length) {
    validationErrors.push('A secao hypotheses precisa conter ao menos 1 item.')
  }

  if (!Array.isArray(payload.alerts) || !payload.alerts.length) {
    validationErrors.push('A secao alerts precisa conter ao menos 1 item.')
  }

  if (!isPlainObject(payload.soap)) {
    validationErrors.push('A secao soap precisa ser um objeto com history, exam e assessment.')
  } else {
    if (!normalizeClinicalEntry(payload.soap.history).text) {
      validationErrors.push('A secao soap.history precisa conter texto.')
    }

    if (!normalizeClinicalEntry(payload.soap.exam).text) {
      validationErrors.push('A secao soap.exam precisa conter texto.')
    }

    if (!normalizeClinicalEntry(payload.soap.assessment).text) {
      validationErrors.push('A secao soap.assessment precisa conter texto.')
    }

    if (!normalizeClinicalEntry(payload.soap.plan).text) {
      validationErrors.push('A secao soap.plan precisa conter texto.')
    }
  }

  if (!Array.isArray(payload.unitPrescription) || !payload.unitPrescription.length) {
    validationErrors.push('A secao unitPrescription precisa conter ao menos 1 item.')
  }

  if (!Array.isArray(payload.homePrescription) || !payload.homePrescription.length) {
    validationErrors.push('A secao homePrescription precisa conter ao menos 1 item.')
  }

  if (!isPlainObject(payload.admission)) {
    validationErrors.push('A secao admission precisa ser um objeto com status, report e hospitalPrescription.')
  } else if (
    !Array.isArray(payload.admission.hospitalPrescription) ||
    !payload.admission.hospitalPrescription.length
  ) {
    validationErrors.push('A secao admission.hospitalPrescription precisa conter ao menos 1 item.')
  }

  if (!Array.isArray(payload.examsNotifications) || !payload.examsNotifications.length) {
    validationErrors.push('A secao examsNotifications precisa conter ao menos 1 item.')
  }

  if (!Array.isArray(payload.attestation) || !payload.attestation.length) {
    validationErrors.push('A secao attestation precisa conter ao menos 1 item.')
  }

  if (!Array.isArray(payload.dischargeGuidance) || !payload.dischargeGuidance.length) {
    validationErrors.push('A secao dischargeGuidance precisa conter ao menos 1 item.')
  }

  if (!Array.isArray(payload.technicalNotes) || !payload.technicalNotes.length) {
    validationErrors.push('A secao technicalNotes precisa conter ao menos 1 item.')
  }

  const structuredEntries = collectStructuredEntries(payload)
  if (structuredEntries.length < 12) {
    validationErrors.push('A resposta estruturada retornou itens clinicos insuficientes.')
  }

  for (const [pathLabel, entry] of structuredEntries) {
    if (!entry.text) {
      validationErrors.push(`O campo ${pathLabel} veio sem texto clinico utilizavel.`)
    }

    if (!entry.citations.length) {
      validationErrors.push(`O campo ${pathLabel} veio sem citacoes.`)
      continue
    }

    const invalidCitations = entry.citations.filter((citation) => !availableCitationTokens.has(citation))
    if (invalidCitations.length) {
      validationErrors.push(
        `O campo ${pathLabel} usou citacoes inexistentes: ${invalidCitations.join(', ')}`,
      )
    }
  }

  const prescriptionGroups = [
    ['unitPrescription', payload.unitPrescription],
    ['homePrescription', payload.homePrescription],
    ['admission.hospitalPrescription', payload.admission?.hospitalPrescription],
  ]

  for (const [groupLabel, items] of prescriptionGroups) {
    if (!Array.isArray(items)) {
      continue
    }

    items.forEach((item, index) => {
      const entry = normalizeClinicalEntry(item)
      for (const rule of prohibitedPrescriptionRules) {
        if (rule.pattern.test(entry.text)) {
          validationErrors.push(
            `O item ${groupLabel}[${index}] contem o termo proibido "${rule.label}".`,
          )
        }
      }
    })
  }

  validationErrors.push(
    ...collectProfileSpecificValidationErrors(payload, clinicalProfile, sourceEvidence),
  )

  return validationErrors
}

function formatClinicalPayload(payload) {
  const hypotheses = formatNumberedList(
    payload.hypotheses.map((entry) => stripVisibleCitations(normalizeClinicalEntry(entry).text)).filter(Boolean),
  )
  const alerts = payload.alerts.map((entry) => formatAlertLine(entry)).filter(Boolean)
  const unitPrescription = formatNumberedList(
    payload.unitPrescription.map((entry) => formatPrescriptionLine(entry)).filter(Boolean),
  )
  const homePrescription = formatNumberedList(
    payload.homePrescription.map((entry) => formatPrescriptionLine(entry)).filter(Boolean),
  )
  const hospitalPrescription = formatNumberedList(
    payload.admission.hospitalPrescription.map((entry) => formatPrescriptionLine(entry)).filter(Boolean),
  )
  const examsNotifications = formatNumberedList(
    payload.examsNotifications.map((entry) => stripVisibleCitations(normalizeClinicalEntry(entry).text)).filter(Boolean),
  )
  const attestation = payload.attestation.map((entry) => formatPlainLine(entry)).filter(Boolean)
  const dischargeGuidance = formatNumberedList(
    payload.dischargeGuidance
      .map((entry) => stripVisibleCitations(normalizeClinicalEntry(entry).text))
      .filter(Boolean),
  )
  const technicalNotes = formatNumberedList(
    payload.technicalNotes.map((entry) => stripVisibleCitations(normalizeClinicalEntry(entry).text)).filter(Boolean),
  )
  const admissionStatus = stripOuterQuotes(
    stripVisibleCitations(normalizeClinicalEntry(payload.admission.status).text),
  ).toUpperCase()

  return [
    '1. HIPOTESES DIAGNOSTICAS',
    ...hypotheses,
    '---',
    '2. ALERTA DE INFORMACOES CRITICAS E FALTANTES',
    ...alerts,
    '---',
    '3. EVOLUCAO E EXAME FISICO (SOAP)',
    formatClinicalField('SUBJETIVO', normalizeClinicalEntry(payload.soap.history)),
    formatClinicalField('OBJETIVO', normalizeClinicalEntry(payload.soap.exam)),
    formatClinicalField('AVALIACAO E CID-10', normalizeClinicalEntry(payload.soap.assessment)),
    formatClinicalField('PLANO', normalizeClinicalEntry(payload.soap.plan)),
    '---',
    '4. PRESCRICAO DA UNIDADE (EMERGENCIA)',
    ...unitPrescription,
    '---',
    '5. PRESCRICAO PARA CASA / RECEITA',
    ...homePrescription,
    '---',
    `6. INTERNACAO [${admissionStatus || 'NAO INFORMADO'}]`,
    formatClinicalField('JUSTIFICATIVA CLINICA', normalizeClinicalEntry(payload.admission.report)),
    'PRESCRICAO HOSPITALAR (OBSERVACAO EM BI):',
    ...hospitalPrescription,
    '---',
    '7. EXAMES / NOTIFICACOES / ENCAMINHAMENTOS',
    ...examsNotifications,
    '---',
    '8. ATESTADO MEDICO',
    'ATESTADO MEDICO',
    ...attestation,
    '---',
    '9. ORIENTACAO DE ALTA',
    ...dischargeGuidance,
    '---',
    '10. NOTAS TECNICAS E SEGURANCA',
    ...technicalNotes,
  ].join('\n')
}

function normalizeClinicalTextAnswer(answer) {
  const normalizedHeadings = [
    [/^1\.\s*HIP[ÓO]TESES DIAGN[ÓO]STICAS:?$/gim, '1. HIPOTESES DIAGNOSTICAS'],
    [/^HIP[ÓO]TESES DIAGN[ÓO]STICAS:$/gim, '1. HIPOTESES DIAGNOSTICAS'],
    [
      /^2\.\s*ALERTA DE INFORMA[CÇ][ÕO]ES CR[ÍI]TICAS E FALTANTES:?$/gim,
      '2. ALERTA DE INFORMACOES CRITICAS E FALTANTES',
    ],
    [
      /^ALERTA DE INFORMA[CÇ][ÕO]ES CR[ÍI]TICAS E FALTANTES:$/gim,
      '2. ALERTA DE INFORMACOES CRITICAS E FALTANTES',
    ],
    [/^3\.\s*EVOLU[CÇ][ÃA]O E EXAME F[ÍI]SICO \(SOAP\):?$/gim, '3. EVOLUCAO E EXAME FISICO (SOAP)'],
    [/^EVOLU[CÇ][ÃA]O E EXAME F[ÍI]SICO \(SOAP\):$/gim, '3. EVOLUCAO E EXAME FISICO (SOAP)'],
    [/^4\.\s*PRESCRI[CÇ][ÃA]O DA UNIDADE \(EMERG[ÊE]NCIA\):?$/gim, '4. PRESCRICAO DA UNIDADE (EMERGENCIA)'],
    [/^PRESCRI[CÇ][ÃA]O DA UNIDADE \(EMERG[ÊE]NCIA\):$/gim, '4. PRESCRICAO DA UNIDADE (EMERGENCIA)'],
    [/^5\.\s*PRESCRI[CÇ][ÃA]O PARA CASA \/ RECEITA:?$/gim, '5. PRESCRICAO PARA CASA / RECEITA'],
    [/^PRESCRI[CÇ][ÃA]O PARA CASA \/ RECEITA:$/gim, '5. PRESCRICAO PARA CASA / RECEITA'],
    [/^6\.\s*INTERNA[CÇ][ÃA]O\s*\[(.+?)\]:?$/gim, '6. INTERNACAO [$1]'],
    [/^INTERNA[CÇ][ÃA]O\s*\[(.+?)\]:$/gim, '6. INTERNACAO [$1]'],
    [/^7\.\s*EXAMES \/ NOTIFICA[CÇ][ÕO]ES \/ ENCAMINHAMENTOS:?$/gim, '7. EXAMES / NOTIFICACOES / ENCAMINHAMENTOS'],
    [/^EXAMES \/ NOTIFICA[CÇ][ÕO]ES \/ ENCAMINHAMENTOS:$/gim, '7. EXAMES / NOTIFICACOES / ENCAMINHAMENTOS'],
    [/^8\.\s*ATESTADO M[ÉE]DICO:?$/gim, '8. ATESTADO MEDICO'],
    [/^ATESTADO M[ÉE]DICO:$/gim, '8. ATESTADO MEDICO'],
    [/^9\.\s*ORIENTA[CÇ][ÃA]O DE ALTA:?$/gim, '9. ORIENTACAO DE ALTA'],
    [/^ORIENTA[CÇ][ÃA]O DE ALTA:$/gim, '9. ORIENTACAO DE ALTA'],
    [/^10\.\s*NOTAS T[ÉE]CNICAS E SEGURAN[CÇ]A:?$/gim, '10. NOTAS TECNICAS E SEGURANCA'],
    [/^NOTAS T[ÉE]CNICAS E SEGURAN[CÇ]A:$/gim, '10. NOTAS TECNICAS E SEGURANCA'],
  ]

  let normalizedAnswer = String(answer ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\[(?:caso|estimativa|conhecimento|\d+(?:\s*,\s*\d+)*)\]/gi, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  for (const [pattern, replacement] of normalizedHeadings) {
    normalizedAnswer = normalizedAnswer.replace(pattern, replacement)
  }

  normalizedAnswer = normalizedAnswer
    .replace(
      /\n(?=(?:2\. ALERTA DE INFORMACOES CRITICAS E FALTANTES|3\. EVOLUCAO E EXAME FISICO \(SOAP\)|4\. PRESCRICAO DA UNIDADE \(EMERGENCIA\)|5\. PRESCRICAO PARA CASA \/ RECEITA|6\. INTERNACAO \[|7\. EXAMES \/ NOTIFICACOES \/ ENCAMINHAMENTOS|8\. ATESTADO MEDICO|9\. ORIENTACAO DE ALTA|10\. NOTAS TECNICAS E SEGURANCA))/g,
      '\n---\n',
    )
    .replace(/\n---\n---\n/g, '\n---\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\n---\s*$/g, '')
    .trim()

  return normalizedAnswer
}

async function requestClinicalAnswer({
  apiKey,
  message,
  sourceText,
  availableCitationLabels,
  clinicalProfile,
  sourceEvidence,
  previousAnswer = '',
  revisionNotes = [],
}) {
  const profileDirectives = buildProfileGenerationDirectives(clinicalProfile, sourceEvidence)
  const instructions = [
    clinicalSystemPrompt,
    'ADAPTACAO INTERNA DO SISTEMA:',
    'Esta chamada e uma etapa interna do motor clinico. Em vez de entregar o texto final ao usuario, retorne somente um objeto JSON puro para validacao automatica.',
    'Nao use markdown, nao use cercas de codigo e nao escreva nenhum comentario fora do JSON.',
    'Cada item deve ter exatamente o formato {"text":"...","citations":["1","2"]}.',
    'As citacoes sao internas e servem apenas para validacao. O usuario final nao vera essas tags.',
    'Use somente os rotulos internos autorizados informados na entrada: numeros das fontes, "caso", "estimativa" e "conhecimento".',
    'A base autorizada tem prioridade absoluta, mas quando houver lacuna de dose, diluicao, CID, posologia ou conduta detalhada, complete com conhecimento clinico geral atualizado e marque internamente como "conhecimento".',
    'Nunca escreva no texto expressoes como "nao disponivel na base", "segundo os documentos" ou equivalentes.',
    'Internamente, estruture a resposta em 10 topicos finais: hypotheses, alerts, soap, unitPrescription, homePrescription, admission, examsNotifications, attestation, dischargeGuidance e technicalNotes.',
    'No soap, gere history, exam, assessment e plan.',
    'Nas prescricoes, escolha uma conduta definitiva por linha e nao use "ou", "se necessario", "a criterio", "considerar", "avaliar", "pode ser" ou "conforme necessidade".',
  ].join('\n\n')

  const input = [
    'CASO CLINICO:',
    message.trim(),
    '',
    'ROTULOS DE CITACAO INTERNOS AUTORIZADOS:',
    availableCitationLabels.join(', '),
    '',
    'PERFIL CLINICO DETECTADO:',
    clinicalProfile.id,
    '',
    profileDirectives.length ? 'EXPECTATIVAS ESPECIFICAS DESTE CASO:' : '',
    ...profileDirectives.map((directive) => `- ${directive}`),
    '',
    'BASE AUTORIZADA:',
    sourceText,
    '',
    'MODELO JSON OBRIGATORIO:',
    clinicalJsonSkeleton,
    'ADMISSION.STATUS: "NAO NECESSARIO" ou "NECESSARIO"',
    '',
    'REGRAS OPERACIONAIS OBRIGATORIAS:',
    '- Preencha todas as secoes do JSON.',
    '- Se algum dado estiver ausente, destaque isso em alerts antes das demais condutas.',
    '- Em pediatria, deixe clara a idade, o peso informado ou estimado e o racional operacional.',
    '- Em soap.history, soap.exam, soap.assessment e soap.plan retorne apenas o conteudo do campo, sem repetir o rotulo.',
    '- Em admission.status, retorne apenas o texto interno do status, por exemplo: NAO NECESSARIO.',
    '- Em unitPrescription, homePrescription e admission.hospitalPrescription, cada item deve ser uma prescricao pronta para copiar.',
    '- Quando houver volume, frequencia ou dose na base, use esse formato pronto na prescricao.',
    '- Quando houver sintomas respiratorios leves e a base trouxer medidas objetivas como mel, lavagem nasal ou elevacao de cabeceira, prefira essas linhas na homePrescription.',
    '- Em dor osteomuscular, gere orientacoes praticas de ergonomia, repouso relativo e sinais de alarme, mesmo quando isso precisar ser completado com conhecimento geral.',
    '- Em casos com relato escasso, preencha o campo exam com achados tipicos da hipotese principal e achados negativos que afastam gravidade, sem usar os termos "pendente", "nao informado" ou "estimado" dentro do SOAP.',
    '- Hipoteses diagnosticas devem ser numeradas e a prescricao da unidade deve sair em caixa alta no texto final.',
    '- Se houver revisao obrigatoria abaixo, reescreva o JSON inteiro do zero obedecendo tudo.',
    '',
    revisionNotes.length ? 'REVISAO OBRIGATORIA:' : '',
    ...revisionNotes.map((note, index) => `${index + 1}. ${note}`),
    '',
    previousAnswer ? 'RESPOSTA ANTERIOR INVALIDA (NAO REUTILIZAR SEM CORRIGIR):' : '',
    previousAnswer,
  ]
    .filter(Boolean)
    .join('\n')

  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: openAiModel,
      instructions,
      input,
      temperature: 0.2,
      max_output_tokens: 3600,
    }),
  })

  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    const messageFromApi =
      payload?.error?.message || 'Falha ao consultar a API da IA.'
    const error = new Error(messageFromApi)
    error.statusCode = response.status
    throw error
  }

  const answer = extractResponseText(payload)
  if (!answer) {
    const error = new Error('A IA nao retornou texto utilizavel.')
    error.statusCode = 502
    throw error
  }

  return answer
}

async function requestClinicalFallbackAnswer({
  apiKey,
  message,
  sourceText,
  availableCitationLabels,
  clinicalProfile,
  sourceEvidence,
  revisionNotes = [],
}) {
  const profileDirectives = buildProfileGenerationDirectives(clinicalProfile, sourceEvidence)
  const instructions = [
    clinicalSystemPrompt,
    'ADAPTACAO INTERNA DO SISTEMA:',
    'Esta chamada e o fallback textual do motor clinico. Entregue diretamente o texto final para o usuario.',
    'Nao mostre citacoes internas nem tags como [1], [caso], [conhecimento] ou similares.',
    'Use divisorias horizontais com --- entre as secoes.',
    'Siga rigorosamente os 10 topicos finais exigidos pelo system prompt.',
    'A base autorizada tem prioridade absoluta, mas quando houver lacuna de dose, diluicao, CID, posologia ou conduta detalhada, complete com conhecimento clinico geral atualizado, sem mencionar a lacuna ao usuario.',
    'Nunca escreva "nao disponivel na base", "segundo os documentos" ou equivalentes.',
  ].join('\n\n')

  const input = [
    'CASO CLINICO:',
    message.trim(),
    '',
    'PERFIL CLINICO DETECTADO:',
    clinicalProfile.id,
    '',
    profileDirectives.length ? 'EXPECTATIVAS ESPECIFICAS DESTE CASO:' : '',
    ...profileDirectives.map((directive) => `- ${directive}`),
    '',
    'BASE AUTORIZADA:',
    sourceText,
    '',
    'FORMATO OBRIGATORIO DA RESPOSTA FINAL:',
    '1. HIPOTESES DIAGNOSTICAS',
    '1. item',
    '',
    '---',
    '2. ALERTA DE INFORMACOES CRITICAS E FALTANTES',
    '⚠️ item',
    '',
    '---',
    '3. EVOLUCAO E EXAME FISICO (SOAP)',
    'SUBJETIVO: ...',
    'OBJETIVO: ...',
    'AVALIACAO E CID-10: ...',
    'PLANO: ...',
    '',
    '---',
    '4. PRESCRICAO DA UNIDADE (EMERGENCIA)',
    '1. ITEM EM CAIXA ALTA',
    '',
    '---',
    '5. PRESCRICAO PARA CASA / RECEITA',
    '1. ITEM EM CAIXA ALTA',
    '',
    '---',
    '6. INTERNACAO [NAO NECESSARIO]',
    'JUSTIFICATIVA CLINICA: ...',
    'PRESCRICAO HOSPITALAR (OBSERVACAO EM BI):',
    '1. ITEM EM CAIXA ALTA',
    '',
    '---',
    '7. EXAMES / NOTIFICACOES / ENCAMINHAMENTOS',
    '1. item',
    '',
    '---',
    '8. ATESTADO MEDICO',
    'ATESTADO MEDICO',
    'texto do atestado',
    '',
    '---',
    '9. ORIENTACAO DE ALTA',
    '1. item',
    '',
    '---',
    '10. NOTAS TECNICAS E SEGURANCA',
    '1. item',
    '',
    revisionNotes.length ? 'PONTOS QUE FALHARAM NA TENTATIVA ESTRUTURADA E PRECISAM SER RESOLVIDOS:' : '',
    ...revisionNotes.map((note, index) => `${index + 1}. ${note}`),
  ]
    .filter(Boolean)
    .join('\n')

  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: openAiModel,
      instructions,
      input,
      temperature: 0.2,
      max_output_tokens: 3200,
    }),
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const messageFromApi = payload?.error?.message || 'Falha ao consultar a API da IA.'
    const error = new Error(messageFromApi)
    error.statusCode = response.status
    throw error
  }

  const answer = extractResponseText(payload)
  if (!answer) {
    const error = new Error('A IA nao retornou texto utilizavel no fallback clinico.')
    error.statusCode = 502
    throw error
  }

  return normalizeClinicalTextAnswer(answer)
}

async function generateClinicalAnswer(message, sources) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    const error = new Error('Configure OPENAI_API_KEY para habilitar o chat.')
    error.statusCode = 503
    throw error
  }

  const sourceText = sources
    .map((source, index) => {
      return `[${index + 1}] ${source.heading}\n${source.content}`
    })
    .join('\n\n')
  const clinicalProfile = detectClinicalProfile(message)
  const sourceEvidence = buildSourceEvidence(clinicalProfile, sourceText)
  const availableCitationLabels = [
    ...sources.map((source, index) => String(index + 1)),
    'caso',
    'estimativa',
    'conhecimento',
  ]
  const availableCitationTokens = new Set(availableCitationLabels)
  let previousAnswer = ''
  let revisionNotes = []

  for (let attemptIndex = 0; attemptIndex < 3; attemptIndex += 1) {
    const rawAnswer = await requestClinicalAnswer({
      apiKey,
      message,
      sourceText,
      availableCitationLabels,
      clinicalProfile,
      sourceEvidence,
      previousAnswer,
      revisionNotes,
    })

    previousAnswer = rawAnswer

    try {
      const payload = sanitizeClinicalPayload(parseClinicalPayload(rawAnswer), clinicalProfile)
      const validationErrors = collectClinicalPayloadValidationErrors(
        payload,
        availableCitationTokens,
        clinicalProfile,
        sourceEvidence,
      )

      if (!validationErrors.length) {
        return formatClinicalPayload(payload)
      }

      revisionNotes = validationErrors
    } catch (error) {
      const parseMessage =
        error instanceof Error ? error.message : 'Falha ao interpretar o JSON clinico.'
      revisionNotes = [`JSON invalido: ${parseMessage}`]
    }
  }

  try {
    const fallbackAnswer = await requestClinicalFallbackAnswer({
      apiKey,
      message,
      sourceText,
      availableCitationLabels,
      clinicalProfile,
      sourceEvidence,
      revisionNotes,
    })
    console.warn('Fallback clinico acionado.', revisionNotes.slice(0, 6))
    return fallbackAnswer
  } catch (fallbackError) {
    console.error('Falha no fallback clinico.', fallbackError)
  }

  const error = new Error('Nao foi possivel montar uma nota clinica valida para este caso.')
  error.statusCode = 502
  throw error
}

async function handleChat(req, res) {
  const authSession = requireUserSession(req, res)
  if (!authSession) {
    return
  }

  const bodyBuffer = await readRequestBody(req, maxChatBodyBytes)
  const body = JSON.parse(bodyBuffer.toString('utf-8'))
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  const documentId = typeof body.documentId === 'string' ? body.documentId : ''

  if (!message) {
    return json(res, 400, { error: 'Descreva o caso clinico antes de enviar.' })
  }

  const relevantChunks = documentId ? getRelevantChunks(documentId, message) : getRelevantChunksAcrossDocuments(message)
  if (!relevantChunks.length) {
    return json(res, 422, {
      error: 'Nao encontrei trechos suficientes na base para responder com seguranca.',
    })
  }

  const answer = await generateClinicalAnswer(message, relevantChunks)
  const activeDocumentCount = documentCountStatement.get().total

  return json(res, 200, {
    answer,
    document: documentId ? getDocumentStatement.get(documentId) : null,
    user: authSession.user,
    scope: {
      mode: documentId ? 'single-document' : 'all-documents',
      documentCount: activeDocumentCount,
    },
    sources: relevantChunks.map((chunk, index) => ({
      id: chunk.id,
      label: `[${index + 1}]`,
      heading: chunk.heading,
      excerpt: chunk.content.slice(0, 420),
    })),
  })
}

const server = createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? `localhost:${port}`}`)

    if (requestUrl.pathname === '/robots.txt' && req.method === 'GET') {
      return text(res, 200, buildRobotsTxt(requestUrl), {
        'Cache-Control': 'public, max-age=300',
      })
    }

    if (requestUrl.pathname === '/sitemap.xml' && req.method === 'GET') {
      return xml(res, 200, buildSitemapXml(requestUrl), {
        'Cache-Control': 'public, max-age=300',
      })
    }

    if (requestUrl.pathname === '/api/health' && req.method === 'GET') {
      return json(res, 200, {
        status: 'ok',
        hasApiKey: Boolean(process.env.OPENAI_API_KEY),
        model: openAiModel,
        documentCount: documentCountStatement.get().total,
        userCount: userCountStatement.get().total,
        publicBaseUrl,
        searchIndexingEnabled,
      })
    }

    if (requestUrl.pathname === '/api/auth/session' && req.method === 'GET') {
      const authSession = getAuthenticatedUser(req)
      return json(res, 200, {
        authenticated: Boolean(authSession),
        user: authSession?.user ?? null,
      })
    }

    if (requestUrl.pathname === '/api/auth/register' && req.method === 'POST') {
      return await handleUserRegister(req, res)
    }

    if (requestUrl.pathname === '/api/auth/login' && req.method === 'POST') {
      return await handleUserLogin(req, res)
    }

    if (requestUrl.pathname === '/api/auth/logout' && req.method === 'POST') {
      return handleUserLogout(req, res)
    }

    if (requestUrl.pathname === '/api/admin/session' && req.method === 'GET') {
      const sessionId = parseCookies(req.headers.cookie)[adminSessionCookieName]
      return json(res, 200, {
        authenticated: Boolean(sessionId && adminSessions.has(sessionId)),
      })
    }

    if (requestUrl.pathname === '/api/admin/login' && req.method === 'POST') {
      return await handleAdminLogin(req, res)
    }

    if (requestUrl.pathname === '/api/admin/logout' && req.method === 'POST') {
      const sessionId = parseCookies(req.headers.cookie)[adminSessionCookieName]
      return handleAdminLogout(res, sessionId)
    }

    if (requestUrl.pathname === '/api/documents' && req.method === 'GET') {
      if (!requireAdminSession(req, res)) {
        return
      }

      return json(res, 200, {
        documents: listDocumentsStatement.all(),
      })
    }

    if (requestUrl.pathname === '/api/documents' && req.method === 'POST') {
      if (!requireAdminSession(req, res)) {
        return
      }

      return await handleDocumentUpload(req, res)
    }

    if (requestUrl.pathname.startsWith('/api/documents/') && req.method === 'DELETE') {
      if (!requireAdminSession(req, res)) {
        return
      }

      const documentId = requestUrl.pathname.replace('/api/documents/', '')
      return await handleDeleteDocument(res, documentId)
    }

    if (requestUrl.pathname === '/api/chat' && req.method === 'POST') {
      return await handleChat(req, res)
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      return await serveStaticAsset(req, res, requestUrl.pathname)
    }

    return json(res, 404, { error: 'Rota nao encontrada.' })
  } catch (error) {
    const statusCode = Number(error?.statusCode) || 500
    const message = error instanceof Error ? error.message : 'Erro interno do servidor.'
    console.error(error)
    return json(res, statusCode, { error: message })
  }
})

server.listen(port, () => {
  console.log(`Servidor clinico ativo em http://localhost:${port}`)
  console.log(`Banco SQLite: ${databasePath}`)
  console.log(`System prompt clinico: ${clinicalSystemPromptPath}`)
  if (publicBaseUrl) {
    console.log(`Public base URL: ${publicBaseUrl}`)
  }
})
