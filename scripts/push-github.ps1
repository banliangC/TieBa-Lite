$ErrorActionPreference = "Stop"
Set-Location -Path (Split-Path -Parent $PSScriptRoot)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   清吧 - 上传代码到 GitHub 并自动打包 IPA" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "目标仓库：https://github.com/banliangC/TieBa-Lite"
Write-Host "提示：接下来如果弹出浏览器或登录框，请点一次 GitHub 登录授权即可。"
Write-Host ""

& git.exe push -u origin main
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "推送 main 分支失败，请截图发给助手排查。" -ForegroundColor Red
    Write-Host ""
    Read-Host "按回车键关闭窗口"
    exit 1
}

& git.exe push origin v1.0.0
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "代码已上传，但推送标签 v1.0.0 失败（如果标签已存在可忽略，或去网页 Actions 手动点 Run workflow）。" -ForegroundColor Yellow
} else {
    Write-Host ""
    Write-Host "上传并触发云端 IPA 打包成功！" -ForegroundColor Green
}

Write-Host ""
Write-Host "接下来去这个网页等大约 10～15 分钟：" -ForegroundColor Cyan
Write-Host "  https://github.com/banliangC/TieBa-Lite/actions" -ForegroundColor Green
Write-Host "点开最新的 Build Unsigned iOS IPA 任务，跑完在底部 Artifacts 下载 qingba-unsigned-ipa。"
Write-Host ""
Read-Host "按回车键关闭窗口"
