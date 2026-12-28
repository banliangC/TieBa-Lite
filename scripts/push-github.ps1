$ErrorActionPreference = "Stop"
Set-Location -Path (Split-Path -Parent $PSScriptRoot)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   清吧 - 上传代码到 GitHub 并自动打包 IPA" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "目标仓库：https://github.com/banliangC/TieBa-Lite"
Write-Host ""

$gitArgs = @()
try {
    $ie = Get-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings" -ErrorAction SilentlyContinue
    if ($ie -and $ie.ProxyEnable -eq 1 -and $ie.ProxyServer) {
        $ps = [string]$ie.ProxyServer
        if ($ps -match "https=([^;]+)") {
            $ps = $Matches[1]
        } elseif ($ps -match "http=([^;]+)") {
            $ps = $Matches[1]
        }
        if ($ps -notmatch "^https?://") {
            $ps = "http://$ps"
        }
        $gitArgs = @("-c", "http.proxy=$ps", "-c", "https.proxy=$ps")
        Write-Host "检测到系统代理，已自动让 Git 走代理：$ps" -ForegroundColor DarkGray
    }
} catch {}

& git.exe @gitArgs push -u origin main
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "推送 main 分支失败，请截图发给助手排查。" -ForegroundColor Red
    Write-Host ""
    Read-Host "按回车键关闭窗口"
    exit 1
}

$latestTag = (& git.exe describe --tags --abbrev=0 2>$null)
if ($latestTag) {
    Write-Host "正在推送触发标签：$latestTag"
    & git.exe @gitArgs push origin $latestTag
    if ($LASTEXITCODE -ne 0) {
        Write-Host ""
        Write-Host "代码已上传，但推送标签 $latestTag 失败（如果标签已存在可忽略，或去网页 Actions 手动点 Run workflow）。" -ForegroundColor Yellow
    } else {
        Write-Host ""
        Write-Host "上传并触发云端 IPA 打包成功！（标签 $latestTag）" -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "接下来去这个网页等待（Intel 服务器约 15～25 分钟）：" -ForegroundColor Cyan
Write-Host "  https://github.com/banliangC/TieBa-Lite/actions" -ForegroundColor Green
Write-Host "点开最新的 Build Unsigned iOS IPA 任务，跑完在底部 Artifacts 下载 qingba-unsigned-ipa。"
Write-Host ""
Read-Host "按回车键关闭窗口"
