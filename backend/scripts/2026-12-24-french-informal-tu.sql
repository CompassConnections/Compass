-- Turns the French texts stored in the database from "vous" to "tu", as the rest of the site
-- (docs/internationalization.md, 'French says "tu"'): the compatibility questions written by Compass
-- and three announcements of the notifications page.
--
-- Run it once on prod, in the Supabase SQL editor or with psql. Each row is found by its present
-- French text, so a row that was reworded since is left alone and a second run changes nothing. The
-- numbers of the answers are not touched, only their French labels.
begin;

update compatibility_prompts_translations t
set question = v.new, updated_at = now()
from (values
  ($fr$Lorsque vous prenez de grandes décisions de vie, à quoi faites-vous le plus confiance ?$fr$,
   $fr$Lorsque tu prends de grandes décisions de vie, à quoi fais-tu le plus confiance ?$fr$),
  ($fr$Qu’est-ce qui donne le plus de sens à votre vie en ce moment ?$fr$,
   $fr$Qu’est-ce qui donne le plus de sens à ta vie en ce moment ?$fr$),
  ($fr$Comment définissez-vous la réussite ?$fr$,
   $fr$Comment définis-tu la réussite ?$fr$),
  ($fr$Face à un conflit, votre instinct est de :$fr$,
   $fr$Face à un conflit, ton instinct est de :$fr$),
  ($fr$Lorsqu’une personne proche est bouleversée, que lui offrez-vous en premier ?$fr$,
   $fr$Lorsqu’une personne proche est bouleversée, que lui offres-tu en premier ?$fr$),
  ($fr$Quel rythme d’intimité émotionnelle vous convient le mieux ?$fr$,
   $fr$Quel rythme d’intimité émotionnelle te convient le mieux ?$fr$),
  ($fr$Comment gérez-vous généralement les malentendus ?$fr$,
   $fr$Comment gères-tu généralement les malentendus ?$fr$),
  ($fr$Quels types de conversations vous donnent le plus d’énergie ?$fr$,
   $fr$Quels types de conversations te donnent le plus d’énergie ?$fr$),
  ($fr$Comment préférez-vous apprendre quelque chose de nouveau ?$fr$,
   $fr$Comment préfères-tu apprendre quelque chose de nouveau ?$fr$),
  ($fr$Votre rythme quotidien idéal ressemble plutôt à :$fr$,
   $fr$Ton rythme quotidien idéal ressemble plutôt à :$fr$),
  ($fr$Pendant votre temps libre, vous avez le plus souvent tendance à :$fr$,
   $fr$Pendant ton temps libre, tu as le plus souvent tendance à :$fr$),
  ($fr$Lorsque des plans changent à la dernière minute, vous vous sentez généralement :$fr$,
   $fr$Lorsque des plans changent à la dernière minute, tu te sens généralement :$fr$),
  ($fr$Quel principe guide le plus souvent vos décisions ?$fr$,
   $fr$Quel principe guide le plus souvent tes décisions ?$fr$),
  ($fr$Quelle description correspond le mieux à votre rapport aux systèmes de croyances (religieux, politiques, etc.) ?$fr$,
   $fr$Quelle description correspond le mieux à ton rapport aux systèmes de croyances (religieux, politiques, etc.) ?$fr$),
  ($fr$Lorsque vous pensez à l’avenir de l’humanité, vous vous sentez plutôt :$fr$,
   $fr$Lorsque tu penses à l’avenir de l’humanité, tu te sens plutôt :$fr$),
  ($fr$Quand la vie vous semble stagnante, vous avez le plus souvent tendance à :$fr$,
   $fr$Quand la vie te semble stagnante, tu as le plus souvent tendance à :$fr$),
  ($fr$Comment réagissez-vous face à l’échec ?$fr$,
   $fr$Comment réagis-tu face à l’échec ?$fr$),
  ($fr$Si une personne qui vous est chère remet en question votre vision du monde :$fr$,
   $fr$Si une personne qui t’est chère remet en question ta vision du monde :$fr$)
) as v (old, new)
where t.locale = 'fr' and t.question = v.old;

-- The labels of the answers, which are the keys of the object.
update compatibility_prompts_translations t
set multiple_choice_options = (t.multiple_choice_options - v.old)
      || jsonb_build_object(v.new, t.multiple_choice_options -> v.old),
    updated_at = now()
from (values
  ($fr$Vous reposer et recharger seul(e)$fr$, $fr$Te reposer et recharger seul(e)$fr$),
  ($fr$Réexaminer votre position$fr$, $fr$Réexaminer ta position$fr$)
) as v (old, new)
where t.locale = 'fr' and t.multiple_choice_options ? v.old;

-- One question has two such labels, and an `update ... from` changes a row once: one statement each.
update compatibility_prompts_translations
set multiple_choice_options = (multiple_choice_options - $fr$Réévaluer votre sens ou vos objectifs$fr$)
      || jsonb_build_object($fr$Réévaluer ton sens ou tes objectifs$fr$,
                            multiple_choice_options -> $fr$Réévaluer votre sens ou vos objectifs$fr$),
    updated_at = now()
where locale = 'fr' and multiple_choice_options ? $fr$Réévaluer votre sens ou vos objectifs$fr$;

update compatibility_prompts_translations
set multiple_choice_options = (multiple_choice_options - $fr$Vous recentrer sur la gratitude ou l’acceptation$fr$)
      || jsonb_build_object($fr$Te recentrer sur la gratitude ou l’acceptation$fr$,
                            multiple_choice_options -> $fr$Vous recentrer sur la gratitude ou l’acceptation$fr$),
    updated_at = now()
where locale = 'fr' and multiple_choice_options ? $fr$Vous recentrer sur la gratitude ou l’acceptation$fr$;

update compatibility_prompts_translations
set multiple_choice_options = (multiple_choice_options - $fr$Débattre et défendre votre point de vue$fr$)
      || jsonb_build_object($fr$Débattre et défendre ton point de vue$fr$,
                            multiple_choice_options -> $fr$Débattre et défendre votre point de vue$fr$),
    updated_at = now()
where locale = 'fr' and multiple_choice_options ? $fr$Débattre et défendre votre point de vue$fr$;

update notification_template_translations t
set source_text = v.new
from (values
  ($fr$Vous pouvez désormais créer des événements et y participer sur Compass ! Retrouvez d’autres membres en ligne ou en personne pour des ateliers, des événements sociaux, etc.$fr$,
   $fr$Tu peux désormais créer des événements et y participer sur Compass ! Retrouve d’autres membres en ligne ou en personne pour des ateliers, des événements sociaux, etc.$fr$),
  ($fr$L'application Compass pour Android est désormais disponible sur Google Play ! Téléchargez-la dès aujourd'hui pour rester connecté où que vous soyez.$fr$,
   $fr$L'application Compass pour Android est désormais disponible sur Google Play ! Télécharge-la dès aujourd'hui pour rester connecté où que tu sois.$fr$),
  ($fr$Vous pouvez désormais exprimer votre intérêt en privé à la fin de chaque profil. L’autre personne n’est informée que si l’intérêt est réciproque.$fr$,
   $fr$Tu peux désormais exprimer ton intérêt en privé à la fin de chaque profil. L’autre personne n’est informée que si l’intérêt est réciproque.$fr$)
) as v (old, new)
where t.locale = 'fr' and t.source_text = v.old;

commit;
