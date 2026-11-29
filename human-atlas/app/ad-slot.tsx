import {useEffect,useRef} from 'react';
declare global {interface Window {adsbygoogle?:unknown[]}}
const CLIENT='ca-pub-3317944064884349';
/** Google AdSense unit. The loader script lives in web/index.html.
 * Requests the ad only once the slot has a width (panels can start hidden on mobile),
 * and only once per element (React StrictMode mounts effects twice). */
export function AdSlot({slot,className}:{slot:string;className?:string}){
 const ref=useRef<HTMLModElement>(null);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  const request=()=>{if(el.offsetWidth===0||el.dataset.adsbygoogleStatus)return false;try{(window.adsbygoogle=window.adsbygoogle||[]).push({});}catch{}return true;};
  if(request())return;
  const observer=new ResizeObserver(()=>{if(request())observer.disconnect();});observer.observe(el);return()=>observer.disconnect();
 },[]);
 return <div className={className}><ins ref={ref} className="adsbygoogle" style={{display:'block'}} data-ad-client={CLIENT} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true"/></div>;
}
