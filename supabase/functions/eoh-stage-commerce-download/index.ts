import {createHandler} from './handler.mjs';
// Platform JWT verification remains enabled; Auth also validates the session here.
Deno.serve(createHandler({url:Deno.env.get('SUPABASE_URL'),serviceKey:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}));
