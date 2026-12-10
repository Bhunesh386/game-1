"""Render the office atlas from its compact, ordered design catalogue."""
import json
import math
import struct
import wave
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1] / 'assets'
# Prefix, free designs, paid designs. Footprints follow @ and animation fps follows ~.
CATALOG = {
'tiles/floors': ('floor_', 'oak_wood walnut_wood concrete carpet_blue carpet_grey carpet_green breakroom_checker rooftop_deck', 'tatami neon_grid marble'),
'tiles/walls': ('wall_', 'drywall_white drywall_beige drywall_slate exposed_brick wood_panel glass_clear glass_frosted', 'dark_matte cyberpunk_metal cabin_log'),
'tiles/doors': ('door_', 'wood glass_sliding conference_double@2x1 keycard', ''),
'tiles/windows': ('window_', 'sunny@2x1 skyline@2x1', 'rainy@2x1~6'),
'furniture/desks': ('desk_', 'wood_standard@2x1 intern_compact corner_l@2x2 standing@2x1 executive_mahogany@3x1','glass_tech@2x1 drafting@2x1 led_gaming@2x1'),
'furniture/tables': ('table_', 'huddle_small@2x2 boardroom_medium@4x2 conference_large@6x2 breakroom_round@2x2',''),
'furniture/seating': ('','chair_swivel_basic chair_ergonomic_mesh chair_guest_wood chair_beanbag stool_breakroom sofa_fabric_2seat@2x1 couch_leather_3seat@3x1 sectional_lounge@3x2','chair_gaming chair_executive_leather chair_hammock'),
'furniture/storage': ('','filing_cabinet bookshelf_short bookshelf_tall@2x1 coat_rack divider_cubicle panel_acoustic',''),
'furniture/rugs': ('rug_', 'rect_grey@2x2 rect_navy@2x2 rect_cream@3x2 round_woven@2x2','pokeball_geo@2x2 persian_exec@3x2 cozy_shag@2x2'),
'desk_gear/monitors': ('gear_', 'laptop_open laptop_closed monitor_single monitor_dual','monitor_ultrawide monitor_triple monitor_vertical_dev monitor_crt'),
'desk_gear/tech': ('gear_', 'keyboard_mouse desk_mat pc_tower_basic desk_mic webcam','mech_keyboard_rgb pc_tower_rgb boom_mic drawing_tablet stream_deck'),
'desk_gear/accessories': ('acc_', 'coffee_mug water_bottle book_stack notebook_pen sticky_notes desk_lamp headphones_stand desk_calendar','espresso_cup figurines newtons_cradle lava_lamp~4 retro_handheld flip_clock'),
'decor/plants': ('plant_', 'succulent fern fiddle_leaf cactus','bonsai hanging_ivy growing~1'),
'decor/wall_art': ('art_', 'motivational_poster corkboard@2x1 wall_clock company_plaque@2x1','neon_code@2x1 neon_afk pixel_landscape@2x1 vinyl_wall@2x1 led_ticker@2x1~6'),
'decor/pets': ('pet_', '', 'sleeping_cat~4 desk_aquarium~4 frog_terrarium~4 roomba~4'),
'interactive/work': ('prop_', 'whiteboard@2x1 projector_screen@3x1 status_sign',''),
'interactive/breakroom': ('prop_', 'coffee_machine water_cooler vending_machine@1x2 mini_fridge microwave lofi_radio','arcade_cabinet ping_pong@3x2 espresso_bar@2x1'),
'interactive/gamification': ('prop_', 'reception_desk@3x1 trophy_case@2x1 moving_box',''),
'characters/bodies': ('body_', 'tone_1 tone_2 tone_3 tone_4 tone_5',''),
'characters/hair': ('hair_', 'short_dark short_light long_dark long_light curly ponytail messy buzz',''),
'characters/outfits': ('outfit_', 'tshirt hoodie button_down polo blazer','exec_suit techwear cardigan tracksuit onesie'),
'characters/accessories': ('acc_', 'glasses headphones beanie cap','coffee_hand'),
'ui/frames': ('','dialogue_box_9slice trainer_card_frame grid_valid grid_invalid',''),
'ui/emotes': ('emote_', 'speech headphones padlock exclaim question afk wave fire',''),
'ui/kudos': ('kudos_', 'coffee star trophy sticky_note pizza',''),
}
INK='#263045'
CREAM='#fff0ce'
WOOD='#ac704e'
GOLD='#edb958'
TEAL='#56c6bb'
BLUE='#5786ae'
ROSE='#df7980'
GREEN='#72ae72'
FONT=ImageFont.load_default(size=9)

class Canvas:
    def __init__(self,w,h):
        self.im=Image.new('RGBA',(w,h))
        self.d=ImageDraw.Draw(self.im)
        self.d.fontmode='1'
    def box(self,x,y,r,b,c,edge=INK):
        self.d.rectangle((x,y,r,b),fill=c,outline=edge)
    def oval(self,x,y,r,b,c,edge=INK):
        self.d.ellipse((x,y,r,b),fill=c,outline=edge)
    def line(self,points,c=INK):
        self.d.line(points,fill=c)
    def poly(self,points,c):
        self.d.polygon(points,fill=c,outline=INK)
    def label(self,x,y,s,c=CREAM):
        self.d.text((x,y),s,font=FONT,fill=c)
    def panel(self,x,y,r,b,c):
        self.box(x,y,r,b,c)
        self.line([(x+1,b-2),(x+1,y+1),(r-2,y+1)],CREAM)

def architecture(a,g,n,w,f,state):
    i=[s.split('@')[0].split('~')[0] for s in ' '.join(CATALOG['tiles/'+g][1:]).split()].index(n)
    if g=='floors':
        base=['#d7a377','#926849','#afb6b7','#648dae','#99989c','#7f9b78',CREAM,'#b17f5d','#cfbe83',INK,'#ebe7dd'][i]
        a.box(0,0,31,31,base,None)
        for y in range(32):
            for x in range(32):
                if i in (0,1,7) and (y%8==7 or (x+9*(y//8))%32==0 or (x+3*y)%29<4 and y%4==2): a.d.point((x,y),'#79583e')
                if i in (2,3,4,5,8) and (x*7+y*(3 if i!=2 else 11)+x*y*(i==2))%13<2:a.d.point((x,y),'#afb6a4')
                if i==6 and (x//16+y//16)%2:a.d.point((x,y),'#4b5362')
                if i==9 and (x%16==0 or y%16==0):a.d.point((x,y),TEAL)
                if i==10 and (x+y+int(2*math.sin(y/3)))%26==0:a.d.point((x,y),'#bebfc3')
        if i==8:a.line([(1,0),(1,31)],INK)
    elif g=='walls':
        color=[CREAM,'#dac8a6','#8994a1','#b77760',WOOD,(142,222,224,55),(180,220,220,150),'#454756','#596475',WOOD][i]
        a.box(0,0,31,31,color,None)
        if i in (3,4,9):
            for y in range(7,30,6):
                a.line([(0,y),(31,y)],'#765644')
                if i==3:a.line([(y%13,y),(y%13,y+5)],'#765644')
        if i in (5,6):
            a.line([(5,21),(18,8)],CREAM);a.line([(11,22),(19,14)],CREAM);a.line([(1,4),(1,27)],BLUE)
        a.panel(0,0,31,5,'#b9bdba');a.box(0,27,31,31,'#777c82')
        if i==8:a.line([(2,21),(29,21)],TEAL)
    elif g=='windows':
        a.panel(1,1,w-2,29,BLUE);a.box(4,5,w-5,24,'#87d1df' if i==0 else '#647f9b')
        if i==0:a.oval(9,7,16,14,GOLD,None);a.oval(30,10,44,14,CREAM,None)
        else:
            for x in range(5,w-8,7):
                y=12+x%9;a.box(x,y,x+5,23,INK);a.line([(x+2,y+2),(x+2,y+3)],GOLD)
        if i==2:
            for x in range(8,w-6,8):
                y=6+(x+f*4)%14;a.line([(x,y),(x-2,y+3)],CREAM)
        a.box(w//2-1,4,w//2+1,24,INK);a.panel(0,26,w-1,30,'#b69b85')
    else:
        a.panel(1,1,w-2,4,WOOD);a.box(1,4,3,31,WOOD);a.box(w-4,4,w-2,31,WOOD)
        end=8 if state=='open' else w-5
        a.panel(4,4,end,30,[WOOD,TEAL,'#827789',BLUE][i])
        if state!='open':
            a.box(7,7,end-3,18,'#b4ddd9' if i else '#cc9465');a.box(end-4,21,end-2,22,GOLD)
            if i==2:a.line([(w//2,5),(w//2,30)])
        if i==3 or state=='locked':a.box(w-7,12,w-2,18,INK);a.box(w-6,13,w-3,15,ROSE if state=='locked' else TEAL,None)

def furniture(a,g,n,w,h):
    if g in ('desks','tables'):
        col=('#8cd2d1' if 'glass' in n else '#514e65' if 'led' in n else '#774c43' if 'mahogany' in n else WOOD)
        for x in (5,w-9):a.panel(x,h//2,x+4,h-2,'#646575')
        b=h-10
        if 'round' in n:a.oval(1,3,w-2,b+3,'#79583e');a.oval(1,1,w-2,b,col)
        elif 'corner' in n:a.poly([(1,2),(w-2,2),(w-2,22),(24,22),(24,h-4),(1,h-4)],col)
        else:
            a.panel(1,4,w-2,b+5,'#845e54');a.panel(1,1,w-2,b,col)
            for x in range(7,w-12,18):a.line([(x,7+x%5),(x+8,7+x%5)],'#b68b73')
        if 'drafting' in n or 'mahogany' in n:a.panel(9,4,w-10,b-3,CREAM if 'drafting' in n else '#455957')
        if 'led' in n:a.line([(3,b+2),(w-4,b+2)],'#ff68bd')
        if w>=120:
            for x in range(30,w-12,40):a.box(x,h//3,x+7,h//3+2,INK)
    elif g=='rugs':
        colors=['#928b90','#465c85','#ded0ae','#c19b74','#c97e74','#98495a','#dfcdae']
        idx=['rect_grey','rect_navy','rect_cream','round_woven','pokeball_geo','persian_exec','cozy_shag'].index(n)
        shape=a.oval if idx in (3,4) else a.box
        shape(2,3,w-3,h-4,colors[idx]);shape(5,6,w-6,h-7,colors[idx],GOLD if idx==5 else CREAM)
        for y in range(10,h-9,4):
            for x in range(9+(y%3),w-9,6):
                if a.im.getpixel((x,y))[3]:a.d.point((x,y),CREAM)
        if idx in (4,5):a.poly([(w//2,11),(w-12,h//2),(w//2,h-12),(11,h//2)],CREAM)
    elif g=='seating':
        col=('#a5525e' if 'gaming' in n else WOOD if any(k in n for k in ('wood','leather','hammock')) else '#7395a4')
        if 'beanbag' in n:a.oval(2,7,29,29,ROSE);a.line([(8,18),(15,22),(23,17)],CREAM);return
        a.line([(w//2,19),(w//2,h-4),(w//2-8,h-2)]);a.line([(w//2,h-4),(w//2+8,h-2)])
        if 'stool' not in n:a.panel(4,3,w-5,18,col)
        a.oval(3,14,w-4,25,col)
        if w>32:
            for x in range(5,w-10,29):a.panel(x,15,x+24,25,col)
            if h>32:a.panel(4,24,29,h-4,col)
        if n=='chair_gaming':
            for x in (5,22):a.poly([(x,5),(x+4,4),(x+3,18),(x,17)],ROSE)
            a.box(11,6,20,10,INK)
        if n=='chair_executive_leather':
            a.panel(7,1,24,8,'#865f4e')
            for x in (3,23):a.panel(x,16,x+5,20,WOOD)
        if n=='chair_guest_wood':
            for x in (9,15,21):a.line([(x,6),(x,15)],CREAM)
        if 'mesh' in n:
            for x in range(7,25,3):a.line([(x,6),(x,14)],INK)
        if 'hammock' in n:a.line([(3,15),(16,0),(28,15)])
    elif 'bookshelf' in n:
        a.panel(2,2,w-3,30,WOOD)
        for y in (5,17):
            for x in range(5,w-7,5):a.box(x,y+x%3,x+3,y+9,[TEAL,ROSE,GOLD,BLUE][x%4])
    elif n=='coat_rack':
        a.line([(15,3),(15,28),(7,30)],WOOD);a.line([(15,28),(23,30)],WOOD);a.line([(6,6),(9,12),(15,15),(23,7)],WOOD)
    else:
        a.panel(2,4,w-3,29,'#9ba9a7' if n=='filing_cabinet' else '#ad9788')
        if n=='filing_cabinet':
            for y in (7,17):a.panel(5,y,26,y+8,'#819597');a.box(12,y+2,19,y+4,CREAM)
        else:
            for x in range(5,28,3):a.line([(x,8),(x,24)],WOOD if n=='panel_acoustic' else '#b5a6a3')

def gadgets(a,n,f):
    p,e,l=a.panel,a.oval,a.line
    if 'laptop' in n or 'monitor' in n:
        count=3 if 'triple' in n else 2 if 'dual' in n or 'vertical' in n else 1
        width=30//count
        if n=='monitor_single':width=24
        if 'closed' not in n:
            for j in range(count):
                x=1+j*width;y=3 if ('vertical' in n and j==0) or 'crt' in n else 7
                p(x,y,x+width-2,19,'#d1bf9a' if 'crt' in n else '#46556e')
                a.box(x+2,y+2,x+width-4,17,'#456f70',None)
                l([(x+3,15),(x+min(8,width-4),10)],TEAL)
                l([(x+width//2,19),(x+width//2,22)])
        p(3 if 'laptop' in n else 9,19 if 'laptop' in n else 22,28 if 'laptop' in n else 22,24,'#969fad')
    elif 'keyboard' in n or n in ('desk_mat','drawing_tablet','stream_deck','retro_handheld'):
        p(3,10,26,21,'#555874')
        if 'keyboard' in n or n=='stream_deck':
            for y in (13,16):
                for x in range(6,25,4):a.box(x,y,x+1,y+1,[ROSE,TEAL,GOLD][x%3] if 'rgb' in n or n=='stream_deck' else CREAM,None)
            if 'mouse' in n:e(27,12,31,19,CREAM)
        elif n!='desk_mat':p(9,12,20,19,TEAL);l([(4,15),(7,15)]);a.d.point((23,15),ROSE)
    elif 'tower' in n:
        p(9,3,23,23,'#51566a')
        for y in (9,17):e(13,y-3,20,y+3,TEAL if 'rgb' in n else '#858e94')
    elif 'mic' in n or n in ('webcam','desk_lamp','headphones_stand'):
        p(10,21,21,23,BLUE);l([(16,21),(16,13),(9 if 'boom' in n else 16,8)])
        if 'lamp' in n:a.poly([(13,5),(19,5),(23,13),(9,13)],GOLD)
        elif 'headphones' in n:a.d.arc((7,3,24,20),180,360,INK,3);p(6,11,10,18,BLUE);p(22,11,26,18,BLUE)
        else:e(6 if 'boom' in n else 11,6,20,14,INK);l([(13,9),(17,9)],TEAL)
    elif n in ('espresso_cup','coffee_mug'):
        e(18,10,24,17,CREAM);p(8,9,20,20,CREAM);e(9,8,19,12,WOOD)
        if n=='espresso_cup':e(6,20,23,23,CREAM)
    elif n in ('water_bottle','lava_lamp'):
        a.poly([(13,5),(18,5),(21,18),(19,21),(11,21),(10,18)],TEAL if n=='water_bottle' else '#80629a')
        p(12,3,19,6,BLUE);p(10,21,21,23,BLUE)
        if n=='lava_lamp':e(13,15-f*2,17,18-f*2,ROSE,None)
    elif n in ('book_stack','sticky_notes','notebook_pen','desk_calendar','flip_clock'):
        for j in range(3 if n=='book_stack' else 1):p(6+j,14-j*3,24+j,22-j*3,[GOLD,ROSE,TEAL][j])
        if n=='flip_clock':
            a.box(6,11,25,22,INK);a.line([(16,12),(16,21)],CREAM)
        if n=='desk_calendar':
            for x in (10,20):a.box(x,11,x+1,15,INK)
        if n=='notebook_pen':l([(20,11),(26,19)])
        if n in ('desk_calendar','flip_clock'):a.label(9,12,'12',CREAM if n=='flip_clock' else INK)
    elif n=='figurines':
        for x,c in [(8,TEAL),(18,ROSE)]:e(x,8,x+5,14,GOLD);p(x-1,14,x+6,21,c)
    elif n=='newtons_cradle':
        l([(5,21),(7,6),(25,6),(27,21)])
        for x in range(9,24,4):l([(x,7),(x,15)]);e(x-1,15,x+2,18,BLUE)

def decorations(a,g,n,w,f):
    p,e,l=a.panel,a.oval,a.line
    if g=='plants':
        h=25 if n in ('fern','fiddle_leaf','hanging_ivy') else 18
        a.poly([(9,h),(23,h),(21,h+6),(12,h+6)],WOOD);p(8,h-2,24,h,ROSE)
        top=14-f*3 if n=='growing' else 4
        l([(16,h-3),(15,top)],GREEN)
        for y in range(top,h-3,3):
            spread=4 if n=='cactus' else 8 if n in ('fern','bonsai') else 6
            x=15-spread if (y-top)%2==0 else 15
            e(x,y-2,x+spread,y+3,GREEN);a.d.point((x+2,y),CREAM)
        if n=='growing' and f==3:e(12,2,18,7,ROSE)
        if n=='hanging_ivy':l([(8,h),(16,0),(24,h)],WOOD)
    elif g=='pets':
        if n=='sleeping_cat':
            e(2,16,29,28,ROSE);e(6,13-f%2,23,23,'#d19354');a.poly([(6,17),(6,9),(11,13),(16,10),(16,19)],'#d19354');l([(8,17),(10,17)]);a.label(21,2-f,'z')
        elif n=='roomba':
            e(2,12,29,25,INK);e(2,9,29,22,'#859098');e(12,11,18,16,BLUE);a.d.point((23,14),[TEAL,GOLD,ROSE,CREAM][f])
        else:
            p(3,4,28,23,'#7fc7c6');a.box(5,18,26,21,GREEN,None)
            if n=='desk_aquarium':
                x=7+3*f;e(x,11,x+6,15,GOLD);a.poly([(x,13),(x-3,10),(x-3,15)],ROSE);e(23,13-f*2,25,15-f*2,CREAM,None)
            else:
                e(10,13,23,20,GREEN)
                for x in (12,19):e(x,11,x+3,15,GREEN);a.d.point((x+1,12+int(f==2)),INK)
                a.d.point((7,9+f),CREAM)
    elif n=='wall_clock':e(5,4,26,25,CREAM);l([(16,8),(16,15),(21,17)])
    else:
        p(1,4,w-2,26,INK if n.startswith(('neon','led')) else WOOD)
        if n=='corkboard':
            for x in (7,23,41):p(x,9+x%3,x+10,20,CREAM);a.d.point((x+4,11+x%3),ROSE)
        elif n in ('pixel_landscape','motivational_poster'):
            p(4,7,w-5,23,'#d49389');e(w-17,9,w-11,15,GOLD);a.poly([(5,22),(w//3,11),(w//2,18),(w*2//3,13),(w-6,22)],BLUE)
        elif n=='vinyl_wall':
            for x in (5,24,43):p(x,8,x+15,23,ROSE);e(x+2,10,x+13,21,INK);e(x+7,14,x+8,16,GOLD)
        elif n=='led_ticker':
            for x in range(4,w-4,3):
                for y in range(10,22,3):
                    if ((x//3+f)^(y//3))%5<2:a.d.point((x,y),TEAL)
        else:a.label(5,9,{'company_plaque':'OFFICE HQ','neon_code':'< / >','neon_afk':'AFK'}[n],ROSE if n=='neon_afk' else TEAL)

def station(a,n,w,h):
    p,e,l=a.panel,a.oval,a.line
    if n in ('whiteboard','projector_screen','status_sign'):
        p(2,3,w-3,22,CREAM);l([(5,20),(w-6,20)],BLUE)
        if n=='whiteboard':l([(9,15),(16,9),(23,13),(32,7)],TEAL);a.box(41,22,48,24,ROSE)
        elif n=='status_sign':a.label(5,6,'BUSY',INK);p(11,23,21,25,WOOD)
        else:l([(w//2,22),(w//2,26)])
    elif n=='ping_pong':
        furniture(a,'tables','conference',w,h);p(2,2,w-3,h-10,GREEN);l([(w//2,2),(w//2,h-9)],CREAM);e(13,12,16,15,CREAM)
    elif n in ('reception_desk','espresso_bar'):
        p(1,9,w-2,30,WOOD);p(1,5,w-2,13,'#d5a27b');a.label(9,15,'WELCOME' if n=='reception_desk' else 'ESPRESSO')
        if n=='espresso_bar':p(15,1,31,10,BLUE);e(19,6,24,11,CREAM)
    elif n=='moving_box':
        p(3,6,28,28,'#c29261');a.box(13,6,17,16,GOLD,None);a.label(6,17,'UP',INK)
    else:
        p(3,3,w-4,h-3,'#99a7af' if n!='arcade_cabinet' else '#746594')
        if n=='water_cooler':e(8,0,23,15,'#8ecbd6');p(11,16,20,23,INK);a.d.point((14,17),TEAL)
        elif n=='mini_fridge':l([(5,12),(26,12)]);p(7,16,9,21,CREAM)
        elif n=='lofi_radio':
            for x in (6,19):e(x,15,x+7,22,INK)
            p(9,7,22,11,GOLD);l([(22,5),(29,0)])
        elif n=='trophy_case':
            p(5,6,w-6,24,'#7da6b3')
            for x in (11,28,45):e(x,9,x+8,16,GOLD);l([(x+4,15),(x+4,20)],GOLD);a.box(x+1,20,x+7,21,GOLD)
        elif n=='vending_machine':
            p(5,7,22,h-15,INK)
            for y in range(11,h-17,11):
                for x in (7,14):p(x,y,x+4,y+6,[ROSE,GOLD,TEAL][y%3])
            p(8,h-11,22,h-7,INK)
        elif n=='coffee_machine':p(9,10,22,24,INK);p(12,17,19,22,CREAM);p(8,5,23,10,WOOD)
        else:
            p(6,7,23,20,TEAL if n=='arcade_cabinet' else INK);l([(9,17),(15,10)],BLUE)
            for x in (21,25):e(x,22,x+2,24,ROSE)

def avatar(g,n):
    sheet=Image.new('RGBA',(128,160))
    colors=[TEAL,BLUE,CREAM,GREEN,'#596181','#554e64','#424958','#bc7972','#ae5867','#a5a07e']
    for row in range(5):
        for col in range(4):
            facing=row if row<4 else [0,3,0,3][col]
            sit=row==4 and col>=2
            step=(1 if col==1 else -1 if col==3 else 0) if row<4 else 0
            y=int(bool(step))+2*int(sit)
            a=Canvas(32,32);p,e,l=a.panel,a.oval,a.line
            if g=='bodies':
                skin=['#f4d4b9','#eebf98','#cb956e','#a77353','#80513e'][int(n[-1])-1]
                for x,s in [(11,step),(17,-step)]:a.box(x,23,x+4,29+s-2*int(sit),INK)
                a.box(10,16+y,21,25+y,skin)
                for x in (8,21):e(x,18+y,x+3,24+y,skin)
                e(8,2+y,23,17+y,skin)
                for x in ([12,19] if facing==0 else [10] if facing==1 else [21] if facing==2 else []):l([(x,10+y),(x,12+y)])
            elif g=='hair':
                c='#dab46e' if 'light' in n else '#55404a'
                e(8,2+y,23,(15 if facing==3 else 10)+y,c)
                if n=='buzz':a.line([(10,7+y),(21,7+y)],'#716166')
                if n.startswith('long') or n=='ponytail':e(7,7+y,11,19+y,c)
                if n in ('curly','messy'):
                    for x in (8,12,16,20):e(x,1+y+x%3,x+4,7+y,c)
                if facing!=3:l([(10,7+y),(13,8+y),(17,6+y)],'#a28275')
            elif g=='outfits':
                names=' '.join(CATALOG['characters/outfits'][1:]).split()
                c=colors[names.index(n)]
                a.poly([(10,17+y),(13,16+y),(17,18+y),(20,16+y),(23,18+y),(23,21+y),(21,21+y),(21,25+y),(10,25+y),(10,21+y),(8,21+y)],c)
                if n in ('blazer','exec_suit','cardigan','button_down','techwear'):l([(13,17+y),(16,21+y),(19,17+y)],CREAM);l([(16,21+y),(16,24+y)])
                elif n in ('hoodie','onesie'):a.d.arc((11,15+y,20,21+y),0,180,INK);l([(13,23+y),(18,23+y)],CREAM)
                elif n in ('tracksuit','polo'):l([(10,18+y),(11,21+y)],CREAM)
            elif n=='glasses' and facing!=3:
                for x in ([9,17] if facing==0 else [9] if facing==1 else [17]):a.box(x,9+y,x+5,13+y,None)
                l([(14,10+y),(17,10+y)])
            elif n=='headphones':a.d.arc((7,2+y,24,17+y),180,360,INK,2);p(7,9+y,10,15+y,BLUE);p(21,9+y,24,15+y,BLUE)
            elif n in ('beanie','cap'):e(7,1+y,24,10+y,ROSE if n=='beanie' else BLUE);a.box(8,7+y,25,9+y,WOOD)
            elif n=='coffee_hand':p(21,19+y,26,24+y,CREAM)
            sheet.paste(a.im,(col*32,row*32))
    return sheet

def interface(a,n,w,h):
    p,e,l=a.panel,a.oval,a.line
    if n.startswith('grid_'):
        rgb=(71,224,132) if n=='grid_valid' else (248,88,102)
        a.box(0,0,31,31,rgb+(65,),rgb+(220,))
    elif n in ('dialogue_box_9slice','trainer_card_frame'):
        p(1,1,w-2,h-2,BLUE);p(4,4,w-5,h-5,CREAM)
        if w>48:
            p(8,8,247,29,BLUE);a.label(15,13,'EMPLOYEE CARD');p(11,36,83,120,'#c9d9d5');p(91,36,245,120,'#e9ddc6');p(11,127,245,148,'#abbdbe')
            for x in range(21,220,31):e(x,131,x+13,144,'#cad5ce')
    elif n in ('speech','exclaim','question','afk'):
        a.poly([(1,2),(14,2),(14,11),(8,11),(4,15),(4,11),(1,11)],CREAM)
        a.label(2,0,{'speech':'...','exclaim':' !','question':' ?','afk':'zz'}[n],INK)
    elif n=='padlock':e(4,1,11,10,None);p(2,6,13,14,GOLD);l([(8,9),(8,11)])
    elif n=='headphones':a.d.arc((2,1,13,14),180,360,INK,2);p(1,8,4,14,TEAL);p(11,8,14,14,TEAL)
    elif n=='fire':a.poly([(2,11),(5,5),(7,7),(10,1),(14,10),(11,14),(5,14)],ROSE);e(6,8,10,13,GOLD)
    elif n=='wave':a.poly([(2,8),(5,9),(4,4),(6,3),(8,7),(8,2),(10,2),(11,7),(13,4),(14,9),(11,14),(6,14)],GOLD)
    elif n=='star':a.poly([(8,1),(10,5),(15,6),(11,10),(12,15),(8,12),(3,14),(4,9),(0,6),(6,5)],GOLD)
    elif n=='pizza':a.poly([(1,3),(14,5),(5,14)],GOLD);e(5,6,7,8,ROSE);l([(2,3),(13,5)],WOOD)
    elif n=='sticky_note':p(2,2,13,13,GOLD);l([(5,6),(10,6)])
    elif n=='coffee':e(9,5,15,11,CREAM);p(1,4,11,13,CREAM);e(2,4,10,7,WOOD)
    else:e(1,2,14,9,GOLD);e(4,2,11,10,GOLD);l([(8,10),(8,13)],WOOD);p(4,13,12,15,GOLD)

INTERACTIONS=dict(whiteboard='whiteboard',projector_screen='projector',status_sign='status_sign',coffee_machine='coffee',water_cooler='coffee',espresso_bar='coffee',vending_machine='vending',lofi_radio='radio',arcade_cabinet='arcade',ping_pong='ping_pong',reception_desk='reception',trophy_case='trophy_case',moving_box='moving_box')

def render(cat,g,n,w,h,f,state):
    if cat=='characters':return avatar(g,n)
    a=Canvas(w,h)
    if cat=='tiles':architecture(a,g,n,w,f,state)
    elif cat=='furniture':furniture(a,g,n,w,h)
    elif cat=='desk_gear':gadgets(a,n,f)
    elif cat=='decor':decorations(a,g,n,w,f)
    elif cat=='interactive':station(a,n,w,h)
    else:interface(a,n,w,h)
    return a.im

def visuals(manifest):
    for folder,(prefix,free,paid) in CATALOG.items():
        cat,g=folder.split('/')
        (ROOT/folder).mkdir(parents=True,exist_ok=True)
        for tier,items in [('free',free),('paid',paid)]:
            for token in items.split():
                design,_,rate=token.partition('~')
                n,_,dims=design.partition('@')
                tw,th=map(int,(dims or '1x1').split('x'))
                w,h=tw*32,th*32
                if cat=='characters':w,h=128,160
                if g in ('emotes','kudos'):w=h=16
                if n=='dialogue_box_9slice':w=h=48
                if n=='trainer_card_frame':w,h=256,160
                key=prefix+n
                frames=4 if rate else 1
                states={}
                for state in (('closed','open','locked') if g=='doors' else ('',)):
                    path=f"{folder}/{key}"+('_'+state if state else '')+'.png'
                    sheet=Image.new('RGBA',(w*frames,h))
                    for f in range(frames):sheet.paste(render(cat,g,n,w,h,f,state),(w*f,0))
                    sheet.save(ROOT/path)
                    if state:states[state]=path
                surface=cat=='desk_gear' or n in ('succulent','cactus','bonsai','growing','desk_aquarium','frog_terrarium','status_sign','microwave','lofi_radio')
                mounted=g in ('wall_art','windows') or n in ('hanging_ivy','whiteboard','projector_screen')
                layer=('surface' if surface else 'character' if cat=='characters' else 'overhead' if g in ('emotes','kudos') else 'ui' if cat=='ui' else 'floor' if g=='floors' else 'rug' if g=='rugs' else 'wall' if cat=='tiles' or (mounted and cat=='decor') else 'furniture')
                solid=g in ('walls','doors','storage','desks','tables') or n.startswith(('sofa','couch','sectional')) or n in ('fern','fiddle_leaf') or (cat=='interactive' and not (surface or mounted))
                interaction='sit' if g=='seating' else 'door' if g=='doors' else INTERACTIONS.get(n)
                entry=dict(id=key,name=n.replace('_',' ').title(),category=cat,subcategory=g,path=states.get('closed',path),pixelWidth=w*frames,pixelHeight=h,layer=layer,solid=solid,surfaceItem=surface,supportsSurface=g in ('tables','desks') or n in ('mini_fridge','reception_desk'),wallMounted=mounted,interactive=bool(interaction) or cat=='interactive',interactionType=interaction,tier=tier,animated=bool(rate) or cat=='characters',frames=4 if cat=='characters' else frames,fps=int(rate or (6 if cat=='characters' else 0)))
                if cat not in ('ui','characters') or n.startswith('grid_'):entry.update(widthTiles=tw,heightTiles=th)
                if states:entry.update(states=states,stateSolid=dict(closed=True,open=False,locked=True))
                manifest[cat].append(entry)

SOUNDS={
'door_knock':([180,150],.12,.083),'door_open':([330,495],.08,.12),'door_lock':([660,350],.055,.029),
'call_join':([523.25,783.99],.13,.19),'call_leave':([783.99,523.25],.13,.19),'ui_blip':([880],0,.04),
'ui_confirm':([659.25,880],.08,.12),'item_place':([240],0,.095),'item_remove':([330],0,.12),
'kudos_ping':([523.25,659.25,783.99],.09,.16),'dm_notify':([698.46,698.46],.12,.14)}

def audio(manifest):
    rate=22050
    (ROOT/'sfx').mkdir(exist_ok=True)
    for name,(notes,gap,length) in SOUNDS.items():
        count=round(((len(notes)-1)*gap+length)*rate)
        pcm=bytearray()
        for i in range(count):
            sample=0
            for j,hz in enumerate(notes):
                t=i/rate-j*gap
                if not 0<t<length:continue
                u=t/length
                phase=2*math.pi*hz*t*(1+(.08*u if name=='door_open' else -.25*u if name.startswith('item') else 0))
                tone=math.sin(phase)+.18*math.sin(phase*3)
                if name=='ui_blip':tone=.65*math.asin(math.sin(phase))+.2*math.tanh(3*math.sin(phase))
                sample+=tone*min(t/.004,1)*(1-u)**(4 if name.startswith(('door','item')) else 2)
            pcm.extend(struct.pack('<h',round(7600*sample) if i<count-1 else 0))
        path='sfx/'+name+'.wav'
        with wave.open(str(ROOT/path),'wb') as out:
            out.setparams((1,2,rate,0,'NONE','not compressed'));out.writeframes(pcm)
        manifest['sfx'].append(dict(id=name,name=name.replace('_',' ').title(),path=path,durationMs=round(count*1000/rate),sampleRate=rate))

def contact(entries, filename='preview_sheet.png', composite=None, character_entries=None):
    images=[]
    for e in entries:
        for path in dict.fromkeys([e['path'],*e.get('states',{}).values()]):
            with Image.open(ROOT/path) as im:images.append((Path(path).stem,im.convert('RGBA')))
    combo=Image.new('RGBA',(128,160))
    for key in composite or ('body_tone_3','outfit_hoodie','hair_messy','acc_glasses'):
        with Image.open(ROOT/next(e['path'] for e in (character_entries or entries) if e['id']==key)) as im:combo.alpha_composite(im)
    images.append(('Composite character',combo))
    width=1088
    rows=[images[i:i+4] for i in range(0,len(images),4)]
    height=sum(max(im.height for _,im in row)+30 for row in rows)
    tile=Image.new('RGB',(16,16),'#bfc1c2');d=ImageDraw.Draw(tile)
    for x,y in [(0,0),(8,8)]:d.rectangle((x,y,x+7,y+7),fill='#c9cbcc')
    sheet=Image.new('RGB',(width,height))
    for y in range(0,height,16):
        for x in range(0,width,16):sheet.paste(tile,(x,y))
    d=ImageDraw.Draw(sheet);y=0
    for row in rows:
        h=max(im.height for _,im in row)
        for i,(label,im) in enumerate(row):
            x=i*272;sheet.paste(im,(x+(272-im.width)//2,y+(h-im.height)//2+3),im)
            d.text((x+8,y+h+6),label,fill=INK)
        y+=h+30
    sheet.save(ROOT/filename)

def verify():
    data=json.loads((ROOT/'assets.json').read_text())
    entries=[e for group,items in data.items() if group!='meta' for e in items]
    assert len({e['id'] for e in entries})==len(entries)
    paths=set()
    for e in entries:
        if e['path'].endswith('.wav'):
            with wave.open(str(ROOT/e['path'])) as wav:
                assert (wav.getnchannels(),wav.getsampwidth(),wav.getframerate())==(1,2,e['sampleRate'])
                samples=wav.readframes(wav.getnframes())
                assert len(samples)==2*wav.getnframes() and any(samples) and 0<e['durationMs']<600
        else:
            for path in [e['path'],*e.get('states',{}).values()]:
                with Image.open(ROOT/path) as im:
                    im.load()
                    assert im.size==(e['pixelWidth'],e['pixelHeight']) and im.mode=='RGBA',path
                paths.add(path)
    with Image.open(ROOT/'preview_sheet.png') as im:im.verify()
    with Image.open(ROOT/'preview_sheet_v2.png') as im:im.verify()
    print(f"{len(paths)+2} PNGs (including both previews), {len(data['sfx'])} WAVs, {len(entries)} manifest entries. All verification checks passed.")

def main():
    data={'meta':dict(tileSize=32,emoteSize=16,characterFrameWidth=32,characterFrameHeight=32,characterSheetCols=4,characterSheetRows=5,version='2.0.0')}
    data.update({key:[] for key in ('tiles','furniture','desk_gear','decor','interactive','characters','ui','sfx')})
    visuals(data);audio(data)
    if __package__:
        from .generate_assets_v2 import expand
    else:
        from generate_assets_v2 import expand
    contact([e for cat,items in data.items() if cat not in ('meta','sfx') for e in items])
    original=sum(len(items) for cat,items in data.items() if cat!='meta')
    added=expand(data,ROOT,Canvas)
    contact(added,'preview_sheet_v2.png',
            ('body_tone_3','facial_full_beard','outfit_haori_kimono','hair_electric_cyan','acc_sunglasses'),
            data['characters'])
    (ROOT/'assets.json').write_text(json.dumps(data,indent=2)+'\n')
    verify()
    print(f"v1: {original} | added in v2: {len(added)} | total verified: {original+len(added)}")

if __name__=='__main__':main()
