import {starter,type Layout,type Zone} from "./game";

// Each row is a wing of rooms facing the central corridor.
// O = private office, M = meeting room, D = desk plot, L = shared lounge.
export const templates = [
 ["Startup Loft","",""],
 ["Design Studio","ODM","DLD"],
 ["Twin Suites","OMO","DLD"],
 ["Workshop","DMD","ODL"],
 ["Meeting House","MOM","LDL"],
 ["Library Wing","OLDO","DDMD"],
 ["Agency Floor","OMMO","DDLD"],
 ["Garden Studio","LDMD","ODLO"],
 ["Team Commons","DODD","LMLD"],
 ["Executive Wing","OOOO","DMMD"],
 ["Clubhouse","MLD","LOD"],
 ["Campus Hall","OMDOM","DLDLD"],
] as const;
export function officeLayout(index:number):Layout {
 const [,north,south]=templates[index];
 if(!north)return starter();
 const width=north.length*7+1,height=18;
 const map:Layout={grid_width:width,grid_height:height,items:[],zones:[]};
 const put=(asset_id:string,x:number,y:number,state?:string)=>map.items.push({asset_id,x,y,state});
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const wing=y<7?north:y>10?south:"";
  const room=wing[Math.floor((x-1)/7)];
  put(room==="M"?"floor_carpet_blue":room==="O"?"floor_carpet_green":room==="D"?"floor_walnut_wood":"floor_oak_wood",x,y);
  if(x===0||x===width-1||y===0||y===height-1)put("wall_drywall_beige",x,y);
 }
 let hostDesk=false;
 for(const [side,wing] of [north,south].entries())for(let j=0;j<wing.length;j++){
  const kind=wing[j],x=1+7*j,y=side?11:1,edge=side?11:6;
  const type:Zone["type"]=kind==="M"?"conference_room":kind==="O"?"private_office":kind==="D"?"desk_plot":"common_area";
  const label={conference_room:"Meeting room",private_office:"Office",desk_plot:"Desk plot",common_area:"Lounge"}[type];
  const zone:Zone={id:side+"-"+j,type,name:label+" "+(side*wing.length+j+1),bounds:{x,y,w:6,h:6}};
  map.zones.push(zone);
  if(kind==="O"||kind==="M"){
   for(let dx=0;dx<6;dx++)put(dx===3?"door_wood":"wall_glass_clear",x+dx,edge,dx===3?"closed":undefined);
  }
  if(j<wing.length-1)for(let dy=0;dy<6;dy++)put("wall_wood_panel",x+6,y+dy);
  const row=y+2;
  if(kind==="D"||kind==="O"){
   put("desk_wood_standard",x+1,row);put("gear_monitor_single",x+1,row);put("chair_swivel_basic",x+1,row+1);
   if(kind==="D"&&!hostDesk){zone.assigned_user_id="local";hostDesk=true}
  }else if(kind==="M"){
   put("table_huddle_small",x+2,row);put("chair_guest_wood",x+2,row+2);put("prop_whiteboard",x+1,side?16:1);
  }else{put("rug_rect_cream",x+1,row);put("sofa_fabric_2seat",x+1,row);put("prop_coffee_machine",x+4,row)}
  put("plant_fern",x+5,row);
 }
 put("prop_reception_desk",2,9);
 return map;
}
