// Only this server-side function can invoke the registration RPC.
const url = Deno.env.get("SUPABASE_URL")!;
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const expected = new Set(["invalid","denied","badInvite","conflict","locked","expiredClock","rosterError","closedEvent","duplicate","alreadyExists","matchError","ageError"]);
Deno.serve(async request => {
  if (request.method!=="POST") return new Response(null,{status:405});
  try {
    const body=await request.text();
    if(body.length>12000) return Response.json({error:"invalid"});
    const {op,p,session_id}=JSON.parse(body);
    if(typeof op!=="string"||typeof session_id!=="string"||!p||typeof p!=="object"||Array.isArray(p)) return Response.json({error:"invalid"});
    // Group authentication attempts by account, independent of proxy IP.
    const client_id = op==="login"?String(p.login).trim().toLowerCase():op==="activate"?String(p.token):String(p.event);
    const result=await fetch(url+"/rest/v1/rpc/court3_action",{
      method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},
      body:JSON.stringify({op,p,session_id,client_id})
    });
    const data=await result.json();
    if(!result.ok){
      if(expected.has(data.message)) return Response.json({error:data.message});
      if(data.code?.startsWith("22")||data.code?.startsWith("23")) return Response.json({error:"invalid"});
      console.error("Registration RPC failed",data.code);
      return Response.json({error:"network"});
    }
    return Response.json(data,{headers:{"Cache-Control":"no-store"}});
  } catch {return Response.json({error:"network"});}
});
