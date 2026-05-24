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

function Should-Remove-WholeFile {
    param(
        [string]$FileName
    )

    $normalized = Normalize-Text $FileName

    if ($normalized -eq "00. INDICE_GERAL_3500KB.MD") { return $true }
    if ($normalized -eq "00_MANIFESTO_ORIGENS.TXT") { return $true }
    if ($normalized -like "*__INDICE.MD") { return $true }
    if ($normalized -like "*__00. INDICE_GERAL_3500KB.MD") { return $true }
    if ($normalized -eq "02. MEDICAMENTOS__02-MEDICAMENTOS__PARTE-12.MD") { return $true }
    if ($normalized -eq "02. MEDICAMENTOS__02-MEDICAMENTOS__PARTE-13.MD") { return $true }
    if ($normalized -eq "07-10-32. PRODUTOS_GUIA_ATLAS__01-BLOCO-07-10-32__BLOCO-UNICO.MD") { return $true }
    if ($normalized -eq "12-14. EXAMES_LABORATORIO__01-BLOCO-12-14__BLOCO-UNICO.MD") { return $true }
    if ($normalized -eq "3. CLINICA_E_ESPECIALIDADE (9-9)_23. MEDICINA_INTERNA__23-MEDICINA-INTERNA__PARTE-02.MD") { return $true }
    if ($normalized -eq "3. CLINICA_E_ESPECIALIDADE (9-9)_23. MEDICINA_INTERNA__23-MEDICINA-INTERNA__PARTE-04.MD") { return $true }
    if ($normalized -eq "3. CLINICA_E_ESPECIALIDADE (9-9)_23. MEDICINA_INTERNA__23-MEDICINA-INTERNA__PARTE-05.MD") { return $true }
    if ($normalized -eq "3. CLINICA_E_ESPECIALIDADE (9-9)_29. MEDICINA_DE_FAMILIA__29-MEDICINA-DE-FAMILIA__BLOCO-UNICO.MD") { return $true }
    if ($normalized -eq "5. CIRURGIA_E_ESPECIALIDADE (10-10)_16-22. RISCO_CIRURGICO_ANESTESIOLOGIA__01-BLOCO-16-22__BLOCO-UNICO.MD") { return $true }
    if ($normalized -eq "5. CIRURGIA_E_ESPECIALIDADE (10-10)_19-20. OTORRINO_OFTALMO__01-BLOCO-19-20__BLOCO-UNICO.MD") { return $true }
    if ($normalized -eq "03. ADMINISTRACAO_DE_DROGAS__03-ADMINISTRACAO-DE-DROGAS__PARTE-02.MD") { return $true }
    if ($normalized -eq "1. PRESCRICAO__006-PRESCRICAO-UNIFICADO-ATE-3500KB-PARTE-06.MD") { return $true }
    if ($normalized -eq "1. PRESCRICAO__007-PRESCRICAO-UNIFICADO-ATE-3500KB-PARTE-07.MD") { return $true }
    if ($normalized -eq "1. PRESCRICAO__008-PRESCRICAO-UNIFICADO-ATE-3500KB-PARTE-08.MD") { return $true }
    if ($normalized -eq "1. PRESCRICAO__009-PRESCRICAO-UNIFICADO-ATE-3500KB-PARTE-09.MD") { return $true }
    if ($normalized -eq "1. PRESCRICAO__010-PRESCRICAO-UNIFICADO-ATE-3500KB-PARTE-10.MD") { return $true }

    return $false
}

function Remove-EditorialLines {
    param(
        [string[]]$Lines,
        [ref]$Stats
    )

    $out = New-Object System.Collections.Generic.List[string]

    foreach ($line in $Lines) {
        $normalized = Normalize-Text $line

        if ($normalized -match '^\*\*PASTA DE ORIGEM:\*\*') {
            $Stats.Value.RemovedEditorialLines++
            continue
        }

        if ($normalized -match '^\*\*URL DA FONTE:\*\*') {
            $Stats.Value.RemovedEditorialLines++
            continue
        }

        if ($normalized -match '^\*\*TITULO DA PAGINA:\*\*') {
            $Stats.Value.RemovedEditorialLines++
            continue
        }

        if ($normalized -match '^FIGURA\s+[0-9]+') {
            $Stats.Value.RemovedEditorialLines++
            continue
        }

        if ($normalized -eq 'LEGENDA:') {
            $Stats.Value.RemovedEditorialLines++
            continue
        }

        if ($normalized -match '^ILUSTRACAO:') {
            $Stats.Value.RemovedEditorialLines++
            continue
        }

        $out.Add($line)
    }

    return $out.ToArray()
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

function Remove-BoldSections {
    param(
        [string[]]$Lines,
        [string[]]$SectionsToRemove,
        [ref]$Stats
    )

    $out = New-Object System.Collections.Generic.List[string]
    $skip = $false

    foreach ($line in $Lines) {
        if ($skip) {
            if ($line -match '^\*\*(.+?)\*\*$' -or $line -match '^##\s+' -or $line -match '^#\s+') {
                $skip = $false
            } else {
                continue
            }
        }

        if ($line -match '^\*\*(.+?)\*\*$') {
            $heading = Normalize-Text $matches[1]
            if ($SectionsToRemove -contains $heading) {
                $skip = $true
                $Stats.Value.RemovedBoldSections++
                continue
            }
        }

        $out.Add($line)
    }

    return $out.ToArray()
}

function Remove-H2BackupSubsections {
    param(
        [string[]]$Lines,
        [ref]$Stats
    )

    $out = New-Object System.Collections.Generic.List[string]
    $skip = $false

    foreach ($line in $Lines) {
        if ($line -match '^##\s+(.+)$') {
            $normalized = Normalize-Text $matches[1]
            $skip = $normalized.Contains("JSONS CORROMPIDOS BACKUP")
            if ($skip) {
                $Stats.Value.RemovedBackupSubsections++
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

            if ($normalized.StartsWith("MEDICACOES EXTRAIDAS /")) {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized -eq "FALHAS") {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized.StartsWith("ITENS /") -and $normalized.EndsWith("/ INTERACOES DRUGS COM")) {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized.StartsWith("RELATORIO FINAL EXTRACAO ")) {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized.StartsWith("EXTRAIDOS PRESCRICAO / RELATORIO FINAL EXTRACAO /")) {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized -eq "CONTROLE ROBO / PROGRESSO EXTRACAO") {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized.StartsWith("CONTROLE ROBO / ERROS /")) {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized -eq "CONTROLE ROBO PRESCRICAO / PROGRESSO EXTRACAO") {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized.StartsWith("CONTROLE ROBO PRESCRICAO / ERROS /")) {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized -eq "CONTROLE ROBO / STORAGE STATE") {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized -eq "CONTROLE ROBO PRESCRICAO / STORAGE STATE") {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized -eq "PROGRESSO EXTRACAO") {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized.StartsWith("PERFIL NAVEGADOR /")) {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized -eq "METADATA") {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized.StartsWith("ATIVACAO PREMIUM OK /")) {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized.StartsWith("ERROS /")) {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($normalized -eq "STORAGE STATE") {
                $skip = $true
                $Stats.Value.RemovedTechnicalSubsections++
            }

            if ($skip) {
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

function Trim-MedicationMetadataTail {
    param(
        [string[]]$Lines,
        [ref]$Stats
    )

    for ($i = 0; $i -lt $Lines.Length; $i++) {
        if ($Lines[$i] -match '^\*\*Registro \d+\*\*$') {
            $Stats.Value.TrimmedMedicationMetadataTail++
            if ($i -eq 0) {
                return @()
            }

            return $Lines[0..($i - 1)]
        }
    }

    return $Lines
}

$globalBoldSectionsToRemove = @(
    "AUTORIA",
    "REFERENCIAS BIBLIOGRAFICAS",
    "CONTEUDOS RELACIONADOS"
)

$medBoldSectionsToRemove = @(
    "MECANISMO DE ACAO"
)

$safeTopLevelSectionsByFile = @{
    "07-10-32. PRODUTOS_GUIA_ATLAS__01-BLOCO-07-10-32__BLOCO-UNICO.MD" = @(
        "COSMETICOS",
        "SUPLEMENTOS ALIMENTARES",
        "PRODUTO DE CANNABIS"
    )
    "04-05-06-08-11. DOCUMENTOS_ORIENTACOES_MANIPULADOS_VACINACAO_EMERGENCIA__01-BLOCO-04-05-06-08-11__BLOCO-UNICO.MD" = @(
        "FORMULACOES",
        "MONOGRAFIAS"
    )
    "3. CLINICA_E_ESPECIALIDADE (9-9)_24-25-26-27-28-30-31. CRITERIOS_ANTIMICROBIANOS_INFUSAO_REPOSICAO_ATLAS_PALIATIVOS_ESPORTE__01-BLOCO-24-25-26-27-28-30-31__BLOCO-UNICO.MD" = @(
        "SAUDE DO ATLETA",
        "EXERCICIO EM CONDICOES DE SAUDE",
        "PERFORMANCE",
        "LESOES ESPORTIVAS"
    )
}

$sourceLines = [System.IO.File]::ReadAllLines($InputPath)
$sections = Get-EmbeddedSections -Lines $sourceLines
$outputLines = New-Object System.Collections.Generic.List[string]

$stats = [ordered]@{
    RemovedWholeFiles = New-Object System.Collections.Generic.List[string]
    RemovedTopLevelSections = 0
    RemovedBoldSections = 0
    RemovedBackupSubsections = 0
    RemovedTechnicalSubsections = 0
    RemovedEditorialLines = 0
    TrimmedMedicationMetadataTail = 0
}

if ($sections.Count -gt 0 -and $sections[0].Start -gt 0) {
    foreach ($line in $sourceLines[0..($sections[0].Start - 1)]) {
        $outputLines.Add($line)
    }
}

foreach ($section in $sections) {
    $fileName = $section.FileName

    if (Should-Remove-WholeFile -FileName $fileName) {
        $stats.RemovedWholeFiles.Add($fileName)
        continue
    }

    $sectionLines = $sourceLines[$section.Start..$section.End]
    $normalizedFileName = Normalize-Text $fileName

    $sectionLines = Remove-EditorialLines -Lines $sectionLines -Stats ([ref]$stats)
    $sectionLines = Remove-BoldSections -Lines $sectionLines -SectionsToRemove $globalBoldSectionsToRemove -Stats ([ref]$stats)
    $sectionLines = Remove-H2BackupSubsections -Lines $sectionLines -Stats ([ref]$stats)
    $sectionLines = Remove-H2TechnicalSubsections -Lines $sectionLines -Stats ([ref]$stats)

    if ($safeTopLevelSectionsByFile.ContainsKey($normalizedFileName)) {
        $sectionLines = Remove-TopLevelSections -Lines $sectionLines -SectionsToRemove $safeTopLevelSectionsByFile[$normalizedFileName] -Stats ([ref]$stats)
    }

    if ($normalizedFileName -like "02. MEDICAMENTOS__02-MEDICAMENTOS__PARTE-*.MD") {
        $sectionLines = Remove-BoldSections -Lines $sectionLines -SectionsToRemove $medBoldSectionsToRemove -Stats ([ref]$stats)

        if ($normalizedFileName -eq "02. MEDICAMENTOS__02-MEDICAMENTOS__PARTE-11.MD") {
            $sectionLines = Trim-MedicationMetadataTail -Lines $sectionLines -Stats ([ref]$stats)
        }
    }

    foreach ($line in $sectionLines) {
        $outputLines.Add($line)
    }
}

$utf8Bom = New-Object System.Text.UTF8Encoding($true)
[System.IO.File]::WriteAllLines($OutputPath, $outputLines.ToArray(), $utf8Bom)

$inputSize = (Get-Item -LiteralPath $InputPath).Length
$outputSize = (Get-Item -LiteralPath $OutputPath).Length

$reportLines = New-Object System.Collections.Generic.List[string]
$reportLines.Add("# Curadoria UPA + UBS")
$reportLines.Add("")
$reportLines.Add("Arquivo original: $InputPath")
$reportLines.Add("Arquivo curado: $OutputPath")
$reportLines.Add("Tamanho original: $inputSize bytes")
$reportLines.Add("Tamanho curado: $outputSize bytes")
$reportLines.Add("Economia total: $($inputSize - $outputSize) bytes")
$reportLines.Add("")
$reportLines.Add("## Regras aplicadas")
$reportLines.Add("- Prioridade final de escopo: UPA, com preservacao do maximo possivel de conteudo agudo.")
$reportLines.Add("- Conteudo de UBS foi mantido enquanto nao comprometia a meta, mas houve recorte final de blocos menos centrais para caber no limite.")
$reportLines.Add("- Removidos arquivos de indice e manifesto.")
$reportLines.Add("- Removidos Autoria, Referencias Bibliograficas e Conteudos Relacionados.")
$reportLines.Add("- Removidos blocos com jsons corrompidos backup.")
$reportLines.Add("- Removidos blocos tecnicos de MEDICACOES EXTRAIDAS, relatorios de extracao, controle do robo, metadata de coleta e logs de interacoes drugs com.")
$reportLines.Add("- Removidas linhas editoriais como Pasta de origem, URL da fonte, Titulo da Pagina e marcacoes de figura.")
$reportLines.Add("- Prioridade UPA aplicada: removidos COSMETICOS, SUPLEMENTOS ALIMENTARES, PRODUTO DE CANNABIS, FORMULACOES, MONOGRAFIAS e o bloco de risco cirurgico/anestesiologia.")
$reportLines.Add("- Removidos apenas metadados tecnicos do fim de MEDICAMENTOS e o campo Mecanismo de Acao em MEDICAMENTOS.")
$reportLines.Add("- Recorte adicional de escopo para caber na meta: removidos blocos menos centrais para UPA, incluindo Medicina de Familia, Exames/Laboratorio, Otorrino/Oftalmo, Produtos/Guia/Atlas, partes selecionadas de Medicina Interna e subtopicos de esporte.")
$reportLines.Add("")
$reportLines.Add("## Contagem")
$reportLines.Add("- Arquivos inteiros removidos: $($stats.RemovedWholeFiles.Count)")
$reportLines.Add("- Secoes de topo removidas: $($stats.RemovedTopLevelSections)")
$reportLines.Add("- Secoes em negrito removidas: $($stats.RemovedBoldSections)")
$reportLines.Add("- Subsecoes de backup removidas: $($stats.RemovedBackupSubsections)")
$reportLines.Add("- Subsecoes tecnicas removidas: $($stats.RemovedTechnicalSubsections)")
$reportLines.Add("- Linhas editoriais removidas: $($stats.RemovedEditorialLines)")
$reportLines.Add("- Caudas de metadados em MEDICAMENTOS removidas: $($stats.TrimmedMedicationMetadataTail)")
$reportLines.Add("")
$reportLines.Add("## Arquivos removidos por inteiro")
$reportLines.Add("")

foreach ($removedFile in $stats.RemovedWholeFiles) {
    $reportLines.Add("- $removedFile")
}

[System.IO.File]::WriteAllLines($ReportPath, $reportLines.ToArray(), $utf8Bom)
