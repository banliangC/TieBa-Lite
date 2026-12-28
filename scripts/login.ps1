$ErrorActionPreference = "Stop"
Set-Location -Path (Split-Path -Parent $PSScriptRoot)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   清吧 - 登录免费 Expo 账号" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. 马上会自动打开浏览器，请在网页中点击「Continue with GitHub」授权登录。"
Write-Host "2. 如果浏览器没有自动弹出，请把下面显示的网址复制到浏览器打开。"
Write-Host "3. 记得在 iPhone 的 Expo Go 右上角头像里，也用同一个 GitHub 账号登录！"
Write-Host ""
& npx.cmd expo login --browser
Write-Host ""
Write-Host "操作已结束。如果显示登录成功，请关掉旧的预览窗口，再双击「启动预览.bat」扫码。" -ForegroundColor Green
Read-Host "按回车键关闭窗口"
