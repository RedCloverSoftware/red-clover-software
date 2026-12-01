import json,re
T=json.load(open('tokens.json'))
themes=[t['id'] for t in T['color']['themes']]
def val(v):
    m=re.fullmatch(r'\{(.+)\}',v); return f'var(--{m.group(1)})' if m else v
def tv(tok,th):
    v=tok['value']
    if isinstance(v,str): return v if th==themes[0] else None
    return v.get(th) or (v.get(themes[0]) if th==themes[0] else None)
out=['/* GENERATED from tokens.json by build_tokens.py — do not edit by hand */']
for th in themes:
    sel=':root, [data-theme="%s"]'%th if th==themes[0] else '[data-theme="%s"]'%th
    lines=[]
    for fam in ('color','shadow'):
        for tok in T[fam]['tokens']:
            v=tv(tok,th)
            if v is not None: lines.append(f'  --{tok["name"]}: {val(v)};')
    out.append(sel+' {\n'+'\n'.join(lines)+'\n}')
lines=[]
for fam,body in T.items():
    if fam in ('name','version','color','type','shadow'): continue
    for tok in body['tokens']: lines.append(f'  --{tok["name"]}: {tok["value"]};')
for k,v in T['type']['families'].items(): lines.append(f'  --font-{k}: {v};')
out.append(':root {\n'+'\n'.join(lines)+'\n}')
open('tokens.css','w').write('\n'.join(out)+'\n')
print(open('tokens.css').read()[:600])
