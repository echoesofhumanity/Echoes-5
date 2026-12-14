-- Only the separately approved synthetic staging commerce namespace.
-- Abort on collision; never replace existing commerce, Auth or Storage objects.
do $$ begin
 if to_regnamespace('eoh_stage_commerce_private') is not null then raise exception 'commerce namespace already exists'; end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'eoh_stage_commerce_%') then raise exception 'commerce RPC collision'; end if;
end $$;
create schema eoh_stage_commerce_private;
revoke all on schema eoh_stage_commerce_private from public,anon,authenticated;
create table eoh_stage_commerce_private.members(user_id uuid primary key,active boolean not null default false,can_buy boolean not null default false,can_review boolean not null default false,test_only boolean not null default true check(test_only));
create table eoh_stage_commerce_private.products(id uuid primary key default gen_random_uuid(),seller_id uuid not null,title text not null check(length(title) between 1 and 300),kind text not null check(kind in ('physical','digital')),channel text not null check(channel in ('market','collection','academy','media')),published boolean not null default false,object_path text unique,file_sha256 text check(file_sha256 ~ '^[a-f0-9]{64}$'),file_bytes integer check(file_bytes between 1 and 10485760),file_ready boolean not null default false,test_only boolean not null default true check(test_only),check(kind='physical' or (object_path is not null and file_sha256 is not null and file_bytes is not null)));
create table eoh_stage_commerce_private.variants(id uuid primary key default gen_random_uuid(),product_id uuid not null references eoh_stage_commerce_private.products(id),label text not null,price_ec bigint not null check(price_ec between 1 and 1000000000),stock integer not null check(stock between 0 and 1000000),test_only boolean not null default true check(test_only));
create table eoh_stage_commerce_private.wallets(user_id uuid primary key references eoh_stage_commerce_private.members(user_id),balance_ec bigint not null check(balance_ec between 0 and 9007199254740991),test_only boolean not null default true check(test_only));
create table eoh_stage_commerce_private.orders(id uuid primary key default gen_random_uuid(),buyer_id uuid not null references eoh_stage_commerce_private.wallets(user_id),request_key uuid not null,cart jsonb not null,country text not null check(country in ('TR','US','CA','ZA','MA','IE','GB')),total_ec bigint not null check(total_ec between 1 and 9007199254740991),status text not null check(status in ('reserved','paid','partially_refunded','refunded','cancelled','expired','archived')),version integer not null default 1 check(version>0),expires_at timestamptz not null,full_return_requested boolean not null default false,created_at timestamptz not null default now(),test_only boolean not null default true check(test_only),unique(buyer_id,request_key));
create table eoh_stage_commerce_private.order_lines(id uuid primary key default gen_random_uuid(),order_id uuid not null references eoh_stage_commerce_private.orders(id),variant_id uuid not null references eoh_stage_commerce_private.variants(id),product_id uuid not null references eoh_stage_commerce_private.products(id),seller_id uuid not null,kind text not null check(kind in ('physical','digital')),quantity integer not null check(quantity between 1 and 99),unit_price_ec bigint not null check(unit_price_ec>0),total_ec bigint not null check(total_ec>0),seller_ec bigint not null check(seller_ec>=0),humanitarian_ec bigint not null check(humanitarian_ec>=0),operating_ec bigint not null check(operating_ec>=0),fulfilment text not null check(fulfilment in ('reserved','preparing','packed','shipped','delivered','access_ready','revoked','cancelled')),refunded boolean not null default false,test_only boolean not null default true check(test_only),unique(order_id,variant_id),check(total_ec=unit_price_ec*quantity),check(total_ec=seller_ec+humanitarian_ec+operating_ec),check(operating_ec*100<=total_ec*3));
create table eoh_stage_commerce_private.ledger(id uuid primary key default gen_random_uuid(),user_id uuid not null references eoh_stage_commerce_private.wallets(user_id),order_id uuid references eoh_stage_commerce_private.orders(id),line_id uuid references eoh_stage_commerce_private.order_lines(id),operation text not null check(operation in ('seed','debit','refund')),delta_ec bigint not null check(delta_ec<>0),created_at timestamptz not null default now(),test_only boolean not null default true check(test_only),check((operation='debit' and delta_ec<0) or (operation in ('seed','refund') and delta_ec>0)));
create unique index eoh_commerce_one_seed on eoh_stage_commerce_private.ledger(user_id) where operation='seed';
create unique index eoh_commerce_one_debit on eoh_stage_commerce_private.ledger(order_id) where operation='debit';
create unique index eoh_commerce_one_refund on eoh_stage_commerce_private.ledger(line_id) where operation='refund';
create table eoh_stage_commerce_private.returns(line_id uuid primary key references eoh_stage_commerce_private.order_lines(id),requester_id uuid not null,reviewer_id uuid,status text not null check(status in ('requested','approved','received','refunded')),reason text not null check(length(btrim(reason)) between 1 and 1000),restocked boolean not null default false,updated_at timestamptz not null default now(),test_only boolean not null default true check(test_only),check(reviewer_id is null or reviewer_id<>requester_id));
create table eoh_stage_commerce_private.entitlements(line_id uuid primary key references eoh_stage_commerce_private.order_lines(id),buyer_id uuid not null,product_id uuid not null references eoh_stage_commerce_private.products(id),active boolean not null default true,revoked_at timestamptz,test_only boolean not null default true check(test_only),check(active=(revoked_at is null)));
create table eoh_stage_commerce_private.events(request_key uuid primary key,actor_id uuid not null,order_id uuid references eoh_stage_commerce_private.orders(id),kind text not null,action text not null,fingerprint text not null,result jsonb not null,created_at timestamptz not null default now(),test_only boolean not null default true check(test_only));
create table eoh_stage_commerce_private.reservations(line_id uuid primary key references eoh_stage_commerce_private.order_lines(id),variant_id uuid not null references eoh_stage_commerce_private.variants(id),quantity integer not null check(quantity>0),state text not null check(state in ('held','committed','released','closed','restocked')),expires_at timestamptz not null,test_only boolean not null default true check(test_only));
create index on eoh_stage_commerce_private.variants(product_id);
create index on eoh_stage_commerce_private.orders(buyer_id);
create index on eoh_stage_commerce_private.order_lines(order_id);
create index on eoh_stage_commerce_private.order_lines(product_id);
create index on eoh_stage_commerce_private.order_lines(seller_id);
create index on eoh_stage_commerce_private.ledger(user_id);
create index on eoh_stage_commerce_private.ledger(order_id);
create index on eoh_stage_commerce_private.entitlements(buyer_id);
create index on eoh_stage_commerce_private.entitlements(product_id);
create index on eoh_stage_commerce_private.events(order_id);
create index on eoh_stage_commerce_private.reservations(variant_id);
do $$ declare t text; begin
 foreach t in array array['members','products','variants','wallets','orders','order_lines','ledger','returns','entitlements','events','reservations'] loop
 execute format('alter table eoh_stage_commerce_private.%I enable row level security',t);
 execute format('revoke all on eoh_stage_commerce_private.%I from public,anon,authenticated',t);
 end loop;
end $$;
create function eoh_stage_commerce_private.immutable_history() returns trigger language plpgsql set search_path='' as $$ begin raise exception 'append-only commerce history'; end $$;
create trigger eoh_commerce_ledger_immutable before update or delete on eoh_stage_commerce_private.ledger for each row execute function eoh_stage_commerce_private.immutable_history();
create trigger eoh_commerce_events_immutable before update or delete on eoh_stage_commerce_private.events for each row execute function eoh_stage_commerce_private.immutable_history();

-- Global transaction lock is deliberate for this small synthetic pilot. All
-- mutations share it, including expiry, so two clients cannot sell the last item.
create function eoh_stage_commerce_private.handle(p_kind text,p_action text,p_request uuid,p_order uuid,p_expected integer,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
end $$;
create function eoh_stage_commerce_private.can_read_object(p_path text) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from eoh_stage_commerce_private.members m join eoh_stage_commerce_private.entitlements e on e.buyer_id=m.user_id join eoh_stage_commerce_private.order_lines ol on ol.id=e.line_id join eoh_stage_commerce_private.orders o on o.id=ol.order_id join eoh_stage_commerce_private.products p on p.id=e.product_id where m.user_id=auth.uid() and m.active and m.can_buy and e.active and not ol.refunded and ol.fulfilment='access_ready' and o.status in ('paid','partially_refunded') and p.file_ready and p.object_path=p_path);
$$;

create function public.eoh_stage_commerce_snapshot() returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_commerce_private.handle('snapshot','read',null,null,null,'{}'::jsonb)$$;

create function public.eoh_stage_commerce_library() returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_commerce_private.handle('library','read',null,null,null,'{}'::jsonb)$$;

create function public.eoh_stage_commerce_checkout(p_action text,p_request uuid,p_order uuid,p_expected integer,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_commerce_private.handle('checkout',p_action,p_request,p_order,p_expected,p_data)$$;

create function public.eoh_stage_commerce_fulfil(p_action text,p_request uuid,p_order uuid,p_expected integer,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_commerce_private.handle('fulfil',p_action,p_request,p_order,p_expected,p_data)$$;

create function public.eoh_stage_commerce_refund(p_action text,p_request uuid,p_order uuid,p_expected integer,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_commerce_private.handle('refund',p_action,p_request,p_order,p_expected,p_data)$$;

revoke all on all functions in schema eoh_stage_commerce_private from public,anon,authenticated;
grant usage on schema eoh_stage_commerce_private to authenticated;
grant execute on function eoh_stage_commerce_private.handle(text,text,uuid,uuid,integer,jsonb) to authenticated;
grant execute on function eoh_stage_commerce_private.can_read_object(text) to authenticated;
revoke all on function public.eoh_stage_commerce_snapshot() from public,anon,authenticated;
grant execute on function public.eoh_stage_commerce_snapshot() to authenticated;
revoke all on function public.eoh_stage_commerce_library() from public,anon,authenticated;
grant execute on function public.eoh_stage_commerce_library() to authenticated;
revoke all on function public.eoh_stage_commerce_checkout(text,uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.eoh_stage_commerce_checkout(text,uuid,uuid,integer,jsonb) to authenticated;
revoke all on function public.eoh_stage_commerce_fulfil(text,uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.eoh_stage_commerce_fulfil(text,uuid,uuid,integer,jsonb) to authenticated;
revoke all on function public.eoh_stage_commerce_refund(text,uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.eoh_stage_commerce_refund(text,uuid,uuid,integer,jsonb) to authenticated;
