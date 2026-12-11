import {useMemo} from "react";
import {officeLayout,templates} from "../lib/officeLayouts";
export function LayoutPicker({value,change}:{value:number;change:(i:number)=>void}){
 const layout=useMemo(()=>officeLayout(value),[value]);
 return <div><label>Office layout<select value={value} onChange={e=>change(Number(e.target.value))}>{templates.map(([name],i)=><option key={name} value={i}>{name}</option>)}</select></label>
 <svg role="img" aria-label={templates[value][0]+" floor plan"} viewBox={`0 0 ${layout.grid_width} ${layout.grid_height}`} style={{width:"100%",height:120,background:"#253933"}} shapeRendering="crispEdges">
 {layout.items.map((item,i)=><rect key={i} x={item.x} y={item.y} width={item.asset_id.startsWith("desk_")?2:1} height="1" fill={item.asset_id.includes("carpet_blue")?"#759da8":item.asset_id.includes("carpet_green")?"#93ac84":item.asset_id.startsWith("floor_")?"#c8a97d":item.asset_id.startsWith("wall_")?"#52635e":item.asset_id.startsWith("door_")?"#ffe49c":"#826654"}/>)}</svg>
 <small>{layout.zones.filter(z=>z.type==="private_office").length} private offices · {layout.zones.filter(z=>z.type==="conference_room").length} meeting rooms · {layout.zones.filter(z=>z.type==="desk_plot").length} desk plots</small></div>
}
