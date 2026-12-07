import {useEffect,useRef,useState} from 'react';
import {GlassButton} from '@graphics/flowfeel';
import {decodeCanvasBytes,encodeCanvasDocument,newCanvasDocument,replaceCanvasDocument,DOCUMENT_LIMITS} from '../core/canvas-document';
import type {CanvasDocument} from '../core/canvas-document';
import type {State} from '../core/preview-state';
type Candidate={file:CanvasDocument;label:string;revision:number};
function HoldOpen({onCommit,disabled}:{onCommit:()=>void;disabled:boolean}){
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null),[holding,setHolding]=useState(false),latest=useRef(onCommit);latest.current=onCommit;
 const stop=()=>{if(timer.current!==null)clearTimeout(timer.current);timer.current=null;setHolding(false);};
 const start=()=>{if(disabled||timer.current!==null)return;setHolding(true);timer.current=setTimeout(()=>{timer.current=null;setHolding(false);latest.current();},650);};
 useEffect(()=>()=>{if(timer.current!==null)clearTimeout(timer.current);},[]);
 useEffect(()=>{if(disabled)stop();},[disabled]);
 return <GlassButton className={`full layer-delete ${holding?'holding':''}`} disabled={disabled} aria-label="Hold to replace document" onPointerDown={e=>{if(e.button===0){e.currentTarget.setPointerCapture(e.pointerId);start();}}} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onBlur={stop} onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)start();}}} onKeyUp={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();stop();}}}>Hold to replace · 650 ms</GlassButton>;
}
export function ProjectDocument({s,onReplace}:{s:State;onReplace:(file:CanvasDocument,revision:number)=>void}){
 const input=useRef<HTMLInputElement>(null),generation=useRef(0),[candidate,setCandidate]=useState<Candidate|null>(null),[status,setStatus]=useState(''),[reading,setReading]=useState(false);
 useEffect(()=>()=>{generation.current++;},[]);
 const fail=(error:unknown)=>setStatus(error instanceof Error?error.message:String(error));
 function save(){try{const text=encodeCanvasDocument(s),url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='Photodope.canvas.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);setStatus('Snapshot download requested. Keep the file to reopen later.');}catch(e){fail(e);}}
 async function read(file:File){const ticket=++generation.current,revision=s.revision;setCandidate(null);setReading(true);setStatus('Reading document…');try{if(file.size>DOCUMENT_LIMITS.bytes)throw new RangeError('Document exceeds byte limit');const parsed=decodeCanvasBytes(new Uint8Array(await file.arrayBuffer()));if(ticket!==generation.current)return;replaceCanvasDocument(s,parsed,revision);setCandidate({file:parsed,label:file.name,revision});setStatus('Validated. Current document has not changed.');}catch(e){if(ticket===generation.current)fail(e);}finally{if(ticket===generation.current)setReading(false);}}
 function stageNew(){generation.current++;setReading(false);setCandidate({file:newCanvasDocument(),label:'New transparent canvas',revision:s.revision});setStatus('New canvas ready. Current document has not changed.');}
 function apply(){if(!candidate)return;try{replaceCanvasDocument(s,candidate.file,candidate.revision);onReplace(candidate.file,candidate.revision);}catch(e){fail(e);}}
 return <><p>{s.doc.layers.length} layers · 320 × 192 · Editable snapshot v1</p><div className="command-list"><GlassButton className="full" onClick={save}>Save document · JSON</GlassButton><GlassButton className="full" disabled={reading} onClick={()=>input.current?.click()}>Open document</GlassButton><input ref={input} type="file" accept=".json,application/json" aria-label="Choose canvas document" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void read(f);}}/><GlassButton className="full" onClick={stageNew}>New transparent canvas</GlassButton></div>{status&&<p role="status">{status}</p>}{candidate&&<div className="inset"><strong>{candidate.label}</strong><p>{candidate.file.document.layers.length} layers · Replaces current document and session history. Export first to keep current edits.</p>{candidate.revision!==s.revision&&<p>Current document changed. Choose the file again.</p>}<HoldOpen disabled={candidate.revision!==s.revision} onCommit={apply}/><GlassButton className="full" onClick={()=>{setCandidate(null);setStatus('Replacement cancelled.');}}>Cancel replacement</GlassButton></div>}<small>Local file only. No autosave, external assets or saved undo history.</small></>;
}
