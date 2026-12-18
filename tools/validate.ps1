# Checks every lesson file. Run from the project folder:
#   powershell -ExecutionPolicy Bypass -File tools/validate.ps1
# Keep this file ASCII only: Windows PowerShell 5.1 misreads accents in scripts.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$script:errors = @()
function Add-Problem($where, $msg) { $script:errors += "${where}: $msg" }
function Read-Json($path) { [IO.File]::ReadAllText($path, [Text.Encoding]::UTF8) | ConvertFrom-Json }
function Test-Fields($obj, $names, $where) {
  foreach ($n in $names) {
    $v = $obj.$n
    if ($null -eq $v -or ($v -is [string] -and -not $v.Trim())) { Add-Problem $where "missing '$n'" }
  }
}
function Test-Items($items, $where) {
  $i = 0
  foreach ($q in $items) {
    $i++; Test-Fields $q @('q', 'options', 'answer', 'why') "$where question $i"
    if (@($q.options).Count -lt 3) { Add-Problem "$where question $i" 'needs at least 3 options' }
    if (@($q.options | Select-Object -Unique).Count -ne @($q.options).Count) { Add-Problem "$where question $i" 'repeated option' }
    if ($q.answer -isnot [int] -or $q.answer -lt 0 -or $q.answer -ge @($q.options).Count) { Add-Problem "$where question $i" 'answer is out of range' }
  }
}

$config = Read-Json "$root\config.json"
$plan = @((Read-Json "$root\curriculum.json").days)
$start = [datetime]$config.startDate
for ($i = 0; $i -lt $plan.Count; $i++) {
  if ($plan[$i].day -ne $i + 1 -or $plan[$i].date -ne $start.AddDays($i).ToString('yyyy-MM-dd')) { Add-Problem 'curriculum.json' "day $($i + 1) has the wrong number or date" }
}
if ($plan[-1].date -ne $config.examDate) { Add-Problem 'curriculum.json' 'the last day is not the exam date' }

$testOf = @{ R = 'reading'; L = 'listening'; W = 'writing'; S = 'speaking' }
$latinAmerican = '\b(celular|computadora|carro|jugo|departamento|boleto|manejar|platicar|papas)\b'
$seen = @{}
$files = @(Get-ChildItem "$root\lessons\day-*.json" | Sort-Object Name)
if ($files.Count -ne $config.lessonsReady) { Add-Problem 'config.json' "lessonsReady is $($config.lessonsReady) but there are $($files.Count) lesson files" }

$n = 0
foreach ($f in $files) {
  $n++; $w = $f.Name
  if ($w -ne ('day-{0:000}.json' -f $n)) { Add-Problem $w "expected day-$('{0:000}' -f $n).json" }
  try { $l = Read-Json $f.FullName } catch { Add-Problem $w "not valid JSON: $(($_.Exception.Message -split "`n")[0])"; continue }
  Test-Fields $l @('day', 'date', 'theme', 'goal', 'minutes', 'tests', 'vocab', 'grammar', 'phrases', 'exam', 'quiz', 'review') $w
  $p = $plan[$n - 1]
  if ($l.day -ne $n) { Add-Problem $w 'wrong day number' }
  foreach ($k in 'date', 'theme', 'minutes') { if ($l.$k -ne $p.$k) { Add-Problem $w "$k does not match curriculum.json" } }
  $codes = @($l.exam | ForEach-Object { $_.test.Substring(0, 1).ToUpper() + ($_.task -replace '\D', '') })
  if (($codes -join ' ') -ne (@($p.exam) -join ' ')) { Add-Problem $w "exam tasks are '$codes' but the curriculum says '$($p.exam)'" }
  $want = @($p.exam | ForEach-Object { $testOf[$_.Substring(0, 1)] } | Select-Object -Unique)
  if (($l.tests -join ' ') -ne ($want -join ' ')) { Add-Problem $w "tests should be '$want'" }

  if (@($l.vocab).Count -lt 10 -or @($l.vocab).Count -gt 15) { Add-Problem $w "has $(@($l.vocab).Count) words, needs 10-15" }
  foreach ($v in $l.vocab) {
    Test-Fields $v @('es', 'en', 'ex', 'exEn') "$w vocab '$($v.es)'"
    if ($seen[$v.es]) { Add-Problem $w "'$($v.es)' was already taught on day $($seen[$v.es])" } else { $seen[$v.es] = $n }
  }
  Test-Fields $l.grammar @('title', 'explain', 'examples', 'mistakes') "$w grammar"
  if ($l.grammar.table) { foreach ($r in $l.grammar.table.rows) { if (@($r).Count -ne @($l.grammar.table.head).Count) { Add-Problem "$w grammar" 'table row has the wrong number of cells' } } }
  foreach ($x in $l.grammar.examples) { Test-Fields $x @('es', 'en') "$w grammar example" }
  foreach ($x in $l.grammar.mistakes) { Test-Fields $x @('wrong', 'right', 'why') "$w grammar mistake" }
  Test-Fields $l.phrases @('situation', 'items') "$w phrases"
  foreach ($x in $l.phrases.items) { Test-Fields $x @('es', 'en') "$w phrase" }

  foreach ($t in $l.exam) {
    $tw = "$w $($t.test) $($t.task)"
    Test-Fields $t @('test', 'task', 'instructions', 'instructionsEn') $tw
    switch ($t.test) {
      'reading' { Test-Fields $t @('texts', 'items') $tw; foreach ($x in $t.texts) { Test-Fields $x @('text') $tw }; Test-Items $t.items $tw }
      'listening' {
        Test-Fields $t @('tracks', 'items') $tw; Test-Items $t.items $tw
        foreach ($x in $t.tracks) { Test-Fields $x @('label', 'lines') $tw; foreach ($y in $x.lines) { if ($y.who -notin 'M', 'F' -or -not $y.text) { Add-Problem $tw 'each line needs who (M/F) and text' } } }
      }
      'writing' {
        Test-Fields $t @('bullets', 'words', 'checklist', 'model', 'modelEn') $tw
        $c = [regex]::Matches($t.model, '\S+').Count
        if ($c -lt $t.words[0] -or $c -gt $t.words[1]) { Add-Problem $tw "model answer has $c words, should be $($t.words[0])-$($t.words[1])" }
      }
      'speaking' { Test-Fields $t @('bullets', 'prep', 'talk', 'model', 'modelEn') $tw; if ($t.task -match '2' -and -not $t.scene) { Add-Problem $tw 'task 2 needs a scene' } }
      default { Add-Problem $tw 'unknown test' }
    }
  }
  if (@($l.quiz).Count -lt 8 -or @($l.quiz).Count -gt 10) { Add-Problem $w 'quiz needs 8-10 questions' }
  Test-Items $l.quiz "$w quiz"
  if ((@($l.review.daysBack) -join ' ') -ne '1 3 7 14') { Add-Problem $w 'review.daysBack should be 1, 3, 7, 14' }
  $hit = [regex]::Match([IO.File]::ReadAllText($f.FullName, [Text.Encoding]::UTF8), $latinAmerican, 'IgnoreCase')
  if ($hit.Success) { Add-Problem $w "'$($hit.Value)' is not Spain Spanish" }
}

if ($script:errors.Count) { $script:errors | ForEach-Object { "X $_" }; "$($script:errors.Count) problem(s)"; exit 1 }
"OK: $($files.Count) lessons and $($plan.Count) planned days are valid."
