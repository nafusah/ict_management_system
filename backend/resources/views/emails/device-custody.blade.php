<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>{{ $details['actionLabel'] }}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:Tahoma,Arial,sans-serif;color:#0f172a;direction:rtl;text-align:right;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #c7d2f4;border-radius:12px;overflow:hidden;">
    <div style="background:#1e3a8a;color:#ffffff;padding:18px 24px;">
      <p style="margin:0;font-size:12px;color:#c7d2f4;">{{ $details['orgName'] }}</p>
      <h1 style="margin:6px 0 0;font-size:18px;font-weight:700;">{{ $details['actionLabel'] }}</h1>
    </div>

    <div style="padding:22px 24px;">
      <p style="margin:0 0 14px;font-size:14px;color:#334155;">
        تم تسجيل حركة عهدة جديدة على أحد الأجهزة، وفيما يلي التفاصيل:
      </p>

      @php
        $rows = [
          'الجهاز' => $details['deviceName'].' ('.$details['deviceId'].')',
          'النوع / الماركة' => $details['kind'].' — '.$details['brand'],
          'الرقم التسلسلي' => $details['serialNumber'],
        ];
        if ($details['fromEmployee']) {
          $rows['من'] = $details['fromEmployee'].' — '.($details['fromDepartment'] ?: '—');
        }
        $rows['إلى'] = $details['toEmployee'].' — '.$details['toDepartment'];
        $rows['التاريخ'] = $details['date'];
        if ($details['condition']) {
          $rows['حالة الجهاز'] = $details['condition'];
        }
        if ($details['notes']) {
          $rows['ملاحظات'] = $details['notes'];
        }
        $rows['المنفذ'] = $details['performedBy'];
      @endphp

      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <tbody>
          @foreach ($rows as $label => $value)
            <tr>
              <td style="padding:8px 12px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;width:160px;">{{ $label }}</td>
              <td style="padding:8px 12px;border:1px solid #e2e8f0;{{ $label === 'إلى' ? 'font-weight:700;color:#1e3a8a;' : '' }}">{{ $value }}</td>
            </tr>
          @endforeach
        </tbody>
      </table>
    </div>

    <div style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
      مع تحيات {{ $details['orgName'] }}.
    </div>
  </div>
</body>
</html>
