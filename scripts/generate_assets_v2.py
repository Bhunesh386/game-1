"""Expansion designs. Each token describes one item, footprint and strip rate."""
import math
from PIL import Image

CATALOG = {
'tiles/floors':('floor_', 'herringbone_wood terracotta_tile metal_grate','astroturf heated_stone'),
'tiles/walls':('wall_', 'pegboard whiteboard_full','living_moss soundproof_foam'),
'tiles/lighting':('light_', 'floor_lamp wall_sconce','string_lights@2x1~4 ring_tripod'),
'interactive/work':('prop_', 'printer_copier@2x1 paper_shredder trash_recycle_bins cable_box speaker_podium','server_rack@1x2~6 3d_printer~4'),
'furniture/storage':('prop_', '', 'office_safe display_pedestal'),
'interactive/breakroom':('prop_', 'kitchen_sink_counter@2x1 bar_counter@2x1 snack_shelf toaster_oven yoga_mat@1x2 umbrella_stand magazine_rack chess_table@2x2','boba_dispenser walking_pad@1x2 foosball_table@2x2 dartboard acoustic_guitar'),
'desk_gear/tech':('gear_', 'tablet_stand phone_dock external_hdd mini_fan~8','smart_speaker oscilloscope_kit dual_screen_laptop eink_tablet'),
'desk_gear/accessories':('acc_', 'rubber_duck ramen_bowl energy_drink stress_ball polaroid_frame rubiks_cube','scented_candle~5 snow_globe mug_warmer bamboo_jar gold_nameplate'),
'decor/wall_art':('art_', 'kanban_board@2x1 office_directory@2x1 diploma_frame wall_calendar fire_extinguisher exit_sign','neon_coffee neon_lightning world_map_pins@2x1 digital_clock_led retro_game_poster'),
'decor/pets':('pet_', '', 'sleeping_shiba~4 hamster_wheel~4 office_parrot~4 gecko_terrarium~4 holo_drone~4'),
'characters/hair':('hair_', 'bob afro undercut braids top_knot spiky shaved','pastel_pink electric_cyan silver_white crimson_red'),
'characters/facial_hair':('facial_', 'stubble full_beard mustache goatee',''),
'characters/outfits':('outfit_', 'sweater_vest flannel turtleneck denim_jacket lab_coat','bomber_jacket haori_kimono varsity_jacket trench_coat cozy_pajamas'),
'characters/accessories':('acc_', 'lanyard_badge round_glasses cozy_scarf wristwatch','sunglasses cat_ear_headphones gold_crown backpack vr_headset bandana'),
'ui/emotes':('emote_', 'lightbulb checkmark thumbs_up heart sweat_drop music_note coding phone_call',''),
'ui/kudos':('kudos_', 'donut rocket high_five heart mini_crown',''),
'decor/celebration':('prop_', 'party_balloons birthday_cake','mini_holiday_tree glowing_lantern~4'),
'ui/frames':('', 'dialogue_box_dark_minimal dialogue_box_cozy_wood dialogue_box_blueprint trainer_card_dark_mode','dialogue_box_cyberpunk_neon dialogue_box_exec_gold dialogue_box_botanical dialogue_box_retro_dmg trainer_card_exec_gold trainer_card_cyberpunk trainer_card_holo_prism'),
'ui/hud':('hud_', 'toast_9slice call_dock_9slice dialogue_arrow~4 menu_cursor~4 keycap_e keycap_z status_online status_busy status_away status_incall',''),
'ui/badges':('badge_', 'admin_shield exec_crown lead_star focus_flame',''),
}
INK='#263045'
C='#fff0ce'
T='#61caba'
B='#5786ae'
G='#edb958'
P='#df7980'
W='#ac704e'
L='#72ae72'
S='#a5b4ba'
D='#4e596c'

def tile(a,n,f):
    q,e,p,l=a.box,a.oval,a.panel,a.line
    bases=dict(herringbone_wood='#c79262',terracotta_tile='#b96b51',metal_grate='#707c86',astroturf='#519258',heated_stone='#8b786f',pegboard='#bd9677',whiteboard_full='#e2e6dc',living_moss='#427353',soundproof_foam='#525569')
    if n in bases:
        q(0,0,31,31,bases[n],None)
        for y in range(32):
            for x in range(32):
                col=None
                if n=='herringbone_wood':
                    t=(y+(x if x//8%2 else -x))%12
                    if t in (0,1) or x%8==0:col=W if t else '#865d43'
                elif n=='terracotta_tile' and (x%16==0 or y%16==0):col='#e1bd9f'
                elif n=='metal_grate' and (x+y)%8>2 and (x-y)%8>2:col=INK
                elif n=='astroturf' and (x*7+y*11+x*y)%17<3:col='#90bd6a'
                elif n=='heated_stone' and (y%12==0 or (x+7*(y//12))%19==0):col='#d89568'
                elif n=='pegboard' and x%5==2 and y%5==1:col=INK
                elif n=='whiteboard_full' and (x+y)%40 in (6,7):col=C
                elif n=='living_moss' and (x//2+y//3+x*y//9)%6<2:col=L
                elif n=='soundproof_foam':col=[INK,D,'#788294',D][(x if y//8%2 else y)%4]
                if col:a.d.point((x,y),col)
        if n in CATALOG['tiles/walls'][1].split()+CATALOG['tiles/walls'][2].split():p(0,0,31,4,S);q(0,28,31,31,D)
    elif n=='string_lights':
        pts=[(x,3+int(6*math.sin(x*math.pi/63))) for x in range(64)];l(pts)
        for j,x in enumerate(range(5,62,10)):
            y=pts[x][1];l([(x,y),(x,y+4)]);e(x-2,y+4,x+2,y+10,[C,G,'#dda659','#ffdc94'][(f+j)%4])
    elif n=='ring_tripod':
        l([(6,30),(16,19),(25,30)]);l([(16,29),(16,14)]);e(8,1,24,17,C);e(11,4,21,14,(0,0,0,0))
    elif n=='floor_lamp':
        e(8,25,24,30,D);p(14,10,17,26,W);a.poly([(11,2),(21,2),(25,13),(7,13)],G)
    else:p(12,7,20,23,W);e(9,3,23,17,C);p(12,16,20,19,G)

def props(a,n,w,h,f):
    p,e,l,q=a.panel,a.oval,a.line,a.box
    if n in ('chess_table','foosball_table','bar_counter','kitchen_sink_counter'):
        for x in (5,w-10):p(x,h-15,x+5,h-2,W)
        p(2,5,w-3,h-8,W);p(2,2,w-3,h-13,'#d6ae86')
        if n=='chess_table':
            for j in range(8):
                for i in range(8):q(8+6*i,5+5*j,13+6*i,9+5*j,C if (i+j)%2 else W,None)
            for i in range(8):e(9+i*6,8,12+i*6,12,INK);e(9+i*6,37,12+i*6,41,C)
        elif n=='foosball_table':
            p(6,5,57,47,L)
            for y in (12,21,31,40):
                l([(1,y),(62,y)],S)
                for x in (15,32,47):p(x,y-3,x+3,y+4,P if y%2 else B)
        elif n=='kitchen_sink_counter':e(12,5,38,17,S);e(16,7,34,14,D);l([(25,9),(25,2),(30,2),(30,5)])
        else:l([(6,12),(56,12)],W)
    elif n in ('yoga_mat','walking_pad'):
        p(3,2,28,61,T if n=='yoga_mat' else D)
        for y in range(10,57,4):l([(7,y),(24,y)],'#83b9ad' if n=='yoga_mat' else S)
        if n=='walking_pad':p(8,4,24,11,INK);q(12,6,17,8,T,None)
    elif n=='server_rack':
        p(3,1,28,62,D)
        for j,y in enumerate(range(5,57,8)):
            p(5,y,26,y+6,INK);l([(8,y+3),(15,y+3)],S);q(21,y+2,23,y+3,[G,T,L,D][(j+f)%4],None)
    elif n=='3d_printer':
        p(4,2,26,24,D);q(7,5,23,18,(0,0,0,0));l([(7,8),(24,8)],S);p(8+3*f,7,12+3*f,12,G);p(12,16,20,19,T)
    elif n=='printer_copier':
        p(2,10,60,29,S);p(8,4,44,13,D);p(11,2,40,7,C);p(46,8,56,13,T);q(9,17,39,21,INK);p(12,20,36,25,C)
    elif n=='paper_shredder':
        p(6,10,25,29,D);p(8,7,23,12,S);q(11,3,20,10,C);l([(13,17),(20,17)],T)
    elif n=='trash_recycle_bins':
        for x,c in ((2,B),(16,L)):p(x,10,x+12,28,c);p(x-1,8,x+13,12,D);l([(x+3,18),(x+8,18)],C)
    elif n=='cable_box':
        p(5,12,23,24,S);e(8,15,13,20,INK);l([(22,18),(28,18),(28,9),(24,7)])
    elif n in ('magazine_rack','snack_shelf'):
        p(3,3,28,29,W)
        for y in (6,17):
            for x in (6,12,18):p(x,y+x%3,x+5,y+8,[P,B,G][x//6%3])
            p(4,y+8,27,y+10,W)
    elif n=='umbrella_stand':
        for x,c in ((7,P),(15,B),(22,G)):l([(15,24),(x,4)],INK);e(x-2,3,x+2,6,c)
        p(9,17,23,29,S)
    elif n=='acoustic_guitar':
        e(6,15,21,29,W);e(10,12,21,22,W);l([(15,21),(24,4)],G);e(13,18,17,22,INK);p(22,1,26,6,W)
    elif n=='dartboard':
        for r,c in ((13,W),(11,P),(9,C),(7,L),(5,D),(2,P)):e(16-r,16-r,16+r,16+r,c)
    elif n=='office_safe':
        p(3,3,28,29,D);p(6,6,25,25,S);e(11,10,20,19,D);l([(15,14),(18,12)],C)
    elif n in ('speaker_podium','display_pedestal'):
        p(8,10,24,29,W if n=='speaker_podium' else S);p(4,6,27,12,W if n=='speaker_podium' else C)
        if n=='speaker_podium':l([(18,7),(18,3),(22,2)])
    elif n=='toaster_oven':
        p(3,8,28,23,S);p(6,11,20,20,D);l([(8,17),(13,12)],T);e(23,12,26,15,G)
    else:
        p(7,4,24,22,S);p(10,5,21,12,'#bc926c');q(13,13,19,18,INK);p(13,17,18,21,C)
        for x in (12,16,19):a.d.point((x,10),INK)

def small(a,n,f):
    p,e,l,q=a.panel,a.oval,a.line,a.box
    if n in ('tablet_stand','phone_dock','dual_screen_laptop','eink_tablet','oscilloscope_kit','polaroid_frame'):
        x=10 if n=='phone_dock' else 5
        p(x,4,31-x,19,C if n in ('eink_tablet','polaroid_frame') else D)
        p(x+2,6,29-x,15,C if n=='eink_tablet' else B)
        if n=='oscilloscope_kit':l([(8,12),(11,12),(13,8),(16,14),(18,10),(22,10)],T)
        elif n=='polaroid_frame':e(9,7,13,11,G);a.poly([(8,14),(15,9),(21,14)],L)
        else:l([(x+4,12),(x+7,9)],S)
        if n=='dual_screen_laptop':p(3,18,28,23,D);p(7,18,23,21,T)
        elif n in ('phone_dock','tablet_stand'):p(9,20,23,23,S)
    elif n=='mini_fan':
        p(12,16,19,22,D);p(8,21,23,24,B);e(6,2,25,20,S)
        for j in range(3):
            t=(j/3+f/12)*2*math.pi;x=16+int(5*math.cos(t));y=11+int(5*math.sin(t));e(x-2,y-2,x+2,y+2,T)
        e(14,9,17,12,D)
    elif n=='external_hdd':p(6,11,25,21,D);l([(9,15),(21,15)],S);a.d.point((21,18),T)
    elif n=='smart_speaker':
        e(9,6,23,21,D);e(9,5,23,12,T)
        for x in (13,16,19):a.d.point((x,16),S)
    elif n=='rubber_duck':e(5,12,23,21,G);e(15,6,23,15,G);q(22,11,26,13,W);a.d.point((20,9),INK)
    elif n=='ramen_bowl':
        e(4,10,27,22,P);e(4,9,27,16,G)
        for x in (9,14,19):a.d.arc((x,10,x+5,14),10,240,W)
        l([(18,13),(26,3)],W);l([(20,13),(29,4)],W)
    elif n in ('energy_drink','scented_candle','bamboo_jar'):
        p(10,9,21,22,P if n=='energy_drink' else C);e(10,7,21,12,S)
        if n=='energy_drink':a.poly([(15,12),(18,12),(15,16),(17,16),(12,20)],G)
        elif n=='scented_candle':e(14+f%2,3+f//2,18,9,G);a.d.point((16,7),C)
        else:
            for x in (12,16,20):l([(x,13),(x-2,2+x%3)],L);e(x-4,4,x,7,L)
    elif n=='stress_ball':e(7,8,24,23,T);e(11,11,14,13,C,None)
    elif n=='rubiks_cube':
        a.poly([(6,9),(16,5),(25,9),(16,13)],G);a.poly([(6,9),(16,13),(16,24),(6,19)],P);a.poly([(16,13),(25,9),(25,19),(16,24)],T)
        for j in (3,6):l([(6+j,10+j//2),(6+j,19+j//2)]);l([(16+j,13-j//2),(16+j,23-j//2)])
        l([(6,14),(16,18),(25,14)])
    elif n=='snow_globe':e(7,3,24,20,'#a8d5dc');a.poly([(11,16),(16,9),(20,16)],L);p(8,19,23,23,W)
    elif n=='mug_warmer':e(5,16,26,23,D);e(17,10,24,17,C);p(9,8,19,19,C);e(9,7,19,11,W)
    else:a.poly([(7,10),(23,10),(27,20),(4,20)],G);l([(9,15),(22,15)],W)

def decoration(a,n,w,f):
    p,e,l,q=a.panel,a.oval,a.line,a.box
    if n=='office_parrot':
        p(14,18,18,29,W);p(5,18,26,21,W);y=[0,1,3,2][f];e(10,6+y,21,19+y,L);e(14,3+y,23,12+y,P);a.poly([(22,7+y),(27,8+y),(23,11+y)],G);e(10,10+y,16,17+y,B);a.d.point((20,6+y),INK)
    elif n=='sleeping_shiba':
        e(2,15,29,28,P);e(7,12-f%2,25,23,W);e(6,12-f//2,15,20,C);a.poly([(7,14),(7,8),(12,12)],W);l([(8,16),(11,16)]);e(19,11+f%2,25,17+f%2,C)
    elif n=='hamster_wheel':
        p(7,22,25,25,W);e(5,2,26,23,B);e(8,5,23,20,C)
        for j in range(4):
            t=(j+f/4)*math.pi/2;l([(16,13),(16+int(7*math.cos(t)),13+int(7*math.sin(t)))],S)
        e(10,13+f%2,19,20,W);e(15,12,20,17,G);a.d.point((18,14),INK)
    elif n=='gecko_terrarium':
        p(2,4,29,23,'#b4d5ca');q(4,17,27,20,G,None);x=8+2*f;e(x,13,x+7,17,L);e(x+5,11,x+9,15,L);l([(x+1,16),(x-4,17),(x-6,15)],L)
    elif n=='holo_drone':
        y=[0,1,3,2][f];e(8,23,24,26,(50,60,80,80),None);e(2,7+y,14,12+y,T);e(19,7+y,30,12+y,T);e(9,9+y,23,18+y,D);e(13,13+y,18,16+y,T)
    elif n=='party_balloons':
        for x,y,c in ((4,6,P),(19,5,B),(11,2,G)):l([(x+4,y+9),(16,29)]);e(x,y,x+9,y+12,c)
    elif n=='birthday_cake':
        e(4,17,27,23,C);p(7,11,24,20,P);e(7,8,24,14,C)
        for x in (11,16,21):l([(x,10),(x,6)],B);a.d.point((x,5),G)
    elif n=='mini_holiday_tree':
        p(13,16,19,23,W)
        for y,s in ((8,10),(5,7),(2,4)):a.poly([(16,y-1),(16+s,y+10),(16-s,y+10)],L)
        for x,y in ((13,11),(19,15),(16,6)):a.d.point((x,y),G)
    elif n=='glowing_lantern':
        e(11,2,20,12,None);p(8,8,23,21,[G,'#ffcf82',C,'#efa657'][f]);p(7,6,24,9,D);p(8,21,23,24,D);l([(15,10),(15,20)],W)
    elif n=='fire_extinguisher':
        e(10,7,21,27,P);p(13,5,18,9,D);l([(14,6),(9,4),(7,14)]);p(11,14,20,19,C)
    else:
        dark=n.startswith(('neon','digital','exit'))
        p(2,4,w-3,26,INK if dark else W);q(4,6,w-5,24,('#315e51' if n=='exit_sign' else D) if dark else C,None)
        if n=='kanban_board':
            for j in range(3):
                x=7+17*j;l([(x,8),(x+12,8)],D)
                for y in range(10,21,5+j):p(x,y,x+8,y+3,[G,P,T][j])
        elif n=='office_directory':
            for j in range(3):a.label(7,5+j*6,['1  LOBBY','2  STUDIO','3  LAB'][j],INK)
        elif n=='diploma_frame':l([(8,10),(23,10)],W);l([(10,13),(21,13)],W);e(19,16,24,21,G)
        elif n=='wall_calendar':
            q(5,7,26,11,P,None)
            for x in range(8,26,4):
                for y in range(14,22,4):q(x,y,x+1,y+1,B,None)
        elif n=='world_map_pins':
            for x,y,r in ((8,9,10),(17,14,7),(31,9,13),(44,12,10),(48,18,6)):e(x,y,x+r,y+5,L,None);a.d.point((x+3,y+2),P)
        elif n=='neon_coffee':
            e(18,11,24,17,T);q(8,11,19,19,None,G);l([(7,21),(23,21)],T);l([(12,9),(14,7)],G)
        elif n=='neon_lightning':a.poly([(16,6),(23,6),(17,13),(22,13),(10,24),(14,16),(9,16)],G)
        elif n=='retro_game_poster':q(6,7,25,23,B);e(17,8,23,14,G);a.poly([(7,21),(14,12),(22,21)],T)
        else:a.label(5,9,'EXIT' if n=='exit_sign' else '12:48',C if n=='exit_sign' else P)

def character(a,g,n,row,col):
    p,e,l,q=a.panel,a.oval,a.line,a.box
    face=row if row<4 else [0,3,0,3][col]
    y=(int(col%2==1) if row<4 else 2*int(col>=2))
    if g=='facial_hair':
        if face==3:return
        x={0:16,1:11,2:20}[face];c='#634648'
        if n=='stubble':
            for dx in (-3,-1,1,3):a.d.point((x+dx,14+y+int(abs(dx)==1)),c)
        elif n=='mustache':l([(x-3,14+y),(x-1,13+y),(x,14+y),(x+1,13+y),(x+3,14+y)],c)
        elif n=='goatee':e(x-1,15+y,x+2,17+y,c)
        else:a.poly([(x-5,12+y),(x,15+y),(x+4,12+y),(x+3,16+y),(x,18+y),(x-4,16+y)],c)
    elif g=='hair':
        c=dict(pastel_pink=P,electric_cyan='#4adbe4',silver_white='#dbe1dc',crimson_red='#ba415b').get(n,'#58424a')
        if n=='shaved':a.d.arc((9,3+y,22,14+y),195,345,'#826b65',2);return
        e(8,2+y,23,(15 if face==3 else 9)+y,c)
        if n=='bob':p(7,6+y,10,15+y,c);p(21,6+y,24,15+y,c)
        elif n=='braids':
            for x in (7,21):
                for j in range(3):e(x+j%2,8+y+3*j,x+3+j%2,12+y+3*j,c)
        elif n=='afro':
            for x,j in ((5,5),(8,2),(12,0),(16,0),(20,2),(22,5)):e(x,j+y,x+6,j+6+y,c)
        elif n=='top_knot':e(13,y,19,6+y,c)
        elif n=='undercut':l([(8,9+y),(12,9+y)],S)
        elif n=='spiky':a.poly([(7,7+y),(8,1+y),(12,4+y),(15,y),(17,4+y),(22,1+y),(23,8+y)],c)
        else:l([(10,7+y),(13,6+y),(16,6+y)],C)
    elif g=='outfits':
        names=' '.join(CATALOG['characters/outfits'][1:]).split()
        c=[W,P,D,B,C,'#637969','#916c97','#984f5e','#c1a57f','#a8c5c8'][names.index(n)]
        bottom=27 if n in ('trench_coat','lab_coat','haori_kimono') else 25
        a.poly([(8,19+y),(12,16+y),(16,18+y),(20,16+y),(23,19+y),(23,22+y),(21,22+y),(21,bottom+y),(10,bottom+y),(10,22+y),(8,22+y)],c)
        if n=='flannel':
            for x in (12,16,20):l([(x,18+y),(x,24+y)],W)
            for j in (20,23):l([(10,j+y),(21,j+y)],W)
        elif n=='turtleneck':q(12,16+y,19,19+y,D)
        elif n=='cozy_pajamas':
            for x,j in ((12,19),(17,21),(13,24)):a.d.point((x,j+y),C)
        elif n=='haori_kimono':l([(12,17+y),(19,23+y)],C);q(11,23+y,20,24+y,G,None)
        elif n=='varsity_jacket':q(8,19+y,10,22+y,C);q(21,19+y,23,22+y,C)
        elif face!=3:l([(12,17+y),(16,20+y),(19,17+y)],C if c!=C else B);l([(16,20+y),(16,24+y)],D)
    elif n in ('round_glasses','sunglasses','vr_headset'):
        if face==3:return
        if n=='vr_headset':p(8,8+y,23,13+y,D);l([(11,10+y),(18,10+y)],T)
        else:
            for x in ([9,17] if face==0 else [9] if face==1 else [17]):e(x,9+y,x+5,14+y,None if n=='round_glasses' else D)
            l([(14,11+y),(17,11+y)])
    elif n=='lanyard_badge':
        if face!=3:l([(12,17+y),(16,23+y),(20,17+y)],T);p(14,22+y,18,25+y,C)
    elif n=='cozy_scarf':p(10,16+y,21,18+y,P);q(17,18+y,20,23+y,P)
    elif n=='wristwatch':q(21,21+y,24,23+y,D);a.d.point((22,22+y),G)
    elif n=='cat_ear_headphones':
        for x in (7,20):a.poly([(x,7+y),(x,1+y),(x+5,6+y)],P);p(x,9+y,x+3,15+y,D)
        a.d.arc((8,2+y,23,15+y),180,360,INK,2)
    elif n=='gold_crown':a.poly([(8,4+y),(12,7+y),(16,1+y),(20,7+y),(24,4+y),(22,10+y),(10,10+y)],G)
    elif n=='backpack':
        if face==3:p(10,16+y,21,25+y,W);p(12,20+y,19,24+y,G)
        else:
            for x in (11,20):l([(x,17+y),(x,23+y)],W)
    else:q(8,6+y,23,9+y,P);a.poly([(21,8+y),(26,9+y),(24,12+y)],P)

def interface(a,g,n,w,h,f):
    p,e,l,q=a.panel,a.oval,a.line,a.box
    if w>=48:
        theme=n.replace('dialogue_box_','').replace('trainer_card_','')
        base,trim=dict(dark_minimal=('#181A20','#edeae3'),cozy_wood=('#f2dfb7',W),blueprint=('#0E2A47','#eff7f5'),cyberpunk_neon=('#191d2d',T),exec_gold=('#222a41',G),botanical=('#f5eacb',L),retro_dmg=('#9cae60','#384930'),dark_mode=('#353e4d',S),cyberpunk=('#282139',T),holo_prism=('#e4dbe5','#a4bedd'),toast_9slice=('#37485a',T),call_dock_9slice=('#292e41',B))[theme]
        q(1,1,w-2,h-2,trim,INK if theme!='retro_dmg' else '#283826');q(3,3,w-4,h-4,base,base);q(5,5,w-6,h-6,base,trim)
        if theme=='blueprint':
            for x in range(8,41,8):l([(x,7),(x,40)],'#23415a');l([(7,x),(40,x)],'#23415a')
        if theme=='cozy_wood':
            for x in (6,19,32):l([(x,2),(x+7,2)],'#d8aa7a')
        for x,s in ((5,1),(w-6,-1)):
            for y,t in ((5,1),(h-6,-1)):
                if theme=='botanical':e(min(x,x+5*s),min(y,y+3*t),max(x,x+5*s),max(y,y+3*t),L)
                elif theme in ('exec_gold','cyberpunk_neon','retro_dmg'):l([(x+6*s,y),(x,y),(x,y+6*t)],P if theme=='cyberpunk_neon' else trim)
        if w==256:
            if theme=='holo_prism':
                for x in range(4,252):l([(x,2),(x,4)],['#b3cfe8','#d9bce1','#c0e5d8','#ecd9be'][(x//8)%4])
            p(8,8,247,29,trim);a.label(15,12,'EMPLOYEE CARD',INK)
            for bounds in ((11,36,83,120),(91,36,245,120),(11,127,245,148)):q(*bounds,base,trim)
            for x in range(21,220,31):e(x,131,x+13,144,None,trim)
    elif n.startswith('status_'):e(0,0,7,7,dict(online=L,busy=P,away=G,incall=B)[n[7:]]);a.d.point((2,2),C)
    elif n.startswith('keycap'):p(1,1,14,14,D);a.label(5,2,n[-1].upper())
    elif n=='dialogue_arrow':a.poly([(2,4+f*2),(13,4+f*2),(8,11+f*2)],P)
    elif n=='menu_cursor':a.poly([(3+f*2,1),(12+f*2,8),(3+f*2,14)],B)
    elif n=='heart':
        a.poly([(1,5),(3,2),(6,2),(8,5),(10,2),(13,2),(15,5),(14,8),(8,14),(2,8)],P if g=='emotes' else '#cf698a');a.d.point((4,4),C)
    elif n in ('exec_crown','mini_crown'):a.poly([(1,4),(5,7),(8,2),(11,7),(14,4),(13,13),(3,13)],G);a.d.point((8,10),T)
    elif n=='lightbulb':e(3,1,12,10,G);p(6,10,10,14,S)
    elif n=='checkmark':a.poly([(1,8),(4,5),(7,8),(12,2),(15,4),(8,14)],L)
    elif n in ('thumbs_up','high_five'):
        a.poly([(2,8),(6,7),(8,2),(10,3),(9,7),(14,7),(12,14),(4,14)],G)
        if n=='high_five':
            for x in (3,5,7,9):l([(x,9),(x,2+x%3)],G)
    elif n=='sweat_drop':a.poly([(9,1),(13,9),(12,13),(8,15),(4,12),(4,9)],B);l([(6,10),(8,7)],C)
    elif n=='music_note':e(2,10,8,14,D);q(7,2,8,12,D);a.poly([(7,2),(13,4),(13,7),(8,5)],B)
    elif n=='coding':a.label(0,2,'</>',B)
    elif n=='phone_call':a.poly([(3,1),(7,2),(6,6),(4,6),(9,11),(11,9),(15,11),(13,14),(9,14),(2,7)],L)
    elif n=='donut':e(1,2,14,14,W);e(2,2,13,11,P);e(6,6,9,9,(0,0,0,0));a.d.point((4,5),C)
    elif n=='rocket':a.poly([(2,13),(4,7),(12,1),(14,2),(12,10),(6,13)],C);e(8,4,11,7,B);l([(4,11),(1,15)],P)
    elif n=='admin_shield':a.poly([(2,2),(8,1),(14,2),(13,9),(8,15),(3,10)],B);l([(5,7),(7,9),(11,5)],C)
    elif n=='lead_star':a.poly([(8,1),(10,5),(15,6),(11,10),(12,15),(8,12),(3,14),(4,9),(0,6),(6,5)],G)
    else:a.poly([(2,11),(5,5),(7,7),(10,1),(14,10),(11,14),(5,14)],P);e(6,8,10,13,G)

SURFACE={'3d_printer','toaster_oven','boba_dispenser','hamster_wheel','gecko_terrarium','birthday_cake','mini_holiday_tree','glowing_lantern'}
MOUNTED={'string_lights','wall_sconce','dartboard'}
WALKABLE={'cable_box','sleeping_shiba','holo_drone','party_balloons'}
INTERACTIONS=dict(printer_copier='printer',chess_table='chess',walking_pad='walk_pad',foosball_table='foosball',speaker_podium='podium')

def expand(manifest,root,canvas):
    new=[]
    ids={entry['id'] for group,entries in manifest.items() if group!='meta' for entry in entries}
    for folder,(prefix,free,paid) in CATALOG.items():
        cat,g=folder.split('/')
        (root/folder).mkdir(parents=True,exist_ok=True)
        for tier,items in [('free',free),('paid',paid)]:
            for token in items.split():
                spec,_,rate=token.partition('~')
                n,_,dims=spec.partition('@')
                tw,th=map(int,(dims or '1x1').split('x'))
                key=prefix+n
                if key in ids:raise ValueError('Duplicate ID '+key)
                ids.add(key)
                w,h=32*tw,32*th
                frames=4 if rate else 1
                if cat=='ui':
                    w=h=16
                    if n.startswith('trainer_card'):w,h=256,160
                    elif g=='frames' or '9slice' in n:w=h=48
                    elif n.startswith('status_'):w=h=8
                    if rate:frames=2
                if cat=='characters':
                    sheet=Image.new('RGBA',(128,160))
                    for row in range(5):
                        for col in range(4):
                            a=canvas(32,32);character(a,g,n,row,col);sheet.paste(a.im,(col*32,row*32))
                    frames=4;rate='6'
                else:
                    sheet=Image.new('RGBA',(w*frames,h))
                    for f in range(frames):
                        a=canvas(w,h)
                        if cat=='tiles':tile(a,n,f)
                        elif cat=='desk_gear':small(a,n,f)
                        elif cat=='decor':decoration(a,n,w,f)
                        elif cat=='ui':interface(a,g,n,w,h,f)
                        else:props(a,n,w,h,f)
                        sheet.paste(a.im,(f*w,0))
                path=f'{folder}/{key}.png'
                sheet.save(root/path)
                mounted=n in MOUNTED or g=='wall_art'
                surface=n in SURFACE or cat=='desk_gear'
                layer=('surface' if surface else 'wall' if mounted or g=='walls' else 'floor' if g=='floors' else 'rug' if n in ('walking_pad','yoga_mat') else 'character' if cat=='characters' else 'overhead' if g in ('emotes','kudos') else 'ui' if cat=='ui' else 'furniture')
                interaction=INTERACTIONS.get(n)
                entry=dict(id=key,name=n.replace('_',' ').title(),category=cat,subcategory=g,path=path,pixelWidth=sheet.width,pixelHeight=sheet.height,layer=layer,solid=g=='walls' or (layer=='furniture' and n not in WALKABLE),surfaceItem=surface,supportsSurface=n in ('bar_counter','display_pedestal'),wallMounted=mounted,interactive=bool(interaction),interactionType=interaction,tier=tier,animated=bool(rate),frames=frames,fps=int(rate or 0))
                if cat not in ('ui','characters'):entry.update(widthTiles=tw,heightTiles=th)
                manifest[cat].append(entry);new.append(entry)
    return new
