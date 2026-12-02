param([string]$FeedFile, [string]$Archive = (Join-Path $PSScriptRoot '../site/news.json'))
$ErrorActionPreference = 'Stop'
$rows = @{}
if (Test-Path $archive) {
  foreach ($row in (Get-Content $archive -Raw -Encoding utf8 | ConvertFrom-Json).articles) { $rows[$row.url] = $row }
}
$policy = 'https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm'
$rows[$policy] = @{url=$policy; title='四部门发布《人工智能生成合成内容标识办法》'; date='2025-03-14'; source='中国网信网'; category='政策观察'; summary='《办法》明确了显式和隐式标识要求，覆盖生成合成内容的制作与传播，自 2025 年 9 月 1 日起施行。'}
$raw = if ($FeedFile) {Get-Content -Raw -Encoding utf8 $FeedFile} else { (Invoke-WebRequest 'https://www.ithome.com/rss/' -TimeoutSec 30).Content }
[xml]$feed = $raw
if (!$feed.rss.channel.item) { throw 'RSS 未返回文章' }
foreach ($item in $feed.rss.channel.item) {
  $title = [string]$item.title
  if ($title -notmatch '\bAI\b|人工智能|大模型|生成式|Claude|OpenAI|DeepSeek|Gemini|智谱|Anthropic|大语言模型') {continue}
  $url = [string]$item.link
  if ($url -notmatch '^https://www\.ithome\.com/') {continue}
  $category = if ($title -match '法案|条例|监管|法规|征求意见|指导意见|管理办法') {'政策观察'} elseif ($title -match '模型|GLM|GPT|Gemini|Claude' -and $title -match '开源|上线|发布|推出' -and $title -notmatch '应用|客户端|工具栏') {'模型发布'} else {'行业动态'}
  $body = [Net.WebUtility]::HtmlDecode(([string]$item.description -replace '<[^>]+>', ' ')) -replace '\s+',' '
  $body = ($body.Trim() -replace '^IT之家\s*\d+\s*月\s*\d+\s*日消息[，,：:]?','').Trim()
  $summary = ($body -split '(?<=。)',2)[0]
  if (!$summary -or $summary.Length -gt 100) {$summary=$title}
  if ($summary.Length -gt 100) {$summary=$summary.Substring(0,99)+'…'}
  $rows[$url] = @{title=$title;url=$url;date=([DateTimeOffset]::Parse($item.pubDate).ToOffset([TimeSpan]::FromHours(8)).ToString('yyyy-MM-dd'));source='IT之家';category=$category;summary=$summary}
}
$temp = "$archive.$PID.tmp"
@{updated=[DateTimeOffset]::UtcNow.ToString('o');articles=@($rows.Values | Sort-Object { $_.date } , { $_.url } -Descending)} | ConvertTo-Json -Depth 4 | Set-Content $temp -Encoding utf8NoBOM
[IO.File]::Move($temp,$archive,$true)

