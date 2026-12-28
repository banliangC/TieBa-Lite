$ErrorActionPreference = "Stop"
Set-Location -Path (Split-Path -Parent $PSScriptRoot)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   清吧 - 正在启动预览服务..." -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "启动成功后："
Write-Host "  1. 按键盘上的 w 键，可在电脑浏览器打开预览"
Write-Host "  2. 用 iPhone 自带相机扫二维码，即可在 Expo Go 打开体验"
Write-Host "     （首次使用请先双击「登录Expo账号.bat」，并在手机端登录同一个账号）"
Write-Host ""
& npx.cmd expo start
Write-Host ""
Read-Host "按回车键关闭窗口"
