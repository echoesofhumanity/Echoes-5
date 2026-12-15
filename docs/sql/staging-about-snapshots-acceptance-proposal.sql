-- NOT EXECUTED. Requires separately approved/installed home-cards proposal.
-- Synthetic identities/records only. All changes roll back. No real Auth users.
begin;
do $$ begin
 if current_setting('echoes.staging_confirmation',true) is distinct from 'ymxpbkviadypsvahrqwt' then raise exception 'Staging acknowledgement required'; end if;
 if exists(select 1 from public.eoh_stage_creator_editors where user_id in ('e1e10000-0000-4000-8000-00000000ab01','e1e10000-0000-4000-8000-00000000ab02')) then raise exception 'Fixture identity collision'; end if;
end $$;
insert into public.eoh_stage_creator_editors(user_id,can_submit,active) values('e1e10000-0000-4000-8000-00000000ab01',true,false),('e1e10000-0000-4000-8000-00000000ab02',false,true);
set local role authenticated;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-00000000ab01',true);
select public.eoh_stage_about_change('create','e1e10000-0000-4000-8000-00000000ab10',null,'e1e10000-0000-4000-8000-00000000ab11','{"fields": {"hero.text01": "عن ECHOES OF HUMANITY", "hero.text02": "من نحن", "hero.text03": "Echoes of Humanity مجتمع عالمي بلا حدود، يقوم على إيمان بسيط: الكرامة الإنسانية حق للجميع، ومستقبل أفضل يبدأ عندما يختار الناس حماية بعضهم بعضًا والتواصل والاهتمام بالآخر.", "section01.text04": "هويتنا", "section01.text05": "أكثر من مجرد منظمة", "section01.text06": "نحن نبني حضارة رقمية: بيتًا عالميًا لا تحدد فيه الجغرافيا من ينتمي، وتكون الإنسانية فيه أرضيتنا المشتركة.", "section01.text07": "لا يمنح أي جواز سفر المواطنة هنا. المحبة والرحمة والتضامن واحترام الكرامة الإنسانية هي القيم التي تجمع هذا المجتمع.", "section01.text08": "الرحمة", "section01.text09": "أن ترى الإنسان قبل الاختلاف، وأن تحوّل الاهتمام إلى مسؤولية.", "section01.text10": "التواصل", "section01.text11": "اجمع الناس والمجتمعات معًا عبر الحدود والثقافات والتجارب.", "section01.text12": "المعرفة", "section01.text13": "شارك ما نعرفه كي يمتد الفهم إلى أبعد مما يستطيع فرد واحد الوصول إليه.", "section01.text14": "المسؤولية المشتركة", "section01.text15": "ابنِ المستقبل معًا، مدركًا أن الكرامة الإنسانية مسؤولية نتشاركها جميعًا.", "section02.text16": "لماذا نحن موجودون", "section02.text17": "احمِ الإنسانية. واجعل نورها مرئيًا.", "section02.text18": "يوجد Echoes من أجل جانبي القصة الإنسانية: الوقوف مع الناس عندما تتعرض الكرامة والسلامة والحقوق للتهديد، وإظهار الشجاعة واللطف والإبداع والأمل التي تمر في كثير من الأحيان دون أن يلاحظها أحد.", "section02.text19": "احمِ المستضعفين", "section02.text20": "ضع الأطفال والمستضعفين والمدنيين في صميم المسؤولية الإنسانية العملية.", "section02.text21": "اجعل الخير مرئيًا", "section02.text22": "امنح أفعال الرحمة والشجاعة والكرامة الإنسانية مساحة لكي تُرى وتُذكر.", "section02.text23": "اروِ القصة الإنسانية", "section02.text24": "استمع إلى ما وراء العناوين، ودع الحيوات الحقيقية والأصوات والتجارب تصنع التواصل.", "section02.text25": "حوّل القيم إلى عمل", "section02.text26": "حوّل الاهتمام المشترك والمعرفة والأفكار إلى عمل يصنع أثرًا إنسانيًا ذا معنى.", "section03.text27": "نظام بيئي واحد", "section03.text28": "بيت عالمي بطرق عديدة للمشاركة", "section03.text29": "الأكاديمية والعمل الإنساني والمشاريع والإعلام والقصص والمتطوعون والشركاء وMarketplace ليست عوالم منفصلة. إنها مساحات مترابطة داخل نظام بيئي إنساني واحد.", "section03.text30": "تعلّم وشارك", "section03.text31": "دع المعرفة تعبر الحدود والأجيال.", "section03.text32": "ساهم", "section03.text33": "قدّم وقتك ومهاراتك وخبرتك إلى العمل المشترك.", "section03.text34": "ابنوا معًا", "section03.text35": "اربط المجتمعات والمنظمات والمؤسسات حول غاية إنسانية.", "section03.text36": "انتمِ", "section03.text37": "اعثر على مكانك في مجتمع تكون فيه الإنسانية نفسها هي المواطنة المشتركة.", "cta.text38": "إنسانية واحدة · بيت واحد · مستقبل واحد", "cta.text39": "هناك مكان لك هنا.", "cta.text40": "لست بحاجة إلى أن تأتي بلقب أو منظمة أو خطة مثالية. إذا كنت تؤمن بأن كل إنسان يستحق الكرامة والحماية والانتماء، فأنت تفهم بالفعل جوهر Echoes.", "cta.text41": "اعثر على مكانك", "cta.text42": "اكتشف رسالتنا"}, "language": "ar", "synthetic_confirmation": "SYNTHETIC ONLY"}');
-- Identical replay must not create or increment another record.
select public.eoh_stage_about_change('create','e1e10000-0000-4000-8000-00000000ab10',null,'e1e10000-0000-4000-8000-00000000ab11','{"fields": {"hero.text01": "عن ECHOES OF HUMANITY", "hero.text02": "من نحن", "hero.text03": "Echoes of Humanity مجتمع عالمي بلا حدود، يقوم على إيمان بسيط: الكرامة الإنسانية حق للجميع، ومستقبل أفضل يبدأ عندما يختار الناس حماية بعضهم بعضًا والتواصل والاهتمام بالآخر.", "section01.text04": "هويتنا", "section01.text05": "أكثر من مجرد منظمة", "section01.text06": "نحن نبني حضارة رقمية: بيتًا عالميًا لا تحدد فيه الجغرافيا من ينتمي، وتكون الإنسانية فيه أرضيتنا المشتركة.", "section01.text07": "لا يمنح أي جواز سفر المواطنة هنا. المحبة والرحمة والتضامن واحترام الكرامة الإنسانية هي القيم التي تجمع هذا المجتمع.", "section01.text08": "الرحمة", "section01.text09": "أن ترى الإنسان قبل الاختلاف، وأن تحوّل الاهتمام إلى مسؤولية.", "section01.text10": "التواصل", "section01.text11": "اجمع الناس والمجتمعات معًا عبر الحدود والثقافات والتجارب.", "section01.text12": "المعرفة", "section01.text13": "شارك ما نعرفه كي يمتد الفهم إلى أبعد مما يستطيع فرد واحد الوصول إليه.", "section01.text14": "المسؤولية المشتركة", "section01.text15": "ابنِ المستقبل معًا، مدركًا أن الكرامة الإنسانية مسؤولية نتشاركها جميعًا.", "section02.text16": "لماذا نحن موجودون", "section02.text17": "احمِ الإنسانية. واجعل نورها مرئيًا.", "section02.text18": "يوجد Echoes من أجل جانبي القصة الإنسانية: الوقوف مع الناس عندما تتعرض الكرامة والسلامة والحقوق للتهديد، وإظهار الشجاعة واللطف والإبداع والأمل التي تمر في كثير من الأحيان دون أن يلاحظها أحد.", "section02.text19": "احمِ المستضعفين", "section02.text20": "ضع الأطفال والمستضعفين والمدنيين في صميم المسؤولية الإنسانية العملية.", "section02.text21": "اجعل الخير مرئيًا", "section02.text22": "امنح أفعال الرحمة والشجاعة والكرامة الإنسانية مساحة لكي تُرى وتُذكر.", "section02.text23": "اروِ القصة الإنسانية", "section02.text24": "استمع إلى ما وراء العناوين، ودع الحيوات الحقيقية والأصوات والتجارب تصنع التواصل.", "section02.text25": "حوّل القيم إلى عمل", "section02.text26": "حوّل الاهتمام المشترك والمعرفة والأفكار إلى عمل يصنع أثرًا إنسانيًا ذا معنى.", "section03.text27": "نظام بيئي واحد", "section03.text28": "بيت عالمي بطرق عديدة للمشاركة", "section03.text29": "الأكاديمية والعمل الإنساني والمشاريع والإعلام والقصص والمتطوعون والشركاء وMarketplace ليست عوالم منفصلة. إنها مساحات مترابطة داخل نظام بيئي إنساني واحد.", "section03.text30": "تعلّم وشارك", "section03.text31": "دع المعرفة تعبر الحدود والأجيال.", "section03.text32": "ساهم", "section03.text33": "قدّم وقتك ومهاراتك وخبرتك إلى العمل المشترك.", "section03.text34": "ابنوا معًا", "section03.text35": "اربط المجتمعات والمنظمات والمؤسسات حول غاية إنسانية.", "section03.text36": "انتمِ", "section03.text37": "اعثر على مكانك في مجتمع تكون فيه الإنسانية نفسها هي المواطنة المشتركة.", "cta.text38": "إنسانية واحدة · بيت واحد · مستقبل واحد", "cta.text39": "هناك مكان لك هنا.", "cta.text40": "لست بحاجة إلى أن تأتي بلقب أو منظمة أو خطة مثالية. إذا كنت تؤمن بأن كل إنسان يستحق الكرامة والحماية والانتماء، فأنت تفهم بالفعل جوهر Echoes.", "cta.text41": "اعثر على مكانك", "cta.text42": "اكتشف رسالتنا"}, "language": "ar", "synthetic_confirmation": "SYNTHETIC ONLY"}');
do $$ begin
 if (select version from public.eoh_stage_about_snapshots where id='e1e10000-0000-4000-8000-00000000ab10')is distinct from 1 then raise exception 'Replay changed version'; end if;
 begin update public.eoh_stage_about_snapshots set fields='{}'::jsonb where id='e1e10000-0000-4000-8000-00000000ab10';raise exception 'Direct write allowed';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_about_change('approve','e1e10000-0000-4000-8000-00000000ab10',1,'e1e10000-0000-4000-8000-00000000ab12','{}');raise exception 'Self approval allowed';exception when insufficient_privilege then null;end;
end $$;
select public.eoh_stage_about_change('submit','e1e10000-0000-4000-8000-00000000ab10',1,'e1e10000-0000-4000-8000-00000000ab13','{}');
reset role;
set local role anon;
do $$ begin
 if exists(select 1 from public.eoh_stage_public_about where id='e1e10000-0000-4000-8000-00000000ab10') then raise exception 'Unapproved card visible'; end if;
 begin perform owner_id from public.eoh_stage_about_snapshots limit 0;raise exception 'Private owner readable';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-00000000ab02',true);
do $$ begin
 begin perform public.eoh_stage_about_change('approve','e1e10000-0000-4000-8000-00000000ab10',1,'e1e10000-0000-4000-8000-00000000ab14','{}');raise exception 'Stale version accepted';exception when serialization_failure then null;end;
end $$;
select public.eoh_stage_about_change('approve','e1e10000-0000-4000-8000-00000000ab10',2,'e1e10000-0000-4000-8000-00000000ab15','{}');
select public.eoh_stage_about_change('publish','e1e10000-0000-4000-8000-00000000ab10',3,'e1e10000-0000-4000-8000-00000000ab16','{}');
reset role;
set local role anon;
do $$ begin
 if (select count(*) from public.eoh_stage_public_about where id='e1e10000-0000-4000-8000-00000000ab10')<>1 then raise exception 'Published card absent'; end if;
end $$;
reset role;
set local role authenticated;
select public.eoh_stage_about_change('withdraw','e1e10000-0000-4000-8000-00000000ab10',4,'e1e10000-0000-4000-8000-00000000ab17','{}');
reset role;
set local role anon;
do $$ begin
 if exists(select 1 from public.eoh_stage_public_about where id='e1e10000-0000-4000-8000-00000000ab10') then raise exception 'Withdrawn card visible'; end if;
end $$;
reset role;
select 'ABOUT_SNAPSHOT_ROLLBACK_ACCEPTANCE_OK' as result;
rollback;
