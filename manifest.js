/* الآيفون لو شاف manifest بيفتح العنوان الأصلي من غير مفتاح الساكن، فبنسيبه لأندرويد بس */
if (!/iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
  var m = document.createElement('link'); m.rel = 'manifest'; m.href = 'manifest.webmanifest'; document.head.append(m);
}
