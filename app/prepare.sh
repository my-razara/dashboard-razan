#!/usr/bin/env bash
# Menyiapkan isi aplikasi (app/www) dari file website. Dijalankan oleh workflow Build APK.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf www && mkdir -p www
cp ../index.html ../manifest.webmanifest ../icon.svg www/
cp -r ../tuton www/tuton
# Chart.js dibundel di dalam aplikasi supaya grafik tetap jalan walau CDN tidak terjangkau.
tmp=$(mktemp -d)
( cd "$tmp" && npm pack chart.js@4.4.0 --silent >/dev/null && tar -xzf chart.js-4.4.0.tgz )
cp "$tmp/package/dist/chart.umd.js" www/chart.umd.js
python3 - <<'PY'
import re
p='www/index.html'; s=open(p,encoding='utf-8').read()
s2=re.sub(r'<script defer src="https://cdn\.jsdelivr\.net/npm/chart\.js[^>]*></script>','<script defer src="chart.umd.js"></script>',s)
assert s2!=s, 'tag Chart.js tidak ketemu'
open(p,'w',encoding='utf-8').write(s2)
PY
echo "www siap: $(find www -type f | wc -l) file"
