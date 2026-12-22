<#
.SYNOPSIS
  Script tách nền 2-pass defringe + xóa lỗ trắng kín theo seed + chuẩn hóa canvas 1px=1px + xuất ảnh kiểm tra trên nền xanh navy (#183458).
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\process-sprites.ps1 -ConfigPath .\jobs.json
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$ConfigPath
)

$ErrorActionPreference = 'Stop'

Add-Type -ReferencedAssemblies @('System.Drawing') -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public class BossSpriteCleaner
{
    public static Bitmap RemoveBg(string inputPath, int whiteMin, double[] seedXY)
    {
        using (var src = new Bitmap(inputPath))
        {
            int w = src.Width, h = src.Height;
            var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp)) { g.DrawImage(src, 0, 0, w, h); }

            var rect = new Rectangle(0, 0, w, h);
            var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            int bytes = Math.Abs(data.Stride) * h;
            byte[] buf = new byte[bytes];
            Marshal.Copy(data.Scan0, buf, 0, bytes);
            int stride = data.Stride;

            bool[] isBg = new bool[w * h];
            var q = new Queue<int>();

            Func<int, int, int, bool> isWhite = (x, y, thresh) =>
            {
                int idx = y * stride + x * 4;
                byte b = buf[idx], g = buf[idx + 1], r = buf[idx + 2];
                int minC = Math.Min(r, Math.Min(g, b));
                int maxC = Math.Max(r, Math.Max(g, b));
                return minC >= thresh && (maxC - minC) <= 26;
            };

            Action<int, int, int> enqueue = (x, y, thresh) =>
            {
                if (x < 0 || x >= w || y < 0 || y >= h) return;
                int p = y * w + x;
                if (!isBg[p] && isWhite(x, y, thresh))
                {
                    isBg[p] = true;
                    q.Enqueue(p);
                }
            };

            for (int x = 0; x < w; x++) { enqueue(x, 0, whiteMin); enqueue(x, h - 1, whiteMin); }
            for (int y = 0; y < h; y++) { enqueue(0, y, whiteMin); enqueue(w - 1, y, whiteMin); }

            if (seedXY != null)
            {
                for (int i = 0; i + 1 < seedXY.Length; i += 2)
                {
                    int sx = (int)Math.Round(seedXY[i] * w);
                    int sy = (int)Math.Round(seedXY[i + 1] * h);
                    enqueue(sx, sy, Math.Max(212, whiteMin - 8));
                }
            }

            int[] dx = { 1, -1, 0, 0 };
            int[] dy = { 0, 0, 1, -1 };

            while (q.Count > 0)
            {
                int p = q.Dequeue();
                int x = p % w, y = p / w;
                for (int d = 0; d < 4; d++) enqueue(x + dx[d], y + dy[d], whiteMin);
            }

            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++)
                    if (isBg[y * w + x]) buf[y * stride + x * 4 + 3] = 0;

            // 2-pass halo defringe (2px)
            for (int pass = 0; pass < 2; pass++)
            {
                bool[] newlyClear = new bool[w * h];
                for (int y = 1; y < h - 1; y++)
                {
                    for (int x = 1; x < w - 1; x++)
                    {
                        int p = y * w + x;
                        if (isBg[p]) continue;
                        bool touchesBg = isBg[y * w + (x - 1)] || isBg[y * w + (x + 1)] ||
                                         isBg[(y - 1) * w + x] || isBg[(y + 1) * w + x];
                        if (!touchesBg) continue;

                        int idx = y * stride + x * 4;
                        byte b = buf[idx], g = buf[idx + 1], r = buf[idx + 2];
                        int lum = (r * 299 + g * 587 + b * 114) / 1000;
                        int maxC = Math.Max(r, Math.Max(g, b));
                        int minC = Math.Min(r, Math.Min(g, b));

                        if (lum >= 218 && (maxC - minC) <= 30)
                        {
                            buf[idx + 3] = 0;
                            newlyClear[p] = true;
                        }
                        else if (lum >= 180 && (maxC - minC) <= 38)
                        {
                            int newA = (int)Math.Max(0, Math.Min(255, (230 - lum) * 5));
                            if (newA < buf[idx + 3]) buf[idx + 3] = (byte)newA;
                        }
                    }
                }
                for (int i = 0; i < w * h; i++) if (newlyClear[i]) isBg[i] = true;
            }

            Marshal.Copy(buf, 0, data.Scan0, bytes);
            bmp.UnlockBits(data);
            return bmp;
        }
    }

    public static void ProcessOne(
        string inputPath, string outputPath,
        int canvasW, int canvasH,
        int targetBodyH, double fixedScale,
        int groundY, int anchorX, bool useFootAnchor,
        int whiteMin, double[] seeds)
    {
        using (var clean = RemoveBg(inputPath, whiteMin, seeds))
        {
            int w = clean.Width, h = clean.Height;
            var rect = new Rectangle(0, 0, w, h);
            var data = clean.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            int bytes = Math.Abs(data.Stride) * h;
            byte[] buf = new byte[bytes];
            Marshal.Copy(data.Scan0, buf, 0, bytes);
            int stride = data.Stride;
            clean.UnlockBits(data);

            int minX = w, maxX = 0, minY = h, maxY = 0;
            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    if (buf[y * stride + x * 4 + 3] > 60)
                    {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }

            int bodyW = Math.Max(1, maxX - minX + 1);
            int bodyH = Math.Max(1, maxY - minY + 1);

            double refCenterX = (minX + maxX) / 2.0;
            if (useFootAnchor)
            {
                int footStartY = minY + (int)(bodyH * 0.88);
                int fMinX = w, fMaxX = 0;
                for (int y = footStartY; y <= maxY; y++)
                    for (int x = minX; x <= maxX; x++)
                        if (buf[y * stride + x * 4 + 3] > 80) { if (x < fMinX) fMinX = x; if (x > fMaxX) fMaxX = x; }
                if (fMaxX >= fMinX) refCenterX = (fMinX + fMaxX) / 2.0;
            }

            double scale = fixedScale > 0
                ? Math.Min(fixedScale, Math.Min((double)(canvasW - 12) / bodyW, (double)(groundY - 6) / bodyH))
                : (double)targetBodyH / bodyH;

            int drawW = (int)Math.Round(w * scale);
            int drawH = (int)Math.Round(h * scale);
            int targetX = anchorX > 0 ? anchorX : (canvasW / 2);
            int offsetX = (int)Math.Round(targetX - refCenterX * scale);
            int offsetY = (int)Math.Round(groundY - maxY * scale);

            var outDir = System.IO.Path.GetDirectoryName(outputPath);
            if (!string.IsNullOrEmpty(outDir)) System.IO.Directory.CreateDirectory(outDir);

            using (var outBmp = new Bitmap(canvasW, canvasH, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(outBmp))
            {
                g.Clear(Color.Transparent);
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.SmoothingMode = SmoothingMode.HighQuality;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.DrawImage(clean, new Rectangle(offsetX, offsetY, drawW, drawH));
                outBmp.Save(outputPath, ImageFormat.Png);
            }
            Console.WriteLine(string.Format("OK {0}: scale={1:F3}, body={2}x{3}",
                System.IO.Path.GetFileName(outputPath), scale, bodyW, bodyH));
        }
    }

    public static void MakeDarkAuditSheet(string[] paths, string outPath, int cw, int ch, int groundY)
    {
        int cols = Math.Min(3, Math.Max(1, paths.Length));
        int rows = (int)Math.Ceiling(paths.Length / (double)cols);
        using (var sheet = new Bitmap(cw * cols, ch * rows, PixelFormat.Format32bppArgb))
        using (var g = Graphics.FromImage(sheet))
        {
            g.Clear(Color.FromArgb(24, 52, 88)); // #183458 deep navy audit background
            using (var penLine = new Pen(Color.FromArgb(200, 255, 110, 90), 2))
            {
                for (int i = 0; i < paths.Length; i++)
                {
                    int ox = (i % cols) * cw;
                    int oy = (i / cols) * ch;
                    using (var im = new Bitmap(paths[i])) { g.DrawImage(im, ox, oy, cw, ch); }
                    g.DrawLine(penLine, ox, oy + groundY, ox + cw, oy + groundY);
                }
            }
            sheet.Save(outPath, ImageFormat.Png);
        }
    }
}
"@

$cfg = Get-Content -Raw -Path $ConfigPath -Encoding UTF8 | ConvertFrom-Json
$outFiles = @()

foreach ($j in $cfg.jobs) {
    $seeds = if ($j.seeds) { [double[]]@($j.seeds) } else { [double[]]@() }
    $cw = if ($j.canvasW) { [int]$j.canvasW } else { [int]$cfg.canvasW }
    $ch = if ($j.canvasH) { [int]$j.canvasH } else { [int]$cfg.canvasH }
    $gy = if ($j.groundY) { [int]$j.groundY } else { 482 }
    $ax = if ($j.anchorX) { [int]$j.anchorX } else { 0 }
    $th = if ($j.targetBodyH) { [int]$j.targetBodyH } else { 400 }
    $fs = if ($j.fixedScale) { [double]$j.fixedScale } else { 0.0 }
    $wm = if ($j.whiteMin) { [int]$j.whiteMin } else { 224 }
    $ufa = [bool]$j.useFootAnchor

    [BossSpriteCleaner]::ProcessOne($j.src, $j.dst, $cw, $ch, $th, $fs, $gy, $ax, $ufa, $wm, $seeds)
    $outFiles += $j.dst
}

if ($cfg.auditSheetPath -and $outFiles.Count -gt 0) {
    [BossSpriteCleaner]::MakeDarkAuditSheet($outFiles, $cfg.auditSheetPath, [int]$cfg.canvasW, [int]$cfg.canvasH, 482)
    Write-Output "Audit sheet saved: $($cfg.auditSheetPath)"
}
