# Sync Plugins to GitHub Repository
# 将本地插件同步到 GitHub 插件仓库
# 用法: .\scripts\sync-plugins.ps1

param(
    [string]$PluginRepo = "anjaymi/meowthink-plugins",
    [string]$Branch = "main"
)

$ErrorActionPreference = "Stop"

Write-Host "=== MeowThink Plugin Sync ===" -ForegroundColor Cyan
Write-Host ""

# 配置
$PluginsDir = "extensions/external"
$TempDir = "$env:TEMP\meowthink-plugin-sync"
$RepoUrl = "https://github.com/$PluginRepo.git"

# 检查插件目录
if (-not (Test-Path $PluginsDir)) {
    Write-Host "Error: Plugin directory not found: $PluginsDir" -ForegroundColor Red
    exit 1
}

# 清理临时目录
if (Test-Path $TempDir) {
    Remove-Item -Recurse -Force $TempDir
}
New-Item -ItemType Directory -Path $TempDir | Out-Null

Write-Host "Cloning plugin repository..." -ForegroundColor Yellow
git clone --depth 1 --branch $Branch $RepoUrl $TempDir
if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: Failed to clone repository" -ForegroundColor Red
    exit 1
}

# 创建 plugins 目录
$PluginsTargetDir = "$TempDir/plugins"
if (-not (Test-Path $PluginsTargetDir)) {
    New-Item -ItemType Directory -Path $PluginsTargetDir | Out-Null
}

# 同步插件
Write-Host ""
Write-Host "Syncing plugins..." -ForegroundColor Yellow

$PluginCount = 0
$Plugins = @()

Get-ChildItem -Path $PluginsDir -Directory | ForEach-Object {
    $PluginName = $_.Name
    $PluginPath = $_.FullName
    
    # 跳过模板
    if ($PluginName -eq "_template") {
        Write-Host "  Skipping: $PluginName (template)" -ForegroundColor Gray
        return
    }
    
    # 检查 manifest.json
    $ManifestPath = Join-Path $PluginPath "manifest.json"
    if (-not (Test-Path $ManifestPath)) {
        Write-Host "  Skipping: $PluginName (no manifest.json)" -ForegroundColor Gray
        return
    }
    
    Write-Host "  Syncing: $PluginName" -ForegroundColor Green
    
    # 复制插件
    $TargetPath = "$PluginsTargetDir/$PluginName"
    if (Test-Path $TargetPath) {
        Remove-Item -Recurse -Force $TargetPath
    }
    Copy-Item -Recurse -Path $PluginPath -Destination $TargetPath
    
    # 读取 manifest 信息
    $Manifest = Get-Content $ManifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $Plugins += @{
        id = $Manifest.id
        name = $Manifest.name
        description = $Manifest.description
        version = $Manifest.version
        author = $Manifest.author
        icon = if ($Manifest.icon) { $Manifest.icon } else { "puzzle" }
        category = if ($Manifest.category) { $Manifest.category } else { "other" }
        tags = if ($Manifest.tags) { $Manifest.tags } else { @() }
        repo = $PluginRepo
        branch = $Branch
        path = "plugins/$PluginName"
        homepage = "https://github.com/$PluginRepo/tree/$Branch/plugins/$PluginName"
        downloads = 0
        stars = 0
        updatedAt = (Get-Date).ToString("yyyy-MM-ddTHH:mm:ssZ")
    }
    
    $PluginCount++
}

Write-Host ""
Write-Host "Generating index.json..." -ForegroundColor Yellow

# 生成 index.json
$Index = @{
    version = "1.0.0"
    updatedAt = (Get-Date).ToString("yyyy-MM-ddTHH:mm:ssZ")
    plugins = $Plugins
}

$IndexJson = $Index | ConvertTo-Json -Depth 10
$IndexJson | Out-File -FilePath "$TempDir/index.json" -Encoding UTF8

Write-Host ""
Write-Host "Committing and pushing..." -ForegroundColor Yellow

# Git 操作
Push-Location $TempDir
try {
    git add -A
    
    $Status = git status --porcelain
    if (-not $Status) {
        Write-Host "No changes to commit" -ForegroundColor Gray
    } else {
        git commit -m "Sync $PluginCount plugin(s) from local"
        git push origin $Branch
        Write-Host ""
        Write-Host "Successfully synced $PluginCount plugin(s)!" -ForegroundColor Green
    }
} finally {
    Pop-Location
}

# 清理
Remove-Item -Recurse -Force $TempDir

Write-Host ""
Write-Host "Done!" -ForegroundColor Cyan
