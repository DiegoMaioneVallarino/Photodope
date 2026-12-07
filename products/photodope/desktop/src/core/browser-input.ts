import type {RawPointer} from '@graphics/physical-input';
/** Browser reports are not proof of hardware capabilities. No native driver access. */
export function browserPointer(event:Pick<PointerEvent,'pointerId'|'pointerType'|'timeStamp'|'clientX'|'clientY'|'buttons'|'pressure'|'tiltX'|'tiltY'|'twist'|'tangentialPressure'|'width'|'height'>):RawPointer {
  return {pointerId:event.pointerId,pointerType:event.pointerType,timeStamp:event.timeStamp,clientX:event.clientX,clientY:event.clientY,buttons:event.buttons,pressure:event.pressure,tiltX:event.tiltX,tiltY:event.tiltY,twist:event.twist,tangentialPressure:event.tangentialPressure,width:event.width,height:event.height};
}
