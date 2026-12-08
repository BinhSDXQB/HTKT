# QV-09 (V17-QLVT): gioi han kich thuoc yeu cau cho /api/qlvt tai IIS, site QL-HTKT (reverse proxy -> localhost:3001).
# Tep thuan ASCII (PowerShell 5.1).
#
#   XemTruoc : in web.config moi ra man hinh, KHONG ghi gi.
#   Ap       : sao luu web.config vao $ThuMucSaoLuu (kiem bang bam) roi them 2 the <location> co dau nhan. HIGH: chi chay
#              khi nguoi dung duyet rieng. In cau hinh HIEU LUC IIS doc lai sau khi ghi.
#   HoanTac  : sao luu ban hien tai roi go 2 the <location> CHI KHI giong het ban script tao (kem dau nhan); khac -> dung.
#   Thu      : gui POST KHONG xac thuc qua IIS ngay tren may chu (127.0.0.1). Moi phan hoi phai nhan dien DUOC:
#              NODE (JSON {"error":...} cua route, hoac trang 404 cua Next), IIS_CHAN (404 + "404.13"); con lai = FAIL.
#              Khong ghi du lieu: moi route deu kiem token/phien truoc khi lam gi (401/403).
#              -KyVong TruocAp: moi yeu cau phai toi Node. -KyVong SauAp: dung nguong moi chan.
#
# IIS requestFiltering tra 404 substatus 13 (khong phai 413). Ma ung dung tu tra 413 o nguong cua no (2 MB / 12 MB), va
# cac API JSON khac tra 400 khi body vuot 3 MiB (docDoiTuong, dem byte khi doc luong).
# Vi du:  powershell -NoProfile -ExecutionPolicy Bypass -File tools\qlvt\iis\gioi-han-iis-qv09.ps1 -Viec XemTruoc
param(
  [Parameter(Mandatory = $true)][ValidateSet('XemTruoc', 'Ap', 'HoanTac', 'Thu')][string]$Viec,
  [string]$Tep = 'C:\inetpub\ql-htkt\web.config',
  [string]$ThuMucSaoLuu = 'C:\Backup_QLHTKT\iis',
  [ValidateSet('TruocAp', 'SauAp')][string]$KyVong = 'SauAp',
  [string]$TenMien = 'qlhtkt.htkt.com.vn',
  [string]$TenSite = 'QL-HTKT'
)
$ErrorActionPreference = 'Stop'

# Nguong IIS = nguong cua ma + du phong. Duong dan con (danh-sach) ghi de duong dan cha (qlvt).
$GioiHan = @(
  @{ Duong = 'api/qlvt'; Byte = 3145728 },           # 3 MiB: goi so tong hop (ma 2 MiB) + API JSON khac (ma 3 MiB)
  @{ Duong = 'api/qlvt/danh-sach'; Byte = 13631488 } # 13 MiB: danh sach giay (ma 12 MiB)
)
$DauNhan = 'QV-09 gioi han kich thuoc /api/qlvt'

function XmlMau($g) {
  return '<location path="' + $g.Duong + '"><system.webServer><security><requestFiltering><requestLimits maxAllowedContentLength="' +
    $g.Byte + '" /></requestFiltering></security></system.webServer></location>'
}

function Doc-Tep {
  # Tra ve: xml, co BOM khong, bam SHA256 luc doc (de kiem khong ai ghi chen truoc khi thay).
  $b = [IO.File]::ReadAllBytes($Tep)
  $bom = ($b.Length -ge 3 -and $b[0] -eq 0xEF -and $b[1] -eq 0xBB -and $b[2] -eq 0xBF)
  $x = New-Object System.Xml.XmlDocument
  $x.PreserveWhitespace = $true
  $x.Load($Tep)
  if ($x.FirstChild -is [System.Xml.XmlDeclaration] -and $x.FirstChild.Encoding -and $x.FirstChild.Encoding -notmatch '^(?i)utf-8$') {
    throw "web.config khai bao encoding '$($x.FirstChild.Encoding)': script chi ho tro UTF-8."
  }
  return @{ Xml = $x; Bom = $bom; Bam = (Get-FileHash -LiteralPath $Tep -Algorithm SHA256).Hash }
}

function Tim-Location($x, [string]$p) {
  return $x.DocumentElement.SelectSingleNode("location[@path='$p']")
}

function Truoc-KhongTrang($n) {
  $t = $n.PreviousSibling
  while ($t -and ($t.NodeType -eq [System.Xml.XmlNodeType]::Whitespace -or $t.NodeType -eq [System.Xml.XmlNodeType]::SignificantWhitespace)) { $t = $t.PreviousSibling }
  return $t
}

function Them-GioiHan($x) {
  foreach ($g in $GioiHan) {
    if (Tim-Location $x $g.Duong) { throw "Da co <location path='$($g.Duong)'>: khong ap chong. Xem lai tep truoc." }
  }
  foreach ($g in $GioiHan) {
    [void]$x.DocumentElement.AppendChild($x.CreateComment(" $DauNhan "))
    $f = $x.CreateDocumentFragment()
    $f.InnerXml = XmlMau $g
    [void]$x.DocumentElement.AppendChild($f)
    if ((Tim-Location $x $g.Duong).OuterXml -ne (XmlMau $g)) { throw 'Noi bo: the vua tao khac mau.' }
  }
}

function Go-GioiHan($x) {
  # Kiem HET truoc khi go cai nao: ca hai phai giong het mau va co dau nhan ngay truoc.
  $go = @()
  foreach ($g in $GioiHan) {
    $loc = Tim-Location $x $g.Duong
    if (-not $loc) { continue }
    $dau = Truoc-KhongTrang $loc
    if ($loc.OuterXml -ne (XmlMau $g) -or -not $dau -or $dau.NodeType -ne [System.Xml.XmlNodeType]::Comment -or $dau.Value.Trim() -ne $DauNhan) {
      throw "<location path='$($g.Duong)'> khac ban QV-09 (hoac thieu dau nhan): khong go, xu ly tay."
    }
    $go += , @($dau, $loc)
  }
  foreach ($cap in $go) { [void]$x.DocumentElement.RemoveChild($cap[0]); [void]$x.DocumentElement.RemoveChild($cap[1]) }
  return $go.Count
}

function Sao-Luu {
  if (-not (Test-Path $ThuMucSaoLuu)) { New-Item -ItemType Directory -Force $ThuMucSaoLuu | Out-Null }
  $dich = Join-Path $ThuMucSaoLuu ('web.config.' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '-' + [guid]::NewGuid().ToString('N').Substring(0, 6) + '.bak')
  Copy-Item -LiteralPath $Tep -Destination $dich
  if ((Get-FileHash -LiteralPath $dich -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $Tep -Algorithm SHA256).Hash) { throw "Sao luu loi (bam khac): $dich" }
  Write-Output "Da sao luu (bam khop): $dich"
}

function Ghi-Xml($d) {
  $tam = "$Tep.qv09tmp"
  # OuterXml giu nguyen khai bao va khoang trang goc; giu BOM neu tep goc co -> hoan tac tra lai dung tung byte.
  [IO.File]::WriteAllText($tam, $d.Xml.OuterXml, (New-Object System.Text.UTF8Encoding($d.Bom)))
  $kiem = New-Object System.Xml.XmlDocument
  $kiem.Load($tam)   # doc lai duoc moi thay tep that
  if ((Get-FileHash -LiteralPath $Tep -Algorithm SHA256).Hash -ne $d.Bam) {
    Remove-Item -LiteralPath $tam -Force
    throw 'web.config da bi thay doi tu luc doc: dung, chay lai.'
  }
  Move-Item -LiteralPath $tam -Destination $Tep -Force
}

function In-HieuLuc {
  Import-Module WebAdministration
  foreach ($p in @('api/qlvt', 'api/qlvt/danh-sach', 'api/qlvt/dong-bo', 'api/khac')) {
    $v = Get-WebConfigurationProperty -PSPath "IIS:\Sites\$TenSite\$p" -Filter 'system.webServer/security/requestFiltering/requestLimits' -Name maxAllowedContentLength
    Write-Output ("Hieu luc IIS /{0}: maxAllowedContentLength = {1}" -f $p, $v.Value)
  }
}

function Gui([string]$thuMuc, [string]$duong, [long]$byte, [switch]$Chunked) {
  $f = Join-Path $thuMuc "goi-$byte.bin"
  if (-not (Test-Path $f)) { $fs = [IO.File]::Create($f); $fs.SetLength($byte); $fs.Close() }
  $than = Join-Path $thuMuc 'than.txt'
  if (Test-Path $than) { Remove-Item $than -Force }
  $them = @()
  if ($Chunked) { $them = @('-H', 'Transfer-Encoding: chunked') }
  $ma = & curl.exe -s -o $than -w '%{http_code}' --max-time 120 --resolve "${TenMien}:443:127.0.0.1" -X POST `
    -H 'Content-Type: application/json' @them --data-binary "@$f" "https://$TenMien/$duong"
  $thoat = $LASTEXITCODE
  $t = ''
  if (Test-Path $than) { $t = [IO.File]::ReadAllText($than) }
  $loai = 'KHAC'
  if ($thoat -ne 0 -or $ma -notmatch '^\d{3}$' -or $ma -eq '000') { $loai = "LOI_CURL($thoat)" }
  elseif ($ma -eq '404' -and $t -match '404\.13') { $loai = 'IIS_CHAN' }
  elseif ($t -match '^\s*\{"error":') { $loai = 'NODE' }
  elseif ($ma -eq '404' -and $t -match '<html lang="vi"') { $loai = 'NODE' }   # trang 404 cua Next
  return @{ Ma = $ma; Loai = $loai; Dau = ($t -replace '\s+', ' ').Substring(0, [Math]::Min(90, $t.Length)) }
}

switch ($Viec) {
  'XemTruoc' {
    $d = Doc-Tep
    Them-GioiHan $d.Xml
    Write-Output $d.Xml.OuterXml
  }
  'Ap' {
    $d = Doc-Tep
    Them-GioiHan $d.Xml
    Sao-Luu
    Ghi-Xml $d
    Write-Output 'Da ap.'
    if ($Tep -eq 'C:\inetpub\ql-htkt\web.config') { In-HieuLuc }
    Write-Output 'Chay -Viec Thu -KyVong SauAp de kiem.'
  }
  'HoanTac' {
    $d = Doc-Tep
    $n = Go-GioiHan $d.Xml
    Sao-Luu
    Ghi-Xml $d
    Write-Output "Da go $n the <location>."
    if ($Tep -eq 'C:\inetpub\ql-htkt\web.config') { In-HieuLuc }
  }
  'Thu' {
    $thuMuc = Join-Path $env:TEMP ('qv09-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force $thuMuc | Out-Null
    try {
      # Chan = ket qua mong doi SAU khi ap. Truoc khi ap, moi ca phai la NODE.
      $ca = @(
        @{ Ten = 'dong-bo vuot nguong 1 byte'; Duong = 'api/qlvt/dong-bo'; Byte = 3145729; Chan = $true },
        @{ Ten = 'dong-bo dung nguong';        Duong = 'api/qlvt/dong-bo'; Byte = 3145728; Chan = $false },
        @{ Ten = 'token vuot nguong';          Duong = 'api/qlvt/token'; Byte = 3145729; Chan = $true },
        @{ Ten = 'tap-huan vuot nguong';       Duong = 'api/qlvt/tap-huan'; Byte = 3145729; Chan = $true },
        @{ Ten = 'chu HOA /API/QLVT/DONG-BO';  Duong = 'API/QLVT/DONG-BO'; Byte = 3145729; Chan = $true },
        @{ Ten = 'danh-sach vuot 13 MiB (+query)'; Duong = 'api/qlvt/danh-sach/phien?syncId=00000000-0000-4000-8000-000000000000'; Byte = 13631489; Chan = $true },
        @{ Ten = 'danh-sach dung 13 MiB (+query)'; Duong = 'api/qlvt/danh-sach/phien?syncId=00000000-0000-4000-8000-000000000000'; Byte = 13631488; Chan = $false },
        @{ Ten = 'ngoai /api/qlvt 4 MB';       Duong = 'api/khong-co-qv09'; Byte = 4000000; Chan = $false }
      )
      $dat = 0; $truot = 0
      foreach ($c in $ca) {
        $r = Gui $thuMuc $c.Duong $c.Byte
        $mong = if ($KyVong -eq 'SauAp' -and $c.Chan) { 'IIS_CHAN' } else { 'NODE' }
        $ok = ($r.Loai -eq $mong)
        if ($ok) { $dat++ } else { $truot++ }
        $kq = if ($ok) { 'PASS' } else { 'FAIL' }
        Write-Output ("{0} {1}: HTTP {2} {3} (mong {4}) {5}" -f $kq, $c.Ten, $r.Ma, $r.Loai, $mong, $r.Dau)
      }
      # Chi ghi nhan (khong tinh dat/truot): IIS co dem than chunked (khong co Content-Length) hay khong. Ma ung dung van tu
      # dem byte khi doc luong (docBody 2/12 MiB, docDoiTuong 3 MiB).
      foreach ($p in @('api/qlvt/dong-bo', 'api/qlvt/danh-sach/phien')) {
        $r = Gui $thuMuc $p 13631489 -Chunked
        Write-Output ("INFO chunked {0} 13 MiB+1: HTTP {1} {2} {3}" -f $p, $r.Ma, $r.Loai, $r.Dau)
      }
      Write-Output ("DAT {0}/{1} (ky vong {2})" -f $dat, ($dat + $truot), $KyVong)
    } finally {
      Remove-Item -LiteralPath $thuMuc -Recurse -Force -ErrorAction SilentlyContinue
    }
    if ($truot -gt 0) { exit 1 }
  }
}
