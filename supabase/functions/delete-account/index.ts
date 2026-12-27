import {createClient} from "npm:@supabase/supabase-js@2.121.0";
const headers = {"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
Deno.serve(async req=>{
 const reply=(status:number)=>new Response(JSON.stringify({ok:status===200}),{status,headers});
 if(req.method==="OPTIONS")return reply(200);
 if(req.method!=="POST")return reply(405);
 const token=req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token)return reply(401);
 const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await admin.auth.getUser(token);
 if(error||!user)return reply(401);
 const body=await req.json().catch(()=>null);
 if(!user.email||body?.confirm!=="USUŃ"||body?.email!==user.email)return reply(400);
 const {data}=await admin.auth.getClaims(token);
 if(!data?.claims.amr?.some(a=>["oauth","password"].includes(a.method)&&a.timestamp>Date.now()/1000-600))return reply(403);
 if((await admin.auth.admin.signOut(token,"global")).error)return reply(502);
 const result=await admin.auth.admin.deleteUser(user.id);
 return reply(result.error?502:200);
});
