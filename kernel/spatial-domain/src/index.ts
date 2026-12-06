/** B018: native-pixel, half-open spatial regions and canonical tile coverage.
 * Grid origin is (0,0), independent of document origin or requested ROI. */
import {rect} from '@graphics/operator-contracts';
import type {Rect} from '@graphics/operator-contracts';
export const TILE_LIMITS=Object.freeze({minSize:16,maxSize:1024,maxTiles:256});
export const DEFAULT_TILE_SIZE=256;
export class SpatialError extends Error {
  readonly code:'INVALID_GRID'|'OUT_OF_DOMAIN'|'TILE_LIMIT';
  constructor(code:SpatialError['code'],message:string){super(message);this.name='SpatialError';this.code=code;}
}
export type Tile=Readonly<{column:number;row:number;region:Rect;coverage:Rect}>;
export type TileCoverage=Readonly<{version:1;bounds:Rect;roi:Rect;tileSize:number;tiles:readonly Tile[];
  statistics:Readonly<{tiles:number;requestedPixels:string;tilePixels:string;extraPixels:string}>}>;
const right=(r:Rect)=>r.x+r.width;
const bottom=(r:Rect)=>r.y+r.height;
const area=(r:Rect)=>BigInt(r.width)*BigInt(r.height);
/** Positive-area intersection. Touching edges are not overlapping pixels. */
export function intersectRegions(a:Rect,b:Rect):Rect|null {
  const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y),w=Math.min(right(a),right(b))-x,h=Math.min(bottom(a),bottom(b))-y;
  return w>0&&h>0?rect({x,y,width:w,height:h}):null;
}
export function containsRegion(a:Rect,b:Rect):boolean {
  return a.x<=b.x&&a.y<=b.y&&right(a)>=right(b)&&bottom(a)>=bottom(b);
}
function sizeOf(raw:number):number {
  if(!Number.isInteger(raw)||raw<TILE_LIMITS.minSize||raw>TILE_LIMITS.maxSize||(raw&(raw-1))!==0)
    throw new SpatialError('INVALID_GRID','tile size must be a power of two from 16 to 1024');
  return raw;
}
/** Full canonical tiles clipped to document bounds, plus exact requested crop.
 * Reject out-of-domain requests rather than silently losing requested pixels.
 * B015 signed 32-bit pixel origins constrain this version of the tile domain. */
export function coverTiles(rawBounds:unknown,rawROI:unknown,rawSize=DEFAULT_TILE_SIZE):TileCoverage {
  const bounds=rect(rawBounds),roi=rect(rawROI),tileSize=sizeOf(rawSize);
  if(right(bounds)-1>2147483647||bottom(bounds)-1>2147483647)
    throw new SpatialError('INVALID_GRID','document exceeds signed 32-bit pixel coordinate domain');
  if(!containsRegion(bounds,roi))throw new SpatialError('OUT_OF_DOMAIN','ROI must be inside document bounds');
  const left=Math.floor(roi.x/tileSize),top=Math.floor(roi.y/tileSize);
  const lastColumn=Math.floor((right(roi)-1)/tileSize),lastRow=Math.floor((bottom(roi)-1)/tileSize);
  const count=BigInt(lastColumn-left+1)*BigInt(lastRow-top+1);
  if(count>BigInt(TILE_LIMITS.maxTiles))throw new SpatialError('TILE_LIMIT','tile budget exceeded');
  const tiles:Tile[]=[];let tilePixels=0n;
  for(let row=top;row<=lastRow;row++)for(let column=left;column<=lastColumn;column++){
    const x=column*tileSize,y=row*tileSize;
    // Grid cell may extend outside signed i32 at its exclusive edge; clipped region is valid.
    const region=intersectRegions(bounds,{x,y,width:tileSize,height:tileSize})!;
    const coverage=intersectRegions(region,roi)!;
    tiles.push(Object.freeze({column,row,region,coverage}));tilePixels+=area(region);
  }
  const requestedPixels=area(roi);
  return Object.freeze({version:1,bounds,roi,tileSize,tiles:Object.freeze(tiles),statistics:Object.freeze({tiles:tiles.length,requestedPixels:String(requestedPixels),tilePixels:String(tilePixels),extraPixels:String(tilePixels-requestedPixels)})});
}
