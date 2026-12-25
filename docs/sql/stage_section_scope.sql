-- Isolated synthetic staging only. No automatic grants, no economic mutations.
begin;
create schema eoh_stage_section_private;
revoke all on schema eoh_stage_section_private from public,anon,authenticated;
grant usage on schema eoh_stage_section_private to authenticated;
create table eoh_stage_section_private.scopes(
 actor uuid not null references auth.users(id), family text not null, section text not null, role text not null,
 primary key(actor,family), check((family='commerce' and ((section in ('market','collection') and role='manager') or (section='none' and role='none'))) or
 (family='editor' and ((section in ('creator','home','about','institutional') and role in ('author','reviewer')) or (section='none' and role='none'))))
);
create table eoh_stage_section_private.audit(
 request_id uuid primary key, actor uuid not null, target uuid not null, family text not null, expected jsonb not null, value jsonb not null, after_state jsonb not null, at timestamptz not null default now()
);
create table eoh_stage_section_private.catalog_audit(
 request_id uuid primary key, actor uuid not null, product uuid not null, section text not null, expected integer not null, published boolean not null, at timestamptz not null default now()
);
alter table eoh_stage_section_private.scopes enable row level security;
alter table eoh_stage_section_private.audit enable row level security;
alter table eoh_stage_section_private.catalog_audit enable row level security;
revoke all on all tables in schema eoh_stage_section_private from public,anon,authenticated;
create function eoh_stage_section_private.editor_allowed(s text,r text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.uid() is not null and s in ('creator','home','about','institutional') and r in ('author','reviewer') and
 case when exists(select 1 from eoh_stage_section_private.scopes where actor=auth.uid() and family='editor') then
 exists(select 1 from eoh_stage_section_private.scopes where actor=auth.uid() and family='editor' and section=s and role=r)
 else exists(select 1 from public.eoh_stage_creator_editors where user_id=auth.uid() and synthetic_only and case when r='author' then can_submit else active end) end,false)
$$;
create function eoh_stage_section_private.editor_own(s text) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (not exists(select 1 from eoh_stage_section_private.scopes where actor=auth.uid() and family='editor') or eoh_stage_section_private.editor_allowed(s,'author'))
$$;
create function public.eoh_stage_section_editor_membership(p_section text) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('active',eoh_stage_section_private.editor_allowed(p_section,'reviewer'),'can_submit',eoh_stage_section_private.editor_allowed(p_section,'author'))
$$;
create function eoh_stage_section_private.commerce_scoped() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from eoh_stage_section_private.scopes where actor=auth.uid() and family='commerce')
$$;
create function eoh_stage_section_private.state(t uuid,f text) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('section',coalesce((select section from eoh_stage_section_private.scopes where actor=t and family=f),'legacy'),
 'role',coalesce((select role from eoh_stage_section_private.scopes where actor=t and family=f),'legacy'),
 'revision',(select count(*) from eoh_stage_section_private.audit where target=t and family=f))
$$;
create function eoh_stage_section_private.admin_snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not eoh_stage_delegation_private.is_admin() then raise exception 'section delegation denied' using errcode='42501';end if;
 return jsonb_build_object('actor',auth.uid(),'role','delegation_admin','candidates',coalesce((select jsonb_agg(jsonb_build_object('id',r.actor,'label',coalesce(p.alias,'Test hesabı · '||right(r.actor::text,8)),'commerce',eoh_stage_section_private.state(r.actor,'commerce'),'editor',eoh_stage_section_private.state(r.actor,'editor')) order by r.actor) from eoh_stage_shared_private.roles r left join eoh_stage_shared_private.profiles p on p.actor=r.actor where eoh_stage_delegation_private.candidate_state(r.actor) is not null),'[]'::jsonb));
end $$;
create function eoh_stage_section_private.admin_change(p_family text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare prior eoh_stage_section_private.audit; current_state jsonb; next_state jsonb; s text:=p_value->>'section';r text:=p_value->>'role';
begin
 if not eoh_stage_delegation_private.is_admin() then raise exception 'section delegation denied' using errcode='42501';end if;
 if p_request is null or p_target is null or p_family is null or p_family not in ('commerce','editor') or p_value is distinct from jsonb_build_object('section',s,'role',r) or s is null or r is null or not ((s='none' and r='none') or (p_family='commerce' and s in ('market','collection') and r='manager') or (p_family='editor' and s in ('creator','home','about','institutional') and r in ('author','reviewer'))) then raise exception 'invalid assignment' using errcode='22023';end if;
 perform pg_advisory_xact_lock(2026122036);
 if p_family='commerce' then perform pg_advisory_xact_lock(19841214,4124); else perform pg_advisory_xact_lock(20261225,471);end if;
 if not eoh_stage_delegation_private.is_admin() or eoh_stage_delegation_private.candidate_state(p_target) is null then raise exception 'candidate denied' using errcode='42501';end if;
 select * into prior from eoh_stage_section_private.audit where request_id=p_request;
 if found then
 if prior.actor<>auth.uid() or prior.target<>p_target or prior.family<>p_family or prior.expected is distinct from p_expected or prior.value is distinct from p_value then raise exception 'replay mismatch' using errcode='22023';end if;
 return prior.after_state;end if;
 current_state:=eoh_stage_section_private.state(p_target,p_family);
 if current_state is distinct from p_expected then raise exception 'stale assignment' using errcode='40001';end if;
 if (select count(*) from eoh_stage_section_private.audit)>=500 then raise exception 'audit quota' using errcode='22023';end if;
 if current_state->>'section'=s and current_state->>'role'=r then raise exception 'no change' using errcode='22023';end if;
 insert into eoh_stage_section_private.scopes values(p_target,p_family,s,r) on conflict(actor,family) do update set section=excluded.section,role=excluded.role;
 next_state:=jsonb_build_object('section',s,'role',r,'revision',(current_state->>'revision')::integer+1);
 insert into eoh_stage_section_private.audit(request_id,actor,target,family,expected,value,after_state) values(p_request,auth.uid(),p_target,p_family,p_expected,p_value,next_state);
 return next_state;
end $$;
create function eoh_stage_section_private.product_scope(ch text,k text) returns text language sql immutable set search_path='' as $$
 select case when ch='collection' and k='physical' then 'collection' when ch in ('market','academy','media') and k='digital' then 'market' else null end
$$;
create function eoh_stage_section_private.manager_section() returns text language sql stable security definer set search_path='' as $$
 select section from eoh_stage_section_private.scopes where actor=auth.uid() and family='commerce' and role='manager'
$$;
create function eoh_stage_section_private.catalog_snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s text:=eoh_stage_section_private.manager_section();
begin
 if s is null then raise exception 'catalog management denied' using errcode='42501';end if;
 return jsonb_build_object('actor',auth.uid(),'role','manager','section',s,
 'products',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'channel',p.channel,'published',p.published,'version',(select count(*) from eoh_stage_section_private.catalog_audit a where a.product=p.id)) order by p.title) from eoh_stage_commerce_private.products p where p.test_only and eoh_stage_section_private.product_scope(p.channel,p.kind)=s),'[]'::jsonb),
 'lines',coalesce((select jsonb_agg(to_jsonb(q)) from (select l.id,p.title,l.quantity,l.fulfilment,l.refunded from eoh_stage_commerce_private.order_lines l join eoh_stage_commerce_private.products p on p.id=l.product_id where l.test_only and p.test_only and l.kind=p.kind and eoh_stage_section_private.product_scope(p.channel,p.kind)=s order by l.id limit 100) q),'[]'::jsonb));
end $$;
create function eoh_stage_section_private.catalog_change(p_product uuid,p_request uuid,p_version integer,p_published boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare s text;p eoh_stage_commerce_private.products; prior eoh_stage_section_private.catalog_audit;v integer;
begin
 if p_product is null or p_request is null or p_version is null or p_published is null then raise exception 'invalid request' using errcode='22023';end if;
 perform pg_advisory_xact_lock(19841214,4124);s:=eoh_stage_section_private.manager_section();
 if s is null then raise exception 'catalog management denied' using errcode='42501';end if;
 select * into p from eoh_stage_commerce_private.products where id=p_product and test_only and eoh_stage_section_private.product_scope(channel,kind)=s for update;
 if not found then raise exception 'unassigned product' using errcode='42501';end if;
 select * into prior from eoh_stage_section_private.catalog_audit where request_id=p_request;
 if found then
 if prior.actor<>auth.uid() or prior.product<>p_product or prior.section<>s or prior.expected<>p_version or prior.published<>p_published then raise exception 'replay mismatch' using errcode='22023';end if;
 return jsonb_build_object('id',p_product,'published',p_published,'version',p_version+1);end if;
 select count(*) into v from eoh_stage_section_private.catalog_audit where product=p_product;
 if v<>p_version then raise exception 'stale catalog' using errcode='40001';end if;
 if p.published=p_published or (p_published and p.kind='digital' and not p.file_ready) then raise exception 'invalid publication' using errcode='22023';end if;
 if (select count(*) from eoh_stage_section_private.catalog_audit)>=500 then raise exception 'audit quota' using errcode='22023';end if;
 update eoh_stage_commerce_private.products set published=p_published where id=p_product;
 insert into eoh_stage_section_private.catalog_audit(request_id,actor,product,section,expected,published) values(p_request,auth.uid(),p_product,s,v,p_published);
 return jsonb_build_object('id',p_product,'published',p_published,'version',v+1);
end $$;
revoke all on all functions in schema eoh_stage_section_private from public,anon,authenticated;
grant execute on function eoh_stage_section_private.editor_allowed(text,text),eoh_stage_section_private.editor_own(text),eoh_stage_section_private.admin_snapshot(),eoh_stage_section_private.admin_change(text,uuid,uuid,jsonb,jsonb),eoh_stage_section_private.catalog_snapshot(),eoh_stage_section_private.catalog_change(uuid,uuid,integer,boolean) to authenticated;
create function public.eoh_stage_section_admin_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$select eoh_stage_section_private.admin_snapshot()$$;
create function public.eoh_stage_section_admin_change(p_family text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_section_private.admin_change(p_family,p_target,p_request,p_expected,p_value)$$;
create function public.eoh_stage_section_catalog_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$select eoh_stage_section_private.catalog_snapshot()$$;
create function public.eoh_stage_section_catalog_change(p_product uuid,p_request uuid,p_version integer,p_published boolean) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_section_private.catalog_change(p_product,p_request,p_version,p_published)$$;
revoke all on function public.eoh_stage_section_editor_membership(text),public.eoh_stage_section_admin_snapshot(),public.eoh_stage_section_admin_change(text,uuid,uuid,jsonb,jsonb),public.eoh_stage_section_catalog_snapshot(),public.eoh_stage_section_catalog_change(uuid,uuid,integer,boolean) from public,anon,authenticated;
grant execute on function public.eoh_stage_section_editor_membership(text),public.eoh_stage_section_admin_snapshot(),public.eoh_stage_section_admin_change(text,uuid,uuid,jsonb,jsonb),public.eoh_stage_section_catalog_snapshot(),public.eoh_stage_section_catalog_change(uuid,uuid,integer,boolean) to authenticated;
CREATE OR REPLACE FUNCTION eoh_stage_commerce_private.handle(p_kind text, p_action text, p_request uuid, p_order uuid, p_expected integer, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 u uuid:=auth.uid(); m eoh_stage_commerce_private.members%rowtype; w eoh_stage_commerce_private.wallets%rowtype;
 o eoh_stage_commerce_private.orders%rowtype; l eoh_stage_commerce_private.order_lines%rowtype;
 v record; row_item record; old_event eoh_stage_commerce_private.events%rowtype;
 cart jsonb:='[]'::jsonb; total bigint:=0; subtotal bigint; canon jsonb; fp text; result jsonb; oid uuid; lid uuid; target uuid; reason text; next_status text; qty integer; changed integer:=0; restock boolean; bps_op bigint; bps_human bigint;
begin
 if u is null then raise exception 'authentication required' using errcode='28000'; end if;
 perform pg_catalog.pg_advisory_xact_lock(19841214,4124);
 select * into m from eoh_stage_commerce_private.members where user_id=u and active;
 if not found then raise exception 'commerce membership required' using errcode='42501'; end if;
 m.can_review:=m.can_review and not eoh_stage_section_private.commerce_scoped();
 if not m.can_review and (p_kind='fulfil' or (p_kind='refund' and p_action not in ('request','request_full'))) then raise exception 'independent reviewer required' using errcode='42501';end if;
 if p_kind not in ('snapshot','library','checkout','fulfil','refund') or p_data is null or jsonb_typeof(p_data)<>'object' then raise exception 'invalid commerce request'; end if;
 select * into w from eoh_stage_commerce_private.wallets where user_id=u for update;
 if not found then raise exception 'test wallet unavailable'; end if;
 if w.balance_ec<>(select coalesce(sum(delta_ec),0) from eoh_stage_commerce_private.ledger where user_id=u) then raise exception 'wallet reconciliation failed'; end if;
 if p_kind in ('snapshot','library') then
  if not m.can_buy then raise exception 'buyer required' using errcode='42501'; end if;
  if p_kind='library' then
   return jsonb_build_object('mode','synthetic_only','items',coalesce((select jsonb_agg(jsonb_build_object('line_id',e.line_id,'product_id',p.id,'title',p.title,'object_path',p.object_path,'sha256',p.file_sha256,'size_bytes',p.file_bytes,'download_enabled',p.file_ready)) from eoh_stage_commerce_private.entitlements e join eoh_stage_commerce_private.products p on p.id=e.product_id where e.buyer_id=u and e.active),'[]'::jsonb));
  end if;
  return jsonb_build_object('mode','synthetic_only','balance_ec',w.balance_ec,'can_review',m.can_review,
   'products',coalesce((select jsonb_agg(jsonb_build_object('variant_id',x.id,'product_id',p.id,'title',p.title,'kind',p.kind,'channel',p.channel,'variant',x.label,'price_ec',x.price_ec,'stock',x.stock,'file_ready',p.file_ready)) from eoh_stage_commerce_private.variants x join eoh_stage_commerce_private.products p on p.id=x.product_id where p.published),'[]'::jsonb),
   'orders',coalesce((select jsonb_agg(to_jsonb(q)) from (select a.id,a.status,a.version,a.total_ec,a.country,a.expires_at,a.full_return_requested,(select jsonb_agg(to_jsonb(b)) from (select ol.id,ol.product_id,ol.kind,ol.quantity,ol.total_ec,ol.fulfilment,ol.refunded,r.status as return_status from eoh_stage_commerce_private.order_lines ol left join eoh_stage_commerce_private.returns r on r.line_id=ol.id where ol.order_id=a.id order by ol.id) b) as lines from eoh_stage_commerce_private.orders a where a.buyer_id=u order by a.created_at desc limit 50) q),'[]'::jsonb),
   'ledger',coalesce((select jsonb_agg(to_jsonb(q)) from (select id,order_id,line_id,operation,delta_ec,created_at from eoh_stage_commerce_private.ledger where user_id=u order by created_at desc,id limit 100) q),'[]'::jsonb),
   'review_queue',case when m.can_review then coalesce((select jsonb_agg(to_jsonb(q)) from (select a.id,a.version,a.status,a.full_return_requested,(select jsonb_agg(to_jsonb(b)) from (select ol.id,ol.kind,ol.quantity,ol.total_ec,ol.fulfilment,ol.refunded,r.status as return_status,r.reason from eoh_stage_commerce_private.order_lines ol left join eoh_stage_commerce_private.returns r on r.line_id=ol.id where ol.order_id=a.id order by ol.id) b) as lines from eoh_stage_commerce_private.orders a where a.buyer_id<>u and a.status in ('paid','partially_refunded') order by a.id limit 50) q),'[]'::jsonb) else '[]'::jsonb end);
 end if;
 if p_request is null or p_action is null or p_expected is null or p_expected<0 then raise exception 'request identity/version required'; end if;
 fp:=encode(sha256(convert_to(jsonb_build_object('kind',p_kind,'action',p_action,'order',p_order,'expected',p_expected,'data',p_data)::text,'UTF8')),'hex');
 select * into old_event from eoh_stage_commerce_private.events where request_key=p_request;
 if found then
  if old_event.actor_id<>u or old_event.fingerprint<>fp then raise exception 'idempotency conflict'; end if;
  return old_event.result;
 end if;
 -- Expired holds release only this new schema's synthetic stock. No wallet debit.
 for row_item in select a.id from eoh_stage_commerce_private.orders a where a.status='reserved' and a.expires_at<=clock_timestamp() order by a.id loop
  update eoh_stage_commerce_private.variants x set stock=x.stock+r.quantity from eoh_stage_commerce_private.reservations r join eoh_stage_commerce_private.order_lines ol on ol.id=r.line_id where ol.order_id=row_item.id and r.state='held' and x.id=r.variant_id;
  update eoh_stage_commerce_private.reservations r set state='released' from eoh_stage_commerce_private.order_lines ol where ol.id=r.line_id and ol.order_id=row_item.id and r.state='held';
  update eoh_stage_commerce_private.order_lines set fulfilment='cancelled' where order_id=row_item.id;
  update eoh_stage_commerce_private.orders set status='expired',version=version+1 where id=row_item.id;
 end loop;
 if p_kind='checkout' and p_action='reserve' then
  if not m.can_buy or p_order is not null or p_expected<>0 then raise exception 'buyer reservation required'; end if;
  if (select count(*) from jsonb_object_keys(p_data))<>2 or not(p_data ?& array['cart','country']) or jsonb_typeof(p_data->'cart')<>'array' or jsonb_array_length(p_data->'cart') not between 1 and 50 or p_data->>'country' not in ('TR','US','CA','ZA','MA','IE','GB') then raise exception 'invalid cart/country'; end if;
  for row_item in select x from jsonb_array_elements(p_data->'cart') x order by x->>'variant_id' loop
   if jsonb_typeof(row_item.x)<>'object' or (select count(*) from jsonb_object_keys(row_item.x))<>2 or not(row_item.x ?& array['variant_id','quantity']) or jsonb_typeof(row_item.x->'quantity')<>'number' or (row_item.x->>'quantity') !~ '^[0-9]+$' then raise exception 'invalid line'; end if;
   target:=(row_item.x->>'variant_id')::uuid; qty:=(row_item.x->>'quantity')::integer;
   if target is null or qty is null or qty not between 1 and 99 or exists(select 1 from jsonb_array_elements(cart) x where x->>'variant_id'=target::text) then raise exception 'invalid/duplicate variant'; end if;
   select x.*,p.kind,p.seller_id,p.file_ready into v from eoh_stage_commerce_private.variants x join eoh_stage_commerce_private.products p on p.id=x.product_id where x.id=target and p.published;
   if not found or v.stock<qty or (v.kind='digital' and not v.file_ready) then raise exception 'product/stock/file unavailable'; end if;
   total:=total+v.price_ec*qty; if total>9007199254740991 then raise exception 'total overflow'; end if;
   cart:=cart||jsonb_build_array(jsonb_build_object('variant_id',target,'quantity',qty));
  end loop;
  if total>w.balance_ec then raise exception 'insufficient test EC'; end if;
  insert into eoh_stage_commerce_private.orders(buyer_id,request_key,cart,country,total_ec,status,expires_at) values(u,p_request,cart,p_data->>'country',total,'reserved',clock_timestamp()+interval '5 minutes') returning * into o;
  for row_item in select x from jsonb_array_elements(cart) x loop
   select x.*,p.kind,p.seller_id into v from eoh_stage_commerce_private.variants x join eoh_stage_commerce_private.products p on p.id=x.product_id where x.id=(row_item.x->>'variant_id')::uuid;
   qty:=(row_item.x->>'quantity')::integer; subtotal:=v.price_ec*qty;bps_op:=subtotal*300/10000;bps_human:=subtotal*2700/10000;
   insert into eoh_stage_commerce_private.order_lines(order_id,variant_id,product_id,seller_id,kind,quantity,unit_price_ec,total_ec,seller_ec,humanitarian_ec,operating_ec,fulfilment) values(o.id,v.id,v.product_id,v.seller_id,v.kind,qty,v.price_ec,subtotal,subtotal-bps_op-bps_human,bps_human,bps_op,'reserved') returning id into lid;
   update eoh_stage_commerce_private.variants set stock=stock-qty where id=v.id;
   insert into eoh_stage_commerce_private.reservations(line_id,variant_id,quantity,state,expires_at) values(lid,v.id,qty,'held',o.expires_at);
  end loop;
 else
  select * into o from eoh_stage_commerce_private.orders where id=p_order for update;
  if not found then raise exception 'order unavailable'; end if;
  if (p_kind='checkout' and o.buyer_id<>u) or (p_kind='fulfil' and (not m.can_review or o.buyer_id=u)) or (p_kind='refund' and o.buyer_id<>u and not m.can_review) then raise exception 'order access denied' using errcode='42501'; end if;
  if o.version<>p_expected and not(p_kind='checkout' and p_action='expire' and o.status='expired' and o.version=p_expected+1) then raise exception 'stale order version'; end if;
  if p_kind='checkout' then
   if not m.can_buy or o.buyer_id<>u then raise exception 'order owner required' using errcode='42501'; end if;
   if p_action='pay' then
    if o.status<>'reserved' or o.expires_at<=clock_timestamp() then raise exception 'reservation unavailable/expired'; end if;
    if w.balance_ec<o.total_ec then raise exception 'insufficient test EC'; end if;
    if exists(select 1 from eoh_stage_commerce_private.order_lines ol join eoh_stage_commerce_private.products p on p.id=ol.product_id where ol.order_id=o.id and (not p.published or (p.kind='digital' and not p.file_ready))) then raise exception 'publication/file withdrawn'; end if;
    update eoh_stage_commerce_private.wallets set balance_ec=balance_ec-o.total_ec where user_id=u;
    insert into eoh_stage_commerce_private.ledger(user_id,order_id,operation,delta_ec) values(u,o.id,'debit',-o.total_ec);
    update eoh_stage_commerce_private.reservations r set state='committed' from eoh_stage_commerce_private.order_lines ol where ol.id=r.line_id and ol.order_id=o.id and r.state='held';
    update eoh_stage_commerce_private.order_lines set fulfilment=case when kind='digital' then 'access_ready' else 'preparing' end where order_id=o.id;
    insert into eoh_stage_commerce_private.entitlements(line_id,buyer_id,product_id) select id,u,product_id from eoh_stage_commerce_private.order_lines where order_id=o.id and kind='digital';
    update eoh_stage_commerce_private.orders set status='paid',version=version+1 where id=o.id returning * into o;
   elsif p_action='cancel' then
    if o.status<>'reserved' then raise exception 'only unpaid reservation cancellation allowed'; end if;
    update eoh_stage_commerce_private.variants x set stock=x.stock+r.quantity from eoh_stage_commerce_private.reservations r join eoh_stage_commerce_private.order_lines ol on ol.id=r.line_id where ol.order_id=o.id and r.state='held' and x.id=r.variant_id;
    update eoh_stage_commerce_private.reservations r set state='released' from eoh_stage_commerce_private.order_lines ol where ol.id=r.line_id and ol.order_id=o.id and r.state='held';
    update eoh_stage_commerce_private.order_lines set fulfilment='cancelled' where order_id=o.id;
    update eoh_stage_commerce_private.orders set status='cancelled',version=version+1 where id=o.id returning * into o;
   elsif p_action='expire' then
    if o.status<>'expired' then raise exception 'reservation not expired'; end if;
   else raise exception 'unknown checkout action'; end if;
  elsif p_kind='fulfil' then
   if not m.can_review or o.buyer_id=u then raise exception 'independent test reviewer required' using errcode='42501'; end if;
   target:=(p_data->>'line_id')::uuid;select * into l from eoh_stage_commerce_private.order_lines where id=target and order_id=o.id;
   if not found or l.kind<>'physical' or l.refunded or o.status not in ('paid','partially_refunded') or exists(select 1 from eoh_stage_commerce_private.returns where line_id=l.id) then raise exception 'physical line unavailable'; end if;
   next_status:=case l.fulfilment when 'preparing' then 'packed' when 'packed' then 'shipped' when 'shipped' then 'delivered' end;
   if next_status is null or p_action<>next_status then raise exception 'invalid fulfilment transition'; end if;
   update eoh_stage_commerce_private.order_lines set fulfilment=next_status where id=l.id;
   update eoh_stage_commerce_private.orders set version=version+1 where id=o.id returning * into o;
  elsif p_kind='refund' then
   if o.status not in ('paid','partially_refunded') then raise exception 'paid order required'; end if;
   target:=nullif(p_data->>'line_id','')::uuid;reason:=btrim(coalesce(p_data->>'reason',''));
   if p_action in ('request','request_full') then
    if not m.can_buy or o.buyer_id<>u or length(reason) not between 1 and 1000 then raise exception 'buyer and reason required'; end if;
    if o.full_return_requested then raise exception 'full return already requested'; end if;
    if p_action='request_full' then
     if exists(select 1 from eoh_stage_commerce_private.order_lines ol left join eoh_stage_commerce_private.returns r on r.line_id=ol.id where ol.order_id=o.id and (ol.refunded or r.line_id is not null or (ol.kind='physical' and ol.fulfilment in ('shipped','delivered')))) then raise exception 'full return unavailable'; end if;
     insert into eoh_stage_commerce_private.returns(line_id,requester_id,status,reason) select id,u,'requested',reason from eoh_stage_commerce_private.order_lines where order_id=o.id;
     update eoh_stage_commerce_private.orders set full_return_requested=true where id=o.id;
    else
     select * into l from eoh_stage_commerce_private.order_lines where id=target and order_id=o.id;
     if not found or l.refunded or (l.kind='physical' and l.fulfilment<>'delivered') then raise exception 'return line unavailable'; end if;
     insert into eoh_stage_commerce_private.returns(line_id,requester_id,status,reason) values(l.id,u,'requested',reason);
    end if;
   else
    if not m.can_review or o.buyer_id=u then raise exception 'independent reviewer required' using errcode='42501'; end if;
    if p_action in ('approve','receive') then
     select * into l from eoh_stage_commerce_private.order_lines where id=target and order_id=o.id;
     if not found or l.refunded then raise exception 'return line unavailable'; end if;
     if p_action='approve' then
      update eoh_stage_commerce_private.returns set status='approved',reviewer_id=u,updated_at=clock_timestamp() where line_id=l.id and status='requested';
     else
      if l.kind<>'physical' or l.fulfilment<>'delivered' then raise exception 'physical receipt required'; end if;
      update eoh_stage_commerce_private.returns set status='received',reviewer_id=u,updated_at=clock_timestamp() where line_id=l.id and status='approved';
     end if;
     if not found then raise exception 'return transition denied'; end if;
    elsif p_action in ('settle','settle_full') then
     if jsonb_typeof(p_data->'restock')<>'boolean' or not(p_data ? 'restock') then raise exception 'restock decision required'; end if;
     restock:=(p_data->>'restock')::boolean;
     if p_action='settle_full' and not o.full_return_requested then raise exception 'buyer full request required'; end if;
     if p_action='settle' and o.full_return_requested then raise exception 'use full settlement'; end if;
     if p_action='settle_full' and exists(select 1 from eoh_stage_commerce_private.order_lines ol left join eoh_stage_commerce_private.returns r on r.line_id=ol.id where ol.order_id=o.id and (r.status is distinct from 'approved' or ol.refunded or (ol.kind='physical' and ol.fulfilment in ('shipped','delivered')))) then raise exception 'full approval required'; end if;
     for l in select * from eoh_stage_commerce_private.order_lines where order_id=o.id and not refunded and (p_action='settle_full' or id=target) order by id loop
      if p_action='settle' and not exists(select 1 from eoh_stage_commerce_private.returns r where r.line_id=l.id and ((l.kind='digital' and r.status='approved') or (l.kind='physical' and r.status='received'))) then raise exception 'review/receipt required'; end if;
      if l.kind='digital' and restock and p_action<>'settle_full' then raise exception 'digital partial restock denied'; end if;
      if p_action='settle_full' and l.kind='physical' and not restock then raise exception 'unshipped stock must return'; end if;
      -- Exact stored per-line split is reversed, including integer rounding.
      insert into eoh_stage_commerce_private.ledger(user_id,order_id,line_id,operation,delta_ec) values(o.buyer_id,o.id,l.id,'refund',l.total_ec);
      update eoh_stage_commerce_private.wallets set balance_ec=balance_ec+l.total_ec where user_id=o.buyer_id;
      update eoh_stage_commerce_private.order_lines set refunded=true,fulfilment=case when kind='digital' then 'revoked' else 'cancelled' end where id=l.id;
      update eoh_stage_commerce_private.entitlements set active=false,revoked_at=clock_timestamp() where line_id=l.id and active;
      if restock and (l.kind='physical' or p_action='settle_full') then
       update eoh_stage_commerce_private.variants set stock=stock+l.quantity where id=l.variant_id;
      end if;
      update eoh_stage_commerce_private.reservations set state=case when restock and (l.kind='physical' or p_action='settle_full') then 'restocked' else 'closed' end where line_id=l.id;
      update eoh_stage_commerce_private.returns set status='refunded',reviewer_id=u,restocked=restock and (l.kind='physical' or p_action='settle_full'),updated_at=clock_timestamp() where line_id=l.id;
      changed:=changed+1;
     end loop;
     if changed=0 then raise exception 'no refundable line'; end if;
     update eoh_stage_commerce_private.orders set status=case when exists(select 1 from eoh_stage_commerce_private.order_lines where order_id=o.id and not refunded) then 'partially_refunded' else 'refunded' end where id=o.id;
    else raise exception 'unknown refund action'; end if;
   end if;
   update eoh_stage_commerce_private.orders set version=version+1 where id=o.id returning * into o;
  else raise exception 'unknown mutation'; end if;
 end if;
 result:=jsonb_build_object('mode','synthetic_only','order_id',o.id,'status',o.status,'version',o.version,'total_ec',o.total_ec,'balance_ec',(select balance_ec from eoh_stage_commerce_private.wallets where user_id=u));
 insert into eoh_stage_commerce_private.events(request_key,actor_id,order_id,kind,action,fingerprint,result) values(p_request,u,o.id,p_kind,p_action,fp,result);
 return result;
end $function$;
CREATE OR REPLACE FUNCTION eoh_stage_creator_private.save(p_action text, p_id uuid, p_expected integer, p_request uuid, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); s public.eoh_stage_creator_submissions; e public.eoh_stage_creator_events; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex'); f uuid;
begin
 perform pg_advisory_xact_lock(20261225,471);
 if u is null or p_request is null or p_id is null or not eoh_stage_section_private.editor_allowed('creator','author') then raise exception 'Authenticated identity and request IDs required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_creator_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Idempotency conflict'; end if; return e.result; end if;
 if p_action='submit' then
  if p_data->>'synthetic_confirmation' is distinct from 'SYNTHETIC ONLY' then raise exception 'Synthetic acknowledgement required'; end if;
  insert into public.eoh_stage_creator_submissions(id,creator_id,title,summary,body,language) values(p_id,u,p_data->>'title',coalesce(p_data->>'summary',''),p_data->>'body',p_data->>'language') returning * into s;
 else
  select * into s from public.eoh_stage_creator_submissions where id=p_id for update;
  if not found or s.creator_id<>u then raise exception 'Own submission required' using errcode='42501'; end if;
  if s.version is distinct from p_expected then raise exception 'Stale submission version' using errcode='40001'; end if;
  if p_action='revise' then
   if s.status<>'revision_requested' then raise exception 'Revision not requested'; end if;
   insert into public.eoh_stage_creator_revisions(submission_id,actor_id,previous_body,revised_body) values(s.id,u,s.body,p_data->>'body');
   update public.eoh_stage_creator_submissions set body=p_data->>'body',status='submitted',version=version+1,updated_at=now() where id=s.id returning * into s;
  elsif p_action='reserve_file' then
   if s.status not in ('submitted','revision_requested') then raise exception 'Submission is not open for files'; end if;
   if exists(select 1 from public.eoh_stage_creator_files where submission_id=s.id) then raise exception 'File already reserved; resume existing intent'; end if;
   f:=gen_random_uuid();
   if (p_data->>'size_bytes')::bigint>(case when p_data->>'mime_type' like 'video/%' then 52428800 when p_data->>'mime_type' like 'audio/%' then 26214400 else 10485760 end) then raise exception 'File too large'; end if;
   insert into public.eoh_stage_creator_files(id,submission_id,creator_id,path,mime_type,size_bytes) values(f,s.id,u,u::text||'/'||s.id::text||'/'||f::text,p_data->>'mime_type',(p_data->>'size_bytes')::bigint);
  elsif p_action='confirm_file' then
   if s.status not in ('submitted','revision_requested') then raise exception 'Submission is not open for files'; end if;
   if not exists(select 1 from public.eoh_stage_creator_files cf join storage.objects o on o.bucket_id='eoh-stage-creator-synthetic' and o.name=cf.path where cf.submission_id=s.id and cf.creator_id=u and (o.metadata->>'size')::bigint=cf.size_bytes and o.metadata->>'mimetype'=cf.mime_type) then raise exception 'Uploaded object metadata not verified'; end if;
   update public.eoh_stage_creator_files set state='uploaded' where submission_id=s.id and creator_id=u;
  else raise exception 'Unsupported creator action'; end if;
 end if;
 result:=jsonb_build_object('id',s.id,'status',s.status,'version',s.version,'file_id',f);
 insert into public.eoh_stage_creator_events(request_id,actor_id,submission_id,action,fingerprint,result) values(p_request,u,s.id,p_action,fp,result);
 return result;
end; $function$;
CREATE OR REPLACE FUNCTION eoh_stage_creator_private.publish(p_action text, p_id uuid, p_expected integer, p_request uuid, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); s public.eoh_stage_creator_submissions; e public.eoh_stage_creator_events; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex');
begin
 perform pg_advisory_xact_lock(20261225,471);
 if u is null or p_request is null or not eoh_stage_section_private.editor_allowed('creator','reviewer') then raise exception 'Active synthetic editor required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_creator_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Idempotency conflict'; end if; return e.result; end if;
 select * into s from public.eoh_stage_creator_submissions where id=p_id for update;
 if not found or s.creator_id=u then raise exception 'Independent publisher required' using errcode='42501'; end if;
 if s.version is distinct from p_expected then raise exception 'Stale submission version' using errcode='40001'; end if;
 if p_action='publish' and s.status='approved' then
  insert into public.content_items(id,title,summary,body,type,status,language,review_approved,published_at,synthetic_only) values(s.content_id,s.title,s.summary,s.body,'story','published',s.language,true,now(),true);
  update public.eoh_stage_creator_submissions set status='published',version=version+1,updated_at=now() where id=s.id returning * into s;
 elsif p_action='withdraw' and s.status='published' then
  update public.content_items set status='archived',published_at=null,updated_at=now() where id=s.content_id and synthetic_only and status='published';
  if not found then raise exception 'Linked publication mismatch'; end if;
  update public.eoh_stage_creator_submissions set status='archived',version=version+1,updated_at=now() where id=s.id returning * into s;
 else raise exception 'Reviewed publication transition required'; end if;
 result:=jsonb_build_object('id',s.id,'status',s.status,'version',s.version,'content_id',s.content_id);
 insert into public.eoh_stage_creator_events(request_id,actor_id,submission_id,action,fingerprint,result) values(p_request,u,s.id,p_action,fp,result);
 return result;
end; $function$;
CREATE OR REPLACE FUNCTION eoh_stage_creator_private.review(p_action text, p_id uuid, p_expected integer, p_request uuid, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); s public.eoh_stage_creator_submissions; e public.eoh_stage_creator_events; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex');
begin
 perform pg_advisory_xact_lock(20261225,471);
 if u is null or p_request is null or not eoh_stage_section_private.editor_allowed('creator','reviewer') then raise exception 'Active synthetic editor required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_creator_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Idempotency conflict'; end if; return e.result; end if;
 select * into s from public.eoh_stage_creator_submissions where id=p_id for update;
 if not found or s.creator_id=u then raise exception 'Independent review required' using errcode='42501'; end if;
 if s.version is distinct from p_expected then raise exception 'Stale submission version' using errcode='40001'; end if;
 if not ((s.status='submitted' and p_action='in_review') or (s.status='in_review' and p_action in ('revision_requested','approved','rejected'))) then raise exception 'Invalid review transition'; end if;
 if p_action='approved' and exists(select 1 from public.eoh_stage_creator_files where submission_id=s.id and state<>'uploaded') then raise exception 'Unverified file prevents approval'; end if;
 update public.eoh_stage_creator_submissions set status=p_action,version=version+1,updated_at=now() where id=s.id returning * into s;
 result:=jsonb_build_object('id',s.id,'status',s.status,'version',s.version);
 insert into public.eoh_stage_creator_events(request_id,actor_id,submission_id,action,fingerprint,result) values(p_request,u,s.id,p_action,fp,result);
 return result;
end; $function$;
CREATE OR REPLACE FUNCTION eoh_stage_cards_private.change(p_action text, p_id uuid, p_expected integer, p_request uuid, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); c public.eoh_stage_home_cards; e public.eoh_stage_home_card_events; prior jsonb; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex'); can_write boolean; can_review boolean;
begin
 perform pg_advisory_xact_lock(20261225,471);
 if u is null or p_id is null or p_request is null or p_action is null or p_data is null then raise exception 'Identity and request required' using errcode='42501'; end if;
 select eoh_stage_section_private.editor_allowed('home','author'),eoh_stage_section_private.editor_allowed('home','reviewer') into can_write,can_review;
 if coalesce(can_write,false)=false and coalesce(can_review,false)=false then raise exception 'Staging membership required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_home_card_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Replay conflict'; end if; return e.result; end if;
 if p_action='create' then
  if not coalesce(can_write,false) or p_expected is not null or p_data->>'synthetic_confirmation' is distinct from 'SYNTHETIC ONLY' then raise exception 'Synthetic author acknowledgement required' using errcode='42501'; end if;
  insert into public.eoh_stage_home_cards(id,owner_id,title,summary,language,target,position) values(p_id,u,p_data->>'title',coalesce(p_data->>'summary',''),p_data->>'language',p_data->>'target',(p_data->>'order')::integer) returning * into c;
 else
  select * into c from public.eoh_stage_home_cards where id=p_id for update;
  if not found or (c.owner_id<>u and not coalesce(can_review,false)) then raise exception 'Card access denied' using errcode='42501'; end if;
  if c.version is distinct from p_expected then raise exception 'Stale card version' using errcode='40001'; end if;
  prior:=to_jsonb(c);
  if p_action='edit' and c.owner_id=u and coalesce(can_write,false) and c.status='draft' then
   update public.eoh_stage_home_cards set title=p_data->>'title',summary=coalesce(p_data->>'summary',''),language=p_data->>'language',target=p_data->>'target',position=(p_data->>'order')::integer where id=p_id;
  elsif p_action='submit' and c.owner_id=u and coalesce(can_write,false) and c.status='draft' then
   update public.eoh_stage_home_cards set status='review',reviewer_id=null,publisher_id=null where id=p_id;
  elsif p_action='return' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
   update public.eoh_stage_home_cards set status='draft',reviewer_id=null,publisher_id=null where id=p_id;
  elsif p_action='approve' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
   update public.eoh_stage_home_cards set status='approved',reviewer_id=u where id=p_id;
  elsif p_action='publish' and c.owner_id<>u and coalesce(can_review,false) and c.status='approved' then
   update public.eoh_stage_home_cards set status='published',publisher_id=u where id=p_id;
  elsif p_action='withdraw' and c.owner_id<>u and coalesce(can_review,false) and c.status='published' then
   update public.eoh_stage_home_cards set status='archived' where id=p_id;
  else raise exception 'Invalid card transition or independent reviewer required' using errcode='42501'; end if;
  update public.eoh_stage_home_cards set version=version+1,updated_at=now() where id=p_id returning * into c;
 end if;
 result:=jsonb_build_object('id',c.id,'status',c.status,'version',c.version);
 insert into public.eoh_stage_home_card_events(request_id,actor_id,card_id,fingerprint,result,previous_record) values(p_request,u,p_id,fp,result,prior);
 return result;
end $function$;
CREATE OR REPLACE FUNCTION eoh_stage_cards_private.cover(p_id uuid, p_expected integer, p_request uuid, p_png text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); c public.eoh_stage_home_cards; e public.eoh_stage_home_card_events; old jsonb; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array('cover',p_id,p_expected,p_png)::text,'UTF8')),'hex');
begin
 perform pg_advisory_xact_lock(20261225,471);
 if u is null or p_id is null or p_request is null or not eoh_stage_section_private.editor_allowed('home','author') then raise exception 'Synthetic author required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_home_card_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Replay conflict'; end if; return e.result; end if;
 select * into c from public.eoh_stage_home_cards where id=p_id for update;
 if not found or c.owner_id<>u or c.status<>'draft' then raise exception 'Own draft required' using errcode='42501'; end if;
 if c.version is distinct from p_expected then raise exception 'Stale cover version' using errcode='40001'; end if;
 if p_png is not null and not eoh_stage_cards_private.valid_cover(p_png) then raise exception 'Invalid PNG cover'; end if;
 old:=to_jsonb(c);
 update public.eoh_stage_home_cards set cover_png=p_png,version=version+1,updated_at=now() where id=p_id returning * into c;
 result:=jsonb_build_object('id',c.id,'status',c.status,'version',c.version);
 insert into public.eoh_stage_home_card_events(request_id,actor_id,card_id,fingerprint,result,previous_record) values(p_request,u,p_id,fp,result,old);
 return result;
end $function$;
CREATE OR REPLACE FUNCTION eoh_stage_about_private.change(p_action text, p_id uuid, p_expected integer, p_request uuid, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); c public.eoh_stage_about_snapshots; e public.eoh_stage_about_events; prior jsonb; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex'); can_write boolean; can_review boolean;
begin
 perform pg_advisory_xact_lock(20261225,471);
 if u is null or p_id is null or p_request is null or p_action is null or p_data is null then raise exception 'Identity and request required' using errcode='42501'; end if;
 select eoh_stage_section_private.editor_allowed('about','author'),eoh_stage_section_private.editor_allowed('about','reviewer') into can_write,can_review;
 if coalesce(can_write,false)=false and coalesce(can_review,false)=false then raise exception 'Staging membership required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_about_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Replay conflict'; end if; return e.result; end if;
 if p_action='create' then
  if not coalesce(can_write,false) or p_expected is not null or p_data->>'synthetic_confirmation' is distinct from 'SYNTHETIC ONLY' then raise exception 'Synthetic author acknowledgement required' using errcode='42501'; end if;
  insert into public.eoh_stage_about_snapshots(id,owner_id,fields,language) values(p_id,u,p_data->'fields',p_data->>'language') returning * into c;
 else
  select * into c from public.eoh_stage_about_snapshots where id=p_id for update;
  if not found or (c.owner_id<>u and not coalesce(can_review,false)) then raise exception 'Card access denied' using errcode='42501'; end if;
  if c.version is distinct from p_expected then raise exception 'Stale card version' using errcode='40001'; end if;
  prior:=to_jsonb(c);
  if p_action='edit' and c.owner_id=u and coalesce(can_write,false) and c.status='draft' then
   update public.eoh_stage_about_snapshots set fields=p_data->'fields',language=p_data->>'language' where id=p_id;
  elsif p_action='submit' and c.owner_id=u and coalesce(can_write,false) and c.status='draft' then
   update public.eoh_stage_about_snapshots set status='review',reviewer_id=null,publisher_id=null where id=p_id;
  elsif p_action='return' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
   update public.eoh_stage_about_snapshots set status='draft',reviewer_id=null,publisher_id=null where id=p_id;
  elsif p_action='approve' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
   update public.eoh_stage_about_snapshots set status='approved',reviewer_id=u where id=p_id;
  elsif p_action='publish' and c.owner_id<>u and coalesce(can_review,false) and c.status='approved' then
   update public.eoh_stage_about_snapshots set status='published',publisher_id=u where id=p_id;
  elsif p_action='withdraw' and c.owner_id<>u and coalesce(can_review,false) and c.status='published' then
   update public.eoh_stage_about_snapshots set status='archived' where id=p_id;
  else raise exception 'Invalid card transition or independent reviewer required' using errcode='42501'; end if;
  update public.eoh_stage_about_snapshots set version=version+1,updated_at=now() where id=p_id returning * into c;
 end if;
 result:=jsonb_build_object('id',c.id,'status',c.status,'version',c.version);
 insert into public.eoh_stage_about_events(request_id,actor_id,card_id,fingerprint,result,previous_record) values(p_request,u,p_id,fp,result,prior);
 return result;
end $function$;
CREATE OR REPLACE FUNCTION eoh_stage_institutional_private.change(p_action text, p_id uuid, p_expected integer, p_request uuid, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); can_write boolean; can_review boolean; c public.eoh_stage_institutional_snapshots; old public.eoh_stage_institutional_snapshots; archived public.eoh_stage_institutional_snapshots;
 e public.eoh_stage_institutional_events; prior jsonb; result jsonb; fp text; scope_page text;scope_language text;
begin
 perform pg_advisory_xact_lock(20261225,471);
 if u is null or p_id is null or p_request is null or p_action is null or p_data is null then raise exception 'Identity and request required' using errcode='42501';end if;
 select eoh_stage_section_private.editor_allowed('institutional','author'),eoh_stage_section_private.editor_allowed('institutional','reviewer') into can_write,can_review;
 if not coalesce(can_write,false) and not coalesce(can_review,false) then raise exception 'Staging membership required' using errcode='42501';end if;
 if p_action not in ('create','edit','submit','return','approve','publish','withdraw') or jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>1600000 then raise exception 'Invalid institutional request' using errcode='22023';end if;
 fp:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('p03-request:'||p_request::text,0));
 select * into e from public.eoh_stage_institutional_events where request_id=p_request and is_primary;
 if found then
  if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Replay conflict' using errcode='22023';end if;
  return e.result;
 end if;
 if p_action='create' then
  if not coalesce(can_write,false) or p_expected is not null or p_data->>'synthetic_confirmation' is distinct from 'SYNTHETIC ONLY' then raise exception 'Synthetic author acknowledgement required' using errcode='42501';end if;
  if (select count(*) from jsonb_object_keys(p_data))<>4 or not(p_data ?& array['page','language','fields','synthetic_confirmation']) or jsonb_typeof(p_data->'page') is distinct from 'string' or jsonb_typeof(p_data->'language') is distinct from 'string' then raise exception 'Invalid create payload' using errcode='22023';end if;
  scope_page:=p_data->>'page';scope_language:=p_data->>'language';
  if scope_page not in ('vision','mission','manifesto') or scope_language not in ('en','tr','ru','de','es','fr','pt','zh','ar') or not coalesce(eoh_stage_institutional_private.valid_fields(scope_page,p_data->'fields'),false) then raise exception 'Invalid page/language/fields' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended('p03-scope:'||scope_page||':'||scope_language,0));
  insert into public.eoh_stage_institutional_snapshots(id,owner_id,page,language,fields) values(p_id,u,scope_page,scope_language,p_data->'fields') returning * into c;
 else
  -- Scope is immutable; acquire scope lock before any row lock. All same-scope mutations serialize.
  select page,language into scope_page,scope_language from public.eoh_stage_institutional_snapshots where id=p_id and (owner_id=u or coalesce(can_review,false));
  if not found then raise exception 'Institutional access denied' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended('p03-scope:'||scope_page||':'||scope_language,0));
  select * into c from public.eoh_stage_institutional_snapshots where id=p_id for update;
  if not found or (c.owner_id<>u and not coalesce(can_review,false)) then raise exception 'Institutional access denied' using errcode='42501';end if;
  if c.version is distinct from p_expected then raise exception 'Stale institutional version' using errcode='40001';end if;
  prior:=to_jsonb(c);
  if p_action='edit' then
   if not(c.owner_id=u and coalesce(can_write,false) and c.status='draft') then raise exception 'Only owner may edit own draft' using errcode='42501';end if;
   if (select count(*) from jsonb_object_keys(p_data))<>1 or not(p_data ? 'fields') or not coalesce(eoh_stage_institutional_private.valid_fields(c.page,p_data->'fields'),false) then raise exception 'Invalid edit payload or fields; immutable scope' using errcode='22023';end if;
   update public.eoh_stage_institutional_snapshots set fields=p_data->'fields',version=version+1,updated_at=now() where id=p_id returning * into c;
  else
   if p_data<>'{}'::jsonb then raise exception 'Unexpected transition payload' using errcode='22023';end if;
   if p_action='submit' and c.owner_id=u and coalesce(can_write,false) and c.status='draft' then
    update public.eoh_stage_institutional_snapshots set status='review',reviewer_id=null,publisher_id=null,version=version+1,updated_at=now() where id=p_id returning * into c;
   elsif p_action='return' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
    update public.eoh_stage_institutional_snapshots set status='draft',reviewer_id=null,publisher_id=null,version=version+1,updated_at=now() where id=p_id returning * into c;
   elsif p_action='approve' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
    update public.eoh_stage_institutional_snapshots set status='approved',reviewer_id=u,version=version+1,updated_at=now() where id=p_id returning * into c;
   elsif p_action='publish' and c.owner_id<>u and coalesce(can_review,false) and c.status='approved' then
    -- Publishing a reviewed new revision atomically archives ONLY the previous scope match.
    select * into old from public.eoh_stage_institutional_snapshots where page=c.page and language=c.language and status='published' for update;
    if found then
     update public.eoh_stage_institutional_snapshots set status='archived',version=version+1,updated_at=now() where id=old.id returning * into archived;
     insert into public.eoh_stage_institutional_events(request_id,actor_id,snapshot_id,action,is_primary,resulting_version,result,previous_record,current_record) values(p_request,u,old.id,'superseded',false,archived.version,eoh_stage_institutional_private.receipt(archived),to_jsonb(old),to_jsonb(archived));
    end if;
    update public.eoh_stage_institutional_snapshots set status='published',publisher_id=u,version=version+1,updated_at=now() where id=p_id returning * into c;
   elsif p_action='withdraw' and c.owner_id<>u and coalesce(can_review,false) and c.status='published' then
    update public.eoh_stage_institutional_snapshots set status='archived',version=version+1,updated_at=now() where id=p_id returning * into c;
   else raise exception 'Invalid transition or independent reviewer required' using errcode='42501';end if;
  end if;
 end if;
 result:=eoh_stage_institutional_private.receipt(c);
 insert into public.eoh_stage_institutional_events(request_id,actor_id,snapshot_id,action,is_primary,fingerprint,resulting_version,result,previous_record,current_record)
 values(p_request,u,p_id,p_action,true,fp,c.version,result,prior,to_jsonb(c));
 return result;
end $function$;
alter policy stage_about_events_member on public.eoh_stage_about_events using (((actor_id=(select auth.uid()) and (select eoh_stage_section_private.editor_own('about'))) or (select eoh_stage_section_private.editor_allowed('about','reviewer'))));
alter policy stage_abouts_member on public.eoh_stage_about_snapshots using (((owner_id=(select auth.uid()) and (select eoh_stage_section_private.editor_own('about'))) or (select eoh_stage_section_private.editor_allowed('about','reviewer'))));
alter policy stage_event_reader on public.eoh_stage_creator_events using (((actor_id=(select auth.uid()) and (select eoh_stage_section_private.editor_own('creator'))) or (select eoh_stage_section_private.editor_allowed('creator','reviewer'))));
alter policy stage_file_reader on public.eoh_stage_creator_files using (((creator_id=(select auth.uid()) and (select eoh_stage_section_private.editor_own('creator'))) or (select eoh_stage_section_private.editor_allowed('creator','reviewer'))));
alter policy stage_revision_reader on public.eoh_stage_creator_revisions using (((actor_id=(select auth.uid()) and (select eoh_stage_section_private.editor_own('creator'))) or (select eoh_stage_section_private.editor_allowed('creator','reviewer'))));
alter policy stage_submission_reader on public.eoh_stage_creator_submissions using (((creator_id=(select auth.uid()) and (select eoh_stage_section_private.editor_own('creator'))) or (select eoh_stage_section_private.editor_allowed('creator','reviewer'))));
alter policy stage_home_card_events_member on public.eoh_stage_home_card_events using (((actor_id=(select auth.uid()) and (select eoh_stage_section_private.editor_own('home'))) or (select eoh_stage_section_private.editor_allowed('home','reviewer'))));
alter policy stage_home_cards_member on public.eoh_stage_home_cards using (((owner_id=(select auth.uid()) and (select eoh_stage_section_private.editor_own('home'))) or (select eoh_stage_section_private.editor_allowed('home','reviewer'))));
alter policy institutional_member_read on public.eoh_stage_institutional_snapshots using (synthetic_only and ((select eoh_stage_section_private.editor_allowed('institutional','reviewer')) or (owner_id=(select auth.uid()) and (select eoh_stage_section_private.editor_allowed('institutional','author')))));
alter policy eoh_stage_creator_object_insert on storage.objects with check (bucket_id = 'eoh-stage-creator-synthetic' AND owner_id=(select auth.uid())::text AND (select eoh_stage_section_private.editor_allowed('creator','author')) AND EXISTS (select 1 from public.eoh_stage_creator_files f join public.eoh_stage_creator_submissions s on s.id=f.submission_id where f.path=objects.name and f.creator_id=(select auth.uid()) and f.state='reserved' and f.size_bytes<=10485760 and s.synthetic_only and s.status in ('submitted','revision_requested')));
alter policy eoh_stage_creator_object_read on storage.objects using (bucket_id='eoh-stage-creator-synthetic' AND EXISTS (select 1 from public.eoh_stage_creator_files f where f.path=objects.name and ((f.creator_id=(select auth.uid()) and (select eoh_stage_section_private.editor_own('creator'))) or (select eoh_stage_section_private.editor_allowed('creator','reviewer')))));
commit;
