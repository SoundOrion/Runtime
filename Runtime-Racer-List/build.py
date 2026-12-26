from pathlib import Path
from base64 import b64encode
from urllib.parse import quote
import os
os.chdir(Path(__file__).resolve().parent)
def read(p):return Path(p).read_text(encoding='utf-8-sig')
def enc(p):return b64encode(p.read_bytes()).decode()
catalog=[]
for k in ['gt','jet','cars','sky','background']:
 for f in sorted(Path('assets',k).glob('*')):
  ext=f.suffix[1:].lower()
  if ext=='jpg':ext='jpeg'
  if ext in ('webp','jpeg','png'):catalog.append('|'.join([k,quote(f.stem,safe=''),ext,enc(f)]))
app=read('src/app.js')
for k in ('asset','track','race','board'):
 app=app.replace('/*'+k.upper()+'_JS*/',read('src/'+('assets' if k=='asset' else k)+'.js'))
p=Path('data/snapshot.csv')
demo=read('data/system.csv')
if '<' in demo:raise ValueError('Use snapshot.csv for custom data')
html=read('src/index.html').replace('__BUNDLE__',enc(p) if p.exists() else '').replace('__DATA__',demo).replace('/*APP*/',app).replace('__ASSETS__','\n'.join(catalog))
Path('output').mkdir(exist_ok=True)
Path('output/index.html').write_text(html,encoding='utf-8')
