import {useMemo,useRef,useState} from 'react';
import {GlassButton} from '@graphics/flowfeel';
import type {InputTrace} from '@graphics/physical-input';
import type {PressureProfile} from '@graphics/physical-input/pressure';
import {createTelemetry,decodeTelemetry,encodeTelemetry,replayTelemetry,TELEMETRY_LIMITS} from '@graphics/physical-input/telemetry';
import type {TelemetryRecord} from '@graphics/physical-input/telemetry';

/** Diagnostic only: the imported trace never enters the live input pipeline or document. */
export function PenTelemetry({trace,profile}:{trace:InputTrace|null;profile:PressureProfile}){
  const [imported,setImported]=useState<TelemetryRecord|null>(null),[selected,setSelected]=useState<number|null>(null),[error,setError]=useState('');
  const file=useRef<HTMLInputElement>(null),generation=useRef(0);
  const record=useMemo(()=>imported??(trace?createTelemetry(trace,profile):null),[trace,profile.low,profile.high,profile.gamma,imported]);
  const rows=useMemo(()=>record?replayTelemetry(record):[],[record]);
  const active=record?.trace.state==='active',index=active||selected===null?rows.length-1:Math.min(selected,rows.length-1),row=rows[index];
  const duration=rows.at(-1)?.sample.elapsedMs??0;
  const series=[{label:'Pressure · raw / response',color:'#80bfff',max:1,values:rows.map(r=>r.pressure.raw),secondary:rows.map(r=>r.pressure.response)},
    {label:'Speed · CSS px/s',color:'#8ac6c0',max:Math.max(1,...rows.map(r=>r.motion.speed??0)),values:rows.map(r=>r.motion.speed)},
    {label:'Inclination · degrees',color:'#b5a3ee',max:90,values:rows.map(r=>r.orientation.inclination)},
    {label:'Offset · CSS px',color:'#c3cedc',max:Math.max(1,...rows.map(r=>r.stabilized?.offset??0)),values:rows.map(r=>r.stabilized?.offset??null)}];
  const x=(i:number)=>8+284*(duration>0?rows[i]!.sample.elapsedMs/duration:0);
  const path=(values:(number|null)[],max:number,y:number)=>{let pen=false;return values.map((v,i)=>{if(v===null){pen=false;return '';}const cmd=pen?'L':'M';pen=true;return `${cmd}${x(i)} ${y+25-22*v/max}`;}).join(' ');};
  const download=()=>{if(!record||active)return;try{const text=encodeTelemetry(record),url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='photodope-input-telemetry-v1.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setError('');}catch(e){setError(String(e));}};
  const open=async(f:File)=>{const ticket=++generation.current;try{if(f.size>TELEMETRY_LIMITS.bytes)throw new RangeError('Telemetry byte limit');const r=decodeTelemetry(await f.text());if(ticket!==generation.current)return;setImported(r);setSelected(null);setError('');}catch(e){if(ticket===generation.current)setError(String(e));}};
  const fmt=(v:number|null|undefined)=>v==null?'—':v.toFixed(2);
  return <div aria-label="Pen telemetry" data-telemetry-source={imported?'imported':'live'} data-telemetry-count={rows.length} data-telemetry-index={index} style={{display:'grid',gap:5}}>
    <small>{imported?'IMPORTED · isolated replay':active?'LIVE · latest sample':'RECORDED · inspect by sample'} · {rows.length} samples · {duration.toFixed(1)} ms</small>
    {<><svg viewBox="0 0 300 176" role="img" aria-label="Synchronized input telemetry" style={{width:'100%',height:176}}>
      {series.map((s,i)=>{const y=12+i*43;return <g key={s.label}><text x="8" y={y-3} fontSize="8" fill={s.color}>{s.label}</text><text x="292" y={y-3} textAnchor="end" fontSize="8" fill={s.color}>{s.max.toFixed(s.max<10?1:0)}</text><rect x="8" y={y} width="284" height="28" rx="3" fill="#17212d"/>{[0,1,2,3,4].map(j=><path key={j} d={`M${8+j*71} ${y}V${y+28}`} stroke="#8294a9" opacity=".18"/>)}<path d={path(s.values,s.max,y)} fill="none" stroke={s.color} strokeWidth="1.4"/>{s.secondary&&<path d={path(s.secondary,s.max,y)} fill="none" stroke="#dceeff" strokeDasharray="3 2" strokeWidth="1.2"/>}{row&&s.values[index]!=null&&<circle cx={x(index)} cy={y+25-22*s.values[index]!/s.max} r="2" fill={s.color}/>}</g>;})}
      {row&&<path d={`M${x(index)} 12V169`} stroke="#dceeff" strokeDasharray="3 3" opacity=".6"/>}
    </svg><small data-telemetry-selected-time={row?.sample.elapsedMs??''}>{row?`#${index+1} · ${row.sample.elapsedMs.toFixed(1)} ms · pressure ${fmt(row.pressure.raw)} → ${fmt(row.pressure.response)} · speed ${fmt(row.motion.speed)} · tilt ${fmt(row.orientation.inclination)}° · offset ${fmt(row.stabilized?.offset)} px`:'Draw a gesture or open a trace to inspect.'}</small>
    <input aria-label="Inspect recorded sample" type="range" min={0} max={Math.max(1,rows.length-1)} value={Math.max(0,index)} disabled={active||rows.length<2} onChange={e=>setSelected(Number(e.target.value))}/></>}
    <div style={{display:'flex',gap:5,flexWrap:'wrap'}}><GlassButton disabled={!row||active} onClick={download}>Export trace</GlassButton><GlassButton disabled={active} onClick={()=>file.current?.click()}>Open trace</GlassButton>{imported&&<GlassButton onClick={()=>{generation.current++;setImported(null);setSelected(null);setError('');}}>Live trace</GlassButton>}{!imported&&row&&!active&&selected!==null&&<GlassButton onClick={()=>setSelected(null)}>Latest</GlassButton>}</div>
    <input ref={file} type="file" accept=".json,application/json" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void open(f);}}/>
    <small>{error||'Raw browser reports + analysis settings. Local JSON only; no hardware identity or measured latency.'}</small>
  </div>;
}
