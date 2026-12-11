let offset=0
export const clockNow=()=>Date.now()+offset
export async function synchronizeClock(){
  try {
    const before=Date.now()
    const response=await fetch('./',{method:'HEAD',cache:'no-store',signal:AbortSignal.timeout(2500)})
    const date=Date.parse(response.headers.get('Date')||'')
    if(response.ok&&Number.isFinite(date))offset=date+500-(before+Date.now())/2
  } catch { /* Local preview and offline saves continue on the device clock. */ }
}
