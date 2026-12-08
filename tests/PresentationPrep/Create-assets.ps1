Add-Type -AssemblyName System.Drawing
$assetRoot=Join-Path $PSScriptRoot 'assets'
New-Item -ItemType Directory -Force $assetRoot | Out-Null
$letters=@('YF','IU','AR','CS','ZL','JR','AO','SK','MF','DA','CU','NS','JS','RS','MS','SS','AS','N7','PR','AA','JE','ZU')
$colors=@('#142438','#145C58','#725119','#244A37','#804933','#55416D')
for($i=0;$i -lt $letters.Count;$i++){
 $bitmap=[Drawing.Bitmap]::new(320,320);$g=[Drawing.Graphics]::FromImage($bitmap)
 try{$g.SmoothingMode=[Drawing.Drawing2D.SmoothingMode]::AntiAlias;$g.Clear([Drawing.Color]::FromArgb(245,247,250));$base=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($colors[$i%6]));$lime=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#B6FF48'));$white=[Drawing.SolidBrush]::new([Drawing.Color]::White);$font=[Drawing.Font]::new('Arial',62,[Drawing.FontStyle]::Bold);$pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#B6FF48'),5)
 $points=[Drawing.Point[]]@([Drawing.Point]::new(45,33),[Drawing.Point]::new(275,33),[Drawing.Point]::new(260,220),[Drawing.Point]::new(160,290),[Drawing.Point]::new(60,220));$g.FillPolygon($base,$points);$g.DrawPolygon($pen,$points);$sf=[Drawing.StringFormat]::new();$sf.Alignment=[Drawing.StringAlignment]::Center;$g.DrawString($letters[$i],$font,$white,[Drawing.RectangleF]::new(45,83,230,100),$sf);$g.FillEllipse($lime,142,202,36,36);$bitmap.Save((Join-Path $assetRoot ('team-{0:00}.png' -f ($i+1))),[Drawing.Imaging.ImageFormat]::Png);$sf.Dispose();$font.Dispose();$pen.Dispose();$base.Dispose();$lime.Dispose();$white.Dispose()
 }finally{$g.Dispose();$bitmap.Dispose()}
}
# A genuine one-page PDF with an explicit demo watermark, never a forged ownership claim.
$objects=@('<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>')
$stream="BT /F1 26 Tf 60 700 Td (KICKS DEMO ONLY) Tj 0 -55 Td /F1 12 Tf (Fictional ownership upload for administrator review.) Tj 0 -30 Td (NOT AN OWNERSHIP DOCUMENT. NO REAL PROPERTY CLAIM.) Tj ET"
$objects+=('<< /Length '+$stream.Length+" >>`nstream`n"+$stream+"`nendstream")
$pdf="%PDF-1.4`n";$offsets=@(0);for($j=0;$j -lt $objects.Count;$j++){$offsets+=$pdf.Length;$pdf+=([string]($j+1)+" 0 obj`n"+$objects[$j]+"`nendobj`n")};$xref=$pdf.Length;$pdf+="xref`n0 6`n0000000000 65535 f `n";foreach($o in $offsets[1..5]){$pdf+=('{0:0000000000} 00000 n ' -f $o)+"`n"};$pdf+="trailer`n<< /Size 6 /Root 1 0 R >>`nstartxref`n$xref`n%%EOF`n";[IO.File]::WriteAllBytes((Join-Path $assetRoot 'DEMO-ownership.pdf'),[Text.Encoding]::ASCII.GetBytes($pdf))
# Fictional player avatars: club-colour silhouettes, not photographs of real people.
for($i=1;$i -le 170;$i++){
 $bitmap=[Drawing.Bitmap]::new(160,160);$g=[Drawing.Graphics]::FromImage($bitmap)
 try{$g.SmoothingMode=[Drawing.Drawing2D.SmoothingMode]::AntiAlias;$g.Clear([Drawing.ColorTranslator]::FromHtml($colors[$i%6]));$shirt=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#B6FF48'));$face=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#E3EAE9'));$g.FillEllipse($face,55,24,50,50);$g.FillEllipse($shirt,28,82,104,110);$bitmap.Save((Join-Path $assetRoot ('avatar-{0:000}.png' -f $i)),[Drawing.Imaging.ImageFormat]::Png);$shirt.Dispose();$face.Dispose()}finally{$g.Dispose();$bitmap.Dispose()}
}
