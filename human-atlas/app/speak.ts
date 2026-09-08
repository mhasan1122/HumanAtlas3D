/** Speak an anatomical name when a structure is selected. */
export function speakName(name:string){
 if(typeof window==='undefined'||!window.speechSynthesis||!name.trim())return;
 const text=name.trim().replace(/\s+/g,' ');
 window.speechSynthesis.cancel();
 const utter=new SpeechSynthesisUtterance(text);
 utter.lang='en-US';
 utter.rate=.95;
 utter.pitch=1;
 window.speechSynthesis.speak(utter);
}
