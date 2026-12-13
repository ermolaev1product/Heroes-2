// Camera maths are independent of the army, fog, route and save state.
export const limitCamera=(x,y,w,h,W,H)=>({
 x:Math.max(0,Math.min(Math.max(0,W-w),x)),
 y:Math.max(0,Math.min(Math.max(0,H-h),y))
});
export function dragCamera(from,dx,dy,width,height,w,h,W,H){
 return limitCamera(from.x-dx*w/Math.max(1,width),from.y-dy*h/Math.max(1,height),w,h,W,H);
}
export const isMapDrag=(dx,dy,pointerType)=>Math.hypot(dx,dy)>=(pointerType==='mouse'?5:8);
