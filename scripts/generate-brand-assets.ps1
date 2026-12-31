Add-Type -AssemblyName System.Drawing

$pine = [System.Drawing.ColorTranslator]::FromHtml("#1B4332")
$brass = [System.Drawing.ColorTranslator]::FromHtml("#D99126")
$cream = [System.Drawing.ColorTranslator]::FromHtml("#F4EFE4")
$terracotta = [System.Drawing.ColorTranslator]::FromHtml("#C84B31")
$ink = [System.Drawing.ColorTranslator]::FromHtml("#1B1917")

function Draw-CompassEmblem {
    param(
        [System.Drawing.Graphics]$g,
        [float]$cx,
        [float]$cy,
        [float]$scale
    )

    $pineBrush = New-Object System.Drawing.SolidBrush($pine)
    $creamBrush = New-Object System.Drawing.SolidBrush($cream)
    $terraBrush = New-Object System.Drawing.SolidBrush($terracotta)
    $outerPen = New-Object System.Drawing.Pen($brass, (26 * $scale))
    $innerPen = New-Object System.Drawing.Pen($brass, (18 * $scale))

    # Outer solid Brass ring (r = 190 in 512 space)
    $rOut = 190 * $scale
    $g.DrawEllipse($outerPen, ($cx - $rOut), ($cy - $rOut), ($rOut * 2), ($rOut * 2))

    # Inner segmented Brass ring (4 curved arcs with gaps at N, E, S, W)
    $rIn = 150 * $scale
    $arcRect = New-Object System.Drawing.RectangleF(($cx - $rIn), ($cy - $rIn), ($rIn * 2), ($rIn * 2))
    foreach ($startAngle in @(10, 100, 190, 280)) {
        $g.DrawArc($innerPen, $arcRect, $startAngle, 70)
    }

    # Helper to map 512-space point to target coordinates
    function P([float]$x, [float]$y) {
        return New-Object System.Drawing.PointF(($cx + ($x - 256) * $scale), ($cy + ($y - 256) * $scale))
    }

    # 4-point diagonal compass star (Cream)
    $starPts = [System.Drawing.PointF[]]@(
        (P 148 148),
        (P 256 214),
        (P 364 148),
        (P 298 256),
        (P 364 364),
        (P 256 298),
        (P 148 364),
        (P 214 256)
    )
    $g.FillPolygon($creamBrush, $starPts)

    # Northeast arm (Terracotta)
    $nePts = [System.Drawing.PointF[]]@(
        (P 256 256),
        (P 256 214),
        (P 364 148),
        (P 298 256)
    )
    $g.FillPolygon($terraBrush, $nePts)

    # Center cutout circle
    $rCenter = 22 * $scale
    $g.FillEllipse($pineBrush, ($cx - $rCenter), ($cy - $rCenter), ($rCenter * 2), ($rCenter * 2))

    $pineBrush.Dispose()
    $creamBrush.Dispose()
    $terraBrush.Dispose()
    $outerPen.Dispose()
    $innerPen.Dispose()
}

function Save-RoundedPath {
    param([float]$x, [float]$y, [float]$w, [float]$h, [float]$r)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function Generate-SquareIcon {
    param([string]$outPath, [int]$size, [bool]$rounded, [float]$emblemScale)
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    $bgBrush = New-Object System.Drawing.SolidBrush($pine)
    if ($rounded) {
        $path = Save-RoundedPath 0 0 $size $size ($size * 0.218)
        $g.FillPath($bgBrush, $path)
        $path.Dispose()
    } else {
        $g.FillRectangle($bgBrush, 0, 0, $size, $size)
    }
    $bgBrush.Dispose()

    Draw-CompassEmblem -g $g -cx ($size / 2.0) -cy ($size / 2.0) -scale (($size / 512.0) * $emblemScale)

    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
}

function Generate-OgImage {
    param([string]$outPath)
    $w = 1200
    $h = 630
    $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    # Rich Passport Pine background
    $pineBrush = New-Object System.Drawing.SolidBrush($pine)
    $g.FillRectangle($pineBrush, 0, 0, $w, $h)

    # Subtle inset dashed brass passport border
    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(145, 217, 145, 38), 3)
    $outerBorder = Save-RoundedPath 28 28 ($w - 56) ($h - 56) 28
    $g.DrawPath($borderPen, $outerBorder)
    $outerBorder.Dispose()
    $borderPen.Dispose()

    $dashPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(95, 244, 239, 228), 2)
    $dashPen.DashPattern = [float[]]@(8, 8)
    $innerBorder = Save-RoundedPath 44 44 ($w - 88) ($h - 88) 20
    $g.DrawPath($dashPen, $innerBorder)
    $innerBorder.Dispose()
    $dashPen.Dispose()

    # Brass Compass Emblem on left (great for both landscape cards and square crops!)
    Draw-CompassEmblem -g $g -cx 290 -cy 315 -scale 0.72

    # Wordmark + Tagline on right
    $creamBrush = New-Object System.Drawing.SolidBrush($cream)
    $brassBrush = New-Object System.Drawing.SolidBrush($brass)
    $mutedBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(225, 244, 239, 228))
    $terraBrush = New-Object System.Drawing.SolidBrush($terracotta)

    # Eyebrow pill (perfectly centered label)
    $pillRect = New-Object System.Drawing.RectangleF(535, 168, 266, 42)
    $pillPath = Save-RoundedPath 535 168 266 42 21
    $g.FillPath($terraBrush, $pillPath)
    $pillPath.Dispose()

    $eyebrowFont = New-Object System.Drawing.Font("Segoe UI", 15, [System.Drawing.FontStyle]::Bold)
    $sfCenter = New-Object System.Drawing.StringFormat
    $sfCenter.Alignment = [System.Drawing.StringAlignment]::Center
    $sfCenter.LineAlignment = [System.Drawing.StringAlignment]::Center
    $g.DrawString("GROUP TRIP MONEY", $eyebrowFont, $creamBrush, $pillRect, $sfCenter)
    $sfCenter.Dispose()

    $titleFont = New-Object System.Drawing.Font("Segoe UI", 86, [System.Drawing.FontStyle]::Bold)
    $g.DrawString("TripSplit", $titleFont, $creamBrush, 526, 218)

    $subFont = New-Object System.Drawing.Font("Segoe UI", 28, [System.Drawing.FontStyle]::Regular)
    $g.DrawString("Group Cash Box, Smart Pay Back", $subFont, $mutedBrush, 535, 362)
    $g.DrawString("& one-tap UPI QR codes.", $subFont, $mutedBrush, 535, 405)

    $urlFont = New-Object System.Drawing.Font("Consolas", 19, [System.Drawing.FontStyle]::Bold)
    $g.DrawString("tripsplit-gamma-nine.vercel.app", $urlFont, $brassBrush, 535, 480)

    $pineBrush.Dispose()
    $creamBrush.Dispose()
    $brassBrush.Dispose()
    $mutedBrush.Dispose()
    $terraBrush.Dispose()
    $eyebrowFont.Dispose()
    $titleFont.Dispose()
    $subFont.Dispose()
    $urlFont.Dispose()

    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
}

$publicDir = Join-Path (Get-Location) "public"
Generate-SquareIcon (Join-Path $publicDir "favicon-32x32.png") 32 $true 1.0
Generate-SquareIcon (Join-Path $publicDir "pwa-192x192.png") 192 $true 1.0
Generate-SquareIcon (Join-Path $publicDir "pwa-512x512.png") 512 $true 1.0
Generate-SquareIcon (Join-Path $publicDir "pwa-maskable-512x512.png") 512 $false 0.84
Generate-SquareIcon (Join-Path $publicDir "apple-touch-icon.png") 180 $false 0.90
Generate-OgImage (Join-Path $publicDir "og-image.png")

Write-Output "Generated Brass Compass Emblem icons + og-image.png (1200x630)"
