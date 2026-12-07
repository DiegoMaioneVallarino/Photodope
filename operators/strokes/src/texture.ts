/** B059: bounded, versioned tip-local procedural masks. No external resources or code. */
export const TEXTURE_KINDS=Object.freeze(['grain','chalk','pores','bristles'] as const);
export type TextureKind=typeof TEXTURE_KINDS[number];
export type TipTexture=Readonly<{version:1;kind:TextureKind;frequency:number;amount:number;seed:number}>;
export function validateTipTexture(raw:unknown):TipTexture{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==5||!['version','kind','frequency','amount','seed'].every(k=>Object.hasOwn(raw,k)))throw new RangeError('Invalid tip texture fields');
 const p=raw as TipTexture;
 if(p.version!==1||!TEXTURE_KINDS.includes(p.kind)||!Number.isInteger(p.frequency)||p.frequency<2||p.frequency>128||!Number.isFinite(p.amount)||p.amount<0||p.amount>1||!Number.isInteger(p.seed)||p.seed<0||p.seed>0xffffffff)throw new RangeError('Invalid tip texture profile');
 return Object.freeze({version:1,kind:p.kind,frequency:p.frequency,amount:p.amount,seed:p.seed});
}
function hash(x:number,y:number,seed:number){let h=(seed^Math.imul(x,0x9e3779b1)^Math.imul(y,0x85ebca77))>>>0;h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);return ((h^(h>>>16))>>>0)/4294967296;}
/** Coordinates in [-1,1] across the unrotated tip. Validate once, then sample locally. */
export function createTipMask(raw:unknown):(u:number,v:number)=>number{
 const p=validateTipTexture(raw);
 return (u,v)=>{
  if(!Number.isFinite(u)||!Number.isFinite(v)||Math.abs(u)>1||Math.abs(v)>1)throw new RangeError('Invalid tip mask coordinates');
  if(p.amount===0)return 1;
  const x=(u+1)*.5*p.frequency,y=(v+1)*.5*p.frequency,ix=Math.floor(x),iy=Math.floor(y),n=hash(ix,iy,p.seed);
  let mask:number;
  switch(p.kind){
   case 'grain':mask=n*n;break;
   case 'chalk':mask=n<.28?.05:.45+.55*n;break;
   case 'pores':{
    const radius=.12+.32*n,d=Math.hypot(x-ix-.5,y-iy-.5);
    mask=Math.max(0,Math.min(1,(d-radius+.07)/.14));break;
   }
   case 'bristles':{
    const strand=hash(ix,0,p.seed),width=.12+.3*strand;
    const edge=Math.max(0,Math.min(1,(width-Math.abs(x-ix-.5))/.09));
    mask=edge*(.45+.55*strand)*(.7+.3*n);break;
   }
  }
  return 1-p.amount*(1-mask);
 };
}
