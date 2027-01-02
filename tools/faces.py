# small drawings of people for picture questions (inline SVG, no ids)
SK='#e8b98f'; BG='#f3ead9'
def wrap(inner,w=100,h=100,px=104): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" style="width:{px}px;height:{round(px*h/w)}px;fill:#000;stroke:none;display:block"><rect width="{w}" height="{h}" rx="8" fill="{BG}"/>{inner}</svg>'
def bust(hair=None,length='short',eyes='#3a2a20',skin=SK,shirt='#3f78b5',beard=False,stache=False,glasses=False,big=False,child=False,lines=False,lip='#9a3b30',mood=None):
    o=''
    if hair and length=='long': o+=f'<path d="M24 46q0-30 26-30t26 30v38q-26 8-52 0z" fill="{hair}"/>'
    o+=f'<path d="M12 100q2-24 28-26h20q26 2 28 26z" fill="{shirt}"/><rect x="43" y="62" width="14" height="16" fill="{skin}"/>'
    o+=f'<circle cx="27.5" cy="47" r="4.5" fill="{skin}"/><circle cx="72.5" cy="47" r="4.5" fill="{skin}"/><ellipse cx="50" cy="46" rx="22" ry="25" fill="{skin}"/>'
    if beard: o+=f'<path d="M28 47q0 28 22 28t22-28q-3 11-10 12-12-5-24 0-7-1-10-12z" fill="{hair}"/>'
    if hair: o+=f'<path d="M27 44q-3-28 23-28t23 28q-5-14-14-15-14 4-24 1-6 4-8 14z" fill="{hair}"/>'
    if hair and length=='sides': pass
    r=6.2 if big else 4.6
    for x in (41,59) if mood!='tired' else (): o+=f'<ellipse cx="{x}" cy="46" rx="{r}" ry="{r*.8:.1f}" fill="#fff"/><circle cx="{x}" cy="46" r="{r*.72:.1f}" fill="{eyes}"/><circle cx="{x}" cy="46" r="{r*.3:.1f}" fill="#111"/>'
    if glasses: o+='<g fill="none" stroke="#111" stroke-width="2.4"><circle cx="41" cy="46" r="8.6"/><circle cx="59" cy="46" r="8.6"/><path d="M49.5 45h1M32 45l-5-2M68 45l5-2"/></g>'
    if lines: o+='<g fill="none" stroke="#a9744c" stroke-width="1.2"><path d="M40 28q10-3 20 0M41 32q9-3 18 0M33 56l2 6M67 56l-2 6"/></g>'
    if stache: o+=f'<path d="M50 56q-6-3-13 4 8 3 13-1 5 4 13 1-7-7-13-4z" fill="{stache}"/>'
    if mood: o+=MOODS[mood]
    else: o+=f'<path d="M43 {63 if (stache or beard) else 60}q7 5 14 0" fill="none" stroke="{lip}" stroke-width="2.4" stroke-linecap="round"/>'
    return wrap(o)
# mouth and eyebrows of each mood, drawn over the face
_L=lambda d,c='#3a2a20',w=2.6: f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
_DROP=lambda x,y: f'<path d="M{x} {y}q-4.5 7 0 9 4.5-2 0-9z" fill="#3f9be0"/>'
MOODS={
 'happy':_L('M35 38q6-4 11-1M65 38q-6-4-11-1')+'<path d="M38 56q12 2 24 0-2 13-12 13T38 56z" fill="#9a3b30"/><path d="M40.5 57.5q9.5 1.5 19 0l-1 3h-17z" fill="#fff"/>',
 'sad':_L('M34 41l10-5M66 41l-10-5')+_L('M42 66q8-8 16 0','#9a3b30')+_DROP(36,51)+_DROP(64,51),
 'angry':_L('M33 35l13 6M67 35l-13 6',w=3.6)+_L('M42 66q8-7 16 0','#9a3b30',3),
 'tired':_L('M35 46q6 5 12 0M53 46q6 5 12 0')+'<ellipse cx="50" cy="63" rx="4.5" ry="5.5" fill="#9a3b30"/>'+_L('M76 26h8l-8 9h8M87 10h10l-10 11h10','#3f78b5'),
 'ill':_L('M35 38q6-2 11 1M65 38q-6-2-11 1')+_L('M43 64q7-4 14 0','#9a3b30')+'<circle cx="34" cy="56" r="5" fill="#e0604f" opacity=".6"/><circle cx="66" cy="56" r="5" fill="#e0604f" opacity=".6"/>'+_L('M54 62l22 9','#8d979c',6)+_L('M54 62l22 9','#fff',4)+_L('M54 62l13 5.3','#d92f2f',2),
 'worried':_L('M34 41l10-4M66 41l-10-4')+_L('M41 64q3-4 6 0t6 0 6 0','#9a3b30')+_DROP(76,24),
}
def person(mood,female):
    """a man or a woman in a mood, for "How is this person today?" """
    return bust('#8a5a34','long',shirt='#d95d4e',mood=mood) if female else bust(DARK,mood=mood)
def full(x,top,hair,long,shirt,trousers=None,skirt=True,base=112,skin=SK):
    """a whole person standing on y=base, head starts at y=top"""
    H=base-top; r=H*.115 if H>60 else H*.15; cy=top+r+2; sh=cy+r+1; hip=sh+(base-sh)*.5; w=r*1.35
    o=''
    if long: o+=f'<path d="M{x-r*1.25:.1f} {cy:.1f}q0 {-r*1.4:.1f} {r*1.25:.1f} {-r*1.4:.1f}t{r*1.25:.1f} {r*1.4:.1f}v{r*2.1:.1f}h{-r*2.5:.1f}z" fill="{hair}"/>'
    leg='#39424e'
    o+=f'<path d="M{x-w*.45:.1f} {hip:.1f}V{base}M{x+w*.45:.1f} {hip:.1f}V{base}" stroke="{leg}" stroke-width="{w*.6:.1f}"/>'
    if skirt: o+=f'<path d="M{x-w*.8:.1f} {hip-3:.1f}h{w*1.6:.1f}l{w*.5:.1f} {(base-hip)*.45:.1f}h{-w*2.6:.1f}z" fill="{shirt}"/>'
    o+=f'<path d="M{x-w:.1f} {sh+w*.7:.1f}q0 {-w*.7:.1f} {w*.7:.1f} {-w*.7:.1f}h{w*.6:.1f}q{w*.7:.1f} 0 {w*.7:.1f} {w*.7:.1f}V{hip:.1f}H{x-w:.1f}z" fill="{shirt}"/>'
    o+=f'<path d="M{x-w*1.12:.1f} {sh+w*.6:.1f}V{hip:.1f}M{x+w*1.12:.1f} {sh+w*.6:.1f}V{hip:.1f}" stroke="{skin}" stroke-width="{w*.38:.1f}" stroke-linecap="round"/>'
    o+=f'<circle cx="{x}" cy="{cy:.1f}" r="{r:.1f}" fill="{skin}"/><path d="M{x-r*1.08:.1f} {cy:.1f}q{-r*.1:.1f} {-r*1.25:.1f} {r*1.08:.1f} {-r*1.25:.1f}t{r*1.08:.1f} {r*1.25:.1f}q{-r*.4:.1f} {-r*.7:.1f} {-r*1.08:.1f} {-r*.7:.1f}t{-r*1.08:.1f} {r*.7:.1f}z" fill="{hair}"/>'
    o+=f'<circle cx="{x-r*.38:.1f}" cy="{cy+r*.12:.1f}" r="{max(.9,r*.11):.1f}"/><circle cx="{x+r*.38:.1f}" cy="{cy+r*.12:.1f}" r="{max(.9,r*.11):.1f}"/><path d="M{x-r*.35:.1f} {cy+r*.48:.1f}q{r*.35:.1f} {r*.3:.1f} {r*.7:.1f} 0" fill="none" stroke="#9a3b30" stroke-width="1.2"/>'
    return o
DOOR='<rect x="56" y="14" width="34" height="98" fill="#b98f5e" stroke="#7a5a34" stroke-width="2"/><circle cx="62" cy="66" r="2" fill="#5a3f20"/><path d="M0 112h100" stroke="#7a5a34" stroke-width="2"/>'
BLOND='#e3b23c'; DARK='#2a1a12'
def woman(top,hair,long): return wrap(DOOR+full(28,top,hair,long,'#7a3b69'),100,118)
def family(kids):
    o='<path d="M0 112h150" stroke="#7a5a34" stroke-width="2"/>'+full(26,18,DARK,False,'#3f78b5',skirt=False)+full(60,26,DARK,True,'#7a3b69')
    for x,k in zip((94,124),kids): o+=full(x,58,DARK,k=='g','#d95d4e' if k=='g' else '#3b9a7e',skirt=k=='g')
    return wrap(o,150,118,150)
PICS=[
 [woman(18,BLOND,False),woman(42,DARK,True),woman(18,DARK,True)],
 [bust(DARK,beard=True),bust(DARK,beard=True,glasses=True),bust(DARK,glasses=True)],
 [family('gg'),family('bg'),family('bb')],
 [bust('#8a5a34','long',e,shirt='#d95d4e',big=True) for e in('#2f7fd6','#6b3f1d','#2e9e4f')],
 [bust(None,stache='#8d9096',lines=True,shirt='#39424e'),bust('#ffffff',stache='#ffffff',shirt='#39424e').replace('fill="#ffffff"','fill="#fff" stroke="#a9adb3" stroke-width="1.4"').replace('</svg>','<path d="M33 56l2 6M67 56l-2 6" fill="none" stroke="#a9744c" stroke-width="1.2"/></svg>'),bust(None,stache=False,shirt='#3b9a7e')],
]
# a bald young man with a beard: the beard needs a colour although there is no hair
PICS[4][2]=bust(None,shirt='#3b9a7e').replace('<circle cx="27.5"','<circle cx="27.5"',1).replace('</svg>','<path d="M28 47q0 28 22 28t22-28q-3 11-10 12-12-5-24 0-7-1-10-12z" fill="#2a1a12"/><path d="M43 64q7 5 14 0" fill="none" stroke="#e08a7a" stroke-width="2.4" stroke-linecap="round"/></svg>')
if __name__=='__main__':
    import sys
    open(sys.argv[1],'w').write('<body style="background:#222;font:14px sans-serif">'+''.join('<div style="margin:8px">'+' '.join(r)+'</div>' for r in PICS))
