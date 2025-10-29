param(
  [string]$ApiKey
)

# DeepSeek代理守护脚本：保持代理服务存活并在异常时自动重启
$ErrorActionPreference = 'Stop'
$wd = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $wd
$log = Join-Path $wd 'proxy.log'

if ($ApiKey) { $env:DEEPSEEK_API_KEY = $ApiKey }

Write-Host "[Watchdog] DeepSeek代理守护启动，日志: $log" -ForegroundColor Cyan

while ($true) {
  # 启动代理进程（输出重定向到日志）
  $proc = Start-Process -FilePath 'python' -ArgumentList 'deepseek_proxy.py' -WorkingDirectory $wd -RedirectStandardOutput $log -RedirectStandardError $log -NoNewWindow -PassThru
  Write-Host "[Watchdog] 代理进程PID: $($proc.Id) 已启动" -ForegroundColor Green

  # 健康检查循环：每15秒检查一次
  while (-not $proc.HasExited) {
    Start-Sleep -Seconds 15
    try {
      Invoke-WebRequest -Uri 'http://localhost:3000/health' -UseBasicParsing -TimeoutSec 5 | Out-Null
    } catch {
      Write-Host '[Watchdog] 健康检查失败，正在重启代理…' -ForegroundColor Yellow
      try { $proc.Kill() } catch {}
      break
    }
  }

  Write-Host "[Watchdog] 代理退出，5秒后重启… (ExitCode=$($proc.ExitCode))" -ForegroundColor Yellow
  Start-Sleep -Seconds 5
}