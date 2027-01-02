"""Small drawings of rooms, objects, a cat, a street and a street map for picture questions (inline SVG, no ids).
Things stand on the floor at y=92. x is always the left edge."""
WOOD='#a9713f'; DARK='#7a5230'; F=92
def frame(inner,back,w,px): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} 104" style="width:{px}px;height:{round(px*104/w)}px;fill:#000;stroke:none;display:block">{back}{inner}</svg>'
def room(*things,w=150,px=150): return frame(''.join(things),f'<rect width="{w}" height="104" rx="8" fill="#f3ead9"/><path d="M0 82h{w}v14q0 8-8 8H8q-8 0-8-8z" fill="#d8bf98"/>',w,px)
def street(*things,w=150,px=150): return frame(''.join(things),f'<rect width="{w}" height="104" rx="8" fill="#cfe6f2"/><path d="M0 88h{w}v8q0 8-8 8H8q-8 0-8-8z" fill="#9aa0a6"/>',w,px)

# furniture
def table(x,w=60,h=36): return f'<rect x="{x}" y="{F-h}" width="{w}" height="6" rx="2" fill="{WOOD}"/><path d="M{x+6} {F-h+5}V{F}M{x+w-6} {F-h+5}V{F}" stroke="{WOOD}" stroke-width="5"/>'
def bed(x,w=70): return f'<path d="M{x+3} 50V{F}M{x+w-3} 68V{F}" stroke="{DARK}" stroke-width="6"/><rect x="{x+3}" y="68" width="{w-6}" height="9" fill="#fff" stroke="#c9c9c9"/><rect x="{x+22}" y="62" width="{w-24}" height="15" rx="4" fill="#3f78b5"/><rect x="{x+6}" y="58" width="17" height="10" rx="4" fill="#fff" stroke="#b5b5b5"/>'
def wardrobe(x,w=40,h=70,opened=False):
    y=F-h
    if not opened: return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{WOOD}" stroke="{DARK}" stroke-width="3"/><path d="M{x+w/2} {y}v{h}" stroke="{DARK}" stroke-width="2.5"/><circle cx="{x+w/2-5}" cy="{y+h/2}" r="2.2" fill="#f0c95a"/><circle cx="{x+w/2+5}" cy="{y+h/2}" r="2.2" fill="#f0c95a"/>'
    o=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#4a3018" stroke="{DARK}" stroke-width="3"/><path d="M{x} {y}l-15 5v{h-1}l15-4zM{x+w} {y}l15 5v{h-1}l-15-4z" fill="{WOOD}" stroke="{DARK}" stroke-width="2"/><path d="M{x+3} {y+8}h{w-6}" stroke="#ccc" stroke-width="2"/>'
    for i,c in enumerate(('#d95d4e','#3b9a7e','#e8e1d0')): o+=f'<path d="M{x+8+i*(w-16)/2-5} {y+12}l5-4 5 4v20h-10z" fill="{c}"/>'
    return o
def sofa(x,w=84): return f'<rect x="{x+6}" y="48" width="{w-12}" height="28" rx="8" fill="#3b9a7e"/><rect x="{x+8}" y="66" width="{w-16}" height="18" fill="#58b498"/><rect x="{x}" y="58" width="13" height="30" rx="6" fill="#2f7f67"/><rect x="{x+w-13}" y="58" width="13" height="30" rx="6" fill="#2f7f67"/><rect x="{x+6}" y="78" width="{w-12}" height="10" fill="#2f7f67"/><path d="M{x+7} 87v5M{x+w-7} 87v5" stroke="#5a3b20" stroke-width="5"/>'
def armchair(x): return sofa(x,48).replace('#3b9a7e','#c9803a').replace('#58b498','#dd9a58').replace('#2f7f67','#a9652a')
def door(x,w=28,h=64): return f'<rect x="{x}" y="{F-h}" width="{w}" height="{h}" fill="#c99a63" stroke="{DARK}" stroke-width="3"/><rect x="{x+6}" y="{F-h+7}" width="{w-12}" height="20" fill="none" stroke="{DARK}" stroke-width="1.6"/><circle cx="{x+w-6}" cy="{F-h/2+4}" r="2.4" fill="#4a3018"/>'
def window(x,y=10,w=38,h=30): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#9fd0e6" stroke="#fff" stroke-width="4"/><path d="M{x+w/2} {y}v{h}M{x} {y+h/2}h{w}" stroke="#fff" stroke-width="2.6"/><rect x="{x-3}" y="{y-3}" width="{w+6}" height="{h+6}" fill="none" stroke="#c9b48e" stroke-width="1.6"/>'
def tv(x,w=58): return f'<rect x="{x}" y="74" width="{w}" height="18" rx="2" fill="{WOOD}"/><path d="M{x+29} 66v8M{x+18} 73h22" stroke="#222" stroke-width="4"/><rect x="{x+3}" y="32" width="52" height="35" rx="3" fill="#222"/><rect x="{x+7}" y="36" width="44" height="27" fill="#6db3d8"/><path d="M{x+7} 63l13-14 10 9 8-8 13 13z" fill="#4c9a62"/>'
def lamp(x): return f'<path d="M{x+12} 18h22l12 30H{x}z" fill="#f0b93a"/><path d="M{x+23} 48v34" stroke="#555" stroke-width="5"/><ellipse cx="{x+23}" cy="84" rx="17" ry="5" fill="#555"/>'
def mirror(x): return f'<ellipse cx="{x+24}" cy="46" rx="25" ry="36" fill="#b98a3a"/><ellipse cx="{x+24}" cy="46" rx="20" ry="31" fill="#cfe9f3"/><path d="M{x+13} 50l18-24M{x+20} 60l18-24" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'
# kitchen
def fridge(x): return f'<rect x="{x}" y="18" width="38" height="74" rx="4" fill="#fff" stroke="#8d979c" stroke-width="2.5"/><path d="M{x} 42h38" stroke="#8d979c" stroke-width="2.5"/><path d="M{x+7} 28v9M{x+7} 48v16" stroke="#8d979c" stroke-width="3.4" stroke-linecap="round"/><path d="M{x+20} 50h10v9h-10z" fill="#f0b93a"/>'
def open_fridge(x,full=True):
    o=f'<rect x="{x}" y="14" width="46" height="78" rx="4" fill="#e9f4f8" stroke="#8d979c" stroke-width="2.5"/><path d="M{x+46} 14l24 7v76l-24-5z" fill="#fff" stroke="#8d979c" stroke-width="2.5" stroke-linejoin="round"/><path d="M{x+2} 39h42M{x+2} 64h42" stroke="#8d979c" stroke-width="2"/>'
    if full: o+=f'<path d="M{x+5} 24h9v14h-9zM{x+7} 19h5v6h-5z" fill="#3f78b5"/><circle cx="{x+22}" cy="32" r="6" fill="#d95d4e"/><circle cx="{x+35}" cy="32" r="6" fill="#e9952f"/><path d="M{x+5} 63l16-11v11z" fill="#f3c83f"/><path d="M{x+25} 50h16v13h-16z" fill="#a84560"/><path d="M{x+6} 76h16v14h-16z" fill="#4c9a62"/><circle cx="{x+33}" cy="82" r="8" fill="#8cc152"/>'
    return o
def washer(x): return f'<rect x="{x}" y="46" width="42" height="46" rx="3" fill="#fff" stroke="#8d979c" stroke-width="2.5"/><path d="M{x} 57h42" stroke="#8d979c" stroke-width="2"/><rect x="{x+5}" y="49.5" width="13" height="4.5" fill="#c8d2d6"/><circle cx="{x+34}" cy="51.7" r="2.6" fill="#3f78b5"/><circle cx="{x+21}" cy="74" r="13" fill="#5d6a70"/><circle cx="{x+21}" cy="74" r="9.5" fill="#9fd0e6"/><path d="M{x+12} 76q5-5 9 0t9 0q-1 7-9 7.4t-9-7.4z" fill="#3f78b5"/>'
def microwave(x): return f'<rect x="{x}" y="66" width="54" height="26" fill="{WOOD}"/><rect x="{x-3}" y="62" width="60" height="5" rx="1.5" fill="#5a5f63"/><path d="M{x+27} 68v24" stroke="{DARK}" stroke-width="2"/><rect x="{x+4}" y="34" width="46" height="28" rx="3" fill="#dfe3e6" stroke="#8d979c" stroke-width="2.5"/><rect x="{x+9}" y="39" width="26" height="18" fill="#39424e"/><path d="M{x+13} 53h18M{x+17} 52q5-9 10 0" stroke="#fff" stroke-width="2" fill="none"/><circle cx="{x+43}" cy="42" r="2" fill="#d95d4e"/><path d="M{x+40} 48h6M{x+40} 52h6" stroke="#39424e" stroke-width="2"/>'
def oven(x): return f'<rect x="{x}" y="44" width="46" height="48" rx="3" fill="#e9e9e9" stroke="#8d979c" stroke-width="2.5"/><path d="M{x+4} 42h14M{x+27} 42h14" stroke="#222" stroke-width="4"/>'+''.join(f'<circle cx="{x+9+i*9.3:.1f}" cy="51" r="2.6" fill="#39424e"/>' for i in range(4))+f'<path d="M{x+7} 60h32" stroke="#8d979c" stroke-width="3"/><rect x="{x+6}" y="64" width="34" height="22" rx="3" fill="#39424e"/><path d="M{x+14} 82q3-5 0-9M{x+23} 82q3-5 0-9M{x+32} 82q3-5 0-9" stroke="#f08a3a" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
# small things
def keys(x,y): return f'<circle cx="{x}" cy="{y}" r="5" fill="none" stroke="#666" stroke-width="2"/><g stroke="#c08a12" stroke-width="3.2" fill="none" stroke-linecap="round"><path d="M{x+4} {y+3}l13 5m-4-1.5l-1.5 4m6-2l-1.5 4"/><path d="M{x+1} {y+5}l5 12m-1.5-4l-4 1.5m5.5 2l-4 1.5"/></g>'
def bag(x): return f'<path d="M{x+16} 46q0-24 19-24t19 24" fill="none" stroke="#7a2f45" stroke-width="5"/><path d="M{x+6} 44h58l6 48H{x}z" fill="#a84560" stroke="#7a2f45" stroke-width="2.5"/><circle cx="{x+35}" cy="68" r="19" fill="#fbf3e4" stroke="#7a2f45" stroke-width="2" stroke-dasharray="4 3"/>'
def cat(x,base=F,s=1.0):
    """sitting cat, about 26 wide and 34 high"""
    c='#6f6a72'
    return f'<g transform="translate({x} {base}) scale({s})"><path d="M21-5q10 1 8-12" fill="none" stroke="{c}" stroke-width="4.5" stroke-linecap="round"/><path d="M3 0q-1-19 10-19T23 0z" fill="{c}"/><path d="M8 0q0-10 5-10t5 10z" fill="#e9e4ea"/>'+HEAD(c)+'</g>'
def HEAD(c): return f'<path d="M4-23l-1-12 7 5zM22-23l1-12-7 5z" fill="{c}"/><circle cx="13" cy="-24" r="9.6" fill="{c}"/><circle cx="9.5" cy="-25" r="2.2" fill="#f7e36b"/><circle cx="16.5" cy="-25" r="2.2" fill="#f7e36b"/><circle cx="9.5" cy="-25" r="1"/><circle cx="16.5" cy="-25" r="1"/><path d="M11.7-21h2.6l-1.3 1.7z" fill="#f2a0a8"/><path d="M8-19.5l-7-1M8-18.5l-7 1.5M18-19.5l7-1M18-18.5l7 1.5" stroke="#fff" stroke-width=".7"/>'
def lying(x,base=F,s=1.0):
    """cat lying down, about 38 wide and 22 high: fits under a bed"""
    c='#6f6a72'
    return f'<g transform="translate({x} {base}) scale({s})"><path d="M36-4q9 0 7-9" fill="none" stroke="{c}" stroke-width="4" stroke-linecap="round"/><path d="M6 0q2-14 18-14T39 0z" fill="{c}"/><g transform="translate(-2 13) scale(.85)">{HEAD(c)}</g></g>'
# street
def label(t,x,y,w,size=9,c='#fff'): return f'<text x="{x}" y="{y}" textLength="{w}" lengthAdjust="spacingAndGlyphs" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="{size}" fill="{c}">{t}</text>'
def panes(x,ys,xs,c='#f7e9a8'): return ''.join(f'<rect x="{x+a}" y="{y}" width="8" height="9" fill="{c}"/>' for y in ys for a in xs)
def hotel(x): return f'<rect x="{x}" y="10" width="44" height="78" fill="#5b6fa8"/><rect x="{x+3}" y="13" width="38" height="13" rx="2" fill="#27335e"/>'+label('HOTEL',x+6,23.3,32,10)+panes(x,(31,45,59),(6,18,30))+f'<rect x="{x+16}" y="73" width="12" height="15" fill="#27335e"/>'
def restaurant(x): return f'<rect x="{x}" y="40" width="46" height="48" fill="#e9c9a0"/><path d="M{x-2} 40h50l-4 11H{x+2}z" fill="#c0392b"/><path d="M{x+8} 40h8l-1 11h-7zM{x+24} 40h8l1 11h-8z" fill="#fff"/><circle cx="{x+23}" cy="25" r="13" fill="#fff" stroke="#c0392b" stroke-width="2.5"/><path d="M{x+18} 17v5M{x+20.5} 17v5M{x+15.5} 17v5M{x+18} 22v12" stroke="#39424e" stroke-width="1.7" stroke-linecap="round"/><path d="M{x+28} 34V17q4 3 3 9h-3" stroke="#39424e" stroke-width="1.7" fill="#39424e"/><rect x="{x+4}" y="57" width="22" height="18" fill="#9fd0e6" stroke="#8a5a34" stroke-width="2"/><rect x="{x+31}" y="57" width="11" height="31" fill="#8a5a34"/>'
def clothes(x): return f'<rect x="{x}" y="34" width="46" height="54" fill="#d9c4e6"/><rect x="{x}" y="34" width="46" height="15" fill="#7a3b8f"/><path d="M{x+14} 38l5-2q4 3 8 0l5 2 3 5-4 2-1.5-1v4h-13v-4l-1.5 1-4-2z" fill="#fff"/><rect x="{x+4}" y="54" width="26" height="30" fill="#fff" stroke="#7a3b8f" stroke-width="2"/><path d="M{x+12} 57h3l2 2 2-2h3l-1.5 8 5 15h-17l5-15z" fill="#d95d4e"/><rect x="{x+33}" y="56" width="10" height="32" fill="#7a3b8f"/>'
def hospital(x): return f'<rect x="{x}" y="14" width="62" height="74" fill="#fbfbfb" stroke="#9db4bb" stroke-width="2"/><rect x="{x+4}" y="18" width="54" height="13" rx="2" fill="#2f6fb5"/>'+label('HOSPITAL',x+7,28.2,48,9.5)+panes(x,(36,51),(7,20,33,46),'#9fd0e6')+f'<rect x="{x+20}" y="67" width="22" height="21" fill="#9fd0e6" stroke="#2f6fb5" stroke-width="2"/><path d="M{x+31} 67v21" stroke="#2f6fb5" stroke-width="2"/>'
def park(x): return f'<path d="M{x} 78h70v11h-70z" fill="#7fb86a"/>'+''.join(f'<rect x="{x+a-3}" y="{y}" width="6" height="{88-y}" fill="{DARK}"/><circle cx="{x+a}" cy="{y-10}" r="{r}" fill="#3f8a55"/><circle cx="{x+a-7}" cy="{y-3}" r="{r*.62:.1f}" fill="#4c9a62"/>' for a,y,r in((15,56,15),(57,52,14)))+f'<path d="M{x+25} 74h21M{x+25} 79h21M{x+28} 79v9M{x+43} 79v9" stroke="{WOOD}" stroke-width="3"/>'
# street map seen from above: you start at the blue dot and walk up
def way(stop,turn=0,lights=False,square=False,px=150):
    """stop: 1 or 2 = the first or second side street, 3 = the end of the street. turn: -1 left, 1 right, 0 straight on"""
    ys=(82,18) if square else (74,38); R='#fff'; B='#2563eb'; y=(*ys,18)[stop-1]
    o='<rect width="150" height="104" rx="8" fill="#d8c7a4"/>'+''.join(f'<path d="M0 {a}h150" stroke="{R}" stroke-width="15"/>' for a in ys)+f'<path d="M75 104V{6 if square else 9}" stroke="{R}" stroke-width="17"/>'
    if square: o+=f'<rect x="42" y="30" width="66" height="40" fill="{R}"/><rect x="45" y="33" width="60" height="34" fill="#f1e6cd"/>'+''.join(f'<circle cx="{a}" cy="{b}" r="6" fill="#4c9a62"/>' for a in(54,96) for b in(42,58))
    if lights: o+=''.join(f'<rect x="87" y="{a+9}" width="8" height="18" rx="2" fill="#222"/>'+''.join(f'<circle cx="91" cy="{a+b}" r="2" fill="{c}"/>' for b,c in((12.5,'#e5484d'),(18,'#f5b82e'),(23.5,'#3fb56b'))) for a in ys)
    line,tip=(f'H{75+turn*48}',f'M{75+turn*60} {y}l{-turn*14}-8v16z') if turn else ('',f'M75 {y-5}l-8 14h16z')
    o+=f'<path d="M75 97V{y if turn else y+8}{line}" fill="none" stroke="{B}" stroke-width="5.5" stroke-linejoin="round"/><path d="{tip}" fill="{B}"/><circle cx="75" cy="97" r="5.5" fill="{B}" stroke="#fff" stroke-width="1.5"/>'
    return frame('',o,150,px)
if __name__=='__main__':  # python3 tools/rooms.py out.html shows every thing
    import sys
    one=[table(40),bed(40),wardrobe(50),wardrobe(50,opened=True),sofa(30),armchair(50),door(50),window(50),tv(45),lamp(50),mirror(50),fridge(50),washer(50),microwave(45),oven(50),bag(40)+keys(72,60),cat(60),lying(50)]
    open(sys.argv[1],'w').write('<body>'+''.join(f'<div style="display:inline-block;margin:6px">{p}</div>' for p in [room(o) for o in one]+[street(o) for o in(hotel(50),restaurant(50),clothes(50),hospital(40),park(40))]+[way(1,1),way(2,-1),way(3),way(2,1,lights=True),way(2,-1,square=True),way(1,-1,square=True)]))
