param(
    [Parameter(Mandatory = $true)]
    [string]$InputPath,

    [Parameter(Mandatory = $true)]
    [string]$OutputPath,

    [Parameter(Mandatory = $true)]
    [string]$ReportPath
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Normalize-Text {
    param(
        [AllowNull()]
        [string]$Text
    )

    if ($null -eq $Text) {
        return ""
    }

    $decomposed = $Text.Normalize([Text.NormalizationForm]::FormD)
    $builder = New-Object System.Text.StringBuilder

    foreach ($char in $decomposed.ToCharArray()) {
        $category = [Globalization.CharUnicodeInfo]::GetUnicodeCategory($char)
        if ($category -ne [Globalization.UnicodeCategory]::NonSpacingMark) {
            [void]$builder.Append($char)
        }
    }

    return $builder.ToString().Normalize([Text.NormalizationForm]::FormC).ToUpperInvariant()
}

function Get-EmbeddedSections {
    param(
        [string[]]$Lines
    )

    $sections = New-Object System.Collections.Generic.List[object]
    $current = $null

    for ($i = 0; $i -lt $Lines.Length; $i++) {
        if ($Lines[$i] -match '^#\s+(.+\.(md|txt))$') {
            if ($null -ne $current) {
                $current.End = $i - 1
                $sections.Add([pscustomobject]$current)
            }

            $current = @{
                FileName = $matches[1]
                Start = $i
                End = $null
            }
        }
    }

    if ($null -ne $current) {
        $current.End = $Lines.Length - 1
        $sections.Add([pscustomobject]$current)
    }

    return $sections
}

function Remove-TopLevelSections {
    param(
        [string[]]$Lines,
        [string[]]$SectionsToRemove,
        [ref]$Stats
    )

    $out = New-Object System.Collections.Generic.List[string]
    $skip = $false

    foreach ($line in $Lines) {
        if ($line -match '^#\s+(.+)$') {
            $heading = Normalize-Text $matches[1]
            $skip = $SectionsToRemove -contains $heading
            if ($skip) {
                $Stats.Value.RemovedTopLevelSections++
                continue
            }
        }

        if (-not $skip) {
            $out.Add($line)
        }
    }

    return $out.ToArray()
}

function Remove-H2TechnicalSubsections {
    param(
        [string[]]$Lines,
        [ref]$Stats
    )

    $out = New-Object System.Collections.Generic.List[string]
    $skip = $false

    foreach ($line in $Lines) {
        if ($line -match '^##\s+(.+)$') {
            $normalized = Normalize-Text $matches[1]
            $skip = $false

            if ($normalized -eq "FALHAS") { $skip = $true }
            if ($normalized.StartsWith("MEDICACOES EXTRAIDAS /")) { $skip = $true }
            if ($normalized.StartsWith("ITENS /") -and $normalized.EndsWith("/ INTERACOES DRUGS COM")) { $skip = $true }
            if ($normalized.StartsWith("RELATORIO FINAL EXTRACAO ")) { $skip = $true }
            if ($normalized.StartsWith("EXTRAIDOS PRESCRICAO / RELATORIO FINAL EXTRACAO /")) { $skip = $true }
            if ($normalized -eq "CONTROLE ROBO / PROGRESSO EXTRACAO") { $skip = $true }
            if ($normalized.StartsWith("CONTROLE ROBO / ERROS /")) { $skip = $true }
            if ($normalized -eq "CONTROLE ROBO PRESCRICAO / PROGRESSO EXTRACAO") { $skip = $true }
            if ($normalized.StartsWith("CONTROLE ROBO PRESCRICAO / ERROS /")) { $skip = $true }
            if ($normalized -eq "CONTROLE ROBO / STORAGE STATE") { $skip = $true }
            if ($normalized -eq "CONTROLE ROBO PRESCRICAO / STORAGE STATE") { $skip = $true }
            if ($normalized -eq "PROGRESSO EXTRACAO") { $skip = $true }
            if ($normalized.StartsWith("PERFIL NAVEGADOR /")) { $skip = $true }
            if ($normalized -eq "METADATA") { $skip = $true }
            if ($normalized.StartsWith("ATIVACAO PREMIUM OK /")) { $skip = $true }
            if ($normalized.StartsWith("ERROS /")) { $skip = $true }
            if ($normalized -eq "STORAGE STATE") { $skip = $true }

            if ($skip) {
                $Stats.Value.RemovedTechnicalSubsections++
                continue
            }
        } elseif ($skip -and $line -match '^#\s+') {
            $skip = $false
        }

        if (-not $skip) {
            $out.Add($line)
        }
    }

    return $out.ToArray()
}

$keepWholeFiles = @(
    "03. ADMINISTRACAO_DE_DROGAS__03-ADMINISTRACAO-DE-DROGAS__PARTE-01.MD",
    "04-05-06-08-11. DOCUMENTOS_ORIENTACOES_MANIPULADOS_VACINACAO_EMERGENCIA__01-BLOCO-04-05-06-08-11__BLOCO-UNICO.MD",
    "1. PRESCRICAO__001-PRESCRICAO-UNIFICADO-ATE-3500KB-PARTE-01.MD",
    "5. CIRURGIA_E_ESPECIALIDADE (10-10)_13-15-17. PRESCRICOES_TRAUMA_ORTOPEDIA__01-BLOCO-13-15-17__BLOCO-UNICO.MD",
    "5. CIRURGIA_E_ESPECIALIDADE (10-10)_14. CONDUTAS_CIRURGICAS__14-CONDUTAS-CIRURGICAS__PARTE-01.MD",
    "6. GUIAS_PRATICOS (6-6)_35-36-37-38-39-40. ECG_VM_INTOXICACOES_USG_SEMIOLOGIA_GLOSSARIO__01-BLOCO-35-36-37-38-39-40__BLOCO-UNICO.MD",
    "7. PEDIATRIA (5-6)_01-10-11-12. DROGAS_PRESCRICOES_PROCEDIMENTOS_PUERICULTURA__01-BLOCO-01-10-11-12__BLOCO-UNICO.MD",
    "7. PEDIATRIA (5-6)_09. CONDUTAS_PEDIATRICAS__09-CONDUTAS-PEDIATRICAS__PARTE-02.MD",
    "3. CLINICA_E_ESPECIALIDADE (9-9)_24-25-26-27-28-30-31. CRITERIOS_ANTIMICROBIANOS_INFUSAO_REPOSICAO_ATLAS_PALIATIVOS_ESPORTE__01-BLOCO-24-25-26-27-28-30-31__BLOCO-UNICO.MD"
)

$sectionsToRemoveByFile = @{
    "04-05-06-08-11. DOCUMENTOS_ORIENTACOES_MANIPULADOS_VACINACAO_EMERGENCIA__01-BLOCO-04-05-06-08-11__BLOCO-UNICO.MD" = @(
        "BLOCO 04+05+06+08+11",
        "VACINA",
        "CARDIOVASCULAR",
        "PEDIATRIA",
        "OUTROS",
        "HEMATOLOGIA",
        "PERIOPERATORIO",
        "RENAL METABOLICO",
        "ABDOMEN",
        "GASTROENTEROLOGIA",
        "PNEUMOLOGIA",
        "ENDOCRINOLOGIA",
        "GERIATRIA",
        "DERMATOLOGIA",
        "NEFROLOGIA",
        "ORTOPEDIA",
        "OTORRINOLARINGOLOGIA"
    )
    "5. CIRURGIA_E_ESPECIALIDADE (10-10)_13-15-17. PRESCRICOES_TRAUMA_ORTOPEDIA__01-BLOCO-13-15-17__BLOCO-UNICO.MD" = @(
        "BLOCO 13+15+17",
        "DOENCAS GASTRINTESTINAIS",
        "OUTRAS PRESCRICOES",
        "PRE E POS-OPERATORIO",
        "PROCTOLOGIA",
        "UROLOGIA",
        "INFANTIL",
        "ORTOPEDIA GERAL",
        "MEMBROS SUPERIORES",
        "MEMBROS INFERIORES",
        "MEDICINA ESPORTIVA",
        "PROCEDIMENTOS ORTOPEDICOS",
        "TRAUMA DE MEMBROS SUPERIORES",
        "TRAUMA DE MEMBROS INFERIORES"
    )
    "5. CIRURGIA_E_ESPECIALIDADE (10-10)_14. CONDUTAS_CIRURGICAS__14-CONDUTAS-CIRURGICAS__PARTE-01.MD" = @(
        "CABECA E PESCOCO",
        "CIRURGIA CARDIOVASCULAR",
        "CIRURGIA EM COLOPROCTOLOGIA",
        "CIRURGIA ONCOLOGICA",
        "CIRURGIA PEDIATRICA",
        "CIRURGIA PLASTICA",
        "CIRURGIA TORACICA",
        "CIRURGIA UROLOGICA"
    )
    "6. GUIAS_PRATICOS (6-6)_35-36-37-38-39-40. ECG_VM_INTOXICACOES_USG_SEMIOLOGIA_GLOSSARIO__01-BLOCO-35-36-37-38-39-40__BLOCO-UNICO.MD" = @(
        "BLOCO 35+36+37+38+39+40",
        "SOBRECARGAS CAVITARIAS",
        "MANOBRAS NO EXAME FISICO",
        "EXAME DA CABECA E PESCOCO",
        "EXAME CARDIOVASCULAR",
        "EXAME DO TORAX E RESPIRACAO",
        "EXAME FISICO GERAL",
        "EPONIMOS",
        "ABREVIATURAS E SIGLAS",
        "PRINCIPIOS",
        "EXAME DO ABDOME",
        "EXAME PSIQUICO",
        "SEMIOLOGIA GINECOLOGICA",
        "SEMIOLOGIA PEDIATRICA",
        "PROCEDIMENTOS"
    )
    "7. PEDIATRIA (5-6)_01-10-11-12. DROGAS_PRESCRICOES_PROCEDIMENTOS_PUERICULTURA__01-BLOCO-01-10-11-12__BLOCO-UNICO.MD" = @(
        "BLOCO 01+10+11+12",
        "CUIDADOS EM PUERICULTURA",
        "DOENCAS REUMATOLOGICAS",
        "DOENCAS ENDOCRINAS",
        "DOENCAS GENETICAS",
        "CIRURGIA PEDIATRICA",
        "PEDIATRIA GERAL",
        "PSIQUIATRIA",
        "DOENCAS DERMATOLOGICAS",
        "DOENCAS OFTALMOLOGICAS",
        "NUTROLOGIA",
        "DOENCAS ONCOLOGICAS",
        "DOENCAS RESPIRATORIAS",
        "DOENCAS ALERGICAS",
        "DOENCAS ORTOPEDICAS",
        "DOENCAS GINECOLOGICAS"
    )
    "3. CLINICA_E_ESPECIALIDADE (9-9)_24-25-26-27-28-30-31. CRITERIOS_ANTIMICROBIANOS_INFUSAO_REPOSICAO_ATLAS_PALIATIVOS_ESPORTE__01-BLOCO-24-25-26-27-28-30-31__BLOCO-UNICO.MD" = @(
        "BLOCO 24+25+26+27+28+30+31",
        "DOENCAS E CONDICOES",
        "SAUDE DO ATLETA",
        "EXERCICIO EM CONDICOES DE SAUDE",
        "PERFORMANCE",
        "LESOES ESPORTIVAS",
        "CONCEITOS E CUIDADOS GERAIS",
        "PROGNOSTICO E COMUNICACAO",
        "IST"
    )
}

$sourceLines = [System.IO.File]::ReadAllLines($InputPath)
$sections = Get-EmbeddedSections -Lines $sourceLines
$outputLines = New-Object System.Collections.Generic.List[string]

$stats = [ordered]@{
    KeptWholeFiles = New-Object System.Collections.Generic.List[string]
    DroppedWholeFiles = New-Object System.Collections.Generic.List[string]
    RemovedTopLevelSections = 0
    RemovedTechnicalSubsections = 0
}

$outputLines.Add("# Arquivo Curado - UPA Essencial")
$outputLines.Add("")
$outputLines.Add("Origem base: $InputPath")
$outputLines.Add("Gerado em: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')")
$outputLines.Add("Objetivo: suprassumo operacional para UPA com corte extremo de escopo.")
$outputLines.Add("")
$outputLines.Add("---")
$outputLines.Add("")

foreach ($section in $sections) {
    $normalizedFileName = Normalize-Text $section.FileName

    if ($keepWholeFiles -notcontains $normalizedFileName) {
        $stats.DroppedWholeFiles.Add($section.FileName)
        continue
    }

    $sectionLines = $sourceLines[$section.Start..$section.End]
    $sectionLines = Remove-H2TechnicalSubsections -Lines $sectionLines -Stats ([ref]$stats)

    if ($sectionsToRemoveByFile.ContainsKey($normalizedFileName)) {
        $sectionLines = Remove-TopLevelSections -Lines $sectionLines -SectionsToRemove $sectionsToRemoveByFile[$normalizedFileName] -Stats ([ref]$stats)
    }

    $stats.KeptWholeFiles.Add($section.FileName)

    foreach ($line in $sectionLines) {
        $outputLines.Add($line)
    }
}

$utf8Bom = New-Object System.Text.UTF8Encoding($true)
[System.IO.File]::WriteAllLines($OutputPath, $outputLines.ToArray(), $utf8Bom)

$inputSize = (Get-Item -LiteralPath $InputPath).Length
$outputSize = (Get-Item -LiteralPath $OutputPath).Length

$reportLines = New-Object System.Collections.Generic.List[string]
$reportLines.Add("# Curadoria UPA Essencial")
$reportLines.Add("")
$reportLines.Add("Arquivo base: $InputPath")
$reportLines.Add("Arquivo final: $OutputPath")
$reportLines.Add("Tamanho base: $inputSize bytes")
$reportLines.Add("Tamanho final: $outputSize bytes")
$reportLines.Add("Economia total: $($inputSize - $outputSize) bytes")
$reportLines.Add("")
$reportLines.Add("## Critério")
$reportLines.Add("- Recorte extremo com prioridade total para UPA.")
$reportLines.Add("- Mantidos apenas blocos com maior valor operacional imediato para prescricao, drogas, trauma, cirurgia aguda, pediatria aguda, intoxicoes, VM, ECG e suporte prático.")
$reportLines.Add("- Conteudos ambulatoriais, burocraticos, cronicos e de apoio ampliado foram removidos agressivamente.")
$reportLines.Add("")
$reportLines.Add("## Contagem")
$reportLines.Add("- Arquivos mantidos: $($stats.KeptWholeFiles.Count)")
$reportLines.Add("- Arquivos removidos por inteiro: $($stats.DroppedWholeFiles.Count)")
$reportLines.Add("- Secoes de topo removidas: $($stats.RemovedTopLevelSections)")
$reportLines.Add("- Subsecoes tecnicas removidas: $($stats.RemovedTechnicalSubsections)")
$reportLines.Add("")
$reportLines.Add("## Arquivos mantidos")
$reportLines.Add("")

foreach ($keptFile in $stats.KeptWholeFiles) {
    $reportLines.Add("- $keptFile")
}

[System.IO.File]::WriteAllLines($ReportPath, $reportLines.ToArray(), $utf8Bom)
