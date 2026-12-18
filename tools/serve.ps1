# Previews the app on this computer at http://localhost:8123 (no installs needed).
$root = (Split-Path $PSScriptRoot).TrimEnd('\') + '\'
$types = @{ '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css'; '.js' = 'text/javascript'; '.json' = 'application/json'; '.png' = 'image/png' }
$server = New-Object Net.HttpListener
$server.Prefixes.Add('http://localhost:8123/')
$server.Start()
'Serving on http://localhost:8123'
while ($server.IsListening) {
  $c = $server.GetContext()
  try {
    $rel = [uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
    if (-not $rel) { $rel = 'index.html' }
    $path = [IO.Path]::GetFullPath((Join-Path $root $rel))
    if ($path.StartsWith($root) -and (Test-Path $path -PathType Leaf)) {
      $bytes = [IO.File]::ReadAllBytes($path)
      $type = $types[[IO.Path]::GetExtension($path)]
      if ($type) { $c.Response.ContentType = $type }
      $c.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else { $c.Response.StatusCode = 404 }
  } catch { "error: $_" } finally { $c.Response.Close() }
}
