import re,sys
R='/home/user/my-pet/'; S='/tmp/claude-0/s/429273820191/scratchpad/look/'
page=open(R+'src/page.html').read(); css=open(R+'src/style.css').read(); import glob
js='\n'.join(open(f).read() for f in sorted(glob.glob(R+'src/js/*.js')))
js=js.replace('localStorage','MEM').replace('sessionStorage','MEM')
demo=open(R+'tools/check.js').read(); i=demo.index('function demo()'); demo=demo[i:demo.index('\n}\n',i)+3]
pre='''window.__noSplash=window.__noSw=true;window.__api='about:blank';const MEM={d:{},getItem(k){return k in this.d?this.d[k]:null},setItem(k,v){this.d[k]=String(v)},removeItem(k){delete this.d[k]}};
'''+demo+'''
{const n=Math.round((Date.UTC(new Date().getFullYear(),new Date().getMonth(),new Date().getDate())-Date.UTC(2026,11,19))/864e5);let t=JSON.stringify(demo()).replace(/20\\d\\d-\\d\\d-\\d\\d/g,d=>d==='2023-04-12'?d:new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10));
const D=JSON.parse(t),C={cat01:'azure',cat02:'peach',cat03:'sage',cat04:'coral',cat05:'aqua',cat06:'orchid',cat07:'yellow',cat08:'rose'};for(const k in C)D.cats[k].color=C[k];MEM.setItem('bkv:doc',JSON.stringify(D));MEM.setItem('bkv:started','true');MEM.setItem('bkv:hint-push','true');MEM.setItem('bkv:hint-home','true')}
'''
art=open(R+'src/art.css').read(); base=open(S+'css/base.css').read()
for v in '123':
    c=art+css+base+open(S+f'css/v{v}.css').read()
    h=page.replace('/*@CSS@*/',c).replace('/*@SPLASH@*/','').replace('/*@JS@*/',js)
    h=h.replace('<script>if(/[?&]','<script>'+pre+'</script><script>if(/[?&]',1).replace('<div id="splash"','<div id="backdrop"></div><div id="splash"',1)
    h=re.sub(r'<link rel="(manifest|apple-touch-icon|icon)"[^>]*>','',h)
    open(S+f'look{v}.html','w').write(h)
